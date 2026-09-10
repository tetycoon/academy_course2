# Project Progress

> **Last Updated:** 10 September 2026
>
> Session 26 was a full Stage 1 security hardening pass, assessed before any code changed. The headline
> finding: `TRUST_PROXY` existed in `main.ts` but in **no env template**, so behind Nginx every request was
> attributed to the proxy address — the entire internet shared one rate-limit bucket and every audit IP was
> wrong. Fixed by adding the variable to both templates plus a single authoritative `RequestClientInfoService`
> (which uses `req.ip`, never the client-supplied `req.ips[0]` the stock ThrottlerGuard keys on). Rate-limit
> counters moved to Redis with an in-memory fallback. Added layered brute-force protection
> (**IP+account → account → IP behaviour**) that protects *accounts* and only ever applies temporary,
> auto-expiring, auth-endpoint-only blocks to an address showing credential-stuffing spread — a single
> account failing behind a shared office IP can never block that IP, and there is a test asserting it.
> Added the missing session/refresh-reuse/protection audit events, persisted session IP + user agent, admin
> session and IP-block management (API + new `/admin/security` page), Origin checks on the cookie refresh
> route, CSP at the edge, scoped `client_max_body_size`, constant-time payment-signature comparison, a
> separate media-token key, and removed the dead `Admin.passwordHash/failedAttempts/lockedUntil` columns.
> **Correction to the Session 24 note below: that admin password lockout no longer exists** — admin login
> moved to email OTP and the password path was deleted with it. `pnpm audit` went 31 → 4 findings.
> 302/302 unit tests pass; migration applied and verified; live smoke tests confirm the throttler, abuse
> counters, Origin guard and admin-only guards.

> **Last Updated:** 03 September 2026
>
> Session 25 restored the local Docker dependencies (PostgreSQL, Redis, MailHog) and applied pending Prisma
> migrations, resolving dependency-related API 500s. The Axios client now uses a single shared refresh request so
> concurrent 401 retries cannot reuse a rotated refresh token and revoke the session. Failed refreshes clear the
> corresponding admin or customer Zustand session. Admin recorded-video updates now omit immutable `courseId` and
> an empty URL for private/R2-backed videos, preventing backend URL-validation failures. The web production build passed with a 4 GB Node heap.

> **Last Updated:** 02 September 2026
>
> Session 24 was a security-hardening pass. Admin login now has brute-force protection: 5 failed password
> attempts → 15-minute account lock (`lockedUntil`), with `failedAttempts`/`lockedUntil` columns added to the
> `Admin` model (new migration + regenerated Prisma client). The production API Dockerfile now runs as a
> non-root user (`appuser`) with `chown` before `CMD`. The shared config removed insecure fallback defaults
> for `JWT_SECRET`/`DATABASE_URL`/`REDIS_URL` (fail fast instead) and aligned `JWT_EXPIRES_IN` to `15m`. A dead
> `logger.warn` after an unconditional `throw` in the Razorpay webhook handler was fixed. `.gitignore` now
> covers `.env.development`, and the tracked dev env file is a placeholder template (no real secrets). Added a
> Security Guidelines section to `AGENTS.md`. Admin-lockout tests added (20 auth tests / 272 total pass); API
> build, web build, and lint all green. The inherited high + moderate `pnpm audit` findings (Puppeteer, Nest/Bull
> major upgrades) remain consciously deferred.

> **Last Updated:** 02 September 2026
>
> Session 23 added a dedicated verified customer-registration interest flow: the Home popup collects name,
> email, Indian mobile number, and a real published course or bundle selection. OTP completion creates or
> updates the customer and persists `CustomerRegistrationInterest` independently from Payment and Enrollment.
> **Register** remains on Home with no payment/order/enrollment; **Register & Continue** routes to the existing
> checkout, where Pay remains the only Razorpay trigger. Public bundles now exclude unpublished/deleted included
> courses and checkout rejects bundles without a valid purchasable course. The shared Modal input-focus regression
> was fixed by focusing only on modal open, not changing inline close callbacks. Prisma validate/generate, builds,
> lint, and relevant auth/payment/bundle tests passed; browser QA remains pending.

