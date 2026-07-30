import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Role, EnrollmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreateReviewDto, userId: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const enrollment = await this.prismaService.enrollment.findFirst({
      where: {
        userId,
        courseId: dto.courseId,
        status: EnrollmentStatus.ACTIVE,
      },
    });

    if (!enrollment) {
      throw new ForbiddenException('Must be enrolled to review');
    }

    const existing = await this.prismaService.review.findFirst({
      where: {
        userId,
        courseId: dto.courseId,
      },
    });

    if (existing) {
      throw new ConflictException('Already reviewed this course');
    }

    const review = await this.prismaService.review.create({
      data: {
        userId,
        courseId: dto.courseId,
        rating: dto.rating,
        comment: dto.comment,
        title: dto.title,
      },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
    });

    await this.updateCourseRating(dto.courseId);

    this.logger.log(`Review created for course ${dto.courseId}`);
    return review;
  }

  async findByCourse(courseId: string, skip = 0, take = 10) {
    const [reviews, total] = await Promise.all([
      this.prismaService.review.findMany({
        where: { courseId },
        skip,
        take,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, avatar: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.review.count({ where: { courseId } }),
    ]);

    return {
      data: reviews,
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
    const review = await this.prismaService.review.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
        course: {
          select: { id: true, title: true },
        },
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    return review;
  }

  async update(id: string, dto: UpdateReviewDto, userId: string) {
    const review = await this.prismaService.review.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.userId !== userId) {
      throw new ForbiddenException('Cannot update another user review');
    }

    const updated = await this.prismaService.review.update({
      where: { id },
      data: dto,
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
    });

    await this.updateCourseRating(review.courseId);

    return updated;
  }

  async remove(id: string, userId: string) {
    const review = await this.prismaService.review.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.userId !== userId) {
      const user = await this.prismaService.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });

      if (!user || user.role !== Role.ADMIN) {
        throw new ForbiddenException('Access denied');
      }
    }

    await this.prismaService.review.delete({
      where: { id },
    });

    await this.updateCourseRating(review.courseId);

    return { message: 'Review deleted successfully' };
  }

  private async updateCourseRating(courseId: string) {
    const result = await this.prismaService.review.aggregate({
      where: { courseId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await this.prismaService.course.update({
      where: { id: courseId },
      data: {
        averageRating: result._avg.rating || 0,
        totalReviews: result._count.rating,
      },
    });
  }
}
