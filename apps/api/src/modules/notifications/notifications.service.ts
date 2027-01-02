import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Notification,
  NotificationChannel,
  NotificationStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SendNotificationDto } from './dto/send-notification.dto';
import { NotificationQueueService } from './queue/notification-queue.service';
import { NotificationTemplateService } from './templates/notification-template.service';
import { EmailService } from './providers/email.service';
import {
  EmailTemplateName,
  NotificationTemplate,
  WhatsappTemplateName,
} from './templates/notification-templates';
import {
  EmailJobData,
  NotificationAttachment,
  WhatsappJobData,
} from './queue/notification-job.types';

const APP_NAME = 'Tech Tycoon Academy';

export type NotificationListQuery = {
  page?: number;
  pageSize?: number;
  type?: NotificationType;
  channel?: NotificationChannel;
  status?: NotificationStatus;
  search?: string;
};

type DispatchChannelInput = {
  customerId: string;
  type: NotificationType;
  title: string;
  message?: string;
};

type EmailDispatchInput = DispatchChannelInput & {
  email: string;
  template: NotificationTemplate;
  variables: Record<string, string>;
  subject?: string;
  attachments?: NotificationAttachment[];
  metadata?: Prisma.InputJsonValue;
};

type WhatsappDispatchInput = DispatchChannelInput & {
  mobile?: string | null;
  template: WhatsappTemplateName;
  variables: Record<string, string>;
  rawMessage?: string;
  metadata?: Prisma.InputJsonValue;
};