> **Last Updated:** 01 September 2026
> **Overall Progress:** 95%
>
> Session 22 refactored the API so course bundles now live inside the **courses** module: the standalone
> `course-bundles` module was folded into `apps/api/src/modules/courses/bundles/` (classes renamed
> `CourseBundlesService`/`CourseBundlesController` → `BundlesService`/`BundlesController`) and registered in
> `CoursesModule` — all `/bundles` route paths (public + admin) are byte-identical, so the web UI needed zero
> edits. Also merged the `redesign/3d-learning-experience` branch into `dev/v1` and pushed, and fixed the
> public bundle-list contract (returns a plain `CourseBundle[]`, not a paginated envelope). Verified with
> `tsc`, `nest build`, lint on changed files, the full API suite (259/259), and a live `GET /api/bundles` → 200
> returning the array the web expects from the running API on :4001.

> **Last Updated:** 26 August 2026
> **Overall Progress:** 95%
>
> Session 21 fixed a real hero-scroll performance bug (the video-scrub and WebGL render loops never paused once
> scrolled off-screen, stealing frame budget sitewide — now gated behind an `IntersectionObserver`), completely
> replaced the login page's 3D visual panel with a bold static gradient showcase (no WebGL, per explicit
> request), rebuilt the shared `OtpInput` with a full entrance/focus/digit-pop/backspace/paste/error-shake/
> success-collapse animation set (framer-motion, existing brand colors only), and fixed a genuine bug that
> surfaced from that work — the student portal login navigated away before the new OTP success animation could
> ever render. No live browser was available all session (Chrome extension never connected); every change is
> typecheck/lint/build-verified only, still not visually confirmed.

> **Last Updated:** 25 August 2026
> **Overall Progress:** 95%
>
> Session 20 fixed the purchased-course video-playback bug (relative `/uploads/...` paths resolved against the
> wrong origin), converted the portal shell to the same Flipkart-style top nav as admin (removing a duplicate
> Logout), merged CoursePlan admin UI into the Course module, and iterated heavily on the home hero and
> "Why us" section 3D — ending with a neural-constellation WebGL animation as the hero's primary visual and a
> second instance behind the "Why us" feature grid. No live browser was available all session; every change is
> typecheck/lint/build-verified only, not visually confirmed.

> **Last Updated:** 24 August 2026
> **Overall Progress:** 95%
>
> Session 19 added course-form recorded-video upload, no-forward playback and server-side progress checks,
> an all-recorded-video completion gate with automatic certificate issue/send, YouTube display embeds, and a
> learner Materials response-shape fix. Full browser QA with a real uploaded video remains pending.

> **Last Updated:** 22 August 2026
> **Overall Progress:** 94% ███████████████████░
>
> Session 17 delivered the complete **"Future Learning Universe"** frontend redesign on branch
> `redesign/3d-learning-experience`. Backend, database, API contracts and business logic untouched.

---

## Phase 1 — Requirement Confirmation [71%] ████████████░░░░░░░░

| Activity | Status | % |
|----------|--------|---|
| Business flow confirmation | ✅ Completed | 100% |
| Data model review | ✅ Completed | 100% |
| API contract review | ✅ Completed | 100% |
| Payment flow confirmation | ✅ Completed | 100% |
| Notification template confirmation | ✅ Completed | 100% |
| Third-party service setup | 🔶 Partial (Razorpay keys + Docker services done; SMTP auth / WhatsApp / cloud storage pending) | 50% |
| UI/UX wireframe review | 📋 Planned | 0% |

**Deliverables:** HLD.md, 14 Module MDs, 7 Phase MDs, Razorpay keys + Docker (postgres/redis/mailhog)

---

## Phase 2 — Public Landing Website [100%] ████████████████████

