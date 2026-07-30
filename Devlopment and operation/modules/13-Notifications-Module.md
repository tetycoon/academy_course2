# Notifications Module

## Purpose
Handle all outbound communications — Email and WhatsApp. Manages notification templates, delivery queue, delivery status tracking, and history. Integrated with every major event (payment, enrollment, session, certificate).

## Frontend

### Components (Customer Portal)
| Component | Route | Description |
|-----------|-------|-------------|
| `NotificationBell` | `/dashboard` | Bell icon with unread count — dropdown of recent notifications |
| `NotificationsPage` | `/dashboard/notifications` | Full notification history with status badges |
| `NotificationToast` | — | Real-time toast for new notifications (SSE/polling) |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `NotificationLog` | `/admin/notifications` | Table — customer, type, channel, status, sent time |
| `SendNotificationModal` | — | Manual notification send (select customers, template) |
| `NotificationStats` | — | Delivery success/failure rate chart |

### States
- **Loading**: Skeleton list
- **Empty**: "No notifications yet" bell
- **Sent**: Green checkmark with timestamp
- **Failed**: Red X with error message
- **Pending**: Clock icon

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/notifications/send` | Admin | Manual send |
| `GET` | `/api/notifications` | Customer | My notification history |
| `GET` | `/api/notifications/admin` | Admin | All notifications (filterable) |
| `PATCH` | `/api/notifications/:id/read` | Customer | Mark as read |

### Service Methods

| Method | Description |
|--------|-------------|
| `sendOtp(email, otp)` | Send OTP email — high priority, immediate |
| `sendPaymentConfirmation(customerId, payment)` | Payment success email + WhatsApp |
| `sendEnrollmentConfirmation(customerId, enrollment)` | Enrollment confirmation email + WhatsApp |
| `sendTrainerAssigned(customerId, trainer, batch)` | Trainer + slot assigned notification |
| `sendSessionReminder(customerId, session)` | 1-hour-before session reminder |
| `sendCourseCompleted(customerId, enrollment)` | Course completion notification |
| `sendCertificate(customerId, certificate)` | Certificate PDF email + WhatsApp |
| `sendNewCourseLaunch(course)` | Bulk notification to all existing customers |
| `getHistory(customerId)` | Paginated notification history |
| `markRead(id)` | Mark single notification as read |

## Database Schema

### Notification Table
```prisma
model Notification {
  id          String    @id @default(uuid())
  customerId  String
  type        String    // otp | payment | enrollment | session | certificate | new_course | trainer_assigned
  channel     String    // email | whatsapp | in_app
  title       String
  message     String?
  status      String    @default("pending") // pending | sent | failed
  sentAt      DateTime?
  readAt      DateTime?
  createdAt   DateTime  @default(now())

  customer    Customer  @relation(fields: [customerId], references: [id])

  @@index([customerId])
  @@index([status])
  @@index([type])
  @@index([createdAt])
}
```

### Notification Type Reference

| Type | Channel | Trigger | Template |
|------|---------|---------|----------|
| `otp` | Email | Auth sendOtp | Your OTP is {otp}. Valid for 5 minutes. |
| `payment` | Email + WhatsApp | Payment verify success | Payment of ₹{amount} for {course} successful. |
| `enrollment` | Email + WhatsApp | Enrollment created | You're enrolled in {course} ({plan}). Happy learning! |
| `trainer_assigned` | Email + WhatsApp | Trainer assigned | Trainer {name} assigned for {course}. |
| `session` | Email + WhatsApp | 1 hour before session | Live session "{title}" starts in 1 hour. Join: {link} |
| `certificate` | Email + WhatsApp | Certificate generated | Your certificate for {course} is ready! Download: {link} |
| `new_course` | Email + WhatsApp | Course published | New course "{title}" is available. Check it out! |

## Module Relationships

```
NotificationsModule
  ├── CustomersModule (notification belongs to customer)
  ├── EmailService (SMTP / SendGrid / MailHog for dev)
  ├── WhatsAppService (Twilio / WhatsApp Business API)
  └── Every other module (Auth, Payments, Enrollments, Sessions, Certificates — all trigger notifications)
```

### Queue Architecture (Redis + Bull)
```
Notification.create()
  → Job pushed to Redis Queue
    → Worker picks up job
      → If channel = email → EmailWorker.send()
      → If channel = whatsapp → WhatsAppWorker.send()
      → If channel = in_app → just save to DB (polled by frontend)
    → Status updated: sent | failed
```

### Integration Points

| Source Module | Trigger | Notification |
|--------------|---------|-------------|
| AuthModule | `sendOtp()` | OTP email |
| PaymentsModule | `verifyPayment()` | Payment success + Enrollment confirmation |
| EnrollmentsModule | `assignTrainer()` | Trainer assigned |
| EnrollmentsModule | `markComplete()` | Course completed |
| SessionsModule | Cron job (1h before) | Session reminder |
| CertificatesModule | `generate()` | Certificate ready |
| CoursesModule | `togglePublish()` → published | New course launch (all existing customers) |
