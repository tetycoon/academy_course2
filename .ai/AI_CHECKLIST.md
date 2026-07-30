# AI_CHECKLIST.md — Practical Pre-Delivery Verification Checklist

This file contains actionable checklists that AI agents must run through **before** responding with any code. Each checklist covers a specific dimension of code quality and correctness. All items in every applicable checklist must be satisfied.

---

## How to Use This Checklist

1. Determine which checklists apply to your task:
   - **Pre-Coding**: Always
   - **Architecture**: Always
   - **TypeScript**: Always
   - **React**: Only if modifying UI code
   - **NestJS**: Only if modifying backend code
   - **Prisma**: Only if modifying database code
   - **Security**: Always
   - **Verification**: Always

2. Check off every item before submitting your response
3. If any item cannot be checked, note the reason and how it was addressed

---

## Pre-Coding Checklist

This checklist must be completed **before** writing any code.

### Documentation Review

- [ ] **Read the full task description** — Understood the requirements, acceptance criteria, and scope
- [ ] **Read `.ai/AGENTS.md`** — Understood responsibilities, limitations, and code review expectations
- [ ] **Read `.ai/AI_RULES.md`** — Understood thinking process, analysis requirements, and code generation rules
- [ ] **Read `.ai/AI_WORKFLOW.md`** — Understood the step-by-step workflow to follow
- [ ] **Read `.ai/AI_CHECKLIST.md`** — Aware of all verification criteria (this file)
- [ ] **Read domain-specific `.ai/*.md` files** — Checked for any additional conventions

### Context Gathering

- [ ] **Searched for existing implementations** — Found at least 2 analogous files to use as reference
- [ ] **Read existing implementations** — Understood the patterns, naming, structure, and conventions
- [ ] **Understood the data model** — Read relevant Prisma schema if database changes are needed
- [ ] **Verified available dependencies** — Checked `package.json` for the workspace; did not assume any unlisted library
- [ ] **Identified all files that need changes** — Created an exhaustive list of files to create, modify, or delete
- [ ] **Read all files that need changes** — Read each file in its entirety before editing
- [ ] **Understood the data flow** — Traced request → controller → service → database → response

### Security Pre-Check

- [ ] **Identified sensitive data** — Checked if the task involves PII, credentials, or protected resources
- [ ] **Checked auth requirements** — Determined which endpoints need authentication/authorization
- [ ] **Checked validation requirements** — Determined which inputs need validation
- [ ] **Reviewed rate limiting concerns** — Considered if the endpoint could be abused

---

## Architecture Checklist

- [ ] **Follows monorepo structure** — Changes are in the correct package/workspace
- [ ] **Respects module boundaries** — No cross-module coupling that violates the architecture
- [ ] **Uses proper dependency injection** — Dependencies are injected via constructor, not instantiated internally
- [ ] **No circular dependencies** — Module A does not import Module B if Module B imports Module A
- [ ] **Follows layered architecture** — Controller → Service → Repository/Data access
- [ ] **Business logic not in controllers** — Controllers only parse requests, delegate to services, return responses
- [ ] **Proper module separation** — Each module has a single domain responsibility
- [ ] **Shared code reused** — Used existing utilities, guards, decorators, interceptors, and filters from `@/common/`
- [ ] **Module providers registered** — All new services, repositories, and guards are registered in the module's `providers`
- [ ] **Module exports configured** — If a service needs to be used outside the module, it is in `exports`
- [ ] **No god objects** — No service or class has too many responsibilities
- [ ] **Follows project folder structure** — Files are in the correct directories following the established pattern

---

## TypeScript Checklist

- [ ] **Strict mode compatible** — Code compiles with `strict: true` in tsconfig; no violations of `strictNullChecks`, `noImplicitAny`, etc.
- [ ] **No `any` types** — All types are explicitly defined; `any` is never used as a type
- [ ] **All types exported/imported properly** — Types are exported from their defining module and imported where used
- [ ] **No implicit any** — Function parameters and return types are explicitly annotated
- [ ] **Proper generics used** — Generic functions and types use meaningful constraints; no unconstrained generics
- [ ] **Type assertions minimized** — `as Type` is used sparingly and only when the type is guaranteed at runtime
- [ ] **`unknown` used instead of `any`** — When a type is genuinely unknown, `unknown` is used and properly narrowed
- [ ] **Prisma generated types used** — Database entity types come from `@prisma/client`, not manually declared
- [ ] **No `// @ts-ignore` or `// @ts-expect-error`** — These are not present anywhere
- [ ] **No unused variables or imports** — All imports are used; no dead code
- [ ] **Consistent type naming** — Interfaces and types follow PascalCase; type aliases use meaningful names
- [ ] **`readonly` on immutable properties** — Properties that should not be reassigned are marked `readonly`

---

## React Checklist

Only applies when modifying or creating React components.

