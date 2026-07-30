# Phase 7 — Testing & Deployment

## Goal
Complete end-to-end testing of the entire platform, fix all issues, harden security, optimize performance, and deploy to production. This phase covers the complete flow from landing page to payment, customer creation, course unlock, learning, certificate delivery, and notifications.

## Modules Involved

| Module | File | Usage in This Phase |
|--------|------|---------------------|
| All modules | `01-Auth-Module.md` through `14-Analytics-Module.md` | Full integration testing |
| Full system | `Devlopment and operation/HLD.md` | Validate against HLD requirements |

## Detailed Tasks

### 7.1 End-to-End Test Flows

#### 7.1.1 Complete Visitor → Customer Flow

| Step | Test | Expected Result |
|------|------|-----------------|
| 1 | Visitor opens landing page | Home page loads with hero, featured courses, categories |
| 2 | Visitor browses course list | Published courses shown, search/filter work |
| 3 | Visitor views course detail | Banner, description, syllabus, plans, trainer shown |
| 4 | Visitor clicks Enroll Now | OTP modal opens |
| 5 | Visitor enters email | OTP sent to email |
| 6 | Visitor enters wrong OTP | Error toast, can retry |
| 7 | Visitor enters correct OTP | Proceeds to details form (first-time) or redirects (existing) |
| 8 | First-time: fills name, mobile, city, state | Form validates, proceeds to payment |
| 9 | Razorpay checkout opens | Correct amount shown |
| 10 | Customer completes payment | Success page with enrollment details |
| 11 | Customer redirected to My Courses | New course shown with progress 0% |
| 12 | Customer receives email | Payment confirmation + enrollment confirmation |
| 13 | Customer receives WhatsApp | Payment + enrollment messages |
| 14 | Admin views customer | Customer appears in admin customer list |
| 15 | Admin views payment | Payment record with order ID, payment ID, amount, status=captured |

#### 7.1.2 Returning Customer Flow

| Step | Test | Expected Result |
|------|------|-----------------|
| 1 | Returning customer opens login | Email OTP sent |
| 2 | Customer verifies OTP | Redirected to dashboard |
| 3 | Dashboard shows purchased courses | Previous courses listed with progress |
| 4 | Customer browses available courses | Course grid with new/additional courses |
| 5 | Customer selects new course + plan | Razorpay checkout (no OTP needed) |
| 6 | Payment completes | New enrollment created, course unlocked |

#### 7.1.3 Learning Flow

| Step | Test | Expected Result |
|------|------|-----------------|
| 1 | Customer opens course content | Tabs: Live Sessions, Recorded Videos, Materials |
| 2 | Customer watches video | Progress tracked, resume works |
| 3 | Customer completes all modules | Progress updates |
| 4 | Admin marks course complete | Enrollment status = completed |
| 5 | Certificate generated | Certificate appears in customer portal |
| 6 | Certificate email sent | PDF attachment received |
| 7 | Public verification | Certificate ID shows valid details |

#### 7.1.4 Admin Management Flow

| Step | Test | Expected Result |
|------|------|-----------------|
| 1 | Admin creates course | Course appears (draft) |
| 2 | Admin adds plans | Plans visible on course detail |
| 3 | Admin publishes course | Course visible on landing page |
| 4 | Admin views paid customers | Only paid customers shown |
| 5 | Admin assigns trainer | Notification sent to customer |
| 6 | Admin assigns batch/slot | Slot info visible to customer |
| 7 | Admin schedules live session | Session appears in upcoming |
| 8 | Admin sends reminder | Customer receives email + WhatsApp |
| 9 | Admin views analytics | Dashboard stats correct |

### 7.2 Functional Testing Checklist

#### 7.2.1 Authentication

| Test | Expected |
|------|----------|
| OTP send with invalid email | 400 validation error |
| OTP send with valid email | 200, OTP email sent |
| OTP verify with wrong OTP | 400 error, can retry |
| OTP verify with expired OTP | 410 Gone, request new OTP |
| OTP verify with correct OTP | 200, JWT returned |
| Access protected route without JWT | 401 Unauthorized |
| Access admin route as customer | 403 Forbidden |
| Refresh token works | New access token issued |
| Logout clears session | Refresh token invalidated |

#### 7.2.2 Courses

| Test | Expected |
|------|----------|
| Create course with all fields | 201, course created |
| Create course without title | 400 validation error |
| Update course | 200, fields updated |
| Delete course | 200, deletedAt set |
| Publish course | Visible on public API |
| Unpublish course | Hidden from public API |
| List published courses | Only status=published returned |
| Search by title | Matching results |
| Filter by category | Filtered results |
| Sort by price | Correct order |
| Pagination | Correct page/limit |
| Course detail by slug | Full course with plans |
| Course detail by invalid slug | 404 |

