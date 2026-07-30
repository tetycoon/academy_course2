# Phase 3 — Admin Panel

## Goal
Build the complete admin panel with full CRUD management for all platform entities: courses, plans, paid customers, enrollments, trainers, batches, live sessions, recorded videos, materials, certificates, payments, and notifications.

## Modules Involved

| Module | File | Usage in This Phase |
|--------|------|---------------------|
| Courses | `03-Courses-Module.md` | Admin CRUD, publish/unpublish, banner upload |
| CoursePlans | `04-CoursePlans-Module.md` | Plan CRUD per course |
| Customers | `02-Customers-Module.md` | View paid customers, search/filter |
| Enrollments | `05-Enrollments-Module.md` | Enrollment list, trainer/batch assignment, progress tracking, mark complete |
| Payments | `06-Payments-Module.md` | View payment history, refund processing |
| Trainers | `07-Trainers-Module.md` | Full CRUD, assignment |
| Batches | `08-Batches-Module.md` | Batch CRUD, slot management, customer assignment |
| Sessions | `09-Sessions-Module.md` | Live session CRUD, scheduling, reminders |
| RecordedVideos | `10-RecordedVideos-Module.md` | Video upload, module organization |
| Materials | `11-Materials-Module.md` | File upload, resource management |
| Certificates | `12-Certificates-Module.md` | Generate, send, revoke certificates |
| Notifications | `13-Notifications-Module.md` | View notification log, manual send |
| Analytics | `14-Analytics-Module.md` | Dashboard stats, charts, reports |

## Detailed Development Tasks

### 3.1 Frontend — Admin Layout

| Component | Task | Details |
|-----------|------|---------|
| AdminLayout | Build layout | Sidebar nav + top header + main content area |
| Sidebar | Build navigation | Links: Dashboard, Courses, Customers, Enrollments, Trainers, Batches, Sessions, Videos, Materials, Certificates, Payments, Notifications |
| Top Header | Build header | Admin name, logout button |
| Breadcrumbs | Build breadcrumb | Dynamic breadcrumb based on route depth |
| PageHeader | Build page header | Title, subtitle, action buttons (Add New, Export) |
| DataTable | Build reusable table | Sortable columns, search, pagination, row actions menu |
| SearchInput | Build search | Debounced input for table filtering |
| FilterDropdown | Build filter | Multi-select dropdown for status, course, date filters |
| ConfirmModal | Build confirm | "Are you sure?" with confirm/cancel for delete actions |
| EmptyState | Build empty | Illustration + message + CTA for zero-data pages |

### 3.2 Frontend — Admin Dashboard Page (`/admin`)

| Component | Task | Details |
|-----------|------|---------|
| Stat Cards | Build metric cards | Total customers, courses, enrollments (active/completed), revenue (today/week/month/all), certificates issued |
| Revenue Chart | Build chart | Line/bar chart — revenue over selected period (7d/30d/90d) |
| Enrollment Chart | Build chart | Line chart — new enrollments per day over period |
| Popular Courses | Build list | Top 5 courses by enrollment count with bar visualization |
| Payment Status Pie | Build chart | Pie/donut chart — captured vs failed vs refunded |
| Recent Activity | Build feed | Latest 10 enrollments + payments with timestamps |

### 3.3 Frontend — Course Management (`/admin/courses`)

| Component | Task | Details |
|-----------|------|---------|
| CourseTable | Build table | Title, status badge (draft/published/archived), plan count, enrollment count, actions |
| CourseForm | Build form | Title, slug (auto), description (rich text), banner upload (preview + crop), duration, syllabus builder, benefits list |
| SyllabusBuilder | Build interactive | Add module → add lessons per module → drag to reorder → delete |
| PublishToggle | Build toggle | Switch component — draft ↔ published with confirm prompt |
| DeleteModal | Build confirm | "Delete course? This will archive it. Existing students retain access." |
| PlanManager | Build sub-page | Inline plan CRUD — add/remove plans without leaving course form |
| PlanCard | Build card | Plan name, price, features checklist, validity, cert toggle |

### 3.4 Frontend — Customer Management (`/admin/customers`)

| Component | Task | Details |
|-----------|------|---------|
| CustomerTable | Build table | Name, email, mobile, purchased courses count, total spent, last login |
| Search | Build search | Search by name, email, mobile |
| Filter | Build filter | By course, by enrollment status, by payment date range |
| CustomerDetail | Build detail page | Customer info card, enrollment list with progress, payment history table |

### 3.5 Frontend — Enrollment Management (`/admin/enrollments`)

| Component | Task | Details |
|-----------|------|---------|
| EnrollmentTable | Build table | Customer name, course, plan, trainer, batch, progress %, status badge, enrolled date |
| EnrollmentDetail | Build detail | Full info — customer, course, plan, payment, trainer assignment, batch assignment, progress slider, mark complete button |
| AssignTrainerModal | Build modal | Select trainer dropdown → confirm |
| AssignBatchModal | Build modal | Select batch dropdown (filtered by course) → confirm |
| ProgressSlider | Build slider | Drag 0-100% with live preview, save button |

### 3.6 Frontend — Trainer Management (`/admin/trainers`)

| Component | Task | Details |
|-----------|------|---------|
| TrainerTable | Build table | Name, qualification, specialization, assigned enrollments count |
| TrainerForm | Build form | Name, qualification, experience, specialization, bio (textarea), profile image upload |
| TrainerSchedule | Build view | Upcoming sessions for this trainer — calendar or list view |

### 3.7 Frontend — Batch Management (`/admin/batches`)

| Component | Task | Details |
|-----------|------|---------|
| BatchTable | Build table | Name, course, trainer, slot time, customer count, status |
| BatchForm | Build form | Name, select course, select trainer, slot time picker, meeting link, start date, end date |
| BatchCustomerAssign | Build modal | Multi-select customers by course enrollment → assign to batch |

