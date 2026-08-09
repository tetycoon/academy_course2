import { NotificationTemplate } from '../templates/notification-templates';

export type NotificationAttachment = {
  filename: string;
  content: string | Buffer;
  contentType?: string;
};

export type EmailJobData = {
  notificationId?: string;
  to: string;
  subject: string;
  template: NotificationTemplate;
  variables: Record<string, string>;
  attachments?: NotificationAttachment[];
};

export type WhatsappJobData = {
  notificationId?: string;
  to: string;
  template: NotificationTemplate;
  variables: Record<string, string>;
  message?: string;
};

export type SessionReminderCronData = Record<string, never>;
