import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';
import {
  EMAIL_TEMPLATE_FILE,
  NotificationTemplate,
  WhatsappTemplateName,
  WHATSAPP_TEMPLATES,
} from './notification-templates';

export const EMAIL_SUBJECTS: Record<NotificationTemplate, string> = {
  generic: '{{subject}}',
  otp: 'Your Antony Courses OTP',
  'payment-success': 'Payment successful for {{courseTitle}}',
  enrollment: 'Welcome to {{courseTitle}}!',
  'trainer-assigned': 'Your trainer has been assigned',
  'slot-assigned': 'Your batch has been assigned',
  'session-reminder': 'Reminder: {{sessionTitle}}',
  'course-completed': 'Congratulations on completing {{courseTitle}}!',
  certificate: 'Your certificate for {{courseTitle}} is ready',
  'new-course': 'New course: {{courseTitle}}',
  invitation: "You're invited to join {{courseTitle}} on Tech Tycoon Academy!",
};

@Injectable()
export class NotificationTemplateService {
  private readonly templateDir: string;
  private readonly layout: Handlebars.TemplateDelegate;
  private readonly emailCache = new Map<
    NotificationTemplate,
    Handlebars.TemplateDelegate
  >();

  constructor() {
    this.templateDir = this.resolveTemplateDir();
    const layoutSource = fs.readFileSync(
      path.join(this.templateDir, 'layout.html'),
      'utf8',
    );
    this.layout = Handlebars.compile(layoutSource);
  }

  renderEmail(
    template: NotificationTemplate,
    variables: Record<string, string>,
  ): string {
    const body = this.getEmailTemplate(template)(variables);
    return this.layout({ body });
  }

  renderWhatsapp(
    template: WhatsappTemplateName,
    variables: Record<string, string>,
  ): string {
    let message = WHATSAPP_TEMPLATES[template];
    for (const [key, value] of Object.entries(variables)) {
      message = message.split(`{${key}}`).join(value ?? '');
    }
    return message;
  }

  getEmailSubject(
    template: NotificationTemplate,
    variables: Record<string, string>,
  ): string {
    return Handlebars.compile(EMAIL_SUBJECTS[template])(variables);
  }

  private getEmailTemplate(
    template: NotificationTemplate,
  ): Handlebars.TemplateDelegate {
    const cached = this.emailCache.get(template);
    if (cached) {
      return cached;
    }

    const fileName = EMAIL_TEMPLATE_FILE[template];
    const source = fs.readFileSync(
      path.join(this.templateDir, fileName),
      'utf8',
    );
    const compiled = Handlebars.compile(source);
    this.emailCache.set(template, compiled);
    return compiled;
  }

  private resolveTemplateDir(): string {
    const candidates = [
      path.resolve(process.cwd(), 'templates', 'email'),
      path.resolve(process.cwd(), 'apps', 'api', 'templates', 'email'),
      path.resolve(__dirname, '..', '..', '..', '..', 'templates', 'email'),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(path.join(candidate, 'layout.html'))) {
        return candidate;
      }
    }

    throw new Error(
      `Email template directory not found. Looked in: ${candidates.join(', ')}`,
    );
  }
}
