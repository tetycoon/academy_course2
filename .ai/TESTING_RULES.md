# Testing Rules

> Version: 1.0.0  
> Last updated: 2026-07-30  
> Applies to: All code contributions to the Antony Online Course Software project

---

## Table of Contents

1. [Testing Philosophy](#1-testing-philosophy)
2. [Testing Pyramid](#2-testing-pyramid)
3. [Test Types](#3-test-types)
4. [Testing Framework](#4-testing-framework)
5. [Test File Organization](#5-test-file-organization)
6. [Test Naming Conventions](#6-test-naming-conventions)
7. [Unit Tests](#7-unit-tests)
8. [Integration Tests](#8-integration-tests)
9. [E2E Tests](#9-e2e-tests)
10. [Coverage Expectations](#10-coverage-expectations)
11. [What to Test](#11-what-to-test)
12. [What NOT to Test](#12-what-not-to-test)
13. [Mocking Strategy](#13-mocking-strategy)
14. [Test Database](#14-test-database)
15. [Test Patterns and Best Practices](#15-test-patterns-and-best-practices)
16. [Good Examples](#16-good-examples)
17. [Bad Examples](#17-bad-examples)
18. [Testing Checklist](#18-testing-checklist)
19. [Troubleshooting](#19-troubleshooting)

---

## 1. Testing Philosophy

### Our Testing Principles

1. **Test behavior, not implementation** — Tests should verify what the code does, not how it does it
2. **Write tests first (TDD where practical)** — Tests drive the design and ensure testability
3. **Tests are code too** — Follow the same quality standards as production code
4. **Fast feedback** — Unit tests must run in milliseconds
5. **Deterministic** — Tests should produce the same result every time
6. **Independent** — Tests should not depend on each other or external state
7. **Readable** — Test names should describe the scenario and expected outcome

### The Testing Mindset

```
Write tests that:
- Tell a story about how the code should behave
- Fail with clear, actionable messages
- Run independently of environment
- Cover happy paths AND error paths
- Are easy to understand and maintain
```

---

## 2. Testing Pyramid

```
          /\
         /  \
        / E2E\
       /------\
      /Integration\
     /--------------\
    /   Unit Tests    \
   /--------------------\
  /                      \
 /   Static Analysis      \
/----------------------------\
       (ESLint, TypeScript)
```

### Distribution

| Layer | Count | Speed | Purpose | Approx % |
|---|---|---|---|---|
| Static Analysis | — | Instant | Type checking, linting | — |
| Unit Tests | Many | < 100ms each | Test services in isolation | 70% |
| Integration Tests | Moderate | < 1s each | Test controllers with real services | 20% |
| E2E Tests | Few | < 30s each | Test full API/UI flows | 10% |

### Test Ratio Guidelines

| Metric | Target |
|---|---|
| Unit : Integration : E2E | 70 : 20 : 10 |
| Tests per production file | At least 1:1 |
| Tests per service method | At least 1 happy path + 1 error path |

---

## 3. Test Types

### Unit Tests

- Test a single unit of work in isolation
- All external dependencies are mocked
- Fast (milliseconds)
- No database, network, or file system access
- Focus on: business logic, edge cases, error handling

### Integration Tests

- Test multiple units working together
- Real dependencies where practical (database, services)
- Slower than unit tests (seconds)
- Focus on: API endpoints, database interactions, service orchestration

### E2E Tests

- Test the full application stack
- Real database, real API, real browser (for UI)
- Slowest (minutes)
- Focus on: critical user journeys

### Snapshot Tests (Use Sparingly)

- Capture output and compare to stored snapshot
- Useful for: UI components, API response schemas
- Danger: Easy to update snapshots without proper review
- Rule: Only use when no better alternative exists

---

## 4. Testing Framework

### Primary Framework: Jest

We use **Jest** as our testing framework across all test types.

### Configuration

Root `jest.config.ts`:

```typescript
import type { Config } from 'jest';

const config: Config = {
  projects: [
    {
      displayName: 'api',
      rootDir: 'apps/api',
      testMatch: ['**/*.spec.ts', '**/*.test.ts'],
      transform: {
        '^.+\\.(t|j)s$': 'ts-jest',
      },
      moduleFileExtensions: ['js', 'json', 'ts'],
      collectCoverageFrom: [
        'src/**/*.ts',
        '!src/**/*.module.ts',
        '!src/main.ts',
        '!src/**/*.dto.ts',
        '!src/**/*.entity.ts',
      ],
      coverageThreshold: {
        global: {
          branches: 80,
          functions: 80,
          lines: 80,
          statements: 80,
        },
      },
    },
    {
      displayName: 'web',
      rootDir: 'apps/web',
      testMatch: ['**/*.spec.tsx', '**/*.test.tsx'],
      transform: {
        '^.+\\.(t|j)sx?$': 'ts-jest',
      },
      moduleNameMapper: {
        '\\.(css|less|scss)$': 'identity-obj-proxy',
      },
    },
  ],
};

export default config;
```

### Running Tests

```bash
# All tests
pnpm test

# API tests only
pnpm test:api

# Web tests only
pnpm test:web

# Watch mode
pnpm test:watch

# Coverage report
pnpm test:cov

# E2E tests
pnpm test:e2e
```

---

## 5. Test File Organization

### Co-location

Test files are **co-located** with their source files. This makes it easy to find tests and ensures tests stay updated with code changes.

```
src/
  courses/
    courses.service.ts
    courses.service.spec.ts         # <-- unit test
    courses.controller.ts
    courses.controller.spec.ts      # <-- integration test
    courses.module.ts
  users/
    users.service.ts
    users.service.spec.ts
    users.controller.ts
    users.controller.spec.ts
test/
  app.e2e-spec.ts                   # <-- e2e test
  jest-e2e.json                     # <-- e2e jest config
```

### File Naming

| Test Type | Pattern | Location |
|---|---|---|
| Unit test | `*.service.spec.ts` | Alongside source |
| Integration test | `*.controller.spec.ts` | Alongside source |
| E2E test | `*.e2e-spec.ts` or `*.test.ts` | `test/` directory |
| Component test (web) | `*.component.spec.tsx` | Alongside component |

---

## 6. Test Naming Conventions

### Test Suite Naming (describe)

Format: `describe('ClassName', ...)`

```typescript
describe('CoursesService', () => { ... });
describe('UsersController', () => { ... });
describe('AuthGuard', () => { ... });
```

For nested describes (method group):

```typescript
describe('CoursesService', () => {
  describe('enrollUser', () => {
    // tests for enrollUser method
  });

  describe('getCourseById', () => {
    // tests for getCourseById method
  });
});
```

### Test Case Naming (it)

Format: `it('should <expected behavior> when <scenario>', ...)`

```typescript
// Happy paths
it('should enroll a user when prerequisites are met', ...);
it('should return the course when ID exists', ...);
it('should create a user when valid data is provided', ...);

// Error paths
it('should throw NotFoundException when course does not exist', ...);
it('should throw ConflictException when user is already enrolled', ...);
it('should throw when email is invalid', ...);

// Edge cases
it('should return an empty array when no courses exist', ...);
it('should handle pagination with zero results', ...);
it('should trim whitespace from input', ...);
```

### Test Variable Naming

```typescript
// Good
const validCourseData = { ... };
const invalidEmail = 'not-an-email';
const expectedResult = { ... };
const mockCourse = { ... };

// Bad
const data = { ... };
const obj = { ... };
const thing = { ... };
```

---

## 7. Unit Tests

### Purpose

Unit tests verify a single unit of code (typically a service method) in complete isolation. All external dependencies are mocked.

### What to Test

- Public method behavior
- Business logic and calculations
- Validation rules
- Error handling and edge cases
- State changes

### What NOT to Test in a Unit Test

- Database queries
- HTTP requests
- External service calls
- Framework internals (NestJS, Prisma)
- Private methods (test through public methods)

### Unit Test Template

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { CoursesService } from './courses.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrismaService = {
  course: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  enrollment: {
    findFirst: jest.fn(),
    create: jest.fn(),
  },
};

describe('CoursesService', () => {
  let service: CoursesService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
    jest.clearAllMocks();
  });

  describe('enrollUser', () => {
    it('should enroll a user when prerequisites are met', async () => {
      const userId = 'user-1';
      const courseId = 'course-1';
      const mockCourse = { id: courseId, prerequisites: [] };
      const mockEnrollment = { id: 'enrollment-1', userId, courseId };

      mockPrismaService.course.findUnique.mockResolvedValue(mockCourse);
      mockPrismaService.enrollment.findFirst.mockResolvedValue(null);
      mockPrismaService.enrollment.create.mockResolvedValue(mockEnrollment);

      const result = await service.enrollUser(userId, courseId);

      expect(result).toEqual(mockEnrollment);
      expect(mockPrismaService.course.findUnique).toHaveBeenCalledWith({
        where: { id: courseId },
      });
    });

    it('should throw NotFoundException when course does not exist', async () => {
      mockPrismaService.course.findUnique.mockResolvedValue(null);

      await expect(
        service.enrollUser('user-1', 'non-existent'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when user is already enrolled', async () => {
      const existingEnrollment = { id: 'existing', userId: 'user-1', courseId: 'course-1' };
      mockPrismaService.course.findUnique.mockResolvedValue({ id: 'course-1' });
      mockPrismaService.enrollment.findFirst.mockResolvedValue(existingEnrollment);

      await expect(
        service.enrollUser('user-1', 'course-1'),
      ).rejects.toThrow(ConflictException);
    });
  });
});
```

### Unit Test Best Practices

1. **Mock all external dependencies** — Prisma, HTTP clients, file systems
2. **Reset mocks between tests** — Use `jest.clearAllMocks()` in `beforeEach`
3. **Test one behavior per test** — Each `it` block should verify one thing
4. **Use Arrange-Act-Assert (AAA) pattern** — Clear separation of concerns
5. **Avoid testing implementation details** — Test behavior, not internal calls
6. **Keep tests simple** — If a test is complex, the code might be too complex

---

## 8. Integration Tests

### Purpose

Integration tests verify that multiple units work together correctly. They typically test controllers with real service implementations (but mocked database).

### What to Test

- Controller endpoints (request to response)
- Service orchestration
- Data transformation (DTOs to entities to responses)
- HTTP status codes and headers
- Request validation (pipes)
- Authentication and authorization (guards)

### Integration Test Template

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { CoursesModule } from './courses.module';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

const mockPrismaService = { ... };

describe('CoursesController (integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [CoursesModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/courses', () => {
    it('should return a list of courses', async () => {
      const mockCourses = [
        { id: '1', title: 'Course 1', published: true },
      ];
      mockPrismaService.course.findMany.mockResolvedValue(mockCourses);

      const response = await request(app.getHttpServer())
        .get('/api/courses')
        .expect(200);

      expect(response.body).toHaveLength(1);
    });

    it('should return 401 when not authenticated', async () => {
      await request(app.getHttpServer())
        .get('/api/courses')
        .expect(401);
    });
  });
});
```

### Integration Test Best Practices

1. **Mock external services** (database, Redis, S3)
2. **Override guards** to skip authentication where not relevant
3. **Test request validation** — Missing fields, invalid types
4. **Test HTTP status codes** — 200, 201, 400, 401, 403, 404, 500
5. **Test response structure** — Not just status code
6. **Use supertest** for HTTP assertions

---

## 9. E2E Tests

### Purpose

E2E tests verify the full application stack end-to-end, including the database, API, and (optionally) the frontend.

### What to Test

- Critical user journeys
- Complete API workflows
- Database read/write operations
- Authentication flow (login to access protected resources)
- Payment flow (enrollment to payment to confirmation)

### E2E Test Template

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Courses (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);

    // Seed test data
    await prisma.$transaction([
      prisma.user.create({
        data: { id: 'test-user', email: 'test@example.com', name: 'Test User' },
      }),
      prisma.course.create({
        data: {
          id: 'test-course',
          title: 'Test Course',
          description: 'A test course for e2e',
          price: 19.99,
          published: true,
        },
      }),
    ]);
  });

  afterAll(async () => {
    await prisma.$transaction([
      prisma.enrollment.deleteMany(),
      prisma.course.deleteMany(),
      prisma.user.deleteMany(),
    ]);
    await app.close();
  });

  describe('Authentication', () => {
    it('should register a new user', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email: 'newuser@example.com', password: 'Password123!', name: 'New User' })
        .expect(201);

      expect(response.body).toHaveProperty('accessToken');
    });

    it('should login an existing user', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'Password123!' })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
    });
  });

  describe('Course Enrollment Flow', () => {
    let authToken: string;

    beforeAll(async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'Password123!' });
      authToken = loginResponse.body.accessToken;
    });

    it('should enroll user in a course', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/courses/test-course/enroll')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('courseId', 'test-course');
    });

    it('should not allow duplicate enrollment', async () => {
      await request(app.getHttpServer())
        .post('/api/courses/test-course/enroll')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(409);
    });
  });
});
```

### E2E Test Best Practices

1. **Use a separate test database** — Never run E2E tests against production
2. **Seed test data** before tests and clean up after
3. **Test complete flows**, not isolated endpoints
4. **Use real authentication** — Login and use the token
5. **Keep E2E tests minimal** — Focus on critical paths only
6. **Make them idempotent** — Running twice should produce the same result

---

## 10. Coverage Expectations

### Coverage Targets

| Metric | Minimum Target | Stretch Goal |
|---|---|---|
| Lines | 80% | 90% |
| Functions | 80% | 90% |
| Branches | 75% | 85% |
| Statements | 80% | 90% |

### Files That Require 100% Coverage

- Authentication/authorization services
- Payment processing services
- Data validation utilities
- Security-related code

### Files Exempt from Coverage

- `main.ts` — Application entry point
- `*.module.ts` — NestJS module definitions
- `*.dto.ts` — Data transfer objects
- `*.entity.ts` — Database entity definitions
- `*.config.ts` — Configuration files
- `*.decorator.ts` — Decorator definitions
- `*.filter.ts` — Exception filters (test via integration)

### How to Check Coverage

```bash
pnpm test:cov
open coverage/lcov-report/index.html
```

### Coverage Reports in CI

1. Displayed in the PR as a comment
2. Failed if coverage drops below threshold
3. Archived as build artifacts

---

## 11. What to Test

### Priority Matrix

| Priority | What | Example |
|---|---|---|
| Critical | Business logic | Enrollment rules, payment calculations |
| Critical | Security | Authentication, authorization, input validation |
| High | Data integrity | Database operations, state management |
| High | Error handling | Expected exceptions, error responses |
| Medium | Edge cases | Empty lists, null values, boundary conditions |
| Low | UI states | Loading, empty, error, success states |

### By Layer

**Services (Business Logic)**
- Happy path: expected flow works correctly
- Error path: expected errors are thrown
- Edge cases: boundary conditions
- Input validation: invalid inputs are rejected
- State management: state transitions are correct

**Controllers (API Layer)**
- HTTP status codes: correct status for success/error
- Response structure: response matches expected schema
- Request validation: invalid requests return 400
- Auth/Guards: protected endpoints reject unauthorized

**Middleware/Guards**
- Authentication: valid token passes, invalid token rejects
- Authorization: correct role/permission checks
- Rate limiting: limits are enforced

**Utils/Helpers**
- Pure functions: test all inputs and outputs
- Transformations: data is correctly transformed
- Validation: validation rules work correctly

### Decision Flowchart

```
Is this code that:
  Contains business logic?         → TEST IT
  Handles user input?              → TEST IT
  Makes security decisions?        → TEST IT
  Processes payments?              → TEST IT
  Interacts with database?        → TEST IT (via mocks)
  Is a pure utility function?     → TEST IT
  Is framework configuration?     → DON'T TEST
  Is library code?                → DON'T TEST
  Is a trivial getter/setter?     → DON'T TEST
  Is generated code?              → DON'T TEST
```

---

## 12. What NOT to Test

### Framework Internals

| Don't Test | Why |
|---|---|
| NestJS module resolution | Framework handles this |
| Prisma query generation | Prisma handles this |
| Express middleware chain | Framework handles this |
| TypeScript type checking | Compiler handles this |
| Jest itself | Testing framework handles this |

### Library Code

| Don't Test | Why |
|---|---|
| bcrypt password hashing | Trust the library |
| JWT token signing/verification | Trust the library |
| Class-validator decorators | Trust the library |
| RxJS operators | Trust the library |

### Generated Code

| Don't Test | Why |
|---|---|
| Prisma client | Generated by Prisma |
| OpenAPI/Swagger spec | Generated from decorators |
| GraphQL schema | Generated from resolvers |

### Trivial Code

| Don't Test | Why | Better Approach |
|---|---|---|
| Getters/setters | No logic to test | Remove if possible |
| Simple boolean toggles | Trivial | Test through usage |
| Config constants | Test the config, not the constant | Test config parsing |

### Anti-Pattern: Testing Implementation Details

```typescript
// BAD: testing internal calls
it('should call findUnique with correct args', () => {
  service.enrollUser('user-1', 'course-1');
  expect(prisma.course.findUnique).toHaveBeenCalledWith({
    where: { id: 'course-1' },
  });
});

// GOOD: testing behavior
it('should enroll a user when prerequisites are met', async () => {
  const result = await service.enrollUser('user-1', 'course-1');
  expect(result).toHaveProperty('userId', 'user-1');
  expect(result).toHaveProperty('courseId', 'course-1');
});
```

---

## 13. Mocking Strategy

### Mocking Principles

1. **Mock external boundaries** — Database, network, file system
2. **Don't mock internals** — Mock the service's dependencies, not the service itself
3. **Use realistic mock data** — Mocks should return data that resembles real data
4. **Reset mocks between tests** — Prevent test pollution
5. **Direct mocks are better than mock factories** — Simpler, more readable

### Jest Mock Functions

```typescript
const mockFn = jest.fn();
mockFn.mockReturnValue('default');
mockFn.mockReturnValueOnce('once');

const mockFn = jest.fn().mockImplementation((arg) => {
  return arg.toUpperCase();
});

const mockFn = jest.fn().mockResolvedValue({ id: '1', name: 'Test' });
const mockFn = jest.fn().mockRejectedValue(new Error('Failed'));
```

### Mocking Prisma

```typescript
const mockPrismaService = {
  course: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  enrollment: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  $transaction: jest.fn().mockImplementation((cb) => cb()),
};
```

### Mocking Services for Controller Tests

```typescript
const mockCoursesService = {
  enrollUser: jest.fn(),
  getCourseById: jest.fn(),
  getAllCourses: jest.fn(),
};

providers: [
  { provide: CoursesService, useValue: mockCoursesService },
];
```

### Mock Factories

```typescript
// test/mocks/factories.ts
export const createMockCourse = (overrides = {}): Course => ({
  id: 'course-1',
  title: 'Test Course',
  description: 'A test course',
  price: 29.99,
  published: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

export const createMockUser = (overrides = {}): User => ({
  id: 'user-1',
  email: 'user@example.com',
  name: 'Test User',
  ...overrides,
});

export const createMockEnrollment = (overrides = {}): Enrollment => ({
  id: 'enrollment-1',
  userId: 'user-1',
  courseId: 'course-1',
  enrolledAt: new Date(),
  ...overrides,
});
```

---

## 14. Test Database

### Database Strategy

| Test Type | Database | Reason |
|---|---|---|
| Unit tests | None (mocked) | No database needed |
| Integration tests | Mocked Prisma | Fast, deterministic |
| E2E tests | Test PostgreSQL instance | Real database interactions |

### E2E Test Database Setup

```yaml
# docker-compose.test.yml
version: '3.8'
services:
  postgres-test:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: course_platform_test
      POSTGRES_USER: test
      POSTGRES_PASSWORD: test
    ports:
      - '5433:5432'
    tmpfs: /var/lib/postgresql/data
```

### Test Database Best Practices

1. **One database per test run** — Isolate test runs
2. **Clean between test suites** — Use transactions or truncate
3. **Use tmpfs for speed** — In-memory database is much faster
4. **Never use production database** — Separate connection string
5. **Run migrations in CI** — Ensure schema is up to date

---

## 15. Test Patterns and Best Practices

### Arrange-Act-Assert (AAA) Pattern

```typescript
it('should enroll a user when prerequisites are met', async () => {
  // ARRANGE
  const userId = 'user-1';
  const courseId = 'course-1';
  mockPrismaService.course.findUnique.mockResolvedValue({ id: courseId, prerequisites: [] });

  // ACT
  const result = await service.enrollUser(userId, courseId);

  // ASSERT
  expect(result).toHaveProperty('userId', userId);
  expect(result).toHaveProperty('courseId', courseId);
});
```

### F.I.R.S.T. Principles

| Principle | Meaning | How |
|---|---|---|
| **F**ast | Tests run quickly | Mock dependencies, avoid I/O |
| **I**solated | Tests don't depend on each other | Reset state between tests |
| **R**epeatable | Same result every time | No random/flaky behavior |
| **S**elf-validating | Pass/fail is clear | Use assertions, no manual checks |
| **T**imely | Written alongside production code | TDD or before merging |

### Test Smells to Avoid

| Smell | Problem | Fix |
|---|---|---|
| Assertion roulette | Multiple assertions without context | One assertion per test |
| Mystery guest | Test relies on external state | Explicit setup in test |
| Resource optimism | Assumes resources exist | Create resources in setup |
| Test envy | Test wants to test another class | Test that class separately |
| General fixture | Shared mutable state | Use factory functions |
| Eager test | Tests too many things | Split into multiple tests |
| Lazy test | Only tests happy path | Add error path tests |
| Obscure test | Unclear what is being tested | Better naming and comments |

### Testing Async Code

```typescript
// Promises
it('should resolve when successful', async () => {
  await expect(service.enrollUser('1', '2')).resolves.toBeDefined();
});

it('should reject when course not found', async () => {
  await expect(service.enrollUser('1', '999')).rejects.toThrow(NotFoundException);
});
```

### Testing Dates and Time

```typescript
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-07-30'));
});

afterEach(() => {
  jest.useRealTimers();
});

it('should set the enrollment date to now', async () => {
  const result = await service.enrollUser('1', '2');
  expect(result.enrolledAt).toEqual(new Date('2026-07-30'));
});
```

### Testing Randomness

```typescript
jest.spyOn(global.Math, 'random').mockReturnValue(0.5);

it('should generate a token with correct format', () => {
  const token = service.generateToken();
  expect(token).toMatch(/^TKN-[a-f0-9]+$/);
});
```

---

## 16. Good Examples

### Example 1: Well-Structured Unit Test

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { CoursesService } from './courses.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, ConflictException } from '@nestjs/common';

const mockPrismaService = {
  course: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn() },
  enrollment: { findFirst: jest.fn(), create: jest.fn() },
};

describe('CoursesService', () => {
  let service: CoursesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
    jest.clearAllMocks();
  });

  describe('enrollUser', () => {
    const userId = 'user-1';
    const courseId = 'course-1';

    it('should enroll user when prerequisites are met', async () => {
      mockPrismaService.course.findUnique.mockResolvedValue({ id: courseId, prerequisites: [] });
      mockPrismaService.enrollment.findFirst.mockResolvedValue(null);
      mockPrismaService.enrollment.create.mockResolvedValue({ id: 'enrollment-1', userId, courseId });

      const result = await service.enrollUser(userId, courseId);
      expect(result).toHaveProperty('userId', userId);
      expect(result).toHaveProperty('courseId', courseId);
    });

    it('should throw NotFoundException when course does not exist', async () => {
      mockPrismaService.course.findUnique.mockResolvedValue(null);
      await expect(service.enrollUser(userId, courseId)).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when user is already enrolled', async () => {
      mockPrismaService.course.findUnique.mockResolvedValue({ id: courseId, prerequisites: [] });
      mockPrismaService.enrollment.findFirst.mockResolvedValue({ id: 'existing', userId, courseId });
      await expect(service.enrollUser(userId, courseId)).rejects.toThrow(ConflictException);
    });
  });
});
```

### Example 2: Well-Structured Integration Test

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { CoursesModule } from './courses.module';
import { PrismaService } from '../prisma/prisma.service';

describe('CoursesController (integration)', () => {
  let app: INestApplication;
  let mockPrisma: any;

  beforeAll(async () => {
    mockPrisma = {
      course: { findMany: jest.fn(), create: jest.fn() },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [CoursesModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/courses should return courses list', async () => {
    mockPrisma.course.findMany.mockResolvedValue([
      { id: '1', title: 'Course 1', published: true },
    ]);
    const res = await request(app.getHttpServer()).get('/api/courses').expect(200);
    expect(res.body).toHaveLength(1);
  });

  it('POST /api/courses should create course with valid data', async () => {
    const dto = { title: 'New Course', description: 'Desc', price: 29.99 };
    mockPrisma.course.create.mockResolvedValue({ id: '1', ...dto });
    const res = await request(app.getHttpServer()).post('/api/courses').send(dto).expect(201);
    expect(res.body).toHaveProperty('id');
  });
});
```

### Example 3: Mocking an HTTP Client

```typescript
// Mock fetch globally
global.fetch = jest.fn();

beforeEach(() => {
  (global.fetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: jest.fn().mockResolvedValue({ data: 'test' }),
  });
});

it('should fetch external data', async () => {
  const result = await service.fetchExternalData();
  expect(result).toEqual({ data: 'test' });
  expect(global.fetch).toHaveBeenCalledWith('https://api.example.com/data');
});
```

### Example 4: Testing Error Handling

```typescript
it('should handle network timeout gracefully', async () => {
  mockHttpClient.get.mockRejectedValue(new Error('ECONNREFUSED'));

  const result = await service.fetchWithRetry();
  expect(result).toEqual({ fallback: true });
  expect(logger.warn).toHaveBeenCalledWith(
    expect.stringContaining('Connection failed'),
  );
});
```

---

## 17. Bad Examples

### BAD: Testing Implementation Details

```typescript
// BAD - tests how, not what
it('should call prisma with correct args', () => {
  const spy = jest.spyOn(prisma.course, 'findUnique');
  service.getCourse('1');
  expect(spy).toHaveBeenCalledWith({ where: { id: '1' } });
});

// GOOD - tests behavior
it('should return the course when it exists', async () => {
  const course = await service.getCourse('1');
  expect(course).toHaveProperty('id', '1');
});
```

### BAD: Testing Private Methods

```typescript
// BAD - testing private method directly
it('should format date correctly', () => {
  const result = (service as any).formatDate(new Date());
  expect(result).toBe('2026-07-30');
});

// GOOD - test through public method
it('should return formatted enrollment date', async () => {
  const enrollment = await service.enrollUser('1', '2');
  expect(enrollment.enrolledAt).toBeInstanceOf(Date);
});
```

### BAD: Non-Deterministic Tests

```typescript
// BAD - relies on current time
it('should set enrollment date', async () => {
  const result = await service.enrollUser('1', '2');
  expect(result.enrolledAt).toEqual(new Date()); // Fails if time differs by 1ms
});

// GOOD - use fake timers
jest.useFakeTimers();
jest.setSystemTime(new Date('2026-07-30'));
it('should set enrollment date', async () => {
  const result = await service.enrollUser('1', '2');
  expect(result.enrolledAt).toEqual(new Date('2026-07-30'));
});
```

### BAD: Tests That Share Mutable State

```typescript
// BAD - tests share mutable state
let counter = 0;
mockService.getCount.mockImplementation(() => ++counter);

it('first test', () => {
  expect(service.process()).toBe(1);
});

it('second test', () => {
  expect(service.process()).toBe(2); // Depends on first test
});

// GOOD - reset state between tests
beforeEach(() => {
  mockService.getCount.mockReset();
  mockService.getCount.mockReturnValue(5);
});
```

### BAD: Assertion Roulette

```typescript
// BAD - multiple assertions, unclear which fails
it('should handle course enrollment', () => {
  expect(result.status).toBe(201);
  expect(result.body.userId).toBe('1');
  expect(result.body.courseId).toBe('2');
  expect(result.body.enrolledAt).toBeDefined();
  expect(prismaService.course.findUnique).toHaveBeenCalled();
});

// GOOD - split into focused tests
it('should return status 201 on successful enrollment', () => { ... });
it('should include userId in enrollment response', () => { ... });
it('should include courseId in enrollment response', () => { ... });
it('should set enrolledAt timestamp', () => { ... });
```

### BAD: Testing Without Mock Reset

```typescript
// BAD - mocks carry state between tests
describe('CoursesService', () => {
  it('test 1', () => {
    mockPrisma.course.findUnique.mockResolvedValue(courseA);
    // ... test
  });

  it('test 2', () => {
    // findUnique still returns courseA from previous test!
    // ... test may pass or fail depending on test order
  });
});

// GOOD - reset mocks in beforeEach
beforeEach(() => {
  jest.clearAllMocks();
});
```

### BAD: Over-mocking

```typescript
// BAD - mocking everything, including pure functions
jest.mock('../../utils/helpers', () => ({
  formatCurrency: jest.fn().mockReturnValue('$10.00'),
  capitalizeFirst: jest.fn().mockReturnValue('Hello'),
}));

// GOOD - use real implementations for pure functions
import { formatCurrency, capitalizeFirst } from '../../utils/helpers';
// No mock needed - they're pure and fast
```

### BAD: Test That Is Never Run

```typescript
// BAD - test.skip means it's never executed
it.skip('should handle edge case', () => {
  // ... important test
});

// GOOD - either fix the test or remove it
it('should handle edge case', () => {
  // ... fixed test
});
```

### BAD: Magic Strings and Numbers

```typescript
// BAD - what do these values mean?
it('should process correctly', () => {
  const result = service.calculate(5, 10);
  expect(result).toBe(50);
});

// GOOD - named constants explain the test
const COURSE_PRICE = 10;
const QUANTITY = 5;
const EXPECTED_TOTAL = 50;

it('should calculate total price as price times quantity', () => {
  const result = service.calculateTotal(COURSE_PRICE, QUANTITY);
  expect(result).toBe(EXPECTED_TOTAL);
});
```

---

## 18. Testing Checklist

### Before Committing Code

- [ ] All existing tests pass
- [ ] New code has corresponding tests
- [ ] Tests cover happy path and error paths
- [ ] Tests are independent (can run in any order)
- [ ] No flaky tests (non-deterministic assertions)
- [ ] Coverage meets minimum threshold (80%)
- [ ] No test files are skipped or excluded

### Before Merging a PR

- [ ] All CI checks pass including tests
- [ ] Test coverage report reviewed
- [ ] New tests follow naming conventions
- [ ] No test files are left as `.only` or `.skip`
- [ ] Integration tests pass for API changes
- [ ] E2E tests pass for critical flows

### For Bug Fixes

- [ ] Test added that reproduces the bug
- [ ] Bug is fixed
- [ ] New test passes
- [ ] Existing tests still pass

### For New Features

- [ ] Unit tests for business logic
- [ ] Integration tests for API endpoints
- [ ] E2E tests for critical user journey
- [ ] Coverage meets or exceeds target
- [ ] No regressions in coverage

---

## 19. Troubleshooting

### Test Fails Intermittently (Flaky)

Possible causes and fixes:

| Cause | Fix |
|---|---|
| Async race condition | Use proper await, increase timeout |
| Shared mutable state | Reset state in beforeEach |
| Real timers | Use jest.useFakeTimers() |
| Network dependency | Mock the network call |
| Random values | Mock Math.random or similar |

### Test Takes Too Long

| Cause | Fix |
|---|---|
| Real database | Mock Prisma service |
| Network calls | Mock HTTP client |
| Heavy setup | Use beforeAll (not beforeEach) |
| Too many integration tests | Convert some to unit tests |

### Coverage Is Below Threshold

| Step | Action |
|---|---|
| 1 | Run coverage report |
| 2 | Identify uncovered files/functions |
| 3 | Add tests for missing branches |
| 4 | Verify threshold is met |
| 5 | Update exempt file list if needed |

### Mock Is Not Being Called

```typescript
// Check:
// 1. Is the mock provided correctly?
// 2. Is the provider token correct?
// 3. Is the mock function being called with expected args?

// Debug:
console.log(mockPrisma.course.findUnique.mock.calls);
```

### Test Passes Locally but Fails in CI

| Check | Action |
|---|---|
| Same Node version | Check .nvmrc / CI config |
| Same database | Use same test database config |
| Environment variables | Ensure all required vars are set |
| Test order dependency | Run tests with --shard or --runInBand |
| Timezone issues | Use UTC in tests and CI |

---

## References

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [NestJS Testing](https://docs.nestjs.com/fundamentals/testing)
- [Supertest](https://github.com/ladjs/supertest)
- [Testing Library](https://testing-library.com/)

---

## Appendices

### Appendix A: Jest CLI Commands

```bash
# Run once
pnpm test

# Watch mode
pnpm test:watch

# Specific file
pnpm test -- courses.service

# Coverage
pnpm test:cov

# Update snapshots
pnpm test -- --updateSnapshot

# Verbose output
pnpm test -- --verbose

# Run tests matching pattern
pnpm test -- --testNamePattern="enroll"
```

### Appendix B: Common Jest Matchers

```typescript
// Equality
expect(value).toBe(42);
expect(value).toEqual({ id: 1 });
expect(value).toStrictEqual({ id: 1 });

// Truthiness
expect(value).toBeNull();
expect(value).toBeUndefined();
expect(value).toBeDefined();
expect(value).toBeTruthy();
expect(value).toBeFalsy();

// Numbers
expect(value).toBeGreaterThan(3);
expect(value).toBeGreaterThanOrEqual(3);
expect(value).toBeLessThan(5);
expect(value).toBeCloseTo(0.3); // for floats

// Strings
expect(value).toMatch(/pattern/);
expect(value).toContain('substring');

// Arrays
expect(array).toContain('item');
expect(array).toHaveLength(3);

// Objects
expect(obj).toHaveProperty('key');
expect(obj).toHaveProperty('key', 'value');
expect(obj).toMatchObject({ partial: 'match' });

// Exceptions
expect(fn).toThrow();
expect(fn).toThrow(Error);
expect(fn).toThrow('specific message');
```

### Appendix C: Test File Template

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { ServiceName } from './service-name';
import { DependencyName } from './dependency-name';

// Mock dependencies
const mockDependency = {
  methodName: jest.fn(),
};

describe('ServiceName', () => {
  let service: ServiceName;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServiceName,
        { provide: DependencyName, useValue: mockDependency },
      ],
    }).compile();

    service = module.get<ServiceName>(ServiceName);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('methodName', () => {
    it('should do something when something', async () => {
      // Arrange
      // Act
      // Assert
    });

    it('should throw when something fails', async () => {
      // Arrange
      // Act & Assert
    });
  });
});
```
