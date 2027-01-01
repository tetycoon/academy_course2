import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { RecordedVideosService } from './recorded-videos.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import { ConfigService } from '@nestjs/config';
import { R2StorageService } from '../storage/r2-storage.service';
import { CloudflareStreamService } from '../storage/cloudflare-stream.service';
import { NotificationsService } from '../notifications/notifications.service';
import { StreamVideoStatus } from '@prisma/client';

const mockPrismaService = {
  course: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
  },
  recordedVideo: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  watchProgress: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    upsert: jest.fn(),
    count: jest.fn(),
  },
  enrollment: {
    findFirst: jest.fn(),
    update: jest.fn(),
  },
};

const mockEnrollmentAccessService = {
  assertEnrolled: jest.fn(() => Promise.resolve({ id: 'enrollment-1' })),
};

const mockEnrollmentsService = {
  complete: jest.fn(() => Promise.resolve()),
};

const mockR2StorageService = {
  createVideoKey: jest.fn(() => 'courses/course-1/videos/random.mp4'),
  signedUpload: jest.fn(() => Promise.resolve('https://signed-upload.example')),
  signedDownload: jest.fn(() => Promise.resolve('https://signed-download.example')),
  head: jest.fn(),
  readPrefix: jest.fn(),
  remove: jest.fn(() => Promise.resolve()),
};

const mockCloudflareStreamService = {
  isPlaybackEnabled: jest.fn(() => false),
  copyFromUrl: jest.fn(),
  getVideoStatus: jest.fn(),
  buildHlsManifestUrl: jest.fn(
    (uid: string) => `https://customer-test.cloudflarestream.com/${uid}-token/manifest/video.m3u8`,
  ),
  verifyWebhookSignature: jest.fn(() => true),
};

const mockVideo = {
  id: 'video-1',
  courseId: 'course-1',
  moduleName: 'Module 1',
  title: 'Intro to React',
  videoUrl: 'https://cdn.example.com/react-intro.mp4',
  duration: '00:45:00',
  order: 1,
  isFree: false,
  r2ObjectKey: null,
  uploadStatus: 'READY',
};

