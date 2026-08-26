import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google, gmail_v1 } from 'googleapis';
import { NotificationAttachment } from '../queue/notification-job.types';

export type SendGmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: NotificationAttachment[];
};

/**
 * Gmail API email provider using OAuth2 refresh token.
 *
 * Unlike SMTP, this uses the Gmail REST API directly — no app password needed.
 * The refresh token is exchanged for a short-lived access token automatically.
 *
 * IMPORTANT: The refresh token expires after ~7 days if the app is in "Testing"
 * mode in Google Cloud Console. To make it last longer, publish the app and
 * complete the verification process (or use a Google Workspace account).
 */
@Injectable()
export class GmailProvider {
  private readonly logger = new Logger(GmailProvider.name);
  private readonly gmail: gmail_v1.Gmail;
  private readonly sender: string;

  constructor(private configService: ConfigService) {
    const clientId = this.configService.get<string>('GMAIL_CLIENT_ID');
    const clientSecret = this.configService.get<string>('GMAIL_CLIENT_SECRET');
    const refreshToken = this.configService.get<string>('GMAIL_REFRESH_TOKEN');
    this.sender = this.configService.get<string>('GMAIL_SENDER', '');

    if (!clientId || !clientSecret || !refreshToken || !this.sender) {
      throw new Error(
        'Gmail OAuth2 credentials are missing. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, and GMAIL_SENDER in your .env file.',
      );
    }

    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    this.gmail = google.gmail({ version: 'v1', auth: oauth2Client });
    this.logger.log(`Gmail API provider initialized for ${this.sender}`);
  }

  async send(input: SendGmailInput) {
    const message = this.buildMimeMessage(input);
    const encodedMessage = Buffer.from(message)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const result = await this.gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw: encodedMessage },
    });

    this.logger.log(
      `Gmail sent to ${input.to}: messageId=${result.data.id}`,
    );
    return result.data;
  }

  private buildMimeMessage(input: SendGmailInput): string {
    const boundary = `boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const from = this.sender;
    const lines: string[] = [];

    lines.push(`From: ${from}`);
    lines.push(`To: ${input.to}`);
    lines.push(`Subject: ${input.subject}`);
    lines.push('MIME-Version: 1.0');

    if (input.attachments?.length) {
      lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
      lines.push('');
      lines.push(`--${boundary}`);
      lines.push('Content-Type: text/html; charset=UTF-8');
      lines.push('Content-Transfer-Encoding: 7bit');
      lines.push('');
      lines.push(input.html);

      for (const attachment of input.attachments) {
        const contentBase64 = attachment.content.toString('base64');
        lines.push('');
        lines.push(`--${boundary}`);
        lines.push(
          `Content-Type: ${attachment.contentType ?? 'application/octet-stream'}; name="${attachment.filename}"`,
        );
        lines.push('Content-Transfer-Encoding: base64');
        lines.push(
          `Content-Disposition: attachment; filename="${attachment.filename}"`,
        );
        lines.push('');
        lines.push(contentBase64);
      }

      lines.push('');
      lines.push(`--${boundary}--`);
    } else {
      lines.push('Content-Type: text/html; charset=UTF-8');
      lines.push('Content-Transfer-Encoding: 7bit');
      lines.push('');
      lines.push(input.html);
    }

    return lines.join('\r\n');
  }
}
