import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import {
  BACKOFF_DELAY_MS,
  EMAIL_JOB,
  MAX_JOB_ATTEMPTS,
  NOTIFICATION_QUEUE,
  SESSION_REMINDER_CRON_JOB,
  SESSION_REMINDER_CRON_PATTERN,
  WHATSAPP_JOB,
} from './notification-queue.constants';
import { EmailJobData, WhatsappJobData } from './notification-job.types';

const DEFAULT_JOB_OPTIONS = {
  attempts: MAX_JOB_ATTEMPTS,
  backoff: { type: 'exponential' as const, delay: BACKOFF_DELAY_MS },
  removeOnComplete: 500,
  removeOnFail: 1000,
};

@Injectable()
export class NotificationQueueService {
  private readonly logger = new Logger(NotificationQueueService.name);

  constructor(@InjectQueue(NOTIFICATION_QUEUE) private queue: Queue) {}

  async onApplicationBootstrap() {
    await this.registerSessionReminderCron();
  }

  async enqueueEmail(data: EmailJobData) {
    try {
      await this.queue.add(EMAIL_JOB, data, DEFAULT_JOB_OPTIONS);
    } catch (error) {
      this.logger.warn(
        `Failed to enqueue email job for ${data.to}: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async enqueueWhatsapp(data: WhatsappJobData) {
    try {
      await this.queue.add(WHATSAPP_JOB, data, DEFAULT_JOB_OPTIONS);
    } catch (error) {
      this.logger.warn(
        `Failed to enqueue whatsapp job for ${data.to}: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async enqueueBulkEmail(dataList: EmailJobData[]) {
    if (dataList.length === 0) {
      return 0;
    }

    const jobs = dataList.map((data) => ({
      name: EMAIL_JOB,
      data,
      opts: DEFAULT_JOB_OPTIONS,
    }));

    try {
      await this.queue.addBulk(jobs);
      return dataList.length;
    } catch (error) {
      this.logger.warn(
        `Failed to enqueue ${dataList.length} email jobs: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async enqueueBulkWhatsapp(dataList: WhatsappJobData[]) {
    if (dataList.length === 0) {
      return 0;
    }

    const jobs = dataList.map((data) => ({
      name: WHATSAPP_JOB,
      data,
      opts: DEFAULT_JOB_OPTIONS,
    }));

    try {
      await this.queue.addBulk(jobs);
      return dataList.length;
    } catch (error) {
      this.logger.warn(
        `Failed to enqueue ${dataList.length} whatsapp jobs: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  private async registerSessionReminderCron() {
    const repeatable = await this.queue.getRepeatableJobs();
    const alreadyRegistered = repeatable.some(
      (job) =>
        job.name === SESSION_REMINDER_CRON_JOB &&
        job.cron === SESSION_REMINDER_CRON_PATTERN,
    );

    if (alreadyRegistered) {
      return;
    }

    await this.queue.add(
      SESSION_REMINDER_CRON_JOB,
      {},
      {
        repeat: { cron: SESSION_REMINDER_CRON_PATTERN },
        removeOnComplete: true,
        removeOnFail: true,
      },
    );

    this.logger.log(
      `Session reminder cron registered: ${SESSION_REMINDER_CRON_PATTERN}`,
    );
  }
}
