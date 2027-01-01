import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { EnrollmentStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CertificatesService } from '../certificates/certificates.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { RequestContextService } from '../../common/context/request-context';

export type EnrollmentListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: EnrollmentStatus;
  courseId?: string;
  trainerId?: string;
  batchId?: string;
};

@Injectable()
export class EnrollmentsService {
  private readonly logger = new Logger(EnrollmentsService.name);

  constructor(
    private prismaService: PrismaService,
    private notificationsService: NotificationsService,
    private certificatesService: CertificatesService,
    private auditLogService: AuditLogService,
    private requestContextService: RequestContextService,
  ) {}

  async findAll(query: EnrollmentListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.EnrollmentWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.courseId) {
      where.courseId = query.courseId;
    }

    if (query.trainerId) {
      where.trainerId = query.trainerId;
    }

    if (query.batchId) {
      where.batchId = query.batchId;
    }

    if (query.search) {
      where.customer = {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
          { mobile: { contains: query.search } },
        ],
      };
    }

    const [data, total] = await Promise.all([
      this.prismaService.enrollment.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          customer: { select: { id: true, name: true, email: true, mobile: true } },
          course: { select: { id: true, title: true, slug: true, banner: true } },
          plan: { select: { id: true, planName: true, price: true } },
          trainer: { select: { id: true, name: true } },
          batch: { select: { id: true, name: true, slotTime: true } },
        },
        orderBy: { enrolledAt: 'desc' },
      }),
      this.prismaService.enrollment.count({ where }),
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

  async findOne(id: string, customerId?: string) {
    const enrollment = await this.prismaService.enrollment.findFirst({
      where: { id, ...(customerId ? { customerId } : {}) },
      include: {
        customer: true,
        course: { select: { id: true, title: true, slug: true, banner: true } },
        plan: true,
        trainer: true,
        batch: true,
        payment: true,
        certificate: true,
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    return enrollment;
  }

  async findMy(customerId: string) {
    const enrollments = await this.prismaService.enrollment.findMany({
      where: { customerId, status: { not: EnrollmentStatus.CANCELLED } },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            description: true,
            banner: true,
            duration: true,
            _count: { select: { videos: true } },
          },
        },
        plan: { select: { id: true, planName: true, price: true } },
        trainer: { select: { id: true, name: true } },
        batch: {
          select: {
            id: true,
            name: true,
            slotTime: true,
            meetingLink: true,
            startDate: true,
            endDate: true,
          },
        },
        certificate: {
          select: {
            id: true,
            certificateId: true,
            certificateUrl: true,
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    const courseIds = enrollments.map((enrollment) => enrollment.courseId);

    const watchRows = await this.prismaService.watchProgress.findMany({
      where: { customerId, video: { courseId: { in: courseIds } } },
      select: {
        video: { select: { courseId: true } },
        completed: true,
      },
    });

    const watchedByCourse = new Map<
      string,
      { watched: number; completed: number }
    >();

    for (const row of watchRows) {
      const current = watchedByCourse.get(row.video.courseId) ?? {
        watched: 0,
        completed: 0,
      };
      current.watched += 1;
      if (row.completed) {
        current.completed += 1;
      }
      watchedByCourse.set(row.video.courseId, current);
    }

    const data = enrollments.map((enrollment) => {
      const stats = watchedByCourse.get(enrollment.courseId) ?? {
        watched: 0,
        completed: 0,
      };
      const total = enrollment.course._count.videos;
      const completed = stats.completed;
      const dynamicProgress =
        total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

      return {
        ...enrollment,
        progress: dynamicProgress,
        totalVideos: total,
        watchedVideos: stats.watched,
        completedVideos: completed,
      };
    });

    return { data, meta: { total: data.length } };
  }

  async enrollFree(customerId: string, courseId: string) {
    const course = await this.prismaService.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { id: true, title: true, isFree: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (!course.isFree) {
      throw new BadRequestException('This course is not free to enroll');
    }

    const existing = await this.prismaService.enrollment.findFirst({
      where: { customerId, courseId },
      include: {
        course: { select: { id: true, slug: true, title: true } },
      },
    });

    if (existing) {
      return existing;
    }

    const customer = await this.prismaService.customer.findFirst({
      where: { id: customerId, deletedAt: null },
      select: { id: true, name: true, email: true, mobile: true },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const enrollment = await this.prismaService.enrollment.create({
      data: {
        customerId,
        courseId,
        status: EnrollmentStatus.ACTIVE,
      },
      include: {
        course: { select: { id: true, slug: true, title: true } },
      },
    });

    this.safeDispatch(() =>
      this.notificationsService.sendEnrollmentConfirmation({
        customerId: customer.id,
        email: customer.email,
        mobile: customer.mobile,
        customerName: customer.name,
        courseTitle: course.title,
        planName: 'Free',
      }),
    );

    this.logger.log(`Free enrollment created: ${enrollment.id}`);
    return enrollment;
  }

  async assignTrainer(id: string, trainerId: string) {
    await this.ensureExists(id);

    const trainer = await this.prismaService.trainer.findFirst({
      where: { id: trainerId, deletedAt: null },
    });

    if (!trainer) {
      throw new BadRequestException('Trainer not found');
    }

    const updated = await this.prismaService.enrollment.update({
      where: { id },
      data: { trainerId },
      include: {
        trainer: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true, email: true, mobile: true } },
        course: { select: { id: true, title: true } },
      },
    });

    this.safeDispatch(() =>
      this.notificationsService.sendTrainerAssigned({
        customerId: updated.customer.id,
        email: updated.customer.email,
        mobile: updated.customer.mobile,
        customerName: updated.customer.name,
        courseTitle: updated.course.title,
        trainerName: trainer.name,
      }),
    );

    this.logger.log(`Trainer assigned to enrollment: ${id}`);
    return updated;
  }

  async assignBatch(id: string, batchId: string) {
    const enrollment = await this.ensureExists(id);

    const batch = await this.prismaService.batch.findFirst({
      where: { id: batchId, courseId: enrollment.courseId },
    });

    if (!batch) {
      throw new BadRequestException(
        'Batch not found or does not belong to this course',
      );
    }

    const updated = await this.prismaService.enrollment.update({
      where: { id },
      data: { batchId },
      include: {
        batch: { select: { id: true, name: true, slotTime: true, startDate: true } },
        customer: { select: { id: true, name: true, email: true, mobile: true } },
        course: { select: { id: true, title: true } },
      },
    });

    this.safeDispatch(() =>
      this.notificationsService.sendSlotAssigned({
        customerId: updated.customer.id,
        email: updated.customer.email,
        mobile: updated.customer.mobile,
        customerName: updated.customer.name,
        courseTitle: updated.course.title,
        batchName: updated.batch?.name ?? batch.name,
        slotTime: updated.batch?.slotTime,
        startDate: updated.batch?.startDate,
      }),
    );

    this.logger.log(`Batch assigned to enrollment: ${id}`);
    return updated;
  }

  async updateProgress(id: string, progress: number) {
    await this.ensureExists(id);

    const updated = await this.prismaService.enrollment.update({
      where: { id },
      data: { progress },
    });

    this.logger.log(`Enrollment progress updated: ${id} -> ${progress}%`);
    return updated;
  }

  async complete(id: string) {
    await this.ensureExists(id);

    const enrollment = await this.prismaService.enrollment.findUnique({
      where: { id },
      select: { customerId: true, courseId: true },
    });

    const videos = await this.prismaService.recordedVideo.findMany({
      where: { courseId: enrollment!.courseId },
      select: { id: true },
    });

    if (videos.length > 0) {
      const completedVideos = await this.prismaService.watchProgress.count({
        where: {
          customerId: enrollment!.customerId,
          videoId: { in: videos.map((video) => video.id) },
          completed: true,
        },
      });

      if (completedVideos !== videos.length) {
        throw new BadRequestException(
          `Complete every recorded video before completing this course (${completedVideos}/${videos.length} complete).`,
        );
      }
    }

    const quizzes = this.prismaService.quiz
      ? await this.prismaService.quiz.findMany({
          where: { courseId: enrollment!.courseId, isRequiredForCompletion: true },
          select: { id: true, sessionNumber: true, title: true },
        })
      : [];

    if (quizzes.length > 0) {
      const passedQuizzes = await this.prismaService.quizAttempt.findMany({
        where: {
          customerId: enrollment!.customerId,
          quizId: { in: quizzes.map((q) => q.id) },
          passed: true,
        },
        select: { quizId: true },
        distinct: ['quizId'],
      });

      if (passedQuizzes.length < quizzes.length) {
        throw new BadRequestException(
          `All required session quizzes must be passed before completing this course (${passedQuizzes.length}/${quizzes.length} passed).`,
        );
      }
    }

    const updated = await this.prismaService.enrollment.update({
      where: { id },
      data: {
        status: EnrollmentStatus.COMPLETED,
        progress: 100,
        completedAt: new Date(),
        // The device the course was finished on. Replaying the completed course
        // is restricted to it from here on. Null when an admin completes the
        // enrollment on the student's behalf — that is treated as "not yet
        // bound" and settles on the student's next device rather than locking
        // them to the admin's browser.
        completionDeviceId: this.requestContextService.deviceId() ?? null,
      },
      include: {
        customer: { select: { id: true, name: true, email: true, mobile: true } },
        course: { select: { id: true, title: true } },
      },
    });

    this.safeDispatch(() =>
      this.notificationsService.sendCourseCompleted({
        customerId: updated.customer.id,
        email: updated.customer.email,
        mobile: updated.customer.mobile,
        customerName: updated.customer.name,
        courseTitle: updated.course.title,
      }),
    );

    // Watch-progress ticks are excluded from the generic audit interceptor
    // (too high-frequency to be meaningful), so course completion — the
    // milestone that actually matters — is logged explicitly here. This
    // covers both a student finishing the last video and an admin manually
    // completing an enrollment, since both paths call this method.
    void this.auditLogService.record({
      actorId: updated.customer.id,
      actorRole: Role.CUSTOMER,
      actorEmail: updated.customer.email,
      actorName: updated.customer.name,
      action: 'COURSE_COMPLETED',
      resourceType: 'enrollment',
      resourceId: updated.id,
      metadata: { courseId: updated.course.id, courseTitle: updated.course.title },
    });

    this.safeDispatch(() =>
      this.certificatesService.issueAndSendForCompletedEnrollment(updated.id),
    );

    this.logger.log(`Enrollment completed: ${id}`);
    return updated;
  }

  private safeDispatch(task: () => Promise<unknown>) {
    task().catch((error) => {
      this.logger.warn(
        `Failed to queue enrollment notification: ${(error as Error).message}`,
      );
    });
  }

  private async ensureExists(id: string) {
    const enrollment = await this.prismaService.enrollment.findUnique({
      where: { id },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    return enrollment;
  }
}
