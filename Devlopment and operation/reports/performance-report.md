# Performance Report — Phase 7

> Status: **DRAFT — baseline established; full load run pending k6 on staging**
> Date: 2026-08-09 · Tool: k6 (scripts in `infrastructure/load/k6/`)

## 1. Targets (Phase 7 §7.3.2)

| Endpoint / flow | Target | Script |
|-----------------|--------|--------|
| Course list API | p95 < 500 ms | `course-list.js` |
| Course detail API | p95 < 300 ms | `course-detail.js` |
| OTP send | p95 < 2 s | `otp-send.js` |
| Payment verify | < 3 s | covered in e2e, load pending |
| Dashboard load | < 2 s | frontend, measure in UAT |
| Video page load | < 3 s | frontend, measure in UAT |
| Concurrent users | 500 simultaneous | `course-list.js` stages |

## 2. Baseline (local / CI)

Automated functional timing is captured by the E2E suite; response-time
thresholds are enforced by the k6 scripts when run. Baseline to be recorded
below after the first load run.

| Test | VU peak | p50 | p95 | p99 | Errors | Result |
|------|--------:|----:|----:|----:|-------:|--------|
| Course list (500 VU) | 500 | — | — | — | — | pending |
| Course detail (500 VU) | 500 | — | — | — | — | pending |
| OTP send (50 VU) | 50 | — | — | — | — | pending |
| Soak (300 VU / 20 min) | 300 | — | — | — | — | pending |

## 3. Optimisation Actions

| # | Action | Status | Target |
|---|--------|--------|--------|
| 1 | Prisma query `select`/`include` limiting on course detail (only needed fields + plans) | ✅ done in service | < 300 ms |
| 2 | Pagination on all list endpoints (`page`/`pageSize`) | ✅ done | bounded response |
| 3 | Index on `enrollment.enrolledAt`, `payment.status` for analytics | ✅ in schema (verify) | dashboard < 2 s |
| 4 | Async notification queue (Bull + Redis) for OTP/email/WhatsApp | ✅ done | OTP < 2 s |
| 5 | Nginx static caching + gzip | ✅ config present | video page < 3 s |

## 4. How to Re-run

```bash
k6 run -e BASE_URL=http://localhost:4000 infrastructure/load/k6/course-list.js
k6 run -e BASE_URL=http://localhost:4000 infrastructure/load/k6/course-detail.js
k6 run -e BASE_URL=http://localhost:4000 infrastructure/load/k6/otp-send.js
```

See `infrastructure/load/README.md` for full instructions.

## 5. Sign-off

**Load run performed by:** ____________ · **Date:** ____________ · **Meets targets:** ☐
