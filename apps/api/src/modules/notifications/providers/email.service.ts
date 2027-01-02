import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { NotificationAttachment } from '../queue/notification-job.types';
import { GmailProvider } from './gmail.provider';

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: NotificationAttachment[];
};

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: nodemailer.Transporter | null;
  private readonly gmailProvider: GmailProvider | null;
  private readonly useGmail: boolean;
  private readonly useResend: boolean;

  constructor(private configService: ConfigService) {
    const emailProvider = this.configService.get<string>('EMAIL_PROVIDER')?.toLowerCase();
    this.useResend = emailProvider !== 'smtp' && Boolean(this.configService.get<string>('RESEND_API_KEY'));
    this.useGmail = !this.useResend && Boolean(this.configService.get<string>('GMAIL_CLIENT_ID'));

    if (this.useResend) {
      this.gmailProvider = null;
      this.transporter = null;
      this.logger.log('Email provider: Resend API');
    } else if (this.useGmail) {
      try {
        this.gmailProvider = new GmailProvider(configService);
        this.transporter = null;
        this.logger.log('Email provider: Gmail API (OAuth2)');
      } catch (err) {
        this.logger.error('Failed to initialize Gmail provider, falling back to SMTP', err);
        this.gmailProvider = null;
        this.transporter = this.createTransporter();
      }
    } else {
      this.gmailProvider = null;
      this.transporter = this.createTransporter();
      this.logger.log('Email provider: SMTP');
    }
  }

  private createTransporter(): nodemailer.Transporter {
    // The mailhog default is the local dev catcher. In production it would
    // swallow every OTP and notification without an error, so fail at startup.
    if (
      this.configService.get<string>('NODE_ENV') === 'production' &&
      !this.configService.get<string>('SMTP_HOST')
    ) {
      throw new Error(
        'No email provider configured for production: set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY',
      );
    }
    return nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'mailhog'),
      port: parseInt(this.configService.get<string>('SMTP_PORT', '1025'), 10),
      secure: this.configService.get<string>('SMTP_SECURE', 'false') === 'true',
      auth: this.configService.get<string>('SMTP_USER')
        ? {
            user: this.configService.get<string>('SMTP_USER'),
            pass: this.configService.get<string>('SMTP_PASS'),
          }
        : undefined,
    });
  }

  async send(input: SendEmailInput) {
    if (this.useResend) return this.sendWithResend(input);
    if (this.useGmail && this.gmailProvider) {
      return this.gmailProvider.send(input);
    }

    const from = this.configService.get<string>(
      'SMTP_FROM',
      'noreply@antonycourses.com',
    );

    const info = await this.transporter!.sendMail({
      from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      attachments: input.attachments?.map((attachment) => ({
        filename: attachment.filename,
        content: attachment.content,
        encoding: 'base64' as const,
        contentType: attachment.contentType,
      })),
    });

    this.logger.log(`Email sent to ${input.to}: ${info.messageId}`);
    return info;
  }

  private async sendWithResend(input: SendEmailInput) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.configService.getOrThrow<string>('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: this.configService.get<string>('RESEND_FROM', 'onboarding@resend.dev'), to: [input.to], subject: input.subject, html: input.html, text: input.text, attachments: input.attachments?.map((attachment) => ({ filename: attachment.filename, content: attachment.content, content_type: attachment.contentType })) }),
    });
    if (!response.ok) throw new Error(`Resend API error ${response.status}: ${await response.text()}`);
    const result = await response.json();
    this.logger.log(`Email sent to ${input.to} through Resend`);
    return result;
  }
}
