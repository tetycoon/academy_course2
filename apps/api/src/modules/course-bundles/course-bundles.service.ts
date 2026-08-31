import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CourseStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCourseBundleDto } from './dto/create-course-bundle.dto';
import { UpdateCourseBundleDto } from './dto/update-course-bundle.dto';

const PUBLIC_CONDITION: Prisma.CourseBundleWhereInput = {
  status: CourseStatus.PUBLISHED,
  deletedAt: null,
};

const ITEM_INCLUDE = {
  course: {
    select: {
      id: true,
      title: true,
      slug: true,
      banner: true,
      duration: true,
      description: true,
    },
  },
  plan: {
    select: { id: true, planName: true, price: true, certAvailable: true },
  },
} satisfies Prisma.CourseBundleItemInclude;

const PUBLIC_DETAIL_INCLUDE = {
  items: {
    where: { course: { deletedAt: null } },
    orderBy: { order: 'asc' as const },
    include: ITEM_INCLUDE,
  },
} satisfies Prisma.CourseBundleInclude;

const ADMIN_INCLUDE = {
  items: {
    orderBy: { order: 'asc' as const },
    include: ITEM_INCLUDE,
  },
  _count: { select: { payments: true } },
} satisfies Prisma.CourseBundleInclude;

export type BundleListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: CourseStatus;
};

type ValidatedItem = {
  courseId: string;
  planId: string;
  order: number;
  planPrice: Prisma.Decimal;
};

@Injectable()
export class CourseBundlesService {
  private readonly logger = new Logger(CourseBundlesService.name);

  constructor(private prismaService: PrismaService) {}

  // ──────────────────────────── Public ────────────────────────────

  async findAll(query: BundleListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 9;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CourseBundleWhereInput = { ...PUBLIC_CONDITION };

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prismaService.courseBundle.findMany({
        where,
        skip,
        take: pageSize,
        include: PUBLIC_DETAIL_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.courseBundle.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(slug: string) {
    const bundle = await this.prismaService.courseBundle.findFirst({
      where: { slug, ...PUBLIC_CONDITION },
      include: PUBLIC_DETAIL_INCLUDE,
    });

    if (!bundle) {
      throw new NotFoundException('Bundle not found');
    }

    return bundle;
  }

  // ──────────────────────────── Admin ────────────────────────────

  async adminFindAll(query: BundleListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CourseBundleWhereInput = { deletedAt: null };

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prismaService.courseBundle.findMany({
        where,
        skip,
        take: pageSize,
        include: ADMIN_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.courseBundle.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  async adminFindOne(id: string) {
    const bundle = await this.prismaService.courseBundle.findFirst({
      where: { id, deletedAt: null },
      include: ADMIN_INCLUDE,
    });

    if (!bundle) {
      throw new NotFoundException('Bundle not found');
    }

    return bundle;
  }

  async create(dto: CreateCourseBundleDto) {
    const slug = dto.slug || this.slugify(dto.name);

    const existing = await this.prismaService.courseBundle.findUnique({
      where: { slug },
    });

    if (existing) {
      throw new ConflictException('Bundle slug already exists');
    }

    const items = await this.validateItems(dto.items);
    const originalPrice = this.sumPrices(items.map((item) => item.planPrice));

    const bundle = await this.prismaService.courseBundle.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        banner: dto.banner,
        offerPrice: new Prisma.Decimal(dto.offerPrice),
        originalPrice,
        validity: dto.validity,
        features: dto.features as Prisma.InputJsonValue | undefined,
        status: dto.status ?? CourseStatus.DRAFT,
        items: {
          create: items.map((item) => ({
            courseId: item.courseId,
            planId: item.planId,
            order: item.order,
          })),
        },
      },
      include: ADMIN_INCLUDE,
    });

    this.logger.log(`Course bundle created: ${bundle.name}`);
    return bundle;
  }

  async update(id: string, dto: UpdateCourseBundleDto) {
    await this.ensureExists(id);

    const validatedItems = dto.items
      ? await this.validateItems(dto.items)
      : null;

    const data: Prisma.CourseBundleUpdateInput = {
      name: dto.name,
      slug: dto.slug,
      description: dto.description,
      banner: dto.banner,
      offerPrice:
        dto.offerPrice !== undefined ? new Prisma.Decimal(dto.offerPrice) : undefined,
      validity: dto.validity,
      features: dto.features as Prisma.InputJsonValue | undefined,
      status: dto.status,
    };

    if (dto.slug) {
      const existing = await this.prismaService.courseBundle.findUnique({
        where: { slug: dto.slug },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException('Bundle slug already exists');
      }
    }

    if (validatedItems) {
      data.items = {
        deleteMany: {},
        create: validatedItems.map((item) => ({
          courseId: item.courseId,
          planId: item.planId,
          order: item.order,
        })),
      };
      data.originalPrice = this.sumPrices(
        validatedItems.map((item) => item.planPrice),
      );
    }

    const updated = await this.prismaService.courseBundle.update({
      where: { id },
      data,
      include: ADMIN_INCLUDE,
    });

    this.logger.log(`Course bundle updated: ${updated.name}`);
    return updated;
  }

  async publish(id: string) {
    await this.ensureExists(id);

    const updated = await this.prismaService.courseBundle.update({
      where: { id },
      data: { status: CourseStatus.PUBLISHED },
    });

    this.logger.log(`Course bundle published: ${updated.name}`);
    return updated;
  }

  async archive(id: string) {
    await this.ensureExists(id);

    const updated = await this.prismaService.courseBundle.update({
      where: { id },
      data: { status: CourseStatus.ARCHIVED },
    });

    this.logger.log(`Course bundle archived: ${updated.name}`);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prismaService.courseBundle.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Course bundle soft-deleted: ${id}`);
    return { message: 'Bundle deleted successfully' };
  }

  // ──────────────────────────── Helpers ────────────────────────────

  private slugify(text: string): string {
    return text.toLowerCase().trim().replace(/\s+/g, '-');
  }

  private async validateItems(
    items: { courseId: string; planId: string; order?: number }[],
  ): Promise<ValidatedItem[]> {
    const seen = new Set<string>();

    const validated = await Promise.all(
      items.map(async (item, index) => {
        if (seen.has(item.courseId)) {
          throw new BadRequestException(
            `Course "${item.courseId}" appears more than once in the bundle`,
          );
        }
        seen.add(item.courseId);

        const course = await this.prismaService.course.findFirst({
          where: { id: item.courseId, deletedAt: null },
        });

        if (!course) {
          throw new BadRequestException('Bundle contains an unknown course');
        }

        const plan = await this.prismaService.coursePlan.findFirst({
          where: { id: item.planId, courseId: item.courseId },
        });

        if (!plan) {
          throw new BadRequestException(
            `Plan "${item.planId}" does not belong to course "${course.title}"`,
          );
        }

        return {
          courseId: item.courseId,
          planId: item.planId,
          order: item.order ?? index,
          planPrice: plan.price,
        };
      }),
    );

    return validated;
  }

  private sumPrices(prices: Prisma.Decimal[]): Prisma.Decimal {
    return prices.reduce(
      (sum, price) => sum.add(price),
      new Prisma.Decimal(0),
    );
  }

  private async ensureExists(id: string) {
    const bundle = await this.prismaService.courseBundle.findFirst({
      where: { id, deletedAt: null },
    });

    if (!bundle) {
      throw new NotFoundException('Bundle not found');
    }

    return bundle;
  }
}