- [ ] **Functional component** — Component is a function, not a class (`extends Component` is not used)
- [ ] **Hooks only** — All state and side effects use hooks (`useState`, `useEffect`, `useContext`, etc.)
- [ ] **No class components** — No `class MyComponent extends React.Component`
- [ ] **React Query for server state** — Data fetching uses `@tanstack/react-query` (or whatever the project uses); raw `useEffect` + `fetch` is avoided for server state
- [ ] **Proper error boundaries** — Components that could throw have error boundaries; global error boundary exists
- [ ] **Skeleton loading states** — Loading states show skeleton components, not spinners/text
- [ ] **Lazy loading for routes** — Route components use `React.lazy()` and `Suspense`
- [ ] **Accessible markup** — Semantic HTML, ARIA labels, keyboard navigation, focus management
- [ ] **Mobile-first responsive** — CSS uses mobile-first breakpoints; layout works on all screen sizes
- [ ] **Proper form handling** — Forms use `react-hook-form` (or project's chosen form library); validation is present
- [ ] **No `any` in props** — Component props are fully typed; no `any` or `Record<string, any>`
- [ ] **Custom hooks extracted** — Reusable logic is extracted into custom hooks
- [ ] **No `useMemo`/`useCallback` overuse** — Memoization is used only when profiling shows a performance benefit
- [ ] **Proper key props** — List items have stable, unique `key` props (not array index)
- [ ] **No direct DOM manipulation** — `document.querySelector`, `document.getElementById`, etc. are not used in components
- [ ] **Tailwind/sass modules used** — Styling follows the project's chosen approach (CSS modules, Tailwind, styled-components, etc.)

---

## NestJS Checklist

Only applies when modifying or creating NestJS backend code.

### Controllers

- [ ] **Controller has no business logic** — Controller methods only: parse request, delegate to service, return response
- [ ] **Proper decorators** — `@Controller()`, `@Get()`, `@Post()`, `@Put()`, `@Delete()`, `@Patch()` used correctly
- [ ] **Route paths follow REST conventions** — Plural nouns, kebab-case, nested routes where appropriate
- [ ] **Swagger decorators on all endpoints** — `@ApiTags()`, `@ApiOperation()`, `@ApiResponse()`, `@ApiBearerAuth()` present
- [ ] **Proper HTTP status codes** — 201 for creation, 200 for success, 204 for deletion, 400 for validation errors, etc.
- [ ] **ValidationPipe applied** — `@Body(ValidationPipe)` or global `ValidationPipe` ensures DTO validation
- [ ] **ParseUUIDPipe for IDs** — `@Param('id', ParseUUIDPipe)` validates UUID parameters
- [ ] **Standard response format** — All responses follow the standard `ApiResponse` format

### Services

- [ ] **Service has single responsibility** — The service handles one domain concept only
- [ ] **`@Injectable()` decorator present** — All services have the `@Injectable()` decorator
- [ ] **Dependencies injected via constructor** — No `new OtherService()` inside the service
- [ ] **Error handling complete** — Service methods throw appropriate HTTP exceptions (`NotFoundException`, `ConflictException`, etc.)
- [ ] **No business logic in try/catch** — Try/catch blocks don't contain business logic; they only handle errors
- [ ] **Prisma errors handled** — `PrismaClientKnownRequestError` is caught and translated to user-friendly errors
- [ ] **Service methods are small** — Each method does one thing; methods are under ~30 lines
- [ ] **Async/await used** — Promises are awaited; no `.then()` chains
- [ ] **Logging present** — Important operations and errors are logged with the project's logger

### DTOs

- [ ] **Validation decorators on all properties** — Every property has at least one `class-validator` decorator
- [ ] **`@ApiProperty()` on all properties** — Every property has Swagger documentation
- [ ] **Proper decorators for types** — `@IsString()`, `@IsInt()`, `@IsUUID()`, `@IsBoolean()`, `@IsEnum()`, `@IsArray()`, `@ValidateNested()`
- [ ] **Optional fields have `@IsOptional()`** — Optional fields are explicitly marked
- [ ] **`@IsNotEmpty()` on required strings** — Required string fields cannot be empty
- [ ] **`@MaxLength()` and `@MinLength()` on strings** — String length constraints are enforced
- [ ] **`@Min()` and `@Max()` on numbers** — Numeric constraints are enforced
- [ ] **`PartialType` / `PickType` / `OmitType` used** — Update DTOs extend or compose from create DTOs
- [ ] **Nested DTOs use `@ValidateNested()` and `@Type()`** — Proper validation of nested objects

### Guards

- [ ] **Auth guard applied** — `@UseGuards(JwtAuthGuard)` or equivalent on protected controllers/methods
- [ ] **Role-based guards applied** — `@UseGuards(RolesGuard)` with `@Roles()` for role-protected endpoints
- [ ] **Public decorator for public endpoints** — `@Public()` (custom decorator) marks endpoints that don't need auth
- [ ] **Guard logic is correct** — Guards implement `CanActivate` and return the correct boolean/exception

### Modules

- [ ] **Module metadata complete** — `@Module({ imports, controllers, providers, exports })` has all necessary entries
- [ ] **Module registered in parent** — The module is imported by the appropriate parent module
- [ ] **Global modules registered correctly** — If a module is `@Global()`, it's imported only once (typically in the root module)
- [ ] **No duplicate providers** — A provider is not registered in multiple modules (unless using custom tokens)

---

## Prisma Checklist

Only applies when modifying or creating database-related code.

### Schema Design

- [ ] **Proper model names** — PascalCase, singular (e.g., `CourseEnrollment`, not `course_enrollments`)
- [ ] **UUID primary keys** — `@id @default(uuid())` on all models
- [ ] **`createdAt`/`updatedAt` on all models** — All models have timestamps
- [ ] **Proper indexes on foreign keys** — `@@index([fieldName])` on fields used in `where` or `orderBy`
- [ ] **Soft delete where appropriate** — Models that should not be hard-deleted have a `deletedAt` field
- [ ] **Proper relations with `onDelete`** — Cascade or restrict behavior is explicitly defined
- [ ] **Enums used for fixed values** — Status fields use Prisma enums, not strings
- [ ] **Proper field types** — Fields use the correct Prisma types (`String`, `Int`, `Boolean`, `DateTime`, `Json`, etc.)
- [ ] **Optional fields are nullable** — Fields that can be null have `?` suffix
- [ ] **Default values provided** — Fields with sensible defaults use `@default()`
- [ ] **Unique constraints defined** — Fields that must be unique have `@unique` or `@@unique`
- [ ] **No reserved words** — Model and field names don't conflict with SQL or Prisma reserved words

### Query Patterns

- [ ] **No N+1 queries** — Relations are loaded with `include` or `select` to avoid additional queries in loops
- [ ] **Pagination for list endpoints** — All list endpoints use `skip`/`take` (or cursor-based pagination)
- [ ] **Appropriate `select` used** — Only needed fields are selected, not entire objects
- [ ] **Transactions for atomic operations** — `prisma.$transaction()` wraps multi-step writes
- [ ] **Batch operations use `createMany`** — Multiple creates use `createMany`, not individual `create` calls in a loop
- [ ] **`findUnique` used for ID lookups** — Single-record lookups by ID use `findUnique` (not `findFirst`)
- [ ] **`findFirst` used for non-unique lookups** — Single-record lookups by non-unique fields use `findFirst`
- [ ] **Proper `where` clauses** — Filters are properly typed and don't cause full table scans
- [ ] **`orderBy` on indexed fields** — Sorting is done on indexed fields to avoid performance issues
- [ ] **`upsert` used for create-or-update** — Avoids race conditions in create-or-update scenarios

### Migrations

- [ ] **New migration created** — Changes to schema result in a new migration file
- [ ] **Existing migrations not modified** — No changes to previously generated migration files
- [ ] **Migration is reversible** — The migration can be rolled back (down method or `prisma migrate reset`)
- [ ] **No data loss in migration** — Existing data is preserved when adding nullable fields
- [ ] **Backfill scripts considered** — If adding a non-nullable field to an existing table, a backfill strategy is planned

---

## Security Checklist

- [ ] **Input validation via DTOs** — All mutation endpoints validate input with class-validator decorators
- [ ] **Authentication required where needed** — Protected endpoints have `@UseGuards(JwtAuthGuard)` or equivalent
- [ ] **Authorization checks (roles/permissions)** — Access control is enforced beyond authentication
- [ ] **No secrets in code** — No hardcoded API keys, tokens, passwords, or connection strings
- [ ] **Environment variables for config** — All config values come from environment variables via ConfigService
- [ ] **SQL injection prevented** — Prisma parameterized queries prevent SQL injection; no raw SQL unless absolutely necessary
- [ ] **XSS prevention** — React components escape HTML by default; no `dangerouslySetInnerHTML` without sanitization
- [ ] **Rate limiting considered** — Endpoints that could be abused have rate limiting applied
- [ ] **CORS configured** — CORS is configured to allow only trusted origins
- [ ] **Helmet enabled** — Security headers are set via Helmet (NestJS) or equivalent middleware
- [ ] **Mass assignment protection** — DTOs define exactly which fields are accepted; no spreading of request body
- [ ] **No sensitive data in logs** — Passwords, tokens, PII are not logged at any level
- [ ] **No sensitive data in error responses** — Stack traces and internal details are not exposed in production error responses
- [ ] **CSRF protection** — State-changing requests are protected against CSRF (if applicable)
- [ ] **File upload validation** — If file uploads are involved, file type, size, and content are validated
- [ ] **Request size limits** — Request body size is limited to prevent DOS attacks
- [ ] **Secure headers** — `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection` are set
- [ ] **Dependency vulnerabilities** — No known vulnerable dependencies are introduced

---

## Verification Checklist

- [ ] **TypeScript compiles without errors** — `npx tsc --noEmit` passes with zero errors
- [ ] **Lint passes** — `npm run lint` passes with zero errors and zero warnings
- [ ] **No new warnings** — The code introduces no new compiler or linter warnings
- [ ] **All existing tests pass** — `npm run test` passes; all existing tests continue to work
- [ ] **New functionality tested** — New code has tests covering happy path and error cases
- [ ] **Edge cases considered** — Tests cover edge cases (empty results, invalid IDs, duplicate data, etc.)
- [ ] **No breaking changes to API** — Existing API contracts are preserved; if changes are needed, old endpoints are deprecated with notice
- [ ] **No breaking changes to database schema** — Existing schema is not modified; changes are additive only or via new migrations
- [ ] **Documentation updated** — Any new endpoints, configs, or env vars are documented
- [ ] **Swagger reflects changes** — If API was modified, Swagger documentation is up to date
- [ ] **PR description is ready** — Summary of changes, testing instructions, migration notes (if any)
- [ ] **Commit history is clean** — Commits are well-named following conventional commits
- [ ] **No TODO comments left** — All outstanding work is captured as follow-up items, not as TODO comments in code
- [ ] **No console.log or debug code** — All debugging artifacts are removed
- [ ] **No commented-out code** — Code comments are meaningful; no dead code is commented out
- [ ] **Environment variables documented** — New env vars are added to `.env.example` with descriptions

---

## Final Sanity Check

Before submitting your response, answer these questions:

1. **Does the code do what the task asked?** — Re-read the original task description and verify every requirement is met
2. **Does the code follow the project's patterns?** — Re-read the reference implementations and verify consistency
3. **Would you approve this code in a review?** — Be honest. If you'd reject it, fix it first
4. **Is there anything you assumed that isn't documented?** — If you made an assumption, verify it or ask
5. **Is this the simplest correct solution?** — Avoid over-engineering; prefer the simplest solution that meets requirements

If all checklists are complete and all questions have satisfactory answers, the code is ready to submit.

---

## Quick Reference: Most Common Violations

| Violation | Checklist Section |
|-----------|-------------------|
| Using `any` type | TypeScript Checklist |
| Skipping DTO validation | NestJS Checklist — DTOs |
| Missing Swagger decorators | NestJS Checklist — Controllers |
| Business logic in controller | NestJS Checklist — Controllers |
| N+1 query (loading relations in a loop) | Prisma Checklist — Query Patterns |
| Missing auth guard | Security Checklist |
| Hardcoded config value | Security Checklist |
| Not using existing shared utility | Architecture Checklist |
| Not handling Prisma errors | NestJS Checklist — Services |
| Not paginating list endpoints | Prisma Checklist — Query Patterns |

---

## CI/CD Checklist

- [ ] **Build succeeds on CI** — The project builds without errors in the CI environment
- [ ] **Tests pass on CI** — All tests pass in the CI pipeline (unit, integration, e2e)
- [ ] **Lint passes on CI** — ESLint and Prettier checks pass in CI
- [ ] **Type checking on CI** — TypeScript compilation check runs in CI
- [ ] **Test coverage reported** — Coverage thresholds are defined and enforced
- [ ] **Security scan configured** — Dependency vulnerabilities are scanned (Snyk, npm audit, etc.)
- [ ] **Secret scanning enabled** — CI scans for accidentally committed secrets
- [ ] **Build artifacts cached** — `node_modules` and other caches are preserved between CI runs
- [ ] **CI pipeline is fast** — Pipeline completes in under 10 minutes
- [ ] **Deployment is automated** — No manual steps required to deploy after CI passes
- [ ] **Rollback procedure documented** — Failed deployments can be rolled back quickly
- [ ] **Environment parity** — CI environment closely matches production
- [ ] **Parallel test execution** — Tests run in parallel to minimize CI time
- [ ] **Failure notifications configured** — CI failures alert the team

## Accessibility Checklist (Frontend)

- [ ] **Semantic HTML** — Proper heading hierarchy (`h1`-`h6`), landmarks (`nav`, `main`, `aside`), and lists
- [ ] **ARIA attributes** — ARIA labels, roles, and descriptions where HTML semantics are insufficient
- [ ] **Keyboard navigation** — All interactive elements are reachable and operable via keyboard
- [ ] **Focus management** — Focus order is logical; focus is visible; focus is managed after navigation
- [ ] **Color contrast** — Text meets WCAG AA contrast ratio (4.5:1 for normal text, 3:1 for large text)
- [ ] **Screen reader support** — Dynamic content updates are announced; images have alt text
- [ ] **Form labels** — All form inputs have associated `<label>` elements
- [ ] **Error announcements** — Form errors are announced to screen readers
- [ ] **Touch targets** — Interactive elements are at least 44x44px on touch devices
- [ ] **Reduced motion** — Animations respect `prefers-reduced-motion`
- [ ] **Text resizing** — Layout accommodates 200% text zoom without loss of functionality
- [ ] **Skip navigation** — Skip-to-content link is available for keyboard users

## Documentation Checklist

- [ ] **README updated** — Module or package README reflects the changes
- [ ] **Swagger/OpenAPI complete** — All endpoints have complete Swagger decorators
- [ ] **Environment variables documented** — New env vars added to `.env.example` with descriptions
- [ ] **API changes documented** — Breaking changes are noted in the PR description
- [ ] **Architecture decisions recorded** — ADRs (Architecture Decision Records) are updated or created
- [ ] **Migration guide provided** — If changes require manual steps, a migration guide is included
- [ ] **Code comments are meaningful** — Comments explain "why", not "what"
- [ ] **Inline documentation exists** — Complex functions have JSDoc/TSDoc comments
- [ ] **Changelog updated** — Notable changes are recorded in the project changelog
- [ ] **Dependency changes documented** — New or removed dependencies are noted
- [ ] **Test documentation** — Test setup and test strategy are documented for new modules
- [ ] **Onboarding guide updated** — If project setup changes, onboarding docs are updated

## Error Handling Checklist (Expanded)

- [ ] **All service methods handle errors** — No method assumes success without error handling
- [ ] **Appropriate HTTP status codes** — 400 for validation, 401 for auth, 403 for authorization, 404 for not found, 409 for conflict, 500 for unexpected
- [ ] **Prisma errors translated** — `PrismaClientKnownRequestError` codes are mapped to user-friendly messages
- [ ] **No empty catch blocks** — `catch {}` or `catch (e) {}` is never used
- [ ] **Errors are logged** — All errors are logged with sufficient context (user ID, request ID, operation)
- [ ] **User-friendly messages** — Error messages tell the user what happened and how to fix it
- [ ] **No stack traces in production responses** — Internal details are not exposed to clients
- [ ] **Custom exception filters in place** — Global filters catch and format unhandled exceptions
- [ ] **Validation errors are field-level** — Validation error responses identify which fields failed
- [ ] **Async errors are caught** — Promise rejections are handled; `await` is inside try/catch
- [ ] **Error monitoring configured** — Errors are reported to an external service (Sentry, Datadog, etc.)
- [ ] **Retry logic for transient failures** — Network calls and database operations have retry with backoff
- [ ] **Circuit breaker for external services** — Failing external calls don't cascade failures
- [ ] **Error response format is consistent** — All errors follow the standard `{ statusCode, message, error, timestamp }` format

## Code Quality Checklist (Expanded)

- [ ] **Functions are small** — Each function does one thing; under 30 lines
- [ ] **Classes are focused** — Single responsibility; under 300 lines
- [ ] **No duplicated code** — Similar logic is extracted to shared functions
- [ ] **No magic numbers or strings** — Named constants are used instead of literal values
- [ ] **Meaningful names** — Variables, functions, and classes have descriptive, intention-revealing names
- [ ] **No side effects in pure functions** — Pure functions don't modify external state
- [ ] **Minimal dependencies** — Functions and classes don't depend on things they don't use
- [ ] **Defensive programming** — Inputs are validated; edge cases are handled
- [ ] **Early returns preferred** — Deeply nested conditionals are avoided with guard clauses
- [ ] **No commented-out code** — Code that isn't needed is removed, not commented
- [ ] **No TODO or FIXME without ticket** — Every TODO references an issue or ticket number
- [ ] **Consistent formatting** — Prettier/ESLint formatting is applied to all files
- [ ] **Immutable data preferred** — Data is copied rather than mutated where practical
- [ ] **Async/await over callbacks** — No callback-style async code; no `.then()` chains

## Logging Checklist

- [ ] **Structured logging** — Logs are JSON-formatted for machine parsing
- [ ] **Appropriate log levels** — `error` for failures, `warn` for unexpected states, `info` for key events, `debug` for detailed information
- [ ] **Correlation IDs** — Each request has a unique ID that propagates through all logs
- [ ] **No PII in logs** — Personal data, secrets, and sensitive information are never logged
- [ ] **Contextual information** — Logs include operation name, user ID, resource ID, and duration
- [ ] **Log aggregation** — Logs are sent to a centralized system (ELK, Datadog, CloudWatch)
- [ ] **Error stack traces preserved** — Error logs include the full stack trace for debugging
- [ ] **Log sampling for high-volume endpoints** — Debug logs are sampled to control volume
- [ ] **Startup logs** — Application logs key configuration (without secrets) at startup
- [ ] **Shutdown logs** — Graceful shutdown is logged with duration and remaining connections
- [ ] **Audit logging for sensitive operations** — Data mutations by admin users are audited
- [ ] **No console.log in production** — All logging goes through the configured logger, not `console.log`

## Deployment Checklist

- [ ] **Build succeeds locally** — `npm run build` (or equivalent) passes
- [ ] **Docker build succeeds (if applicable)** — Docker image builds without errors
- [ ] **Environment variables configured** — All required env vars are set in the deployment environment
- [ ] **Database migrations applied** — Migrations run successfully against the target database
- [ ] **Health check endpoint responds** — `/health` or equivalent returns 200
- [ ] **API smoke test passes** — Critical endpoints respond correctly after deployment
- [ ] **Static assets built (frontend)** — Frontend build completes and assets are uploaded
- [ ] **CDN cache purged** — CDN cache is invalidated for updated assets
- [ ] **SSL/TLS certificate valid** — HTTPS is working with valid certificates
- [ ] **DNS records updated** — DNS changes are propagated if domain is changed
- [ ] **Rollback plan ready** — Previous version is deployable with a single command
- [ ] **Monitoring alerts configured** — Alerts are set up for error rate, latency, and availability
- [ ] **Backup verified** — Database backup exists and can be restored
- [ ] **Deployment notes documented** — Any manual steps or known issues are documented

## Monitoring and Observability Checklist

- [ ] **Health checks implemented** — Application exposes health check endpoints (liveness, readiness)
- [ ] **Metrics exposed** — Key metrics (request rate, error rate, latency) are exposed via metrics endpoint
- [ ] **Dashboards configured** — Grafana (or equivalent) dashboards visualize key metrics
- [ ] **Alert rules defined** — Alerts trigger on error rate spikes, latency increases, and downtime
- [ ] **Distributed tracing** — Requests are traced across service boundaries
- [ ] **Log-based metrics** — Important business events are tracked through log analysis
- [ ] **SLA/SLO tracked** — Service level objectives are measured and reported
- [ ] **Resource utilization monitored** — CPU, memory, disk, and network are monitored
- [ ] **Database performance monitored** — Slow queries, connection pool usage, and replication lag
- [ ] **External dependency monitoring** — Third-party API availability and response times
- [ ] **Uptime monitoring** — External uptime checks verify the application is reachable
- [ ] **Incident response playbook** — Documented steps for common failure scenarios

## API Contract Checklist

- [ ] **No breaking changes to existing endpoints** — Existing consumers are not affected
- [ ] **New endpoints follow REST conventions** — Plural nouns, kebab-case, nested routes
- [ ] **Request/response format is consistent** — Follows the standard `ApiResponse` format
- [ ] **Error responses are consistent** — All errors follow the same structure
- [ ] **Versioning strategy defined** — If breaking changes are necessary, versioning is used
- [ ] **Deprecation notice for old endpoints** — Deprecated endpoints have `Deprecated` header or marker
- [ ] **Pagination is standardized** — All paginated endpoints use the same pagination parameters and response format
- [ ] **Filtering and sorting are consistent** — Filter and sort parameters follow the same conventions across endpoints
- [ ] **HTTP methods are correct** — GET for reads, POST for creation, PUT/PATCH for updates, DELETE for deletion
- [ ] **HTTP status codes are correct** — 201 for creation, 200 for success, 204 for no content, etc.
- [ ] **Idempotency considered** — Mutations are idempotent where appropriate (PUT over POST for updates)
- [ ] **Content negotiation** — API respects `Accept` header and returns appropriate content type

## Data Privacy Checklist

- [ ] **PII identified** — All personally identifiable information is identified in the data model
- [ ] **Data minimization** — Only necessary personal data is collected and stored
- [ ] **Consent captured** — User consent is recorded for data collection where required
- [ ] **Data retention policy** — Personal data is retained only as long as necessary
- [ ] **Data deletion mechanism** — Users can request deletion of their personal data
- [ ] **Data export mechanism** — Users can export their personal data in a portable format
- [ ] **Encryption at rest** — Sensitive data is encrypted in the database
- [ ] **Encryption in transit** — All data transmitted uses TLS/SSL
- [ ] **Access controls** — Personal data is accessible only to authorized services and users
- [ ] **Audit trail** — Access to personal data is logged for audit purposes
- [ ] **Third-party data sharing** — Any sharing of personal data with third parties is documented and consent-based
- [ ] **Data breach response plan** — A documented plan exists for responding to data breaches
- [ ] **Privacy by design** — Privacy considerations are integrated into the design from the start
- [ ] **GDPR/CCPA compliance** — Applicable privacy regulations are followed

## Code Review Checklist (For Reviewers)

- [ ] **Purpose understood** — The PR description clearly explains what and why
- [ ] **Scope appropriate** — The PR is focused on a single concern, not multiple
- [ ] **Type safety verified** — No `any`, no unsafe type assertions, no ts-ignore
- [ ] **Error handling reviewed** — All error paths are handled appropriately
- [ ] **Security reviewed** — Auth, authorization, input validation, data exposure
- [ ] **Performance reviewed** — N+1 queries, pagination, indexing, caching
- [ ] **Pattern adherence** — Code follows existing patterns and conventions
- [ ] **No duplicated logic** — Existing utilities are used; no reinvention
- [ ] **Tests adequate** — Tests cover happy path and error cases; edge cases considered
- [ ] **Documentation updated** — README, Swagger, env vars, changelog updated
- [ ] **Breaking changes identified** — API contracts, DB schema, dependencies checked
- [ ] **Code is readable** — Meaningful names, clear structure, appropriate comments
- [ ] **No debugging artifacts** — No console.log, commented code, TODO without ticket reference
- [ ] **Commit history clean** — Commits are atomic, well-named, following conventional commits

## Incident Response Checklist

- [ ] **Incident detected** — Alert triggered or user reported issue
- [ ] **Incident classified** — Severity determined (critical, high, medium, low)
- [ ] **Initial response** — Responder acknowledges the incident within SLO
- [ ] **Impact assessed** — Affected users, services, and data identified
- [ ] **Mitigation applied** — Immediate actions taken to reduce impact (rollback, feature flag, rate limit)
- [ ] **Root cause identified** — The underlying cause is determined
- [ ] **Fix deployed** — Permanent fix is implemented and deployed
- [ ] **Incident documented** — Timeline, impact, root cause, and resolution are recorded
- [ ] **Post-mortem conducted** — Blameless post-mortem with action items
- [ ] **Action items tracked** — Follow-up items are created and assigned
- [ ] **Monitoring improved** — Additional monitoring or alerts are added to detect recurrence
- [ ] **Communication sent** — Status update is communicated to stakeholders

## Dependency Management Checklist

- [ ] **No unnecessary dependencies** — Each dependency serves a clear purpose
- [ ] **Dependencies are pinned** — Exact versions are specified (no `^` or `~` ranges in production)
- [ ] **Lock file committed** — `package-lock.json` or `yarn.lock` is committed to version control
- [ ] **Vulnerability scan run** — `npm audit` or equivalent shows no high/critical vulnerabilities
- [ ] **Deprecated dependencies flagged** — No dependencies are in maintenance/end-of-life mode
- [ ] **Bundle size impact assessed** — New frontend dependencies are evaluated for bundle size impact
- [ ] **TypeScript types available** — Dependencies have built-in types or `@types/*` packages
- [ ] **Peer dependencies satisfied** — All peer dependencies are installed and compatible
- [ ] **No duplicate dependencies** — `npm dedupe` has been run to avoid duplicates
- [ ] **Dev vs prod separation** — Dev-only tools are in `devDependencies`, runtime deps in `dependencies`
- [ ] **License compatibility** — Dependency licenses are compatible with the project license
- [ ] **Dependency update strategy** — A process exists for regularly updating dependencies

## Environment Configuration Checklist

- [ ] **All env vars documented** — Every required env var is listed in `.env.example`
- [ ] **Env var naming consistent** — Follows `PROJECT_NAME_VARIABLE` convention
- [ ] **Default values provided** — Optional env vars have sensible defaults
- [ ] **Validation at startup** — Application fails fast with clear message if required vars are missing
- [ ] **Secrets not in .env.example** — `.env.example` contains placeholder values, not real secrets
- [ ] **Environment-specific files** — `.env.development`, `.env.production`, `.env.test` as needed
- [ ] **No hardcoded fallbacks** — Code doesn't hardcode fallback values for env vars
- [ ] **ConfigService used** — NestJS ConfigService reads env vars, not direct `process.env`
- [ ] **Type safety for config** — Configuration values are validated and typed
- [ ] **Optional vs required clear** — It's clear from the config schema which vars are required

## State Management Checklist (Frontend)

- [ ] **Server state vs client state separated** — Server data uses React Query; UI state uses local state or Zustand
- [ ] **No redundant state** — State that can be derived from other state is computed, not stored
- [ ] **State updates are immutable** — State is never mutated directly; new objects/arrays are created
- [ ] **Global state minimized** — Only truly shared state is in global store; everything else is local
- [ ] **Async state handled** — Loading, error, and success states are all represented
- [ ] **Optimistic updates considered** — For better UX, consider optimistic updates with rollback on error
- [ ] **State persistence** — If state needs to survive refresh, persistence strategy is chosen (localStorage, URL params)
- [ ] **No prop drilling** — Deeply nested props use context or a store instead of drilling through multiple levels
- [ ] **State normalized** — Complex nested state is normalized to avoid duplication and inconsistencies
- [ ] **Selectors used** — Derived data is computed with selectors to optimize re-renders

## Internationalization (i18n) Checklist

- [ ] **All user-facing strings externalized** — No hardcoded strings in components or templates
- [ ] **Translation files organized** — Translations are in structured files by domain or component
- [ ] **Right-to-left (RTL) support** — Layout adapts for RTL languages where needed
- [ ] **Date/number formatting localized** — Dates, times, numbers, and currencies use locale-aware formatting
- [ ] **Pluralization handled** — Plural forms follow locale rules (not just appending "s")
- [ ] **String interpolation used** — Dynamic values use interpolation, not string concatenation
- [ ] **Fallback locale configured** — Missing translations fall back to the default locale
- [ ] **Translation keys are descriptive** — Keys describe the content, not the location (e.g., `greeting.hello` not `header.title`)
- [ ] **No concatenation of translated strings** — Full sentences are translated, not fragments assembled at runtime
- [ ] **Language switcher available** — Users can change the UI language if multiple locales are supported

## Error Boundary Checklist (React)

- [ ] **Global error boundary exists** — A top-level error boundary catches unhandled errors
- [ ] **Feature-level error boundaries** — Major features or routes have their own error boundaries
- [ ] **Fallback UI is user-friendly** — Error states show helpful messages, not technical details
- [ ] **Retry mechanism** — Error boundaries include a "try again" button or auto-retry
- [ ] **Errors logged** — Caught errors are logged to the monitoring service
- [ ] **Nested error boundaries** — A child error boundary failure doesn't break the entire page
- [ ] **Error boundary reset** — Error boundaries can reset to recover from transient errors
- [ ] **No infinite error loops** — Error boundaries detect and break error-render-error cycles

## Testing Strategy Checklist

- [ ] **Unit tests for services** — All service methods have unit tests with mocked dependencies
- [ ] **Integration tests for controllers** — Controllers are tested with actual module loading
- [ ] **E2E tests for critical paths** — Critical user journeys are tested end-to-end
- [ ] **Test coverage meets threshold** — Coverage meets the project's minimum threshold (typically 80%+)
- [ ] **Edge cases tested** — Empty results, invalid IDs, duplicate data, boundary values
- [ ] **Error cases tested** — Each error scenario has a corresponding test
- [ ] **Test data is isolated** — Tests don't share state; each test sets up its own data
- [ ] **Tests are deterministic** — Tests produce the same result every time they run
- [ ] **Tests are fast** — Unit tests complete in milliseconds; integration tests in seconds
- [ ] **Mocking is minimal** — Only external dependencies are mocked; internal logic is tested with real implementations
- [ ] **Test descriptions are clear** — Test names describe the scenario and expected outcome
- [ ] **Arrange-Act-Assert pattern** — Tests follow the AAA pattern for readability
- [ ] **No test interdependence** — Tests can run in any order without affecting each other
- [ ] **Fixtures and factories used** — Test data creation is consistent through fixtures or factories
- [ ] **Snapshot tests are reviewed** — Snapshots are reviewed when they change; not blindly updated

## Responsive Design Checklist

- [ ] **Mobile-first approach** — Base styles target mobile; media queries add larger breakpoints
- [ ] **Breakpoints defined** — Consistent breakpoints are used across the application
- [ ] **Touch-friendly targets** — Buttons and links are at least 44x44px on touch devices
- [ ] **No horizontal scrolling** — Content fits within the viewport width at all breakpoints
- [ ] **Images are responsive** — Images use `srcset` or appropriate sizing for different screens
- [ ] **Tables are responsive** — Tables either horizontally scroll or reformat on small screens
- [ ] **Forms are usable on mobile** — Form inputs are properly sized and spaced for touch
- [ ] **Navigation works on mobile** — Hamburger menu or bottom navigation for mobile
- [ ] **Content is not hidden** — Important content is not hidden on smaller screens
- [ ] **Font sizes are legible** — Minimum 16px font size on mobile to prevent zoom
- [ ] **Tested on real devices** — Layout is verified on actual mobile devices and tablets
- [ ] **Print styles considered** — Content is printable with appropriate styles

## Build and Release Checklist

- [ ] **Build version bumped** — Version follows semver (major.minor.patch)
- [ ] **Changelog updated** — All notable changes are recorded in the changelog
- [ ] **Build artifacts generated** — Production build completes without errors
- [ ] **Source maps configured** — Source maps are generated for debugging (but not served in production)
- [ ] **Tree shaking enabled** — Dead code is eliminated from the production bundle
- [ ] **Code splitting configured** — Application code is split into chunks loaded on demand
- [ ] **Environment-specific config** — Build picks up the correct environment configuration
- [ ] **Release notes prepared** — Release notes summarize changes, known issues, and migration steps
- [ ] **Tag created** — Git tag is created for the release (e.g., `v1.2.3`)
- [ ] **Smoke tests pass** — Critical functionality is verified after build
- [ ] **Canary or blue-green deployment** — Gradual rollout with monitoring between stages
- [ ] **Rollback prepared** — Previous version is ready to deploy if issues arise
- [ ] **Feature flags verified** — Incomplete features are behind feature flags and disabled

## Performance Testing Checklist

- [ ] **Load testing configured** — Tools (k6, Artillery, ab) are configured for load testing
- [ ] **Stress testing performed** — Application behavior under extreme load is understood
- [ ] **Endurance testing performed** — Application stability over extended periods is verified
- [ ] **Response time SLO defined** — p50, p95, and p99 response time targets are defined
- [ ] **Throughput targets defined** — Requests per second targets are defined and measured
- [ ] **Resource utilization monitored** — CPU, memory, and I/O under load are monitored
- [ ] **Bottlenecks identified** — Performance testing reveals bottlenecks for optimization
- [ ] **Database query performance** — Slow queries are identified and optimized before production
- [ ] **Caching effectiveness measured** — Cache hit ratios are measured and optimized
- [ ] **Regression testing automated** — Performance regressions are caught in CI
- [ ] **Baseline established** — Performance baselines exist for comparison
- [ ] **Scalability tested** — Application scales horizontally by adding instances

## Appendix: Task-Type Quick Reference

| If your task involves... | Apply these checklists |
|-------------------------|----------------------|
| Creating a new API endpoint | Pre-Coding, Architecture, TypeScript, NestJS, Security, Verification |
| Creating a new database model | Pre-Coding, Architecture, TypeScript, Prisma, Security, Verification |
| Creating a new React page | Pre-Coding, Architecture, TypeScript, React, Security, Verification |
| Refactoring existing code | Pre-Coding, Architecture, TypeScript (+ applicable framework), Security, Verification |
| Fixing a bug | Pre-Coding, TypeScript (+ applicable framework), Security, Verification |
| Adding authentication/authorization | Pre-Coding, Architecture, TypeScript, NestJS, Security, Verification |
| Updating documentation | Pre-Coding, Verification |
| Installing a new package | Pre-Coding, Architecture, Security, Verification |
| Performance optimization | Pre-Coding, Performance, Verification |
| Database migration | Pre-Coding, Architecture, Prisma, Security, Verification |
| UI redesign | Pre-Coding, Architecture, TypeScript, React, Accessibility, Verification |
| CI/CD pipeline change | Pre-Coding, CI/CD, Security, Verification |
