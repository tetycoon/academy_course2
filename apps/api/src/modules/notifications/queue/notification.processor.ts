import { Logger } from '@nestjs/common';
import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { NotificationStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { EmailService } from '../providers/email.service';
import { WhatsAppService } from '../providers/whatsapp.service';
import { NotificationTemplateService } from '../templates/notification-template.service';
import { WhatsappTemplateName } from '../templates/notification-templates';
import { SessionReminderService } from '../session-reminder.service';
import {
  EMAIL_JOB,
  NOTIFICATION_QUEUE,
  SESSION_REMINDER_CRON_JOB,
  WHATSAPP_JOB,
} from './notification-queue.constants';
import {
  EmailJobData,
  SessionReminderCronData,
  WhatsappJobData,
} from './notification-job.types';

@Processor(NOTIFICATION_QUEUE)
export class NotificationProcessor {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(
    private emailService: EmailService,
    private whatsappService: WhatsAppService,
    private templateService: NotificationTemplateService,
    private sessionReminderService: SessionReminderService,
    private prismaService: PrismaService,
  ) {}

  @Process(EMAIL_JOB)
  async sendEmail(job: Job<EmailJobData>) {
    const { notificationId, to, subject, template, variables, attachments } =
      job.data;

    const html = this.templateService.renderEmail(template, variables);

    try {
      await this.emailService.send({ to, subject, html, attachments });
      await this.markDelivered(notificationId);
      return { sent: true, to };
    } catch (error) {
      await this.markFailed(notificationId, error);
      throw error;
    }
  }

  @Process(WHATSAPP_JOB)
  async sendWhatsapp(job: Job<WhatsappJobData>) {
    const { notificationId, to, template, variables, message } = job.data;

    const body =
      message ??
      this.templateService.renderWhatsapp(template as WhatsappTemplateName, variables);
    try {
      await this.whatsappService.send(to, body);
      await this.markDelivered(notificationId);
      return { sent: true, to };
    } catch (error) {
      await this.markFailed(notificationId, error);
      throw error;
    }
  }

  @Process(SESSION_REMINDER_CRON_JOB)
  async runSessionReminderCron(_job: Job<SessionReminderCronData>) {
    return this.sessionReminderService.run();
  }

  private async markDelivered(notificationId?: string) {
    if (!notificationId) {
      return;
    }

    try {
      await this.prismaService.notification.updateMany({
        where: { id: notificationId },
        data: {
          status: NotificationStatus.SENT,
          sentAt: new Date(),
          error: null,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to mark notification ${notificationId} as sent: ${(error as Error).message}`,
      );
    }
  }

  private async markFailed(notificationId: string | undefined, error: unknown) {
    if (!notificationId) {
      return;
    }

    const message = (error as Error)?.message ?? 'Delivery failed';

    try {
      await this.prismaService.notification.updateMany({
        where: { id: notificationId },
        data: { status: NotificationStatus.FAILED, error: message },
      });
    } catch (updateError) {
      this.logger.warn(
        `Failed to mark notification ${notificationId} as failed: ${(updateError as Error).message}`,
      );
    }
  }
}
