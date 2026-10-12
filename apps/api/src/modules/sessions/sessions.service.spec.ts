import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { EnrollmentStatus, SessionStatus } from '@prisma/client';
import { SessionsService } from './sessions.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { NotificationsService } from '../notifications/notifications.service';

const mockPrismaService = {
  course: {
    findFirst: jest.fn(),
  },
  batch: {
    findFirst: jest.fn(),
  },
  session: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  enrollment: {
    findMany: jest.fn(),
  },
};

const mockEnrollmentAccessService = {
  assertEnrolled: jest.fn(() => Promise.resolve({ id: 'enrollment-1' })),
};

const mockNotificationsService = {
  sendSessionReminder: jest.fn(() => Promise.resolve()),
  sendCourseContentAdded: jest.fn(() => Promise.resolve({ count: 1 })),
};

const mockSession = {
  id: 'session-1',
  courseId: 'course-1',
  trainerId: 'trainer-1',
  batchId: null,
  title: 'React Basics',
  meetingLink: 'https://meet.example.com/session-1',
  scheduledAt: new Date('2026-08-15T18:00:00Z'),
  duration: 60,
  status: SessionStatus.SCHEDULED,
};

const mockCreateDto = {
  courseId: 'course-1',
  trainerId: 'trainer-1',
  title: 'React Basics',
  meetingLink: 'https://meet.example.com/session-1',
  scheduledAt: '2026-08-15T18:00:00.000Z',
  duration: 60,
};

describe('SessionsService', () => {
  let service: SessionsService;
  let prisma: typeof mockPrismaService;
  let access: typeof mockEnrollmentAccessService;
  let notifications: typeof mockNotificationsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionsService,
        { provide: PrismaService, useValue: mockPrismaService },
        {
          provide: EnrollmentAccessService,
          useValue: mockEnrollmentAccessService,
        },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<SessionsService>(SessionsService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
    access = module.get<EnrollmentAccessService>(
      EnrollmentAccessService,
    ) as unknown as typeof mockEnrollmentAccessService;
    notifications = module.get<NotificationsService>(
      NotificationsService,
    ) as unknown as typeof mockNotificationsService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a session for an existing course', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.session.create.mockResolvedValue(mockSession);

      const result = await service.create(mockCreateDto);

      expect(prisma.session.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            courseId: 'course-1',
            title: 'React Basics',
            status: SessionStatus.SCHEDULED,
          }),
        }),
      );
      expect(result.id).toBe('session-1');
    });

    it('should throw NotFoundException when the course does not exist', async () => {
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when the batch belongs to another course', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.batch.findFirst.mockResolvedValue(null);

      await expect(
        service.create({ ...mockCreateDto, batchId: 'other-batch' }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.session.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return paginated sessions with filters', async () => {
      prisma.session.findMany.mockResolvedValue([mockSession]);
      prisma.session.count.mockResolvedValue(1);

      const result = await service.findAll({ courseId: 'course-1', status: SessionStatus.SCHEDULED });

      expect(prisma.session.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            courseId: 'course-1',
            status: SessionStatus.SCHEDULED,
          }),
          skip: 0,
          take: 10,
          orderBy: { scheduledAt: 'asc' },
        }),
      );
      expect(result.meta.total).toBe(1);
    });
  });

  describe('findUpcomingForCustomer', () => {
    it('should return upcoming live/scheduled sessions for enrolled courses', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        { courseId: 'course-1' },
        { courseId: 'course-2' },
      ]);
      prisma.session.findMany.mockResolvedValue([mockSession]);

      const result = await service.findUpcomingForCustomer('customer-1');

      expect(prisma.session.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            courseId: { in: ['course-1', 'course-2'] },
            scheduledAt: { gte: expect.any(Date) },
            status: { in: [SessionStatus.SCHEDULED, SessionStatus.LIVE] },
          }),
        }),
      );
      expect(result.data).toHaveLength(1);
    });

    it('should return an empty result when the customer has no enrollments', async () => {
      prisma.enrollment.findMany.mockResolvedValue([]);

      const result = await service.findUpcomingForCustomer('customer-1');

      expect(result).toEqual({ data: [], meta: { total: 0 } });
      expect(prisma.session.findMany).not.toHaveBeenCalled();
    });
  });

  describe('findForCustomerCourse', () => {
    it('should assert enrollment before returning sessions', async () => {
      prisma.session.findMany.mockResolvedValue([mockSession]);

      const result = await service.findForCustomerCourse('customer-1', 'course-1');

      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('findOne', () => {
    it('should return a session', async () => {
      prisma.session.findFirst.mockResolvedValue(mockSession);

      const result = await service.findOne('session-1');

      expect(result).toEqual(mockSession);
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.session.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update an existing session', async () => {
      prisma.session.findUnique.mockResolvedValue(mockSession);
      prisma.session.update.mockResolvedValue({ ...mockSession, title: 'React Advanced' });

      const result = await service.update('session-1', { title: 'React Advanced' });

      expect(prisma.session.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'session-1' },
          data: expect.objectContaining({ title: 'React Advanced' }),
        }),
      );
      expect(result.title).toBe('React Advanced');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.session.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { title: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should delete an existing session', async () => {
      prisma.session.findUnique.mockResolvedValue(mockSession);
      prisma.session.delete.mockResolvedValue(mockSession);

      const result = await service.remove('session-1');

      expect(prisma.session.delete).toHaveBeenCalledWith({ where: { id: 'session-1' } });
      expect(result).toEqual({ message: 'Session deleted successfully' });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.session.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('remind', () => {
    it('should queue reminders for all active/completed enrollments', async () => {
      prisma.session.findFirst.mockResolvedValue({
        ...mockSession,
        trainer: { id: 'trainer-1', name: 'Trainer A' },
        course: { id: 'course-1', title: 'Web Dev' },
      });
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enrollment-1',
          status: EnrollmentStatus.ACTIVE,
          customer: { id: 'customer-1', name: 'John', email: 'john@x.com', mobile: '9876543210' },
        },
        {
          id: 'enrollment-2',
          status: EnrollmentStatus.COMPLETED,
          customer: { id: 'customer-2', name: 'Jane', email: 'jane@x.com', mobile: null },
        },
      ]);

      const result = await service.remind('session-1');

      expect(notifications.sendSessionReminder).toHaveBeenCalledTimes(2);
      expect(notifications.sendSessionReminder).toHaveBeenCalledWith(
        expect.objectContaining({ sessionTitle: 'React Basics', trainerName: 'Trainer A' }),
      );
      expect(result.recipients).toBe(2);
    });

    it('should tolerate a failing reminder and still return a count', async () => {
      prisma.session.findFirst.mockResolvedValue({
        ...mockSession,
        trainer: null,
        course: { id: 'course-1', title: 'Web Dev' },
      });
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enrollment-1',
          status: EnrollmentStatus.ACTIVE,
          customer: { id: 'customer-1', name: 'John', email: 'john@x.com', mobile: null },
        },
      ]);
      notifications.sendSessionReminder.mockRejectedValue(
        new Error('queue down'),
      );

      const result = await service.remind('session-1');

      expect(result.recipients).toBe(0);
    });

    it('should throw NotFoundException when the session does not exist', async () => {
      prisma.session.findFirst.mockResolvedValue(null);

      await expect(service.remind('missing')).rejects.toThrow(NotFoundException);
    });
  });
});
