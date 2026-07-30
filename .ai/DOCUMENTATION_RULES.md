# Documentation Rules

> Version: 1.0.0  
> Last updated: 2026-07-30  
> Applies to: All documentation within the Antony Online Course Software project

---

## Table of Contents

1. [Documentation Philosophy](#1-documentation-philosophy)
2. [Documentation Types](#2-documentation-types)
3. [Code Documentation](#3-code-documentation)
4. [README Standards](#4-readme-standards)
5. [Swagger / OpenAPI](#5-swagger--openapi)
6. [Engineering Handbook (.ai/)](#6-engineering-handbook-ai)
7. [Inline Comments](#7-inline-comments)
8. [Documentation as Code](#8-documentation-as-code)
9. [What Must Be Documented](#9-what-must-be-documented)
10. [Documentation Quality Standards](#10-documentation-quality-standards)
11. [Good Examples](#11-good-examples)
12. [Bad Examples](#12-bad-examples)
13. [Review Process](#13-review-process)
14. [Tooling](#14-tooling)

---

## 1. Documentation Philosophy

### Why Documentation Matters

Documentation is not an afterthought — it's an integral part of the software development process. Good documentation:

- **Onboards new team members faster** — Reduces ramp-up time from weeks to days
- **Reduces context-switching** — Answers questions without interrupting teammates
- **Prevents knowledge loss** — When people leave, their knowledge stays
- **Improves code quality** — Forces authors to think about their design
- **Enables better reviews** — Reviewers understand context without asking

### Documentation Principles

1. **Document WHY, not WHAT** — The code shows what it does. Documentation explains why it does it that way
2. **Keep it close to the code** — Documentation in the same repository stays in sync
3. **Treat documentation as code** — Same review process, same quality standards
4. **Update documentation with code changes** — Documentation is stale the moment it's inaccurate
5. **Write for the reader, not yourself** — Consider what the reader needs to know
6. **Prefer automation** — Auto-generate what you can (API docs, types)
7. **Be concise** — Every word should serve a purpose

### The Documentation Trade-off

```
Write documentation when:
  - The code implements complex business logic
  - There's a non-obvious design decision
  - Multiple developers will work on the same code
  - The code handles edge cases or errors
  - External developers will use the API

Don't write documentation when:
  - The code is self-explanatory (well-named functions)
  - The behavior is obvious from the type signature
  - The information would be redundant
  - The code is likely to change frequently (docs would be stale)
```

---

## 2. Documentation Types

### Documentation Inventory

| Type | Location | Audience | Purpose | Update Frequency |
|---|---|---|---|---|
| Code comments | In source files | Developers | Explain complex logic | With code changes |
| JSDoc/TSDoc | In source files | Developers/API consumers | Document public APIs | With API changes |
| README.md | Repository root | All stakeholders | Project overview, setup | Monthly or on major changes |
| Swagger/OpenAPI | Generated | API consumers | API reference | With API changes |
| Engineering handbook | `.ai/` directory | Developers | Conventions, rules, processes | Quarterly or on process changes |
| Architecture docs | `docs/` or ADRs | Developers/Architects | Design decisions | With architecture changes |
| Environment docs | `.env.example` | Operators/Developers | Configuration reference | When env vars change |
| Deployment docs | `.ai/DEPLOYMENT.md` | Operators | Deploy, run, monitor | On infrastructure changes |
| CHANGELOG.md | Repository root | All stakeholders | Release notes | With each release |

### Documentation by Audience

```
End Users          → README (quick start), Swagger (API docs)
New Developers     → README (setup), .ai/* (conventions)
Contributors       → .ai/* (rules), inline comments (code)
Operators          → DEPLOYMENT.md, environment docs
Architects         → ADRs (decision records)
```

---

## 3. Code Documentation

### JSDoc / TSDoc Standards

Use **JSDoc** (for JavaScript) or **TSDoc** (for TypeScript) for documenting public APIs.

### When to Use JSDoc/TSDoc

| Scenario | Required? |
|---|---|
| Public API functions/classes | ✅ Required |
| Exported interfaces and types | ✅ Required |
| Controller endpoints | ✅ Required (also generates Swagger) |
| Complex parameters or return types | ✅ Required |
| Internal/private functions | ❌ Optional (use inline comments) |
| Trivial getters/setters | ❌ Not needed |

### JSDoc Format

```typescript
/**
 * Description of what the function/class does.
 * Use complete sentences. Explain the purpose, not the implementation.
 *
 * @param paramName - Description of the parameter.
 * @param paramName - Description of another parameter.
 * @returns Description of the return value.
 * @throws {ErrorType} When and why this error is thrown.
 *
 * @example
 * ```typescript
 * const result = enrollUser('user-1', 'course-1');
 * ```
 */
export function enrollUser(userId: string, courseId: string): Promise<Enrollment> {
  // ...
}
```

### Required Tags

| Tag | Required | Description |
|---|---|---|
| `@param` | Yes (if parameters exist) | Describe each parameter |
| `@returns` | Yes (if return value) | Describe the return value |
| `@throws` | Yes | Document when errors are thrown |
| `@example` | Recommended | Show usage examples |
| `@deprecated` | If applicable | State replacement and migration path |

### Controller Documentation (Swagger Integration)

```typescript
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Courses')
@Controller('courses')
export class CoursesController {
  @Post(':id/enroll')
  @ApiOperation({ summary: 'Enroll a user in a course' })
  @ApiParam({ name: 'id', description: 'Course ID' })
  @ApiBody({ type: EnrollDto })
  @ApiResponse({ status: 201, description: 'User enrolled successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  @ApiResponse({ status: 409, description: 'User already enrolled' })
  @ApiBearerAuth()
  async enroll(
    @Param('id') courseId: string,
    @Body() dto: EnrollDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<Enrollment> {
    return this.coursesService.enrollUser(req.user.id, courseId);
  }
}
```

### Interface and Type Documentation

```typescript
/**
 * Represents a course enrollment with user and course details.
 */
export interface Enrollment {
  /** Unique identifier for the enrollment */
  id: string;

  /** ID of the enrolled user */
  userId: string;

  /** ID of the course the user enrolled in */
  courseId: string;

  /** Timestamp when the enrollment was created */
  enrolledAt: Date;

  /** Current status of the enrollment */
  status: EnrollmentStatus;
}

/**
 * Status options for course enrollments.
 */
export enum EnrollmentStatus {
  /** Enrollment is active and in progress */
  ACTIVE = 'active',

  /** User has completed the course */
  COMPLETED = 'completed',

  /** Enrollment has been cancelled */
  CANCELLED = 'cancelled',
}
```

### What NOT to Document with JSDoc

```typescript
// BAD: Obvious from the code
/**
 * Gets the ID.
 * @returns The ID.
 */
getId(): string { return this.id; }

// GOOD: Only if there's something non-obvious
/**
 * Gets the enrollment ID.
 * The ID is generated as a ULID for sortable unique identifiers.
 */
getId(): string { return this.id; }
```

---

## 4. README Standards

### README Structure

Every repository must have a `README.md` at the root with the following sections:

```markdown
# Project Name

Brief description (1-2 sentences) of what the project does.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Available Scripts](#available-scripts)
- [Architecture](#architecture)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

## Prerequisites

- Node.js v18+
- pnpm 8+
- Docker Desktop (for local services)
- PostgreSQL 16 (or use Docker)

## Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/company/course-platform.git
cd course-platform
```

### 2. Install dependencies
```bash
pnpm install
```

### 3. Set up environment variables
```bash
cp .env.example .env
# Edit .env with your configuration
```

### 4. Start infrastructure services
```bash
docker compose -f infrastructure/compose/docker-compose.dev.yml up -d
```

### 5. Run database migrations
```bash
pnpm prisma:migrate
```

### 6. Start development servers
```bash
pnpm dev
```

## Project Structure
```
├── apps/
│   ├── api/          # NestJS backend API
│   └── web/          # React frontend
├── packages/
│   ├── ui/           # Shared UI components
│   ├── types/        # Shared TypeScript types
│   └── e2e/          # End-to-end tests
├── infrastructure/
│   ├── compose/      # Docker Compose files
│   └── scripts/      # Deployment scripts
├── prisma/           # Database schema and migrations
└── .ai/              # Engineering handbook
```

## Available Scripts
| Command | Description |
|---|---|
| `pnpm dev` | Start all services in development mode |
| `pnpm build` | Build all packages for production |
| `pnpm test` | Run all tests |
| `pnpm lint` | Lint all files |
| `pnpm format` | Format code with Prettier |
| `pnpm prisma:studio` | Open Prisma Studio |

## Architecture
[Brief architecture description or link to detailed docs]

## Environment Variables
See [Environment Variables](#environment-variables) section or `.env.example`.

## Deployment
See [DEPLOYMENT_RULES.md](./.ai/DEPLOYMENT_RULES.md).

## Contributing
See the [Engineering Handbook](./.ai/) for contribution guidelines.

## License
MIT
```

### README Quality Checklist

- [ ] Project name and description at the top
- [ ] Prerequisites listed with exact versions
- [ ] Setup instructions are step-by-step and copy-pasteable
- [ ] Project structure diagram is included
- [ ] Available scripts table is complete
- [ ] Environment variables are documented (or reference .env.example)
- [ ] Architecture overview is present
- [ ] Links to detailed documentation (.ai/ directory)
- [ ] No outdated information
- [ ] Screenshots included for UI projects

---

## 5. Swagger / OpenAPI

### Auto-generation from Decorators

Swagger documentation is auto-generated from NestJS decorators. Manual OpenAPI spec files should be avoided.

### Configuration

```typescript
// main.ts
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

const config = new DocumentBuilder()
  .setTitle('Course Platform API')
  .setDescription('REST API for the Antony Online Course Software platform')
  .setVersion('1.0')
  .addBearerAuth()
  .addTag('auth', 'Authentication endpoints')
  .addTag('courses', 'Course management')
  .addTag('enrollments', 'Course enrollment')
  .addTag('users', 'User management')
  .build();

const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('api/docs', app, document);
```

### What Must Be Annotated

- All controller endpoints (`@ApiOperation`, `@ApiResponse`)
- All DTOs with decorators (`@ApiProperty`)
- All query parameters and path parameters
- Authentication requirements (`@ApiBearerAuth`)
- Error responses for each endpoint

### DTO Documentation

```typescript
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEmail, IsOptional } from 'class-validator';

export class CreateUserDto {
  @ApiProperty({
    description: 'User email address',
    example: 'user@example.com',
    required: true,
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'User display name',
    example: 'John Doe',
    required: true,
    minLength: 2,
    maxLength: 100,
  })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'User profile picture URL',
    example: 'https://example.com/avatar.jpg',
    required: false,
  })
  @IsOptional()
  @IsString()
  avatarUrl?: string;
}
```

### Accessing Swagger UI

- Development: `http://localhost:4000/api/docs`
- Staging: `https://staging.api.courseplatform.com/api/docs`
- Production: Swagger is disabled (security best practice)

### OpenAPI Best Practices

1. **Use proper HTTP methods** — GET for read, POST for create, PUT/PATCH for update, DELETE for delete
2. **Use standard status codes** — 200 OK, 201 Created, 204 No Content, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict, 500 Internal Server Error
3. **Document error responses** — Include the error schema in `@ApiResponse`
4. **Use examples** — Provide realistic examples in `@ApiProperty`
5. **Keep DTOs focused** — One DTO per operation (don't reuse DTOs for multiple endpoints)

---

## 6. Engineering Handbook (.ai/)

### Purpose

The `.ai/` directory serves as the **engineering handbook** — a single source of truth for development conventions, rules, and processes.

### Directory Structure

```
.ai/
├── GIT_RULES.md              # Git workflow, branching, PR process
├── COMMIT_RULES.md           # Conventional commit message format
├── BRANCHING.md              # Branching strategy and lifecycle
├── TESTING_RULES.md          # Testing framework, types, coverage
├── DOCUMENTATION_RULES.md    # This file — documentation standards
└── DEPLOYMENT_RULES.md       # Deployment process and infrastructure
```

### Handbook Principles

1. **Single source of truth** — If it's in the handbook, it's canonical. Don't duplicate in other docs
2. **Version controlled** — All changes go through PRs, same as code
3. **Reviewed** — Handbook changes require the same review process as code changes
4. **Actionable** — Every rule should be clear and enforceable
5. **Examples** — Every rule should have good and bad examples
6. **Up to date** — Outdated documentation is worse than no documentation

### When to Update the Handbook

- A new convention is established (add it)
- A process changes (update it)
- A rule is consistently violated (re-evaluate and clarify)
- A tool or dependency changes (update references)
- During onboarding when new team members find gaps

---

## 7. Inline Comments

### The Golden Rule

Comments should explain **WHY**, not **WHAT**. The code itself shows what it does.

### Good Comments (Explain WHY)

```typescript
// WHY: We use a distributed lock here because multiple instances
// could process the same payment webhook simultaneously.
const lock = await redisLock.acquire(`payment:${paymentId}`);

// WHY: The offset is calculated as (page - 1) * limit because
// the external API uses 1-based pagination but the database
// uses 0-based offset.
const offset = (page - 1) * limit;

// WHY: We retry up to 3 times because the email service
// occasionally returns 429 (rate limited) and the retry
// with backoff resolves this in most cases.
for (let attempt = 1; attempt <= 3; attempt++) {
```

### Bad Comments (State the Obvious)

```typescript
// BAD: States the obvious
// Increment the counter
counter++;

// BAD: Redundant with function name
// This function enrolls a user in a course
enrollUser();

// BAD: Commented-out code
// const oldMethod = doSomething();
// const result = oldMethod();

// BAD: Misleading or outdated
// This handles the old format (but the old format was removed 6 months ago)
if (format === 'v1') { ... }
```

### Comment Types

| Type | Format | Purpose |
|---|---|---|
| Explanation | `// WHY: ...` | Explain design decisions, trade-offs |
| Warning | `// WARNING: ...` | Alert about tricky edge cases |
| TODO | `// TODO: ...` | Mark incomplete work (with issue reference) |
| FIXME | `// FIXME: ...` | Mark known bug (with issue reference) |
| HACK | `// HACK: ...` | Mark workaround that should be fixed later |
| NOTE | `// NOTE: ...` | General note about the code |

### TODO/FIXME/HACK Format

```typescript
// TODO(#123): Implement pagination for large result sets
// FIXME(#456): This query is N+1, optimize with includes
// HACK: This timeout is needed because the external API
//       doesn't return responses consistently under load
```

### Commented-Out Code

**Never** leave commented-out code in the codebase. If code is no longer needed, delete it. Git history will preserve it.

```typescript
// BAD: Commented-out code
// const oldApproach = await fetchOldData();
// const transformed = oldApproach.map(transform);
// return transformed;

// GOOD: Delete it. Use git if you need to recover it.
```

---

## 8. Documentation as Code

### Documentation in PRs

Documentation changes follow the same process as code changes:

1. **Documentation is reviewed** — All doc changes require PR review
2. **Documentation is tested** — Links are verified, examples are tested
3. **Documentation is versioned** — Changes are tracked in git history
4. **Documentation is CI-checked** — Spell check, link check in CI

### Documentation Review Checklist

- [ ] Is the documentation accurate?
- [ ] Are code examples correct and runnable?
- [ ] Are all links working?
- [ ] Is the formatting consistent with project style?
- [ ] Does it follow the principle (WHY not WHAT)?
- [ ] Is it concise and focused?
- [ ] Does it add value (not just restate the code)?

### Keeping Documentation in Sync

**Rule**: When you change code, check if the associated documentation needs updating.

```typescript
// Changing a function signature?
// → Update JSDoc @params and @returns
// → Update Swagger decorators
// → Update any README examples

// Adding an environment variable?
// → Update .env.example
// → Update environment docs
// → Update deployment config

// Changing a process?
// → Update .ai/ handbook
// → Update any related docs
```

### Automated Documentation Checks

```yaml
# .github/workflows/docs.yml
name: Documentation Check
on: [pull_request]
jobs:
  docs:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Check links
        run: npx linkinator . --recurse --skip "node_modules"
      - name: Spell check
        run: npx cspell "**/*.md" --no-progress
      - name: Lint markdown
        run: npx markdownlint "**/*.md" --ignore node_modules
```

---

## 9. What Must Be Documented

### Required Documentation

| Item | Location | Format |
|---|---|---|
| Public API endpoints | Swagger decorators + Controller JSDoc | `@ApiOperation`, `@ApiResponse` |
| Public functions/classes | JSDoc/TSDoc on exported items | `/** ... */` |
| Environment variables | `.env.example` + docs | Key-value with descriptions |
| Database schema | `prisma/schema.prisma` | Prisma schema with comments |
| Architecture decisions | ADR in `docs/adr/` | Markdown |
| Deployment process | `.ai/DEPLOYMENT_RULES.md` | Markdown |
| Development setup | `README.md` | Markdown |
| Commit conventions | `.ai/COMMIT_RULES.md` | Markdown |
| Git workflow | `.ai/GIT_RULES.md` | Markdown |
| Testing conventions | `.ai/TESTING_RULES.md` | Markdown |

### Environment Variables Documentation

Every environment variable must be documented in `.env.example`:

```bash
# .env.example

# ─── Application ───────────────────────────────────────
# The port the API server runs on
API_PORT=4000

# The URL of the frontend (for CORS configuration)
FRONTEND_URL=http://localhost:5173

# ─── Database ──────────────────────────────────────────
# PostgreSQL connection string
DATABASE_URL=postgresql://user:password@localhost:5432/course_platform

# ─── Authentication ────────────────────────────────────
# JWT secret key (generate with: openssl rand -base64 32)
JWT_SECRET=your-secret-key-here
# JWT token expiration time
JWT_EXPIRATION=15m

# ─── Redis ─────────────────────────────────────────────
# Redis connection URL
REDIS_URL=redis://localhost:6379

# ─── Payment ───────────────────────────────────────────
# Stripe secret key (test key for development)
STRIPE_SECRET_KEY=sk_test_...
# Stripe webhook secret
STRIPE_WEBHOOK_SECRET=whsec_...
```

### Architecture Decision Records (ADRs)

Major architecture decisions should be documented as ADRs:

```markdown
# ADR-001: Use NestJS for Backend API

## Status
Accepted (2026-01-15)

## Context
We need to choose a backend framework for the course platform.
The framework should support TypeScript, dependency injection,
and have good community support.

## Decision
We will use NestJS v10.

## Rationale
- Built-in support for TypeScript
- Dependency injection out of the box
- Modular architecture scales well
- Strong ecosystem and community
- Built-in OpenAPI/Swagger support
- GraphQL support if needed later

## Consequences
- Team needs NestJS familiarity
- Slightly more boilerplate than Express
- Leverage existing NestJS decorators and patterns

## Alternatives Considered
- Express: Too minimal, would need to piece together
- Fastify: Less mature ecosystem
- Next.js API routes: Not suitable for complex backend
```

---

## 10. Documentation Quality Standards

### Writing Style

| Aspect | Standard |
|---|---|
| Tone | Professional, clear, concise |
| Voice | Active voice ("Create the file" not "The file should be created") |
| Tense | Present tense |
| Pronouns | Second person ("you") for instructions |
| Capitalization | Sentence case for headings |
| Formatting | Markdown with consistent style |

### Markdown Style Guide

```
# Title (H1) — One per document, document title only
## Section (H2) — Major sections
### Subsection (H3) — Within sections
#### Sub-subsection (H4) — Avoid if possible

**Bold** for emphasis and UI labels
`Code` for inline code, file paths, commands
```language for code blocks with language tag
``` for multi-line code without language

[Link text](url) — Descriptive link text
- Unordered lists for items without order
1. Ordered lists for sequential steps

> Blockquotes for notes and warnings
```

### Documentation Templates

#### API Endpoint Template

```markdown
### `POST /api/courses/:id/enroll`

Enrolls the authenticated user in a course.

**Authentication**: Bearer token required

**Path Parameters**:
| Name | Type | Description |
|---|---|---|
| id | string | Course ID |

**Request Body**:
```json
{
  "couponCode": "optional-discount-code"
}
```

**Response** (201):
```json
{
  "id": "enrollment-id",
  "userId": "user-id",
  "courseId": "course-id",
  "enrolledAt": "2026-07-30T00:00:00Z"
}
```

**Errors**:
| Status | Description |
|---|---|
| 400 | Invalid request body |
| 401 | Missing or invalid authentication |
| 404 | Course not found |
| 409 | User already enrolled |
```

#### Process Template

```markdown
## [Process Name]

### Purpose
[Why this process exists]

### When to Use
[When this process should be followed]

### Prerequisites
- [What is needed before starting]

### Steps
1. [Step 1]
2. [Step 2]
3. [Step 3]

### Verification
- [ ] [Checklist item 1]
- [ ] [Checklist item 2]

### Troubleshooting
| Problem | Solution |
|---|---|
| [Problem] | [Solution] |
```

---

## 11. Good Examples

### Example 1: Well-Documented Service

```typescript
/**
 * Manages course enrollments, including validation, creation,
 * and status tracking.
 *
 * Enrollment rules:
 * - Users must meet all prerequisites
 * - Users can only enroll once per course
 * - Courses must have available capacity
 */
@Injectable()
export class EnrollmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentService: PaymentService,
  ) {}

  /**
   * Enrolls a user in a course.
   *
   * Performs the following checks before enrolling:
   * 1. Course exists and is published
   * 2. User is not already enrolled
   * 3. User meets prerequisites
   * 4. Course has available capacity
   * 5. Payment is successful (if course is paid)
   *
   * @param userId - The ID of the user to enroll
   * @param courseId - The ID of the course to enroll in
   * @returns The created enrollment record
   * @throws {NotFoundException} If course or user not found
   * @throws {ConflictException} If user is already enrolled
   * @throws {BadRequestException} If prerequisites not met
   * @throws {PaymentRequiredException} If payment fails
   *
   * @example
   * ```typescript
   * const enrollment = await enrollmentService.enrollUser(
   *   'user-123',
   *   'course-456',
   * );
   * ```
   */
  async enrollUser(userId: string, courseId: string): Promise<Enrollment> {
    // WHY: We check the course first to fail fast if it doesn't exist,
    // avoiding unnecessary database queries.
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: { prerequisites: true },
    });

    if (!course) {
      throw new NotFoundException(`Course ${courseId} not found`);
    }

    // WHY: We check existing enrollment before other validations
    // because this is the most common error case.
    const existingEnrollment = await this.prisma.enrollment.findFirst({
      where: { userId, courseId },
    });

    if (existingEnrollment) {
      throw new ConflictException('User is already enrolled in this course');
    }

    // HACK: The prerequisite check is O(n) because the schema
    // doesn't support batch prerequisite validation.
    for (const prereq of course.prerequisites) {
      const completed = await this.prisma.enrollment.findFirst({
        where: { userId, courseId: prereq.id, status: 'COMPLETED' },
      });
      if (!completed) {
        throw new BadRequestException(
          `Prerequisite ${prereq.title} not completed`,
        );
      }
    }

    // NOTE: Payment is processed before enrollment creation
    // to avoid orphan enrollments without payment.
    if (course.price > 0) {
      await this.paymentService.processPayment(userId, course.price);
    }

    return this.prisma.enrollment.create({
      data: { userId, courseId },
    });
  }
}
```

### Example 2: Well-Commented Configuration

```typescript
// WHY: We use a separate database connection for the worker
// to prevent long-running worker queries from blocking
// API request database connections.
export const workerDatabaseConfig = {
  url: process.env.WORKER_DATABASE_URL,
  pool: {
    min: 1,  // Keep one connection warm for immediate use
    max: 5,  // Limit to 5 concurrent worker connections
  },
};

// WHY: The login rate limit is 5 attempts per minute because
// our analytics show that legitimate users never exceed
// 3 failed login attempts.
export const rateLimitConfig = {
  login: {
    windowMs: 60 * 1000,
    max: 5,
  },
};
```

### Example 3: Good README Documentation

```markdown
### Course Enrollment API

The enrollment API handles the complete enrollment flow.

**Key endpoints:**
- `POST /api/courses/:id/enroll` — Enroll in a course
- `GET /api/enrollments` — List user enrollments
- `DELETE /api/enrollments/:id` — Cancel enrollment

**Enrollment flow:**
1. User requests enrollment via POST
2. System validates prerequisites and capacity
3. If paid course, payment is processed
4. Enrollment is created
5. Confirmation email is sent
```

---

## 12. Bad Examples

### BAD: Obvious JSDoc

```typescript
// BAD: States only what the code already shows
/**
 * Gets the user by ID.
 * @param id - The user ID.
 * @returns The user.
 */
async getUserById(id: string): Promise<User> {
  return this.prisma.user.findUnique({ where: { id } });
}

// GOOD: Only if there's context to add
/**
 * Retrieves a user by their ID.
 * Caches the result for 5 minutes in Redis.
 * Returns null (not throws) if user not found.
 *
 * @param id - UUID of the user
 * @returns The user object or null if not found
 */
async getUserById(id: string): Promise<User | null> {
  // ...
}
```

### BAD: Outdated Documentation

```typescript
// BAD: Comments that are no longer accurate
/**
 * Enrolls a user using the legacy enrollment system.
 * @deprecated Use enrollUserV2 instead.
 */
// This function was updated 6 months ago and no longer uses
// the legacy system. The @deprecated tag is incorrect.
async enrollUser(userId: string, courseId: string): Promise<Enrollment> {
  // Uses new system, not legacy
}
```

### BAD: Explanation of the Obvious

```typescript
// BAD: The code is self-explanatory
// Loop through users
for (const user of users) {
  // Check if user is active
  if (user.isActive) {
    // Add user to active list
    activeUsers.push(user);
  }
}

// GOOD: Explain the business logic
// Filter out inactive users who haven't logged in for 90+ days
// as per the data retention policy.
const activeUsers = users.filter(user =>
  user.isActive && daysSince(user.lastLogin) < 90,
);
```

### BAD: No Documentation for Complex Logic

```typescript
// BAD: Complex algorithm with no explanation
function calculateDiscount(price: number, userType: string, courseCount: number): number {
  let discount = 0;
  if (userType === 'premium') {
    discount = 0.2;
  } else if (courseCount > 5) {
    discount = 0.1;
  }
  if (price > 100) {
    discount += 0.05;
  }
  if (discount > 0.3) {
    discount = 0.3;
  }
  return price * (1 - discount);
}

// GOOD: Document the business rules
/**
 * Calculates the discounted price for a course.
 *
 * Discount rules:
 * - Premium users get 20% off
 * - Users with 5+ enrollments get 10% off
 * - Courses over $100 get an additional 5% off
 * - Maximum discount is capped at 30%
 *
 * @param price - Original course price
 * @param userType - User's subscription tier
 * @param courseCount - Number of courses user is enrolled in
 * @returns Discounted price
 */
function calculateDiscount(price: number, userType: string, courseCount: number): number {
  // ... implementation
}
```

### BAD: Incomplete Documentation

```typescript
// BAD: Missing parameter descriptions
/**
 * Enrolls a user.
 * @param a - The user ID
 * @param b - The course ID
 */
function enroll(a: string, b: string) {}

// GOOD: Clear parameter descriptions
/**
 * Enrolls a user in a course.
 * @param userId - UUID of the user to enroll
 * @param courseId - UUID of the target course
 */
function enrollUser(userId: string, courseId: string) {}
```

### BAD: Documentation Drift

```typescript
// In the README:
// `pnpm run start` — Starts the application

// But the actual command is:
// `pnpm start`

// BAD: The README is outdated and will cause confusion.
// Always verify commands before documenting them.
```

### BAD: Walls of Text

```markdown
<!-- BAD: No structure, hard to scan -->
This section describes the enrollment process. When a user wants to enroll in a course, they first need to navigate to the course page. Then they click the Enroll button. If they are not logged in, they will be redirected to the login page. After logging in, they are redirected back to the course page where they can click the Enroll button again. The system then checks if the user meets the prerequisites. If they do, the system checks if the course is full. If there's space, the system processes payment if the course is paid. After successful payment, the user is enrolled and receives a confirmation email.

<!-- GOOD: Structured, scannable -->
### Enrollment Process

1. **Navigate** to the course page
2. **Click** "Enroll" button
3. **If not logged in**: Redirected to login, then back to course
4. **Prerequisites check**: System validates user meets requirements
5. **Capacity check**: System verifies course has available space
6. **Payment**: Processed if course is paid
7. **Confirmation**: Enrollment created, email sent
```

---

## 13. Review Process

### Documentation in Code Reviews

All documentation changes are subject to the same review process as code changes.

### When Documentation Must Be Reviewed

- Adding or modifying `.ai/` handbook files
- Adding or modifying README.md
- Adding or modifying JSDoc/TSdoc comments
- Adding or modifying Swagger decorators
- Adding or modifying inline comments (if significant)

### Documentation Review Checklist

| Check | Description |
|---|---|
| Accuracy | Does the documentation correctly describe the code? |
| Completeness | Are all parameters, returns, and errors documented? |
| Clarity | Is the documentation easy to understand? |
| Conciseness | Is every word necessary? |
| Consistency | Does it follow project style and formatting? |
| Examples | Are code examples correct and runnable? |
| Links | Are all links working and pointing to the right places? |

### Reviewing Generated Documentation

- Swagger docs are auto-generated — review the decorators instead
- TypeDoc/TSDoc output is generated — review the source comments
- CHANGELOG is semi-auto-generated — review the commit messages

---

## 14. Tooling

### Documentation Tools

| Tool | Usage | Configuration |
|---|---|---|
| Markdownlint | Lint markdown files | `.markdownlint.json` |
| Prettier | Format markdown files | `.prettierrc` (included) |
| Spellcheck | Check spelling in docs | `cspell.json` |
| Link Checker | Verify links in docs | CI pipeline |
| Swagger | API documentation | NestJS decorators |
| TypeDoc/TSDoc | Code API docs | TypeScript comments |

### Prettier for Markdown

Prettier automatically formats markdown files. Configuration in `.prettierrc`:

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "overrides": [
    {
      "files": "*.md",
      "options": {
        "printWidth": 80,
        "proseWrap": "always"
      }
    }
  ]
}
```

### Markdownlint Configuration

```json
{
  "default": true,
  "MD013": { "line_length": 80 },
  "MD033": false,
  "MD041": false
}
```

### Spellcheck Dictionary

Project-specific words to add to `cspell.json`:

```json
{
  "words": [
    "nestjs",
    "prisma",
    "swagger",
    "postgres",
    "prettier",
    "eslint",
    "typecheck",
    "supertest",
    "lcov",
    "semver",
    "changelog"
  ]
}
```

---

## References

- [JSDoc Specification](https://jsdoc.app/)
- [TSDoc Specification](https://tsdoc.org/)
- [NestJS Swagger](https://docs.nestjs.com/openapi/introduction)
- [Markdown Guide](https://www.markdownguide.org/)
- [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)

---

## Appendices

### Appendix A: Documentation Quick Reference

```
Need to document:
- A function?         → JSDoc/TSDoc above the function
- A class?            → JSDoc/TSDoc above the class
- An API endpoint?    → Swagger decorators on controller
- A DTO?              → @ApiProperty decorators
- A config value?     → .env.example + comments
- A process?          → .ai/ handbook
- Setup instructions? → README.md
- A decision?         → ADR in docs/adr/
```

### Appendix B: Documentation Responsibility Matrix

```
| What                  | Who Creates    | Who Reviews   | Who Consumes       |
|-----------------------|----------------|---------------|--------------------|
| README.md             | Tech Lead     | Team          | Everyone           |
| Code comments         | Developer     | Reviewer      | Developers         |
| JSDoc/TSDoc           | Developer     | Reviewer      | Developers         |
| Swagger decorators    | Developer     | Reviewer      | API consumers      |
| .ai/ handbook         | Tech Lead     | Team          | Developers         |
| ADRs                  | Engineer      | Architects    | Engineers          |
| .env.example          | Developer     | Reviewer      | Operators          |
| CHANGELOG.md          | Auto-generated| Tech Lead     | All stakeholders   |
```

### Appendix C: Comment Syntax Guide

```typescript
// Single line comment — for brief explanations

/*
 * Multi-line comment block
 * — for longer explanations
 * — usually avoid (prefer JSDoc or single-line)
 */

/** JSDoc comment — for documenting APIs */

// TODO(#123): Task to do (with issue reference)
// FIXME(#456): Bug to fix (with issue reference)
// HACK: Workaround (with explanation of proper fix)
// NOTE: Important information
// WHY: Explanation of design decision
// WARNING: Potential pitfalls
```
