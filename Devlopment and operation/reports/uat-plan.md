# User Acceptance Testing (UAT) Plan

> Companion to Phase 7 §7.6. Groups, test focus and duration as defined in the
> phase spec. This plan is executed against a staging environment with seeded
> data (admin + sample courses) — never against production data.

## 1. Objectives

1. Confirm the platform meets business requirements (visitor → OTP → payment → course → certificate).
2. Validate all 4 priority flows from Phase 7 §7.1 (visitor, returning customer, learning, admin).
3. Collect sign-off from stakeholders before production launch.
4. Log every defect in GitHub Issues with the `bug` label and severity.

## 2. Test Groups

| Group | Focus | Duration | Participants | Environment |
|-------|-------|----------|--------------|-------------|
| Internal QA | Full E2E flows + edge cases (§7.2 checklist) | 3 days | QA team | Staging |
| Stakeholder demo | Business flow walkthrough + sign-off | 1 day | Product owner, management | Staging |
| Beta customers | Real usage, bug reports, feedback | 5 days | 5–10 selected customers | Staging/limited prod |
| Production launch | Public availability | GO | All | Production |

## 3. Test Scripts

Each UAT participant works through the corresponding Phase 7 tables:

- **Visitor flow** — Phase 07 §7.1.1 (15 steps)
- **Returning customer flow** — §7.1.2 (6 steps)
- **Learning flow** — §7.1.3 (7 steps)
- **Admin management flow** — §7.1.4 (9 steps)
- **Functional checklist** — §7.2.1 – §7.2.9

## 4. Data Setup for UAT

| Item | Value |
|------|-------|
| Admin | `admin@antonycourses.com` / seed credentials (change before beta) |
| Test cards | Razorpay test card numbers from Razorpay docs |
| Test OTP | Read from MailHog/SendGrid inbox for staging |
| Courses | 6 categories, 4 trainers, 8 seeded courses |

## 5. Defect Handling

1. Participant logs issue via GitHub issue template (severity required).
2. Triage: severity + module labels; priority matrix from §7.5.
3. Fix process: assigned → fixed → PR → CI green → merged → deployed to staging → re-tested.
4. Only **Critical** and **High** fixes block GO. Medium/Low logged and scheduled.

## 6. Acceptance Criteria for GO

- [ ] All Critical and High defects resolved and verified
- [ ] All 4 flows (visitor / returning / learning / admin) pass on staging
- [ ] Customer-data rule verified (no customer records for unpaid visitors)
- [ ] Payment capture → enrollment → notification chain verified with test card
- [ ] Stakeholder sign-off obtained (below)

## 7. Sign-off

| Role | Name | Decision (Approve / Reject) | Signature | Date |
|------|------|------------------------------|-----------|------|
| QA Lead | | | | |
| Product Owner | | | | |
| Backend Lead | | | | |
| Frontend Lead | | | | |
| Stakeholder | | | | |

## 8. Post-UAT Actions

1. Fix any residual Medium/Low defects.
2. Execute `launch-checklist.md` — final GO decision.
3. Re-run E2E suite as a release gate in CI.
4. Record results in `test-report.md`.
