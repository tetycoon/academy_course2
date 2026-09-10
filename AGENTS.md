<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **Antony-course-selling** (1950 symbols, 3962 relationships, 52 execution flows). Use the GitNexus MCP tools to understand code, assess impact, and navigate safely.

> Index stale? Run `node .gitnexus/run.cjs analyze` from the project root — it auto-selects an available runner. No `.gitnexus/run.cjs` yet? `npx gitnexus analyze` (npm 11 crash → `npm i -g gitnexus`; #1939).

## Always Do

- **MUST run impact analysis before editing any symbol.** Before modifying a function, class, or method, run `impact({target: "symbolName", direction: "upstream"})` and report the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `detect_changes()` before committing** to verify your changes only affect expected symbols and execution flows. For regression review, compare against the default branch: `detect_changes({scope: "compare", base_ref: "main"})`.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with edits.
- When exploring unfamiliar code, use `query({search_query: "concept"})` to find execution flows instead of grepping. It returns process-grouped results ranked by relevance.
- When you need full context on a specific symbol — callers, callees, which execution flows it participates in — use `context({name: "symbolName"})`.
- For security review, `explain({target: "fileOrSymbol"})` lists taint findings (source→sink flows; needs `analyze --pdg`).

## Never Do

- NEVER edit a function, class, or method without first running `impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `rename` which understands the call graph.
- NEVER commit changes without running `detect_changes()` to check affected scope.

## Resources

| Resource | Use for |
|----------|---------|
| `gitnexus://repo/Antony-course-selling/context` | Codebase overview, check index freshness |
| `gitnexus://repo/Antony-course-selling/clusters` | All functional areas |
| `gitnexus://repo/Antony-course-selling/processes` | All execution flows |
| `gitnexus://repo/Antony-course-selling/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
|------|---------------------|
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->

## Security Guidelines

### Secrets Management

- **NEVER commit real secrets.** The tracked `.env.development` is a template with placeholder values only; keep real values in ignored local files.
- `.gitignore` covers `.env`, `.env.local`, `.env.development`, `.env.development.local`, `.env.production.local`, `.env.test.local`.
- If you modify `packages/config/src/index.ts`, never introduce a fallback default for secrets (`JWT_SECRET`, `DATABASE_URL`, etc.) — throw or leave `undefined` and let the caller fail fast.

### Authentication Model

- **There is no password authentication anywhere in this product.** Admins and students both sign in with email OTP (`/auth/admin/verify-otp`, `/auth/verify-otp`). There is therefore no password policy, complexity rule, reset flow or reset-token expiry to implement — do not add one on the assumption that it is missing.
- Access tokens: 15 min, HS256, payload is `{sub, sid, role}` only. Never add email, name or permission arrays — permissions resolve server-side from `role`.
- Refresh tokens are **opaque random strings**, not JWTs: `sessionId.secret`, stored as a bcrypt hash. There is no refresh signing secret.
- `JwtStrategy.validate` checks the `AuthSession` row on **every** request, so revoking a session immediately kills already-issued access tokens. Do not "optimise" this DB lookup away.
- **Exactly one active session per user**, enforced in `generateTokens`: a new sign-in revokes the previous session with reason `NEW_LOGIN`. This is a security property, not a configurable limit — do not make it tunable.
- Rotation + reuse detection: every refresh rotates the secret and keeps the previous hash. Replaying a rotated token revokes the whole session (`REFRESH_REUSE`) and emits a `REFRESH_REUSE_DETECTED` audit entry.
- Sliding expiry (7 d) is always capped by `absoluteExpiresAt` (30 d).

### Client IP Extraction — one authoritative source

- `RequestClientInfoService` (`apps/api/src/common/services/request-client-info.service.ts`) is the **only** place allowed to derive a client address. Rate limiting, abuse detection, audit logging and session records must all key on the same identity. Never read `req.ip`, `req.ips` or `X-Forwarded-For` anywhere else.
- With `TRUST_PROXY` enabled it uses `req.ip` — **not** `req.ips[0]`, which is the left-most (fully client-supplied) header entry. The stock `ThrottlerGuard` keys on `req.ips[0]`; `ClientIpThrottlerGuard` exists to override that.
- `TRUST_PROXY=1` is **required in production** (single Nginx hop) and must stay off when the API is reachable directly. Unset behind a proxy, every request is attributed to the proxy address: the whole internet shares one rate-limit bucket and every audit IP is useless.

### Brute-Force & Abuse Protection — layered, never naive IP blocking

`AuthAbuseService` (`apps/api/src/modules/security/`) implements **IP + account → account → IP behaviour**:

- Layer A — 5 failures for one account from one address → **temporary account protection** (15 min).
- Layer B — 10 failures for one account across any addresses → same account protection (defeats IP rotation).
- Layer C — ≥5 **distinct** accounts AND ≥15 total failures from one address in 15 min → temporary, auth-endpoint-only IP block, escalating 15 min → 1 h → 6 h.
- OTP verification lockout stays at 3 attempts / 5 min per OTP session; the abuse counters accumulate *across* OTP cycles.

**Rules you must not break:**

- Never block an IP because a single account failed repeatedly. Office Wi-Fi, NAT, VPNs and carrier CGNAT put many unrelated users behind one address — protect the account, leave the address alone. There is a test asserting exactly this (`auth-abuse.service.spec.ts`, "100 legitimate users behind one shared IP").
- Automatic IP blocks are always temporary and auto-expiring. Only an admin may create a permanent block.
- Blocks apply to authentication endpoints only — never to the rest of the application.
- Rate-limit and protection responses must stay a uniform `429 "Too many attempts. Please try again later."` — never reveal which layer fired, whether the account exists, or how many attempts remain.
- Redis outage = degrade to "no signal", never fail closed. A counter store going down must not lock every user out.

### Container Security

- Dockerfiles run as a non-root user (`appuser`) in production. Preserve the `USER appuser` directive and `chown -R appuser:appgroup /app` before the `CMD`.

### Payment Webhook Verification

- Every Razorpay webhook and payment-confirm signature is verified with HMAC-SHA256 in `apps/api/src/modules/payments/payments.service.ts` and `razorpay.service.ts`. Never log or store the raw webhook secret; use `configService.getOrThrow` in secret-dependent paths.

### Audit Logging — one system, reuse it

- `AuditLogService` + the global `AuditLogInterceptor` cover every authenticated mutation automatically. Explicit `record()` calls in `AuthService` / `BlockedIpsService` cover the unauthenticated and security-specific events. **Do not add a second audit mechanism.**
- Use `@SkipAudit()` when a handler writes its own richer entry, so one action produces one row.
- Security events emitted: `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `OTP_VERIFY_FAILED`, `REGISTRATION_COMPLETED`, `REGISTRATION_FAILED`, `SESSION_CREATED`, `SESSION_REVOKED_NEW_LOGIN`, `ADMIN_SESSION_REVOKED`, `REFRESH_FAILED`, `REFRESH_REUSE_DETECTED`, `ACCOUNT_PROTECTION_ENGAGED`, `IP_AUTH_BLOCK_ENGAGED`, `IP_AUTH_BLOCK_ESCALATED`, `IP_AUTH_BLOCK_EXPIRED`, `ADMIN_IP_BLOCK_CREATED`, `ADMIN_IP_BLOCK_REMOVED`.
- Successful refreshes are deliberately **not** audited — at a 15-minute token lifetime that is ~100 rows per active user per day and would bury real signal. `AuthSession.lastUsedAt` records continued use instead.
- Never put secrets in audit metadata, and never log query strings (protected-media links carry a token there — the logging interceptor, audit interceptor and HTTP exception filter all strip them).

### Known Configuration Rules

- Development database/Redis credentials are referenced via env vars in `infrastructure/compose/docker-compose.dev.yml` (the `antony123` dev password is intentional for local dev only — do not use in production compose).
- Prisma schema is the single source of truth: after changing schema fields, regenerate the client (`pnpm prisma generate`) before running the API.
- `MEDIA_TOKEN_SECRET` signs protected-media links and is kept separate from `JWT_SECRET` so rotating one does not sign every user out. It falls back to `JWT_SECRET` when unset.
- `pnpm.overrides` in the root `package.json` are **security pins**, scoped to each advisory's vulnerable range. Do not widen or remove them without re-running `pnpm audit`.

<!-- gitnexus:end -->