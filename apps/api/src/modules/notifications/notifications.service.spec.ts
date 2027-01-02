import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  NotificationChannel,
  NotificationStatus,
  NotificationType,
} from '@prisma/client';
import { NotificationsService } from './notifications.service';
import { EmailService } from './providers/email.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationQueueService } from './queue/notification-queue.service';
import { NotificationTemplateService } from './templates/notification-template.service';

type CustomerRow = {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
};

type EnrollmentRow = { customerId: string };

const mockPrismaService = {
  notification: {
    create: jest.fn<Promise<{ id: string }>, [Record<string, unknown>]>(() =>
      Promise.resolve({ id: 'notif-1' }),
    ),
    findMany: jest.fn<Promise<unknown[]>, [Record<string, unknown>]>(() =>
      Promise.resolve([]),
    ),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn<Promise<number>, [Record<string, unknown>]>(() =>
      Promise.resolve(0),
    ),
    createMany: jest.fn<Promise<{ count: number }>, [Record<string, unknown>]>(
      () => Promise.resolve({ count: 0 }),
    ),
    updateMany: jest.fn<Promise<{ count: number }>, [Record<string, unknown>]>(
      () => Promise.resolve({ count: 1 }),
    ),
  },
  course: {
    findFirst: jest.fn(),
  },
  customer: {
    findMany: jest.fn<Promise<CustomerRow[]>, [Record<string, unknown>]>(() =>
      Promise.resolve([]),
    ),
  },
  enrollment: {
    findMany: jest.fn<Promise<EnrollmentRow[]>, [Record<string, unknown>]>(() =>
      Promise.resolve([]),
    ),
  },
};

const mockQueueService = {
  enqueueEmail: jest.fn(() => Promise.resolve()),
  enqueueWhatsapp: jest.fn(() => Promise.resolve()),
  enqueueBulkEmail: jest.fn(() => Promise.resolve(1)),
  enqueueBulkWhatsapp: jest.fn(() => Promise.resolve(1)),
};

const mockTemplateService = {
  getEmailSubject: jest.fn(
    (template: string, variables: Record<string, string>) =>
      `Subject ${template} ${variables.courseTitle ?? ''}`,
  ),
};