### 3.8 Frontend — Session Management (`/admin/sessions`)

| Component | Task | Details |
|-----------|------|---------|
| SessionTable | Build table | Title, course, trainer, batch, date/time, status badge, actions |
| SessionForm | Build form | Title, select course, select trainer, select batch, meeting link, date/time picker, duration, description |
| SessionCalendar | Build view | Month/week/day calendar view of all sessions |
| SendReminder | Build button | "Send Reminder" → sends email + WhatsApp to all enrolled customers |

### 3.9 Frontend — Recorded Video Management (`/admin/courses/:courseId/videos`)

| Component | Task | Details |
|-----------|------|---------|
| VideoTable | Build table | Module name, title, duration, order, preview link |
| VideoUploadForm | Build form | Title, module name (text input), video upload (or external URL), order number, duration, isFree toggle |
| ModuleOrganizer | Build drag-drop | Group videos by module, drag to reorder modules and videos within modules |

### 3.10 Frontend — Material Management (`/admin/courses/:courseId/materials`)

| Component | Task | Details |
|-----------|------|---------|
| MaterialTable | Build table | Title, file type icon, file size, order |
| MaterialUploadForm | Build form | Title, file upload (PDF/doc/zip), order, type auto-detect from extension |

### 3.11 Frontend — Certificate Management (`/admin/certificates`)

| Component | Task | Details |
|-----------|------|---------|
| CertificateTable | Build table | Cert ID, customer, course, status badge, issue date |
| GenerateButton | Build button | "Generate Certificate" from enrollment detail page |
| SendButton | Build button | "Re-send" → email + WhatsApp |
| RevokeButton | Build button | "Revoke" → confirm modal → update status |

### 3.12 Frontend — Payment Management (`/admin/payments`)

| Component | Task | Details |
|-----------|------|---------|
| PaymentTable | Build table | Order ID, payment ID, customer, course, amount, status badge, date |
| PaymentDetail | Build detail | Full payment info, link to Razorpay dashboard |
| RefundButton | Build button | "Refund" → confirm modal with amount field → process refund |

### 3.13 Frontend — Notification Management (`/admin/notifications`)

| Component | Task | Details |
|-----------|------|---------|
| NotificationTable | Build table | Customer, type, channel, status badge, sent time |
| SendNotificationModal | Build modal | Select recipients (all/all with course/specific), select template, preview, send |

### 3.14 Backend — Admin APIs

All module CRUD endpoints need to be built or completed:

| Module | Endpoints to Build |
|--------|-------------------|
| Courses | `POST`, `GET` (all), `GET /:id`, `PATCH /:id`, `DELETE /:id`, `PATCH /:id/publish` |
| CoursePlans | `POST`, `GET` (by course), `PATCH /:id`, `DELETE /:id` |
| Customers | `GET` (all with filters), `GET /:id`, `PATCH /:id` |
| Enrollments | `GET` (all with filters), `GET /:id`, `PATCH /:id/trainer`, `PATCH /:id/batch`, `PATCH /:id/progress`, `PATCH /:id/complete` |
| Payments | `GET` (all with filters), `GET /:id`, `POST /:id/refund` |
| Trainers | `POST`, `GET` (all), `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| Batches | `POST`, `GET` (all), `GET /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/assign` |
| Sessions | `POST`, `GET` (all with filters), `GET /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/remind` |
| RecordedVideos | `POST`, `GET /course/:courseId`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| Materials | `POST`, `GET /course/:courseId`, `GET /:id/download`, `PATCH /:id`, `DELETE /:id` |
| Certificates | `POST` (generate), `GET` (all), `GET /:id`, `POST /:id/send`, `PATCH /:id/revoke` |
| Notifications | `POST /send` (manual), `GET` (all with filters) |
| Analytics | `GET /dashboard`, `GET /revenue`, `GET /enrollments`, `GET /courses`, `GET /customers`, `GET /payments` |

### 3.15 Backend — Auth Guard Implementation

| Task | Details |
|------|---------|
| JwtAuthGuard | Global — extract Bearer token, verify, attach user to request |
| AdminGuard | Check req.user.role === 'admin' |
| Roles decorator | `@Roles('admin')` metadata |
| Public decorator | `@Public()` — skip JWT auth for public endpoints |

### 3.16 Backend — File Upload Service

| Task | Details |
|------|---------|
| Course Banner Upload | Upload to cloud storage, return URL |
| Trainer Image Upload | Upload to cloud storage, return URL |
| Video Upload | Large file support (chunked/presigned URL), return URL |
| Material Upload | PDF/doc upload, return URL |
| File Validation | File type whitelist, max size enforcement |
| Image Optimization | Auto-resize course banners to standard dimensions |

### 3.17 Database — Migrations for Phase 3

| Table | Action |
|-------|--------|
| All existing tables | Ensure all indexes are applied |
| Session + RecordedVideo + Material | Create if not already migrated |

## Deliverables

| Deliverable | Description |
|-------------|-------------|
| Admin Dashboard | Stats, charts, recent activity |
| Course Management | Full CRUD + publish/unpublish + syllabus builder |
| Plan Management | CRUD per course |
| Customer Management | View/search paid customers |
| Enrollment Management | List, assign trainer/batch, track progress |
| Trainer Management | Full CRUD |
| Batch Management | CRUD + customer assignment |
| Session Management | CRUD + calendar + reminders |
| Video Management | Upload + module organization |
| Material Management | Upload + download |
| Certificate Management | Generate + send + revoke |
| Payment Management | View + refund |
| Notification Log | View history + manual send |
| Analytics API | Dashboard metrics endpoints |

## Estimated Duration: 14–21 days
