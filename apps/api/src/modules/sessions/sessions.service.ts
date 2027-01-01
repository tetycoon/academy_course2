import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  Prisma,
  SessionStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateSessionDto } from './dto/create-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';

export type SessionListQuery = {
  page?: number;
  pageSize?: number;
  courseId?: string;
  trainerId?: string;
  batchId?: string;
  status?: SessionStatus;
  search?: string;
  from?: string;
  to?: string;
};

@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);

  constructor(
    private prismaService: PrismaService,
    private enrollmentAccessService: EnrollmentAccessService,
    private notificationsService: NotificationsService,
  ) {}

  async create(dto: CreateSessionDto) {
    const course = await this.prismaService.course.findFirst({
      where: { id: dto.courseId, deletedAt: null },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (dto.batchId) {
      const batch = await this.prismaService.batch.findFirst({
        where: { id: dto.batchId, courseId: dto.courseId },
      });

      if (!batch) {
        throw new BadRequestException(
          'Batch not found or does not belong to this course',
        );
      }
    }

    const session = await this.prismaService.session.create({
      data: {
        courseId: dto.courseId,
        trainerId: dto.trainerId ?? null,
        batchId: dto.batchId ?? null,
        title: dto.title,
        meetingLink: dto.meetingLink,
        scheduledAt: new Date(dto.scheduledAt),
        duration: dto.duration,
        status: dto.status ?? SessionStatus.SCHEDULED,
      },
      include: {
        course: { select: { id: true, title: true } },
        trainer: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } },
      },
    });

    this.logger.log(`Session created: ${session.title}`);

    // Asynchronously dispatch content notification to enrolled students
    this.notificationsService
      .sendCourseContentAdded({
        courseId: session.courseId,
        contentType: 'SESSION',
        contentId: session.id,
        contentTitle: session.title,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch session content notification: ${(err as Error).message}`,
        );
      });

    return session;
  }

  async findAll(query: SessionListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.SessionWhereInput = {};

    if (query.courseId) {
      where.courseId = query.courseId;
    }

    if (query.trainerId) {
      where.trainerId = query.trainerId;
    }

    if (query.batchId) {
      where.batchId = query.batchId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.title = { contains: query.search, mode: 'insensitive' };
    }

    if (query.from || query.to) {
      where.scheduledAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }

    const [data, total] = await Promise.all([
      this.prismaService.session.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          course: { select: { id: true, title: true } },
          trainer: { select: { id: true, name: true } },
          batch: { select: { id: true, name: true } },
        },
        orderBy: { scheduledAt: 'asc' },
      }),
      this.prismaService.session.count({ where }),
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

  async findUpcomingForCustomer(customerId: string) {
    const enrollments = await this.prismaService.enrollment.findMany({
      where: {
        customerId,
        status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
      },
      select: { courseId: true },
    });

    const courseIds = enrollments.map((enrollment) => enrollment.courseId);

    if (courseIds.length === 0) {
      return { data: [], meta: { total: 0 } };
    }

    const sessions = await this.prismaService.session.findMany({
      where: {
        courseId: { in: courseIds },
        scheduledAt: { gte: new Date() },
        status: { in: [SessionStatus.SCHEDULED, SessionStatus.LIVE] },
      },
      include: {
        course: { select: { id: true, title: true, banner: true } },
        trainer: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });

    return { data: sessions, meta: { total: sessions.length } };
  }

  async findForCustomerCourse(customerId: string, courseId: string) {
    await this.enrollmentAccessService.assertEnrolled(customerId, courseId);

    const sessions = await this.prismaService.session.findMany({
      where: { courseId },
      include: {
        course: { select: { id: true, title: true, banner: true } },
        trainer: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });

    return { data: sessions, meta: { total: sessions.length } };
  }

  async findOne(id: string) {
    const session = await this.prismaService.session.findFirst({
      where: { id },
      include: {
        course: { select: { id: true, title: true } },
        trainer: { select: { id: true, name: true } },
        batch: { select: { id: true, name: true } },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    return session;
  }

  async update(id: string, dto: UpdateSessionDto) {
    await this.ensureExists(id);

    if (dto.batchId && dto.courseId) {
      const batch = await this.prismaService.batch.findFirst({
        where: { id: dto.batchId, courseId: dto.courseId },
      });

      if (!batch) {
        throw new BadRequestException(
          'Batch not found or does not belong to this course',
        );
      }
    }

    const updated = await this.prismaService.session.update({
      where: { id },
      data: {
        courseId: dto.courseId,
        trainerId: dto.trainerId ?? undefined,
        batchId: dto.batchId ?? undefined,
        title: dto.title,
        meetingLink: dto.meetingLink,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
        duration: dto.duration,
        status: dto.status,
      },
    });

    this.logger.log(`Session updated: ${updated.title}`);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prismaService.session.delete({ where: { id } });

    this.logger.log(`Session deleted: ${id}`);
    return { message: 'Session deleted successfully' };
  }

  async remind(id: string) {
    const session = await this.prismaService.session.findFirst({
      where: { id },
      include: {
        course: { select: { id: true, title: true } },
        trainer: { select: { id: true, name: true } },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    const enrollments = await this.prismaService.enrollment.findMany({
      where: {
        courseId: session.courseId,
        status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
      },
      include: {
        customer: { select: { id: true, name: true, email: true, mobile: true } },
      },
    });

    let dispatched = 0;

    for (const enrollment of enrollments) {
      try {
        await this.notificationsService.sendSessionReminder({
          customerId: enrollment.customer.id,
          email: enrollment.customer.email,
          mobile: enrollment.customer.mobile,
          customerName: enrollment.customer.name,
          courseTitle: session.course.title,
          sessionTitle: session.title,
          sessionDate: this.formatDate(session.scheduledAt),
          sessionTime: this.formatTime(session.scheduledAt),
          meetingLink: session.meetingLink,
          trainerName: session.trainer?.name ?? 'your trainer',
          sessionId: session.id,
        });
        dispatched += 1;
      } catch (error) {
        this.logger.warn(
          `Failed to queue reminder for customer ${enrollment.customer.id}: ${(error as Error).message}`,
        );
      }
    }

    this.logger.log(
      `Reminder queued for session ${id} (${dispatched} recipients)`,
    );

    return {
      message: `Reminder queued for ${dispatched} enrolled customer(s)`,
      recipients: dispatched,
    };
  }

  private formatDate(date: Date): string {
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  private formatTime(date: Date): string {
    return new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  }

  private async ensureExists(id: string) {
    const session = await this.prismaService.session.findUnique({
      where: { id },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    return session;
  }
}