#### 7.2.3 CoursePlans

| Test | Expected |
|------|----------|
| Create plan | 201, linked to course |
| Create duplicate plan name | 409 Conflict |
| Delete plan with enrollments | 400, blocked |
| Update plan price | 200, updated |
| List plans for course | Ordered by price ASC |

#### 7.2.4 Payments

| Test | Expected |
|------|----------|
| Create order with valid course+plan | 200, orderId returned |
| Create order with invalid plan | 400 error |
| Verify with valid signature | 200, customer + enrollment created |
| Verify with invalid signature | 400, payment status=failed |
| Refund captured payment | 200, status=refunded, enrollment=cancelled |
| Refund already refunded payment | 400 error |
| Webhook payment.captured | Status updated |
| Webhook payment.failed | Status updated |

#### 7.2.5 Enrollments

| Test | Expected |
|------|----------|
| Enrollment created after payment | status=active, progress=0 |
| List customer's enrollments | Only own enrollments |
| List all enrollments (admin) | All enrollments with filters |
| Assign trainer | Trainer linked, notification sent |
| Assign batch | Batch linked, slot info available |
| Update progress | 0-100 range validated |
| Mark complete | status=completed, completedAt set |

#### 7.2.6 Sessions

| Test | Expected |
|------|----------|
| Create session | 201, status=scheduled |
| List upcoming for customer | Only enrolled course sessions |
| Join session before 10 min window | Join disabled |
| Join session during live window | Join enabled, link opens |
| Session reminder cron | Queued for sessions starting in 1h |

#### 7.2.7 Certificates

| Test | Expected |
|------|----------|
| Generate for completed enrollment | 201, unique certId |
| Generate for active enrollment | 400 enrollment not completed |
| Public verify valid cert | Green check, details shown |
| Public verify invalid certId | 404 not found |
| Public verify revoked cert | Shows revoked status |
| Download certificate PDF | PDF file returned |

#### 7.2.8 Notifications

| Test | Expected |
|------|----------|
| OTP email sent | Delivered to MailHog/SendGrid |
| Payment email + WhatsApp | Both delivered |
| Session reminder | Sent 1 hour before |
| Certificate email with PDF | PDF attached |
| New course launch to all customers | All existing customers notified |

#### 7.2.9 Customer Data Rule (Critical)

| Test | Expected |
|------|----------|
| Visitor browses courses | No Customer record created |
| Visitor enters OTP but doesn't pay | No Customer record created |
| Visitor pays successfully | Customer record created |
| Same email pays for another course | Existing customer reused (no duplicate) |
| Admin sees only paid customers | Unpaid visitors never appear |

### 7.3 Non-Functional Testing

#### 7.3.1 Security Testing

| Test | Details |
|------|---------|
| HTTPS enforcement | All traffic over TLS |
| JWT token expiration | Access token expires in 15 min |
| OTP brute force | Rate limited — max 3 attempts per email per 5 min |
| SQL injection | Prisma parameterized queries — test with malicious inputs |
| XSS | Helmet CSP headers — test with script injection in course title |
| CSRF | SameSite cookies — test cross-origin requests |
| Razorpay signature | HMAC verify — test with tampered signature |
| File upload | Type check, size limit — test with .exe, large files |
| API rate limiting | 100 req/min per IP on public endpoints |
| Environment variables | No secrets in code, .env excluded from git |

#### 7.3.2 Performance Testing

| Test | Target | Method |
|------|--------|--------|
| Course list API | < 500ms for 1000 courses | Query optimization, indexing |
| Course detail API | < 300ms | Include limiting, select only needed fields |
| OTP send | < 2s (includes email delivery) | Async queue |
| Payment verify | < 3s (includes DB transaction) | Optimized transaction |
| Dashboard load | < 2s | Lazy loading, code splitting |
| Video page load | < 3s | Lazy video player, skeleton |
| Concurrent users | 500 simultaneous | Load testing with k6/Artillery |

#### 7.3.3 Responsive Testing

| Breakpoint | Devices | Test Pages |
|------------|---------|------------|
| 320-480px | Mobile phones | Home, course list, course detail, checkout, dashboard, admin |
| 481-768px | Tablets | All pages |
| 769-1024px | Small laptops | All pages |
| 1025+px | Desktop | All pages |

