import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { CourseLevel, CourseStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Injectable()
export class CoursesService {
  private readonly logger = new Logger(CoursesService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreateCourseDto, instructorId: string) {
    const course = await this.prismaService.course.create({
      data: {
        title: dto.title,
        description: dto.description,
        shortDescription: dto.shortDescription,
        price: dto.price,
        discountPrice: dto.discountPrice,
        thumbnail: dto.thumbnail,
        previewVideo: dto.previewVideo,
        promoVideo: dto.promoVideo,
        duration: dto.duration || 0,
        slug: dto.title.toLowerCase().replace(/\s+/g, '-'),
        level: (dto.level as CourseLevel) || CourseLevel.BEGINNER,
        status: (dto.status as CourseStatus) || CourseStatus.DRAFT,
        isFree: dto.isFree || false,
        categoryId: dto.categoryId,
        instructorId,
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    this.logger.log(`Course created: ${course.title}`);
    return course;
  }

  async findAll(skip = 0, take = 10, status?: string, categoryId?: string, level?: string, search?: string) {
    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (level) {
      where.level = level;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [courses, total] = await Promise.all([
      this.prismaService.course.findMany({
        where,
        skip,
        take,
        include: {
          category: {
            select: { id: true, name: true },
          },
          instructor: {
            select: { id: true, firstName: true, lastName: true, avatar: true },
          },
          _count: {
            select: {
              enrollments: true,
              reviews: true,
              modules: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.course.count({ where }),
    ]);

    return {
      data: courses,
      meta: {
        total,
        skip,
        take,
        page: Math.floor(skip / take) + 1,
        pageCount: Math.ceil(total / take),
      },
    };
  }

  async findOne(id: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id },
      include: {
        category: {
          select: { id: true, name: true },
        },
        instructor: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
        modules: {
          include: {
            lessons: {
              orderBy: { sortOrder: 'asc' },
            },
          },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            enrollments: true,
            reviews: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return course;
  }

  async findByInstructor(instructorId: string, skip = 0, take = 10) {
    const [courses, total] = await Promise.all([
      this.prismaService.course.findMany({
        where: { instructorId },
        skip,
        take,
        include: {
          category: {
            select: { id: true, name: true },
          },
          _count: {
            select: {
              enrollments: true,
              reviews: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.course.count({ where: { instructorId } }),
    ]);

    return {
      data: courses,
      meta: {
        total,
        skip,
        take,
        page: Math.floor(skip / take) + 1,
        pageCount: Math.ceil(total / take),
      },
    };
  }

  async update(id: string, dto: UpdateCourseDto) {
    const course = await this.prismaService.course.findUnique({
      where: { id },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const updated = await this.prismaService.course.update({
      where: { id },
      data: dto,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    this.logger.log(`Course updated: ${updated.title}`);
    return updated;
  }

  async remove(id: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    await this.prismaService.course.delete({
      where: { id },
    });

    this.logger.log(`Course deleted: ${course.title}`);
    return { message: 'Course deleted successfully' };
  }

  async publish(id: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const updated = await this.prismaService.course.update({
      where: { id },
      data: { status: CourseStatus.PUBLISHED, publishedAt: new Date() },
    });

    this.logger.log(`Course published: ${updated.title}`);
    return updated;
  }

  async archive(id: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const updated = await this.prismaService.course.update({
      where: { id },
      data: { status: CourseStatus.ARCHIVED },
    });

    this.logger.log(`Course archived: ${updated.title}`);
    return updated;
  }
}
