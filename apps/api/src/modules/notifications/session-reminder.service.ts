import { Injectable, Logger } from '@nestjs/common';
import {
  EnrollmentStatus,
  NotificationType,
  SessionStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from './notifications.service';
import {
  SESSION_REMINDER_COOLDOWN_MS,
  SESSION_REMINDER_WINDOW_MS,
} from './queue/notification-queue.constants';

@Injectable()
export class SessionReminderService {
  private readonly logger = new Logger(SessionReminderService.name);

  constructor(
    private prismaService: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async run() {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + SESSION_REMINDER_WINDOW_MS);

    const sessions = await this.prismaService.session.findMany({
      where: {
        status: SessionStatus.SCHEDULED,
        scheduledAt: { gte: now, lte: windowEnd },
      },
      include: {
        course: { select: { id: true, title: true } },
        trainer: { select: { id: true, name: true } },
      },
    });

    let dispatched = 0;

    for (const session of sessions) {
      const enrollments = await this.prismaService.enrollment.findMany({
        where: {
          courseId: session.courseId,
          status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
        },
        include: {
          customer: { select: { id: true, name: true, email: true, mobile: true } },
        },
      });

      for (const enrollment of enrollments) {
        const customer = enrollment.customer;

        if (
          await this.isDuplicateReminder(session.id, customer.id)
        ) {
          continue;
        }

        try {
          await this.notificationsService.sendSessionReminder({
            customerId: customer.id,
            email: customer.email,
            mobile: customer.mobile,
            customerName: customer.name,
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
            `Failed to queue reminder for session ${session.id} / customer ${customer.id}: ${(error as Error).message}`,
          );
        }
      }
    }

    this.logger.log(
      `Session reminder scan complete: ${sessions.length} session(s), ${dispatched} reminder(s) queued`,
    );

    return { sessions: sessions.length, dispatched };
  }

  private async isDuplicateReminder(sessionId: string, customerId: string) {
    const cooldownFrom = new Date(Date.now() - SESSION_REMINDER_COOLDOWN_MS);

    const existing = await this.prismaService.notification.findFirst({
      where: {
        customerId,
        type: NotificationType.SESSION,
        createdAt: { gte: cooldownFrom },
        metadata: { path: ['sessionId'], equals: sessionId },
      },
    });

    return Boolean(existing);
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
}
