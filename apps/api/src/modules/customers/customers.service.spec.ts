import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';

const mockPrismaService = {
  customer: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
  },
};

const mockNotificationsService = {
  sendCourseInvitation: jest.fn(() => Promise.resolve()),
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
});
