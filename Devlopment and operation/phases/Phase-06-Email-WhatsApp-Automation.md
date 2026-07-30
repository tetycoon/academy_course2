# Phase 6 — Email & WhatsApp Automation

## Goal
Implement comprehensive notification system covering all trigger events. Email and WhatsApp messages are sent automatically for OTP, payment confirmation, enrollment, trainer assignment, slot assignment, session reminders, course completion, certificate delivery, and new course launches.

## Modules Involved

| Module | File | Usage in This Phase |
|--------|------|---------------------|
| Notifications | `13-Notifications-Module.md` | Core — queue, templates, delivery, history |
| Auth | `01-Auth-Module.md` | OTP email trigger |
| Payments | `06-Payments-Module.md` | Payment success email + WhatsApp trigger |
| Enrollments | `05-Enrollments-Module.md` | Enrollment confirmation, trainer assignment, slot assignment, completion triggers |
| Sessions | `09-Sessions-Module.md` | Session reminder trigger (cron job) |
| Certificates | `12-Certificates-Module.md` | Certificate delivery trigger |
| Courses | `03-Courses-Module.md` | New course launch trigger (bulk) |

## Detailed Development Tasks

### 6.1 Notification Queue Infrastructure

#### 6.1.1 Redis Queue Setup

| Task | Details |
|------|---------|
| Install Bull/BullMQ | `pnpm add @nestjs/bull bull --filter @antony/api` |
| Configure Redis connection | Reuse existing Redis instance |
| Create NotificationQueue | Bull queue with processors for email and WhatsApp |
| Define job types | `send-email`, `send-whatsapp` |
| Add retry logic | 3 retries with exponential backoff for failed deliveries |

```typescript
// Queue configuration
const notificationQueue = new Queue('notifications', {
  redis: { host: process.env.REDIS_HOST, port: 6379 },
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 1000,
    removeOnFail: 100
  }
});
```

#### 6.1.2 Email Worker

| Task | Details |
|------|---------|
| Create EmailWorker | Bull worker processing `send-email` jobs |
| Choose email provider | SendGrid for production, MailHog for development |
| Configure transporter | SMTP transport with provider credentials |
| HTML template rendering | Use handlebars or EJS for dynamic templates |
| Attachment support | PDF certificate attachments |
| Retry on failure | Log failure, update status in Notification table |

```typescript
// Email worker processor
@Processor('notifications')
export class EmailWorker {
  @Process('send-email')
  async sendEmail(job: Job<EmailJobData>) {
    try {
      await this.emailService.send({
        to: job.data.to,
        subject: job.data.subject,
        html: this.renderTemplate(job.data.template, job.data.variables),
        attachments: job.data.attachments
      });

      await this.notificationService.updateStatus(job.data.notificationId, 'sent');
    } catch (error) {
      await this.notificationService.updateStatus(job.data.notificationId, 'failed');
      throw error; // Bull retries
    }
  }
}
```

#### 6.1.3 WhatsApp Worker

| Task | Details |
|------|---------|
| Create WhatsAppWorker | Bull worker processing `send-whatsapp` jobs |
| Choose provider | Twilio WhatsApp API or WhatsApp Business API |
| Configure client | API credentials in environment |
| Template management | Pre-approved WhatsApp message templates |
| Media support | Certificate image/PDF as media attachment |
| Fallback on failure | Log failure, update status in Notification table |

### 6.2 Email Templates

#### 6.2.1 Template Engine

| Task | Details |
|------|---------|
| Choose template engine | Handlebars (HTML) |
| Create template directory | `apps/api/templates/email/` |
| Create base layout | Header with logo, footer with contact, unsubscribe link |
| Add CSS inlining | Inline styles for email client compatibility |

#### 6.2.2 Template Creation

| Template | File | Variables | Trigger |
|----------|------|-----------|---------|
| OTP Email | `otp.html` | `{ otp, expiresIn }` | Auth sendOtp |
| Payment Success | `payment-success.html` | `{ customerName, courseName, amount, paymentId, date }` | Payment verify |
| Enrollment Confirmation | `enrollment.html` | `{ customerName, courseName, planName, date }` | Enrollment create |
| Trainer Assigned | `trainer-assigned.html` | `{ customerName, courseName, trainerName, qualification }` | Enrollment.assignTrainer |
| Slot Assigned | `slot-assigned.html` | `{ customerName, courseName, batchName, slotTime, meetingLink }` | Enrollment.assignBatch |
| Session Reminder | `session-reminder.html` | `{ customerName, sessionTitle, date, time, meetingLink, trainerName }` | Cron (1h before) |
| Course Complete | `course-completed.html` | `{ customerName, courseName, completionDate }` | Enrollment.markComplete |
| Certificate Ready | `certificate.html` | `{ customerName, courseName, certificateId, downloadLink }` | Certificate generate |
| New Course Launch | `new-course.html` | `{ customerName, courseName, description, courseLink }` | Course publish |