### 7.4 Deployment

#### 7.4.1 Production Environment Setup

| Task | Details |
|------|---------|
| Choose hosting | AWS Lightsail / DigitalOcean Droplet / VPS (4GB RAM, 2 vCPU min) |
| Domain setup | Configure domain with DNS A record pointing to server IP |
| SSL certificate | Let's Encrypt via Certbot or Nginx Proxy Manager |
| PostgreSQL | Deploy PostgreSQL 16 with daily backups |
| Redis | Deploy Redis 7 with persistence |
| Environment variables | Set all production env vars (DB URL, Redis URL, Razorpay keys, email/WhatsApp API keys) |
| Docker compose | Deploy using `docker-compose.prod.yml` |
| Nginx | Configure reverse proxy, SSL, static file caching, gzip |
| Monitoring | Set up uptime monitoring (UptimeRobot) and error tracking (Sentry) |

```yaml
# docker-compose.prod.yml structure
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    volumes: [postgres_data:/var/lib/postgresql/data]
    env_file: .env.production
    restart: always

  redis:
    image: redis:7-alpine
    volumes: [redis_data:/data]
    restart: always

  api:
    build:
      context: ../..
      dockerfile: infrastructure/docker/api.Dockerfile
    env_file: .env.production
    depends_on: [postgres, redis]
    restart: always

  web:
    build:
      context: ../..
      dockerfile: infrastructure/docker/web.Dockerfile
    env_file: .env.production
    restart: always

  nginx:
    image: nginx:alpine
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/nginx/ssl
    ports: [80:80, 443:443]
    depends_on: [api, web]
    restart: always
```

#### 7.4.2 CI/CD Pipeline

| Stage | Task | Tool |
|-------|------|------|
| Lint | Run ESLint on all packages | GitHub Actions |
| Typecheck | Run TypeScript compilation check | GitHub Actions |
| Test | Run unit + integration tests | GitHub Actions |
| Build | Build all packages | GitHub Actions |
| Docker | Build and push Docker images | GitHub Actions → Docker Hub/GHCR |
| Deploy | SSH into server, pull images, restart | GitHub Actions / Watchtower |

#### 7.4.3 Database Migration

| Task | Details |
|------|---------|
| Generate migration | `npx prisma migrate dev --name init` on staging |
| Apply to production | `npx prisma migrate deploy` on production |
| Seed production data | Admin user creation only (no sample courses) |
| Backup strategy | Daily pg_dump to cloud storage, 30-day retention |

#### 7.4.4 Launch Checklist

| Item | Check |
|------|-------|
| All environment variables set | Done |
| SSL certificate valid | Done |
| Domain DNS propagated | Done |
| Razorpay webhook URL configured | Done |
| Email provider verified (sender domain) | Done |
| WhatsApp business account active | Done |
| Cloud storage bucket configured | Done |
| Database migrated | Done |
| Admin user created | Done |
| Monitoring active | Done |
| Error tracking active | Done |
| Backup cron job configured | Done |
| Smoke test (full flow) | Done |

### 7.5 Bug Tracking

| Task | Details |
|------|---------|
| Create issue tracker | GitHub Issues / Linear |
| Label issues | `bug`, `critical`, `enhancement`, `phase-2` through `phase-6` |
| Priority matrix | Critical (blocks launch) → High (major feature broken) → Medium (minor issue) → Low (cosmetic) |
| Fix process | Bug reported → triaged → assigned → fixed → PR → tested → merged → deployed |

### 7.6 User Acceptance Testing (UAT)

| Test Group | Test Focus | Duration |
|------------|------------|----------|
| Internal QA | Full end-to-end flows, edge cases | 3 days |
| Stakeholder demo | Business flow walkthrough, sign-off | 1 day |
| Beta customers | Real usage, bug reports, feedback | 5 days |
| Production launch | Public availability | GO |

## Deliverables

| Deliverable | Description |
|-------------|-------------|
| Test Report | All flows tested, bugs documented, fixed, verified |
| Security Audit Report | OWASP top 10 check, vulnerability scan |
| Performance Report | Load test results, optimization actions |
| Production Server | Fully configured with Docker, Nginx, SSL |
| CI/CD Pipeline | Automated build, test, deploy |
| Database Backup | Configured daily backup with retention |
| Monitoring | Uptime monitoring + error tracking active |
| Launch Checklist | All items verified and signed off |
| UAT Sign-off | Stakeholder acceptance |
| Production Live | Platform accessible at production URL |

## Estimated Duration: 10–14 days
