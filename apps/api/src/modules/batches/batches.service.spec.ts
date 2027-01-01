import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EnrollmentStatus } from '@prisma/client';
import { BatchesService } from './batches.service';
import { PrismaService } from '../../prisma/prisma.service';

const mockPrismaService = {
  course: {
    findFirst: jest.fn(),
  },
  batch: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  customer: {
    findMany: jest.fn(),
  },
  enrollment: {
    findMany: jest.fn(),
    updateMany: jest.fn(),
  },
};

const mockBatch = {
  id: 'batch-1',
  name: 'Morning Batch',
  courseId: 'course-1',
  trainerId: 'trainer-1',
  slotTime: '09:00',
  startDate: new Date('2026-08-01'),
  endDate: new Date('2026-09-30'),
  meetingLink: null,
};

const mockCreateDto = {
  name: 'Morning Batch',
  courseId: 'course-1',
  trainerId: 'trainer-1',
  slotTime: '09:00',
};

describe('BatchesService', () => {
  let service: BatchesService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BatchesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<BatchesService>(BatchesService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a batch for an existing course without a slot conflict', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.batch.findFirst.mockResolvedValue(null);
      prisma.batch.create.mockResolvedValue(mockBatch);

      const result = await service.create(mockCreateDto);

      expect(prisma.batch.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Morning Batch',
            courseId: 'course-1',
            trainerId: 'trainer-1',
            slotTime: '09:00',
          }),
        }),
      );
      expect(result.id).toBe('batch-1');
    });

    it('should throw NotFoundException when the course does not exist', async () => {
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.batch.create).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when the trainer slot is taken', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.batch.findFirst.mockResolvedValue(mockBatch);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.batch.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return batches filtered by course and search', async () => {
      prisma.batch.findMany.mockResolvedValue([mockBatch]);

      const result = await service.findAll({ courseId: 'course-1', search: 'Morning' });

      expect(prisma.batch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            courseId: 'course-1',
            OR: [{ name: { contains: 'Morning', mode: 'insensitive' } }],
          }),
          orderBy: { startDate: 'asc' },
        }),
      );
      expect(result.meta.total).toBe(1);
    });
  });

  describe('findOne', () => {
    it('should return a batch with enrollments', async () => {
      prisma.batch.findFirst.mockResolvedValue({
        ...mockBatch,
        enrollments: [],
      });

      const result = await service.findOne('batch-1');

      expect(result.id).toBe('batch-1');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.batch.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findMy', () => {
    it('should return batches from the customer active enrollments', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        { batchId: 'batch-1' },
        { batchId: 'batch-1' },
        { batchId: null },
      ]);
      prisma.batch.findMany.mockResolvedValue([mockBatch]);

      const result = await service.findMy('customer-1');

      expect(prisma.enrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            customerId: 'customer-1',
            status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
            batchId: { not: null },
          },
        }),
      );
      expect(prisma.batch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { in: ['batch-1'] } } }),
      );
      expect(result.data).toHaveLength(1);
    });

    it('should return an empty result when the customer has no batches', async () => {
      prisma.enrollment.findMany.mockResolvedValue([]);

      const result = await service.findMy('customer-1');

      expect(result).toEqual({ data: [], meta: { total: 0 } });
      expect(prisma.batch.findMany).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update an existing batch', async () => {
      prisma.batch.findUnique.mockResolvedValue(mockBatch);
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.batch.findFirst.mockResolvedValue(null);
      prisma.batch.update.mockResolvedValue({ ...mockBatch, name: 'Evening Batch' });

      const result = await service.update('batch-1', { name: 'Evening Batch' });

      expect(prisma.batch.update).toHaveBeenCalledWith({
        where: { id: 'batch-1' },
        data: expect.objectContaining({ name: 'Evening Batch' }),
      });
      expect(result.name).toBe('Evening Batch');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.batch.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should delete an existing batch', async () => {
      prisma.batch.findUnique.mockResolvedValue(mockBatch);
      prisma.batch.delete.mockResolvedValue(mockBatch);

      const result = await service.remove('batch-1');

      expect(prisma.batch.delete).toHaveBeenCalledWith({ where: { id: 'batch-1' } });
      expect(result).toEqual({ message: 'Batch deleted successfully' });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.batch.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('assignCustomers', () => {
    it('should assign customers to a batch linked to a course', async () => {
      prisma.batch.findUnique.mockResolvedValue(mockBatch);
      prisma.customer.findMany.mockResolvedValue([
        { id: 'customer-1' },
        { id: 'customer-2' },
      ]);
      prisma.enrollment.updateMany.mockResolvedValue({ count: 2 });

      const result = await service.assignCustomers('batch-1', ['customer-1', 'customer-2']);

      expect(prisma.enrollment.updateMany).toHaveBeenCalledWith({
        where: {
          customerId: { in: ['customer-1', 'customer-2'] },
          courseId: 'course-1',
        },
        data: { batchId: 'batch-1' },
      });
      expect(result.count).toBe(2);
    });

    it('should throw BadRequestException when the batch has no course', async () => {
      prisma.batch.findUnique.mockResolvedValue({ ...mockBatch, courseId: null });

      await expect(
        service.assignCustomers('batch-1', ['customer-1']),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when no valid customers are selected', async () => {
      prisma.batch.findUnique.mockResolvedValue(mockBatch);
      prisma.customer.findMany.mockResolvedValue([]);

      await expect(
        service.assignCustomers('batch-1', ['ghost']),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
