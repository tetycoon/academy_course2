# Load Testing — k6

Load and soak tests for the Antony Online Course platform, targeting the
performance requirements in `Phase-07-Testing-Deployment.md` §7.3.2.

## Targets

| Test | Target | Script |
|------|--------|--------|
| Course list API | p95 < 500 ms | `k6/course-list.js` |
| Course detail API | p95 < 300 ms | `k6/course-detail.js` |
| OTP send | p95 < 2 s (async email) | `k6/otp-send.js` |
| Concurrent users | 500 simultaneous | `k6/course-list.js` stages |
| Soak (memory leaks) | 20 min at 300 VU | `k6/soak.js` |

## Prerequisites

1. Install [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/).
2. Start the API and its dependencies:

   ```bash
   pnpm docker:up
   pnpm --filter @antony/api prisma:migrate
   pnpm --filter @antony/api prisma:seed
   pnpm --filter @antony/api dev
   ```

3. Seed data must include published courses (the seed provides 8 courses).
   For the course-detail test set the slug via `COURSE_SLUG`.

## Running

```bash
# Course list — load test up to 500 concurrent users
k6 run infrastructure/load/k6/course-list.js

# Course detail
k6 run infrastructure/load/k6/course-detail.js

# OTP send
k6 run infrastructure/load/k6/otp-send.js

# Soak test
k6 run infrastructure/load/k6/soak.js

# Against a deployed environment
k6 run -e BASE_URL=https://staging.courseplatform.com infrastructure/load/k6/course-list.js
```

## Interpreting Results

k6 prints pass/fail for every threshold:

- `http_req_duration p(95)` — the response-time target (e.g. `<500`).
- `http_req_failed` — error ratio must stay below `1%`.
- Custom trends (`course_list_duration`, …) isolate the endpoint under test.

A failing threshold in CI/local means an optimization action must be logged in
`Devlopment and operation/reports/performance-report.md` before release.

## CI Integration

These scripts can be wired into GitHub Actions using
`grafana/k6-action@v0.3.1` — see `.github/workflows/load.yml` if present, or
add a manual trigger in the deploy workflow.
