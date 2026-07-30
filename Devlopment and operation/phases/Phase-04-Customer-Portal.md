# Phase 4 — Customer Portal

## Goal
Build the customer portal accessed after OTP login. Customers can view purchased courses, attend live sessions, watch recorded videos, download materials, track progress, view certificates, and purchase new courses.

## Modules Involved

| Module | File | Usage in This Phase |
|--------|------|---------------------|
| Auth | `01-Auth-Module.md` | Login flow (OTP verify → JWT → redirect to dashboard) |
| Customers | `02-Customers-Module.md` | Profile view/update, lastLoginAt tracking |
| Courses | `03-Courses-Module.md` | Available courses listing, course detail for re-purchase |
| CoursePlans | `04-CoursePlans-Module.md` | Plan display for new purchases |
| Enrollments | `05-Enrollments-Module.md` | My enrollments, progress tracking |
| Batches | `08-Batches-Module.md` | My batch info (slot, trainer, meeting link) |
| Sessions | `09-Sessions-Module.md` | Upcoming sessions, join live, session history |
| RecordedVideos | `10-RecordedVideos-Module.md` | Video player, module list, continue watching |
| Materials | `11-Materials-Module.md` | Download materials per course |
| Certificates | `12-Certificates-Module.md` | View/download certificates |
| Notifications | `13-Notifications-Module.md` | Notification bell, history |

## Detailed Development Tasks

### 4.1 Frontend — Customer Portal Layout

| Component | Task | Details |
|-----------|------|---------|
| PortalLayout | Build layout | Sidebar with navigation + top header + main content |
| Sidebar | Build navigation | Links: Dashboard, My Courses, Available Courses, Certificates, Notifications, Profile |
| Header | Build header | Welcome message, notification bell with unread count, profile dropdown |
| MobileNav | Build mobile | Hamburger menu with slide-out navigation |

### 4.2 Frontend — Login Page (`/login`)

| Component | Task | Details |
|-----------|------|---------|
| LoginPage | Build page | Centered card — step 1: email input, step 2: OTP input |
| EmailStep | Build step | Email input with validation, "Send OTP" button |
| OTPStep | Build step | 6-digit OTP fields, auto-submit, countdown timer, resend link |
| RedirectAfterLogin | Build logic | Redirect to `/dashboard` on success |
| Loading States | Build states | Button spinner during send/verify |
| Error States | Build states | Invalid email toast, wrong OTP toast, expired OTP |

### 4.3 Frontend — Dashboard Page (`/dashboard`)

| Component | Task | Details |
|-----------|------|---------|
| WelcomeSection | Build section | "Welcome back, {name}" — last login time |
| CourseCards | Build grid | Cards: purchased courses count, active courses, completed courses |
| UpcomingSessions | Build widget | Next 3 upcoming live sessions across all courses — title, date/time, join button |
| ContinueWatching | Build widget | Resume last watched video with course name, video title, timestamp |
| RecentCertificates | Build widget | Latest certificate earned with download link |
| Notifications | Build widget | Recent unread notifications (last 5) |
| QuickActions | Build section | "Browse Courses", "My Certificates" buttons |

### 4.4 Frontend — My Courses Page (`/my-courses`)

| Component | Task | Details |
|-----------|------|---------|
| MyCoursesPage | Build page | List of all enrolled courses with progress and status |
| EnrollmentCard | Build card | Course image, title, plan name, trainer name, slot time, progress bar, status badge |
| ProgressBar | Build bar | Filled percentage bar with % label |
| StatusBadge | Build badge | Active (green), Completed (blue), Cancelled (gray) |
| Filter | Build tabs | All | Active | Completed |
| Empty State | Build state | "You haven't purchased any courses yet" → "Browse Courses" CTA |
| Loading State | Build state | Skeleton cards |

### 4.5 Frontend — Course Content Page (`/my-courses/:id`)

| Component | Task | Details |
|-----------|------|---------|
| CourseContentPage | Build page | Tabbed interface: Live Sessions, Recorded Videos, Materials |
| CourseInfoHeader | Build header | Course image, title, plan, trainer, batch info card |
| LiveSessionsTab | Build tab | Upcoming (join button) + Past sessions list |
| SessionCard | Build card | Title, trainer, date/time, meeting link (enabled 10 min before start) |
| JoinButton | Build button | Opens meeting link in new tab, enabled only during live window |
| RecordedVideosTab | Build tab | Accordion by module → video list with duration, watch status |
| VideoPlayer | Build player | Embedded video player (HTML5 or YouTube iframe) |
| VideoCard | Build card | Thumbnail placeholder, title, duration, watched checkmark |
| ContinueWatching | Build button | "Continue" — resume from last saved timestamp |
| MaterialsTab | Build tab | File list with download buttons |
| MaterialCard | Build card | File icon, title, type badge, download button |

### 4.6 Frontend — Available Courses Page (`/available-courses`)

