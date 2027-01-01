import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { CreateRecordedVideoDto } from './dto/create-recorded-video.dto';
import { UpdateRecordedVideoDto } from './dto/update-recorded-video.dto';
import { SaveWatchProgressDto } from './dto/save-watch-progress.dto';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { resolveMediaTokenSecret } from '../../common/services/media-token-secret';
import { basename, join } from 'path';
import { R2StorageService } from '../storage/r2-storage.service';
import {
  CloudflareStreamService,
  mapCloudflareStreamState,
  StreamWebhookPayload,
} from '../storage/cloudflare-stream.service';
import { InitiateR2UploadDto } from './dto/initiate-r2-upload.dto';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import { EnrollmentStatus, StreamVideoStatus } from '@prisma/client';

import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class RecordedVideosService {
  private readonly logger = new Logger(RecordedVideosService.name);

  constructor(
    private prismaService: PrismaService,
    private enrollmentAccessService: EnrollmentAccessService,
    private configService: ConfigService,
    private r2StorageService: R2StorageService,
    private cloudflareStreamService: CloudflareStreamService,
    private enrollmentsService: EnrollmentsService,
    private notificationsService: NotificationsService,
  ) {}

  async create(dto: CreateRecordedVideoDto) {
    const course = await this.prismaService.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    const video = await this.prismaService.recordedVideo.create({
      data: {
        courseId: dto.courseId,
        moduleName: dto.moduleName,
        title: dto.title,
        videoUrl: dto.videoUrl,
        duration: dto.duration,
        order: dto.order ?? 0,
        isFree: dto.isFree ?? false,
      },
    });

    this.logger.log(`Recorded video created: ${video.title}`);

    // Asynchronously dispatch content notification to enrolled students
    this.notificationsService
      .sendCourseContentAdded({
        courseId: video.courseId,
        contentType: 'RECORDED_VIDEO',
        contentId: video.id,
        contentTitle: video.title,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch video content notification: ${(err as Error).message}`,
        );
      });

    return this.toSafeVideo(video, true);
  }

  async findByCourse(courseId: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    const videos = await this.prismaService.recordedVideo.findMany({
      where: { courseId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });

    // Public catalog data intentionally excludes every media location and key.
    return videos.map((video) => this.toSafeVideo(video));
  }

  async findForAdminCourse(courseId: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    const videos = await this.prismaService.recordedVideo.findMany({
      where: { courseId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });

    return videos.map((video) => this.toSafeVideo(video, true));
  }

  async findForCustomer(courseId: string, customerId: string) {
    await this.enrollmentAccessService.assertEnrolled(customerId, courseId);

    const videos = await this.prismaService.recordedVideo.findMany({
      where: { courseId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });

    const progressRows = await this.prismaService.watchProgress.findMany({
      where: { customerId, videoId: { in: videos.map((video) => video.id) } },
    });

    const progressByVideo = new Map(
      progressRows.map((progress) => [progress.videoId, progress]),
    );

    const data = videos.map((video) => {
      const progress = progressByVideo.get(video.id);

      return {
        ...this.toSafeVideo(video),
        videoUrl: video.r2ObjectKey ? '' : this.mediaUrl(video, customerId),
        watchProgress: progress
          ? {
              secondsWatched: progress.secondsWatched,
              completed: progress.completed,
              lastWatchedAt: progress.lastWatchedAt,
            }
          : null,
      };
    });

    return { data, meta: { total: data.length } };
  }

  async saveProgress(
    customerId: string,
    videoId: string,
    dto: SaveWatchProgressDto,
  ) {
    const video = await this.prismaService.recordedVideo.findUnique({
      where: { id: videoId },
    });

    if (!video) {
      throw new NotFoundException('Recorded video not found');
    }

    await this.enrollmentAccessService.assertEnrolled(customerId, video.courseId);

    const existing = await this.prismaService.watchProgress.findUnique({
      where: { customerId_videoId: { customerId, videoId } },
    });
    const previousPosition = existing?.secondsWatched ?? 0;
    // Allow up to 90 seconds forward progress between saves to tolerate background tab throttling
    // or delayed network retries while still preventing large skips/scraping.
    const maximumAdvance = previousPosition + 90;

    if (dto.secondsWatched > maximumAdvance) {
      throw new BadRequestException(
        'Forward seeking is not allowed. Continue playback from your saved position.',
      );
    }

    const isAtVideoEnd =
      dto.durationSeconds !== undefined &&
      (dto.secondsWatched >= Math.floor(dto.durationSeconds * 0.90) ||
        dto.secondsWatched >= Math.floor(dto.durationSeconds) - 2);

    if (dto.completed && !isAtVideoEnd) {
      throw new BadRequestException(
        'A video can only be completed after watching at least 90% of its duration.',
      );
    }

    // secondsWatched tracks the furthest point ever reached, not the last
    // pause position. Rewinding to re-watch a section legitimately reports a
    // lower position; persisting it as-is would drag the anti-cheat ceiling
    // down with it and reject a later save back at (or past) the real
    // furthest point — including the final "reached the end" completion save.
    const persistedSecondsWatched = Math.max(previousPosition, dto.secondsWatched);

    const watchProgress = await this.prismaService.watchProgress.upsert({
      where: { customerId_videoId: { customerId, videoId } },
      update: {
        secondsWatched: persistedSecondsWatched,
        completed: dto.completed && isAtVideoEnd ? true : undefined,
      },
      create: {
        customerId,
        videoId,
        secondsWatched: persistedSecondsWatched,
        completed: dto.completed === true && isAtVideoEnd,
      },
    });

    this.logger.log(`Watch progress saved: customer=${customerId} video=${videoId}`);

    if (watchProgress.completed) {
      // The slow parts (certificate PDF render, email/WhatsApp dispatch) are
      // already backgrounded inside EnrollmentsService.complete() itself, so
      // this stays fast; still guarded so a failure never fails this save.
      try {
        await this.tryAutoCompleteCourse(customerId, video.courseId);
      } catch (error) {
        this.logger.warn(
          `Auto-complete check failed for customer=${customerId} course=${video.courseId}: ${(error as Error).message}`,
        );
      }
    }

    return watchProgress;
  }

  /**
   * Finishing the last uncompleted video in a course should complete the
   * enrollment and issue the certificate automatically — the student
   * shouldn't need an admin to manually flip a switch for that to happen.
   */
  private async tryAutoCompleteCourse(customerId: string, courseId: string) {
    const enrollment = await this.prismaService.enrollment.findFirst({
      where: { customerId, courseId, status: EnrollmentStatus.ACTIVE },
      select: { id: true, progress: true },
    });
    if (!enrollment) return;

    const videos = await this.prismaService.recordedVideo.findMany({
      where: { courseId },
      select: { id: true },
    });
    if (videos.length === 0) return;

    const completedCount = await this.prismaService.watchProgress.count({
      where: {
        customerId,
        videoId: { in: videos.map((v) => v.id) },
        completed: true,
      },
    });

    const progressPercentage = Math.min(100, Math.round((completedCount / videos.length) * 100));
    if (enrollment.progress !== progressPercentage) {
      await this.prismaService.enrollment.update({
        where: { id: enrollment.id },
        data: { progress: progressPercentage },
      });
    }

    if (completedCount < videos.length) return;

    const quizzes = this.prismaService.quiz
      ? await this.prismaService.quiz.findMany({
          where: { courseId, isRequiredForCompletion: true },
          select: { id: true },
        })
      : [];
    if (quizzes.length > 0) {
      const passedQuizzes = await this.prismaService.quizAttempt.findMany({
        where: {
          customerId,
          quizId: { in: quizzes.map((q) => q.id) },
          passed: true,
        },
        select: { quizId: true },
        distinct: ['quizId'],
      });
      if (passedQuizzes.length < quizzes.length) {
        this.logger.log(
          `All videos watched for customer=${customerId} course=${courseId}, but ${quizzes.length - passedQuizzes.length} required quizzes remain pending`,
        );
        return;
      }
    }

    await this.enrollmentsService.complete(enrollment.id);
    this.logger.log(
      `Course auto-completed after final video and all quizzes passed: customer=${customerId} course=${courseId}`,
    );
  }

  async getContinueWatching(customerId: string) {
    const rows = await this.prismaService.watchProgress.findMany({
      where: { customerId, completed: false },
      include: {
        video: {
          select: {
            id: true,
            title: true,
            moduleName: true,
            duration: true,
            videoUrl: true,
            r2ObjectKey: true,
            uploadStatus: true,
            course: {
              select: {
                id: true,
                title: true,
                slug: true,
                banner: true,
              },
            },
          },
        },
      },
      orderBy: { lastWatchedAt: 'desc' },
    });

    const seenCourses = new Set<string>();
    const data: {
      course: {
        id: string;
        title: string;
        slug: string;
        banner: string | null;
      };
      video: {
        id: string;
        title: string;
        moduleName: string | null;
        duration: string | null;
      };
      secondsWatched: number;
      lastWatchedAt: Date;
    }[] = [];

    for (const row of rows) {
      if (seenCourses.has(row.video.course.id)) {
        continue;
      }

      // Watch-progress rows can outlive a cancelled enrollment. Re-authorize
      // before returning any media location and silently omit inaccessible
      // courses so this endpoint cannot reveal revoked course content.
      try {
        await this.enrollmentAccessService.assertEnrolled(customerId, row.video.course.id);
      } catch {
        continue;
      }

      if (row.video.uploadStatus !== 'READY') {
        continue;
      }

      seenCourses.add(row.video.course.id);

      data.push({
        course: row.video.course,
        video: {
          id: row.video.id,
          title: row.video.title,
          moduleName: row.video.moduleName,
          duration: row.video.duration,
        },
        secondsWatched: row.secondsWatched,
        lastWatchedAt: row.lastWatchedAt,
      });

      if (data.length >= 10) {
        break;
      }
    }

    return { data, meta: { total: data.length } };
  }

  async findOne(id: string, customerId: string, isAdmin = false) {
    const video = await this.prismaService.recordedVideo.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, title: true, slug: true, banner: true } },
      },
    });

    if (!video) {
      throw new NotFoundException('Recorded video not found');
    }

    if (!isAdmin && !video.isFree) {
      await this.enrollmentAccessService.assertEnrolled(
        customerId,
        video.courseId,
      );
    }

    let watchProgress = null;

    if (!isAdmin) {
      const progress = await this.prismaService.watchProgress.findUnique({
        where: { customerId_videoId: { customerId, videoId: id } },
      });

      watchProgress = progress
        ? {
            secondsWatched: progress.secondsWatched,
            completed: progress.completed,
            lastWatchedAt: progress.lastWatchedAt,
          }
        : null;
    }

    return {
      ...this.toSafeVideo(video, isAdmin),
      videoUrl: video.r2ObjectKey
        ? undefined
        : isAdmin
          ? video.videoUrl
          : this.mediaUrl(video, customerId),
      watchProgress,
    };
  }

  async update(id: string, dto: UpdateRecordedVideoDto) {
    await this.ensureExists(id);

    const updated = await this.prismaService.recordedVideo.update({
      where: { id },
      data: {
        moduleName: dto.moduleName,
        title: dto.title,
        videoUrl: dto.videoUrl,
        duration: dto.duration,
        order: dto.order,
        isFree: dto.isFree,
      },
    });

    this.logger.log(`Recorded video updated: ${updated.title}`);
    return this.toSafeVideo(updated, true);
  }

  async remove(id: string) {
    const video = await this.ensureExists(id);
    if (video.r2ObjectKey) {
      try {
        await this.r2StorageService.remove(video.r2ObjectKey);
      } catch {
        throw new BadRequestException('Private media deletion failed');
      }
    }
    try {
      await this.prismaService.recordedVideo.delete({ where: { id } });
    } catch {
      if (video.r2ObjectKey) {
        await this.prismaService.recordedVideo.update({
          where: { id },
          data: { uploadStatus: 'FAILED' },
        }).catch(() => undefined);
      }
      throw new BadRequestException('Recorded video deletion could not be completed');
    }

    this.logger.log(`Recorded video deleted: ${id}`);
    return { message: 'Recorded video deleted successfully' };
  }

  private async ensureExists(id: string) {
    const video = await this.prismaService.recordedVideo.findUnique({
      where: { id },
    });

    if (!video) {
      throw new NotFoundException('Recorded video not found');
    }

    return video;
  }

  async playback(id: string, customerId: string) {
    const video = await this.prismaService.recordedVideo.findUnique({ where: { id } });
    if (!video || video.uploadStatus !== 'READY') throw new NotFoundException('Recorded video not found');
    await this.enrollmentAccessService.assertEnrolled(customerId, video.courseId);

    const fallbackUrl = video.r2ObjectKey
      ? await this.r2StorageService.signedDownload(video.r2ObjectKey, 3600)
      : this.mediaUrl(video, customerId);

    if (
      this.cloudflareStreamService.isPlaybackEnabled() &&
      video.streamPlaybackEnabled &&
      video.streamUid &&
      video.streamStatus === StreamVideoStatus.READY
    ) {
      try {
        const hlsUrl = this.cloudflareStreamService.buildHlsManifestUrl(video.streamUid, 3600);
        return {
          type: 'hls' as const,
          url: hlsUrl,
          fallbackUrl,
          expiresIn: 3600,
        };
      } catch (error) {
        this.logger.warn(
          `Cloudflare Stream token generation failed for video=${video.id}; falling back to R2: ${(error as Error).message}`,
        );
      }
    }

    return {
      type: 'mp4' as const,
      url: fallbackUrl,
      expiresIn: 3600,
    };
  }

  /**
   * Copies an existing R2-archived video into Cloudflare Stream using a short-lived
   * signed R2 GET URL. Leaves R2 object and `streamPlaybackEnabled=false` intact.
   */
  async copyVideoToStream(id: string) {
    const video = await this.ensureExists(id);
    if (video.uploadStatus !== 'READY' || !video.r2ObjectKey) {
      throw new BadRequestException('Only READY R2-backed videos can be copied to Cloudflare Stream');
    }
    if (
      video.streamUid &&
      (video.streamStatus === StreamVideoStatus.READY ||
        video.streamStatus === StreamVideoStatus.PROCESSING ||
        video.streamStatus === StreamVideoStatus.PENDING)
    ) {
      return {
        id: video.id,
        streamUid: video.streamUid,
        streamStatus: video.streamStatus,
        streamPlaybackEnabled: video.streamPlaybackEnabled,
      };
    }

    const signedSourceUrl = await this.r2StorageService.signedDownload(video.r2ObjectKey, 900);
    const copied = await this.cloudflareStreamService.copyFromUrl({
      sourceUrl: signedSourceUrl,
      name: video.title,
      meta: {
        recordedVideoId: video.id,
        courseId: video.courseId,
      },
    });

    const updated = await this.prismaService.recordedVideo.update({
      where: { id: video.id },
      data: {
        streamUid: copied.uid,
        streamStatus: copied.status,
        streamDurationSec: copied.durationSec,
        streamError: null,
        streamMigratedAt: new Date(),
      },
    });

    this.logger.log(`Copied video=${updated.id} to Cloudflare Stream uid=${updated.streamUid} status=${updated.streamStatus}`);
    return {
      id: updated.id,
      streamUid: updated.streamUid,
      streamStatus: updated.streamStatus,
      streamPlaybackEnabled: updated.streamPlaybackEnabled,
    };
  }

  /** Polls Cloudflare Stream for the latest processing state of a copied video. */
  async syncVideoStreamStatus(id: string) {
    const video = await this.ensureExists(id);
    if (!video.streamUid) {
      throw new BadRequestException('Video has not been copied to Cloudflare Stream');
    }
    const statusResult = await this.cloudflareStreamService.getVideoStatus(video.streamUid);
    const updated = await this.prismaService.recordedVideo.update({
      where: { id: video.id },
      data: {
        streamStatus: statusResult.status,
        streamDurationSec: statusResult.durationSec ?? video.streamDurationSec,
        streamError: statusResult.status === StreamVideoStatus.FAILED ? 'Cloudflare Stream processing failed' : null,
      },
    });
    return {
      id: updated.id,
      streamUid: updated.streamUid,
      streamStatus: updated.streamStatus,
      streamPlaybackEnabled: updated.streamPlaybackEnabled,
      streamDurationSec: updated.streamDurationSec,
    };
  }

  /** Enables or disables Stream HLS playback for a single video (canary toggle / rollback). */
  async setStreamPlaybackEnabled(id: string, enabled: boolean) {
    const video = await this.ensureExists(id);
    if (enabled && (!video.streamUid || video.streamStatus !== StreamVideoStatus.READY)) {
      throw new BadRequestException('Stream playback can only be enabled once Stream status is READY');
    }
    const updated = await this.prismaService.recordedVideo.update({
      where: { id: video.id },
      data: { streamPlaybackEnabled: enabled },
    });
    this.logger.log(`Stream playback for video=${updated.id} set to ${updated.streamPlaybackEnabled}`);
    return {
      id: updated.id,
      streamUid: updated.streamUid,
      streamStatus: updated.streamStatus,
      streamPlaybackEnabled: updated.streamPlaybackEnabled,
    };
  }

  /** Processes verified Cloudflare Stream status webhooks. */
  async handleStreamWebhook(
    signatureHeader: string | undefined,
    rawBody: Buffer | string | undefined,
    payload: StreamWebhookPayload,
  ) {
    if (!rawBody || !this.cloudflareStreamService.verifyWebhookSignature(signatureHeader, rawBody)) {
      throw new UnauthorizedException('Invalid Cloudflare Stream webhook signature');
    }

    const uid = payload?.uid?.trim();
    if (!uid) {
      return { received: true, updated: false };
    }

    const video = await this.prismaService.recordedVideo.findUnique({
      where: { streamUid: uid },
    });
    if (!video) {
      return { received: true, updated: false };
    }

    const nextStatus = mapCloudflareStreamState(payload.status?.state, payload.readyToStream);
    if (
      video.streamStatus === StreamVideoStatus.READY &&
      (nextStatus === StreamVideoStatus.PENDING || nextStatus === StreamVideoStatus.PROCESSING)
    ) {
      this.logger.warn(
        `Ignoring out-of-order Stream webhook status=${nextStatus} for already READY video=${video.id}`,
      );
      return { received: true, updated: false, status: video.streamStatus };
    }

    const errorMessage =
      nextStatus === StreamVideoStatus.FAILED
        ? payload.status?.errorReasonText || payload.status?.errorReasonCode || 'Stream processing failed'
        : null;

    await this.prismaService.recordedVideo.update({
      where: { id: video.id },
      data: {
        streamStatus: nextStatus,
        streamDurationSec:
          typeof payload.duration === 'number' && payload.duration > 0
            ? payload.duration
            : video.streamDurationSec,
        streamError: errorMessage,
        ...(nextStatus === StreamVideoStatus.FAILED ? { streamPlaybackEnabled: false } : {}),
      },
    });

    this.logger.log(`Stream webhook updated video=${video.id} uid=${uid} status=${nextStatus}`);
    return { received: true, updated: true, status: nextStatus };
  }

  async initiateR2Upload(dto: InitiateR2UploadDto) {
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(dto.mimeType) || !/\.(mp4|webm|mov)$/i.test(dto.filename)) throw new BadRequestException('Unsupported video file');
    const course = await this.prismaService.course.findFirst({ where: { id: dto.courseId, deletedAt: null } });
    if (!course) throw new NotFoundException('Course not found');
    const key = this.r2StorageService.createVideoKey(dto.courseId, dto.filename.slice(dto.filename.lastIndexOf('.')));
    const uploadUrl = await this.r2StorageService.signedUpload(key, dto.mimeType, dto.fileSize);
    const video = await this.prismaService.recordedVideo.create({ data: { courseId: dto.courseId, title: dto.title, moduleName: dto.moduleName, duration: dto.duration, order: dto.order ?? 0, isFree: dto.isFree ?? false, videoUrl: '', r2ObjectKey: key, uploadStatus: 'PENDING', uploadMimeType: dto.mimeType, fileSize: dto.fileSize } });
    return { videoId: video.id, uploadUrl, expiresIn: 300 };
  }
  async completeR2Upload(id: string) {
    const video = await this.prismaService.recordedVideo.findUnique({ where: { id } });
    if (!video?.r2ObjectKey) throw new NotFoundException('Upload not found');
    if (video.uploadStatus === 'READY') {
      // Re-attempt notification dispatch safely (idempotent at DB level via composite key)
      this.notificationsService
        .sendCourseContentAdded({
          courseId: video.courseId,
          contentType: 'RECORDED_VIDEO',
          contentId: video.id,
          contentTitle: video.title,
        })
        .catch((err) => {
          this.logger.warn(
            `Failed to retry R2 video content notification: ${(err as Error).message}`,
          );
        });
      return { id: video.id, status: 'READY' };
    }
    try {
      const object = await this.r2StorageService.head(video.r2ObjectKey);
      const actualContentType = object.ContentType?.split(';', 1)[0]?.toLowerCase();
      if (object.ContentLength !== video.fileSize || actualContentType !== video.uploadMimeType?.toLowerCase()) {
        throw new Error('Object metadata mismatch');
      }
      const prefix = await this.r2StorageService.readPrefix(video.r2ObjectKey, 16);
      if (!this.isExpectedVideoSignature(prefix, video.uploadMimeType)) {
        throw new Error('Object signature mismatch');
      }
    } catch {
      await this.prismaService.recordedVideo.update({ where: { id }, data: { uploadStatus: 'FAILED' } });
      throw new BadRequestException('Upload verification failed');
    }
    const updated = await this.prismaService.recordedVideo.update({ where: { id }, data: { uploadStatus: 'READY' } });

    // Asynchronously dispatch content notification to enrolled students now that video is READY
    this.notificationsService
      .sendCourseContentAdded({
        courseId: updated.courseId,
        contentType: 'RECORDED_VIDEO',
        contentId: updated.id,
        contentTitle: updated.title,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch R2 video content notification: ${(err as Error).message}`,
        );
      });

    return { id: updated.id, status: updated.uploadStatus };
  }

  async retryR2Upload(id: string) {
    const video = await this.prismaService.recordedVideo.findUnique({ where: { id } });
    if (!video?.r2ObjectKey || !video.uploadMimeType || !video.fileSize) {
      throw new NotFoundException('Upload not found');
    }
    if (video.uploadStatus === 'READY') {
      return { videoId: video.id, status: 'READY' as const };
    }
    const uploadUrl = await this.r2StorageService.signedUpload(
      video.r2ObjectKey,
      video.uploadMimeType,
      video.fileSize,
    );
    await this.prismaService.recordedVideo.update({
      where: { id },
      data: { uploadStatus: 'PENDING' },
    });
    return { videoId: video.id, uploadUrl, expiresIn: 300 };
  }

  async localStreamPath(videoId: string, token: string): Promise<string> {
    const [tokenVideoId, customerId, expiryText, signature] = token.split('.');
    const expiry = Number(expiryText);
    if (!tokenVideoId || tokenVideoId !== videoId || !customerId || !Number.isFinite(expiry) || expiry < Date.now() || !signature) {
      throw new NotFoundException('Video not found');
    }
    const expected = this.signStreamToken(tokenVideoId, customerId, expiry);
    const provided = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (provided.length !== expectedBuffer.length || !timingSafeEqual(provided, expectedBuffer)) {
      throw new NotFoundException('Video not found');
    }
    const video = await this.prismaService.recordedVideo.findUnique({ where: { id: videoId } });
    if (!video || !this.isLocalUpload(video.videoUrl)) throw new NotFoundException('Video not found');
    await this.enrollmentAccessService.assertEnrolled(customerId, video.courseId);
    return join(process.cwd(), 'uploads', 'videos', basename(video.videoUrl));
  }

  private mediaUrl(video: { id: string; videoUrl: string }, customerId: string) {
    if (!this.isLocalUpload(video.videoUrl)) return video.videoUrl;
    const expiry = Date.now() + 5 * 60 * 1000;
    const token = `${video.id}.${customerId}.${expiry}.${this.signStreamToken(video.id, customerId, expiry)}`;
    return `/api/recorded-videos/${video.id}/stream?token=${encodeURIComponent(token)}`;
  }

  private isLocalUpload(url: string) {
    return /^\/uploads\/videos\/[A-Za-z0-9._-]+$/.test(url);
  }

  private signStreamToken(videoId: string, customerId: string, expiry: number) {
    return createHmac('sha256', resolveMediaTokenSecret(this.configService))
      .update(`${videoId}.${customerId}.${expiry}`)
      .digest('base64url');
  }

  private isExpectedVideoSignature(prefix: Buffer, mimeType: string | null) {
    if (mimeType === 'video/webm') {
      return prefix.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    }
    // ISO base media files (MP4 and MOV) contain the `ftyp` box at byte four.
    return prefix.length >= 8 && prefix.subarray(4, 8).toString('ascii') === 'ftyp';
  }

  private toSafeVideo<
    T extends { r2ObjectKey: string | null; videoUrl: string; streamUid?: string | null },
  >(
    video: T,
    includeLegacyUrl = false,
  ): Omit<T, 'r2ObjectKey' | 'videoUrl' | 'streamUid'> & {
    videoUrl?: string;
    isR2Backed: boolean;
    hasStreamUid: boolean;
  } {
    const { r2ObjectKey, videoUrl, streamUid, ...safeVideo } = video;
    return {
      ...safeVideo,
      ...(includeLegacyUrl && !r2ObjectKey ? { videoUrl } : {}),
      isR2Backed: Boolean(r2ObjectKey),
      hasStreamUid: Boolean(streamUid),
    } as Omit<T, 'r2ObjectKey' | 'videoUrl' | 'streamUid'> & {
      videoUrl?: string;
      isR2Backed: boolean;
      hasStreamUid: boolean;
    };
  }
}
