# Phase 2 — Public Landing Website

## Goal
Build the public-facing website accessible without login. Visitors can browse courses, view details, see pricing, explore trainer information, and initiate enrollment. This phase establishes the core frontend foundation and the course-related backend APIs.

## Modules Involved

| Module | File | Usage in This Phase |
|--------|------|---------------------|
| Auth | `01-Auth-Module.md` | OTP send/verify endpoints (minimal — used during enroll CTA) |
| Courses | `03-Courses-Module.md` | Full CRUD for admin, public read endpoints |
| CoursePlans | `04-CoursePlans-Module.md` | Plan listing per course, admin CRUD |
| Trainers | `07-Trainers-Module.md` | Trainer listing for course detail and landing page |
| RecordedVideos | `10-RecordedVideos-Module.md` | Free preview video support (isFree flag) |

## Detailed Development Tasks

### 2.1 Frontend — Landing Pages

#### 2.1.1 Home Page (`/`)

| Component | Task | Details |
|-----------|------|---------|
| Hero Banner | Build hero section | Full-width banner with headline, tagline, CTA button → /courses |
| Featured Courses | Build featured section | Horizontal scroll grid — max 8 courses marked featured |
| New Courses | Build new courses section | Latest 6 published courses by createdAt DESC |
| Popular Courses | Build popular courses section | Top 6 courses by enrollment count (backend computed) |
| Course Categories | Build category filter section | Category list with course count per category |
| Why Choose Us | Build static section | Icon + text grid — predefined benefits (e.g., Live Sessions, Expert Trainers, Certificates) |
| Trainer Highlights | Build trainer section | Trainer cards — image, name, specialization — max 6 |
| Testimonials | Build testimonial section | Carousel of testimonials (static data for MVP, DB-backed later) |
| FAQs | Build FAQ section | Accordion-style — static FAQ data |
| Contact Section | Build contact section | Email, phone, address — static |

#### 2.1.2 Course Listing Page (`/courses`)

| Component | Task | Details |
|-----------|------|---------|
| Course Grid | Build responsive grid | Display course cards with image, title, price range, duration |
| Search Bar | Build search | Debounced text search on course title, query param `?search=` |
| Category Filter | Build filter chips | Filter by category, query param `?category=` |
| Sort Dropdown | Build sort | Options: Newest, Popular, Price Low-High, Price High-Low |
| Pagination | Build pagination | Page numbers + prev/next, configurable per-page limit |
| Empty State | Build empty state | "No courses found" illustration when filters return 0 results |
| Loading State | Build skeleton | Skeleton grid cards while API loads |
| Course Card | Build card component | Image, title, trainer name, price badge, duration, category tag |

#### 2.1.3 Course Detail Page (`/courses/:slug`)

| Component | Task | Details |
|-----------|------|---------|
| Course Banner | Build banner | Full-width image with overlay — title, trainer, duration, category |
| Description Section | Build section | Rich text course description |
| Syllabus Accordion | Build syllabus viewer | Accordion per module → expand to show lessons with durations |
| Benefits List | Build benefits | Icon + text list of course benefits |
| Trainer Card | Build trainer profile | Image, name, qualification, experience, specialization, bio |
| Plan Cards | Build pricing cards | Side-by-side cards — plan name, price (₹), features checkmarks, duration badge |
| Enroll Now CTA | Build enroll button | Opens OTP modal (if not logged in) or redirects to checkout (if logged in) |
| Free Preview Video | Build video preview | If course has isFree=true video, show embedded player |

#### 2.1.4 Enrollment Initiation (OTP Modal)

| Component | Task | Details |
|-----------|------|---------|
| Enroll OTP Modal | Build modal | Step 1: Email input → Send OTP button → Step 2: 6-digit OTP input → Verify |
| Email Input | Build field | Email validation, error message for invalid format |
| Send OTP Button | Build button | Disabled state during API call, 30s resend cooldown |
| OTP Input | Build 6-digit field | Auto-focus next digit on input, paste support |
| OTP Timer | Build countdown | 5-minute countdown, auto-expire UI |
| Verify Button | Build button | Loading spinner, error toast on invalid OTP |
| isNewCustomer Handling | Build conditional | If isNewCustomer → redirect to Customer Details Form → then Razorpay |
| Returning Customer | Build redirect | If existing customer → issue JWT → redirect to /dashboard |

#### 2.1.5 Course Detail Page — All States

| State | Implementation |
|-------|---------------|
| **Loading** | Skeleton: banner placeholder, text lines, plan card placeholders |
| **Error** | Error state: "Could not load course" with retry button |
| **Not Found** | 404: "Course not found" with link to /courses |
| **Draft Course** | 404 for non-admin visitors (backend returns 404 for draft) |
| **Zero Plans** | "Pricing coming soon" message — Enroll button disabled |
| **Single Plan** | Single card centered, no comparison layout |
| **Multiple Plans** | 2-3 cards side-by-side, highlight recommended plan |

### 2.2 Frontend — Shared Components Built