#### 6.2.3 WhatApp Template Messages

| Template | Message | Variables | Trigger |
|----------|---------|-----------|---------|
| Payment Success | `Thank you for your payment of ₹{amount} for {course}. Your enrollment is confirmed!` | amount, course | Payment verify |
| Enrollment | `You are now enrolled in {course} ({plan}). Happy learning!` | course, plan | Enrollment create |
| Trainer Assigned | `Your trainer {name} has been assigned for {course}.` | name, course | Trainer assign |
| Slot Assigned | `Your slot: {slotTime} ({batchName}). Join link: {link}` | slotTime, batchName, link | Batch assign |
| Session Reminder | `Reminder: "{title}" live session starts in 1 hour. Join: {link}` | title, link | Cron |
| Course Complete | `Congratulations! You've completed {course}. Your certificate is on the way.` | course | Mark complete |
| Certificate Ready | `Your certificate for {course} is ready! Download: {link}` | course, link | Certificate gen |
| New Course | `New course alert: {title} — {description}. Enroll now: {link}` | title, description, link | Course publish |

### 6.3 Notification Trigger Integration

#### 6.3.1 Auth Module Integration

| Hook | Task | Details |
|------|------|---------|
| `sendOtp` success | Queue OTP email | Call `notificationsService.sendOtp(email, otp)` → Bull job → EmailWorker |

#### 6.3.2 Payments Module Integration

| Hook | Task | Details |
|------|------|---------|
| `verifyPayment` success | Queue payment + enrollment notifications | Call both `sendPaymentConfirmation` and `sendEnrollmentConfirmation` |
| Refund processed | Queue refund notification | Call `sendRefundConfirmation` |

#### 6.3.3 Enrollments Module Integration

| Hook | Task | Details |
|------|------|---------|
| `assignTrainer` | Queue trainer assigned notification | Call `sendTrainerAssigned(customerId, trainer, enrollment)` |
| `assignBatch` | Queue slot assigned notification | Call `sendSlotAssigned(customerId, batch, enrollment)` |
| `markComplete` | Queue course completion notification | Call `sendCourseCompleted(customerId, enrollment)` |

#### 6.3.4 Sessions Module Integration

| Hook | Task | Details |
|------|------|---------|
| Cron job (every 15 min) | Queue session reminders | Find sessions starting within 1 hour → queue for all enrolled customers |

#### 6.3.5 Certificates Module Integration

| Hook | Task | Details |
|------|------|---------|
| `generate` success | Queue certificate notification | Call `sendCertificate(customerId, certificate)` with PDF attachment |

#### 6.3.6 Courses Module Integration

| Hook | Task | Details |
|------|------|---------|
| `togglePublish` → published | Queue new course launch to all customers | Call `sendNewCourseLaunch(course)` → queue email + WhatsApp for every existing customer |

### 6.4 Notification History

| Task | Details |
|------|---------|
| Create Notification record | Every send attempt creates a Notification row with type, channel, status |
| Status tracking | Status: pending → sent/failed with timestamp |
| Admin view | Notification log with filters by type, channel, status, date |
| Manual re-send | Admin can re-send failed notifications |
| Rate limiting | Per-customer per-type cooldown to prevent spam |

### 6.5 Frontend — Notification UI

| Component | Task | Details |
|-----------|------|---------|
| NotificationBell | Build | Bell icon with unread count badge |
| NotificationDropdown | Build | Last 5 notifications with mark-read |
| NotificationsPage | Build | Full paginated history |
| NotificationToast | Build | Real-time notification popup (poll every 30s or SSE) |

### 6.6 Testing

| Area | Tests |
|------|-------|
| Email delivery | OTP email, payment confirmation, enrollment, certificate — check MailHog in dev |
| WhatsApp delivery | Mock WhatsApp provider — verify API called with correct template + variables |
| Queue processing | Bull job created → worker processes → status updated to sent/failed |
| Retry logic | Failed email → retried 3 times with backoff |
| Template rendering | Variables correctly interpolated in HTML templates |
| Cron job | Sessions starting in 1 hour → notifications queued |
| New course launch | All existing customers receive notification |
| Rate limiting | Same notification not sent twice within cooldown period |

## Deliverables

| Deliverable | Description |
|-------------|-------------|
| Email Service | SMTP/SendGrid integration with template rendering |
| WhatsApp Service | Twilio/WhatsApp Business API integration |
| Notification Queue | Bull/BullMQ Redis queue with email + WhatsApp workers |
| Email Templates | 9 HTML templates (OTP, payment, enrollment, trainer, slot, session, completion, certificate, new course) |
| WhatsApp Templates | 8 message templates |
| Trigger Integrations | Auth, Payments, Enrollments, Sessions, Certificates, Courses — all wired to notifications |
| Notification History | Full tracking with status, timestamps, admin view |
| Manual Send | Admin can re-send failed notifications |
| Frontend Notifications | Bell icon, dropdown, history page |

## Estimated Duration: 7–10 days
