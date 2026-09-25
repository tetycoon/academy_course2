import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { CourseStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

const PUBLIC_CONDITION: Prisma.CourseWhereInput = {
  status: { in: [CourseStatus.PUBLISHED, CourseStatus.COMING_SOON] },
  deletedAt: null,
};

const CARD_INCLUDE = {
  category: { select: { id: true, name: true, slug: true, icon: true } },
  trainer: {
    select: {
      id: true,
      name: true,
      image: true,
      specialization: true,
      experience: true,
      qualification: true,
    },
  },
  plans: {
    select: { id: true, planName: true, price: true, certAvailable: true },
    orderBy: { price: 'asc' as const },
  },
  _count: { select: { enrollments: true } },
} satisfies Prisma.CourseInclude;

export type CourseListQuery = {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  search?: string;
  sort?: 'newest' | 'popular' | 'price-asc' | 'price-desc';
  isFree?: boolean;
  status?: CourseStatus;
};

@Injectable()
export class CoursesService {
  private readonly logger = new Logger(CoursesService.name);

  constructor(
    private prismaService: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async findAll(query: CourseListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 9;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CourseWhereInput = { ...PUBLIC_CONDITION };

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.isFree !== undefined) {
      where.isFree = query.isFree;
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.sort === 'price-asc' || query.sort === 'price-desc') {
      const direction = query.sort === 'price-asc' ? 1 : -1;

      const priced = await this.prismaService.course.findMany({
        where,
        select: { id: true, plans: { select: { price: true } } },
      });

      const ids = priced
        .map((course) => ({
          id: course.id,
          price: course.plans.length
            ? Math.min(...course.plans.map((plan) => Number(plan.price)))
            : 0,
        }))
        .sort(
          (a, b) =>
            (a.price - b.price) * direction || a.id.localeCompare(b.id),
        )
        .map((course) => course.id);

      const total = ids.length;
      const pageIds = ids.slice(skip, skip + pageSize);
      const rows = await this.prismaService.course.findMany({
        where: { id: { in: pageIds } },
        include: CARD_INCLUDE,
      });
      const byId = new Map(rows.map((course) => [course.id, course]));

      return {
        data: pageIds
          .map((id) => byId.get(id))
          .filter((course): course is (typeof rows)[number] => Boolean(course)),
        meta: {
          total,
          page,
          pageSize,
          pageCount: Math.ceil(total / pageSize),
        },
      };
    }

    const orderBy: Prisma.CourseOrderByWithRelationInput[] =
      query.sort === 'popular'
        ? [{ enrollments: { _count: 'desc' } }, { createdAt: 'desc' }]
        : [{ createdAt: 'desc' }];

    const [courses, total] = await Promise.all([
      this.prismaService.course.findMany({
        where,
        skip,
        take: pageSize,
        include: CARD_INCLUDE,
        orderBy,
      }),
      this.prismaService.course.count({ where }),
    ]);

    return {
      data: courses,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  async findFeatured() {
    const courses = await this.prismaService.course.findMany({
      where: { ...PUBLIC_CONDITION, featuredOrder: { not: null } },
      include: CARD_INCLUDE,
      orderBy: [{ featuredOrder: 'asc' }, { createdAt: 'desc' }],
      take: 4,
    });

    return courses;
  }

  async findNew() {
    const courses = await this.prismaService.course.findMany({
      where: PUBLIC_CONDITION,
      include: CARD_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 6,
    });

    return courses;
  }

  async findPopular() {
    const courses = await this.prismaService.course.findMany({
      where: PUBLIC_CONDITION,
      include: CARD_INCLUDE,
      orderBy: [{ enrollments: { _count: 'desc' } }, { createdAt: 'desc' }],
      take: 6,
    });

    return courses;
  }

  async findOne(slug: string) {
    const course = await this.prismaService.course.findFirst({
      where: { slug, ...PUBLIC_CONDITION },
      include: {
        ...CARD_INCLUDE,
        plans: {
          orderBy: { price: 'asc' },
          select: {
            id: true,
            planName: true,
            price: true,
            duration: true,
            features: true,
            validity: true,
            certAvailable: true,
          },
        },
        videos: {
          orderBy: { order: 'asc' },
          select: {
            id: true,
            moduleName: true,
            title: true,
            duration: true,
            order: true,
            isFree: true,
          },
        },
        materials: {
          orderBy: { order: 'asc' },
          select: {
            id: true,
            title: true,
            type: true,
            fileSize: true,
            order: true,
          },
        },
        batches: {
          where: { endDate: null },
          orderBy: { startDate: 'asc' },
          take: 3,
          select: {
            id: true,
            name: true,
            slotTime: true,
            startDate: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return course;
  }

  // ──────────────────────────── Admin ────────────────────────────

  async adminFindAll(query: CourseListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CourseWhereInput = { deletedAt: null };

    if (query.categoryId && query.categoryId.trim()) {
      where.categoryId = query.categoryId.trim();
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search && query.search.trim()) {
      const search = query.search.trim();
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [courses, total] = await Promise.all([
      this.prismaService.course.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          category: { select: { id: true, name: true } },
          trainer: { select: { id: true, name: true } },
          plans: {
            select: { id: true, planName: true, price: true, certAvailable: true },
            orderBy: { price: 'asc' },
          },
          _count: { select: { enrollments: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.course.count({ where }),
    ]);

    return {
      data: courses,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  async adminFindOne(id: string) {
    const course = await this.prismaService.course.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: { select: { id: true, name: true } },
        trainer: { select: { id: true, name: true } },
        plans: {
          orderBy: { price: 'asc' },
          select: {
            id: true,
            planName: true,
            price: true,
            duration: true,
            features: true,
            validity: true,
            certAvailable: true,
          },
        },
        _count: { select: { enrollments: true } },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return course;
  }

  async create(dto: CreateCourseDto) {
    const trimmedTitle = dto.title.trim();
    const slug =
      dto.slug?.trim() ||
      trimmedTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const existing = await this.prismaService.course.findUnique({
      where: { slug },
    });

    if (existing) {
      throw new ConflictException('Course slug already exists');
    }

    const course = await this.prismaService.course.create({
      data: {
        title: trimmedTitle,
        slug,
        description: dto.description?.trim() || null,
        banner: dto.banner?.trim() || null,
        duration: dto.duration?.trim() || null,
        syllabus: dto.syllabus as Prisma.InputJsonValue | undefined,
        benefits: dto.benefits as Prisma.InputJsonValue | undefined,
        status: dto.status ?? CourseStatus.DRAFT,
        isFree: dto.isFree ?? false,
        featuredOrder: dto.featuredOrder != null ? Number(dto.featuredOrder) : null,
        categoryId: dto.categoryId && dto.categoryId.trim() ? dto.categoryId.trim() : null,
        trainerId: dto.trainerId && dto.trainerId.trim() ? dto.trainerId.trim() : null,
      },
      include: CARD_INCLUDE,
    });

    const effectivePrice = dto.coursePrice ?? dto.price;
    if (effectivePrice !== undefined && effectivePrice !== null) {
      await this.prismaService.coursePlan.create({
        data: {
          courseId: course.id,
          planName: 'Standard',
          price: effectivePrice,
          conventionalFee: dto.conventionalFee ?? 0,
        },
      });
    }

    this.logger.log(`Course created: ${course.title}`);
    return course;
  }

  async update(id: string, dto: UpdateCourseDto) {
    await this.ensureExists(id);

    const updated = await this.prismaService.course.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : undefined,
        slug: dto.slug !== undefined ? dto.slug.trim() : undefined,
        description: dto.description !== undefined ? (dto.description?.trim() || null) : undefined,
        banner: dto.banner !== undefined ? (dto.banner?.trim() || null) : undefined,
        duration: dto.duration !== undefined ? (dto.duration?.trim() || null) : undefined,
        syllabus: dto.syllabus !== undefined ? (dto.syllabus as Prisma.InputJsonValue) : undefined,
        benefits: dto.benefits !== undefined ? (dto.benefits as Prisma.InputJsonValue) : undefined,
        status: dto.status,
        isFree: dto.isFree,
        featuredOrder: dto.featuredOrder !== undefined ? (dto.featuredOrder != null ? Number(dto.featuredOrder) : null) : undefined,
        categoryId: dto.categoryId !== undefined ? (dto.categoryId && dto.categoryId.trim() ? dto.categoryId.trim() : null) : undefined,
        trainerId: dto.trainerId !== undefined ? (dto.trainerId && dto.trainerId.trim() ? dto.trainerId.trim() : null) : undefined,
      },
      include: CARD_INCLUDE,
    });

    const effectivePrice = dto.coursePrice !== undefined ? dto.coursePrice : dto.price;
    if (effectivePrice !== undefined || dto.conventionalFee !== undefined) {
      const existingPlan = await this.prismaService.coursePlan.findFirst({
        where: { courseId: id },
        orderBy: { createdAt: 'asc' },
      });
      if (existingPlan) {
        await this.prismaService.coursePlan.update({
          where: { id: existingPlan.id },
          data: {
            price: effectivePrice !== undefined ? effectivePrice : undefined,
            conventionalFee: dto.conventionalFee !== undefined ? (dto.conventionalFee ?? 0) : undefined,
          },
        });
      } else if (effectivePrice !== undefined) {
        await this.prismaService.coursePlan.create({
          data: {
            courseId: id,
            planName: 'Standard',
            price: effectivePrice,
            conventionalFee: dto.conventionalFee ?? 0,
          },
        });
      }
    }

    this.logger.log(`Course updated: ${updated.title}`);
    return updated;
  }

  async publish(id: string) {
    const existing = await this.ensureExists(id);

    const updated = await this.prismaService.course.update({
      where: { id },
      data: { status: CourseStatus.PUBLISHED },
    });

    if (existing.status !== CourseStatus.PUBLISHED) {
      this.safeDispatch(() =>
        this.notificationsService.sendNewCourseLaunch({
          courseTitle: updated.title,
          courseSlug: updated.slug,
        }),
      );
    }

    this.logger.log(`Course published: ${updated.title}`);
    return updated;
  }

  private safeDispatch(task: () => Promise<unknown>) {
    task().catch((error) => {
      this.logger.warn(
        `Failed to queue new course notification: ${(error as Error).message}`,
      );
    });
  }

  async archive(id: string) {
    await this.ensureExists(id);

    const updated = await this.prismaService.course.update({
      where: { id },
      data: { status: CourseStatus.ARCHIVED },
    });

    this.logger.log(`Course archived: ${updated.title}`);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prismaService.course.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Course soft-deleted: ${id}`);
    return { message: 'Course deleted successfully' };
  }

  async subscribeNotification(courseId: string, customerId: string) {
    const course = await this.ensureExists(courseId);

    if (course.status !== CourseStatus.COMING_SOON) {
      throw new BadRequestException('Notification requests are only available for Coming Soon courses');
    }

    const existing = await this.prismaService.courseNotificationSubscription.findUnique({
      where: {
        customerId_courseId: {
          customerId,
          courseId,
        },
      },
    });

    if (existing) {
      return { message: "You are already on the notification list", subscribed: true };
    }

    await this.prismaService.courseNotificationSubscription.create({
      data: {
        customerId,
        courseId,
      },
    });

    this.logger.log(`Customer ${customerId} subscribed to course ${courseId} notification`);
    return { message: "You have been added to the notification list", subscribed: true };
  }

  async getNotificationSubscriptionStatus(courseId: string, customerId: string) {
    const subscription = await this.prismaService.courseNotificationSubscription.findUnique({
      where: {
        customerId_courseId: {
          customerId,
          courseId,
        },
      },
    });

    return { subscribed: Boolean(subscription) };
  }

  async getMySubscribedCourseIds(customerId: string) {
    const subscriptions = await this.prismaService.courseNotificationSubscription.findMany({
      where: { customerId },
      select: { courseId: true },
    });

    return subscriptions.map((item) => item.courseId);
  }

  async adminFindNotificationSubscriptions(query: {
    page?: number;
    pageSize?: number;
    search?: string;
    courseId?: string;
  } = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CourseNotificationSubscriptionWhereInput = {};

    if (query.courseId) {
      where.courseId = query.courseId;
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { customer: { name: { contains: s, mode: 'insensitive' } } },
        { customer: { email: { contains: s, mode: 'insensitive' } } },
        { course: { title: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const [subscriptions, total] = await Promise.all([
      this.prismaService.courseNotificationSubscription.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              mobile: true,
            },
          },
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              status: true,
            },
          },
        },
      }),
      this.prismaService.courseNotificationSubscription.count({ where }),
    ]);

    return {
      data: subscriptions,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  private async ensureExists(id: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    return course;
  }
}
