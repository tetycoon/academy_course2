import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCoursePlanDto } from './dto/create-course-plan.dto';
import { UpdateCoursePlanDto } from './dto/update-course-plan.dto';

@Injectable()
export class CoursePlansService {
  private readonly logger = new Logger(CoursePlansService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreateCoursePlanDto) {
    const course = await this.prismaService.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    const existing = await this.prismaService.coursePlan.findUnique({
      where: {
        courseId_planName: {
          courseId: dto.courseId,
          planName: dto.planName,
        },
      },
    });

    if (existing) {
      throw new ConflictException('A plan with this name already exists for the course');
    }

    const effectivePrice = dto.coursePrice ?? dto.price;
    if (effectivePrice === undefined || effectivePrice === null) {
      throw new BadRequestException('Price is required for a course plan');
    }

    const plan = await this.prismaService.coursePlan.create({
      data: {
        courseId: dto.courseId,
        planName: dto.planName,
        price: effectivePrice,
        conventionalFee: dto.conventionalFee ?? 0,
        duration: dto.duration,
        features: dto.features as Prisma.InputJsonValue | undefined,
        validity: dto.validity,
        certAvailable: dto.certAvailable ?? true,
      },
    });

    this.logger.log(`Course plan created: ${plan.planName}`);
    return plan;
  }

  async findByCourse(courseId: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    const plans = await this.prismaService.coursePlan.findMany({
      where: { courseId },
      orderBy: { price: 'asc' },
    });

    return plans;
  }

  async update(id: string, dto: UpdateCoursePlanDto) {
    await this.ensureExists(id);

    const effectivePrice = dto.coursePrice !== undefined ? dto.coursePrice : dto.price;

    const updated = await this.prismaService.coursePlan.update({
      where: { id },
      data: {
        planName: dto.planName,
        price: effectivePrice !== undefined ? effectivePrice : undefined,
        conventionalFee: dto.conventionalFee !== undefined ? (dto.conventionalFee ?? 0) : undefined,
        duration: dto.duration,
        features: dto.features as Prisma.InputJsonValue | undefined,
        validity: dto.validity,
        certAvailable: dto.certAvailable,
      },
    });

    this.logger.log(`Course plan updated: ${updated.planName}`);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    const enrollmentCount = await this.prismaService.enrollment.count({
      where: { planId: id },
    });

    if (enrollmentCount > 0) {
      throw new BadRequestException(
        'Cannot delete a plan that has active enrollments',
      );
    }

    await this.prismaService.coursePlan.delete({ where: { id } });

    this.logger.log(`Course plan deleted: ${id}`);
    return { message: 'Course plan deleted successfully' };
  }

  private async ensureExists(id: string) {
    const plan = await this.prismaService.coursePlan.findUnique({
      where: { id },
    });

    if (!plan) {
      throw new NotFoundException('Course plan not found');
    }

    return plan;
  }
}
