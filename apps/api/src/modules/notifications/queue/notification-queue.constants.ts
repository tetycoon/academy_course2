export const NOTIFICATION_QUEUE = 'notifications';

export const EMAIL_JOB = 'send-email';
export const WHATSAPP_JOB = 'send-whatsapp';
export const SESSION_REMINDER_CRON_JOB = 'session-reminder-cron';
export const SESSION_REMINDER_CRON_PATTERN = '*/15 * * * *';

export const MAX_JOB_ATTEMPTS = 3;
export const BACKOFF_DELAY_MS = 5000;

export const SESSION_REMINDER_WINDOW_MS = 60 * 60 * 1000;
export const SESSION_REMINDER_COOLDOWN_MS = 60 * 60 * 1000;