describe('RecordedVideosService', () => {
  let service: RecordedVideosService;
  let prisma: typeof mockPrismaService;
  let access: typeof mockEnrollmentAccessService;
  let enrollments: typeof mockEnrollmentsService;
  let notifications: { sendCourseContentAdded: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();

    notifications = {
      sendCourseContentAdded: jest.fn(() => Promise.resolve({ count: 1 })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecordedVideosService,
        { provide: PrismaService, useValue: mockPrismaService },
        {
          provide: EnrollmentAccessService,
          useValue: mockEnrollmentAccessService,
        },
        { provide: ConfigService, useValue: { getOrThrow: jest.fn(() => 'test-secret') } },
        { provide: R2StorageService, useValue: mockR2StorageService },
        { provide: CloudflareStreamService, useValue: mockCloudflareStreamService },
        { provide: EnrollmentsService, useValue: mockEnrollmentsService },
        {
          provide: NotificationsService,
          useValue: notifications,
        },
      ],
    }).compile();

    service = module.get<RecordedVideosService>(RecordedVideosService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
    access = module.get<EnrollmentAccessService>(
      EnrollmentAccessService,
    ) as unknown as typeof mockEnrollmentAccessService;
    enrollments = module.get<EnrollmentsService>(
      EnrollmentsService,
    ) as unknown as typeof mockEnrollmentsService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a video for an existing course', async () => {
      prisma.course.findUnique.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.recordedVideo.create.mockResolvedValue(mockVideo);

      const result = await service.create({
        courseId: 'course-1',
        moduleName: 'Module 1',
        title: 'Intro to React',
        videoUrl: 'https://cdn.example.com/react-intro.mp4',
      });

      expect(prisma.recordedVideo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            courseId: 'course-1',
            order: 0,
            isFree: false,
          }),
        }),
      );
      expect(result.id).toBe('video-1');
    });

    it('should throw NotFoundException when the course is soft-deleted', async () => {
      prisma.course.findUnique.mockResolvedValue({
        id: 'course-1',
        deletedAt: new Date(),
      });

      await expect(
        service.create({
          courseId: 'course-1',
          title: 'Intro',
          videoUrl: 'https://cdn.example.com/intro.mp4',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByCourse', () => {
    it('should return videos for an existing course', async () => {
      prisma.course.findUnique.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.recordedVideo.findMany.mockResolvedValue([mockVideo]);

      const result = await service.findByCourse('course-1');

      expect(prisma.recordedVideo.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { courseId: 'course-1' },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        }),
      );
      expect(result).toHaveLength(1);
    });

    it('should throw NotFoundException when the course does not exist', async () => {
      prisma.course.findUnique.mockResolvedValue(null);

      await expect(service.findByCourse('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findForCustomer', () => {
    it('should assert enrollment and merge watch progress', async () => {
      prisma.recordedVideo.findMany.mockResolvedValue([mockVideo]);
      prisma.watchProgress.findMany.mockResolvedValue([
        {
          videoId: 'video-1',
          secondsWatched: 120,
          completed: false,
          lastWatchedAt: new Date(),
        },
      ]);

      const result = await service.findForCustomer('course-1', 'customer-1');

      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
      expect(result.data[0]).toEqual(
        expect.objectContaining({
          watchProgress: expect.objectContaining({
            secondsWatched: 120,
            completed: false,
          }),
        }),
      );
    });

    it('should set watchProgress to null when no progress exists', async () => {
      prisma.recordedVideo.findMany.mockResolvedValue([mockVideo]);
      prisma.watchProgress.findMany.mockResolvedValue([]);

      const result = await service.findForCustomer('course-1', 'customer-1');

      expect(result.data[0].watchProgress).toBeNull();
    });
  });

  describe('findOne', () => {
    it('should assert enrollment for a paid video and return progress', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue({
        ...mockVideo,
        course: { id: 'course-1', title: 'Web Dev', slug: 'web-dev', banner: null },
      });
      prisma.watchProgress.findUnique.mockResolvedValue({
        id: 'wp-1',
        secondsWatched: 300,
        completed: true,
        lastWatchedAt: new Date('2026-01-01T00:00:00.000Z'),
      });

      const result = await service.findOne('video-1', 'customer-1');

      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
      expect(result.watchProgress).toEqual(
        expect.objectContaining({ secondsWatched: 300, completed: true }),
      );
    });

    it('should skip enrollment check for a free video', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue({
        ...mockVideo,
        isFree: true,
        course: { id: 'course-1', title: 'Web Dev', slug: 'web-dev', banner: null },
      });
      prisma.watchProgress.findUnique.mockResolvedValue(null);

      const result = await service.findOne('video-1', 'customer-1');

      expect(access.assertEnrolled).not.toHaveBeenCalled();
      expect(result.watchProgress).toBeNull();
    });

    it('should skip enrollment and progress for admin', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue({
        ...mockVideo,
        course: { id: 'course-1', title: 'Web Dev', slug: 'web-dev', banner: null },
      });

      const result = await service.findOne('video-1', 'admin-1', true);

      expect(access.assertEnrolled).not.toHaveBeenCalled();
      expect(prisma.watchProgress.findUnique).not.toHaveBeenCalled();
      expect(result.watchProgress).toBeNull();
    });

    it('should throw NotFoundException when the video does not exist', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing', 'customer-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('saveProgress', () => {
    it('should upsert watch progress for an enrolled customer', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(mockVideo);
      prisma.watchProgress.findUnique.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 290, completed: false,
      });
      prisma.watchProgress.upsert.mockResolvedValue({
        customerId: 'customer-1',
        videoId: 'video-1',
        secondsWatched: 300,
        completed: false,
      });

      const result = await service.saveProgress('customer-1', 'video-1', {
        secondsWatched: 300,
      });

      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
      expect(prisma.watchProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId_videoId: { customerId: 'customer-1', videoId: 'video-1' } },
          update: { secondsWatched: 300, completed: undefined },
          create: expect.objectContaining({ secondsWatched: 300, completed: false }),
        }),
      );
      expect(result.secondsWatched).toBe(300);
    });

    it('should throw NotFoundException when the video does not exist', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(null);

      await expect(
        service.saveProgress('customer-1', 'missing', { secondsWatched: 10 }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.watchProgress.upsert).not.toHaveBeenCalled();
    });

    it('should not let rewinding to re-watch a section lower the stored furthest-watched position', async () => {
      // Customer had reached 330s, rewound to re-check something, and paused at 300s.
      prisma.recordedVideo.findUnique.mockResolvedValue(mockVideo);
      prisma.watchProgress.findUnique.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 330, completed: false,
      });
      prisma.watchProgress.upsert.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 330, completed: false,
      });

      await service.saveProgress('customer-1', 'video-1', { secondsWatched: 300 });

      expect(prisma.watchProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ secondsWatched: 330 }),
          create: expect.objectContaining({ secondsWatched: 330 }),
        }),
      );
    });

    it('should allow seeking back to an already-reached point right after a rewind, without the earlier regression rejecting it', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(mockVideo);

      // 1) Customer already reached 330s, then rewound to re-check something
      //    and paused at 300s. Assert the persisted ceiling stays at 330s —
      //    this is what the fix guarantees (a buggy implementation would
      //    persist 300s here instead).
      prisma.watchProgress.findUnique.mockResolvedValueOnce({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 330, completed: false,
      });
      prisma.watchProgress.upsert.mockImplementationOnce(async ({ update }) => ({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: update.secondsWatched, completed: false,
      }));
      await service.saveProgress('customer-1', 'video-1', { secondsWatched: 300 });
      const persistedAfterRewind = prisma.watchProgress.upsert.mock.calls[0][0].update.secondsWatched;
      expect(persistedAfterRewind).toBe(330);

      // 2) Customer seeks straight back to the 330s they'd already reached —
      //    a 30s jump from their 300s pause, which exceeds the 20s anti-cheat
      //    window if (and only if) the earlier save had regressed to 300s.
      prisma.watchProgress.findUnique.mockResolvedValueOnce({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: persistedAfterRewind, completed: false,
      });
      prisma.watchProgress.upsert.mockResolvedValueOnce({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 330, completed: false,
      });

      await expect(
        service.saveProgress('customer-1', 'video-1', { secondsWatched: 330 }),
      ).resolves.toEqual(expect.objectContaining({ secondsWatched: 330 }));
    });

    it('should auto-complete the enrollment when the last video of a course finishes', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(mockVideo);
      prisma.watchProgress.findUnique.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 2695, completed: false,
      });
      prisma.watchProgress.upsert.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 2700, completed: true,
      });
      prisma.enrollment.findFirst.mockResolvedValue({ id: 'enrollment-1' });
      prisma.recordedVideo.findMany.mockResolvedValue([{ id: 'video-1' }, { id: 'video-2' }]);
      prisma.watchProgress.count.mockResolvedValue(2); // both videos now completed

      await service.saveProgress('customer-1', 'video-1', {
        secondsWatched: 2700,
        completed: true,
        durationSeconds: 2700,
      });

      expect(enrollments.complete).toHaveBeenCalledWith('enrollment-1');
    });

    it('should not auto-complete while other videos in the course are still unfinished', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(mockVideo);
      prisma.watchProgress.findUnique.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 2695, completed: false,
      });
      prisma.watchProgress.upsert.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 2700, completed: true,
      });
      prisma.enrollment.findFirst.mockResolvedValue({ id: 'enrollment-1' });
      prisma.recordedVideo.findMany.mockResolvedValue([{ id: 'video-1' }, { id: 'video-2' }]);
      prisma.watchProgress.count.mockResolvedValue(1); // video-2 not completed yet

      await service.saveProgress('customer-1', 'video-1', {
        secondsWatched: 2700,
        completed: true,
        durationSeconds: 2700,
      });

      expect(enrollments.complete).not.toHaveBeenCalled();
    });

    it('should not fail the progress save if the auto-complete check errors', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(mockVideo);
      prisma.watchProgress.findUnique.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 2695, completed: false,
      });
      prisma.watchProgress.upsert.mockResolvedValue({
        customerId: 'customer-1', videoId: 'video-1', secondsWatched: 2700, completed: true,
      });
      prisma.enrollment.findFirst.mockRejectedValue(new Error('db hiccup'));

      await expect(
        service.saveProgress('customer-1', 'video-1', {
          secondsWatched: 2700,
          completed: true,
          durationSeconds: 2700,
        }),
      ).resolves.toEqual(expect.objectContaining({ completed: true }));
    });
  });

  describe('getContinueWatching', () => {
    it('should return at most one video per course, capped at 10', async () => {
      const rows = Array.from({ length: 12 }, (_, index) => ({
        videoId: `video-${index}`,
        secondsWatched: 100 + index,
        lastWatchedAt: new Date(),
        video: {
          id: `video-${index}`,
          title: `Video ${index}`,
          moduleName: null,
          duration: '00:10:00',
          videoUrl: 'https://cdn.example.com/v.mp4',
          r2ObjectKey: null,
          uploadStatus: 'READY',
          course: { id: `course-${index}`, title: `Course ${index}`, slug: 'c', banner: null },
        },
      }));
      prisma.watchProgress.findMany.mockResolvedValue(rows);

      const result = await service.getContinueWatching('customer-1');

      expect(prisma.watchProgress.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'customer-1', completed: false },
          orderBy: { lastWatchedAt: 'desc' },
        }),
      );
      expect(result.data).toHaveLength(10);
    });
  });

  describe('update', () => {
    it('should update an existing video', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(mockVideo);
      prisma.recordedVideo.update.mockResolvedValue({
        ...mockVideo,
        title: 'React Intro Updated',
      });

      const result = await service.update('video-1', { title: 'React Intro Updated' });

      expect(result.title).toBe('React Intro Updated');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { title: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should delete an existing video', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(mockVideo);
      prisma.recordedVideo.delete.mockResolvedValue(mockVideo);

      const result = await service.remove('video-1');

      expect(prisma.recordedVideo.delete).toHaveBeenCalledWith({ where: { id: 'video-1' } });
      expect(result).toEqual({ message: 'Recorded video deleted successfully' });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('private R2 lifecycle', () => {
    it('creates one pending record and never accepts a client object key', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.recordedVideo.create.mockResolvedValue({ ...mockVideo, r2ObjectKey: 'courses/course-1/videos/random.mp4', uploadStatus: 'PENDING' });

      const result = await service.initiateR2Upload({
        courseId: 'course-1', title: 'Private lesson', filename: 'lesson.mp4',
        mimeType: 'video/mp4', fileSize: 1024,
      });

      expect(result).toEqual(expect.objectContaining({ videoId: 'video-1' }));
      expect(prisma.recordedVideo.create).toHaveBeenCalledTimes(1);
      expect(prisma.recordedVideo.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ r2ObjectKey: 'courses/course-1/videos/random.mp4', uploadStatus: 'PENDING' }),
      }));
    });

    it('marks a verified pending object READY and makes completion idempotent', async () => {
      const pending = { ...mockVideo, r2ObjectKey: 'courses/course-1/videos/random.mp4', uploadStatus: 'PENDING', uploadMimeType: 'video/mp4', fileSize: 1024 };
      prisma.recordedVideo.findUnique.mockResolvedValueOnce(pending).mockResolvedValueOnce({ ...pending, uploadStatus: 'READY' });
      mockR2StorageService.head.mockResolvedValue({ ContentLength: 1024, ContentType: 'video/mp4' });
      mockR2StorageService.readPrefix.mockResolvedValue(Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70]));
      prisma.recordedVideo.update.mockResolvedValue({ ...pending, uploadStatus: 'READY' });

      await expect(service.completeR2Upload('video-1')).resolves.toEqual({ id: 'video-1', status: 'READY' });
      expect(notifications.sendCourseContentAdded).toHaveBeenCalledWith({
        courseId: 'course-1',
        contentType: 'RECORDED_VIDEO',
        contentId: 'video-1',
        contentTitle: 'Intro to React',
      });

      // Second call for already READY video safely retries notification dispatch
      notifications.sendCourseContentAdded.mockClear();
      await expect(service.completeR2Upload('video-1')).resolves.toEqual({ id: 'video-1', status: 'READY' });
      expect(notifications.sendCourseContentAdded).toHaveBeenCalledWith({
        courseId: 'course-1',
        contentType: 'RECORDED_VIDEO',
        contentId: 'video-1',
        contentTitle: 'Intro to React',
      });
    });

    it('does not trigger notification when R2 upload verification fails', async () => {
      const pending = { ...mockVideo, r2ObjectKey: 'courses/course-1/videos/random.mp4', uploadStatus: 'PENDING', uploadMimeType: 'video/mp4', fileSize: 1024 };
      prisma.recordedVideo.findUnique.mockReset();
      prisma.recordedVideo.findUnique.mockResolvedValue(pending);
      mockR2StorageService.head.mockRejectedValue(new Error('Corrupt object'));

      await expect(service.completeR2Upload('video-1')).rejects.toThrow('Upload verification failed');
      expect(notifications.sendCourseContentAdded).not.toHaveBeenCalled();
    });

    it('does not fail completeR2Upload if notification dispatch fails', async () => {
      const pending = { ...mockVideo, r2ObjectKey: 'courses/course-1/videos/random.mp4', uploadStatus: 'PENDING', uploadMimeType: 'video/mp4', fileSize: 1024 };
      prisma.recordedVideo.findUnique.mockReset();
      prisma.recordedVideo.findUnique.mockResolvedValue(pending);
      mockR2StorageService.head.mockResolvedValue({ ContentLength: 1024, ContentType: 'video/mp4' });
      mockR2StorageService.readPrefix.mockResolvedValue(Buffer.from([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70]));
      prisma.recordedVideo.update.mockResolvedValue({ ...pending, uploadStatus: 'READY' });
      notifications.sendCourseContentAdded.mockRejectedValue(new Error('Notification failure'));

      await expect(service.completeR2Upload('video-1')).resolves.toEqual({ id: 'video-1', status: 'READY' });
    });

    it('only issues a signed URL for a READY R2 video after enrollment is checked', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue({ ...mockVideo, r2ObjectKey: 'courses/course-1/videos/random.mp4', uploadStatus: 'READY' });
      mockR2StorageService.signedDownload.mockResolvedValue('https://signed-download.example');

      await expect(service.playback('video-1', 'customer-1')).resolves.toEqual({
        type: 'mp4',
        url: 'https://signed-download.example',
        expiresIn: 3600,
      });
      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
    });

    it('issues HLS Stream URL + R2 fallback only when canary flag and READY status are enabled', async () => {
      mockCloudflareStreamService.isPlaybackEnabled.mockReturnValue(true);
      prisma.recordedVideo.findUnique.mockResolvedValue({
        ...mockVideo,
        r2ObjectKey: 'courses/course-1/videos/random.mp4',
        uploadStatus: 'READY',
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.READY,
        streamPlaybackEnabled: true,
      });
      mockR2StorageService.signedDownload.mockResolvedValue('https://signed-download.example');

      await expect(service.playback('video-1', 'customer-1')).resolves.toEqual({
        type: 'hls',
        url: 'https://customer-test.cloudflarestream.com/stream-uid-1-token/manifest/video.m3u8',
        fallbackUrl: 'https://signed-download.example',
        expiresIn: 3600,
      });
      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
    });

    it('falls back to R2 MP4 when Stream status is PROCESSING or canary toggle is false', async () => {
      mockCloudflareStreamService.isPlaybackEnabled.mockReturnValue(true);
      prisma.recordedVideo.findUnique.mockResolvedValue({
        ...mockVideo,
        r2ObjectKey: 'courses/course-1/videos/random.mp4',
        uploadStatus: 'READY',
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.PROCESSING,
        streamPlaybackEnabled: true,
      });

      await expect(service.playback('video-1', 'customer-1')).resolves.toEqual({
        type: 'mp4',
        url: 'https://signed-download.example',
        expiresIn: 3600,
      });
      expect(mockCloudflareStreamService.buildHlsManifestUrl).not.toHaveBeenCalled();
    });

    it('blocks unauthenticated/unenrolled students before generating Stream playback tokens', async () => {
      access.assertEnrolled.mockRejectedValueOnce(new ForbiddenException('You are not enrolled in this course'));
      mockCloudflareStreamService.isPlaybackEnabled.mockReturnValue(true);
      prisma.recordedVideo.findUnique.mockResolvedValue({
        ...mockVideo,
        r2ObjectKey: 'courses/course-1/videos/random.mp4',
        uploadStatus: 'READY',
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.READY,
        streamPlaybackEnabled: true,
      });

      await expect(service.playback('video-1', 'stranger-1')).rejects.toThrow(ForbiddenException);
      expect(mockCloudflareStreamService.buildHlsManifestUrl).not.toHaveBeenCalled();
    });

    it('rejects Stream webhook with invalid signature or missing rawBody and updates status on valid signature', async () => {
      await expect(
        service.handleStreamWebhook('time=1700000000,sig1=abcd', undefined, { uid: 'stream-uid-1' }),
      ).rejects.toThrow(UnauthorizedException);

      mockCloudflareStreamService.verifyWebhookSignature.mockReturnValueOnce(false);
      await expect(
        service.handleStreamWebhook('bad', '{}', { uid: 'stream-uid-1' }),
      ).rejects.toThrow(UnauthorizedException);

      mockCloudflareStreamService.verifyWebhookSignature.mockReturnValueOnce(true);
      prisma.recordedVideo.findUnique = jest.fn().mockResolvedValue({
        ...mockVideo,
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.PROCESSING,
        streamDurationSec: null,
      });
      prisma.recordedVideo.update.mockResolvedValue({ ...mockVideo, streamStatus: StreamVideoStatus.READY });

      await expect(
        service.handleStreamWebhook(
          'time=1700000000,sig1=abcd',
          '{"uid":"stream-uid-1","readyToStream":true}',
          { uid: 'stream-uid-1', readyToStream: true, status: { state: 'ready' }, duration: 120 },
        ),
      ).resolves.toEqual({
        received: true,
        updated: true,
        status: StreamVideoStatus.READY,
      });

      // Out-of-order PROCESSING webhook must not downgrade an already READY video
      mockCloudflareStreamService.verifyWebhookSignature.mockReturnValueOnce(true);
      prisma.recordedVideo.findUnique = jest.fn().mockResolvedValue({
        ...mockVideo,
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.READY,
      });
      prisma.recordedVideo.update.mockClear();
      await expect(
        service.handleStreamWebhook(
          'time=1700000001,sig1=abcd',
          '{"uid":"stream-uid-1","status":{"state":"inprogress"}}',
          { uid: 'stream-uid-1', readyToStream: false, status: { state: 'inprogress' } },
        ),
      ).resolves.toEqual({
        received: true,
        updated: false,
        status: StreamVideoStatus.READY,
      });
      expect(prisma.recordedVideo.update).not.toHaveBeenCalled();

      // FAILED webhook disables streamPlaybackEnabled so playback falls back to R2
      mockCloudflareStreamService.verifyWebhookSignature.mockReturnValueOnce(true);
      prisma.recordedVideo.findUnique = jest.fn().mockResolvedValue({
        ...mockVideo,
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.PROCESSING,
      });
      await expect(
        service.handleStreamWebhook(
          'time=1700000002,sig1=abcd',
          '{"uid":"stream-uid-1","status":{"state":"error"}}',
          {
            uid: 'stream-uid-1',
            readyToStream: false,
            status: { state: 'error', errorReasonText: 'Unsupported codec' },
          },
        ),
      ).resolves.toEqual({
        received: true,
        updated: true,
        status: StreamVideoStatus.FAILED,
      });
      expect(prisma.recordedVideo.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            streamStatus: StreamVideoStatus.FAILED,
            streamError: 'Unsupported codec',
            streamPlaybackEnabled: false,
          }),
        }),
      );
    });

    it('prevents duplicate Stream copies when PENDING/PROCESSING/READY and leaves DB untouched on API failure', async () => {
      for (const status of [
        StreamVideoStatus.PENDING,
        StreamVideoStatus.PROCESSING,
        StreamVideoStatus.READY,
      ]) {
        prisma.recordedVideo.findUnique.mockResolvedValueOnce({
          ...mockVideo,
          r2ObjectKey: 'courses/course-1/videos/random.mp4',
          uploadStatus: 'READY',
          streamUid: 'stream-uid-existing',
          streamStatus: status,
          streamPlaybackEnabled: false,
        });
        await expect(service.copyVideoToStream('video-1')).resolves.toEqual({
          id: 'video-1',
          streamUid: 'stream-uid-existing',
          streamStatus: status,
          streamPlaybackEnabled: false,
        });
      }
      expect(mockCloudflareStreamService.copyFromUrl).not.toHaveBeenCalled();

      // Failed Cloudflare API call must not mutate RecordedVideo
      prisma.recordedVideo.findUnique.mockResolvedValueOnce({
        ...mockVideo,
        r2ObjectKey: 'courses/course-1/videos/random.mp4',
        uploadStatus: 'READY',
        streamUid: null,
        streamStatus: null,
      });
      mockCloudflareStreamService.copyFromUrl.mockRejectedValueOnce(new Error('Timeout'));
      prisma.recordedVideo.update.mockClear();
      await expect(service.copyVideoToStream('video-1')).rejects.toThrow('Timeout');
      expect(prisma.recordedVideo.update).not.toHaveBeenCalled();
    });

    it('syncs Stream status and enforces READY check when toggling Stream playback', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValueOnce({
        ...mockVideo,
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.PROCESSING,
        streamDurationSec: null,
      });
      mockCloudflareStreamService.getVideoStatus.mockResolvedValueOnce({
        uid: 'stream-uid-1',
        status: StreamVideoStatus.READY,
        readyToStream: true,
        durationSec: 420,
      });
      prisma.recordedVideo.update.mockResolvedValueOnce({
        id: 'video-1',
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.READY,
        streamPlaybackEnabled: false,
        streamDurationSec: 420,
      });
      await expect(service.syncVideoStreamStatus('video-1')).resolves.toEqual({
        id: 'video-1',
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.READY,
        streamPlaybackEnabled: false,
        streamDurationSec: 420,
      });

      // Cannot enable playback while PROCESSING
      prisma.recordedVideo.findUnique.mockResolvedValueOnce({
        ...mockVideo,
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.PROCESSING,
      });
      await expect(service.setStreamPlaybackEnabled('video-1', true)).rejects.toThrow(
        BadRequestException,
      );

      // Can disable playback immediately for rollback
      prisma.recordedVideo.findUnique.mockResolvedValueOnce({
        ...mockVideo,
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.READY,
        streamPlaybackEnabled: true,
      });
      prisma.recordedVideo.update.mockResolvedValueOnce({
        id: 'video-1',
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.READY,
        streamPlaybackEnabled: false,
      });
      await expect(service.setStreamPlaybackEnabled('video-1', false)).resolves.toEqual({
        id: 'video-1',
        streamUid: 'stream-uid-1',
        streamStatus: StreamVideoStatus.READY,
        streamPlaybackEnabled: false,
      });
    });

    it('rejects PENDING R2 videos before enrollment or URL generation', async () => {
      prisma.recordedVideo.findUnique.mockResolvedValue({ ...mockVideo, r2ObjectKey: 'courses/course-1/videos/random.mp4', uploadStatus: 'PENDING' });
      await expect(service.playback('video-1', 'customer-1')).rejects.toThrow(NotFoundException);
      expect(mockR2StorageService.signedDownload).not.toHaveBeenCalled();
    });

    it('does not expose private R2 object keys in catalog responses', async () => {
      prisma.course.findUnique.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.recordedVideo.findMany.mockResolvedValue([
        { ...mockVideo, r2ObjectKey: 'courses/course-1/videos/random.mp4' },
      ]);

      const [result] = await service.findByCourse('course-1');
      expect(result).toEqual(expect.objectContaining({ isR2Backed: true, hasStreamUid: false }));
      expect(result).not.toHaveProperty('r2ObjectKey');
      expect(result).not.toHaveProperty('videoUrl');
      expect(result).not.toHaveProperty('streamUid');
    });
  });
});
