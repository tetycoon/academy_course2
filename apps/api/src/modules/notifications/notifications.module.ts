import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NotificationQueueService } from './queue/notification-queue.service';
import { NotificationProcessor } from './queue/notification.processor';
import { NotificationTemplateService } from './templates/notification-template.service';
import { EmailService } from './providers/email.service';
import { WhatsAppService } from './providers/whatsapp.service';
import { SessionReminderService } from './session-reminder.service';
import { NOTIFICATION_QUEUE } from './queue/notification-queue.constants';

@Module({
  imports: [BullModule.registerQueue({ name: NOTIFICATION_QUEUE })],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationQueueService,
    NotificationProcessor,
    NotificationTemplateService,
    EmailService,
    WhatsAppService,
    SessionReminderService,
  ],
  exports: [NotificationsService, SessionReminderService],
})
export class NotificationsModule {}
