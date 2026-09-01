import { NotificationTemplate } from '../templates/notification-templates';

export type NotificationAttachment = {
  filename: string;
  /** Base64-encoded content — Bull serializes job data to JSON, which would strip a Buffer's type. */
  content: string;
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
