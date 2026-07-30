# High-Level Design — Antony Online Course Learning & Certification Platform

## 1. System Overview

A production-ready online course platform with live/recorded sessions, Razorpay payment integration, Email OTP authentication, trainer assignment, slot/batch management, automated notifications (Email + WhatsApp), and certificate delivery.

### Core Business Rules
1. **Unpaid visitors are never stored** in the Customer table — only session/OTP data temporarily
2. **Customer record is created only after successful Razorpay payment**
3. **Course access is locked** until enrollment is confirmed post-payment
4. **Certificate issued** only after course completion (admin-marked or auto)

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          FRONTEND TIER                              │
│                                                                     │
│   ┌────────────────────┐  ┌──────────────────┐  ┌──────────────┐   │
│   │   Public Landing   │  │ Customer Portal  │  │  Admin Panel │   │
│   │   Website          │  │                  │  │              │   │
│   │   (React 19)       │  │  (React 19)      │  │  (React 19)  │   │
│   └────────┬───────────┘  └────────┬─────────┘  └──────┬───────┘   │
└────────────┼──────────────────────┼───────────────────┼────────────┘
             │                      │                   │
             └──────────┬───────────┴───────────────────┘
                        │  HTTPS / Axios
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                           API GATEWAY                               │
│                         Nginx (Production)                          │
│                   ┌────────────────────────┐                        │
│                   │  Rate Limiting         │                        │
│                   │  SSL Termination       │                        │
│                   │  Static File Serving   │                        │
│                   │  Reverse Proxy         │                        │
│                   └────────────┬───────────┘                        │
└────────────────────────────────┼────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          API TIER (NestJS 10)                       │
│                                                                     │
│   ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌──────────────────┐ │
│   │ Auth   │ │ Course │ │Customer│ │Enroll  │ │ Payment          │ │
│   │Service │ │Service │ │Service │ │Service │ │ Service          │ │
│   └───┬────┘ └───┬────┘ └───┬────┘ └───┬────┘ └───────┬──────────┘ │
│   ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌──────────────────┐ │
│   │Trainer │ │Session │ │Record  │ │Cert    │ │ Notification     │ │
│   │Service │ │Service │ │Service │ │Service │ │ Service          │ │
│   └───┬────┘ └───┬────┘ └───┬────┘ └───┬────┘ └───────┬──────────┘ │
└───────┼──────────┼──────────┼──────────┼────────────────┼───────────┘
        │          │          │          │                │
        ▼          ▼          ▼          ▼                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         DATA TIER                                   │
│                                                                     │
│   ┌──────────────────────┐   ┌────────────────────────┐            │
│   │   PostgreSQL 16      │   │     Redis 7             │           │
│   │   (Primary Store)    │   │  (OTP Cache, Sessions,  │           │
│   │                      │   │   Rate Limiting, Queue) │           │
│   └──────────────────────┘   └────────────────────────┘            │
└─────────────────────────────────────────────────────────────────────┘
                        │                │
                        ▼                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      EXTERNAL INTEGRATIONS                          │
