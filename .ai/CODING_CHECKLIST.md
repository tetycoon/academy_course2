# Developer Coding Checklist

> A pre-submission checklist for developers to run through **before** opening a pull request. Tick every item to ensure quality and consistency.

---

## Pre-Coding

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | Fully understood the requirement — re-read the ticket, asked clarifying questions | | |
| 2 | Read all relevant `.ai/*.md` documentation files | | |
| 3 | Searched for existing implementations to reuse (don't reinvent) | | |
| 4 | Checked for existing types in `@antony/types` (or equivalent shared package) | | |
| 5 | Reviewed the database schema if the change touches data layer | | |
| 6 | Checked if any environment variables need to be added to `.env.example` | | |
| 7 | Understood the API contract (request/response shape) before coding | | |
| 8 | Identified which existing tests may be affected | | |

---

## Pre-Coding — Architecture Checklist

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | Which layer does this change belong to? (UI / API / Service / Data) | | |
| 2 | Does this need a new module or can it fit in an existing one? | | |
| 3 | Does this change affect multiple packages or apps? | | |
| 4 | Is this feature/change already partially implemented elsewhere? | | |
| 5 | What existing patterns should be followed? (list files to reference) | | |

---

## Implementation — Frontend (React)

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | Component follows existing patterns (same folder structure, same export style) | | |
| 2 | Server state managed via React Query — no `useEffect` for data fetching | | |
| 3 | Proper loading, empty, and error states implemented | | |
| 4 | Forms use react-hook-form (or chosen form library) with validation | | |
| 5 | Business logic lives in hooks, services, or utilities — not in JSX | | |
| 6 | No prop drilling beyond 3 levels — use composition or Context | | |
| 7 | Tailwind classes follow project conventions (no arbitrary values unless necessary) | | |
| 8 | Responsive design considered (mobile-first if applicable) | | |
| 9 | Icons and images use the project's established approach | | |
| 10 | Routes are lazy-loaded with `React.lazy` + `Suspense` | | |
| 11 | No direct DOM manipulation (no `document.getElementById`) | | |
| 12 | Event handlers debounced/throttled where appropriate | | |
| 13 | Immutable state updates (no state mutations) | | |

---

## Implementation — Backend (NestJS)

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | New module created with `@Module` decorator and registered in parent | | |
| 2 | Controller only handles routing — delegates to service | | |
| 3 | Service has single responsibility and is testable | | |
| 4 | DTOs defined with `class-validator` decorators for input validation | | |
| 5 | Response DTOs defined with `class-transformer` for serialization | | |
| 6 | Swagger decorators on every endpoint (`@ApiTags`, `@ApiOperation`, `@ApiResponse`) | | |
| 7 | Guards added for authentication and authorization | | |
| 8 | Proper HTTP status codes used (201 for create, 204 for delete, etc.) | | |
| 9 | NestJS `HttpException` subclasses used (not raw `throw Error`) | | |
| 10 | Custom pipes/interceptors/filters follow existing patterns | | |
| 11 | All async operations have proper error handling | | |

---

## Implementation — Database / Data Layer

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | Migration script created (not manual schema changes) | | |
| 2 | Migration is reversible (has both `up` and `down`) | | |
| 3 | Indexes added for new query patterns | | |
| 4 | Foreign key constraints added where appropriate | | |
| 5 | Seed data updated to reflect schema changes | | |
| 6 | No N+1 queries — `JOIN` or `include` used | | |
| 7 | Query selects only needed columns (no `SELECT *`) | | |
| 8 | Pagination implemented for list queries | | |

---

## Implementation — General

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | Follows existing patterns exactly (naming, structure, conventions) | | |
| 2 | No code duplication — extracted shared logic | | |
| 3 | Proper error handling (try/catch or `.catch()`) | | |
| 4 | Input validation complete (type, format, bounds, required/optional) | | |
| 5 | Output formatting consistent (`ApiResponse` wrapper if used) | | |
| 6 | All edge cases handled (empty, null, boundary values) | | |
| 7 | Async/await properly used — no mix of `.then()` and `await` | | |
| 8 | No blocking operations (sync I/O, long computations) | | |
| 9 | Logging appropriate level (`logger.debug` vs `logger.warn`) | | |
| 10 | New dependencies justified and approved | | |
| 11 | Environment variables named consistently with project style | | |

---

## Self-Review

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | Removed all `console.log` and debug code | | |
| 2 | Removed commented-out code blocks | | |
| 3 | Removed unused imports (check IDE warnings) | | |
| 4 | Removed unused variables and parameters | | |
| 5 | Variable and function names are descriptive (no `x`, `data`, `temp`) | | |
| 6 | No magic numbers or strings — use named constants/enums | | |
| 7 | Functions are small and focused (ideally <30 lines, <3 params) | | |
| 8 | No deeply nested conditions — early return, guard clauses | | |
| 9 | No `TODO`, `FIXME`, `HACK`, `XXX` comments left | | |
| 10 | Files are not too large (consider splitting if >500 lines) | | |
| 11 | Code is self-documenting — comments only for non-obvious logic | | |
| 12 | No duplicate imports | | |
| 13 | No implicit `any` — all types explicit | | |

---

## Verification

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | TypeScript compiles without errors (`npx tsc --noEmit`) | | |
| 2 | Linter passes (`npm run lint` / `npx eslint .`) | | |
| 3 | All existing tests pass (`npm run test`) | | |
| 4 | New tests written for the changes | | |
| 5 | Manual testing of the happy path | | |
| 6 | Manual testing of error paths (validation, auth, not found) | | |
| 7 | Edge case testing (empty input, max values, duplicates) | | |
| 8 | Tested with real/minimal data (not just mock data) | | |
| 9 | Cross-browser testing if frontend (Chrome, Firefox, Safari, Edge) | | |
| 10 | Mobile responsive tested if frontend | | |
| 11 | Build succeeds (`npm run build`) | | |
| 12 | CI pipeline runs green (if applicable) | | |

---

## Documentation

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | Swagger/OpenAPI docs updated (or auto-generated) | | |
| 2 | README updated if setup steps, env vars, or usage changed | | |
| 3 | `.env.example` updated with new environment variables | | |
| 4 | JSDoc / TSDoc added for public methods (params, returns, examples) | | |
| 5 | Inline comments for complex algorithms or non-obvious decisions | | |
| 6 | Changelog updated if applicable | | |
| 7 | Migration guides for breaking changes | | |
| 8 | Architecture Decision Record (ADR) if significant change | | |

---

## Commit & PR

| # | Check | Done | Notes |
|---|-------|------|-------|
| 1 | Changes staged correctly (`git add -p` to review each chunk) | | |
| 2 | Commits are atomic (one logical change per commit) | | |
| 3 | Commit message follows conventional commit format: `type(scope): description` | | |
| 4 | Valid types: `feat`, `fix`, `chore`, `refactor`, `test`, `docs`, `style`, `perf`, `ci` | | |
| 5 | PR title follows conventional commit format | | |
| 6 | PR description includes: **what** was changed, **why**, and **how to test** | | |
| 7 | PR description references the issue/ticket number | | |
| 8 | PR includes screenshots or screen recordings for UI changes | | |
| 9 | PR labels applied (e.g., `frontend`, `backend`, `bug`) | | |
| 10 | No large binary files committed | | |
| 11 | No lockfile changes unless dependencies intentionally changed | | |
| 12 | Branch name follows convention: `type/issue-number-description` | | |

---

## Final Pre-Submission Walkthrough

Before hitting **Create Pull Request**, run through this final 2-minute check:

1. **Read the diff** — Review every changed line one more time
2. **Check for secrets** — API keys, passwords, tokens in the diff
3. **Verify the build** — `npm run build && npm run lint && npm run test`
4. **Test the happy path** — Run through the main use case manually
5. **Test an error path** — Try invalid input, missing auth, not-found scenario
6. **Check the PR description** — Does it clearly explain the change?
7. **Ask yourself**: Would I be comfortable if another developer reviewed this?

---

## Checklist Summary

```
[ ] Pre-Coding — All 8 items checked
[ ] Implementation — Frontend (13 items)
[ ] Implementation — Backend (11 items)
[ ] Implementation — Database (8 items)
[ ] Implementation — General (11 items)
[ ] Self-Review — All 13 items checked
[ ] Verification — All 12 items checked
[ ] Documentation — All 8 items checked
[ ] Commit & PR — All 12 items checked
[ ] Final Walkthrough — Done

Ready for PR: [YES / NO]
```

---

*Last updated: 2026-07-30*
