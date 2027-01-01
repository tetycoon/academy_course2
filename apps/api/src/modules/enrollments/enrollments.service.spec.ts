import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { EnrollmentStatus } from '@prisma/client';
import { EnrollmentsService } from './enrollments.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CertificatesService } from '../certificates/certificates.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { RequestContextService } from '../../common/context/request-context';

const mockPrismaService = {
  enrollment: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
  },
  trainer: {
    findFirst: jest.fn(),
  },
  batch: {
    findFirst: jest.fn(),
  },
  watchProgress: {
    findMany: jest.fn(),
    count: jest.fn(),
  },
  recordedVideo: {
    findMany: jest.fn(),
  },
};

const mockCertificatesService = {
  issueAndSendForCompletedEnrollment: jest.fn(() => Promise.resolve()),
};

const mockNotificationsService = {
  sendTrainerAssigned: jest.fn(() => Promise.resolve()),
  sendSlotAssigned: jest.fn(() => Promise.resolve()),
  sendCourseCompleted: jest.fn(() => Promise.resolve()),
};

const mockAuditLogService = {
  record: jest.fn(() => Promise.resolve()),
};

const mockEnrollment = {
  id: 'enrollment-1',
  customerId: 'customer-1',
  courseId: 'course-1',
  trainerId: null,
  batchId: null,
  status: EnrollmentStatus.ACTIVE,
  progress: 40,
};

const mockTrainer = { id: 'trainer-1', name: 'Trainer A', deletedAt: null };
const mockBatch = {
  id: 'batch-1',
  name: 'Batch A',
  courseId: 'course-1',
  slotTime: '18:00',
  startDate: new Date('2026-08-01'),
};

