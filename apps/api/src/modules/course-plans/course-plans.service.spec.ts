import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CoursePlansService } from './course-plans.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCoursePlanDto } from './dto/create-course-plan.dto';

const mockPrismaService = {
  course: {
    findUnique: jest.fn(),
  },
  coursePlan: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  enrollment: {
    count: jest.fn(),
  },
};

const mockCourse = { id: 'course-1', deletedAt: null };
const mockPlan = { id: 'plan-1', courseId: 'course-1', planName: 'Self-Paced' };

const mockCreateDto = {
  courseId: 'course-1',
  planName: 'Self-Paced',
  price: 5999,
};

describe('CoursePlansService', () => {
  let service: CoursePlansService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursePlansService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CoursePlansService>(CoursePlansService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a plan for an existing course', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.coursePlan.findUnique.mockResolvedValue(null);
      prisma.coursePlan.create.mockResolvedValue(mockPlan);

      const result = await service.create(mockCreateDto);

      expect(prisma.coursePlan.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            courseId: 'course-1',
            planName: 'Self-Paced',
            price: 5999,
            certAvailable: true,
          }),
        }),
      );
      expect(result).toEqual(mockPlan);
    });

    it('should throw NotFoundException when course does not exist', async () => {
      prisma.course.findUnique.mockResolvedValue(null);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when plan name already exists for the course', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.coursePlan.findUnique.mockResolvedValue(mockPlan);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should create a plan using coursePrice alias and conventionalFee', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.coursePlan.findUnique.mockResolvedValue(null);
      prisma.coursePlan.create.mockResolvedValue({
        ...mockPlan,
        price: 7999,
        conventionalFee: 1200,
      });

      const result = await service.create({
        courseId: 'course-1',
        planName: 'Pro Plan',
        coursePrice: 7999,
        conventionalFee: 1200,
      });

      expect(prisma.coursePlan.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            courseId: 'course-1',
            planName: 'Pro Plan',
            price: 7999,
            conventionalFee: 1200,
          }),
        }),
      );
      expect(result.price).toBe(7999);
    });
  });

  describe('findByCourse', () => {
    it('should return plans for an existing course ordered by price', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.coursePlan.findMany.mockResolvedValue([mockPlan]);

      const result = await service.findByCourse('course-1');

      expect(prisma.coursePlan.findMany).toHaveBeenCalledWith({
        where: { courseId: 'course-1' },
        orderBy: { price: 'asc' },
      });
      expect(result).toEqual([mockPlan]);
    });

    it('should throw NotFoundException when course is soft-deleted', async () => {
      prisma.course.findUnique.mockResolvedValue({
        ...mockCourse,
        deletedAt: new Date(),
      });

      await expect(service.findByCourse('course-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update an existing plan', async () => {
      prisma.coursePlan.findUnique.mockResolvedValue(mockPlan);
      prisma.coursePlan.update.mockResolvedValue({
        ...mockPlan,
        price: 6999,
      });

      const result = await service.update('plan-1', { price: 6999 });

      expect(prisma.coursePlan.update).toHaveBeenCalledWith({
        where: { id: 'plan-1' },
        data: { price: 6999 },
      });
      expect(result.price).toBe(6999);
    });

    it('should update an existing plan with conventionalFee', async () => {
      prisma.coursePlan.findUnique.mockResolvedValue(mockPlan);
      prisma.coursePlan.update.mockResolvedValue({
        ...mockPlan,
        price: 6999,
        conventionalFee: 0,
      });

      const result = await service.update('plan-1', {
        coursePrice: 6999,
        conventionalFee: 0,
      });

      expect(prisma.coursePlan.update).toHaveBeenCalledWith({
        where: { id: 'plan-1' },
        data: expect.objectContaining({
          price: 6999,
          conventionalFee: 0,
        }),
      });
      expect(result.price).toBe(6999);
    });

    it('should throw NotFoundException when plan does not exist', async () => {
      prisma.coursePlan.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { price: 6999 })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('DTO Validation (CreateCoursePlanDto)', () => {
    it('should accept valid coursePrice, price, and conventionalFee', async () => {
      const dto = plainToInstance(CreateCoursePlanDto, {
        courseId: 'b7b89793-1b91-4c2c-8a1a-7b3b3a6b6d6e',
        planName: 'Pro Plan',
        price: 4999,
        conventionalFee: 500,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should accept coursePrice alias without price', async () => {
      const dto = plainToInstance(CreateCoursePlanDto, {
        courseId: 'b7b89793-1b91-4c2c-8a1a-7b3b3a6b6d6e',
        planName: 'Pro Plan',
        coursePrice: 4999,
        conventionalFee: 500,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should accept conventionalFee = 0', async () => {
      const dto = plainToInstance(CreateCoursePlanDto, {
        courseId: 'b7b89793-1b91-4c2c-8a1a-7b3b3a6b6d6e',
        planName: 'Pro Plan',
        price: 4999,
        conventionalFee: 0,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
      expect(dto.conventionalFee).toBe(0);
    });

    it('should accept conventionalFee left empty (empty string transforms to 0)', async () => {
      const dto = plainToInstance(CreateCoursePlanDto, {
        courseId: 'b7b89793-1b91-4c2c-8a1a-7b3b3a6b6d6e',
        planName: 'Pro Plan',
        price: 4999,
        conventionalFee: '',
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
      expect(dto.conventionalFee).toBe(0);
    });

    it('should reject negative conventionalFee', async () => {
      const dto = plainToInstance(CreateCoursePlanDto, {
        courseId: 'b7b89793-1b91-4c2c-8a1a-7b3b3a6b6d6e',
        planName: 'Pro Plan',
        price: 4999,
        conventionalFee: -50,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const feeError = errors.find((e) => e.property === 'conventionalFee');
      expect(feeError).toBeDefined();
    });

    it('should reject non-numeric conventionalFee', async () => {
      const dto = plainToInstance(CreateCoursePlanDto, {
        courseId: 'b7b89793-1b91-4c2c-8a1a-7b3b3a6b6d6e',
        planName: 'Pro Plan',
        price: 4999,
        conventionalFee: 'not-a-number',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const feeError = errors.find((e) => e.property === 'conventionalFee');
      expect(feeError).toBeDefined();
    });
  });

  describe('remove', () => {
    it('should delete an existing plan without enrollments', async () => {
      prisma.coursePlan.findUnique.mockResolvedValue(mockPlan);
      prisma.enrollment.count.mockResolvedValue(0);
      prisma.coursePlan.delete.mockResolvedValue(mockPlan);

      const result = await service.remove('plan-1');

      expect(prisma.coursePlan.delete).toHaveBeenCalledWith({
        where: { id: 'plan-1' },
      });
      expect(result).toEqual({ message: 'Course plan deleted successfully' });
    });

    it('should throw BadRequestException when the plan has enrollments', async () => {
      prisma.coursePlan.findUnique.mockResolvedValue(mockPlan);
      prisma.enrollment.count.mockResolvedValue(3);

      await expect(service.remove('plan-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.coursePlan.delete).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when plan does not exist', async () => {
      prisma.coursePlan.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
