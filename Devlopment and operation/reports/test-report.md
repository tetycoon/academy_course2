# Test Report — Phase 7

> Status: **DRAFT** (results from the automated suite; manual UAT in progress)
> Run date: 2026-08-09 · Branch: `dev/v1`

## 1. Summary

| Suite | Files | Tests | Result |
|-------|------:|------:|--------|
| API unit tests (`pnpm test`) | 16 | 234 | ✅ 234/234 pass |
| API coverage (`pnpm test:cov`) | 16 | 234 | ✅ gate passed (55.32% stmts / 55.84% lines) |
| E2E tests (`pnpm test:e2e`) | 4 | 36 | ✅ 36/36 pass |

## 2. Coverage

Overall (unit): **55.32% statements · 55.84% lines · 47.01% functions · 43.17% branches**

Previously uncovered modules now covered:

| Module | Statements | Notes |
|--------|-----------:|-------|
| `analytics.service` | 97.5% | dashboard, revenue, enrollments, courses, customers, payments |
| `batches.service` | 98.6% | slot-conflict, assign, my-batches |
| `categories.service` | 100% | CRUD, duplicate slug, delete-with-courses |
| `certificates.service` | 98.6% | generate rules, send, revoke, download |
| `customers.service` | 100% | CRUD, profile, soft-delete |
| `enrollments.service` | 94.9% | progress, complete, assign trainer/batch |
| `materials.service` | 94.7% | create/type-detect, access control |
| `recorded-videos.service` | 98.3% | progress upsert, continue watching |
| `sessions.service` | 91.7% | upcoming window, remind, join |
| `uploads.controller` | 73.5% | image/file upload, no-file guard |

Controllers, guards, filters and interceptors are exercised by the E2E suite rather
than unit tests (per TESTING_RULES §12 / §10 exemptions).

## 3. E2E Coverage — Phase 7 Checklist Mapped

| Checklist area | E2E spec | Result |
|----------------|----------|--------|
| §7.2.1 Authentication | `auth.e2e-spec.ts` | ✅ OTP send/verify, wrong OTP 400, brute-force 429 lock, admin login, 401/403, refresh |
| §7.2.2 Courses | `courses.e2e-spec.ts` | ✅ CRUD, publish/archive visibility, search/filter/pagination, detail by slug, 404 |
| §7.2.3 CoursePlans | `plans-customer-data.e2e-spec.ts` | ✅ CRUD, duplicate 409, delete-with-enrollments blocked |
| §7.2.4 Payments | `payments.e2e-spec.ts` | ✅ create-order, invalid plan, invalid signature → FAILED, webhook capture |
| §7.2.9 Customer-data rule | `plans-customer-data.e2e-spec.ts` | ✅ no customer before payment, reuse on second purchase |

## 4. Defects Found & Fixed

| # | Severity | Description | Fix | Verified |
|---|----------|-------------|-----|----------|
| 1 | Medium | `CoursePlansService.remove` did not block deletion when enrollments exist | Added enrollment-count check → `BadRequestException`; 3 unit tests | ✅ |
| 2 | High | OTP verify endpoint vulnerable to brute force | Added `verifyAttempts`/`lockedUntil` on `OTPSession`, 3-attempt / 5-min lock, 429 on lock; unit + e2e tests | ✅ |

## 5. Open Items

- Manual UAT per `uat-plan.md` (sections 3–6) — pending stakeholder sign-off.
- Browser responsive testing (§7.3.3) — to be completed during UAT.