describe('EnrollmentsService', () => {
  let service: EnrollmentsService;
  let prisma: typeof mockPrismaService;
  let notifications: typeof mockNotificationsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnrollmentsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationsService, useValue: mockNotificationsService },
        { provide: CertificatesService, useValue: mockCertificatesService },
        { provide: AuditLogService, useValue: mockAuditLogService },
        // No HTTP request in a unit test, so no device context — which is
        // exactly how a queue worker or scheduled job sees it too.
        { provide: RequestContextService, useValue: { deviceId: () => undefined, get: () => undefined } },
      ],
    }).compile();

    service = module.get<EnrollmentsService>(EnrollmentsService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
    notifications = module.get<NotificationsService>(
      NotificationsService,
    ) as unknown as typeof mockNotificationsService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated enrollments with default pagination', async () => {
      prisma.enrollment.findMany.mockResolvedValue([mockEnrollment]);
      prisma.enrollment.count.mockResolvedValue(1);

      const result = await service.findAll();

      expect(prisma.enrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 10 }),
      );
      expect(result.meta).toEqual({
        total: 1,
        page: 1,
        pageSize: 10,
        pageCount: 1,
      });
    });

    it('should apply search and status filters', async () => {
      prisma.enrollment.findMany.mockResolvedValue([]);
      prisma.enrollment.count.mockResolvedValue(0);

      await service.findAll({
        status: EnrollmentStatus.ACTIVE,
        search: 'john',
      });

      expect(prisma.enrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: EnrollmentStatus.ACTIVE,
            customer: expect.objectContaining({ OR: expect.any(Array) }),
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return an enrollment by id', async () => {
      prisma.enrollment.findFirst.mockResolvedValue(mockEnrollment);

      const result = await service.findOne('enrollment-1');

      expect(result).toEqual(mockEnrollment);
    });

    it('should scope to the customer when customerId is provided', async () => {
      prisma.enrollment.findFirst.mockResolvedValue(mockEnrollment);

      await service.findOne('enrollment-1', 'customer-1');

      expect(prisma.enrollment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'enrollment-1', customerId: 'customer-1' },
        }),
      );
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.enrollment.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findMy', () => {
    it('should exclude cancelled enrollments and merge watch stats', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enrollment-1',
          customerId: 'customer-1',
          courseId: 'course-1',
          course: {
            id: 'course-1',
            _count: { videos: 5 },
          },
        },
      ]);
      prisma.watchProgress.findMany.mockResolvedValue([
        { video: { courseId: 'course-1' }, completed: true },
        { video: { courseId: 'course-1' }, completed: false },
      ]);

      const result = await service.findMy('customer-1');

      expect(result.data[0]).toEqual(
        expect.objectContaining({
          totalVideos: 5,
          watchedVideos: 2,
          completedVideos: 1,
        }),
      );
      expect(prisma.enrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            customerId: 'customer-1',
            status: { not: EnrollmentStatus.CANCELLED },
          },
        }),
      );
    });
  });

  describe('assignTrainer', () => {
    it('should assign a trainer and dispatch a notification', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.recordedVideo.findMany.mockResolvedValue([]);
      prisma.trainer.findFirst.mockResolvedValue(mockTrainer);
      prisma.enrollment.update.mockResolvedValue({
        ...mockEnrollment,
        trainerId: 'trainer-1',
        customer: { id: 'customer-1', name: 'John', email: 'john@x.com', mobile: null },
        course: { id: 'course-1', title: 'Web Dev' },
        trainer: { id: 'trainer-1', name: 'Trainer A' },
      });

      const result = await service.assignTrainer('enrollment-1', 'trainer-1');

      expect(prisma.enrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'enrollment-1' },
          data: { trainerId: 'trainer-1' },
        }),
      );
      expect(notifications.sendTrainerAssigned).toHaveBeenCalledWith(
        expect.objectContaining({ trainerName: 'Trainer A' }),
      );
      expect(result).toBeDefined();
    });

    it('should throw BadRequestException when the trainer does not exist', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.trainer.findFirst.mockResolvedValue(null);

      await expect(
        service.assignTrainer('enrollment-1', 'missing'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.enrollment.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when the enrollment does not exist', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(null);

      await expect(
        service.assignTrainer('missing', 'trainer-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('assignBatch', () => {
    it('should assign a batch that belongs to the enrollment course', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.batch.findFirst.mockResolvedValue(mockBatch);
      prisma.enrollment.update.mockResolvedValue({
        ...mockEnrollment,
        batchId: 'batch-1',
        customer: { id: 'customer-1', name: 'John', email: 'john@x.com', mobile: null },
        course: { id: 'course-1', title: 'Web Dev' },
        batch: { id: 'batch-1', name: 'Batch A', slotTime: '18:00', startDate: mockBatch.startDate },
      });

      const result = await service.assignBatch('enrollment-1', 'batch-1');

      expect(prisma.batch.findFirst).toHaveBeenCalledWith({
        where: { id: 'batch-1', courseId: 'course-1' },
      });
      expect(notifications.sendSlotAssigned).toHaveBeenCalledWith(
        expect.objectContaining({ batchName: 'Batch A' }),
      );
      expect(result).toBeDefined();
    });

    it('should throw BadRequestException when the batch is for another course', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.batch.findFirst.mockResolvedValue(null);

      await expect(
        service.assignBatch('enrollment-1', 'other-batch'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateProgress', () => {
    it('should update the enrollment progress', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.enrollment.update.mockResolvedValue({
        ...mockEnrollment,
        progress: 75,
      });

      const result = await service.updateProgress('enrollment-1', 75);

      expect(prisma.enrollment.update).toHaveBeenCalledWith({
        where: { id: 'enrollment-1' },
        data: { progress: 75 },
      });
      expect(result.progress).toBe(75);
    });

    it('should throw NotFoundException when the enrollment does not exist', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(null);

      await expect(service.updateProgress('missing', 50)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('complete', () => {
    it('should mark the enrollment as completed and dispatch a notification', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.enrollment.update.mockResolvedValue({
        ...mockEnrollment,
        status: EnrollmentStatus.COMPLETED,
        progress: 100,
        completedAt: new Date(),
        customer: { id: 'customer-1', name: 'John', email: 'john@x.com', mobile: null },
        course: { id: 'course-1', title: 'Web Dev' },
      });

      const result = await service.complete('enrollment-1');

      expect(prisma.enrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'enrollment-1' },
          data: expect.objectContaining({
            status: EnrollmentStatus.COMPLETED,
            progress: 100,
          }),
        }),
      );
      expect(notifications.sendCourseCompleted).toHaveBeenCalledWith(
        expect.objectContaining({ courseTitle: 'Web Dev' }),
      );
      expect(mockCertificatesService.issueAndSendForCompletedEnrollment).toHaveBeenCalledWith('enrollment-1');
      expect(result.status).toBe(EnrollmentStatus.COMPLETED);
    });

    it('should throw NotFoundException when the enrollment does not exist', async () => {
      prisma.enrollment.findUnique.mockResolvedValue(null);

      await expect(service.complete('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
