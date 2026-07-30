import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { CourseStatus, EnrollmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';

@Injectable()
export class EnrollmentsService {
  private readonly logger = new Logger(EnrollmentsService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreateEnrollmentDto, userId: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.status !== CourseStatus.PUBLISHED) {
      throw new ForbiddenException('Course is not published');
    }

    if (course.instructorId === userId) {
      throw new ForbiddenException('Instructors cannot enroll in their own courses');
    }

    const existing = await this.prismaService.enrollment.findFirst({
      where: {
        userId,
        courseId: dto.courseId,
      },
    });

    if (existing) {
      throw new ConflictException('Already enrolled in this course');
    }

    const enrollment = await this.prismaService.enrollment.create({
      data: {
        userId,
        courseId: dto.courseId,
        paymentId: dto.paymentId,
        status: EnrollmentStatus.ACTIVE,
        progress: 0,
      },
      include: {
        course: {
          select: { id: true, title: true, thumbnail: true },
        },
      },
    });

    this.logger.log(`User ${userId} enrolled in course ${course.title}`);
    return enrollment;
  }

  async findByUser(userId: string, skip = 0, take = 10) {
    const [enrollments, total] = await Promise.all([
      this.prismaService.enrollment.findMany({
        where: { userId },
        skip,
        take,
        include: {
          course: {
            select: {
              id: true,
              title: true,
              thumbnail: true,
              level: true,
              instructor: {
                select: { id: true, firstName: true, lastName: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.enrollment.count({ where: { userId } }),
    ]);

    return {
      data: enrollments,
      meta: {
        total,
        skip,
        take,
        page: Math.floor(skip / take) + 1,
        pageCount: Math.ceil(total / take),
      },
    };
  }

  async findByCourse(courseId: string, skip = 0, take = 10) {
    const [enrollments, total] = await Promise.all([
      this.prismaService.enrollment.findMany({
        where: { courseId },
        skip,
        take,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.enrollment.count({ where: { courseId } }),
    ]);

    return {
      data: enrollments,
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
    const enrollment = await this.prismaService.enrollment.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
        },
        course: {
          select: {
            id: true,
            title: true,
            thumbnail: true,
            description: true,
          },
        },
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    return enrollment;
  }

  async updateProgress(id: string, progress: number, userId: string) {
    const enrollment = await this.prismaService.enrollment.findUnique({
      where: { id },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    if (enrollment.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    const updated = await this.prismaService.enrollment.update({
      where: { id },
      data: {
        progress: Math.min(Math.max(progress, 0), 100),
        completedAt: progress >= 100 ? new Date() : enrollment.completedAt,
      },
    });

    return updated;
  }

  async remove(id: string) {
    const enrollment = await this.prismaService.enrollment.findUnique({
      where: { id },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    await this.prismaService.enrollment.delete({
      where: { id },
    });

    this.logger.log(`Enrollment ${id} deleted`);
    return { message: 'Enrollment deleted successfully' };
  }
}