│                                                                     │
│   ┌──────────┐  ┌───────────┐  ┌────────────┐  ┌───────────────┐  │
│   │ Razorpay │  │  Email    │  │  WhatsApp  │  │ Zoom/Meet/    │  │
│   │ Payments │  │  Service  │  │  API       │  │ Teams Links   │  │
│   └──────────┘  └───────────┘  └────────────┘  └───────────────┘  │
│                                                                     │
│   ┌────────────────────────────────────────────────────────────────┐│
│   │  Cloud Storage (AWS S3 / DigitalOcean Spaces)                 ││
│   │  - Course banners, recorded videos, PDF materials, certs     ││
│   └────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
```

---

## 3. Frontend Architecture (React 19 + Vite)

### 3.1 Application Shell

```
apps/web/
├── src/
│   ├── apps/
│   │   ├── landing/          → Public website (no auth)
│   │   ├── portal/           → Customer portal (auth required)
│   │   └── admin/            → Admin panel (admin role required)
│   ├── components/
│   │   ├── common/           → Shared: Button, Input, Modal, Table
│   │   ├── landing/          → Landing-specific components
│   │   ├── portal/           → Portal-specific components
│   │   └── admin/            → Admin-specific components
│   ├── hooks/                → Custom hooks (useAuth, useCourse, usePayment)
│   ├── lib/                  → Axios instance, React Query client
│   ├── store/                → Zustand stores (auth, notifications)
│   ├── pages/
│   │   ├── landing/          → Home, Courses, CourseDetail
│   │   ├── portal/           → Dashboard, MyCourses, LiveSession, Certificates
│   │   └── admin/            → Dashboard, Courses, Customers, Enrollments, Trainers
│   └── types/                → Re-exports from @antony/types
```

### 3.2 Route Design

| Route | Access | Description |
|-------|--------|-------------|
| `/` | Public | Landing homepage |
| `/courses` | Public | Course listing |
| `/courses/:slug` | Public | Course detail + plans + Enroll CTA |
| `/enroll/:courseId` | Public → Auth → Payment | Enrollment flow |
| `/login` | Public | Email OTP login |
| `/dashboard` | Customer | Customer portal home |
| `/my-courses` | Customer | Purchased courses |
| `/my-courses/:id` | Customer | Course content (live, recorded, materials) |
| `/certificates` | Customer | Certificate list |
| `/certificates/:id` | Public | Certificate verification page |
| `/admin` | Admin | Admin dashboard |
| `/admin/courses` | Admin | Course CRUD |
| `/admin/customers` | Admin | Paid customer management |
| `/admin/enrollments` | Admin | Enrollment tracking |
| `/admin/trainers` | Admin | Trainer management |
| `/admin/sessions` | Admin | Live session management |
| `/admin/certificates` | Admin | Certificate management |

### 3.3 Auth Guard Strategy

| Route Group | Guard | Redirect |
|-------------|-------|----------|
| `/dashboard/*` | CustomerRoleGuard → JWT check | `/login` |
| `/my-courses/*` | CustomerRoleGuard → Enrollment check | `/courses` |
| `/admin/*` | AdminRoleGuard | `/` |
| `/login` | RedirectIfLoggedIn | `/dashboard` |

---

## 4. Backend Architecture (NestJS 10)

### 4.1 Module Map

```
AppModule
├── AuthModule              → /api/auth/*          (OTP, JWT issue, Session)
├── CustomersModule         → /api/customers/*     (CRUD, Profile)
├── CoursesModule           → /api/courses/*       (CRUD, Publish)
├── CoursePlansModule       → /api/course-plans/*  (Plan CRUD)
├── EnrollmentsModule       → /api/enrollments/*   (Enroll, Progress, Complete)
├── PaymentsModule          → /api/payments/*      (Razorpay order/verify)
├── TrainersModule          → /api/trainers/*      (CRUD, Assignment)
├── BatchesModule           → /api/batches/*       (Batch/Slot CRUD)
├── SessionsModule          → /api/sessions/*      (Live session CRUD)
├── RecordedVideosModule    → /api/recorded-videos/* (Video CRUD)
├── MaterialsModule         → /api/materials/*     (PDF/Resource CRUD)
├── CertificatesModule      → /api/certificates/*  (Generate, Verify)
├── NotificationsModule     → /api/notifications/* (Email, WhatsApp, In-app)
└── AnalyticsModule         → /api/analytics/*     (Admin dashboard stats)
```

### 4.2 API Endpoints

#### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/send-otp` | Send email OTP |
| POST | `/api/auth/verify-otp` | Verify OTP, issue JWT |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Invalidate refresh token |

#### Courses (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/courses` | List published courses (search, filter, paginate) |
| GET | `/api/courses/:slug` | Course detail with plans, trainer, syllabus |
| GET | `/api/courses/featured` | Featured courses for landing |
| GET | `/api/courses/popular` | Popular courses |

#### Courses (Admin)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/courses` | Create course |
| PATCH | `/api/courses/:id` | Update course |
| DELETE | `/api/courses/:id` | Soft delete course |
| PATCH | `/api/courses/:id/publish` | Publish/unpublish |

#### Customers
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/customers` | List paid customers (admin) |
| GET | `/api/customers/:id` | Customer detail + enrollments |
| PATCH | `/api/customers/:id` | Update customer |
| GET | `/api/customers/me` | Current customer profile |

#### Enrollments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/enrollments` | Create enrollment (after payment) |
| GET | `/api/enrollments` | List enrollments (admin: all; customer: own) |
| GET | `/api/enrollments/:id` | Enrollment detail with progress |
| PATCH | `/api/enrollments/:id/progress` | Update progress |
| PATCH | `/api/enrollments/:id/complete` | Mark complete |

#### Payments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/payments/create-order` | Create Razorpay order |
| POST | `/api/payments/verify` | Verify Razorpay signature |
| GET | `/api/payments` | Payment history (admin: all; customer: own) |
| GET | `/api/payments/:id` | Payment detail |

#### Trainers
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/trainers` | Create trainer |
| GET | `/api/trainers` | List trainers |
| GET | `/api/trainers/:id` | Trainer detail |
| PATCH | `/api/trainers/:id` | Update trainer |
| DELETE | `/api/trainers/:id` | Delete trainer |

#### Batches/Slots
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/batches` | Create batch |
| GET | `/api/batches` | List batches |
| PATCH | `/api/batches/:id` | Update batch (slot, trainer, meeting link) |
| POST | `/api/batches/:id/assign` | Assign customers to batch |
| GET | `/api/batches/my` | Customer's batch/slot info |

#### Sessions
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/sessions` | Create live session |
| GET | `/api/sessions` | List sessions (filter by date, course, batch) |
| GET | `/api/sessions/upcoming` | Upcoming sessions |
| PATCH | `/api/sessions/:id` | Update session |
| DELETE | `/api/sessions/:id` | Delete session |

#### Recorded Videos
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/recorded-videos` | Upload video metadata |
| GET | `/api/recorded-videos/course/:courseId` | Videos for a course (enrollment-gated) |
| PATCH | `/api/recorded-videos/:id/watch-progress` | Track watch progress |
| DELETE | `/api/recorded-videos/:id` | Delete video |

#### Certificates
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/certificates` | Generate certificate (admin) |
| GET | `/api/certificates` | Customer's certificates |
| GET | `/api/certificates/verify/:certId` | Public verification |
| PATCH | `/api/certificates/:id/send` | Re-send certificate |
| GET | `/api/certificates/:id/download` | Download PDF |

#### Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/notifications/send` | Trigger notification (admin) |
| GET | `/api/notifications` | Customer's notification history |

#### Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/analytics/dashboard` | Admin dashboard stats |
| GET | `/api/analytics/revenue` | Revenue report |
| GET | `/api/analytics/enrollments` | Enrollment trends |

---

## 5. Database Schema (Prisma)

### 5.1 Entity-Relationship Summary

```
Customers ──1:N── Enrollments ──N:1── Courses
                  │                       │
                  │                       └──1:N── CoursePlans
                  │
                  1:1── Payments
                  │
                  1:N── Certificates
                  │
                  1:N── Notifications

Courses ──1:N── Sessions (live)
Courses ──1:N── RecordedVideos
Courses ──1:N── Materials
Courses ──1:N── Trainers (assignment)

Trainers ──1:N── Batches
Batches  ──1:N── Enrollments
Batches  ──1:N── Sessions

OTPTokens (temporary, auto-expire)
```

### 5.2 Core Table Definitions

#### Customers
```prisma
model Customer {
  id            String   @id @default(uuid())
  name          String
  email         String   @unique
  mobile        String?
  city          String?
  state         String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  lastLoginAt   DateTime?

  enrollments   Enrollment[]
  payments      Payment[]
  certificates  Certificate[]
  notifications Notification[]
  batchAssignments BatchCustomer[]

  @@index([email])
  @@index([mobile])
}
```

#### Courses
```prisma
model Course {
  id          String   @id @default(uuid())
  title       String
  slug        String   @unique
  description String?
  banner      String?
  duration    String?
  syllabus    Json?
  benefits    Json?
  status      String   @default("draft") // draft | published | archived
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  plans       CoursePlan[]
  enrollments Enrollment[]
  sessions    Session[]
  videos      RecordedVideo[]
  materials   Material[]
  certificates Certificate[]
}
```

#### CoursePlans
```prisma
model CoursePlan {
  id        String   @id @default(uuid())
  courseId   String
  planName  String   // Basic | Standard | Premium
  price     Decimal
  duration  String?  // e.g. "3 months", "6 months"
  features  Json?
  validity  Int?     // days
  certAvailable Boolean @default(true)
  createdAt DateTime @default(now())

  course     Course    @relation(fields: [courseId], references: [id])
  enrollments Enrollment[]

  @@index([courseId])
}
```

#### Enrollments
```prisma
model Enrollment {
  id          String   @id @default(uuid())
  customerId  String
  courseId    String
  planId      String?
  trainerId   String?
  batchId     String?
  status      String   @default("active") // active | completed | cancelled
  progress    Int      @default(0) // 0-100
  enrolledAt  DateTime @default(now())
  completedAt DateTime?

  customer     Customer  @relation(fields: [customerId], references: [id])
  course       Course    @relation(fields: [courseId], references: [id])
  plan         CoursePlan? @relation(fields: [planId], references: [id])
  trainer      Trainer?  @relation(fields: [trainerId], references: [id])
  batch        Batch?    @relation(fields: [batchId], references: [id])
  payment      Payment?
  certificates Certificate[]

  @@unique([customerId, courseId])
  @@index([customerId])
  @@index([courseId])
  @@index([status])
}
```

#### Payments
```prisma
model Payment {
  id               String   @id @default(uuid())
  customerId       String
  enrollmentId     String?
  razorpayOrderId   String   @unique
  razorpayPaymentId String   @unique
  amount           Decimal
  currency         String   @default("INR")
  status           String   // created | captured | failed | refunded
  paymentMethod    String?
  paidAt           DateTime @default(now())
  refundedAt       DateTime?

  customer     Customer   @relation(fields: [customerId], references: [id])
  enrollment   Enrollment? @relation(fields: [enrollmentId], references: [id])

  @@index([customerId])
  @@index([razorpayOrderId])
  @@index([status])
}
```

#### Trainers
```prisma
model Trainer {
  id            String   @id @default(uuid())
  name          String
  qualification String?
  experience    String?
  specialization String?
  bio           String?
  image         String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  enrollments   Enrollment[]
  batches       Batch[]
  sessions      Session[]
}
```

#### Batches
```prisma
model Batch {
  id          String   @id @default(uuid())
  name        String
  courseId    String?
  trainerId   String?
  slotTime    String?   // e.g. "10:00 AM - 11:00 AM"
  meetingLink String?
  startDate   DateTime?
  endDate     DateTime?
  createdAt   DateTime @default(now())

  trainer      Trainer?    @relation(fields: [trainerId], references: [id])
  enrollments  Enrollment[]
  sessions     Session[]
  customers    BatchCustomer[]

  @@index([trainerId])
}
```

#### Sessions (Live)
```prisma
model Session {
  id          String   @id @default(uuid())
  courseId    String
  trainerId   String?
  batchId     String?
  title       String
  description String?
  meetingLink String
  scheduledAt DateTime
  duration    Int?      // minutes
  status      String   @default("scheduled") // scheduled | live | completed | cancelled
  createdAt   DateTime @default(now())

  course     Course   @relation(fields: [courseId], references: [id])
  trainer    Trainer? @relation(fields: [trainerId], references: [id])
  batch      Batch?   @relation(fields: [batchId], references: [id])

  @@index([courseId])
  @@index([scheduledAt])
  @@index([status])
}
```

#### RecordedVideos
```prisma
model RecordedVideo {
  id          String   @id @default(uuid())
  courseId    String
  moduleName  String?
  title       String
  videoUrl    String
  duration    String?
  order       Int      @default(0)
  isFree      Boolean  @default(false)
  createdAt   DateTime @default(now())

  course      Course   @relation(fields: [courseId], references: [id])

  @@index([courseId])
  @@index([order])
}
```

#### Materials
```prisma
model Material {
  id        String   @id @default(uuid())
  courseId   String
  title     String
  fileUrl   String
  type      String?   // pdf | doc | link
  order     Int      @default(0)
  createdAt DateTime @default(now())

  course    Course   @relation(fields: [courseId], references: [id])

  @@index([courseId])
}
```

#### Certificates
```prisma
model Certificate {
  id              String   @id @default(uuid())
  customerId      String
  courseId        String
  enrollmentId    String?
  certificateId   String   @unique  // public-facing ID
  certificateUrl  String?
  issuedAt        DateTime @default(now())
  status          String   @default("generated") // generated | sent | revoked

  customer        Customer   @relation(fields: [customerId], references: [id])
  course          Course     @relation(fields: [courseId], references: [id])
  enrollment      Enrollment? @relation(fields: [enrollmentId], references: [id])

  @@index([customerId])
  @@index([certificateId])
}
```

#### Notifications
```prisma
model Notification {
  id          String   @id @default(uuid())
  customerId  String
  type        String   // otp | payment | enrollment | session | certificate | new_course
  channel     String   // email | whatsapp | in_app
  title       String
  message     String?
  status      String   @default("pending") // pending | sent | failed
  sentAt      DateTime?
  createdAt   DateTime @default(now())

  customer    Customer @relation(fields: [customerId], references: [id])

  @@index([customerId])
  @@index([status])
}
```

#### OTPSessions (Temporary)
```prisma
model OTPSession {
  id         String   @id @default(uuid())
  email      String
  otpHash    String
  expiresAt  DateTime
  verifiedAt DateTime?
  createdAt  DateTime @default(now())

  @@index([email])
  @@index([expiresAt])
}
```

---

## 6. Authentication & Authorization Flow

### 6.1 OTP Flow

```
1. POST /api/auth/send-otp { email }
   → Backend generates 6-digit OTP
   → Hashes OTP (bcrypt or SHA-256)
   → Stores hash + email + TTL (5 min) in OTPSession table
   → Sends OTP via Email service
   → Returns { success: true }

2. POST /api/auth/verify-otp { email, otp }
   → Backend finds latest OTPSession for email
   → Verifies OTP hash
   → Marks verifiedAt timestamp
   → If first-time → returns { isNew: true, token: null }
     (flow continues to enrollment/payment)
   → If returning customer → issues JWT access + refresh tokens
   → Sets refresh token as httpOnly cookie
   → Returns { accessToken, customer, isNew: false }
```

### 6.2 JWT Token Strategy

| Token | Type | TTL | Storage |
|-------|------|-----|---------|
| Access Token | JWT (HS256) | 15 minutes | Memory (Zustand) |
| Refresh Token | JWT (HS256) | 7 days | httpOnly cookie + Redis |

### 6.3 Authorization Matrix

| Role | Protected Routes | Guard |
|------|-----------------|-------|
| Customer | `/api/customers/me`, `/api/enrollments/own`, `/api/sessions/upcoming`, `/api/certificates/own` | JwtAuthGuard + CustomerGuard |
| Admin | All `/api/admin/*`, all `/api/*` POST/PATCH/DELETE | JwtAuthGuard + AdminGuard |
| Public (Visitor) | None | Public decorator |

---

## 7. Payment Flow (Razorpay)

### 7.1 Complete Payment Lifecycle

```
Visitor on Course Detail page
  ↓  Click "Enroll Now"
  ↓
Email OTP Modal
  ↓  Email submitted, OTP sent & verified
  ↓
Customer Details Form (name, mobile, city, state)
  ↓  Details submitted
  ↓
POST /api/payments/create-order
  { courseId, planId, customerDetails }
  ↓
Backend:
  1. Creates Razorpay Order (amount, currency, receipt)
  2. Stores pending order in Payment table (status: "created")
  3. Stores customer details temporarily in session/Redis
  4. Returns { orderId, amount, key_id }
  ↓
Frontend launches Razorpay Checkout
  ↓  Customer completes payment
  ↓
POST /api/payments/verify
  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
  ↓
Backend:
  1. Verifies signature (HMAC SHA-256)
  2. If valid:
     a. Creates Customer record (from temp data)
     b. Updates Payment record (status: "captured")
     c. Creates Enrollment record (status: "active")
     d. Unlocks course content access
     e. Sends Email + WhatsApp confirmation
     f. Returns { success: true, enrollmentId }
  3. If invalid:
     a. Updates Payment record (status: "failed")
     b. Returns { success: false, error }
```

---

## 8. Notification Architecture

### 8.1 Email Templates

| Trigger | Template | Priority |
|---------|----------|----------|
| OTP Verification | `otp-email` | High (immediate) |
| Payment Success | `payment-confirmation` | High |
| Enrollment Confirmation | `enrollment-confirmation` | High |
| Trainer Assigned | `trainer-assigned` | High |
| Slot Timing Assigned | `slot-assigned` | High |
| Live Session Reminder | `session-reminder` | Medium (1h before) |
| Course Completion | `course-completed` | High |
| Certificate Issued | `certificate-issued` | High (with PDF attachment) |
| New Course Launch | `new-course-launch` | Low (batch) |

### 8.2 WhatsApp Templates

| Trigger | Template | Priority |
|---------|----------|----------|
| Payment Success | `wa_payment_success` | High |
| Enrollment Confirmation | `wa_enrollment` | High |
| Trainer Assigned | `wa_trainer_assigned` | High |
| Slot Assigned | `wa_slot_assigned` | High |
| Live Session Reminder | `wa_session_reminder` | Medium |
| Course Completion | `wa_course_completed` | High |
| Certificate Ready | `wa_certificate_ready` | High |
| New Course Launch | `wa_new_course` | Low |

### 8.3 Notification Queue (Redis-based)

```
Notification Trigger
  ↓
Job pushed to Redis queue (Bull/BullMQ)
  ↓
Notification Worker processes job:
  └─ Email Worker → SMTP/MailHog/SendGrid
  └─ WhatsApp Worker → Twilio/WhatsApp API
  └─ In-App Worker → Notification table → Polled by frontend
  ↓
Status updated (sent/failed) in Notification table
```

---

## 9. Data Flow for Key Business Flows

### 9.1 Visitor → Customer (First Purchase)

```
[Landing Page] → [Course Detail] → [Enroll Now] → [Email OTP] → [Details Form]
      ↓
[Razorpay Checkout]
      ↓  Success
[Razorpay Webhook/Verify]
      ↓
[CREATE Customer Record]  ←── Customer table (first write)
[CREATE Payment Record]
[CREATE Enrollment Record]
[UNLOCK Course Content]
[SEND Email Confirmation]
[SEND WhatsApp Confirmation]
      ↓
[Redirect to Customer Portal Dashboard]
```

### 9.2 Returning Customer Purchase

```
[Login with Email OTP] → [Dashboard] → [Available Courses] → [Select Course + Plan]
      ↓
[Razorpay Checkout]
      ↓  Success
[CREATE Payment Record]  ←── No new Customer record
[CREATE Enrollment Record]
[UNLOCK Course Content]
[SEND Email + WhatsApp Confirmation]
      ↓
[Redirect to My Courses]
```

### 9.3 Certificate Issuance

```
Admin marks enrollment as "completed"
  OR
System auto-detects 100% progress
  ↓
POST /api/certificates
  ↓
Backend:
  1. Generates unique certificateId (e.g., "ANT-2024-0001")
  2. Generates certificate PDF (via PDFKit or similar)
  3. Uploads PDF to cloud storage
  4. Stores Certificate record
  ↓
Email sent with PDF attachment
WhatsApp notification sent
Certificate appears in Customer Portal
Public verification page active at /certificates/verify/:certId
```

---

## 10. Admin Panel Modules

| Module | Key Features |
|--------|-------------|
| **Dashboard** | Total customers, courses, enrollments, revenue, certificates, graphs |
| **Courses** | CRUD, publish/unpublish, banner upload, syllabus/builder, benefits |
| **Course Plans** | Multiple plans per course (Basic/Standard/Premium), pricing, features |
| **Customers** | View/search paid customers, filter by course/date/status |
| **Enrollments** | View all, filter active/completed, assign trainer, assign batch, track progress, mark complete |
| **Trainers** | CRUD, assign to courses/batches |
| **Batches/Slots** | Create batches, assign trainers, set slot timings, add meeting links, assign customers |
| **Live Sessions** | Schedule, assign trainer/batch, add meeting link, view attendance |
| **Recorded Videos** | Upload, organize by module, reorder, control access |
| **Materials** | Upload PDFs/resources per course |
| **Payments** | View all transactions, status, refund, invoice |
| **Certificates** | Generate, approve, send, re-send, revoke |
| **Notifications** | View history, manual send, templates |
| **Analytics** | Revenue reports, enrollment trends, popular courses |

---

## 11. Security Architecture

| Concern | Implementation |
|---------|---------------|
| Authentication | JWT (access 15m + refresh 7d), httpOnly cookies |
| OTP Security | Hashed storage, 5-min TTL, rate-limited (3 attempts) |
| API Security | Helmet, CORS whitelist, rate limiting (express-rate-limit), ValidationPipe |
| Payment Security | Razorpay signature verification (HMAC SHA-256), webhook secret |
| Data Validation | class-validator DTOs, Zod on frontend |
| SQL Injection | Prisma ORM (parameterized queries by default) |
| XSS | Helmet CSP headers, React JSX auto-escaping |
| CSRF | SameSite=Strict cookies, stateful OTP tokens |
| File Upload | File type validation, size limits, cloud storage URLs |
| Secrets Management | .env files + turbo.json globalEnv, never in code |

---

## 12. Performance & Scalability

| Layer | Strategy |
|-------|----------|
| Database | Indexes on email, payment IDs, status fields; connection pooling with PgBouncer |
| Cache | Redis: OTP storage (TTL), session cache, rate limiter counters, notification queue |
| API | Pagination on all list endpoints, Prisma select/include optimization, N+1 prevention |
| Frontend | Lazy-loaded routes, React Query caching, Zustand minimal state, code splitting |
| Assets | CDN for video/PDF/certificate delivery, image optimization |
| Scaling | Horizontal API scaling behind Nginx, read replicas for analytics |

---

## 13. Development & Deployment

### Environment Layout

```
Development:
  Host Apps (Vite :3000, NestJS :4000)
  Docker: PostgreSQL :5432, Redis :6379, MailHog :1025/8025

Production:
  Docker: Nginx :80/443 → API :4000, Web :3000 (internal)
  Docker: PostgreSQL :5432 (internal)
  Docker: Redis :6379 (internal)
```

### CI/CD Pipeline

```
Commit → Lint → Typecheck → Test → Build → Docker Image → Push to Registry
  ↓
Deploy to AWS Lightsail / VPS
  ↓
docker compose -p antony pull && docker compose -p antony up -d
```

---

## 14. Related Documents

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture & layer design
- [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) — Complete folder tree
- [DATABASE_RULES.md](./DATABASE_RULES.md) — Database conventions & migrations
- [AUTH_RULES.md](./AUTH_RULES.md) — Authentication & authorization details
- [API_RULES.md](./API_RULES.md) — API design standards & endpoint conventions
- [SECURITY_RULES.md](./SECURITY_RULES.md) — Security best practices
- [DEPLOYMENT_RULES.md](./DEPLOYMENT_RULES.md) — Deployment procedures