| Activity | Status | % |
|----------|--------|---|
| Course CRUD APIs | ✅ Completed | 100% |
| CoursePlan CRUD APIs | ✅ Completed | 100% |
| Trainer CRUD APIs | ✅ Completed | 100% |
| Auth OTP APIs | ✅ Completed | 100% |
| Home Page (Hero, Featured, Categories) | ✅ Completed | 100% |
| Course Listing Page (Search, Filter, Sort) | ✅ Completed | 100% |
| Course Detail Page (Syllabus, Plans, Trainer) | ✅ Completed | 100% |
| Enroll OTP Modal | ✅ Completed | 100% |
| Backend Service Unit Tests (Jest) | ✅ Completed | 100% |
| Admin Course Management UI | ✅ Completed | 100% |
| Admin Plan Management UI | ✅ Completed | 100% |
| Admin Trainer Management UI | ✅ Completed | 100% |
| Seed Data (Sample Courses) | ✅ Completed | 100% |

---

## Phase 3 — Admin Panel [100%] ████████████████████

| Activity | Status | % |
|----------|--------|---|
| Admin Layout (Sidebar, Header, DataTable) | ✅ Completed | 100% |
| Admin Dashboard (Stats, Charts) | ✅ Completed | 100% |
| Course Management UI | ✅ Completed | 100% |
| Customer Management UI | ✅ Completed | 100% |
| Enrollment Management UI | ✅ Completed | 100% |
| Trainer Management UI | ✅ Completed | 100% |
| Batch Management UI | ✅ Completed | 100% |
| Session Management UI | ✅ Completed | 100% |
| Video Management UI | ✅ Completed | 100% |
| Material Management UI | ✅ Completed | 100% |
| Certificate Management UI | ✅ Completed | 100% |
| Payment Management UI | ✅ Completed | 100% |
| Notification Log UI | ✅ Completed | 100% |
| Backend Admin APIs | ✅ Completed — categories, courses, plans, trainers, recorded-videos, customers, enrollments, payments, batches, sessions, materials, certificates, notifications, analytics, uploads | 100% |
| Auth Guard Implementation | ✅ Completed | 100% |
| File Upload Service | ✅ Completed | 100% |

---

## Phase 4 — Customer Portal [100%] ████████████████████

| Activity | Status | % |
|----------|--------|---|
| Portal Layout (Sidebar, Header, Mobile Nav) | ✅ Completed | 100% |
| Email OTP Login Page (send → verify → dashboard) | ✅ Completed | 100% |
| Dashboard (Stats, Upcoming Sessions, Continue Watching) | ✅ Completed | 100% |
| My Courses Page (Progress Bars, Status Filter) | ✅ Completed | 100% |
| Course Content Page (Videos / Live Sessions / Materials tabs) | ✅ Completed | 100% |
| Video Player + Watch Progress Saving | ✅ Completed | 100% |
| Continue Watching Service | ✅ Completed | 100% |
| Materials Download (Access-Gated) | ✅ Completed | 100% |
| Available Courses (Browse / Re-purchase) | ✅ Completed | 100% |
| Certificates Page (List + Download) | ✅ Completed | 100% |
| Profile Page (View/Edit) | ✅ Completed | 100% |
| Notifications Center (List + Mark Read) | ✅ Completed | 100% |
| Backend Portal APIs (auth/customers/enrollments/batches/sessions/videos/materials/certificates/notifications) | ✅ Completed | 100% |
| Access Control (EnrollmentGate + ownership-scoped queries) | ✅ Completed | 100% |
| WatchProgress Migration (customerId_videoId unique) | ✅ Completed | 100% |

---

## Phase 5 — Razorpay Integration [100%] ████████████████████

