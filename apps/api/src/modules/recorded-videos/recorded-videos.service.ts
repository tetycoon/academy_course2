import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { CreateRecordedVideoDto } from './dto/create-recorded-video.dto';
import { UpdateRecordedVideoDto } from './dto/update-recorded-video.dto';
import { SaveWatchProgressDto } from './dto/save-watch-progress.dto';

@Injectable()
export class RecordedVideosService {
  private readonly logger = new Logger(RecordedVideosService.name);

  constructor(
    private prismaService: PrismaService,
    private enrollmentAccessService: EnrollmentAccessService,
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
    return video;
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

    return videos;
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
        ...video,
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
    const maximumAdvance = previousPosition + 20;

    if (dto.secondsWatched > maximumAdvance) {
      throw new BadRequestException(
        'Forward seeking is not allowed. Continue playback from your saved position.',
      );
    }

    const isAtVideoEnd =
      dto.durationSeconds !== undefined &&
      dto.secondsWatched >= Math.floor(dto.durationSeconds) - 2;

    if (dto.completed && !isAtVideoEnd) {
      throw new BadRequestException(
        'A video can only be completed after it reaches the end.',
      );
    }

    const watchProgress = await this.prismaService.watchProgress.upsert({
      where: { customerId_videoId: { customerId, videoId } },
      update: {
        secondsWatched: dto.secondsWatched,
        completed: dto.completed && isAtVideoEnd ? true : undefined,
      },
      create: {
        customerId,
        videoId,
        secondsWatched: dto.secondsWatched,
        completed: dto.completed === true && isAtVideoEnd,
      },
    });

    this.logger.log(`Watch progress saved: customer=${customerId} video=${videoId}`);

    return watchProgress;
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
        videoUrl: string;
      };
      secondsWatched: number;
      lastWatchedAt: Date;
    }[] = [];

    for (const row of rows) {
      if (seenCourses.has(row.video.course.id)) {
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
          videoUrl: row.video.videoUrl,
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

    return { ...video, watchProgress };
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
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prismaService.recordedVideo.delete({ where: { id } });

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
}