| Component | Task | Details |
|-----------|------|---------|
| AvailableCoursesPage | Build page | Same layout as public course listing (reuse components) |
| CourseCard | Reuse | Add "Enroll Now" button |
| PlansModal | Build modal | Quick view of plans + "Buy Now" → Razorpay checkout |

### 4.7 Frontend — Certificates Page (`/dashboard/certificates`)

| Component | Task | Details |
|-----------|------|---------|
| CertificatesPage | Build page | Grid of certificate cards |
| CertificateCard | Build card | Thumbnail, course name, completion date, download PDF button |
| CertificatePreview | Build modal | Full certificate preview with download |
| Empty State | Build state | "Complete a course to earn your first certificate!" |
| Loading State | Build state | Skeleton card grid |

### 4.8 Frontend — Profile Page (`/dashboard/profile`)

| Component | Task | Details |
|-----------|------|---------|
| ProfilePage | Build page | View/edit profile form |
| ProfileForm | Build form | Name (editable), email (read-only), mobile (editable), city, state |
| SaveButton | Build button | Save changes → API call → success toast |
| Loading State | Build state | Form skeleton |
| Error State | Build state | Validation error messages |

### 4.9 Frontend — Notification Center (`/dashboard/notifications`)

| Component | Task | Details |
|-----------|------|---------|
| NotificationsPage | Build page | Paginated list of all notifications |
| NotificationItem | Build item | Icon by type, title, message, timestamp, read/unread indicator |
| MarkReadButton | Build button | Mark single or all as read |
| Empty State | Build state | "No notifications yet" |

### 4.10 Backend — Customer Portal APIs

| Module | Endpoint | Task |
|--------|----------|------|
| Auth | `POST /api/auth/verify-otp` | Return JWT + customer object for existing customers |
| Auth | `POST /api/auth/refresh` | Issue new access token from refresh cookie |
| Auth | `POST /api/auth/logout` | Clear refresh token cookie |
| Customers | `GET /api/customers/me` | Return current customer profile |
| Customers | `PATCH /api/customers/me` | Update profile fields |
| Enrollments | `GET /api/enrollments/my` | Return customer's enrollments with course info, trainer, batch |
| Enrollments | `GET /api/enrollments/:id` | Single enrollment detail |
| Batches | `GET /api/batches/my` | Customer's batch info across enrollments |
| Sessions | `GET /api/sessions/upcoming` | Upcoming sessions for customer's enrolled courses |
| Sessions | `GET /api/sessions/course/:courseId` | Sessions for a specific enrolled course |
| RecordedVideos | `GET /api/recorded-videos/course/:courseId` | Videos for enrolled course (access-gated) |
| RecordedVideos | `POST /api/recorded-videos/:id/progress` | Save watch progress |
| RecordedVideos | `GET /api/recorded-videos/continue-watching` | Last video per course |
| Materials | `GET /api/materials/course/:courseId` | Materials for enrolled course (access-gated) |
| Materials | `GET /api/materials/:id/download` | Presigned download URL |
| Certificates | `GET /api/certificates` | Customer's certificates |
| Certificates | `GET /api/certificates/:id` | Certificate detail |
| Certificates | `GET /api/certificates/:id/download` | Download certificate PDF |
| Notifications | `GET /api/notifications` | Customer's notification history |
| Notifications | `PATCH /api/notifications/:id/read` | Mark as read |

### 4.11 Backend — Access Control Guards

| Guard | Task | Details |
|-------|------|---------|
| JwtAuthGuard | Implement | Global guard — all customer routes require valid JWT |
| EnrollmentGuard | Implement | Check `req.user.id` has active/completed enrollment for requested `courseId` |
| ContentAccessGuard | Implement | Used on videos, materials, sessions — verify enrollment before serving content |

### 4.12 Backend — Continue Watching Service

| Task | Details |
|------|---------|
| Save progress | `POST /api/recorded-videos/:id/progress` — store `{ customerId, videoId, secondsWatched, completed }` |
| Get resume data | `GET /api/recorded-videos/continue-watching` — return latest video per enrollment course with timestamp |
| Storage | Redis for fast read/write, periodic DB sync for persistence |

### 4.13 Database — Migrations for Phase 4

| Table | Action |
|-------|--------|
| Customer | Add `lastLoginAt` update trigger on OTP verify |
| WatchProgress | Create if using DB (or use Redis with backup) |

## Deliverables

| Deliverable | Description |
|-------------|-------------|
| Email OTP Login | Full login flow with session management |
| Customer Dashboard | Overview with widgets (upcoming sessions, continue watching, recent certificates) |
| My Courses Page | Enrolled courses with progress bars and status |
| Course Content Page | Tabs — live sessions, recorded videos, materials |
| Video Player | Embedded player with progress tracking |
| Continue Watching | Resume from last position |
| Materials Download | File download with access control |
| Certificates Page | View and download certificates |
| Available Courses | Browse and purchase new courses from portal |
| Profile Page | View and edit profile |
| Notifications Center | View history with read/unread |

## Estimated Duration: 14–18 days
