import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { RecordedVideosService } from './recorded-videos.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';

const mockPrismaService = {
  course: {
    findUnique: jest.fn(),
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
  },
};

const mockEnrollmentAccessService = {
  assertEnrolled: jest.fn(() => Promise.resolve({ id: 'enrollment-1' })),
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
};

describe('RecordedVideosService', () => {
  let service: RecordedVideosService;
  let prisma: typeof mockPrismaService;
  let access: typeof mockEnrollmentAccessService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecordedVideosService,
        { provide: PrismaService, useValue: mockPrismaService },
        {
          provide: EnrollmentAccessService,
          useValue: mockEnrollmentAccessService,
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
});
