import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ContactDetailsService } from '../../common/services/contact-details.service';

const mockPrismaService = {
  customer: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
  },
  course: {
    findFirst: jest.fn(),
  },
  enrollment: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  courseAccessInvitation: {
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};

const mockNotificationsService = {
  sendCourseInvitation: jest.fn(() => Promise.resolve()),
  sendCustomerInvitation: jest.fn(() => Promise.resolve()),
};

const mockAuditLogService = {
  record: jest.fn(() => Promise.resolve()),
  log: jest.fn(() => Promise.resolve()),
};

const mockCustomer = {
  id: 'customer-1',
  name: 'John Doe',
  email: 'john@example.com',
  mobile: '9876543210',
  deletedAt: null,
};

describe('CustomersService', () => {
  let service: CustomersService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationsService, useValue: mockNotificationsService },
        { provide: AuditLogService, useValue: mockAuditLogService },
        // The real validator — a profile update writes a phone number, and a
        // stub would let an invalid one through.
        { provide: ContactDetailsService, useClass: ContactDetailsService },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated customers with default pagination', async () => {
      prisma.customer.findMany.mockResolvedValue([mockCustomer]);
      prisma.customer.count.mockResolvedValue(1);

      const result = await service.findAll();

      expect(prisma.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 10 }),
      );
      expect(result.meta).toEqual({
        total: 1,
        page: 1,
        pageSize: 10,
        pageCount: 1,
      });
    });

    it('should search across name, email and mobile', async () => {
      prisma.customer.findMany.mockResolvedValue([]);
      prisma.customer.count.mockResolvedValue(0);

      await service.findAll({ search: 'john', page: 2, pageSize: 5 });

      expect(prisma.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            deletedAt: null,
            OR: expect.arrayContaining([
              expect.objectContaining({ name: expect.any(Object) }),
              expect.objectContaining({ email: expect.any(Object) }),
              expect.objectContaining({ mobile: expect.any(Object) }),
            ]),
          }),
          skip: 5,
          take: 5,
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a customer with enrollments and payments', async () => {
      prisma.customer.findUnique.mockResolvedValue({
        ...mockCustomer,
        enrollments: [],
        payments: [],
      });

      const result = await service.findOne('customer-1');

      expect(prisma.customer.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'customer-1' } }),
      );
      expect(result.id).toBe('customer-1');
    });

    it('should throw NotFoundException when soft-deleted', async () => {
      prisma.customer.findUnique.mockResolvedValue({
        ...mockCustomer,
        deletedAt: new Date(),
      });

      await expect(service.findOne('customer-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.customer.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should soft-delete an existing customer', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.customer.update.mockResolvedValue({
        ...mockCustomer,
        deletedAt: new Date(),
      });

      const result = await service.remove('customer-1');

      expect(prisma.customer.update).toHaveBeenCalledWith({
        where: { id: 'customer-1' },
        data: { deletedAt: expect.any(Date) },
      });
      expect(result).toEqual({ message: 'Customer deleted successfully' });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.customer.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update customer profile fields', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.customer.update.mockResolvedValue({
        ...mockCustomer,
        name: 'John Updated',
        city: 'Chennai',
      });

      const result = await service.update('customer-1', {
        name: 'John Updated',
        city: 'Chennai',
      });

      expect(prisma.customer.update).toHaveBeenCalledWith({
        where: { id: 'customer-1' },
        data: { name: 'John Updated', mobile: undefined, city: 'Chennai', state: undefined },
      });
      expect(result.name).toBe('John Updated');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.customer.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getProfile', () => {
    it('should return a customer profile without sensitive lists', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);

      const result = await service.getProfile('customer-1');

      expect(prisma.customer.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'customer-1', deletedAt: null },
          select: expect.objectContaining({ email: true }),
        }),
      );
      expect(result.id).toBe('customer-1');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.customer.findFirst.mockResolvedValue(null);

      await expect(service.getProfile('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateMe', () => {
    it('should delegate to update', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.customer.update.mockResolvedValue({ ...mockCustomer, mobile: '9000000000' });

      const result = await service.updateMe('customer-1', { mobile: '9000000000' });

      expect(result.mobile).toBe('9000000000');
    });
  });

  describe('inviteCustomer', () => {
    const mockCourse = {
      id: 'course-1',
      title: 'Claude AI Masterclass',
      slug: 'claude-ai-masterclass',
      isFree: false,
      plans: [{ id: 'plan-1', planName: 'Standard', price: 1999 }],
    };

    it('should invite customer with FREE access, create active enrollment, and mark invitation USED', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.customer.findUnique.mockResolvedValue(null);
      prisma.customer.create.mockResolvedValue(mockCustomer);
      prisma.courseAccessInvitation.create.mockResolvedValue({
        id: 'inv-1',
        token: 'test-token-free',
        accessType: 'FREE',
        price: 0,
        status: 'USED',
      });
      prisma.enrollment.findUnique.mockResolvedValue(null);
      prisma.enrollment.create.mockResolvedValue({
        id: 'enr-1',
        status: 'ACTIVE',
      });

      const result = await service.inviteCustomer({
        name: 'Ravi Kumar',
        email: 'ravi@example.com',
        courseId: 'course-1',
        accessType: 'FREE',
      });

      expect(result.isNewCustomer).toBe(true);
      expect(result.enrollment?.status).toBe('ACTIVE');
      expect(prisma.courseAccessInvitation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            accessType: 'FREE',
            price: 0,
            status: 'USED',
          }),
        }),
      );
      expect(mockNotificationsService.sendCustomerInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          accessType: 'Free Access',
          price: 0,
        }),
      );
    });

    it('should invite customer with ADMIN_ACCESS at ₹0 and create active enrollment', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.courseAccessInvitation.create.mockResolvedValue({
        id: 'inv-2',
        token: 'test-token-admin-zero',
        accessType: 'ADMIN_ACCESS',
        price: 0,
        status: 'USED',
      });
      prisma.enrollment.findUnique.mockResolvedValue(null);
      prisma.enrollment.create.mockResolvedValue({
        id: 'enr-2',
        status: 'ACTIVE',
      });

      const result = await service.inviteCustomer({
        name: 'John Doe',
        email: 'john@example.com',
        courseId: 'course-1',
        accessType: 'ADMIN_ACCESS',
        price: 0,
      });

      expect(result.enrollment?.status).toBe('ACTIVE');
      expect(prisma.courseAccessInvitation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            accessType: 'ADMIN_ACCESS',
            price: 0,
            status: 'USED',
          }),
        }),
      );
    });

    it('should invite customer with ADMIN_ACCESS at custom price > 0, create PENDING invitation without active enrollment', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.courseAccessInvitation.create.mockResolvedValue({
        id: 'inv-3',
        token: 'test-token-admin-paid',
        accessType: 'ADMIN_ACCESS',
        price: 499,
        status: 'PENDING',
      });

      const result = await service.inviteCustomer({
        name: 'John Doe',
        email: 'john@example.com',
        courseId: 'course-1',
        accessType: 'ADMIN_ACCESS',
        price: 499,
      });

      expect(result.enrollment).toBeNull();
      expect(prisma.enrollment.create).not.toHaveBeenCalled();
      expect(prisma.courseAccessInvitation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            accessType: 'ADMIN_ACCESS',
            price: 499,
            status: 'PENDING',
          }),
        }),
      );
      expect(mockNotificationsService.sendCustomerInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          accessType: 'Admin Access (Special Offer: ₹499)',
          price: 499,
        }),
      );
    });

    it('should reject ADMIN_ACCESS if custom price exceeds standard course price', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);

      await expect(
        service.inviteCustomer({
          name: 'John Doe',
          email: 'john@example.com',
          courseId: 'course-1',
          accessType: 'ADMIN_ACCESS',
          price: 2500, // Course price is 1999
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject ADMIN_ACCESS if price is negative', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);

      await expect(
        service.inviteCustomer({
          name: 'John Doe',
          email: 'john@example.com',
          courseId: 'course-1',
          accessType: 'ADMIN_ACCESS',
          price: -100,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should invite customer with PAID_COURSE_INVITATION at normal course price without creating active enrollment', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.courseAccessInvitation.create.mockResolvedValue({
        id: 'inv-4',
        token: 'test-token-paid-invite',
        accessType: 'PAID_COURSE_INVITATION',
        price: 1999,
        status: 'PENDING',
      });

      const result = await service.inviteCustomer({
        name: 'John Doe',
        email: 'john@example.com',
        courseId: 'course-1',
        accessType: 'PAID_COURSE_INVITATION',
      });

      expect(result.enrollment).toBeNull();
      expect(prisma.enrollment.create).not.toHaveBeenCalled();
      expect(prisma.courseAccessInvitation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            accessType: 'PAID_COURSE_INVITATION',
            price: 1999,
            status: 'PENDING',
          }),
        }),
      );
    });
  });

  describe('importCustomers', () => {
    const mockCourse = {
      id: 'course-1',
      title: 'Claude AI Masterclass',
      isFree: false,
      plans: [{ id: 'plan-1', planName: 'Standard', price: 1999 }],
    };

    it('should import bulk customers with FREE access and create active enrollments', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.customer.findUnique.mockResolvedValue(null);
      prisma.customer.create.mockResolvedValue(mockCustomer);
      prisma.courseAccessInvitation.create.mockResolvedValue({ id: 'inv-b-1' });
      prisma.enrollment.findUnique.mockResolvedValue(null);
      prisma.enrollment.create.mockResolvedValue({ id: 'enr-b-1' });

      const result = await service.importCustomers({
        courseId: 'course-1',
        accessType: 'FREE',
        customers: [
          { name: 'User 1', email: 'user1@example.com' },
          { name: 'User 2', email: 'user2@example.com' },
        ],
      });

      expect(result.total).toBe(2);
      expect(result.createdCustomers).toBe(2);
      expect(result.createdEnrollments).toBe(2);
    });

    it('should import bulk customers with PAID_COURSE_INVITATION without creating active enrollments', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.customer.findUnique.mockResolvedValue(null);
      prisma.customer.create.mockResolvedValue(mockCustomer);
      prisma.courseAccessInvitation.create.mockResolvedValue({ id: 'inv-b-2' });

      const result = await service.importCustomers({
        courseId: 'course-1',
        accessType: 'PAID_COURSE_INVITATION',
        customers: [
          { name: 'User 1', email: 'user1@example.com' },
        ],
      });

      expect(result.total).toBe(1);
      expect(result.createdEnrollments).toBe(0); // No active enrollment for paid invitation
      expect(prisma.enrollment.create).not.toHaveBeenCalled();
    });
  });
});

