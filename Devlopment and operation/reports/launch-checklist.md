# Launch Checklist

> Companion to Phase 7 §7.4.4. Every item must be **Done** and signed off before
> the production GO. Sign-off row = name + date + signature/initials.

## Environment & Infrastructure

| # | Item | Status | Signed off |
|---|------|--------|------------|
| 1 | All environment variables set in `.env.production` (no placeholders) | ☐ | |
| 2 | `.env` excluded from git, `.env.production.example` committed | ☐ | |
| 3 | SSL certificate valid (Let's Encrypt / Lightsail LB), HTTP → HTTPS redirect active | ☐ | |
| 4 | Domain DNS propagated (A record / CNAME) | ☐ | |
| 5 | Firewall open only on ports 22, 80, 443 | ☐ | |
| 6 | Docker compose prod stack starts and all services report `healthy` | ☐ | |
| 7 | API health endpoint returns `{"status":"healthy"}` | ☐ | |
| 8 | Nginx serves web and proxies `/api` with security headers + gzip | ☐ | |
| 9 | PostgreSQL 16 + Redis 7 volumes persisted | ☐ | |
| 10 | Postgres/Redis ports not exposed to the internet (internal network only) | ☐ | |

## Integrations

| # | Item | Status | Signed off |
|---|------|--------|------------|
| 11 | Razorpay LIVE keys configured, checkout opens in live mode | ☐ | |
| 12 | Razorpay webhook URL configured in Razorpay dashboard | ☐ | |
| 13 | Razorpay webhook signature verified (tested with tampered payload) | ☐ | |
| 14 | Email provider (SendGrid) domain verified, SMTP credentials set | ☐ | |
| 15 | Test email sent and received through the queue | ☐ | |
| 16 | WhatsApp Business account active, Twilio sandbox→production switched | ☐ | |
| 17 | OTP email + WhatsApp delivered and OTP login verified | ☐ | |

## Data & Migrations

| # | Item | Status | Signed off |
|---|------|--------|------------|
| 18 | `prisma migrate deploy` applied on production (all migrations) | ☐ | |
| 19 | `prisma migrate status` reports "up to date" | ☐ | |
| 20 | Admin user created (only; no sample courses in prod) | ☐ | |
| 21 | Daily backup cron configured (`infrastructure/scripts/backup.sh`) | ☐ | |
| 22 | Backup restore tested once against a scratch DB | ☐ | |
| 23 | Retention policy active (30 days) | ☐ | |

## Security

| # | Item | Status | Signed off |
|---|------|--------|------------|
| 24 | OTP brute-force lock tested (3 attempts → 5 min lock) | ☐ | |
| 25 | JWT access token expires in 15 min; refresh rotation verified | ☐ | |
| 26 | Helmet headers + CORS restricted to production origin | ☐ | |
| 27 | Rate limiting active on auth/public endpoints | ☐ | |
| 28 | File uploads type/size limited; `.exe`/large files rejected | ☐ | |
| 29 | No secrets in logs or responses (audited) | ☐ | |
| 30 | Swagger/Prisma Studio disabled in production | ☐ | |

## Monitoring & Ops

| # | Item | Status | Signed off |
|---|------|--------|------------|
| 31 | Uptime monitoring active (e.g. UptimeRobot) | ☐ | |
| 32 | Error tracking active (e.g. Sentry) or documented fallback | ☐ | |
| 33 | `monitor.sh` cron runs every 5 min | ☐ | |
| 34 | Deploy/rollback scripts tested on staging | ☐ | |
| 35 | CI/CD pipeline green on the release tag | ☐ | |

## Release Readiness

| # | Item | Status | Signed off |
|---|------|--------|------------|
| 36 | E2E suite green (auth, courses, payments, plans/customer-data) | ☐ | |
| 37 | Unit tests green with coverage gate passed | ☐ | |
| 38 | Full smoke test (visitor → OTP → payment → course → certificate) passed | ☐ | |
| 39 | Load test met targets (course list p95 < 500 ms, 500 concurrent) | ☐ | |
| 40 | UAT sign-off obtained (see `uat-plan.md`) | ☐ | |
| 41 | Stakeholder demo completed | ☐ | |

---

**Final GO decision:** ☐ GO  ☐ NO-GO
**Decision maker:** ____________ **Date:** ____________
