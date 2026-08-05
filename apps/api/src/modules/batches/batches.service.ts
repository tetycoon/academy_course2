import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { EnrollmentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { UpdateBatchDto } from './dto/update-batch.dto';

@Injectable()
export class BatchesService {
  private readonly logger = new Logger(BatchesService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreateBatchDto) {
    await this.ensureCourse(dto.courseId);
    await this.checkSlotConflict({
      trainerId: dto.trainerId,
      slotTime: dto.slotTime,
      startDate: dto.startDate ? new Date(dto.startDate) : undefined,
      endDate: dto.endDate ? new Date(dto.endDate) : undefined,
    });

    const batch = await this.prismaService.batch.create({
      data: {
        name: dto.name,
        courseId: dto.courseId ?? null,
        trainerId: dto.trainerId ?? null,
        slotTime: dto.slotTime,
        meetingLink: dto.meetingLink,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
      },
      include: {
        course: { select: { id: true, title: true } },
        trainer: { select: { id: true, name: true } },
        _count: { select: { enrollments: true } },
      },
    });

    this.logger.log(`Batch created: ${batch.name}`);
    return batch;
  }

  async findAll(query: { courseId?: string; search?: string } = {}) {
    const where: {
      courseId?: string;
      OR?: { name: { contains: string; mode: 'insensitive' } }[];
    } = {};

    if (query.courseId) {
      where.courseId = query.courseId;
    }

    if (query.search) {
      where.OR = [{ name: { contains: query.search, mode: 'insensitive' } }];
    }

    const batches = await this.prismaService.batch.findMany({
      where,
      include: {
        course: { select: { id: true, title: true } },
        trainer: { select: { id: true, name: true } },
        _count: { select: { enrollments: true } },
      },
      orderBy: { startDate: 'asc' },
    });

    return {
      data: batches,
      meta: { total: batches.length },
    };
  }

  async findOne(id: string) {
    const batch = await this.prismaService.batch.findFirst({
      where: { id },
      include: {
        course: { select: { id: true, title: true } },
        trainer: { select: { id: true, name: true } },
        enrollments: {
          include: {
            customer: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!batch) {
      throw new NotFoundException('Batch not found');
    }

    return batch;
  }

  async findMy(customerId: string) {
    const enrollments = await this.prismaService.enrollment.findMany({
      where: {
        customerId,
        status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
        batchId: { not: null },
      },
      select: { batchId: true },
    });

    const batchIds = [
      ...new Set(
        enrollments
          .map((enrollment) => enrollment.batchId)
          .filter((batchId): batchId is string => Boolean(batchId)),
      ),
    ];

    if (batchIds.length === 0) {
      return { data: [], meta: { total: 0 } };
    }

    const batches = await this.prismaService.batch.findMany({
      where: { id: { in: batchIds } },
      include: {
        course: { select: { id: true, title: true, banner: true } },
        trainer: { select: { id: true, name: true } },
        _count: {
          select: {
            sessions: { where: { scheduledAt: { gte: new Date() } } },
          },
        },
      },
      orderBy: { startDate: 'asc' },
    });

    return { data: batches, meta: { total: batches.length } };
  }

  async update(id: string, dto: UpdateBatchDto) {
    const existing = await this.ensureExists(id);
    await this.ensureCourse(dto.courseId);
    await this.checkSlotConflict({
      trainerId: dto.trainerId ?? existing.trainerId ?? undefined,
      slotTime: dto.slotTime ?? existing.slotTime ?? undefined,
      startDate: dto.startDate
        ? new Date(dto.startDate)
        : existing.startDate ?? undefined,
      endDate: dto.endDate
        ? new Date(dto.endDate)
        : existing.endDate ?? undefined,
      excludeId: id,
    });

    const updated = await this.prismaService.batch.update({
      where: { id },
      data: {
        name: dto.name,
        courseId: dto.courseId ?? undefined,
        trainerId: dto.trainerId ?? undefined,
        slotTime: dto.slotTime,
        meetingLink: dto.meetingLink,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      },
    });

    this.logger.log(`Batch updated: ${updated.name}`);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prismaService.batch.delete({ where: { id } });

    this.logger.log(`Batch deleted: ${id}`);
    return { message: 'Batch deleted successfully' };
  }

  async assignCustomers(id: string, customerIds: string[]) {
    const batch = await this.ensureExists(id);

    if (!batch.courseId) {
      throw new BadRequestException('Batch is not linked to a course');
    }

    const customers = await this.prismaService.customer.findMany({
      where: {
        id: { in: customerIds },
        deletedAt: null,
      },
      select: { id: true },
    });

    if (customers.length === 0) {
      throw new BadRequestException('No valid customers selected');
    }

    const updated = await this.prismaService.enrollment.updateMany({
      where: {
        customerId: { in: customers.map((customer) => customer.id) },
        courseId: batch.courseId,
      },
      data: { batchId: batch.id },
    });

    this.logger.log(
      `Assigned ${updated.count} enrollments to batch ${batch.name}`,
    );

    return {
      message: `${updated.count} enrollment(s) assigned to batch`,
      count: updated.count,
    };
  }

  private async ensureExists(id: string) {
    const batch = await this.prismaService.batch.findUnique({
      where: { id },
    });

    if (!batch) {
      throw new NotFoundException('Batch not found');
    }

    return batch;
  }

  private async ensureCourse(courseId?: string) {
    if (!courseId) {
      return;
    }

    const course = await this.prismaService.course.findFirst({
      where: { id: courseId, deletedAt: null },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }
  }

  private async checkSlotConflict(options: {
    trainerId?: string;
    slotTime?: string;
    startDate?: Date;
    endDate?: Date;
    excludeId?: string;
  }) {
    const { trainerId, slotTime, startDate, endDate, excludeId } = options;

    if (!trainerId || !slotTime) {
      return;
    }

    const where: Prisma.BatchWhereInput = {
      trainerId,
      slotTime,
    };

    if (excludeId) {
      where.id = { not: excludeId };
    }

    if (startDate && endDate) {
      where.AND = [
        { startDate: { lte: endDate } },
        { endDate: { gte: startDate } },
      ];
    }

    const conflicting = await this.prismaService.batch.findFirst({
      where,
    });

    if (conflicting) {
      throw new ConflictException(
        'Trainer is already assigned to a batch in this slot',
      );
    }
  }
}
