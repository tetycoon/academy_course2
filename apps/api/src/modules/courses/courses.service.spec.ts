import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { CourseStatus } from '@prisma/client';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CoursesService } from './courses.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateCourseDto } from './dto/create-course.dto';

const mockPrismaService = {
  course: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  coursePlan: {
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  courseNotificationSubscription: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
  },
};

const mockNotificationsService = {
  sendNewCourseLaunch: jest.fn(() => Promise.resolve()),
};

const mockCourse = {
  id: 'course-1',
  title: 'Complete Web Dev Bootcamp',
  slug: 'complete-web-dev-bootcamp',
  status: CourseStatus.PUBLISHED,
  deletedAt: null,
  plans: [],
};

const mockCreateDto = {
  title: 'Complete Web Dev Bootcamp',
  categoryId: null,
  trainerId: null,
};

describe('CoursesService', () => {
  let service: CoursesService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.useRealTimers();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return a paginated list of published courses', async () => {
      prisma.course.findMany.mockResolvedValue([mockCourse]);
      prisma.course.count.mockResolvedValue(1);

      const result = await service.findAll();

      expect(result.data).toEqual([mockCourse]);
      expect(result.meta).toEqual({
        total: 1,
        page: 1,
        pageSize: 9,
        pageCount: 1,
      });
      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: [CourseStatus.PUBLISHED, CourseStatus.COMING_SOON] },
            deletedAt: null,
          }),
          skip: 0,
          take: 9,
        }),
      );
    });

    it('should apply categoryId, search, isFree and popular sort filters', async () => {
      prisma.course.findMany.mockResolvedValue([]);
      prisma.course.count.mockResolvedValue(0);

      await service.findAll({
        page: 2,
        pageSize: 3,
        categoryId: 'cat-1',
        search: 'react',
        isFree: true,
        sort: 'popular',
      });

      const findManyArgs = prisma.course.findMany.mock.calls[0][0];
      expect(findManyArgs.where.categoryId).toBe('cat-1');
      expect(findManyArgs.where.isFree).toBe(true);
      expect(findManyArgs.where.OR).toEqual([
        { title: { contains: 'react', mode: 'insensitive' } },
        { description: { contains: 'react', mode: 'insensitive' } },
      ]);
      expect(findManyArgs.skip).toBe(3);
      expect(findManyArgs.take).toBe(3);
    });

    it('should default to newest sort when no sort is provided', async () => {
      prisma.course.findMany.mockResolvedValue([]);
      prisma.course.count.mockResolvedValue(0);

      await service.findAll();

      const findManyArgs = prisma.course.findMany.mock.calls[0][0];
      expect(findManyArgs.orderBy).toEqual([{ createdAt: 'desc' }]);
    });

    it('should handle pagination with zero results', async () => {
      prisma.course.findMany.mockResolvedValue([]);
      prisma.course.count.mockResolvedValue(0);

      const result = await service.findAll({ page: 3, pageSize: 10 });

      expect(result.data).toHaveLength(0);
      expect(result.meta).toEqual({
        total: 0,
        page: 3,
        pageSize: 10,
        pageCount: 0,
      });
    });

    it('should sort by lowest price when sort is price-asc', async () => {
      prisma.course.findMany
        .mockResolvedValueOnce([
          { id: 'course-1', plans: [{ price: 499 }] },
          { id: 'course-2', plans: [{ price: 299 }, { price: 899 }] },
        ])
        .mockResolvedValueOnce([
          { ...mockCourse, id: 'course-1' },
          { ...mockCourse, id: 'course-2' },
        ]);

      const result = await service.findAll({ sort: 'price-asc', pageSize: 2 });

      expect(result.data.map((course) => course.id)).toEqual([
        'course-2',
        'course-1',
      ]);
      expect(result.meta.total).toBe(2);
      expect(prisma.course.count).not.toHaveBeenCalled();
    });

    it('should sort by highest price when sort is price-desc', async () => {
      prisma.course.findMany
        .mockResolvedValueOnce([
          { id: 'course-1', plans: [{ price: 499 }] },
          { id: 'course-2', plans: [{ price: 299 }, { price: 899 }] },
        ])
        .mockResolvedValueOnce([
          { ...mockCourse, id: 'course-1' },
          { ...mockCourse, id: 'course-2' },
        ]);

      const result = await service.findAll({ sort: 'price-desc', pageSize: 2 });

      expect(result.data.map((course) => course.id)).toEqual([
        'course-1',
        'course-2',
      ]);
    });
  });

  describe('findFeatured', () => {
    it('should return up to 4 featured courses ordered by featuredOrder', async () => {
      prisma.course.findMany.mockResolvedValue([mockCourse]);

      const result = await service.findFeatured();

      expect(result).toEqual([mockCourse]);
      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            featuredOrder: { not: null },
          }),
          take: 4,
          orderBy: [{ featuredOrder: 'asc' }, { createdAt: 'desc' }],
        }),
      );
    });
  });

  describe('findNew', () => {
    it('should return up to 6 newest courses', async () => {
      prisma.course.findMany.mockResolvedValue([mockCourse]);

      const result = await service.findNew();

      expect(result).toEqual([mockCourse]);
      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 6 }),
      );
    });
  });

  describe('findPopular', () => {
    it('should return up to 6 most enrolled courses', async () => {
      prisma.course.findMany.mockResolvedValue([mockCourse]);

      const result = await service.findPopular();

      expect(result).toEqual([mockCourse]);
      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ enrollments: { _count: 'desc' } }, { createdAt: 'desc' }],
          take: 6,
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a published course by slug', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);

      const result = await service.findOne('complete-web-dev-bootcamp');

      expect(result).toEqual(mockCourse);
      expect(prisma.course.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            slug: 'complete-web-dev-bootcamp',
            status: { in: [CourseStatus.PUBLISHED, CourseStatus.COMING_SOON] },
          }),
        }),
      );
    });

    it('should throw NotFoundException when course is not published or missing', async () => {
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('non-existent-course'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should generate a slug from the title when slug is not provided', async () => {
      prisma.course.findUnique.mockResolvedValue(null);
      prisma.course.create.mockResolvedValue(mockCourse);

      await service.create(mockCreateDto);

      expect(prisma.course.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Complete Web Dev Bootcamp',
            slug: 'complete-web-dev-bootcamp',
            status: CourseStatus.DRAFT,
            isFree: false,
          }),
        }),
      );
    });

    it('should use the provided slug and status', async () => {
      prisma.course.findUnique.mockResolvedValue(null);
      prisma.course.create.mockResolvedValue(mockCourse);

      await service.create({
        ...mockCreateDto,
        slug: 'custom-slug',
        status: CourseStatus.PUBLISHED,
        isFree: true,
      });

      const createArgs = prisma.course.create.mock.calls[0][0];
      expect(createArgs.data.slug).toBe('custom-slug');
      expect(createArgs.data.status).toBe(CourseStatus.PUBLISHED);
      expect(createArgs.data.isFree).toBe(true);
    });

    it('should throw ConflictException when slug already exists', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);

      await expect(service.create(mockCreateDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should create a default course plan when coursePrice is provided', async () => {
      prisma.course.findUnique.mockResolvedValue(null);
      prisma.course.create.mockResolvedValue(mockCourse);

      await service.create({
        ...mockCreateDto,
        coursePrice: 4999,
      });

      expect(prisma.coursePlan.create).toHaveBeenCalledWith({
        data: {
          courseId: 'course-1',
          planName: 'Standard',
          price: 4999,
          conventionalFee: 0,
        },
      });
    });

    it('should create a default course plan with coursePrice and conventionalFee', async () => {
      prisma.course.findUnique.mockResolvedValue(null);
      prisma.course.create.mockResolvedValue(mockCourse);

      await service.create({
        ...mockCreateDto,
        coursePrice: 4999,
        conventionalFee: 1000,
      });

      expect(prisma.coursePlan.create).toHaveBeenCalledWith({
        data: {
          courseId: 'course-1',
          planName: 'Standard',
          price: 4999,
          conventionalFee: 1000,
        },
      });
    });
  });

  describe('update', () => {
    it('should update an existing course', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.course.update.mockResolvedValue({ ...mockCourse, title: 'New Title' });

      const result = await service.update('course-1', {
        title: 'New Title',
      });

      expect(result.title).toBe('New Title');
      expect(prisma.course.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'course-1' } }),
      );
    });

    it('should throw NotFoundException when course does not exist', async () => {
      prisma.course.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { title: 'New' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should update existing course plan when coursePrice and conventionalFee are provided', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.course.update.mockResolvedValue({ ...mockCourse, title: 'Updated' });
      prisma.coursePlan.findFirst.mockResolvedValue({ id: 'plan-1', price: 4999, conventionalFee: 0 });

      await service.update('course-1', {
        coursePrice: 5999,
        conventionalFee: 1500,
      });

      expect(prisma.coursePlan.update).toHaveBeenCalledWith({
        where: { id: 'plan-1' },
        data: {
          price: 5999,
          conventionalFee: 1500,
        },
      });
    });

    it('should allow conventionalFee to be updated to 0', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.course.update.mockResolvedValue({ ...mockCourse, title: 'Updated' });
      prisma.coursePlan.findFirst.mockResolvedValue({ id: 'plan-1', price: 4999, conventionalFee: 1500 });

      await service.update('course-1', {
        conventionalFee: 0,
      });

      expect(prisma.coursePlan.update).toHaveBeenCalledWith({
        where: { id: 'plan-1' },
        data: {
          price: undefined,
          conventionalFee: 0,
        },
      });
    });
  });

  describe('DTO Validation (CreateCourseDto / UpdateCourseDto)', () => {
    it('should accept valid coursePrice and conventionalFee', async () => {
      const dto = plainToInstance(CreateCourseDto, {
        title: 'Valid Course Title',
        coursePrice: 4999,
        conventionalFee: 500,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should accept conventionalFee = 0', async () => {
      const dto = plainToInstance(CreateCourseDto, {
        title: 'Valid Course Title',
        coursePrice: 4999,
        conventionalFee: 0,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should accept conventionalFee left empty (empty string transforms to 0)', async () => {
      const dto = plainToInstance(CreateCourseDto, {
        title: 'Valid Course Title',
        coursePrice: 4999,
        conventionalFee: '',
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
      expect(dto.conventionalFee).toBe(0);
    });

    it('should reject negative conventionalFee', async () => {
      const dto = plainToInstance(CreateCourseDto, {
        title: 'Valid Course Title',
        coursePrice: 4999,
        conventionalFee: -100,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const feeError = errors.find((e) => e.property === 'conventionalFee');
      expect(feeError).toBeDefined();
    });

    it('should reject non-numeric conventionalFee', async () => {
      const dto = plainToInstance(CreateCourseDto, {
        title: 'Valid Course Title',
        coursePrice: 4999,
        conventionalFee: 'invalid-fee',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const feeError = errors.find((e) => e.property === 'conventionalFee');
      expect(feeError).toBeDefined();
    });
  });

  describe('publish', () => {
    it('should set the course status to PUBLISHED', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.course.update.mockResolvedValue({
        ...mockCourse,
        status: CourseStatus.PUBLISHED,
      });

      const result = await service.publish('course-1');

      expect(prisma.course.update).toHaveBeenCalledWith({
        where: { id: 'course-1' },
        data: { status: CourseStatus.PUBLISHED },
      });
      expect(result.status).toBe(CourseStatus.PUBLISHED);
    });

    it('should throw NotFoundException when course is soft-deleted', async () => {
      prisma.course.findUnique.mockResolvedValue({
        ...mockCourse,
        deletedAt: new Date(),
      });

      await expect(service.publish('course-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('archive', () => {
    it('should set the course status to ARCHIVED', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.course.update.mockResolvedValue({
        ...mockCourse,
        status: CourseStatus.ARCHIVED,
      });

      const result = await service.archive('course-1');

      expect(prisma.course.update).toHaveBeenCalledWith({
        where: { id: 'course-1' },
        data: { status: CourseStatus.ARCHIVED },
      });
      expect(result.status).toBe(CourseStatus.ARCHIVED);
    });
  });

  describe('remove', () => {
    it('should soft-delete the course by setting deletedAt', async () => {
      prisma.course.findUnique.mockResolvedValue(mockCourse);
      prisma.course.update.mockResolvedValue({ ...mockCourse });

      const result = await service.remove('course-1');

      const updateArgs = prisma.course.update.mock.calls[0][0];
      expect(updateArgs.where.id).toBe('course-1');
      expect(updateArgs.data.deletedAt).toBeInstanceOf(Date);
      expect(result).toEqual({ message: 'Course deleted successfully' });
    });

    it('should throw NotFoundException when course does not exist', async () => {
      prisma.course.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('adminFindAll', () => {
    it('should return all courses regardless of status', async () => {
      prisma.course.findMany.mockResolvedValue([mockCourse]);
      prisma.course.count.mockResolvedValue(1);

      const result = await service.adminFindAll({ page: 1, pageSize: 10 });

      expect(result.data).toEqual([mockCourse]);
      expect(result.meta).toEqual({
        total: 1,
        page: 1,
        pageSize: 10,
        pageCount: 1,
      });
      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { deletedAt: null },
          skip: 0,
          take: 10,
        }),
      );
    });

    it('should filter by status when provided', async () => {
      prisma.course.findMany.mockResolvedValue([]);
      prisma.course.count.mockResolvedValue(0);

      await service.adminFindAll({ status: CourseStatus.DRAFT });

      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            deletedAt: null,
            status: CourseStatus.DRAFT,
          }),
        }),
      );
    });

    it('should filter by search term', async () => {
      prisma.course.findMany.mockResolvedValue([]);
      prisma.course.count.mockResolvedValue(0);

      await service.adminFindAll({ search: 'bootcamp' });

      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { title: { contains: 'bootcamp', mode: 'insensitive' } },
            ]),
          }),
        }),
      );
    });
  });

  describe('adminFindOne', () => {
    it('should return a course by id', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);

      const result = await service.adminFindOne('course-1');

      expect(result).toEqual(mockCourse);
      expect(prisma.course.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'course-1', deletedAt: null },
        }),
      );
    });

    it('should throw NotFoundException when course does not exist', async () => {
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(service.adminFindOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('subscribeNotification', () => {
    it('should throw BadRequestException if course status is not COMING_SOON', async () => {
      prisma.course.findUnique.mockResolvedValue({
        id: 'course-1',
        status: CourseStatus.PUBLISHED,
        deletedAt: null,
      } as any);

      await expect(
        service.subscribeNotification('course-1', 'customer-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create notification subscription when coming soon and not already subscribed', async () => {
      prisma.course.findUnique.mockResolvedValue({
        id: 'course-1',
        status: CourseStatus.COMING_SOON,
        deletedAt: null,
      } as any);
      prisma.courseNotificationSubscription.findUnique.mockResolvedValue(null);
      prisma.courseNotificationSubscription.create.mockResolvedValue({
        id: 'sub-1',
        courseId: 'course-1',
        customerId: 'customer-1',
      } as any);

      const res = await service.subscribeNotification('course-1', 'customer-1');

      expect(res.subscribed).toBe(true);
      expect(prisma.courseNotificationSubscription.create).toHaveBeenCalledWith({
        data: { customerId: 'customer-1', courseId: 'course-1' },
      });
    });

    it('should return subscribed true without creating duplicate if already subscribed', async () => {
      prisma.course.findUnique.mockResolvedValue({
        id: 'course-1',
        status: CourseStatus.COMING_SOON,
        deletedAt: null,
      } as any);
      prisma.courseNotificationSubscription.findUnique.mockResolvedValue({
        id: 'sub-1',
        courseId: 'course-1',
        customerId: 'customer-1',
      } as any);

      const res = await service.subscribeNotification('course-1', 'customer-1');

      expect(res.subscribed).toBe(true);
      expect(prisma.courseNotificationSubscription.create).not.toHaveBeenCalled();
    });
  });

  describe('getNotificationSubscriptionStatus', () => {
    it('should return true if subscription exists', async () => {
      prisma.courseNotificationSubscription.findUnique.mockResolvedValue({
        id: 'sub-1',
      } as any);

      const res = await service.getNotificationSubscriptionStatus('course-1', 'customer-1');

      expect(res.subscribed).toBe(true);
    });

    it('should return false if subscription does not exist', async () => {
      prisma.courseNotificationSubscription.findUnique.mockResolvedValue(null);

      const res = await service.getNotificationSubscriptionStatus('course-1', 'customer-1');

      expect(res.subscribed).toBe(false);
    });
  });
});
