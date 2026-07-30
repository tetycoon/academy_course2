# Phase 1 — Requirement Confirmation

## Goal
Finalize all business requirements, data models, API contracts, UI wireframes, notification templates, and third-party service configurations before development begins. No code is written in this phase — only documentation and sign-offs.

## Modules Involved

All modules from `Devlopment and operation/modules/` are reviewed in this phase:

| Module | File | Confirmation Items |
|--------|------|-------------------|
| Auth | `01-Auth-Module.md` | OTP flow, JWT strategy, session handling |
| Customers | `02-Customers-Module.md` | Customer creation rule (post-payment only), field list |
| Courses | `03-Courses-Module.md` | Course data model, syllabus format, publish workflow |
| CoursePlans | `04-CoursePlans-Module.md` | Plan tiers, pricing model, features structure |
| Enrollments | `05-Enrollments-Module.md` | Enrollment states, progress tracking logic |
| Payments | `06-Payments-Module.md` | Razorpay flow, webhook handling, refund policy |
| Trainers | `07-Trainers-Module.md` | Trainer profile fields, assignment model |
| Batches | `08-Batches-Module.md` | Batch structure, slot timing, conflict rules |
| Sessions | `09-Sessions-Module.md` | Live session fields, reminder timing |
| RecordedVideos | `10-RecordedVideos-Module.md` | Video organization, progress tracking |
| Materials | `11-Materials-Module.md` | File types, storage approach |
| Certificates | `12-Certificates-Module.md` | Certificate ID format, PDF template, verification flow |
| Notifications | `13-Notifications-Module.md` | Email/WhatsApp template list, trigger events |
| Analytics | `14-Analytics-Module.md` | Dashboard metrics, report requirements |

## Detailed Activities

### 1.1 Business Flow Confirmation

| Flow | Confirm With Stakeholder |
|------|--------------------------|
| Visitor → Course Detail → Enroll → OTP → Payment → Customer → Enrollment | End-to-end enrollment flow |
| Returning Customer → Login OTP → Dashboard → Buy New Course | Repeat purchase flow |
| Admin → Create Course → Add Plans → Publish | Course content management |
| Admin → View Paid Customers → Assign Trainer → Assign Slot | Customer management |
| Customer → Complete Course → Admin Marks Complete → Certificate Generated | Certificate flow |
| Public → Enter Certificate ID → View Verification | Certificate verification |

### 1.2 Data Model Review

| Action | Details |
|--------|---------|
| Review Prisma schema | All 13 tables: Customer, Course, CoursePlan, Enrollment, Payment, Trainer, Batch, Session, RecordedVideo, Material, Certificate, Notification, OTPSession |
| Confirm field types | String, Decimal, JSON, DateTime, Enum values |
| Confirm constraints | UNIQUE, INDEX, CASCADE delete rules |
| Confirm JSON structures | Syllabus format, benefits format, plan features format |
| Confirm indexes | email, payment IDs, status fields, foreign keys |

### 1.3 API Contract Review

| Action | Details |
|--------|---------|
| Review endpoint list | All endpoints from all 14 modules |
| Confirm HTTP methods | GET, POST, PATCH, DELETE |
| Confirm request/response shapes | DTOs, response wrappers |
| Confirm auth requirements | Public, JWT, Admin for each endpoint |
| Confirm pagination format | Page/limit, cursor-based for large lists |
| Confirm error response format | Status code, message, validation errors |

### 1.4 Payment Flow Confirmation

| Item | Details |
|------|---------|
| Razorpay integration | Order creation, checkout, verification |
| Signature verification | HMAC SHA-256 with key_secret |
| Webhook events | payment.captured, payment.failed |
| Refund process | Admin initiated, full/partial |
| Invoice format | Receipt with order ID, payment ID, amount, date |

### 1.5 Notification Template Confirmation

| Channel | Templates to Confirm |
|---------|---------------------|
| Email | OTP, Payment Success, Enrollment, Trainer Assigned, Slot Assigned, Session Reminder, Course Complete, Certificate, New Course Launch |
| WhatsApp | Payment Success, Enrollment, Trainer Assigned, Slot Assigned, Session Reminder, Course Complete, Certificate Ready, New Course Launch |

### 1.6 Third-Party Service Setup

| Service | Action |
|---------|--------|
| Razorpay | Create account, get API key + secret, configure webhook URL |
| Email Service | Choose provider (SendGrid/SMTP), get API keys, verify sender domain |
| WhatsApp API | Register business number, configure template approval |
| Cloud Storage | Create S3 bucket / DigitalOcean Space, configure CORS, get access keys |
| Zoom/Meet/Teams | Confirm meeting link format (manual entry, no API integration needed) |

### 1.7 UI/UX Wireframe Review

| Page | Confirm Elements |
|------|-----------------|
| Landing Home | Hero, featured courses, categories, testimonials, FAQ, contact |
| Course List | Search bar, filters, sort, pagination, course cards |
| Course Detail | Banner, description, syllabus accordion, trainer card, plan cards, enroll CTA |
| Enrollment Flow | OTP modal, customer details form, Razorpay checkout |
| Customer Dashboard | Purchased courses, upcoming sessions, notifications |
| My Courses | Course grid with progress, trainer, slot info |
| Course Content | Video player, module list, materials download |
| Admin Dashboard | Stat cards, charts, recent activity |
| Admin Course Form | Title, slug, description, banner upload, syllabus builder, plans |
| Admin Customer Table | Search, filters, customer detail with enrollments |
| Admin Enrollment Detail | Progress editor, trainer assignment, batch assignment, mark complete |

### 1.8 Deliverables

| Deliverable | Format | Owner |
|-------------|--------|-------|
| Signed-off requirements document | Markdown | Product/Stakeholder |
| Final Prisma schema | schema.prisma | Backend Lead |
| Final API contract | OpenAPI/Swagger YAML | Backend Lead |
| UI wireframes (all pages) | Figma/PDF | UI/UX Designer |
| Notification template copies | Document | Marketing/Product |
| Third-party service accounts | Credentials doc | DevOps/Admin |

## Estimated Duration: 3–5 days
