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

### Auth & Brute-Force Protection

- Admin login lockout: 5 failed password attempts → 15-minute account lock (`lockedUntil`). Constants live in `apps/api/src/modules/auth/auth.service.ts`.
- OTP verification lockout: 3 attempts / 5-minute window per email.
- Do not bypass these protections; keep them wired into `app.module.ts` and the auth controller's rate limiters on top of the global throttler (60 req/min/IP).

### Container Security

- Dockerfiles run as a non-root user (`appuser`) in production. Preserve the `USER appuser` directive and `chown -R appuser:appgroup /app` before the `CMD`.

### Payment Webhook Verification

- Every Razorpay webhook and payment-confirm signature is verified with HMAC-SHA256 in `apps/api/src/modules/payments/payments.service.ts` and `razorpay.service.ts`. Never log or store the raw webhook secret; use `configService.getOrThrow` in secret-dependent paths.

### Known Configuration Rules

- Development database/Redis credentials are referenced via env vars in `infrastructure/compose/docker-compose.dev.yml` (the `antony123` dev password is intentional for local dev only — do not use in production compose).
- Prisma schema is the single source of truth: after changing schema fields (e.g., `Admin.failedAttempts`), regenerate the client (`pnpm prisma generate`) before running the API.

<!-- gitnexus:end -->