type BothDispatchInput = EmailDispatchInput & {
  mobile?: string | null;
  template: WhatsappTemplateName;
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private prismaService: PrismaService,
    private queueService: NotificationQueueService,
    private templateService: NotificationTemplateService,
    private configService: ConfigService,
    private emailService: EmailService,
  ) {}

  async send(dto: SendNotificationDto) {
    let customerIds: string[] | null = null;

    if (dto.courseId) {
      const enrollments = await this.prismaService.enrollment.findMany({
        where: { courseId: dto.courseId },
        select: { customerId: true },
      });

      customerIds = enrollments.map((enrollment) => enrollment.customerId);

      if (customerIds.length === 0) {
        throw new BadRequestException(
          'No customers are enrolled in this course',
        );
      }
    } else if (dto.customerIds) {
      const customers = await this.prismaService.customer.findMany({
        where: { id: { in: dto.customerIds }, deletedAt: null },
        select: { id: true },
      });

      if (customers.length === 0) {
        throw new BadRequestException('No valid customers selected');
      }

      customerIds = customers.map((customer) => customer.id);
    } else {
      const customers = await this.prismaService.customer.findMany({
        where: { deletedAt: null },
        select: { id: true },
      });

      customerIds = customers.map((customer) => customer.id);
    }

    if (customerIds.length === 0) {
      throw new BadRequestException('No customers to notify');
    }

    const customers = await this.prismaService.customer.findMany({
      where: { id: { in: customerIds }, deletedAt: null },
      select: { id: true, name: true, email: true, mobile: true },
    });

    for (const customer of customers) {
      if (dto.channel === NotificationChannel.EMAIL) {
        await this.dispatchEmail({
          customerId: customer.id,
          email: customer.email,
          type: dto.type,
          title: dto.title,
          message: dto.message,
          template: 'generic',
          variables: {
            customerName: customer.name,
            message: dto.message ?? '',
          },
          subject: dto.title,
        });
      } else if (dto.channel === NotificationChannel.WHATSAPP) {
        await this.dispatchWhatsapp({
          customerId: customer.id,
          mobile: customer.mobile,
          type: dto.type,
          title: dto.title,
          message: dto.message,
          template: 'enrollment',
          variables: {},
          rawMessage: dto.message ?? dto.title,
        });
      } else {
        await this.createInApp({
          customerId: customer.id,
          type: dto.type,
          title: dto.title,
          message: dto.message,
        });
      }
    }

    this.logger.log(
      `Notification queued for ${customers.length} customer(s): "${dto.title}"`,
    );

    return {
      message: `Notification queued for ${customers.length} customer(s)`,
      count: customers.length,
    };
  }

  async findAll(query: NotificationListQuery = {}, customerId?: string) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.NotificationWhereInput = {};

    if (customerId) {
      where.customerId = customerId;
    }

    if (query.type) {
      where.type = query.type;
    }

    if (query.channel) {
      where.channel = query.channel;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.customer = {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      };
    }

    const [data, total] = await Promise.all([
      this.prismaService.notification.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          customer: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.notification.count({ where }),
    ]);

    const deduped = customerId ? this.dedupeNotificationFeed(data) : data;

    return {
      data: deduped,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  private dedupeNotificationFeed(
    items: Array<Notification & { customer?: unknown }>,
  ): Array<Notification & { customer?: unknown }> {
    const seen = new Set<string>();

    return items.filter((item) => {
      const key = [
        item.type,
        item.title,
        item.message ?? '',
        new Date(item.createdAt).toISOString().slice(0, 16),
      ].join('|');

      if (seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });
  }

  async markRead(id: string, customerId: string) {
    const notification = await this.prismaService.notification.findFirst({
      where: { id, customerId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.readAt) {
      return notification;
    }

    const updated = await this.prismaService.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });

    this.logger.log(`Notification marked as read: ${id}`);
    return updated;
  }

  async resend(id: string) {
    const notification = await this.prismaService.notification.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, name: true, email: true, mobile: true } },
      },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.status === NotificationStatus.SENT) {
      return { message: 'Notification was already sent', alreadySent: true };
    }

    if (notification.channel === NotificationChannel.IN_APP) {
      throw new BadRequestException(
        'In-app notifications cannot be re-sent',
      );
    }

    const metadata = (notification.metadata ??
      {}) as Record<string, unknown>;

    if (notification.channel === NotificationChannel.EMAIL) {
      if (!notification.customer?.email) {
        throw new BadRequestException('Customer has no email address');
      }

      const template = (metadata.template as EmailTemplateName) ?? 'generic';
      const variables =
        (metadata.variables as Record<string, string>) ?? {
          customerName: notification.customer.name,
          message: notification.message ?? '',
        };

      await this.dispatchEmail({
        customerId: notification.customer.id,
        email: notification.customer.email,
        type: notification.type,
        title: notification.title,
        message: notification.message ?? undefined,
        template,
        variables,
        subject: metadata.subject as string | undefined,
      });
    } else {
      if (!notification.customer?.mobile) {
        throw new BadRequestException('Customer has no mobile number');
      }

      const template = (metadata.template as WhatsappTemplateName) ?? 'enrollment';

      await this.dispatchWhatsapp({
        customerId: notification.customer.id,
        mobile: notification.customer.mobile,
        type: notification.type,
        title: notification.title,
        message: notification.message ?? undefined,
        template,
        variables: (metadata.variables as Record<string, string>) ?? {},
        metadata: metadata.raw ? { raw: true, message: notification.message } : undefined,
      });
    }

    return { message: 'Re-send queued', id };
  }

  // ──────────────────────────── Triggers ────────────────────────────

  async sendOtpEmail(email: string, otp: string) {
    const variables = {
      customerName: 'there',
      otp,
      expiryMinutes: '5',
      appName: APP_NAME,
    };

    await this.queueService.enqueueEmail({
      to: email,
      subject: this.templateService.getEmailSubject('otp', variables),
      template: 'otp',
      variables,
    });

    this.logger.log(`OTP email queued for ${email}`);
  }

  /**
   * Sends the OTP email now and resolves only once the mail server has accepted
   * it, so the caller can report a real delivery failure. Used for admin sign-in,
   * where "OTP sent" must not be shown unless the mail actually went out.
   */
  async sendOtpEmailNow(email: string, otp: string) {
    const variables = {
      customerName: 'there',
      otp,
      expiryMinutes: '5',
      appName: APP_NAME,
    };

    await this.emailService.send({
      to: email,
      subject: this.templateService.getEmailSubject('otp', variables),
      html: this.templateService.renderEmail('otp', variables),
    });
  }

  async sendPaymentConfirmation(input: {
    customerId: string;
    email: string;
    mobile?: string | null;
    customerName: string;
    courseTitle: string;
    planName: string;
    amount: number;
  }) {
    const variables = {
      customerName: input.customerName,
      courseTitle: input.courseTitle,
      planName: input.planName,
      amount: `${input.amount.toFixed(2)}`,
      appName: APP_NAME,
    };

    await this.dispatchBoth({
      customerId: input.customerId,
      email: input.email,
      mobile: input.mobile,
      type: NotificationType.PAYMENT,
      title: 'Payment successful',
      message: `Your payment for "${input.courseTitle}" was successful.`,
      template: 'payment-success',
      variables,
    });
  }

  async sendEnrollmentConfirmation(input: {
    customerId: string;
    email: string;
    mobile?: string | null;
    customerName: string;
    courseTitle: string;
    planName: string;
  }) {
    const variables = {
      customerName: input.customerName,
      courseTitle: input.courseTitle,
      planName: input.planName,
      appName: APP_NAME,
    };

    await this.dispatchBoth({
      customerId: input.customerId,
      email: input.email,
      mobile: input.mobile,
      type: NotificationType.ENROLLMENT,
      title: 'Enrollment confirmed',
      message: `You are now enrolled in "${input.courseTitle}". Access your course from the dashboard.`,
      template: 'enrollment',
      variables,
    });
  }

  async sendCustomerInvitation(input: {
    customerId: string;
    email: string;
    mobile?: string | null;
    customerName: string;
    courseTitle: string;
    accessType: string;
    portalUrl?: string;
    invitationToken?: string;
    price?: number;
  }) {
    const webUrl =
      this.configService.get<string>('WEB_URL') ||
      this.configService.get<string>('APP_URL') ||
      'https://academy.techtycoon.in';

    const portalUrl =
      input.portalUrl || `${webUrl.replace(/\/+$/, '')}/portal/login`;

    const inviteUrl = input.invitationToken
      ? `${webUrl.replace(/\/+$/, '')}/invite/${input.invitationToken}`
      : portalUrl;

    const priceText =
      input.price !== undefined
        ? input.price === 0
          ? 'Exclusive Discount'
          : `₹${input.price}`
        : null;

    const isPaidInvite = input.price !== undefined && input.price > 0;

    const variables = {
      customerName: input.customerName,
      courseTitle: input.courseTitle,
      accessType: input.accessType,
      inviteUrl,
      portalUrl,
      priceText: priceText || 'Exclusive Discount',
      isPaidInvite: isPaidInvite ? 'true' : '',
      email: input.email,
      year: `${new Date().getFullYear()}`,
      appName: APP_NAME,
    };

    const actionText = isPaidInvite
      ? `You have been invited to purchase "${input.courseTitle}" for ${priceText}. Complete your registration and payment at ${inviteUrl} to access the course.`
      : `You have been granted access only for "${input.courseTitle}" (${input.accessType}). Log in at ${inviteUrl} to begin.`;

    await this.dispatchEmail({
      customerId: input.customerId,
      email: input.email,
      type: NotificationType.ENROLLMENT,
      title: `Invited to ${input.courseTitle}`,
      message: actionText,
      template: 'invitation',
      variables,
      subject: `You're invited to join ${input.courseTitle} on Tech Tycoon Academy!`,
    });
  }

  async sendRefundConfirmation(input: {
    customerId: string;
    amount: number;
    currency: string;
  }) {
    await this.createInApp({
      customerId: input.customerId,
      type: NotificationType.PAYMENT,
      title: 'Payment refunded',
      message: `A refund of ${input.currency} ${input.amount.toFixed(2)} has been processed for your order.`,
    });
  }

  async sendTrainerAssigned(input: {
    customerId: string;
    email: string;
    mobile?: string | null;
    customerName: string;
    courseTitle: string;
    trainerName: string;
  }) {
    const variables = {
      customerName: input.customerName,
      courseTitle: input.courseTitle,
      trainerName: input.trainerName,
      appName: APP_NAME,
    };

    await this.dispatchBoth({
      customerId: input.customerId,
      email: input.email,
      mobile: input.mobile,
      type: NotificationType.ENROLLMENT,
      title: 'Trainer assigned',
      message: `Your trainer for "${input.courseTitle}" is ${input.trainerName}.`,
      template: 'trainer-assigned',
      variables,
    });
  }

  async sendSlotAssigned(input: {
    customerId: string;
    email: string;
    mobile?: string | null;
    customerName: string;
    courseTitle: string;
    batchName: string;
    slotTime?: string | null;
    startDate?: Date | string | null;
  }) {
    const variables = {
      customerName: input.customerName,
      courseTitle: input.courseTitle,
      batchName: input.batchName,
      slotTime: input.slotTime ?? 'TBD',
      startDate: input.startDate ? this.formatDate(input.startDate) : 'TBD',
      appName: APP_NAME,
    };

    await this.dispatchBoth({
      customerId: input.customerId,
      email: input.email,
      mobile: input.mobile,
      type: NotificationType.ENROLLMENT,
      title: 'Batch assigned',
      message: `You have been assigned to batch "${input.batchName}" for "${input.courseTitle}".`,
      template: 'slot-assigned',
      variables,
    });
  }

  async sendCourseCompleted(input: {
    customerId: string;
    email: string;
    mobile?: string | null;
    customerName: string;
    courseTitle: string;
  }) {
    const variables = {
      customerName: input.customerName,
      courseTitle: input.courseTitle,
      appName: APP_NAME,
    };

    await this.dispatchBoth({
      customerId: input.customerId,
      email: input.email,
      mobile: input.mobile,
      type: NotificationType.ENROLLMENT,
      title: 'Course completed',
      message: `You have completed "${input.courseTitle}". Your certificate is on its way.`,
      template: 'course-completed',
      variables,
    });
  }

  async sendCertificate(input: {
    customerId: string;
    email: string;
    mobile?: string | null;
    customerName: string;
    courseTitle: string;
    certificateId: string;
    certificateUrl?: string | null;
    certificatePdfBase64?: string;
  }) {
    const verifyUrl = `${this.configService.get<string>(
      'WEB_URL',
      'http://localhost:3000',
    )}/certificates/verify/${input.certificateId}`;

    const variables = {
      customerName: input.customerName,
      courseTitle: input.courseTitle,
      certificateId: input.certificateId,
      certificateUrl: input.certificateUrl ?? '',
      verifyUrl,
      appName: APP_NAME,
    };

    await this.dispatchBoth({
      customerId: input.customerId,
      email: input.email,
      mobile: input.mobile,
      type: NotificationType.CERTIFICATE,
      title: 'Your certificate is ready',
      message: `Certificate ${input.certificateId} for "${input.courseTitle}" has been issued.`,
      template: 'certificate',
      variables,
      attachments: input.certificatePdfBase64
        ? [
            {
              filename: `${input.certificateId}.pdf`,
              content: input.certificatePdfBase64,
              contentType: 'application/pdf',
            },
          ]
        : undefined,
    });
  }

  async sendNewCourseLaunch(input: {
    courseTitle: string;
    courseSlug: string;
  }) {
    const customers = await this.prismaService.customer.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, email: true, mobile: true },
    });

    if (customers.length === 0) {
      return { message: 'No customers to notify', count: 0 };
    }

    const courseUrl = `${this.configService.get<string>('API_URL', 'http://localhost:4000')}/courses/${input.courseSlug}`;
    const baseVariables = {
      courseTitle: input.courseTitle,
      courseUrl,
      appName: APP_NAME,
    };

    const emailJobs: EmailJobData[] = [];
    const whatsappJobs: WhatsappJobData[] = [];

    for (const customer of customers) {
      const variables = { customerName: customer.name, ...baseVariables };

      const emailId = await this.createDispatchRecord({
        customerId: customer.id,
        type: NotificationType.NEW_COURSE,
        channel: NotificationChannel.EMAIL,
        title: `New course: ${input.courseTitle}`,
        metadata: { template: 'new-course', variables },
      });

      emailJobs.push({
        notificationId: emailId,
        to: customer.email,
        subject: this.templateService.getEmailSubject('new-course', variables),
        template: 'new-course',
        variables,
      });

      if (customer.mobile) {
        const whatsappId = await this.createDispatchRecord({
          customerId: customer.id,
          type: NotificationType.NEW_COURSE,
          channel: NotificationChannel.WHATSAPP,
          title: `New course: ${input.courseTitle}`,
          metadata: { template: 'new-course', variables },
        });

        whatsappJobs.push({
          notificationId: whatsappId,
          to: customer.mobile,
          template: 'new-course',
          variables,
        });
      }
    }

    await this.queueService.enqueueBulkEmail(emailJobs);
    await this.queueService.enqueueBulkWhatsapp(whatsappJobs);

    this.logger.log(
      `New course launch notification queued for ${customers.length} customer(s)`,
    );

    return {
      message: `New course launch queued for ${customers.length} customer(s)`,
      count: customers.length,
    };
  }

  async sendSessionReminder(input: {
    customerId: string;
    email: string;
    mobile?: string | null;
    customerName: string;
    courseTitle: string;
    sessionTitle: string;
    sessionDate: string;
    sessionTime: string;
    meetingLink?: string | null;
    trainerName: string;
    sessionId: string;
  }) {
    const variables = {
      customerName: input.customerName,
      courseTitle: input.courseTitle,
      sessionTitle: input.sessionTitle,
      sessionDate: input.sessionDate,
      sessionTime: input.sessionTime,
      meetingLink: input.meetingLink ?? this.configService.get<string>('API_URL', 'http://localhost:4000'),
      trainerName: input.trainerName,
      appName: APP_NAME,
    };

    const metadata = { sessionId: input.sessionId } as Prisma.InputJsonValue;

    await this.dispatchBoth({
      customerId: input.customerId,
      email: input.email,
      mobile: input.mobile,
      type: NotificationType.SESSION,
      title: `Reminder: ${input.sessionTitle}`,
      message: `Your live session "${input.sessionTitle}" is scheduled at ${input.sessionDate} ${input.sessionTime}.`,
      template: 'session-reminder',
      variables,
      metadata,
    });
  }

  async sendCourseContentAdded(input: {
    courseId: string;
    contentType: 'RECORDED_VIDEO' | 'MATERIAL' | 'QUIZ' | 'SESSION';
    contentId: string;
    contentTitle: string;
  }) {
    // 1. Verify course is in PUBLISHED status and not deleted
    const course = await this.prismaService.course.findFirst({
      where: {
        id: input.courseId,
        status: 'PUBLISHED',
        deletedAt: null,
      },
      select: { id: true, title: true, slug: true },
    });

    if (!course) {
      this.logger.debug(
        `Suppressed course content notification: course ${input.courseId} is not in PUBLISHED status or is deleted`,
      );
      return { count: 0 };
    }

    // 2. Query eligible enrolled students (ACTIVE or COMPLETED, customer not deleted)
    const enrollments = await this.prismaService.enrollment.findMany({
      where: {
        courseId: course.id,
        status: { in: ['ACTIVE', 'COMPLETED'] },
        customer: { deletedAt: null },
      },
      select: { customerId: true },
    });

    const eligibleCustomerIds = Array.from(
      new Set(enrollments.map((e) => e.customerId)),
    );

    if (eligibleCustomerIds.length === 0) {
      return { count: 0 };
    }

    const typeLabels: Record<string, string> = {
      RECORDED_VIDEO: 'Video',
      MATERIAL: 'Study Material',
      QUIZ: 'Quiz',
      SESSION: 'Live Session',
    };
    const contentLabel = typeLabels[input.contentType] || 'Content';

    const idempotencyKey = `COURSE_CONTENT:${course.id}:${input.contentType}:${input.contentId}`;
    const now = new Date();

    const notificationsToCreate = eligibleCustomerIds.map((customerId) => ({
      customerId,
      type: NotificationType.ENROLLMENT,
      channel: NotificationChannel.IN_APP,
      title: `New ${contentLabel} Added`,
      message: `"${input.contentTitle}" is now available in "${course.title}".`,
      status: NotificationStatus.SENT,
      sentAt: now,
      idempotencyKey,
      metadata: {
        courseId: course.id,
        courseSlug: course.slug,
        contentType: input.contentType,
        contentId: input.contentId,
      } as Prisma.InputJsonValue,
    }));

    const result = await this.prismaService.notification.createMany({
      data: notificationsToCreate,
      skipDuplicates: true,
    });

    this.logger.log(
      `Course content notification created for ${result.count} students (out of ${eligibleCustomerIds.length} eligible) for ${input.contentType} ${input.contentId}`,
    );

    return { count: result.count };
  }

  // ──────────────────────────── Dispatch helpers ────────────────────────────

  private async dispatchBoth(input: BothDispatchInput) {
    await this.dispatchEmail(input);
    await this.dispatchWhatsapp(input);
  }

  private async dispatchEmail(input: EmailDispatchInput) {
    const subject =
      input.subject ??
      this.templateService.getEmailSubject(input.template, input.variables);

    const notificationId = await this.createDispatchRecord({
      customerId: input.customerId,
      type: input.type,
      channel: NotificationChannel.EMAIL,
      title: input.title,
      message: input.message,
      metadata: {
        ...(input.metadata ? { ...(input.metadata as object) } : {}),
        template: input.template,
        variables: input.variables,
        subject,
      },
    });

    await this.queueService.enqueueEmail({
      notificationId,
      to: input.email,
      subject,
      template: input.template,
      variables: input.variables,
      attachments: input.attachments,
    });
  }

  private async dispatchWhatsapp(input: WhatsappDispatchInput) {
    if (!input.mobile) {
      return;
    }

    const notificationId = await this.createDispatchRecord({
      customerId: input.customerId,
      type: input.type,
      channel: NotificationChannel.WHATSAPP,
      title: input.title,
      message: input.message,
      metadata: {
        ...(input.metadata ? { ...(input.metadata as object) } : {}),
        template: input.template,
        variables: input.variables,
      },
    });

    await this.queueService.enqueueWhatsapp({
      notificationId,
      to: input.mobile,
      template: input.template,
      variables: input.variables,
      message: input.rawMessage,
    });
  }

  private async createInApp(input: DispatchChannelInput & { idempotencyKey?: string }) {
    await this.createDispatchRecord({
      ...input,
      channel: NotificationChannel.IN_APP,
      status: NotificationStatus.SENT,
      sentAt: new Date(),
    });
  }

  private async createDispatchRecord(input: {
    customerId: string;
    type: NotificationType;
    channel: NotificationChannel;
    title: string;
    message?: string;
    metadata?: Record<string, unknown>;
    status?: NotificationStatus;
    sentAt?: Date;
    idempotencyKey?: string;
  }) {
    const record = await this.prismaService.notification.create({
      data: {
        customerId: input.customerId,
        type: input.type,
        channel: input.channel,
        title: input.title,
        message: input.message ?? null,
        status: input.status ?? NotificationStatus.PENDING,
        sentAt: input.sentAt,
        idempotencyKey: input.idempotencyKey ?? null,
        metadata: input.metadata as Prisma.InputJsonValue,
      },
    });

    return record.id;
  }

  private formatDate(value: Date | string): string {
    const date = typeof value === 'string' ? new Date(value) : value;
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  private formatTime(value: Date | string): string {
    const date = typeof value === 'string' ? new Date(value) : value;
    return new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  }
}