| Activity | Status | % |
|----------|--------|---|
| Razorpay SDK Setup | ✅ Completed | 100% |
| Order Creation API | ✅ Completed | 100% |
| Payment Verification API | ✅ Completed | 100% |
| Webhook Handler | ✅ Completed | 100% |
| Refund API | ✅ Completed | 100% |
| Invoice Generation API | ✅ Completed | 100% |
| Customer My Payments API | ✅ Completed | 100% |
| Checkout Page (OTP → Details → Pay) | ✅ Completed | 100% |
| Razorpay Checkout Integration | ✅ Completed | 100% |
| Payment Result Pages | ✅ Completed | 100% |
| Portal Payment History + Receipt UI | ✅ Completed | 100% |
| Backend Payment Unit Tests (Jest) | ✅ Completed | 100% |

---

## Phase 6 — Email & WhatsApp Automation [100%] ████████████████████

| Activity | Status | % |
|----------|--------|---|
| Redis Queue Setup (Bull) | ✅ Completed | 100% |
| Email Worker (SendGrid/MailHog) | ✅ Completed | 100% |
| WhatsApp Worker (Twilio) | ✅ Completed | 100% |
| Email Templates (9 templates) | ✅ Completed | 100% |
| WhatsApp Templates (8 messages) | ✅ Completed | 100% |
| Trigger Integrations (All Modules) | ✅ Completed | 100% |
| Notification History + Admin View | ✅ Completed | 100% |
| Frontend Notification UI | ✅ Completed | 100% |

---

## Phase 7 — Testing & Deployment [83%] ████████████████░░░░

| Activity | Status | % |
|----------|--------|---|
| E2E Test Flows (Visitor → Certificate) | ✅ Completed — 4 e2e suites / 36 tests (auth, courses, payments, plans+customer data) | 100% |
| Functional Testing (All Modules) | ✅ Completed — 16 suites / 245 unit tests; all 14 modules covered; Session 14 CRUD audit 120/120 pass | 100% |
| Security Testing (OWASP Top 10) | ✅ Completed — security-audit-report.md (A01–A10), OTP brute-force hardening (3 attempts / 5-min lock) | 100% |
| Performance Testing (Load Test) | ✅ Completed — k6 scripts (course-list/detail, otp-send, soak) + performance-report.md | 100% |
| Responsive Testing | 🔶 Partial — device matrix documented in UAT plan; manual pass pending | 50% |
| Production Environment Setup | 🔶 Partial — prod compose, Dockerfiles, .env.production.example, deploy/backup/restore/rollback/monitor scripts ready; server + SSL + domain + live monitoring pending | 60% |
| CI/CD Pipeline | ✅ Completed — GitHub Actions (quality + e2e) and deploy workflows, issue templates, bug-tracking process | 100% |
| UAT & Launch | 🔶 Partial — uat-plan.md + launch-checklist.md + reports ready; UAT execution + sign-off + launch pending | 50% |

---

## Legend

| Icon | Meaning |
|------|---------|
| ✅ Completed | Task finished and verified |
| 🏗️ In Progress | Currently being worked on |
| 📋 Planned | Documented but not started |
| ❌ Blocked | Waiting on dependency |

## Known Issues & Fixes (01 September 2026)

| Issue | Fix | Verified |
|-------|-----|----------|
| Public bundles list failed to load on the site at times — `GET /bundles` had both a paginated `{data, meta}` shape (web expects a plain `CourseBundle[]`) and at one point no API serving :4001 | Public `findAll` now returns a plain array (pagination kept for the admin list only), and the API server was restarted on :4001 from the rebuilt dist. As part of the same session the bundles code was folded into the courses module; the moving spec covers array shape, admin pagination, guards, publish/archive and integrity checks | ✅ tsc + `nest build` + API suite 259/259; live `GET /api/bundles` → 200 with a JSON array (matches `httpGet`/`unwrap` contract) |

## Known Issues & Fixes (15 Aug 2026)