const mockConfigService = {
  get: jest.fn(
    (_key: string, defaultValue?: unknown) => defaultValue ?? 'dev-value',
  ),
};

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: typeof mockPrismaService;
  let queue: typeof mockQueueService;
  let templates: typeof mockTemplateService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationQueueService, useValue: mockQueueService },
        {
          provide: NotificationTemplateService,
          useValue: mockTemplateService,
        },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: EmailService, useValue: { send: jest.fn() } },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
    queue = module.get<NotificationQueueService>(
      NotificationQueueService,
    ) as unknown as typeof mockQueueService;
    templates = module.get<NotificationTemplateService>(
      NotificationTemplateService,
    ) as unknown as typeof mockTemplateService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendOtpEmail', () => {
    it('should enqueue an OTP email job', async () => {
      await service.sendOtpEmail('student@example.com', '123456');

      expect(templates.getEmailSubject).toHaveBeenCalledWith(
        'otp',
        expect.objectContaining({ otp: '123456' }),
      );
      expect(queue.enqueueEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'student@example.com',
          template: 'otp',
        }),
      );
    });
  });

  describe('sendPaymentConfirmation', () => {
    it('should create EMAIL + WHATSAPP records and enqueue both when mobile present', async () => {
      await service.sendPaymentConfirmation({
        customerId: 'customer-1',
        email: 'john@example.com',
        mobile: '9876543210',
        customerName: 'John Doe',
        courseTitle: 'Web Dev Bootcamp',
        planName: 'Pro',
        amount: 4999,
      });

      expect(prisma.notification.create).toHaveBeenCalledTimes(2);
      expect(prisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            customerId: 'customer-1',
            type: NotificationType.PAYMENT,
            channel: NotificationChannel.EMAIL,
            status: NotificationStatus.PENDING,
          }),
        }),
      );
      expect(queue.enqueueEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          notificationId: 'notif-1',
          template: 'payment-success',
        }),
      );
      expect(queue.enqueueWhatsapp).toHaveBeenCalledWith(
        expect.objectContaining({
          notificationId: 'notif-1',
          to: '9876543210',
          template: 'payment-success',
        }),
      );
    });

    it('should only enqueue email when the customer has no mobile', async () => {
      await service.sendPaymentConfirmation({
        customerId: 'customer-1',
        email: 'john@example.com',
        mobile: null,
        customerName: 'John Doe',
        courseTitle: 'Web Dev Bootcamp',
        planName: 'Pro',
        amount: 4999,
      });

      expect(prisma.notification.create).toHaveBeenCalledTimes(1);
      expect(queue.enqueueWhatsapp).not.toHaveBeenCalled();
    });
  });

  describe('sendNewCourseLaunch', () => {
    it('should enqueue bulk email + whatsapp for all customers', async () => {
      prisma.customer.findMany.mockResolvedValue([
        {
          id: 'customer-1',
          name: 'John Doe',
          email: 'john@example.com',
          mobile: '9876543210',
        },
        {
          id: 'customer-2',
          name: 'Jane Doe',
          email: 'jane@example.com',
          mobile: null,
        },
      ]);

      const result = await service.sendNewCourseLaunch({
        courseTitle: 'New AI Course',
        courseSlug: 'new-ai-course',
      });

      expect(result.count).toBe(2);
      expect(queue.enqueueBulkEmail).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ template: 'new-course' }),
        ]),
      );
      expect(queue.enqueueBulkWhatsapp).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ to: '9876543210' }),
        ]),
      );
    });

    it('should do nothing when there are no customers', async () => {
      prisma.customer.findMany.mockResolvedValue([]);

      const result = await service.sendNewCourseLaunch({
        courseTitle: 'New AI Course',
        courseSlug: 'new-ai-course',
      });

      expect(result.count).toBe(0);
      expect(queue.enqueueBulkEmail).not.toHaveBeenCalled();
      expect(queue.enqueueBulkWhatsapp).not.toHaveBeenCalled();
    });
  });

  describe('send (manual)', () => {
    it('should target customers enrolled in the given course', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        { customerId: 'customer-1' },
        { customerId: 'customer-2' },
      ]);
      prisma.customer.findMany.mockResolvedValue([
        {
          id: 'customer-1',
          name: 'John Doe',
          email: 'john@example.com',
          mobile: '9876543210',
        },
        {
          id: 'customer-2',
          name: 'Jane Doe',
          email: 'jane@example.com',
          mobile: null,
        },
      ]);

      const result = await service.send({
        courseId: 'course-1',
        type: NotificationType.NEW_COURSE,
        channel: NotificationChannel.EMAIL,
        title: 'Announcement',
        message: 'Hello',
      });

      expect(result.count).toBe(2);
      expect(queue.enqueueEmail).toHaveBeenCalledTimes(2);
    });
  });

  describe('findAll', () => {
    it('should apply channel and status filters for admin', async () => {
      await service.findAll({
        page: 1,
        pageSize: 10,
        channel: NotificationChannel.EMAIL,
        status: NotificationStatus.FAILED,
      });

      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            channel: NotificationChannel.EMAIL,
            status: NotificationStatus.FAILED,
          }),
          skip: 0,
          take: 10,
        }),
      );
    });

    it('should scope to the customer when a customerId is provided', async () => {
      await service.findAll({}, 'customer-1');

      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ customerId: 'customer-1' }),
        }),
      );
    });

    it('should collapse same-event email/whatsapp rows for the customer feed', async () => {
      const createdAt = new Date('2026-08-15T13:39:00.000Z');
      prisma.notification.findMany.mockResolvedValue([
        { id: 'n1', type: NotificationType.CERTIFICATE, title: 'Your certificate is ready', message: 'msg', channel: NotificationChannel.EMAIL, createdAt },
        { id: 'n2', type: NotificationType.CERTIFICATE, title: 'Your certificate is ready', message: 'msg', channel: NotificationChannel.WHATSAPP, createdAt: new Date('2026-08-15T13:39:00.200Z') },
        { id: 'n3', type: NotificationType.ENROLLMENT, title: 'Enrollment confirmed', message: 'other', channel: NotificationChannel.EMAIL, createdAt: new Date('2026-08-15T12:00:00.000Z') },
      ]);
      prisma.notification.count.mockResolvedValue(3);

      const result = await service.findAll({}, 'customer-1');

      expect(result.data.map((row) => (row as { id: string }).id)).toEqual([
        'n1',
        'n3',
      ]);
      expect(result.meta.total).toBe(3);
    });
  });

  describe('resend', () => {
    it('should re-queue a failed email notification', async () => {
      prisma.notification.findUnique.mockResolvedValue({
        id: 'notif-1',
        customerId: 'customer-1',
        type: NotificationType.ENROLLMENT,
        channel: NotificationChannel.EMAIL,
        title: 'Enrollment confirmed',
        message: 'You are enrolled',
        status: NotificationStatus.FAILED,
        metadata: {
          template: 'enrollment',
          subject: 'Welcome',
          variables: { customerName: 'John Doe', courseTitle: 'Web Dev' },
        },
        customer: {
          id: 'customer-1',
          name: 'John Doe',
          email: 'john@example.com',
          mobile: null,
        },
      });

      const result = await service.resend('notif-1');

      expect(result).toEqual({ message: 'Re-send queued', id: 'notif-1' });
      expect(queue.enqueueEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          notificationId: 'notif-1',
          to: 'john@example.com',
          template: 'enrollment',
        }),
      );
    });

    it('should reject resending an in-app notification', async () => {
      prisma.notification.findUnique.mockResolvedValue({
        id: 'notif-1',
        customerId: 'customer-1',
        type: NotificationType.ENROLLMENT,
        channel: NotificationChannel.IN_APP,
        title: 'Hi',
        message: null,
        status: NotificationStatus.FAILED,
        metadata: null,
        customer: null,
      });

      await expect(service.resend('notif-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('sendCourseContentAdded', () => {
    it('should suppress notifications if course is not PUBLISHED or is deleted', async () => {
      (prisma as any).course.findFirst.mockResolvedValue(null);

      const result = await service.sendCourseContentAdded({
        courseId: 'draft-course-1',
        contentType: 'RECORDED_VIDEO',
        contentId: 'vid-1',
        contentTitle: 'Intro to React',
      });

      expect(result).toEqual({ count: 0 });
      expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });

    it('should create notifications for eligible enrolled students using createMany and skipDuplicates', async () => {
      (prisma as any).course.findFirst.mockResolvedValue({
        id: 'course-1',
        title: 'Full Stack Bootcamp',
        slug: 'full-stack-bootcamp',
      });

      prisma.enrollment.findMany.mockResolvedValue([
        { customerId: 'cust-1' },
        { customerId: 'cust-2' },
        { customerId: 'cust-1' }, // duplicate enrollment record
      ]);

      (prisma.notification.createMany as jest.Mock).mockResolvedValue({
        count: 2,
      });

      const result = await service.sendCourseContentAdded({
        courseId: 'course-1',
        contentType: 'RECORDED_VIDEO',
        contentId: 'vid-1',
        contentTitle: 'State Management',
      });

      expect(result).toEqual({ count: 2 });
      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            customerId: 'cust-1',
            type: NotificationType.ENROLLMENT,
            channel: NotificationChannel.IN_APP,
            idempotencyKey: 'COURSE_CONTENT:course-1:RECORDED_VIDEO:vid-1',
            title: 'New Video Added',
            message: '"State Management" is now available in "Full Stack Bootcamp".',
          }),
          expect.objectContaining({
            customerId: 'cust-2',
            type: NotificationType.ENROLLMENT,
            channel: NotificationChannel.IN_APP,
            idempotencyKey: 'COURSE_CONTENT:course-1:RECORDED_VIDEO:vid-1',
          }),
        ]),
        skipDuplicates: true,
      });
    });

    it('should return count 0 if no students are enrolled', async () => {
      (prisma as any).course.findFirst.mockResolvedValue({
        id: 'course-1',
        title: 'Full Stack Bootcamp',
        slug: 'full-stack-bootcamp',
      });

      prisma.enrollment.findMany.mockResolvedValue([]);

      const result = await service.sendCourseContentAdded({
        courseId: 'course-1',
        contentType: 'MATERIAL',
        contentId: 'mat-1',
        contentTitle: 'Slides PDF',
      });

      expect(result).toEqual({ count: 0 });
      expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });
  });
});
