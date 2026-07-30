# Code Review Checklist

> A comprehensive checklist for both human and AI reviewers. Tick each item after verifying.

---

## General Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Code compiles without errors (`npm run build` or `tsc --noEmit`) | | |
| 2 | No TypeScript errors (`tsc --noEmit --strict`) | | |
| 3 | No lint errors (`npm run lint`, `eslint .`) | | |
| 4 | All tests pass (`npm run test`, `npm run test:e2e`) | | |
| 5 | No `console.log` / `console.debug` / `console.error` (use logger) | | |
| 6 | No `debugger` statements left in code | | |
| 7 | No dead/unreachable code | | |
| 8 | No hardcoded values that belong in config/env | | |
| 9 | PR is not too large — split if >400 lines changed | | |

---

## Architecture Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Follows monorepo structure (`apps/` and `packages/`) | | |
| 2 | Respects module boundaries (no cross-boundary imports) | | |
| 3 | Proper dependency injection (no `new` inside classes) | | |
| 4 | No circular dependencies | | |
| 5 | Layered architecture respected (controller → service → repository) | | |
| 6 | Business logic in services, not controllers | | |
| 7 | No business logic in DTOs or entities | | |
| 8 | Shared logic extracted into `packages/` | | |
| 9 | No direct DB calls from controllers | | |
| 10 | Event-driven architecture respected (events published, not direct calls) | | |

---

## TypeScript Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | No `any` types — use `unknown` and narrow | | |
| 2 | No `as` type assertions unless unavoidable | | |
| 3 | All types imported from correct package paths | | |
| 4 | Proper generics used (no `Function`, no `object`) | | |
| 5 | Interfaces for objects (`interface Foo {}`), types for unions (`type Status = 'a' \| 'b'`) | | |
| 6 | strict mode enabled in `tsconfig.json` | | |
| 7 | `strictNullChecks` respected (no implicit `undefined`) | | |
| 8 | No `@ts-ignore` or `@ts-expect-error` except in tests | | |
| 9 | Proper return types on all functions (not inferred for exports) | | |
| 10 | `readonly` on immutable properties | | |
| 11 | Discriminated unions for disjoint states | | |
| 12 | No `namespace` — use ES modules | | |
| 13 | Type narrowing used instead of casting | | |

---

## React Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Functional components only (no class components) | | |
| 2 | Hooks only (no lifecycle methods like `componentDidMount`) | | |
| 3 | React Query (`@tanstack/react-query`) for all server state | | |
| 4 | No `useEffect` for data fetching — use React Query | | |
| 5 | Error boundary (`<ErrorBoundary>`) wraps each route/page | | |
| 6 | Loading states present (skeleton, spinner, or placeholder) | | |
| 7 | Empty state handled (no data) | | |
| 8 | Error state handled (API failure) | | |
| 9 | Lazy loading (`React.lazy` + `Suspense`) for routes | | |
| 10 | Proper `key` props on lists (stable, unique — not array index) | | |
| 11 | No inline business logic in JSX | | |
| 12 | No prop drilling (>3 levels → use composition or context) | | |
| 13 | Accessible: semantic HTML, proper `aria-*` attributes, keyboard navigation | | |
| 14 | Form inputs have associated `<label>` elements | | |
| 15 | Custom hooks extracted for reusable logic | | |
| 16 | `useCallback` / `useMemo` used where referential stability matters | | |
| 17 | No large inline styles — use Tailwind utility classes or CSS modules | | |
| 18 | Components are properly typed with `React.FC<Props>` or explicit `{ props }: Props` | | |
| 19 | Event handlers named with `handle*` prefix (e.g., `handleClick`) | | |

---

## NestJS Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Module structure correct (`@Module` with imports, controllers, providers) | | |
| 2 | Controller delegates all logic to service (no business logic) | | |
| 3 | Service has single responsibility (SRP) | | |
| 4 | DTOs validated with `class-validator` decorators | | |
| 5 | `class-transformer` `@Expose()` / `@Exclude()` used for response serialization | | |
| 6 | Guards on all protected routes (`@UseGuards(JwtAuthGuard)`) | | |
| 7 | Swagger decorators (`@ApiTags`, `@ApiOperation`, `@ApiResponse`, `@ApiBearerAuth`) on all endpoints | | |
| 8 | Proper HTTP status codes (201 for creation, 204 for delete, etc.) | | |
| 9 | Error handling complete — `NotFoundException`, `BadRequestException`, etc. | | |
| 10 | `ValidationPipe` globally configured | | |
| 11 | No raw `throw Error` — use NestJS `HttpException` subclasses | | |
| 12 | Interceptors used for response transformation | | |
| 13 | No `@Res()` in controller parameters (use NestJS abstractions) | | |
| 14 | Circular dependency correctly using `forwardRef` | | |
| 15 | Repository pattern used with TypeORM / Prisma service | | |