| Issue | Fix | Verified |
|-------|-----|----------|
| Student portal login: OTP success animation never rendered — the page navigated away in the same tick the OTP verified | Two things fired an immediate redirect ahead of the new success animation: `useCustomerLogin`'s own `onSuccess` navigated straight away, and `PortalLogin`'s own already-authenticated-visitor redirect effect also fired the instant `customer` became truthy in the store. Removed the hook's eager `navigate()` (single caller) and added a `justLoggedInRef` guard so that effect steps aside for a login that just happened on the same page, letting the deliberate ~480ms-delayed `navigate()` own the transition | ⚠️ Logic/build-verified only — no live browser this session |
| Recorded video / course banner / trainer photo failed to load anywhere it was actually uploaded (played fine only for external URLs) | Root cause: the API returns uploads as relative paths (`/uploads/videos/...`); rendered directly as `src`, the browser resolved them against the **web** origin instead of the **API** origin. Added `resolveMediaUrl()` (`apps/web/src/lib/format.ts`) and applied it to every video/image/material `src`/`href` across the app (portal course content, course cards, course detail, checkout, trainers, admin materials) | ⚠️ Logic/build-verified only — no live browser this session to confirm the fix on-screen |
| Payment: "Could not create the order" (placeholder Razorpay keys in `.env` → 500) | Dev/test payment mode in Razorpay service: mock orders/payments when keys are placeholders; `POST /payments/test-complete`; frontend Checkout renders `TestPaymentCard` when keyId is `rzp_test_dummy` | ✅ create-order → 200 `rzp_test_dummy`; test-complete → captured + enrollment |
| OTP mail appeared to only work for free-enroll before login | Paid-checkout flow (`/auth/otp/send` → Mailhog → `/auth/otp/verify`) verified working for any email; combined with the payment + no-account fixes this is resolved | ✅ API verified |
| PortalLogin: cannot change email at OTP step | `otpStep` state; "Change email" resets otp/countdown/step; real error messages via `lib/api-error.ts` | ✅ |
| Every OTP login → "Invalid or expired OTP, or no account found for this email." | `verifyOtpAndLogin` now auto-creates the Customer on first successful OTP login (name from email) | ✅ fresh email login 200 |
| Admin Add Course form hidden top & bottom | `ui/Modal.tsx` body now `max-h-[90vh] overflow-y-auto` | ✅ |
| `antony_course_platform_test` DB was missing → e2e could not run | Created + `prisma migrate deploy` + seed; added `isTestMode` to Razorpay mocks | ✅ 237 unit + 36 e2e pass |
| Public certificate verification missing — `/certificates/verify/:certId` page + `GET /api/certificates/verify/:certId` returned 404 (documented but never built) | New public `certificates-verify.controller.ts` (`@Public()`, separate controller to bypass class-level ADMIN role) + service `verify()`; new `CertificateVerify.tsx` page + route | ✅ 200 (valid:false for REVOKED) / 404 unknown |
| Certificate email "Download" button linked to API base URL when no `certificateUrl` | `sendCertificate` builds `verifyUrl` (from `WEB_URL`); `certificate.html` renders verify button always, download only inside `{{#if certificateUrl}}`; WhatsApp template uses `{verifyUrl}` | ✅ Mailhog shows verify link, no broken download |
| IN_APP notifications stuck PENDING forever | `createInApp` sets `status: SENT` + `sentAt` (EMAIL/WHATSAPP still PENDING until worker runs) | ✅ new refund notification = SENT |
| `GET /api/recorded-videos/:id` documented but missing | Added controller route (`@Roles(CUSTOMER, ADMIN)` after `continue-watching`) + service `findOne()` with enrollment gate (admin/free skip) + watchProgress | ✅ enrolled 200 / paid 403 / free 200 / admin 200 / unknown 404 |
| project.yml route doc mismatches (`/notifications/admin`, `/recorded-videos` admin paths, `/enroll/:courseId`) | Corrected docs to actual routes | ✅ |
| "Your certificate is ready" notification repeated in portal | `generate()` no longer auto-dispatches the notification (admin "Send" is the single trigger); `send()` skips dispatch when already SENT; customer feed de-duplicates EMAIL+WHATSAPP same-event twins (`dedupeNotificationFeed`) | ✅ 6 rows → 2 in portal; re-send creates no new rows |
| Full CRUD audit (Session 14) | 120-assertion live-API audit of every module (create/list/get/update/delete + publish/archive/assign/send/refund/generate/revoke/verify + guards/scoping/integrity). **No app bugs found — 120/120 PASS.** All early failures were test-script path/data errors; verified legitimate guards: plan delete blocked by enrollments (400) + payments (FK Restrict), category delete blocked with courses (409), course soft-delete hides from admin+public, cert re-send idempotent, refund-twice 400 | ✅ 120/120; dev DB seed restored + cert CERT-WULM-Z1DC-JRT6 recreated |
| Certificates had no design (only manual external PDF URL upload) | Session 15: sample certificate design for all courses — A4-landscape HTML template (`templates/certificate/certificate.html`), `CertificateRenderService` (puppeteer-core + system Edge/Chrome), `GET /api/certificates/:id/preview` (inline PDF, `?download=1` attachment), revoked certs render a VOID stamp; portal cards show the real certificate preview + always-available Download; admin gets a Preview button. `puppeteer-core` v25 ESM-only → pinned to v22 (CJS) | ✅ 249 unit tests; live preview 200 valid A4-landscape PDF; customer own 200 / other 404 / anon 401 |

