import { Test, TestingModule } from '@nestjs/testing';
import { PaymentStatus } from '@prisma/client';
import { AnalyticsService } from './analytics.service';
import { PrismaService } from '../../prisma/prisma.service';

const mockPrismaService = {
  customer: {
    count: jest.fn(),
    findMany: jest.fn(),
  },
  course: {
    count: jest.fn(),
    findMany: jest.fn(),
  },
  trainer: {
    count: jest.fn(),
  },
  enrollment: {
    count: jest.fn(),
    findMany: jest.fn(),
  },
  certificate: {
    count: jest.fn(),
  },
  payment: {
    findMany: jest.fn(),
    groupBy: jest.fn(),
  },
};

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('dashboard', () => {
    it('should aggregate stats, revenue buckets and recent activity', async () => {
      const now = new Date();
      prisma.customer.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(2);
      prisma.course.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(4);
      prisma.trainer.count.mockResolvedValue(3);
      prisma.enrollment.count
        .mockResolvedValueOnce(7)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(20)
        .mockResolvedValueOnce(3);
      prisma.certificate.count.mockResolvedValue(6);
      prisma.payment.findMany
        .mockResolvedValueOnce([
          { amount: 1000, paidAt: now },
          { amount: 2500, paidAt: now },
          { amount: 500, paidAt: new Date(now.getTime() - 30 * 24 * 3600 * 1000) },
        ])
        .mockResolvedValueOnce([]);
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enrollment-1',
          enrolledAt: now,
          customer: { name: 'John' },
          course: { title: 'Web Dev' },
        },
      ]);

      const result = await service.dashboard();

      expect(result.stats.customers).toBe(10);
      expect(result.stats.publishedCourses).toBe(4);
      expect(result.stats.enrollments).toBe(20);
      expect(result.stats.revenue).toEqual(
        expect.objectContaining({
          today: 3500,
          week: 3500,
          month: 3500,
          total: 4000,
        }),
      );
      expect(result.recentActivity).toHaveLength(1);
    });
  });

  describe('revenue', () => {
    it('should build a daily series and total', async () => {
      const today = new Date();
      prisma.payment.findMany.mockResolvedValue([
        { amount: 1000, paidAt: today },
        { amount: 500, paidAt: today },
      ]);

      const result = await service.revenue(3);

      expect(prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: PaymentStatus.CAPTURED,
            paidAt: { gte: expect.any(Date) },
          }),
        }),
      );
      expect(result.series).toHaveLength(3);
      expect(result.total).toBe(1500);
    });
  });

  describe('enrollments', () => {
    it('should count enrollments per day', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        { enrolledAt: new Date() },
        { enrolledAt: new Date() },
      ]);

      const result = await service.enrollments(2);

      expect(result.series).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  describe('courses', () => {
    it('should return the top 5 courses by enrollment count', async () => {
      prisma.course.findMany.mockResolvedValue([
        {
          id: 'course-1',
          title: 'Web Dev',
          _count: { enrollments: 10 },
          enrollments: [{ plan: { price: 5000 } }, { plan: { price: 5000 } }],
        },
        {
          id: 'course-2',
          title: 'AI',
          _count: { enrollments: 2 },
          enrollments: [],
        },
      ]);

      const result = await service.courses();

      expect(result.top).toHaveLength(2);
      expect(result.top[0]).toEqual(
        expect.objectContaining({ id: 'course-1', enrollments: 10, revenue: 10000 }),
      );
    });
  });

  describe('customers', () => {
    it('should return totals and recent customers', async () => {
      prisma.customer.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(3);
      prisma.customer.findMany.mockResolvedValue([{ id: 'customer-1' }]);

      const result = await service.customers();

      expect(result.total).toBe(10);
      expect(result.newThisMonth).toBe(3);
      expect(result.recent).toHaveLength(1);
    });
  });

  describe('payments', () => {
    it('should bucket payments by status', async () => {
      prisma.payment.groupBy.mockResolvedValue([
        { status: PaymentStatus.CAPTURED, _count: { status: 2 }, _sum: { amount: 7000 } },
        { status: PaymentStatus.FAILED, _count: { status: 1 }, _sum: { amount: 1000 } },
      ]);

      const result = await service.payments();

      expect(result.total).toBe(3);
      expect(result.byStatus[PaymentStatus.CAPTURED]).toEqual({
        count: 2,
        amount: 7000,
      });
      expect(result.byStatus[PaymentStatus.CREATED]).toEqual({
        count: 0,
        amount: 0,
      });
    });
  });
});