---

## Security Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Input validation on all user-supplied inputs | | |
| 2 | Authentication on all protected routes | | |
| 3 | Authorization checks (`@Roles()` / `@Permissions()`) on role-specific endpoints | | |
| 4 | No secrets, API keys, or passwords in code or config files | | |
| 5 | No raw SQL — use ORM query builder or parameterized queries | | |
| 6 | CSP (Content Security Policy) headers configured | | |
| 7 | Rate limiting on public endpoints (`@nestjs/throttler`) | | |
| 8 | No sensitive data in URL parameters | | |
| 9 | CORS configured to allow only trusted origins | | |
| 10 | Helmet.js middleware enabled | | |
| 11 | Output encoding to prevent XSS | | |
| 12 | No mass assignment — use DTOs with `@Exclude()` or whitelist | | |
| 13 | File upload validation (type, size, scan) | | |
| 14 | SQL injection prevention via parameterized queries | | |
| 15 | No sensitive data in error responses (stack traces) | | |
| 16 | Dependencies scanned for vulnerabilities (`npm audit`) | | |

---

## Performance Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Pagination on all list endpoints (take/skip or cursor) | | |
| 2 | No N+1 queries — use relations / `include` / `JOIN` | | |
| 3 | Proper DB indexes on queried columns | | |
| 4 | Lazy loading for non-critical resources | | |
| 5 | Memoization where appropriate (`useMemo`, `useCallback`, caching) | | |
| 6 | Bundle size considered — code splitting for large libraries | | |
| 7 | Image optimization (lazy loading, proper formats, responsive sizes) | | |
| 8 | API response size minimized (select only needed fields) | | |
| 9 | WebSockets or SSE used instead of polling for real-time data | | |
| 10 | Caching strategy (Redis, in-memory, HTTP cache headers) | | |
| 11 | No synchronous I/O in request path | | |
| 12 | Database query analysis done (`EXPLAIN`, slow query log) | | |
| 13 | Frontend bundle analyzed (source-map-explorer or webpack-bundle-analyzer) | | |

---

## Documentation Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Swagger/OpenAPI docs updated for all new/changed endpoints | | |
| 2 | Swagger response DTOs correctly defined | | |
| 3 | README updated if API behavior, env vars, or setup changed | | |
| 4 | Inline comments for complex / non-obvious logic | | |
| 5 | New environment variables documented in `.env.example` | | |
| 6 | JSDoc / TSDoc on public methods and exported types | | |
| 7 | Architecture Decision Record (ADR) updated for significant changes | | |
| 8 | Migration guide provided for breaking changes | | |
| 9 | CHANGELOG updated | | |

---

## Breaking Changes

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | No breaking API changes (removed fields, changed types, new required params) | | |
| 2 | No breaking DB schema changes (renamed columns, dropped tables) | | |
| 3 | No removed exports from shared packages | | |
| 4 | Backward compatible — old clients continue to work | | |
| 5 | Deprecation strategy documented if breaking change is unavoidable | | |
| 6 | Migration script provided for data migration | | |
| 7 | API versioning considered (`/v1/`, `/v2/`) | | |

---

## Testing Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Unit tests for all new services and utilities | | |
| 2 | Integration tests for API endpoints (request → response) | | |
| 3 | Edge cases covered (empty, null, malformed input) | | |
| 4 | Error scenarios tested (404, 401, 403, 500) | | |
| 5 | Test coverage maintained or increased | | |
| 6 | No flaky tests — tests deterministic and isolated | | |
| 7 | Mocks and stubs used correctly (no mocking what you don't own) | | |
| 8 | E2E tests for critical user journeys | | |
| 9 | Database state properly cleaned after tests | | |

---

## Accessibility Review

| # | Check | Pass/Fail | Notes |
|---|-------|-----------|-------|
| 1 | Semantic HTML elements used (`<nav>`, `<main>`, `<button>`, etc.) | | |
| 2 | All images have `alt` text | | |
| 3 | Forms have proper labels and error messages | | |
| 4 | Color contrast meets WCAG AA standards | | |
| 5 | Keyboard navigation works (Tab, Enter, Escape) | | |
| 6 | Focus indicators visible | | |
| 7 | ARIA attributes used correctly | | |
| 8 | Screen reader testing done | | |

---

## Final Verdict

| Decision | Criteria |
|----------|----------|
| ✅ **Approve** | All critical items pass, no major issues |
| ⏳ **Conditional Approve** | Minor issues flagged but not blocking |
| ❌ **Request Changes** | One or more critical items fail |

### Reviewer Notes

```
Summary:
- Major issues:
- Minor issues:
- Suggestions for improvement:
```

---

*Last updated: 2026-07-30*
