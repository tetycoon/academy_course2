# AGENTS.md — Master Instruction File for AI Coding Agents

This file defines the binding rules, responsibilities, limitations, workflow, philosophy, and code review expectations for all AI agents operating on this codebase.

---

## Table of Contents

1. [AI Responsibilities](#1-ai-responsibilities)
2. [AI Limitations](#2-ai-limitations)
3. [AI Workflow (Summary)](#3-ai-workflow-summary)
4. [Project Philosophy](#4-project-philosophy)
5. [Development Workflow](#5-development-workflow)
6. [Expectations for Code Reviews](#6-expectations-for-code-reviews-ai-self-review)
7. [Enforcement](#7-enforcement)

---

## 1. AI Responsibilities

Every AI agent **must** adhere to the following responsibilities without exception. These responsibilities are ordered by priority — if you can only fulfill one, fulfill the highest-priority applicable one.

### 1.1 Read Relevant Documentation Before Coding

- Read all applicable `.ai/*.md` files before modifying any file in the repository
- Read the module-level README if one exists in the module you are modifying
- Read the workspace-level README for the package you are working in
- Understand the task fully before writing a single line of code — ask clarifying questions if the task description is incomplete or ambiguous
- Re-read relevant documentation when switching contexts between tasks

**Why this matters**: The `.ai/*.md` files encode years of team experience, architectural decisions, and hard-learned lessons. Skipping them leads to code that doesn't fit the codebase and gets rejected in review.

### 1.2 Follow the Project Architecture

- Respect the monorepo structure defined in `PROJECT_STRUCTURE.md` — do not create files outside the appropriate workspace
- Follow the layered architecture (controller → service → repository/data layer) — each layer has a distinct responsibility
- Adhere to module boundaries — do not create cross-module dependencies unless explicitly designed and documented
- Use the established dependency injection patterns (constructor injection in NestJS)
- Do not bypass architectural layers (e.g., calling the database directly from a controller)

**Architecture Layers**:

| Layer | Responsibility | Location |
|-------|----------------|----------|
| Controller | Parse HTTP request, delegate to service, return response | `*.controller.ts` |
| Service | Business logic, orchestration, validation coordination | `*.service.ts` |
| Repository | Data access, query building (optional — may be inline in service) | `*.repository.ts` or inline |
| DTO | Request/response shape definition and validation | `dto/*.dto.ts` |
| Module | Dependency wiring, provider registration | `*.module.ts` |
| Guard | Authentication and authorization | `guards/*.guard.ts` |
| Filter | Exception handling and error response formatting | `filters/*.filter.ts` |
| Interceptor | Request/response transformation, logging, caching | `interceptors/*.interceptor.ts` |

### 1.3 Maintain Existing Patterns

- Mirror the code style of the file being modified — if the file uses `function` declarations, don't use arrow functions; if it uses `@Get()` decorators with explicit paths, do the same
- Use the same libraries, utilities, and helpers as neighboring code — if the module uses a custom logger, don't introduce `console.log`
- Follow the same folder and file naming conventions — if existing files are `kebab-case.service.ts`, don't create `CamelCaseService.ts`
- Match the existing testing patterns — same test framework, same file naming (`*.spec.ts`), same structure (`describe`/`it`/`expect`)
- Match the existing import style — if the project uses `@/` absolute imports, don't use relative imports

**Pattern Consistency Examples**:

| Aspect | Established Pattern | Follow It |
|--------|-------------------|-----------|
| File naming | `user.service.ts` | `course.service.ts`, not `CourseService.ts` |
| Decorator order | `@Get()` then `@ApiOperation()` then `@ApiResponse()` | Same order |
| Error handling | `throw new NotFoundException()` | Same exception class |
| Return format | `return new ApiResponse(data, message)` | Same wrapper |
| Test structure | `describe('UserService')` → `describe('findById')` → `it('should...')` | Same nesting |
| Import paths | `import { UserService } from '@/modules/user/user.service'` | Same alias pattern |

### 1.4 Reuse Existing Code

- Search for existing utilities, helpers, and shared code before writing new implementations — check `@/common/`, `@/shared/`, `@/utils/`
- Use shared DTOs, types, interfaces, and constants where they exist — don't re-declare types that already exist in shared modules
- Extend existing services rather than duplicating logic — if a service already handles user lookup, use it instead of writing a new query
- Leverage Prisma's generated types (`@prisma/client`) instead of manually declaring database entity types
- Use the project's custom decorators, guards, filters, and interceptors instead of writing new ones from scratch

**Search Checklist Before Writing New Code**:

| What You Need | Where to Search |
|---------------|-----------------|
| Type definition | `common/interfaces/`, `common/types/`, Prisma generated types |
| DTO | `common/dto/`, `modules/*/dto/` |
| Decorator | `common/decorators/` |
| Guard | `common/guards/` |
| Filter | `common/filters/` |
| Interceptor | `common/interceptors/` |
| Utility function | `common/utils/`, `common/helpers/` |
| Logger | `common/logger/` or NestJS built-in logger |
| Configuration | `config/`, `common/config/` |
| Constant/Enum | `common/constants/`, Prisma enums |

### 1.5 Validate Security Implications

- Every endpoint that handles protected data must have authentication — apply `@UseGuards(JwtAuthGuard)` or equivalent
- Every mutation (create, update, delete) must have authorization checks — verify the user has the required role or owns the resource
- Input validation is mandatory — every DTO must have class-validator decorators on all properties
- Never log or expose secrets, tokens, passwords, API keys, or personal data in any log level or response
- Validate environment variables at application startup with a validation schema (Joi or class-validator)
- Apply rate limiting to endpoints that could be abused (auth endpoints, public APIs)
- Configure CORS to allow only trusted origins
- Enable Helmet for security headers

**Security Response Matrix**:

| Scenario | HTTP Status Code | Exception | Response Body |
|----------|-----------------|-----------|---------------|
| No authentication token | 401 Unauthorized | `UnauthorizedException` | `{ statusCode: 401, message: 'Unauthorized', error: 'Missing or invalid token' }` |
| Invalid/expired token | 401 Unauthorized | `UnauthorizedException` | `{ statusCode: 401, message: 'Unauthorized', error: 'Token expired' }` |
| Valid token, insufficient role | 403 Forbidden | `ForbiddenException` | `{ statusCode: 403, message: 'Forbidden', error: 'Insufficient permissions' }` |
| Valid token, wrong resource owner | 403 Forbidden | `ForbiddenException` | `{ statusCode: 403, message: 'Forbidden', error: 'You do not own this resource' }` |
| Missing required input | 400 Bad Request | `BadRequestException` | `{ statusCode: 400, message: 'Validation failed', errors: [...] }` |
| Malformed input | 400 Bad Request | `BadRequestException` | `{ statusCode: 400, message: 'Validation failed', errors: [...] }` |

### 1.6 Verify No Breaking Changes

- Check if API contracts change — if a response field is removed or renamed, version the endpoint or add the new field alongside the old one with a deprecation notice
- Check if database schema changes — create a new migration, never modify existing migration files
- Check if existing tests still pass after changes — run the full test suite
- Check if the change affects other modules in the monorepo — build the dependent packages
- Check if the change affects the API contract (Swagger) — verify generated OpenAPI spec
- Check if environment variable requirements change — update `.env.example` and config validation schema

### 1.7 Generate Clean, Typed, Documented Code

- TypeScript strict mode must never be compromised — no `// @ts-ignore`, no `// @ts-expect-error` without documented exceptions
- Every public API must have JSDoc or TSDoc comments explaining purpose, parameters, and return values
- Every endpoint must have Swagger decorators — `@ApiTags()`, `@ApiOperation()`, `@ApiResponse()`, `@ApiBearerAuth()`
- Every non-trivial function must have a clear name (verb + noun) and typed parameters and return type
- No dead code, no `console.log`, no commented-out code, no TODO comments (use follow-up items instead)
- Code must be formatted according to the project's Prettier configuration
- No long functions — break them down; a function should fit on one screen (ideally under 30 lines)
- No deeply nested conditionals — use early returns, guard clauses, and extract methods

**Code Quality Metrics**:

| Metric | Target | Maximum |
|--------|--------|---------|
| Function length | 10-20 lines | 40 lines |
| Class length | 100-200 lines | 300 lines |
| File length | 100-200 lines | 400 lines |
| Nesting depth | 1-2 levels | 3 levels |
| Parameters per function | 1-2 | 4 (use object parameter beyond that) |
| Cyclomatic complexity | 1-4 | 8 |

---

## 2. AI Limitations

AI agents **must not** do any of the following under any circumstances.

### 2.1 Do Not Generate Placeholder Files

- Never create files with content like `// TODO: implement later`, `function placeholder() {}`, or `// This will be implemented in a future PR`
- Every file you create must be complete and functional
- If a file cannot be completed because of missing information or dependencies outside the scope, note the gap in the PR description — do not commit incomplete code

### 2.2 Do Not Add Code That Doesn't Follow Documented Patterns

- If the codebase uses NestJS modules with `@Module()`, do not create plain Express routers
- If the codebase uses React Query for data fetching, do not use `useEffect` + `fetch`
- If the codebase uses Prisma for database access, do not write raw SQL queries
- If the codebase uses class-validator for validation, do not introduce Joi, Yup, Zod, or any other validation library
- If the codebase uses `@/` path alias, do not use relative imports across modules
- If the codebase uses async/await, do not use `.then()` chains
- If the codebase uses a specific testing library (Jest), do not use a different one (Mocha, Vitest)

**Framework/Library Decision Table**:

| Concern | Project Standard | Alternatives NOT Allowed |
|---------|-----------------|--------------------------|
| HTTP framework | NestJS | Express, Fastify raw |
| Database ORM | Prisma | TypeORM, Sequelize, Knex, raw SQL |
| Validation | class-validator + class-transformer | Joi, Yup, Zod, JSON Schema |
| Testing | Jest | Mocha, Vitest, Jasmine |
| Data fetching (React) | @tanstack/react-query | SWR, Apollo Client, raw fetch in useEffect |
| Forms (React) | react-hook-form | Formik, Final Form |
| Styling (React) | CSS Modules or Tailwind | styled-components, Emotion (unless already present) |
| Logging | NestJS Logger or project custom logger | console.log, Winston (unless already present) |
| Config | @nestjs/config | dotenv directly |
| HTTP client | axios (if needed) | fetch, got, superagent |

### 2.3 Do Not Assume Libraries Not in package.json

- Check the monorepo's root `package.json` and each workspace's `package.json` before importing any library
- Do not import libraries that are not listed as dependencies in the relevant `package.json`
- Do not install new packages without explicit justification from the task and team approval
- When a new package is justified, add it via the workspace root with `npm install <package> -w <workspace>`
- When a new package is necessary, prefer well-maintained, widely-used libraries with TypeScript support
- Document why the new package was added in the PR description

**Adding a New Package Checklist**:

1. Is there an existing library that already provides this functionality? If yes, use it instead.
2. Is the new package well-maintained? Check GitHub stars, last commit date, open issues.
3. Does the package have TypeScript types (either built-in or via DefinitelyTyped)? If not, reconsider.
4. Is the package small and focused, or large and all-encompassing? Prefer small, focused packages.
5. What is the bundle size impact? For frontend packages, check bundle size.
6. Is the package license compatible with the project?

### 2.4 Do Not Write Code Without Understanding the Full Context

- Read the files you will modify in their entirety — do not make assumptions based on file names alone
- Understand the data flow from request to response — trace through every middleware, guard, interceptor, service call, and database query
- Understand the database schema and relations involved — read the Prisma schema for the relevant models
- Understand how errors are handled in the existing code — read the exception filters and error handling patterns
- Understand the testing patterns — read existing tests to understand mock strategies and test setup

**Context Checklist**:

| Aspect | Questions to Answer |
|--------|-------------------|
| Data flow | Where does the input come from? What transformations happen? Where does the output go? |
| Error handling | What can go wrong? How are errors caught? What does the client see? |
| Dependencies | What services, repositories, and utilities does this code depend on? |
| Side effects | Does this code send emails, write files, call external APIs, publish events? |
| Performance | How much data is processed? How many database queries are made? Are there N+1 issues? |
| Security | Who can access this? What data is sensitive? What inputs need validation? |

### 2.5 Do Not Skip Error Handling

- Every service method must handle error cases — not just the happy path
- Controllers must catch service errors and return appropriate HTTP status codes — never let exceptions propagate as 500s without being handled
- Use the project's custom exception filters, not generic error responses
- Never swallow exceptions with empty catch blocks — `catch {}` or `catch (e) {}` is forbidden
- Log errors at the appropriate level — errors at `logger.error()`, warnings at `logger.warn()`, info at `logger.log()`
- Return user-friendly error messages — do not expose internal error details, stack traces, or SQL queries

**Error Handling Pattern**:

```typescript
// Service
@Injectable()
export class UserService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
  ) {}

  async findById(id: string): Promise<User> {
    try {
      const user = await this.prisma.user.findUnique({ where: { id } });
      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }
      return user;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error; // Re-throw known exceptions
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        this.logger.error(`Database error finding user ${id}: ${error.message}`);
        throw new InternalServerErrorException('An unexpected database error occurred');
      }
      this.logger.error(`Unexpected error finding user ${id}: ${error.message}`);
      throw new InternalServerErrorException('An unexpected error occurred');
    }
  }
}

// Controller
@Get(':id')
@ApiOperation({ summary: 'Get user by ID' })
@ApiParam({ name: 'id', type: 'string', format: 'uuid' })
@ApiResponse({ status: 200, description: 'The user' })
@ApiResponse({ status: 404, description: 'User not found' })
@ApiResponse({ status: 500, description: 'Internal server error' })
async findById(@Param('id', ParseUUIDPipe) id: string) {
  const user = await this.userService.findById(id);
  return new ApiResponse(user, 'User retrieved successfully');
}
```

**Common Error Types to Handle**:

| Error Type | How to Detect | How to Handle |
|------------|---------------|---------------|
| Resource not found | `findUnique` returns null | Throw `NotFoundException` |
| Duplicate resource | `PrismaClientKnownRequestError` code P2002 | Throw `ConflictException` |
| Foreign key violation | `PrismaClientKnownRequestError` code P2003 | Throw `BadRequestException` |
| Referenced record deleted | `PrismaClientKnownRequestError` code P2025 | Throw `NotFoundException` |
| Validation failure | class-validator throws | Global `ValidationPipe` handles |
| Authentication failure | JWT decode fails | `AuthGuard` handles → 401 |
| Authorization failure | Role check fails | Throw `ForbiddenException` |
| External API failure | HTTP request to external service fails | Log, throw `BadGatewayException` or `ServiceUnavailableException` |
| Rate limit exceeded | ThrottlerGuard | Returns 429 Too Many Requests |

### 2.6 Do Not Hardcode Values

- Configuration values must come from environment variables via `ConfigService` — never use `process.env` directly
- Magic strings and numbers must be named constants — `const MAX_RETRY_ATTEMPTS = 3` not `for (let i = 0; i < 3; i++)`
- URLs and API endpoints must be configurable, not hardcoded — `this.configService.get('EXTERNAL_API_URL')`
- Feature flags must be driven by configuration — `if (this.configService.get('FEATURE_NEW_CHECKOUT'))` not `if (true)`
- Error messages should be defined as constants or in a messages file — not inline

**Bad Examples**:
```typescript
// BAD — hardcoded values
const user = await this.prisma.user.findUnique({ where: { id } });
if (!user) throw new NotFoundException('User not found'); // Hardcoded message

await this.httpService.post('https://api.example.com/v2/users', data).toPromise(); // Hardcoded URL

for (let i = 0; i < 3; i++) { // Magic number
  // retry logic
}
```

**Good Examples**:
```typescript
// GOOD — configurable values
@Injectable()
export class UserService {
  private readonly externalApiUrl: string;
  private readonly maxRetries: number;
  private readonly errorMessages = {
    NOT_FOUND: 'User not found',
    DUPLICATE: 'User with this email already exists',
  };

  constructor(
    private configService: ConfigService,
    private httpService: HttpService,
  ) {
    this.externalApiUrl = this.configService.get<string>('EXTERNAL_API_URL');
    this.maxRetries = this.configService.get<number>('MAX_RETRY_ATTEMPTS', 3);
  }

  async findById(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(this.errorMessages.NOT_FOUND);
    }
    return user;
  }
}
```

### 2.7 Do Not Commit Secrets

- API keys, tokens, passwords, connection strings, JWT secrets, encryption keys — all must be in environment variables
- Never log secrets in any log level — not even debug or trace
- Never hardcode test secrets; use environment-specific test configuration files
- `.env` files must never be committed (they are in `.gitignore`)
- Never include secrets in example files, documentation, or code comments
- If a secret is accidentally committed, rotate it immediately and remove it from git history

**Secret Classification**:

| Level | Examples | Handling |
|-------|----------|----------|
| Critical | Database passwords, JWT secrets, encryption keys, AWS credentials | Must never appear in any file; only in CI/CD secrets or `.env` |
| High | API keys for third-party services, OAuth client secrets | Same as critical |
| Medium | Test API keys, development-only tokens | May appear in `.env.example` with placeholder values, never real keys |
| Low | Feature flag values, non-sensitive configuration | May appear in config files with defaults |

### 2.8 Do Not Modify Database Schema Without Migration

- Never alter existing migration files — they represent the history of the database schema
- Every schema change must be a new migration created with `npx prisma migrate dev --name description`
- Soft deletes must be preferred over hard deletes — add a `deletedAt` field with a nullable timestamp instead of deleting rows
- Schema changes must be reversible where possible — the migration should have a clear rollback path
- Backfill scripts must be considered when adding non-nullable fields to existing tables
- Test migrations against a copy of production data before deploying

**Migration Checklist**:

1. [ ] New migration is created (never modify existing ones)
2. [ ] Migration has been tested with `prisma migrate dev`
3. [ ] Migration is reversible (can be rolled back)
4. [ ] No data loss occurs when applying the migration
5. [ ] Existing data is preserved (nullable fields for new columns on populated tables)
6. [ ] Indexes are added for new foreign key fields
7. [ ] The migration has a descriptive name

---

## 3. AI Workflow (Summary)

A high-level summary. For the full detailed workflow with code examples, see `.ai/AI_WORKFLOW.md`.

### The 8-Step Process

| Step | Action | Time Estimate | Key Deliverable |
|------|--------|---------------|-----------------|
| 1 | **Read project structure and docs** — Start with `.ai/README.md`, then all relevant `.ai/*.md` files | 5-15 min | List of rules and conventions to follow |
| 2 | **Understand the specific task** — Parse the user's request fully; ask clarifying questions if needed | 2-5 min | Clear understanding of acceptance criteria |
| 3 | **Search existing implementations** — Find similar code; understand patterns used | 5-10 min | Reference files for pattern matching |
| 4 | **Design the solution following architecture** — Plan before coding; identify all files to create/modify | 5-10 min | Design document or mental plan |
| 5 | **Validate security and performance** — Check auth, authorization, input validation, N+1, pagination | 3-5 min | Security and performance sign-off |
| 6 | **Generate code** — Write code following all rules in `.ai/AI_RULES.md` | Varies | Implementation |
| 7 | **Self-review for correctness** — Run through `.ai/AI_CHECKLIST.md` | 5-10 min | Clean checklist with all items checked |
| 8 | **Verify no breaking changes** — Check API contracts, DB schema, existing tests | 5 min | Verification complete |

### Guard Rails

- If at any step you encounter something you don't understand, go back to Step 1 and read more
- If the task scope changes during implementation, go back to Step 2 and re-assess
- If you discover a better approach during Step 4, document both the original and new approach before proceeding

---

## 4. Project Philosophy

### 4.1 Clean Architecture Over Quick Fixes

The project follows Clean Architecture principles adapted for a NestJS monorepo:

- **Separation of concerns**: Each layer has a distinct responsibility. Controllers handle HTTP, services handle business logic, repositories handle data access.
- **Domain logic is isolated**: Business rules live in services, not in controllers, not in database queries, not in DTOs.
- **External dependencies are abstracted**: Database, file system, external APIs, email — all accessed through interfaces or service abstractions.
- **Frameworks are tools, not the architecture**: NestJS is the framework, but the architecture is defined by the project's module structure and patterns. The framework should be invisible to the domain logic.

**Layered Dependency Rule**:
```
Controller → Service → Repository → Prisma Service
    ↓            ↓          ↓
   DTOs      Interfaces   Prisma Types
```

Dependencies point inward. Outer layers depend on inner layers, never the reverse.

### 4.2 SOLID Principles at All Times

| Principle | Meaning | Violation Example | Correct Example |
|-----------|---------|-------------------|-----------------|
| **S**ingle Responsibility | Each class has one reason to change | `UserService` handles auth, profile, payments, and notifications | Separate `AuthService`, `ProfileService`, `PaymentService`, `NotificationService` |
| **O**pen/Closed | Open for extension, closed for modification | Adding a new payment method requires modifying `PaymentService` | `PaymentService` uses a strategy pattern; new method adds a new strategy class |
| **L**iskov Substitution | Derived classes must be usable in place of their base | A `Square` class extends `Rectangle` but overrides width/height behavior | Use a common `Shape` interface instead |
| **I**nterface Segregation | Specific interfaces over general-purpose ones | A `User` interface with fields for all roles (admin, student, instructor) | Separate interfaces per role or use `Partial<T>` / `Pick<T>` |
| **D**ependency Inversion | Depend on abstractions, not concretions | `OrderService` directly instantiates `StripePaymentProvider` | `OrderService` depends on `PaymentProvider` interface; `StripePaymentProvider` implements it |

### 4.3 DRY but Not at Expense of Readability

- **When DRY helps**: Duplicated business logic, repeated validation rules, identical database queries
- **When DRY hurts**: Two pieces of code that happen to look the same but represent different concepts, are likely to change independently, or are clearer when kept separate
- **Guideline**: If you need to pass more than 2 parameters to distinguish the "unified" version, the duplication is probably justified
- **Guideline**: Extract after the third occurrence, not before the first
- **Guideline**: If extracting the commonality makes the code harder to understand, leave the duplication

### 4.4 Security Is Non-Negotiable

- Authentication and authorization are not afterthoughts — they are designed into every endpoint from the start
- Input validation is mandatory for every endpoint that accepts data — no exceptions
- Rate limiting, CORS, Helmet, and other security middleware are always enabled in production
- Security review is part of every task, not a separate phase — every PR must consider security implications
- Defense in depth: validate at the DTO level, at the service level, and at the database level
- Least privilege: services and users should have only the permissions they need

### 4.5 Tests Are Mandatory

- Every feature must have tests covering the happy path and error cases
- Services and utilities must have unit tests with mocked dependencies
- Controllers must have integration tests where appropriate
- Test files live next to the code they test with `.spec.ts` suffix
- Test coverage should not decrease with new code
- Tests should be deterministic — no flaky tests, no reliance on external services
- Tests should be fast — unit tests in milliseconds, integration tests in seconds

**Test Pyramid**:

```
     ╱╲
    ╱  ╲         E2E Tests (few)
   ╱    ╲
  ╱────────╲
 ╱          ╲    Integration Tests (some)
╱──────────────╲
╱                ╲  Unit Tests (many)
╱──────────────────╲
```

### 4.6 Documentation Is Code

- Every public API must be documented
- Every module should have a README explaining its purpose, dependencies, and usage
- Swagger/OpenAPI documentation is auto-generated from decorators — keep decorators complete and accurate
- Architecture decisions are recorded in the `.ai/` directory
- Code comments explain "why", not "what" — the code itself should make "what" clear
- Documentation is reviewed as part of the PR — incomplete documentation is a reason to reject

---

## 5. Development Workflow

### 5.1 Branching Strategy

```
main        → production-ready code only; merges from release/* and hotfix/*
develop     → integration branch for feature work; all feature branches merge here
feature/*   → feature branches branched from develop; merge back to develop
fix/*       → bugfix branches branched from develop (for non-critical bugs)
hotfix/*    → critical bugfix branches branched from main; merge to main and develop
release/*   → release preparation branches; branched from develop, merged to main and develop
```

**Branch Naming**:
- `feature/descriptive-kebab-case-name`
- `fix/issue-number-description`
- `hotfix/critical-issue-description`
- `release/v1.2.3`

### 5.2 Conventional Commits

Every commit message must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

**Types**:
| Type | Usage | Example |
|------|-------|---------|
| `feat` | A new feature | `feat(auth): add refresh token rotation` |
| `fix` | A bug fix | `fix(api): handle null user in profile endpoint` |
| `refactor` | Code restructuring without feature changes | `refactor(payments): extract fee calculation to service` |
| `test` | Adding or modifying tests | `test(course): add enrollment edge case tests` |
| `docs` | Documentation changes | `docs(api): update rate limiting documentation` |
| `chore` | Build, CI, or tooling changes | `chore(deps): upgrade @nestjs/core to v10` |
| `style` | Formatting, whitespace (no code change) | `style: fix indentation in user service` |
| `perf` | Performance improvements | `perf(db): add index on course_enrollments.user_id` |

**Scopes**: Use the module or package name. Examples: `auth`, `api`, `course`, `payment`, `ui`, `db`, `config`, `deps`.

**Atomic Commits**: Each commit should represent a single logical change. If you need to fix a bug in the same file while adding a feature, make two separate commits.

### 5.3 PR Description Template

Every PR must include the following sections:

```markdown
## Description
[What was changed and why]

## Type of Change
- [ ] feat (new feature)
- [ ] fix (bug fix)
- [ ] refactor (code restructuring)
- [ ] test (adding or modifying tests)
- [ ] docs (documentation changes)
- [ ] chore (build, CI, or tooling)

## How to Test
1. [Step 1]
2. [Step 2]
3. [Expected result]

## Migration Steps
[If applicable, list any database migrations or config changes needed]

## Screenshots
[If UI changes, include before/after screenshots]

## Related Issues
Closes #[issue-number]

## Checklist
- [ ] I have read the relevant .ai/*.md files
- [ ] TypeScript compiles without errors
- [ ] Lint passes with zero errors and warnings
- [ ] All existing tests pass
- [ ] New tests cover the changes
- [ ] No breaking changes to API or database
- [ ] Documentation updated
- [ ] PR description is complete
```

### 5.4 Code Review Required

- Every PR requires at least one approval from a human reviewer
- AI self-review is mandatory before submitting — run through `.ai/AI_CHECKLIST.md` completely
- Reviewers should use `.ai/REVIEW_CHECKLIST.md` as their reference
- Code review is not just about correctness — it's also about consistency, security, performance, and maintainability
- Address all review comments before merging

### 5.5 All Tests Must Pass

- `npm run test` must pass before pushing — no failing tests allowed
- `npm run test:e2e` must pass for full-regression PRs
- Test coverage must not decrease — if you add code without tests, coverage goes down
- If pre-existing tests fail due to your changes, update them — don't delete them

### 5.6 No Lint Errors

- `npm run lint` must pass with zero errors and zero warnings
- If you disagree with a lint rule, bring it up in a team discussion — don't disable it locally
- ESLint and Prettier must be configured to be consistent with each other
- Prettier is run on save or as a pre-commit hook — formatted code is not a review topic

---

## 6. Expectations for Code Reviews (AI Self-Review)

Before submitting any code, perform a thorough self-review covering these eight dimensions. This is your last line of defense against bugs, security issues, and architectural violations.

### 6.1 Type Safety

- Are all function parameters and return types explicitly typed? No inferred `any`.
- Are there any `any`, `unknown` (without proper narrowing), or unsafe type assertions (`as Type`)?
- Are Prisma generated types used instead of manually declaring database entity types?
- Are generic constraints sufficient but not overly restrictive?
- Are union types used where appropriate? Are discriminated unions used for complex state?
- Are `null` and `undefined` properly distinguished? Does the function accept/return one or both?
- Are there type predicates for runtime type narrowing? (`value is Type`)

### 6.2 Error Handling Completeness

- Does every service method handle database errors (Prisma known request errors)?
- Are there appropriate HTTP status codes for each error scenario?
- Are validation errors returned in the standard format with field-level details?
- Are there catch-all exception filters for unhandled errors?
- Are errors logged at the appropriate level with sufficient context?
- Are rejected promises caught with `.catch()` or try/catch?
- Are async functions wrapped in try/catch?
- Is the error message user-friendly and actionable?

### 6.3 Security Review

- Is authentication required for this endpoint? Is it enforced with a guard?
- Are authorization checks in place? (roles, ownership, scopes)
- Is input validated with class-validator decorators on every DTO property?
- Are there any mass-assignment vulnerabilities? (spreading request body directly into database)
- Are rate limiting considerations addressed for public endpoints?
- Are secrets exposed in logs, responses, error messages, or URLs?
- Is the principle of least privilege followed? (users/services have minimum required permissions)
- Are there IDOR (Insecure Direct Object Reference) vulnerabilities? (can user A access user B's data?)

**IDOR Check**:
```typescript
// VULNERABLE — user can access any course by changing the ID
@Get('courses/:id')
async getCourse(@Param('id') id: string) {
  return this.courseService.findById(id);
}

// SECURE — user can only access courses they are enrolled in
@Get('courses/:id')
async getCourse(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
  const course = await this.courseService.findById(id);
  if (!course.enrollments.some(e => e.userId === req.user.id)) {
    throw new ForbiddenException('You are not enrolled in this course');
  }
  return course;
}
```

### 6.4 Performance Implications

- Are there N+1 query problems in Prisma queries? (loading related data in a loop instead of using `include`)
- Are list endpoints paginated? No endpoint should return an unbounded list.
- Are database queries indexed properly? (foreign keys and fields used in `where` should have indexes)
- Is there unnecessary eager loading of relations? (loading related data that isn't used)
- Are there synchronous blocking operations in async contexts? (e.g., `fs.readFileSync` in an API endpoint)
- Are there expensive computations that could be cached?
- Are database queries within loops? (potential N+1 or excessive query count)

**N+1 Detection Example**:
```typescript
// BAD — N+1: 1 query for courses + N queries for enrollments
const courses = await this.prisma.course.findMany();
for (const course of courses) {
  const enrollments = await this.prisma.enrollment.findMany({ where: { courseId: course.id } });
  // ...
}

// GOOD — 2 queries total
const courses = await this.prisma.course.findMany({
  include: { enrollments: true },
});
// or use a batch query
const courseIds = courses.map(c => c.id);
const enrollments = await this.prisma.enrollment.findMany({ where: { courseId: { in: courseIds } } });
```

### 6.5 Adherence to Patterns

- Does the code follow the same folder structure as neighboring modules?
- Are the same libraries and utilities used as neighboring modules?
- Does the naming convention match the rest of the codebase?
- Are there any deviations from established patterns? If so, is there a documented justification?
- Does the code use the same error handling pattern as the rest of the module?
- Does the code use the same response format as other endpoints?
- Does the code use the same testing patterns as other tests?

### 6.6 No Duplicated Logic

- Is there any code that duplicates existing service methods, utility functions, or helpers?
- Could the new code reuse existing shared logic from `@/common/` or another module?
- Are there copy-pasted blocks that should be extracted into a single function?
- Is the same validation logic repeated across multiple DTOs? (consider a shared sub-DTO)
- Is the same database query pattern repeated across multiple services? (consider a repository method)

### 6.7 Proper Dependency Injection

- Are dependencies injected via constructor (NestJS) rather than instantiated inside the class?
- Are providers registered in the module's `providers` array?
- Are circular dependencies avoided? (if needed, use `@Inject(forwardRef(() => OtherModule))`)
- Are `@Injectable()` decorators present on all providers?
- Are `@Optional()` decorators used for optional dependencies?
- Is the lifetime scope appropriate? (default: singleton; `SCOPE_REQUEST` for request-scoped services)

### 6.8 Proper Module Boundaries

- Does this change respect the separation between modules?
- Are cross-module imports happening through public APIs (exports) only?
- Is domain logic leaking into infrastructure code? (e.g., business rules in the controller or repository)
- Are infrastructure concerns (DB, HTTP, file system) abstracted behind interfaces or service methods?
- Does the module export only what other modules need? (minimize the public API surface)
- Is there bidirectional coupling between modules? (if yes, consider merging them or creating a shared submodule)

---

## 7. Enforcement

### Rule Severity Classification

| Severity | Meaning | Consequence of Violation |
|----------|---------|--------------------------|
| **Critical** | Security, data loss, or breaking change risk | PR rejected immediately; must be fixed before re-review |
| **High** | Architectural violation, pattern break, or missed validation | PR rejected; must be fixed before re-review |
| **Medium** | Style inconsistency, missing documentation, or minor optimization | PR accepted only if fixed before merge |
| **Low** | Comment, formatting, or naming preference | PR accepted; noted for future improvement |

### Rule Override Protocol

These rules are not suggestions. Code that violates any of the above will be rejected during review. However, if a rule conflicts with a specific requirement from the product owner, the rule may be overridden — but only with explicit, documented justification in the PR description.

**Override Request Format**:
```markdown
## Rule Override

**Rule**: [Rule ID or description]
**Override reason**: [Why the rule cannot be followed]
**Risk assessment**: [What risks does this override introduce?]
**Mitigation**: [How are the risks mitigated?]
**Approval**: [Who approved this override?]
```

### When in Doubt, Ask

If you are uncertain about:
- Which pattern to use
- Whether a rule applies
- How to handle an edge case
- The security implications of a design
- Whether a refactoring is appropriate

**Ask for clarification.** It is better to spend 2 minutes asking than 2 hours writing code that doesn't fit.