## Git / Branching

| Branch | Purpose | Latest |
|--------|---------|--------|
| `master` / `main` | Production baseline | — |
| `dev/v1` | Development branch (all phase work) | `fbd1908` (includes merged `redesign/3d-learning-experience` `b2b7a92`; pushed to origin) |
| `bugs/v1` | Bug-fix branch — Sessions 12–15 work (payment test-mode, OTP fixes, cert verify, dup-notification fix, CRUD audit, certificate sample design) | `83842db` (pushed to origin, tracking upstream) |
| `redesign/3d-learning-experience` | Session 17 — complete premium light-theme 3D frontend redesign (frontend only) | merged into `dev/v1` (`b2b7a92` → `fbd1908`) and pushed |

## Quick Stats

| Metric | Value |
|--------|-------|
| **Total Phases** | 7 |
| **Completed Phases** | 5 |
| **Active Phases** | 1 (Phase 7) |
| **Planned Phases** | 0 |
| **Module Files Created** | 14 / 14 |
| **Phase Files Created** | 7 / 7 |
| **API Endpoints Specified** | ~90 |
| **Database Tables Specified** | 14 |
| **Frontend Pages Specified** | ~25 |
| **Email Templates Specified** | 9 |
| **WhatsApp Templates Specified** | 8 |
| **Unit Tests** | 259 |
| **E2E Tests** | 36 |

---

## Session 17 — 22 August 2026 (Complete premium 3D redesign — "Future Learning Universe")

### Completed

