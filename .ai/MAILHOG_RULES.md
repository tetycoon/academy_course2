# MailHog Rules

## Overview

MailHog is an email testing tool for **LOCAL DEVELOPMENT ONLY**. It captures all outgoing emails so developers can inspect them without sending real emails. MailHog MUST NEVER be used in production.

## Table of Contents

1. [Local Development Only](#1-local-development-only)
2. [SMTP Configuration](#2-smtp-configuration)
3. [Web UI on Port 8025](#3-web-ui-on-port-8025)
4. [How to Verify Emails in Development](#4-how-to-verify-emails-in-development)
5. [Production Email Configuration](#5-production-email-configuration)
6. [Integration with NestJS](#6-integration-with-nestjs)
7. [Data Persistence](#7-data-persistence)
8. [Troubleshooting](#8-troubleshooting)
9. [Checklist](#9-checklist)

---

## 1. Local Development Only

### Rule

MailHog MUST ONLY be used in local development environments. NEVER deploy MailHog to staging or production.

### Good Example

```yaml
# docker-compose.dev.yml
services:
  mailhog:
    image: mailhog/mailhog:latest
    container_name: antony-mailhog-dev
    restart: unless-stopped
    ports:
      - '1025:1025'   # SMTP
      - '8025:8025'   # HTTP Web UI
    networks:
      - antony-dev
```

### Bad Example

```yaml
# ❌ MailHog in production Compose
services:
  mailhog:
    image: mailhog/mailhog:latest
    # ❌ Never deploy MailHog to production
```

### Why Not Production?

- **No encryption** — MailHog does not support TLS/SSL
- **No authentication** — MailHog accepts all emails without credentials
- **No delivery** — MailHog captures but never delivers emails
- **No security** — Web UI is accessible without authentication
- **No reliability** — MailHog is a testing tool, not production-grade

---

## 2. SMTP Configuration

### Rule

Configure the application to use MailHog in development with `host=mailhog` and `port=1025`.

### Good Example

```env
# .env.dev
SMTP_HOST=mailhog
SMTP_PORT=1025
SMTP_USER=
SMTP_PASS=
SMTP_FROM=noreply@antonycourses.dev
```

```typescript
// NestJS MailService (development)
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    const isDev = this.configService.get('NODE_ENV') === 'development';

    if (isDev) {
      // MailHog configuration for development
      this.transporter = nodemailer.createTransport({
        host: 'mailhog',             // Docker service name
        port: 1025,                   // MailHog SMTP port
        ignoreTLS: true,              // No TLS in development
        secure: false,                // No SSL
      });
    } else {
      // Production mail provider
      this.transporter = nodemailer.createTransport({
        host: this.configService.get('SMTP_HOST'),
        port: this.configService.get('SMTP_PORT'),
        secure: true,
        auth: {
          user: this.configService.get('SMTP_USER'),
          pass: this.configService.get('SMTP_PASS'),
        },
      });
    }
  }

  async sendEmail(options: SendEmailOptions): Promise<void> {
    await this.transporter.sendMail({
      from: this.configService.get('SMTP_FROM'),
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
  }
}
```

### Bad Example

```typescript
// ❌ Hardcoded MailHog host in production code
const transporter = nodemailer.createTransport({
  host: 'mailhog',          // ❌ Won't work in production
  port: 1025,
  ignoreTLS: true,
});

// ❌ Using localhost instead of service name
const transporter = nodemailer.createTransport({
  host: 'localhost',        // ❌ Won't work from inside Docker containers
  port: 1025,
});
```

---

## 3. Web UI on Port 8025

### Rule

MailHog's web UI runs on port 8025. Access it at `http://localhost:8025` to view captured emails.

### Good Example

```yaml
services:
  mailhog:
    ports:
      - '8025:8025'  # Web UI
```

```bash
# Access MailHog Web UI
open http://localhost:8025
# Or:
start http://localhost:8025
```

### Web UI Features

- **View all captured emails** — see a list of all emails sent during development
- **View email content** — HTML and plain text rendering
- **View headers** — inspect SMTP headers (From, To, Subject, Date)
- **View source** — see the raw MIME source of the email
- **Search** — filter emails by To, From, or Subject
- **Delete** — clear individual emails or all emails
- **API** — REST API at `http://localhost:8025/api/v2/`

### Bad Example

```yaml
# ❌ Wrong port mapping
services:
  mailhog:
    ports:
      - '8026:8025'  # ❌ Maps to 8026 — confusing
      - '1025:1026'  # ❌ Wrong SMTP port mapping
```

---

## 4. How to Verify Emails in Development

### Rule

Always verify that emails are being sent correctly by checking MailHog's web UI.

### Step-by-Step Verification

```bash
# 1. Start development services
docker compose -f docker-compose.dev.yml up -d

# 2. Confirm MailHog is running
docker compose -f docker-compose.dev.yml ps mailhog
# Output: anthony-mailhog-dev   Up (healthy)

# 3. Trigger an email action in the app
#   - Register a new user
#   - Request password reset
#   - Send an invitation

# 4. Open MailHog Web UI
start http://localhost:8025

# 5. Verify the email appears in the inbox
# Check:
#   - From address
#   - To address
#   - Subject line
#   - HTML content renders correctly
#   - Links work (clickable in the UI)

# 6. (Optional) Check MailHog API
curl http://localhost:8025/api/v2/messages | jq
```

### What to Check in the UI

| Element | What to Verify |
|---------|---------------|
| From | Correct sender address |
| To | Correct recipient address |
| Subject | Correct subject line |
| HTML | Renders properly, responsive |
| Links | Correct URLs (not localhost when deployed) |
| Images | Load correctly (or alt text shown) |
| Headers | Reply-To, Message-ID, Date |
| Source | No encoding issues |

### Bad Example

```bash
# ❌ Not checking — assuming emails work
# ❌ Checking production email service during development
```

---

## 5. Production Email Configuration

### Rule

Production MUST use a real email service provider (SendGrid, Mailgun, or SES). The application MUST detect the environment and use the correct configuration.

### Good Example

```typescript
// services/mail/mail-config.service.ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface MailProviderConfig {
  host: string;
  port: number;
  secure: boolean;
  auth?: {
    user: string;
    pass: string;
  };
}

@Injectable()
export class MailConfigService {
  constructor(private readonly configService: ConfigService) {}

  getConfig(): MailProviderConfig {
    const isDev = this.configService.get('NODE_ENV') === 'development';

    if (isDev) {
      return {
        host: 'mailhog',
        port: 1025,
        secure: false,
      };
    }

    // Production — SendGrid
    return {
      host: 'smtp.sendgrid.net',
      port: 587,
      secure: false,
      auth: {
        user: 'apikey', // SendGrid requires 'apikey' as username
        pass: this.configService.getOrThrow('SENDGRID_API_KEY'),
      },
    };

    // Alternative — Mailgun
    // return {
    //   host: 'smtp.mailgun.org',
    //   port: 587,
    //   secure: false,
    //   auth: {
    //     user: this.configService.getOrThrow('MAILGUN_USER'),
    //     pass: this.configService.getOrThrow('MAILGUN_PASS'),
    //   },
    // };

    // Alternative — Amazon SES
    // return {
    //   host: `email.${this.configService.getOrThrow('AWS_REGION')}.amazonaws.com`,
    //   port: 587,
    //   secure: false,
    //   auth: {
    //     user: this.configService.getOrThrow('AWS_ACCESS_KEY_ID'),
    //     pass: this.configService.getOrThrow('AWS_SECRET_ACCESS_KEY'),
    //   },
    // };
  }

  getFromAddress(): string {
    return this.configService.getOrThrow('SMTP_FROM');
  }
}
```

```env
# .env.production — NEVER commit this file
SENDGRID_API_KEY=SG.xxxxx
SMTP_FROM=noreply@antonycourses.com
SMTP_FROM_NAME=Antony Courses
```

### Bad Example

```typescript
// ❌ Same config for all environments
const transporter = nodemailer.createTransport({
  host: 'smtp.sendgrid.net',
  port: 587,
  auth: {
    user: 'apikey',
    pass: 'SG.xxxxx', // ❌ Hardcoded API key
  },
});

// ❌ MailHog in production
const transporter = nodemailer.createTransport({
  host: 'mailhog', // ❌ Would fail
  port: 1025,
});
```

### Production Providers Comparison

| Provider | SMTP Host | Port | Pros | Cons |
|----------|-----------|------|------|------|
| SendGrid | `smtp.sendgrid.net` | 587/465 | 100 emails/day free, good deliverability | API key management |
| Mailgun | `smtp.mailgun.org` | 587/465 | 5000 emails/month free, good API | US-only free tier |
| Amazon SES | `email.{region}.amazonaws.com` | 587/465 | Cheap at scale, integrated with AWS | Requires domain verification |

---

## 6. Integration with NestJS

### Rule

Use a MailService that abstracts the email provider. The service should work transparently with MailHog in development and with the production provider in production.

### Good Example

```typescript
// services/mail/mail.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { MailConfigService } from './mail-config.service';

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter;

  constructor(
    private readonly mailConfigService: MailConfigService,
    private readonly configService: ConfigService,
  ) {
    const config = this.mailConfigService.getConfig();
    this.transporter = nodemailer.createTransport(config);
  }

  async sendEmail(options: SendEmailOptions): Promise<void> {
    const isDev = this.configService.get('NODE_ENV') === 'development';

    try {
      const info = await this.transporter.sendMail({
        from: this.mailConfigService.getFromAddress(),
        to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        attachments: options.attachments,
      });

      if (isDev) {
        // In development, log the MailHog Web UI URL
        this.logger.log(`Email sent. View at: http://localhost:8025`);
        this.logger.log(`Message ID: ${info.messageId}`);
      } else {
        this.logger.log(`Email sent to ${options.to}: ${info.messageId}`);
      }
    } catch (error) {
      this.logger.error(`Failed to send email to ${options.to}`, error);
      throw new Error(`Email delivery failed: ${error.message}`);
    }
  }

  // Template-based emails
  async sendWelcomeEmail(email: string, name: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Welcome to Antony Courses!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1>Welcome, ${name}!</h1>
          <p>Thank you for joining Antony Courses.</p>
          <p>Get started by exploring our <a href="${this.configService.get('APP_URL')}/courses">course catalog</a>.</p>
        </div>
      `,
    });
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const resetUrl = `${this.configService.get('APP_URL')}/auth/reset-password?token=${token}`;
    await this.sendEmail({
      to: email,
      subject: 'Reset Your Password',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1>Reset Your Password</h1>
          <p>Click the link below to reset your password. This link expires in 1 hour.</p>
          <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background: #4F46E5; color: white; text-decoration: none; border-radius: 6px;">
            Reset Password
          </a>
        </div>
      `,
    });
  }
}

// services/mail/mail.module.ts
@Module({
  providers: [MailService, MailConfigService],
  exports: [MailService],
})
export class MailModule {}
```

### Bad Example

```typescript
// ❌ No abstraction — direct nodemailer usage everywhere
@Injectable()
export class AuthService {
  async register(dto: RegisterDto) {
    const user = await this.prisma.user.create({ data: dto });

    // ❌ Direct email sending
    const transporter = nodemailer.createTransport({
      host: 'mailhog',
      port: 1025,
      ignoreTLS: true,
    });
    await transporter.sendMail({
      from: 'noreply@example.com',
      to: user.email,
      subject: 'Welcome',
      html: '<h1>Welcome</h1>',
    });
  }
}
```

---

## 7. Data Persistence

### Rule

MailHog stores emails in memory by default. In development, this is acceptable; emails are ephemeral and don't need persistence.

### Good Example

```yaml
services:
  mailhog:
    # No volume — emails are ephemeral
    # MailHog data is lost on container restart
    # This is intentional for development
```

### Bad Example

```yaml
services:
  mailhog:
    volumes:
      - mailhog_data:/data  # ❌ Unnecessary — development emails don't need persistence
```

### If You Need Persistence (Rare)

```yaml
# Only if you need to keep emails across restarts for debugging
services:
  mailhog:
    volumes:
      - mailhog_data:/mailhog-data  # MailHog's storage directory

volumes:
  mailhog_data:
    driver: local
```

---

## 8. Troubleshooting

### Common Issues and Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| Cannot connect to MailHog SMTP | Service not running | `docker compose -f docker-compose.dev.yml up -d` |
| Connection refused on port 1025 | Wrong host/port | Check `.env.dev`: SMTP_HOST=mailhog, SMTP_PORT=1025 |
| Web UI not loading on port 8025 | Port mapping issue | Check `docker compose ps mailhog` shows both ports |
| Emails not appearing in MailHog | App using wrong config | Check `NODE_ENV=development` is set |
| Email sent but MailHog empty | Host set to localhost | Must use Docker service name `mailhog` |
| MailHog container keeps restarting | Port conflict | Check port 1025/8025 not in use: `netstat -ano | findstr :1025` |
| Cannot access Web UI from browser | Firewall | Check Windows firewall allows port 8025 |

### Debugging Commands

```bash
# Check MailHog logs
docker compose -f docker-compose.dev.yml logs mailhog

# Check if MailHog is accepting SMTP connections
telnet localhost 1025
# Expected: 220 mailhog.example ESMTP MailHog

# Test sending an email via MailHog
docker compose -f docker-compose.dev.yml exec mailhog \
  sh -c 'echo -e "EHLO test\nMAIL FROM:<test@test.com>\nRCPT TO:<user@test.com>\nDATA\nSubject: Test\n\nTest email\n.\nQUIT" | nc localhost 1025'

# Check MailHog API directly
curl http://localhost:8025/api/v2/messages | jq '.items | length'
# Returns count of messages

# Clear all messages
curl -X DELETE http://localhost:8025/api/v1/messages

# Restart MailHog
docker compose -f docker-compose.dev.yml restart mailhog
```

### Bad Example

```bash
# ❌ Checking production email service during development
# ❌ Not checking MailHog logs when emails aren't appearing
```

---

## 9. Checklist

Before submitting email-related code for review, ensure:

- [ ] MailHog is ONLY used in development Compose file
- [ ] MailHog is NOT present in production Compose file
- [ ] SMTP host configured as `mailhog` (service name) in development
- [ ] SMTP port configured as `1025` in development
- [ ] `ignoreTLS: true` or `secure: false` set for development
- [ ] MailService abstracts provider selection (MailHog in dev, SendGrid/etc. in prod)
- [ ] Production provider API keys in `.env.production` (not in code)
- [ ] No hardcoded email credentials in source code
- [ ] Web UI accessible at `http://localhost:8025` in development
- [ ] Email templates use `APP_URL` from config (not hardcoded URLs)
- [ ] Password reset links use absolute URLs with token
- [ ] Emails are properly logged in development with MailHog URL
- [ ] Production email provider configured correctly (SendGrid/Mailgun/SES)
- [ ] Email sending errors are caught and logged (not silent failures)
- [ ] `docker compose ps mailhog` confirms both ports are mapped
- [ ] No `console.log` in email code — use `Logger`
- [ ] Email templates are responsive and render correctly in MailHog
- [ ] Attachments are handled correctly (size limits, supported formats)
- [ ] Email queue (Bull) is used for async email sending in production
- [ ] `APP_URL` or base URL is configured correctly for email links
