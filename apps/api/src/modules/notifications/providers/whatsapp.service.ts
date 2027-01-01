import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const TWILIO_MESSAGES_URL = (accountSid: string) =>
  `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);

  constructor(private configService: ConfigService) {}

  async send(to: string, message: string) {
    const accountSid = this.configService.get<string>('TWILIO_ACCOUNT_SID');
    const authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
    const from = this.configService.get<string>('TWILIO_WHATSAPP_FROM');

    if (!accountSid || !authToken || !from) {
      this.logger.log('[DEV] WhatsApp delivery skipped because provider credentials are not configured');
      return { dev: true, to, message };
    }

    const body = new URLSearchParams({
      From: from.startsWith('whatsapp:') ? from : `whatsapp:${from}`,
      To: to.startsWith('whatsapp:') ? to : `whatsapp:${to}`,
      Body: message,
    });

    const response = await fetch(TWILIO_MESSAGES_URL(accountSid), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      },
      body,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Twilio API error ${response.status}: ${errorBody}`);
    }

    this.logger.log(`WhatsApp message sent to ${to}`);
    return response.json();
  }
}