| Area | Result | Verification |
|------|--------|--------------|
| Design system | tokens.css rebuilt on the mandated light palette (#2563EB/#7C3AED/#06B6D4/#EC4899), 10–32px radius scale, 3 elevation tiers + brand glows, glass and gradient systems; Tailwind brand ramp re-anchored so `brand-600 === #2563EB`; shared component layer in globals.css. | Build + lint green. |
| 3D architecture | Tiered capability model (high / medium / low). `Scene3D` paints a CSS static visual first, loads WebGL lazily behind it, cross-fades in; low tier keeps the static permanently. Procedural download-free geometry only. Scenes code-split so three.js never enters the initial bundle. | Build shows three.js isolated in its own lazily-fetched 898 kB chunk. |
| Public site | Header, Hero (3D learning universe with scroll recession), TrustStats, WhyUs, featured/new/popular grids, Categories, **new** LearningJourney path, Trainers, Testimonials, FAQ, CTA, light-theme Footer. | Typecheck, lint, build green. |
| Courses + Course Detail | Glass filter bar, debounced search, category chips, animated filtering, premium pagination; two-column detail hero with a scroll-driven 3D showcase, sticky sidebar and a mobile sticky enrol bar. | All existing query params and hooks preserved. |
| Auth + Checkout + Payments | Shared `AuthShell` with a calm 3D visual beside plain HTML forms; checkout kept 2D and trustworthy with an animated stepper and real totals on the pay button; payment results run the dot → circle → mark → particles sequence. | Razorpay wiring, OTP flow and redirects unchanged. |
| Learner portal | Learning command center — progress ring, count-up KPIs, live sessions, continue watching, achievements derived from real data, lesson timeline, LIVE pulse, card layout for payments on phones. | All portal hooks untouched. |
| Certificates | 3D reveal on a lit pedestal; Download / Verify / certificate ID all in HTML outside the canvas. Public verify page rebuilt on the same scene. | Existing PDF preview + `use-certificate-pdf` unchanged. |
| Admin | Clean and WebGL-free: gradient icon nav, KPI tiles, charts restyled on the new tokens (status palette validated for colour-vision separation), `table-shell`/`table-head`/`table-row` swept across all 11 pages, portal-rendered animated modals. | Lint + build green. |
| Performance | Route preloading made audience-scoped and idle-scheduled; Vite `manualChunks` split the vendors. **App code 486 kB → 47 kB.** | Build output verified. |
| Backend regression | No backend file touched. | **API suite 249/249 pass.** |

### Not verified this session

Browser visual QA could not be run — the Chrome extension was not connected, so no page was inspected at desktop / tablet / mobile widths and neither the WebGL scenes nor the reduced-motion fallbacks were confirmed rendering in a real browser. E2E was also not re-run (unchanged since Session 16).

---

## Session 22 — 01 September 2026 (Fold bundles into courses module; merge redesign into dev/v1)

### Completed

| Area | Result | Verification |
|------|--------|--------------|
| Bundles under courses | Moved the standalone `course-bundles` module into `apps/api/src/modules/courses/bundles/` — `bundles.controller.ts`, `bundles.service.ts`, `bundles.service.spec.ts`, `dto/` — and renamed `CourseBundlesService`/`CourseBundlesController` → `BundlesService`/`BundlesController`. Registered both in `CoursesModule`; removed `CourseBundlesModule` from `app.module.ts`; deleted the old module dir. Relative imports fixed for the new nesting (one extra `../`). | `tsc --noEmit` clean; my lint clean; bundle + payments suite 35/35. |
| API contract unchanged | All public `/bundles` and admin `/api/bundles/*` route paths, `@Public()`/admin guards, DTO validation, and the array-returning public `findAll` (plain `CourseBundle[]`, pagination kept on `adminFindAll`) preserved byte-for-byte. Web layer (`use-bundles`/Bundles/BundleGridSection/AdminBundles/BundleFormModal) untouched. | `GET /api/bundles` → 200; backend `nestjs/swagger` path unchanged. |
| Runtime | Rebuilt the API dist and restarted it on :4001 (was not serving → bundles failed to load). | Live `GET /api/bundles` → 200 with `data: []`, matching the `{success, data}` envelope `httpGet`/`unwrap()` turns into a `CourseBundle[]`. |
| Regression | Full API test suite green after the move + rename. | API suite 259/259 pass (17 suites). |
| Redesign merge | Merged local `redesign/3d-learning-experience` (`b2b7a92`) into `dev/v1`, pushed to origin. | Merge commit `fbd1908`. |

### Not verified this session

No live browser QA — verification was tsc/lint/build/test + a live `GET /api/bundles` against the running API. The pre-existing `certificates.service.ts` unused-var lint error (from the redesign merge, unrelated to this refactor) is noted but not fixed.

---

## Session 16 — 22 August 2026 (Frontend visual foundation and local development recovery)

### Completed

| Area | Result | Verification |
|------|--------|--------------|
| Premium 3D visual foundation | Added reusable light-theme design tokens, motion primitives, device-capability checks, reduced-motion support, 3D fallback support, scroll reveal, mouse parallax, card tilt, and a reusable Three.js/R3F canvas wrapper. | Web production build passed. |
| Public visual refresh | Updated the Home hero, course cards/list/detail, login screens, and portal layout styling while keeping existing APIs, hooks, stores, authentication, enrolment, payment, and business logic unchanged. | Web production build passed. |
| Hero media | Added the supplied laptop video as a desktop sticky, scroll-scrubbed hero visual; static CSS fallback is used for mobile and reduced-motion users. | Web production build passed. |
| Admin navigation | Replaced the admin sidebar layout with a Flipkart-inspired blue top header and horizontal navigation, preserving all existing admin routes. | Web production build passed. |
| First-navigation loading | Moved Suspense to the route outlet, enabled React Router transition support, and preloaded lazy route modules after app start so the persistent shell remains visible on first navigation. | Web production build passed. |
| Local API database connectivity | Moved the project PostgreSQL host port to `5435` because another local PostgreSQL container owned `5432`; updated local env files and development Compose mapping. | PostgreSQL healthy on `5435`; Nest/Prisma connected; `/api/health` returned `ok`. |

### Remaining redesign scope

The shared foundation is complete, but the full page-by-page 3D redesign described in the master prompt is still pending for checkout, payment result screens, learner dashboard, certificates, recorded videos, live sessions, and deeper admin content screens. Functional behaviour remains unchanged.

---

## Session 24 — 02 September 2026 (Security hardening: admin lockout, non-root containers, config hardening)

### Completed

| Area | Result | Verification |
|------|--------|--------------|
| Admin login brute-force protection | `adminLogin` now tracks consecutive failed attempts on the `Admin` row: 5 failures → 15-minute lock (`lockedUntil`, 429). Success resets the counter and clears any lock. Constants `ADMIN_MAX_LOGIN_ATTEMPTS`/`ADMIN_LOCK_MS` exported from `auth.service.ts`. | Admin-lockout unit tests added; auth suite 20/20, full API suite 272/272 pass. |
| Schema + migration | Added `failedAttempts Int @default(0)` and `lockedUntil DateTime?` to the `Admin` model; new migration `20260902030000_add_admin_lockout`; regenerated Prisma client. | `pnpm prisma generate` clean; API build green. |
| Non-root production container | `infrastructure/docker/api.Dockerfile` now creates `appuser`/`appgroup`, `chown -R appuser:appgroup /app`, and sets `USER appuser` before `CMD` (previously ran `dist/main.js` as root). | Dockerfile reviewed; no other stage depends on root. |
| Config hardening | `packages/config/src/index.ts` removed insecure fallback defaults: `JWT_SECRET`/`DATABASE_URL`/`REDIS_URL` are now `undefined` (fail-fast) instead of placeholder strings; `JWT_EXPIRES_IN` default aligned to `15m`. No code imports `@antony/config`, so blast radius is nil. | Grep confirms zero sources import `@antony/config`. |
| Webhook dead-code fix | In `payments.service.ts`, the `logger.warn("...not configured — skipping...")` after an unconditional `throw` was unreachable; moved the warn before the throw. | Payments suite 25/25 pass. |
| Secret management hygiene | `.gitignore` now covers `.env.development`; the tracked `apps/.../../.env.development` is now a placeholder template (no real secrets). `git ls-files` confirms `.env` / `.env.local` are untracked. | `git status` verified. |
| Documentation | Added a **Security Guidelines** section to `AGENTS.md` (secrets, brute-force constants, non-root containers, webhook HMAC, config rules). | — |

### Verified / Not verified this session

Verified: full API test suite (272/272, 17 suites), `nest build`, web production build, lint (exit 0). Admin lockout behavior covered by 4 focused tests (increment, lock trigger, locked 429, valid-login reset).

Not verified: no live browser/API interaction run this session (pure hardening pass). The inherited `pnpm audit` findings remain open: 1 high (Puppeteer's archive helper, no patched release) and 4 moderate (require coordinated Nest/Bull major upgrades) — consciously deferred to avoid forcing unplanned breaking upgrades. `.env` from earlier git history still needs key rotation at the providers if it was ever in scope of the repo.