| Component | Task | Details |
|-----------|------|---------|
| Button | Build reusable | Variants: primary, secondary, outline, ghost; Sizes: sm, md, lg; Loading spinner |
| Input | Build reusable | Label, error message, icon slot, password toggle |
| Loading Spinner | Build reusable | Centered spinner, sizes: sm, md, lg |
| Skeleton | Build reusable | Rectangle, circle, text line variants; animated pulse |
| ErrorBoundary | Build reusable | Catches React errors, shows fallback UI with retry |
| SEO Head | Build reusable | Meta title, description, OG tags per page |
| Header | Build navigation | Logo, nav links (Home, Courses), login/logout button |
| Footer | Build footer | Links, social icons, copyright |
| Toast | Build notification | Success, error, info variants; auto-dismiss |

### 2.3 Backend — Course APIs

#### 2.3.1 Course CRUD (Admin)

| Task | Details |
|------|---------|
| `POST /api/courses` | Create course — title, slug (auto-generated), description, banner URL, duration, syllabus JSON, benefits JSON |
| `GET /api/courses` | Admin list all courses (including drafts) — paginated |
| `GET /api/courses/:id` | Admin get single course |
| `PATCH /api/courses/:id` | Update course fields |
| `DELETE /api/courses/:id` | Soft delete (set deletedAt) |
| `PATCH /api/courses/:id/publish` | Toggle draft/published/archived |

#### 2.3.2 Course Public APIs

| Task | Details |
|------|---------|
| `GET /api/courses` | Public — only published, with search/filter/sort/pagination |
| `GET /api/courses/featured` | Featured courses (max 8) |
| `GET /api/courses/popular` | Top 6 by enrollment count |
| `GET /api/courses/new` | Latest 6 courses |
| `GET /api/courses/:slug` | Public — single course detail with plans, trainer info |

#### 2.3.3 CoursePlan CRUD (Admin)

| Task | Details |
|------|---------|
| `POST /api/courses/:courseId/plans` | Create plan — name, price, duration, features JSON, validity, certAvailable |
| `GET /api/courses/:courseId/plans` | List plans for course |
| `PATCH /api/plans/:id` | Update plan |
| `DELETE /api/plans/:id` | Delete plan (if no enrollments) |

#### 2.3.4 Trainer APIs

| Task | Details |
|------|---------|
| `POST /api/trainers` | Create trainer — name, qualification, experience, specialization, bio, image |
| `GET /api/trainers` | List all trainers |
| `GET /api/trainers/:id` | Single trainer detail |

#### 2.3.5 Auth APIs (Minimal — Step 1 of Enrollment)

| Task | Details |
|------|---------|
| `POST /api/auth/send-otp` | Accept email, generate OTP, hash, store in OTPSession, send email |
| `POST /api/auth/verify-otp` | Accept email + OTP, verify hash, return isNewCustomer + JWT if existing |

### 2.4 Backend — Services & Logic

| Service | Task | Details |
|---------|------|---------|
| CoursesService | `findAll` | Complex query: published only, text search on title, category filter, sort (newest/popular/price), pagination with total count |
| CoursesService | `findBySlug` | Include plans, trainer info — 404 if draft or deleted |
| CoursesService | `findFeatured` | Up to 8 courses, ordered by custom `featuredOrder` or createdAt |
| CoursesService | `findPopular` | Order by enrollment count DESC, limit 6 |
| CoursesService | `create` | Auto-generate slug from title (ensure uniqueness with suffix if needed) |
| CoursePlansService | CRUD | Standard create/read/update/delete with course validation |
| TrainersService | CRUD | CRUD with image upload support |
| AuthService | `sendOtp` | Generate 6-digit numeric OTP, bcrypt hash, insert OTPSession with 5-min expiry, send via email |
| AuthService | `verifyOtp` | Find latest unverified OTPSession for email, compare hash, mark verified, check Customer table |

### 2.5 Database — Migrations for Phase 2

| Table | Action |
|-------|--------|
| Course | Create with all fields, indexes on status, slug, createdAt |
| CoursePlan | Create with all fields, unique constraint on [courseId, planName] |
| Trainer | Create with all fields |
| OTPSession | Create with indexes on email, expiresAt |
| Customer | Schema ready but no data inserted until Phase 5 |

### 2.6 Testing

| Area | Tests |
|------|-------|
| Course API | Create, read, update, delete, publish, unpublish, search, filter, sort, pagination |
| CoursePlan API | CRUD, unique constraint, delete protection |
| Trainer API | CRUD |
| Auth API | OTP send, OTP verify, invalid OTP, expired OTP, resend cooldown |
| Frontend | Home page renders, course list loads, course detail loads, OTP modal flow |
| Responsive | Mobile, tablet, desktop breakpoints for all landing pages |

## Deliverables

| Deliverable | Description |
|-------------|-------------|
| Landing Home Page | Fully responsive with all sections |
| Course Listing Page | With search, filters, sort, pagination |
| Course Detail Page | With plans, trainer, syllabus, enroll CTA |
| OTP Enrollment Modal | Collect email → verify → detect new/returning customer |
| Admin Course Management | Create/edit/publish courses and plans |
| Admin Trainer Management | Add/edit trainers |
| Seed Data | 2-3 sample courses with plans and 2 trainers for development |

## Estimated Duration: 10–14 days
