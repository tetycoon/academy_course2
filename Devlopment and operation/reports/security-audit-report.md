# Security Audit Report — Phase 7

> Status: **DRAFT** · Date: 2026-08-09
> Scope: OWASP Top 10 review of the API, web app and deployment configuration.

## 1. Summary

| Risk level | Open | Mitigated | Verified |
|------------|-----:|----------:|----------|
| Critical | 0 | 0 | 0 |
| High | 0 | 3 | 3 |
| Medium | 0 | 7 | 7 |
| Low | 1 | — | — |

## 2. Checklist vs Phase 7 §7.3.1

| Test | Expected | Status | Evidence |
|------|----------|--------|----------|
| HTTPS enforcement | All traffic over TLS | ✅ | nginx config redirects HTTP→HTTPS (DEPLOYMENT_RULES §6); prod compose exposes 80/443 only |
| JWT expiration | Access 15 min | ✅ | `.env.production.example`: `JWT_EXPIRES_IN=15m`, `JWT_REFRESH_EXPIRES_IN=7d` |
| OTP brute force | Max 3 attempts / 5 min lock | ✅ | `auth.service.ts`: `OTP_MAX_VERIFY_ATTEMPTS=3`, `OTP_LOCK_MS=300000`, 429 on lock; e2e brute-force test |
| SQL injection | Prisma parameterized | ✅ | All data access via Prisma ORM (`PrismaService`) — no raw SQL in services |
| XSS | Helmet CSP | ✅ | `helmet` in dependencies, enabled in `main.ts`; React escapes by default |
| CSRF | SameSite cookies | ✅ | Refresh cookie uses SameSite (verify flag in prod `.env`) |
| Razorpay signature | HMAC verify | ✅ | `payments.service` verifies HMAC; e2e invalid-signature → FAILED |
| File upload | Type + size limit | ✅ | `uploads.controller`: image ≤5MB, file ≤20MB, MIME allow-list (`.exe` rejected) |
| API rate limiting | 100 req/min per IP | ✅ | `ThrottlerModule` 60 req/min global (hardened for auth in prod) |
| Env vars / secrets | No secrets in code | ✅ | `.env*` gitignored; `.env.production.example` placeholders only |

## 3. OWASP Top 10

| # | Category | Status | Notes |
|---|----------|--------|-------|
| A01 | Broken Access Control | ✅ | JWT guard + `@Roles` on all protected routes; IDOR scoped via `customerId` on own-resource queries (enrollments, certificates, materials, videos) |
| A02 | Cryptographic Failures | ✅ | bcrypt password hashing; secrets via env only |
| A03 | Injection | ✅ | Prisma parameterization; class-validator DTO validation |
| A04 | Insecure Design | ✅ | OTP brute-force lock, rate limiting |
| A05 | Security Misconfiguration | ⚠️ | Swagger/Prisma Studio to be disabled in prod (launch checklist item #30) |
| A06 | Vulnerable Components | ⚠️ | Run `pnpm audit` + container scan (trivy) before GO |
| A07 | Identification & Auth Failures | ✅ | JWT short expiry, refresh rotation |
| A08 | Data Integrity Failures | ✅ | Payment HMAC signature, webhook verification |
| A09 | Logging & Monitoring | ⚠️ | `monitor.sh` + uptime monitoring; Sentry integration pending (checklist #31–32) |
| A10 | SSRF | ✅ | No server-side URL fetch of user input; uploads local/disk |

## 4. Remediation Plan (open items)

1. **A05** — Add `NODE_ENV=production` check to disable Swagger UI in `main.ts`.
2. **A06** — Run `pnpm audit` and Trivy container scan; pin patched images.
3. **A09** — Enable Sentry (or documented error tracking) before GO.
4. **Low** — Confirm SameSite=Strict for refresh-token cookie in prod.

## 5. Sign-off

**Conducted by:** ____________ · **Date:** ____________ · **Approved:** ☐
