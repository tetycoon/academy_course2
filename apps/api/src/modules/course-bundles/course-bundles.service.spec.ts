import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CourseStatus } from '@prisma/client';
import { CourseBundlesService } from './course-bundles.service';
import { PrismaService } from '../../prisma/prisma.service';

const mockPrismaService = {
  course: {
    findFirst: jest.fn(),
  },
  coursePlan: {
    findFirst: jest.fn(),
  },
  courseBundle: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
};

const mockCourse = { id: 'course-1', title: 'Web Dev', deletedAt: null };
const mockPlan = { id: 'plan-1', courseId: 'course-1', price: 4999 };
const mockBundle = {
  id: 'bundle-1',
  name: 'Full-Stack Pack',
  slug: 'full-stack-pack',
  status: CourseStatus.PUBLISHED,
  deletedAt: null,
  items: [],
};

const mockCreateDto = {
  name: 'Full-Stack Pack',
  offerPrice: 8999,
  items: [{ courseId: 'course-1', planId: 'plan-1' }],
};

describe('CourseBundlesService', () => {
  let service: CourseBundlesService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CourseBundlesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CourseBundlesService>(CourseBundlesService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should compute originalPrice from included plans and persist nested items', async () => {
      prisma.courseBundle.findUnique.mockResolvedValue(null);
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.coursePlan.findFirst.mockResolvedValue(mockPlan);
      prisma.courseBundle.create.mockResolvedValue(mockBundle);

      const result = await service.create(mockCreateDto);

      expect(prisma.courseBundle.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Full-Stack Pack',
            offerPrice: expect.any(Object),
            originalPrice: expect.any(Object),
            status: CourseStatus.DRAFT,
            items: {
              create: [{ courseId: 'course-1', planId: 'plan-1', order: 0 }],
            },
          }),
        }),
      );
      expect(result).toEqual(mockBundle);
    });

    it('should throw ConflictException when the slug already exists', async () => {
      prisma.courseBundle.findUnique.mockResolvedValue(mockBundle);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw BadRequestException when a course is unknown', async () => {
      prisma.courseBundle.findUnique.mockResolvedValue(null);
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when the plan does not belong to the course', async () => {
      prisma.courseBundle.findUnique.mockResolvedValue(null);
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.coursePlan.findFirst.mockResolvedValue(null);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject duplicate courses in a bundle', async () => {
      prisma.courseBundle.findUnique.mockResolvedValue(null);

      await expect(
        service.create({
          name: 'Duplicate Pack',
          offerPrice: 9999,
          items: [
            { courseId: 'course-1', planId: 'plan-1' },
            { courseId: 'course-1', planId: 'plan-1' },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findOne', () => {
    it('should throw NotFoundException when bundle is missing or unpublished', async () => {
      prisma.courseBundle.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing-slug')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return a published bundle', async () => {
      prisma.courseBundle.findFirst.mockResolvedValue(mockBundle);

      const result = await service.findOne('full-stack-pack');

      expect(prisma.courseBundle.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            slug: 'full-stack-pack',
            status: CourseStatus.PUBLISHED,
            deletedAt: null,
          },
        }),
      );
      expect(result).toEqual(mockBundle);
    });
  });

  describe('remove', () => {
    it('should soft-delete an existing bundle', async () => {
      prisma.courseBundle.findFirst.mockResolvedValue(mockBundle);
      prisma.courseBundle.update.mockResolvedValue({
        ...mockBundle,
        deletedAt: new Date(),
      });

      const result = await service.remove('bundle-1');

      expect(prisma.courseBundle.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'bundle-1' },
          data: expect.objectContaining({ deletedAt: expect.any(Date) }),
        }),
      );
      expect(result).toEqual({ message: 'Bundle deleted successfully' });
    });

    it('should throw NotFoundException for an unknown bundle', async () => {
      prisma.courseBundle.findFirst.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});