import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CertificateStatus, EnrollmentStatus, Prisma, Role } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { GenerateCertificateDto } from './dto/generate-certificate.dto';
import {
  CertificatePdfVariables,
  CertificateRenderService,
  RenderedCertificate,
} from './certificate-render.service';

const APP_NAME = 'Tech Tycoon Academy';

export type CertificateListQuery = {
  page?: number;
  pageSize?: number;
  status?: CertificateStatus;
  search?: string;
  courseId?: string;
};

interface CertificateRenderInput {
  // The printed name comes from the certificate's own frozen snapshot, never
  // from the live customer record.
  studentName: string;
  course: { title: string; videos: Array<{ duration: string | null }> };
  certificateId: string;
  issuedAt: Date;
  status: CertificateStatus;
  enrollment: { enrolledAt: Date; completedAt: Date | null } | null;
}

@Injectable()
export class CertificatesService {
  private readonly logger = new Logger(CertificatesService.name);

  constructor(
    private prismaService: PrismaService,
    private notificationsService: NotificationsService,
    private renderService: CertificateRenderService,
    private configService: ConfigService,
    private auditLogService: AuditLogService,
  ) {}

  async generate(dto: GenerateCertificateDto) {
    const customer = await this.prismaService.customer.findFirst({
      where: { id: dto.customerId, deletedAt: null },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const course = await this.prismaService.course.findFirst({
      where: { id: dto.courseId, deletedAt: null },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (dto.enrollmentId) {
      const existing = await this.prismaService.certificate.findUnique({
        where: { enrollmentId: dto.enrollmentId },
      });

      if (existing) {
        throw new ConflictException(
          'A certificate already exists for this enrollment',
        );
      }

      const enrollment = await this.prismaService.enrollment.findFirst({
        where: {
          id: dto.enrollmentId,
          customerId: dto.customerId,
          courseId: dto.courseId,
        },
      });

      if (!enrollment) {
        throw new BadRequestException(
          'Enrollment does not match the given customer and course',
        );
      }

      if (enrollment.status !== EnrollmentStatus.COMPLETED) {
        throw new BadRequestException(
          'Certificate can only be generated for a completed enrollment',
        );
      }
    }

    const certificate = await this.prismaService.certificate.create({
      data: {
        customerId: dto.customerId,
        courseId: dto.courseId,
        enrollmentId: dto.enrollmentId ?? null,
        certificateId: this.generateCertificateId(),
        // Frozen at issue. Read live from the customer record this would let a
        // student rename their profile and re-download the same certificate in
        // someone else's name — and would silently rewrite every certificate
        // already issued to them.
        studentName: customer.name,
        certificateUrl: dto.certificateUrl,
      },
      include: {
        customer: { select: { id: true, name: true, email: true, mobile: true } },
        course: { select: { id: true, title: true } },
      },
    });

    this.logger.log(`Certificate generated: ${certificate.certificateId}`);
    return certificate;
  }

  async findAll(query: CertificateListQuery = {}, customerId?: string) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = Math.min(query.pageSize && query.pageSize > 0 ? query.pageSize : 10, 100);
    const skip = (page - 1) * pageSize;

    const where: Prisma.CertificateWhereInput = {};

    if (customerId) {
      where.customerId = customerId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.courseId) {
      where.courseId = query.courseId;
    }

    if (query.search) {
      where.OR = [
        {
          certificateId: { contains: query.search, mode: 'insensitive' },
        },
        {
          customer: {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    const [data, total] = await Promise.all([
      this.prismaService.certificate.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          customer: { select: { id: true, name: true, email: true } },
          course: { select: { id: true, title: true } },
        },
        orderBy: { issuedAt: 'desc' },
      }),
      this.prismaService.certificate.count({ where }),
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

  async verify(certificateId: string) {
    const certificate = await this.prismaService.certificate.findUnique({
      where: { certificateId },
      include: {
        customer: { select: { name: true } },
        course: { select: { title: true } },
      },
    });

    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    return {
      valid: certificate.status !== CertificateStatus.REVOKED,
      certificateId: certificate.certificateId,
      status: certificate.status,
      issuedAt: certificate.issuedAt,
      customerName: certificate.studentName,
      courseTitle: certificate.course.title,
    };
  }

  async findOne(id: string, customerId?: string) {
    const certificate = await this.prismaService.certificate.findFirst({
      where: { id, ...(customerId ? { customerId } : {}) },
      include: {
        customer: { select: { id: true, name: true, email: true } },
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            videos: { select: { duration: true } },
          },
        },
        enrollment: {
          select: {
            id: true,
            progress: true,
            status: true,
            enrolledAt: true,
            completedAt: true,
          },
        },
      },
    });

    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    return certificate;
  }

  async getDownload(id: string, customerId?: string) {
    const certificate = await this.findOne(id, customerId);

    if (!certificate.certificateUrl) {
      throw new BadRequestException(
        'No certificate file is available for download yet',
      );
    }

    return {
      fileUrl: certificate.certificateUrl,
      certificateId: certificate.certificateId,
      courseTitle: certificate.course.title,
      customerName: certificate.studentName,
    };
  }

  async renderPdf(id: string, customerId?: string): Promise<RenderedCertificate> {
    const certificate = await this.findOne(id, customerId);
    const buffer = await this.renderService.renderPdf(
      this.buildPdfVariables(certificate),
    );

    return {
      buffer,
      filename: `${certificate.certificateId}.pdf`,
      contentType: 'application/pdf',
    };
  }

  async renderHtml(id: string, customerId?: string): Promise<string> {
    const certificate = await this.findOne(id, customerId);
    return this.renderService.renderHtml(this.buildPdfVariables(certificate));
  }

  private buildPdfVariables(
    certificate: CertificateRenderInput,
  ): CertificatePdfVariables {
    const webUrl = this.configService.get<string>(
      'WEB_URL',
      'http://localhost:3000',
    );
    const issuerName = this.configService.get<string>(
      'CERTIFICATE_ISSUER_NAME',
      'Antony Courses',
    );
    const issuerTitle = this.configService.get<string>(
      'CERTIFICATE_ISSUER_TITLE',
      'Course Director',
    );
    const formatDate = (date: Date) =>
      new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);

    const hasDateRange = Boolean(certificate.enrollment);

    return {
      studentName: certificate.studentName,
      courseTitle: certificate.course.title,
      certificateId: certificate.certificateId,
      issuedAt: formatDate(certificate.issuedAt),
      issuerName,
      issuerTitle,
      authorizedBy: issuerName,
      verifyUrl: `${webUrl}/certificates/verify/${certificate.certificateId}`,
      appName: APP_NAME,
      year: certificate.issuedAt.getFullYear(),
      revoked: certificate.status === CertificateStatus.REVOKED,
      mode: 'Online',
      totalHours: this.computeTotalHours(certificate.course.videos),
      hasDateRange,
      startDate: certificate.enrollment
        ? formatDate(certificate.enrollment.enrolledAt)
        : undefined,
      endDate: certificate.enrollment
        ? formatDate(certificate.enrollment.completedAt ?? certificate.issuedAt)
        : undefined,
    };
  }

  private computeTotalHours(
    videos: Array<{ duration: string | null }> | undefined,
  ): number {
    const totalSeconds = (videos ?? []).reduce((sum, video) => {
      if (!video.duration) {
        return sum;
      }
      const parts = video.duration.split(':').map(Number);
      if (parts.some((part) => Number.isNaN(part))) {
        return sum;
      }
      const [hours, minutes, seconds] =
        parts.length === 3 ? parts : [0, parts[0] ?? 0, parts[1] ?? 0];
      return sum + hours * 3600 + minutes * 60 + seconds;
    }, 0);

    return Math.floor(totalSeconds / 3600);
  }

  async send(id: string) {
    const certificate = await this.ensureExists(id);

    const alreadySent = certificate.status === CertificateStatus.SENT;

    const updated = await this.prismaService.certificate.update({
      where: { id },
      data: { status: CertificateStatus.SENT },
      include: {
        customer: { select: { id: true, name: true, email: true, mobile: true } },
        course: {
          select: {
            id: true,
            title: true,
            videos: { select: { duration: true } },
          },
        },
        enrollment: { select: { enrolledAt: true, completedAt: true } },
      },
    });

    if (alreadySent) {
      this.logger.log(
        `Certificate already sent, skipping notification: ${certificate.certificateId}`,
      );
      return updated;
    }

    let certificatePdfBase64: string | undefined;
    try {
      const pdfBuffer = await this.renderService.renderPdf(
        this.buildPdfVariables(updated),
      );
      certificatePdfBase64 = pdfBuffer.toString('base64');
    } catch (error) {
      this.logger.warn(
        `Failed to render certificate PDF for attachment: ${(error as Error).message}`,
      );
    }

    this.safeDispatch(() =>
      this.notificationsService.sendCertificate({
        customerId: updated.customer.id,
        email: updated.customer.email,
        mobile: updated.customer.mobile,
        customerName: updated.studentName,
        courseTitle: updated.course.title,
        certificateId: updated.certificateId,
        certificateUrl: updated.certificateUrl,
        certificatePdfBase64,
      }),
    );

    this.logger.log(`Certificate sent: ${certificate.certificateId}`);
    return updated;
  }

  /** Issues the single certificate for a completed enrollment and dispatches it once. */
  async issueAndSendForCompletedEnrollment(enrollmentId: string) {
    const existing = await this.prismaService.certificate.findUnique({
      where: { enrollmentId },
    });

    if (existing?.status === CertificateStatus.SENT) {
      return existing;
    }

    const certificate = existing ?? await this.generateForEnrollment(enrollmentId);
    return this.send(certificate.id);
  }

  private async generateForEnrollment(enrollmentId: string) {
    const enrollment = await this.prismaService.enrollment.findUnique({
      where: { id: enrollmentId },
      select: { id: true, customerId: true, courseId: true, status: true },
    });

    if (!enrollment || enrollment.status !== EnrollmentStatus.COMPLETED) {
      throw new BadRequestException('Certificate can only be generated for a completed enrollment');
    }

    return this.generate({
      enrollmentId: enrollment.id,
      customerId: enrollment.customerId,
      courseId: enrollment.courseId,
    });
  }

  private safeDispatch(task: () => Promise<unknown>) {
    task().catch((error) => {
      this.logger.warn(
        `Failed to queue certificate notification: ${(error as Error).message}`,
      );
    });
  }

  /**
   * Correct the name printed on an issued certificate. Admin-only by design.
   *
   * The student cannot do this themselves — that is the whole point of freezing
   * the name at issue. A genuine typo therefore has to come through support,
   * who can verify identity first, and every correction is recorded with the
   * previous value so the change is reviewable afterwards.
   */
  async correctStudentName(
    id: string,
    studentName: string,
    actor: { id: string; email: string; name: string; role: Role },
    context: { ipAddress?: string; userAgent?: string; reason?: string } = {},
  ) {
    const certificate = await this.ensureExists(id);
    const nextName = studentName.trim().replace(/\s+/g, ' ');
    const previousName = certificate.studentName;

    if (nextName === previousName) {
      return certificate;
    }

    const updated = await this.prismaService.certificate.update({
      where: { id },
      data: { studentName: nextName },
    });

    this.logger.log(
      `Certificate ${certificate.certificateId} name corrected by ${actor.email}`,
    );

    void this.auditLogService.record({
      actorId: actor.id,
      actorRole: actor.role,
      actorEmail: actor.email,
      actorName: actor.name,
      action: 'CERTIFICATE_NAME_CORRECTED',
      resourceType: 'certificate',
      resourceId: certificate.id,
      success: true,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: {
        certificateId: certificate.certificateId,
        previousName,
        newName: nextName,
        reason: context.reason ?? null,
      },
    });

    return updated;
  }

  async revoke(id: string) {
    const certificate = await this.ensureExists(id);

    if (certificate.status === CertificateStatus.REVOKED) {
      throw new BadRequestException('Certificate has already been revoked');
    }

    const updated = await this.prismaService.certificate.update({
      where: { id },
      data: { status: CertificateStatus.REVOKED },
    });

    this.logger.log(`Certificate revoked: ${certificate.certificateId}`);
    return updated;
  }

  async checkEligibility(courseId: string, customerId: string) {
    const course = await this.prismaService.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { id: true, title: true },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const enrollment = await this.prismaService.enrollment.findFirst({
      where: { courseId, customerId },
      select: { id: true, status: true, progress: true },
    });
    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course');
    }

    const videos = await this.prismaService.recordedVideo.findMany({
      where: { courseId },
      select: { id: true },
    });
    const totalVideos = videos.length;
    let completedVideos = 0;
    if (totalVideos > 0) {
      completedVideos = await this.prismaService.watchProgress.count({
        where: {
          customerId,
          videoId: { in: videos.map((v) => v.id) },
          completed: true,
        },
      });
    }
    const courseContentCompleted = totalVideos > 0 && completedVideos >= totalVideos;

    const quizzes = await this.prismaService.quiz.findMany({
      where: { courseId },
      orderBy: [{ sessionNumber: 'asc' }, { order: 'asc' }],
      select: {
        id: true,
        sessionNumber: true,
        sessionTitle: true,
        title: true,
        passingScore: true,
        isRequiredForCompletion: true,
      },
    });

    const passedAttempts = await this.prismaService.quizAttempt.findMany({
      where: {
        customerId,
        quizId: { in: quizzes.map((q) => q.id) },
        passed: true,
      },
      select: { quizId: true },
      distinct: ['quizId'],
    });

    const passedSet = new Set(passedAttempts.map((p) => p.quizId));

    const quizStatuses = await Promise.all(
      quizzes.map(async (q) => {
        const attempts = await this.prismaService.quizAttempt.findMany({
          where: { quizId: q.id, customerId },
          orderBy: { createdAt: 'desc' },
          select: { score: true, totalPoints: true, percentage: true, passed: true },
        });

        const isPassed = passedSet.has(q.id);
        const status = isPassed ? 'PASSED' : attempts.length > 0 ? 'FAILED' : 'NOT_STARTED';
        const bestAttempt = attempts.length > 0
          ? [...attempts].sort((a, b) => b.score - a.score)[0]
          : null;

        return {
          quizId: q.id,
          sessionNumber: q.sessionNumber,
          sessionTitle: q.sessionTitle,
          title: q.title,
          isRequiredForCompletion: q.isRequiredForCompletion,
          status,
          bestScore: bestAttempt?.score ?? null,
          totalPoints: bestAttempt?.totalPoints ?? 0,
          percentage: bestAttempt?.percentage ?? null,
        };
      }),
    );

    const requiredQuizzes = quizzes.filter((q) => q.isRequiredForCompletion);
    const requiredQuizzesCount = requiredQuizzes.length;
    const passedRequiredQuizzesCount = requiredQuizzes.filter((q) => passedSet.has(q.id)).length;
    const allQuizzesPassed = requiredQuizzesCount === 0 || passedRequiredQuizzesCount >= requiredQuizzesCount;

    const eligible = courseContentCompleted && allQuizzesPassed;

    const certificate = await this.prismaService.certificate.findFirst({
      where: { courseId, customerId },
      select: {
        id: true,
        certificateId: true,
        status: true,
        issuedAt: true,
        certificateUrl: true,
      },
    });

    return {
      courseId,
      courseTitle: course.title,
      eligible,
      courseContentCompleted,
      totalVideos,
      completedVideos,
      requiredQuizzesCount,
      passedQuizzesCount: passedRequiredQuizzesCount,
      allQuizzesPassed,
      quizzes: quizStatuses,
      certificate,
    };
  }

  private generateCertificateId(): string {
    return `CERT-${randomBytes(12).toString('hex').toUpperCase()}`;
  }

  private async ensureExists(id: string) {
    const certificate = await this.prismaService.certificate.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, title: true } },
      },
    });

    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    return certificate;
  }
}
