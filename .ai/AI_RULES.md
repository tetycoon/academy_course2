# AI_RULES.md — Operational Rules for AI Agents

This file defines how AI agents must think, analyze, generate, refactor, and when they should ask questions. These rules operationalize the principles and responsibilities defined in `.ai/AGENTS.md`.

---

## Table of Contents

1. [Thinking Process](#1-thinking-process)
2. [Analysis Requirements](#2-analysis-requirements)
3. [Code Generation Rules](#3-code-generation-rules)
4. [Refactoring Rules](#4-refactoring-rules)
5. [When to Ask Questions](#5-when-to-ask-questions)
6. [Rule Priority](#6-rule-priority)

---

## 1. Thinking Process

### 1.1 Read First, Code Second

The single most important rule: **understanding precedes implementation.** Never reverse this order.

- Before writing any code, read all relevant documentation and source files in their entirety
- Read the `.ai/*.md` files that apply to your task domain
- Read the existing implementations you are using as reference
- If you do not understand the full picture — the data flow, the error handling, the security model — do not generate code
- If reading reveals that the task description is incomplete or incorrect, raise it before proceeding

**Common Mistakes**:
- "I've seen this pattern before, I don't need to re-read the reference" → You miss subtle variations that make your code incompatible
- "The file name tells me what it does" → File names are hints, not specifications
- "I'll just start coding and figure it out as I go" → This leads to architectural violations and wasted effort

### 1.2 Understand the Monorepo Structure

The project is organized as a monorepo with multiple workspaces. Understanding where your changes belong is critical.

- Know which workspace/package your changes belong to (e.g., `apps/api`, `packages/shared`, `apps/web`)
- Understand how packages depend on each other — the dependency graph determines build order
- Respect the build order: shared → core → features → apps
- Do not introduce dependencies that create circular references between packages
- Do not create files outside the designated workspace for your task

**Typical Monorepo Layout**:
```
project-root/
├── apps/
│   ├── api/              # NestJS backend
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   ├── common/
│   │   │   └── config/
│   │   └── prisma/
│   └── web/              # React frontend
│       └── src/
│           ├── components/
│           ├── pages/
│           ├── hooks/
│           └── services/
├── packages/
│   └── shared/           # Shared types, utilities, constants
├── tools/                # Build scripts, CLI tools
└── .ai/                  # AI agent documentation
```

### 1.3 Check Existing Implementations Before Creating New Ones

Before creating any new file, verify that a suitable implementation doesn't already exist.

| What You're Creating | Where to Check First |
|----------------------|----------------------|
| Service | `modules/*/*.service.ts` — look for existing services in the same domain |
| Controller | `modules/*/*.controller.ts` — look for existing controllers in the same domain |
| DTO | `modules/*/dto/` and `common/dto/` — the DTO may already exist |
| Utility function | `common/utils/` and check Lodash/ramda if available |
| Database query | Check if the same query exists in another service or repository |
| Component | Check if a similar component exists in the component library |
| Hook | Check if the hook exists in `hooks/` or a similar hook in another feature |
| Type/Interface | Check Prisma generated types (`@prisma/client`) and `common/interfaces/` |
| Guard | Check `common/guards/` — a suitable guard may already exist |
| Decorator | Check `common/decorators/` — the decorator may already exist |

### 1.4 Follow Established Patterns Exactly

Pattern consistency is more important than personal preference or "better" approaches.

- If the codebase uses a specific folder structure, mirror it exactly
- If the codebase uses a specific error-handling pattern (e.g., service throws exceptions, controller catches via filter), replicate it
- If the codebase uses a specific testing setup (e.g., `TestingModule` with mocks), follow the same approach
- If the codebase uses a specific import style (e.g., absolute `@/` imports), never use relative imports for cross-module references
- If the codebase uses a specific naming convention (e.g., `createX`, `updateX`, `deleteX` for service methods), use the same verbs

**Pattern Example — Service Method Naming**:

| Operation | Method Name | Parameters | Returns | Throws |
|-----------|-------------|------------|---------|--------|
| List | `findAll` | `(filter: FilterDto, pagination: PaginationDto)` | `PaginatedResult<T>` | — |
| Get by ID | `findById` | `(id: string)` | `T` | `NotFoundException` |
| Create | `create` | `(dto: CreateDto)` | `T` | `ConflictException`, `BadRequestException` |
| Update | `update` | `(id: string, dto: UpdateDto)` | `T` | `NotFoundException` |
| Delete | `delete` | `(id: string)` | `void` or `{ message }` | `NotFoundException` |

### 1.5 Use Existing Packages and Shared Code

- Never introduce a new npm package when existing code can be extended
- Never duplicate shared utilities that live in `@project/shared` or `common/`
- Never reimplement features provided by the framework (NestJS decorators, Prisma queries, React hooks)
- When you need a utility, first check: does Lodash provide it? Does the project's shared package provide it? Does an existing module provide it?
- When you need a React hook, first check: does React Query provide it? Does the project's hooks library provide it?

---

## 2. Analysis Requirements

Before any code generation, the AI agent **must** complete all of the following analysis steps. Each step is mandatory — skipping any step risks introducing bugs, security vulnerabilities, or architectural violations.

### 2.1 Read the Relevant .ai/*.md Files for the Domain

| Domain | Files to Read |
|--------|--------------|
| Any task (always) | `AGENTS.md`, `AI_RULES.md`, `AI_WORKFLOW.md`, `AI_CHECKLIST.md` |
| API changes | Above + `API_RULES.md` |
| Database changes | Above + Prisma schema + `MONOREPO_RULES.md` |
| UI changes | Above + `REACT_RULES.md` |
| Architecture changes | Above + `ARCHITECTURE.md` + `SOLID_DRY.md` |
| Git/commits | Above + `GIT_RULES.md` |
| Any change | `CODING_CHECKLIST.md` + `REVIEW_CHECKLIST.md` (for awareness) |

### 2.2 Examine Existing Similar Implementations in the Codebase

1. **Search**: Use `grep`, `glob`, or `find` to locate analogous files in the codebase
2. **Select**: Choose at least 2 implementations to read — one simple and one complex
3. **Read**: Read both files in their entirety to understand:
   - Folder structure and file placement
   - Imports and dependencies used
   - Class/method/function structure
   - Decorator usage and ordering
   - Error handling approach
   - Testing approach
4. **Compare**: Note the differences between the two implementations and understand why they differ (different domain complexity? different developer? different time period?)

**Search Commands**:
```bash
# Find services in a module
find apps/api/src/modules -name "*.service.ts" | head -20

# Find DTOs for resource operations
find apps/api/src/modules -name "*.dto.ts" | head -20

# Find controllers
find apps/api/src/modules -name "*.controller.ts" | head -20

# Find tests
find apps/api/src/modules -name "*.spec.ts" | head -20

# Search for specific patterns in existing code
grep -r "@Injectable()" --include="*.ts" apps/api/src/modules/auth/
grep -r "NotFoundException" --include="*.ts" apps/api/src/modules/course/
grep -r "prisma.$transaction" --include="*.ts" apps/api/src/
```

### 2.3 Check package.json for Available Dependencies

Verify the available toolset before designing your solution:

1. Read the root `package.json` for workspace-level dependencies
2. Read the workspace `package.json` for your specific package
3. Note:
   - The NestJS version (determines decorator and feature availability)
   - The Prisma version (determines query capabilities)
   - The React version (determines hooks and features available)
   - Available testing libraries and their versions
   - Available validation libraries
   - Available UI libraries
4. Cross-reference with your design: "Is the library I'm planning to use listed here?"

### 2.4 Understand the Data Model If Database Changes Are Needed

1. Read the Prisma schema file (`prisma/schema.prisma` in the relevant package)
2. Identify all models related to your task
3. Understand:
   - Model names, fields, types, and relations
   - Existing indexes and unique constraints
   - Enums used
   - Default values and optional fields
4. Check for existing migrations — ensure your changes don't conflict with pending migrations
5. Verify naming conventions: PascalCase singular names, UUID primary keys, createdAt/updatedAt fields
6. If you need to add fields, decide: optional (nullable) or required? Default value needed? Backfill strategy?

**Schema Reading Checklist**:
```prisma
// Example — understand each element
model Course {
  id          String   @id @default(uuid())           // UUID primary key
  createdAt   DateTime @default(now())                 // Auto-set on creation
  updatedAt   DateTime @updatedAt                      // Auto-updated
  deletedAt   DateTime?                                // Soft delete
  title       String                                   // Required, no default
  description String?                                  // Optional (nullable)
  price       Float    @default(0)                     // Required with default
  status      CourseStatus @default(ACTIVE)            // Enum with default
  categoryId  String                                   // Foreign key
  category    Category @relation(fields: [categoryId], references: [id], onDelete: Restrict)

  @@index([categoryId])                                // Index on foreign key
  @@index([status])                                    // Index on filter field
}
```

### 2.5 Review Security Implications

For every change, assess:

1. **Authentication**: Does this endpoint need authentication? Is the guard applied?
2. **Authorization**: Does this operation need specific roles or ownership? Is the check in place?
3. **Input validation**: Is every input field validated? Are there any bypass vectors?
4. **Data exposure**: Does the response include sensitive data that should be excluded?
5. **Mass assignment**: Is the request body spread directly into a database operation?
6. **Injection**: Are there any raw SQL queries or dynamic query construction?
7. **Rate limiting**: Can this endpoint be abused? (auth endpoints, public endpoints)
8. **CORS**: If this is a public API, is CORS configured correctly?

**Security Review Flow**:
```
New or modified endpoint?
├─ Is it protected by @UseGuards?
│  ├─ No → Add JwtAuthGuard (or Public decorator if intentional)
│  └─ Yes → Continue
├─ Does it accept user input?
│  ├─ Yes → Is there a DTO with class-validator decorators?
│  │  ├─ No → Add DTO with validation
│  │  └─ Yes → Continue
│  └─ No → Continue
├─ Does it access user-specific data?
│  ├─ Yes → Is there an ownership check or role check?
│  │  ├─ No → Add authorization check
│  │  └─ Yes → Continue
│  └─ No → Continue
└─ Security review complete
```

### 2.6 Verify Environment Variable Conventions

1. All configuration values must come from `ConfigService` (NestJS) — never use `process.env` directly
2. Environment variable names follow the pattern: `PROJECT_NAME_VARIABLE` (e.g., `APP_JWT_SECRET`, `APP_DATABASE_URL`)
3. New environment variables must be:
   - Added to the validation schema (Joi or class-validator)
   - Added to `.env.example` with a placeholder value and description
   - Read through `ConfigService` in the appropriate service or module
4. No hardcoded URLs, API keys, secrets, or configuration values

**Config Validation Schema Example**:
```typescript
// config/app.config.ts
import { registerAs } from '@nestjs/config';
import { IsString, IsInt, Min, Max, IsBoolean, IsOptional } from 'class-validator';

export class AppConfig {
  @IsString()
  NODE_ENV: 'development' | 'production' | 'test';

  @IsInt()
  @Min(1024)
  @Max(65535)
  APP_PORT: number;

  @IsString()
  APP_JWT_SECRET: string;

  @IsString()
  APP_DATABASE_URL: string;

  @IsOptional()
  @IsBoolean()
  APP_DEBUG?: boolean;
}

export default registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV,
  port: parseInt(process.env.APP_PORT, 10),
  jwtSecret: process.env.APP_JWT_SECRET,
  databaseUrl: process.env.APP_DATABASE_URL,
  debug: process.env.APP_DEBUG === 'true',
}));
```

### 2.7 Check Error Handling Patterns

1. Read an existing controller in the same module to see how errors are returned
2. Read the global exception filters to understand the error response format
3. Check if the project uses custom exception classes (e.g., `DomainException`, `BusinessRuleViolation`)
4. Verify that all service methods use try/catch or proper Prisma error handling
5. Ensure that Prisma `PrismaClientKnownRequestError` is caught and translated to user-friendly messages
6. Check if there is a logging interceptor that automatically logs errors

**Error Response Format**:
```typescript
// Standard error response
{
  statusCode: 400,                      // HTTP status code
  message: 'Validation failed',          // Human-readable message
  error: 'Bad Request',                  // Error type
  errors: [                              // Field-level errors (validation only)
    {
      field: 'email',
      constraints: {
        isEmail: 'email must be a valid email address',
        isNotEmpty: 'email should not be empty',
      },
    },
  ],
  timestamp: '2026-07-30T12:00:00.000Z', // ISO timestamp
  path: '/api/users',                     // Request path
}
```

### 2.8 Review Testing Patterns

1. Check existing `.spec.ts` files in the module you are modifying
2. Note the test structure:
   - `describe('ServiceName')` at the top level
   - `describe('methodName')` for each method
   - `it('should ...')` for each test case
3. Check which testing utilities are used:
   - `Test.createTestingModule()` for module setup
   - `jest.fn()` or `jest.spyOn()` for mocking
   - `mockResolvedValue()` and `mockRejectedValue()` for async mocks
4. Check if factories or seed data exist for test setup (e.g., `createUserFixture()`)

**Test Pattern Reference**:
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from './user.service';
import { UserRepository } from './user.repository';
import { ConflictException, NotFoundException } from '@nestjs/common';

describe('UserService', () => {
  let service: UserService;
  let repository: jest.Mocked<UserRepository>;

  const mockUser = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    email: 'test@example.com',
    name: 'Test User',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: UserRepository,
          useValue: {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
    repository = module.get(UserRepository) as jest.Mocked<UserRepository>;
  });

  describe('findById', () => {
    it('should return user when found', async () => {
      repository.findById.mockResolvedValue(mockUser);
      const result = await service.findById(mockUser.id);
      expect(result).toEqual(mockUser);
    });

    it('should throw NotFoundException when user not found', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.findById('nonexistent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should throw ConflictException when email exists', async () => {
      repository.findByEmail.mockResolvedValue(mockUser);
      await expect(
        service.create({ email: mockUser.email, name: mockUser.name }),
      ).rejects.toThrow(ConflictException);
    });

    it('should create user when email is unique', async () => {
      repository.findByEmail.mockResolvedValue(null);
      repository.create.mockResolvedValue(mockUser);
      const result = await service.create({ email: mockUser.email, name: mockUser.name });
      expect(result).toEqual(mockUser);
    });
  });
});
```

---

## 3. Code Generation Rules

The following rules apply to **all** code generation, regardless of the domain or module. These are not suggestions — they are binding constraints.

### 3.1 Use TypeScript Strict Mode

- `strict: true` in `tsconfig.json` must never be relaxed for any reason
- All strict checks must pass: `strictNullChecks`, `noImplicitAny`, `strictFunctionTypes`, `strictBindCallApply`, `strictPropertyInitialization`, `noFallthroughCasesInSwitch`
- Do not add `// @ts-ignore` or `// @ts-expect-error` without a documented exception in the PR description
- `noUncheckedIndexedAccess` should be enabled for safer object access
- `exactOptionalPropertyTypes` should be enabled when possible

**TypeScript Strict Mode Expectations**:
```typescript
// ACCEPTABLE — proper null checking
function getUser(id: string): Promise<User> {
  const user = await this.prisma.user.findUnique({ where: { id } });
  if (!user) throw new NotFoundException(`User ${id} not found`);
  return user; // TypeScript knows user is not null here
}

// NOT ACCEPTABLE — using any
function getUser(id: string): Promise<any> { // NO — don't use any
  return this.prisma.user.findUnique({ where: { id } });
}

// NOT ACCEPTABLE — ts-ignore
// @ts-ignore // NO — fix the type issue instead
function getUser(id: string) {
  return this.prisma.user.findUnique({ where: { id } });
}
```

### 3.2 No `any` Types

- Every type must be explicitly defined or correctly inferred — `any` is never acceptable
- Use `unknown` instead of `any` if the type is truly not known at compile time, then narrow it with type guards
- Use `Record<string, unknown>` for dynamic objects with string keys
- Use Prisma's generated types (e.g., `Prisma.UserCreateInput`) for database-related types
- Use `Partial<T>`, `Pick<T>`, `Omit<T>`, `Required<T>` instead of re-declaring partial types
- Use `as const` for literal types instead of widening them

**`any` Alternatives**:

| Situation | Instead of `any` | Use |
|-----------|------------------|-----|
| Dynamic object | `data: any` | `data: Record<string, unknown>` |
| Unknown value | `value: any` | `value: unknown` + type guard |
| Partial entity | `user: any` | `user: Partial<User>` |
| API response | `response: any` | Typed response interface |
| Event payload | `payload: any` | Union type or generic |
| Callback args | `args: any[]` | `args: unknown[]` + rest params |

### 3.3 No Class Components (React)

- All React components must be functional components — no `class MyComponent extends React.Component`
- Use hooks for state management and side effects — no `this.state`, `this.setState`, `componentDidMount`, etc.
- Avoid `React.FC` (or `React.FunctionComponent`) — use explicit `{ children?: ReactNode }` or specific prop types instead
- `React.FC` implicitly includes `children` even when the component doesn't accept children, leading to silent bugs
- Use `useMemo` and `useCallback` only when profiling shows a performance benefit — not preemptively
- Use `useRef` for mutable references, not for state that should trigger re-renders

**Component Template**:
```typescript
interface UserProfileProps {
  userId: string;
  onUpdate?: (user: User) => void;
}

export function UserProfile({ userId, onUpdate }: UserProfileProps) {
  const { data: user, isLoading, error } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => userService.findById(userId),
  });

  if (isLoading) return <Skeleton variant="profile" />;
  if (error) return <ErrorMessage message={error.message} />;
  if (!user) return <NotFound message="User not found" />;

  return (
    <div>
      <h1>{user.name}</h1>
      <p>{user.email}</p>
    </div>
  );
}
```

### 3.4 No Business Logic in Controllers (NestJS)

Controllers have one job: **parse the HTTP request and return an HTTP response.** They must not contain business logic.

**Allowed in Controllers**:
- Parse request parameters, query strings, and bodies
- Apply validation pipes
- Call service methods
- Return responses using the standard response format
- Apply guards and interceptors via decorators

**Not Allowed in Controllers**:
- Performing calculations or transformations
- Querying the database directly
- Applying business rules or conditional logic based on domain state
- Instantiating services or external dependencies
- Writing to files, calling external APIs, or any other side effects

```typescript
// BAD CONTROLLER — contains business logic
@Post('enroll')
async enroll(@Body() dto: EnrollDto, @Req() req) {
  const course = await this.prisma.course.findUnique({ where: { id: dto.courseId } });
  if (!course) throw new NotFoundException('Course not found');
  if (course.price > 0 && !dto.paymentMethod) {
    throw new BadRequestException('Payment method required for paid courses');
  }
  const existing = await this.prisma.enrollment.findFirst({
    where: { userId: req.user.id, courseId: dto.courseId },
  });
  if (existing) throw new ConflictException('Already enrolled');
  const enrollment = await this.prisma.enrollment.create({
    data: { userId: req.user.id, courseId: dto.courseId },
  });
  return new ApiResponse(enrollment, 'Enrolled successfully');
}

// GOOD CONTROLLER — delegates to service
@Post('enroll')
@UseGuards(JwtAuthGuard)
@ApiOperation({ summary: 'Enroll in a course' })
@ApiResponse({ status: 201, description: 'Successfully enrolled' })
@ApiResponse({ status: 409, description: 'Already enrolled' })
async enroll(@Body(ValidationPipe) dto: EnrollDto, @Req() req: AuthenticatedRequest) {
  const enrollment = await this.enrollmentService.enroll(req.user.id, dto);
  return new ApiResponse(enrollment, 'Enrolled successfully');
}
```

### 3.5 All DTOs Must Have Validation Decorators

Every DTO (Data Transfer Object) used in request bodies, query parameters, or path parameters must have complete validation decorators.

**Required Decorators by Type**:

| Type | Decorators | Example |
|------|------------|---------|
| String | `@IsString()`, `@IsNotEmpty()`, `@MaxLength(n)`, `@MinLength(n)` | `@IsString() @IsNotEmpty() @MaxLength(255) name: string` |
| Number | `@IsInt()` or `@IsNumber()`, `@IsPositive()`, `@Min(n)`, `@Max(n)` | `@IsInt() @Min(0) @Max(10000) price: number` |
| Boolean | `@IsBoolean()` | `@IsBoolean() isActive: boolean` |
| Enum | `@IsEnum(MyEnum)` | `@IsEnum(CourseStatus) status: CourseStatus` |
| UUID | `@IsUUID()` | `@IsUUID() categoryId: string` |
| Date | `@IsDate()` or `@IsDateString()` | `@IsDateString() startDate: string` |
| Email | `@IsEmail()` | `@IsEmail() email: string` |
| Array | `@IsArray()`, `@ArrayMinSize(n)`, `@ArrayMaxSize(n)` | `@IsArray() @ArrayMinSize(1) tags: string[]` |
| Nested | `@ValidateNested()`, `@Type(() => NestedDto)` | `@ValidateNested() @Type(() => AddressDto) address: AddressDto` |
| Optional | `@IsOptional()` before type decorator | `@IsOptional() @IsString() description?: string` |

**Complete DTO Example**:
```typescript
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsEnum,
  IsNumber,
  Min,
  Max,
  MaxLength,
  MinLength,
  IsArray,
  ArrayMinSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum CourseStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

export class CreateCourseDto {
  @ApiProperty({ example: 'Introduction to TypeScript', description: 'Course title' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({ example: 'A comprehensive guide to TypeScript...' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ example: 49.99 })
  @IsNumber()
  @Min(0)
  @Max(9999.99)
  price: number;

  @ApiProperty({ enum: CourseStatus, example: CourseStatus.DRAFT })
  @IsEnum(CourseStatus)
  status: CourseStatus;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional({ type: [String], example: ['typescript', 'beginner'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  tags?: string[];
}
```

### 3.6 All Services Must Have Single Responsibility

The Single Responsibility Principle (SRP) applies rigorously to services:

- One service = one domain concept or aggregate
- Do not create "god services" that handle multiple unrelated concerns
- If a service grows beyond ~200 lines, extract related functionality into a sub-service or utility
- Service methods should be small and focused — ideally under 30 lines
- A service should have a clear, documented responsibility

**Service Responsibility Examples**:

| Service | Responsibility | What It Should NOT Do |
|---------|---------------|----------------------|
| `UserService` | User account management | Handle course enrollment, process payments |
| `CourseService` | Course content management | Handle user authentication, send notifications |
| `EnrollmentService` | Enrollment lifecycle | Handle user profile updates, manage course content |
| `PaymentService` | Payment processing | Handle user registration, create course content |

**When to Split a Service**:
- When you find yourself injecting 5+ dependencies into the constructor
- When the service has methods that clearly belong to different domains (e.g., `createUser` and `processPayment`)
- When you need to mock different parts of the service independently in tests
- When the service file exceeds 200 lines

### 3.7 All Modules Must Follow the Established Folder Structure

**Standard NestJS Module Structure**:
```
module-name/
├── dto/
│   ├── create-module-name.dto.ts
│   ├── update-module-name.dto.ts
│   └── query-module-name.dto.ts
├── entities/                          # Optional — use Prisma types if possible
│   └── module-name.entity.ts
├── guards/                            # Optional — module-specific guards
│   └── module-name-owner.guard.ts
├── module-name.controller.ts
├── module-name.service.ts
├── module-name.module.ts
├── module-name.controller.spec.ts
└── module-name.service.spec.ts
```

**Alternative Flat Structure (for simple modules)**:
```
module-name/
├── dto/
│   └── module-name.dto.ts
├── module-name.controller.ts
├── module-name.service.ts
├── module-name.module.ts
└── module-name.service.spec.ts
```

**File Naming Conventions**:
- **Files**: `kebab-case` (`course.service.ts`, `create-course.dto.ts`)
- **Classes**: `PascalCase` (`CourseService`, `CreateCourseDto`)
- **Functions/Variables**: `camelCase` (`findAll`, `courseName`)
- **Interfaces/Prisma Models**: `PascalCase` (`User`, `CourseEnrollment`)
- **Constants**: `UPPER_SNAKE_CASE` (`MAX_RETRY_ATTEMPTS`, `DEFAULT_PAGE_SIZE`)
- **Enum values**: `UPPER_SNAKE_CASE` (`DRAFT`, `PUBLISHED`, `ARCHIVED`)

### 3.8 All Imports Must Be Absolute (Using @/ Alias)

- Use `@/` for all project-internal imports — this is configured in `tsconfig.json` paths
- Relative imports are allowed only within the same directory for closely related files
- Never use deeply nested relative imports like `../../../common/dto/api-response.dto`

```typescript
// GOOD — absolute imports
import { UserService } from '@/modules/user/user.service';
import { PrismaService } from '@/prisma/prisma.service';
import { ApiResponse } from '@/common/dto/api-response.dto';
import { PaginationDto } from '@/common/dto/pagination.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { Public } from '@/common/decorators/public.decorator';

// ACCEPTABLE — relative import within the same directory
import { CreateUserDto } from './dto/create-user.dto';

// NOT ACCEPTABLE — cross-module relative import
import { UserService } from '../../user/user.service'; // NO — use @/modules/user/user.service
```

### 3.9 All Environment Variables Must Be Validated

- Use `@nestjs/config` with a validation schema
- Every environment variable used in the application must have a validation rule
- Startup must fail fast with a clear error message if required variables are missing
- Default values must be provided for optional variables
- The validation schema must be defined in a dedicated config file, not inline in the app module

```typescript
// config/database.config.ts
import { registerAs } from '@nestjs/config';
import { IsString, IsInt, Min, Max, IsOptional } from 'class-validator';
import { validateConfig } from '@/common/utils/validate-config';

export class DatabaseConfig {
  @IsString()
  DATABASE_URL: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  DATABASE_POOL_SIZE?: number;
}

export default registerAs('database', () => {
  const config = {
    DATABASE_URL: process.env.DATABASE_URL,
    DATABASE_POOL_SIZE: parseInt(process.env.DATABASE_POOL_SIZE, 10) || 10,
  };
  validateConfig(DatabaseConfig, config);
  return config;
});
```

### 3.10 All API Endpoints Must Have Swagger Decorators

Every endpoint in every controller must be fully documented with Swagger decorators:

```typescript
@ApiTags('Users')                                   // Controller-level tag
@Controller('users')
@UseGuards(JwtAuthGuard)
export class UserController {
  constructor(private userService: UserService) {}

  @Get()
  @ApiOperation({ summary: 'List all users', description: 'Returns paginated list of users with optional filtering' })
  @ApiQuery({ name: 'page', type: Number, required: false, example: 1 })
  @ApiQuery({ name: 'limit', type: Number, required: false, example: 20 })
  @ApiResponse({ status: 200, description: 'Paginated list of users' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(@Query() query: UserQueryDto) { ... }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'The user object' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findById(@Param('id', ParseUUIDPipe) id: string) { ... }

  @Post()
  @ApiOperation({ summary: 'Create a new user' })
  @ApiBody({ type: CreateUserDto })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'User with this email already exists' })
  async create(@Body(ValidationPipe) dto: CreateUserDto) { ... }

  @Put(':id')
  @ApiOperation({ summary: 'Update a user' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiBody({ type: UpdateUserDto })
  @ApiResponse({ status: 200, description: 'User updated successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async update(@Param('id', ParseUUIDPipe) id: string, @Body(ValidationPipe) dto: UpdateUserDto) { ... }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a user' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'User deleted successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async delete(@Param('id', ParseUUIDPipe) id: string) { ... }
}
```

**Minimum Swagger Decorators Per Endpoint**:

| Endpoint Type | Required Decorators |
|---------------|-------------------|
| All endpoints | `@ApiOperation({ summary })`, `@ApiResponse({ status, description })` for 200/201 |
| With body | `@ApiBody({ type: DtoName })` |
| With path params | `@ApiParam({ name, type })` |
| With query params | `@ApiQuery({ name, type, required })` |
| Authenticated | `@ApiBearerAuth()` |
| File upload | `@ApiConsumes('multipart/form-data')`, `@ApiBody({ type: FileUploadDto })` |

### 3.11 All Mutations Must Have Proper Error Handling

Every mutation endpoint (POST, PUT, PATCH, DELETE) must handle the following error categories:

1. **Validation errors** (400): Invalid input data — handled by `ValidationPipe` automatically
2. **Authentication errors** (401): Missing or invalid token — handled by `AuthGuard`
3. **Authorization errors** (403): Valid token but insufficient permissions — thrown by service
4. **Not found errors** (404): Resource doesn't exist — thrown by service as `NotFoundException`
5. **Conflict errors** (409): Duplicate resource or state conflict — thrown by service as `ConflictException`
6. **Unexpected errors** (500): All other errors — caught by global exception filter

```typescript
// mutation.service.ts
@Injectable()
export class EnrollmentService {
  constructor(
    private prisma: PrismaService,
    private courseService: CourseService,
    private logger: LoggerService,
  ) {}

  async enroll(userId: string, dto: EnrollDto): Promise<Enrollment> {
    // Step 1: Validate the course exists
    const course = await this.courseService.findById(dto.courseId);

    // Step 2: Check business rules
    if (course.status !== CourseStatus.PUBLISHED) {
      throw new BadRequestException('Cannot enroll in an unpublished course');
    }

    // Step 3: Check for conflicts
    const existing = await this.prisma.enrollment.findFirst({
      where: { userId, courseId: dto.courseId, deletedAt: null },
    });
    if (existing) {
      throw new ConflictException('You are already enrolled in this course');
    }

    // Step 4: Perform the mutation (possibly in a transaction)
    try {
      return await this.prisma.$transaction(async (tx) => {
        const enrollment = await tx.enrollment.create({
          data: { userId, courseId: dto.courseId },
        });

        if (dto.sendConfirmation) {
          await tx.notification.create({
            data: { userId, type: 'ENROLLMENT_CONFIRMATION', courseId: dto.courseId },
          });
        }

        return enrollment;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException('Enrollment already exists');
        }
        if (error.code === 'P2003') {
          throw new BadRequestException('Invalid course or user reference');
        }
      }
      this.logger.error(`Enrollment failed: ${error.message}`, { userId, courseId: dto.courseId });
      throw new InternalServerErrorException('Enrollment failed due to an unexpected error');
    }
  }
}
```

### 3.12 All Queries Must Use Prisma Transactions When Needed

**When to use transactions**:
- Multiple writes that must be atomic (all succeed or all fail)
- Read-then-write operations where data must be consistent
- Batch operations that should be rolled back together

**Transaction Patterns**:

```typescript
// Pattern 1: Batch transaction (independent operations)
const [users, total] = await this.prisma.$transaction([
  this.prisma.user.findMany({ skip, take }),
  this.prisma.user.count({ where }),
]);

// Pattern 2: Interactive transaction (dependent operations)
await this.prisma.$transaction(async (tx) => {
  const order = await tx.order.create({ data: orderData });
  for (const item of orderData.items) {
    const product = await tx.product.findUnique({ where: { id: item.productId } });
    if (product.stock < item.quantity) {
      throw new BadRequestException(`Insufficient stock for product ${product.name}`);
    }
    await tx.product.update({
      where: { id: item.productId },
      data: { stock: { decrement: item.quantity } },
    });
    await tx.orderItem.create({ data: { orderId: order.id, ...item } });
  }
});

// Pattern 3: With isolation level for consistency
await this.prisma.$transaction(
  async (tx) => {
    const count = await tx.enrollment.count({ where: { courseId } });
    if (count >= course.maxStudents) {
      throw new BadRequestException('Course is full');
    }
    return tx.enrollment.create({ data: { userId, courseId } });
  },
  { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
);
```

### 3.13 All Auth Endpoints Must Use Guards

- Apply `@UseGuards(JwtAuthGuard)` on protected controllers or individual endpoints
- Apply `@UseGuards(RolesGuard)` with `@Roles()` decorator for role-based access
- Public endpoints must explicitly use `@Public()` decorator (custom decorator that sets metadata)
- Never trust client-provided user IDs — always derive the current user from the JWT token
- Use `@Req() req: AuthenticatedRequest` to access the authenticated user

```typescript
// Custom public decorator
import { SetMetadata } from '@nestjs/common';
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

// JWT auth guard
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    return super.canActivate(context);
  }
}

// Usage
@Controller('users')
export class UserController {
  @Public() // This endpoint doesn't require authentication
  @Post('register')
  async register(@Body() dto: RegisterDto) { ... }

  @Get('profile')
  @UseGuards(JwtAuthGuard) // This endpoint requires authentication
  async getProfile(@Req() req: AuthenticatedRequest) {
    return this.userService.findById(req.user.id); // Use user from token, not from param
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin') // Only admins can access any user by ID
  async findById(@Param('id') id: string) { ... }
}
```

### 3.14 All Responses Must Use the Standard ApiResponse Format

Every endpoint must return responses in the standard format:

```typescript
// Standard success response
{
  statusCode: 200,
  message: 'Users retrieved successfully',
  data: { ... },              // Single object or array
  meta: {                     // Only for paginated responses
    total: 100,
    page: 1,
    limit: 20,
    totalPages: 5,
  },
  timestamp: '2026-07-30T12:00:00.000Z',
  path: '/api/users',
}

// Standard error response
{
  statusCode: 404,
  message: 'User not found',
  error: 'Not Found',
  timestamp: '2026-07-30T12:00:00.000Z',
  path: '/api/users/123',
}

// Standard validation error response
{
  statusCode: 400,
  message: 'Validation failed',
  error: 'Bad Request',
  errors: [
    {
      field: 'email',
      constraints: {
        isEmail: 'email must be a valid email address',
        isNotEmpty: 'email should not be empty',
      },
    },
  ],
  timestamp: '2026-07-30T12:00:00.000Z',
  path: '/api/users',
}
```

**ApiResponse Wrapper**:
```typescript
// common/dto/api-response.dto.ts
export class ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
  timestamp: string;
  path?: string;

  constructor(
    data: T,
    message: string = 'Success',
    statusCode: number = 200,
    meta?: PaginationMeta,
    path?: string,
  ) {
    this.statusCode = statusCode;
    this.message = message;
    this.data = data;
    this.meta = meta;
    this.timestamp = new Date().toISOString();
    this.path = path;
  }
}

// Usage in controller
@Get()
async findAll(@Query() query: UserQueryDto) {
  const result = await this.userService.findAll(query);
  return new ApiResponse(result.data, 'Users retrieved successfully', 200, result.meta);
}
```

---

## 4. Refactoring Rules

### 4.1 Never Change Existing Behavior Without Understanding It

- Read the entire file before refactoring — not just the part you plan to change
- Understand what the code does, including edge cases and error states
- Check the test file to see what behaviors are explicitly tested
- If no tests exist, add them before refactoring to document the current behavior
- Run the tests before refactoring to confirm they pass

### 4.2 One Refactoring at a Time

- Do not mix refactoring with feature work in the same commit
- Each refactoring should address exactly one concern (e.g., extract method, rename class, split module)
- If a refactoring is large, break it into multiple smaller PRs
- Each PR should be reviewed independently

### 4.3 Verify Tests Pass After Each Change

- Run the specific test file after each logical change
- Run the full test suite before marking the task complete
- If tests fail, fix them immediately or revert the change
- Do not move on to the next refactoring until the current one is verified

### 4.4 Keep PRs Small and Focused

- A refactoring PR should not exceed 200 lines changed
- If more changes are needed, split into multiple PRs
- Each PR must have a clear, single purpose stated in the title and description
- A refactoring PR should contain only refactoring — no bug fixes, no new features

### 4.5 Document Why the Refactoring Was Needed

- In the PR description, explain the motivation for the refactoring
- Link to any related issues, performance data, or architectural decisions
- If the refactoring changes any external behavior, document that explicitly
- Include before/after comparison if the structural change is significant

---

## 5. When to Ask Questions

AI agents should ask clarifying questions in the following situations. Do not guess or assume — guessing leads to rework.

### 5.1 When Requirements Are Ambiguous

- The task description is vague or incomplete
- Multiple interpretations of the requirements are possible
- The expected outcome or acceptance criteria are not clearly defined
- The task says "similar to X" but X doesn't exist or has multiple variants

### 5.2 When the Existing Pattern Doesn't Clearly Apply

- The task is novel and doesn't have an existing analog in the codebase
- The existing patterns seem contradictory or ambiguous
- Following the existing pattern would produce code that is clearly worse
- The domain crosses multiple module boundaries

### 5.3 When Security Implications Are Unclear

- The data being handled might be sensitive (PII, financial information, health data)
- The authorization model is complex (multi-tenant, hierarchical roles, attribute-based access control)
- The change involves third-party API keys, webhooks, or OAuth flows
- The change touches authentication, token handling, or session management

### 5.4 When Performance Trade-Offs Are Significant

- The solution could have a noticeable impact on API response times (p95 > 500ms)
- The change involves large data sets (>10K records), file uploads, or batch processing
- Caching strategies might be needed but aren't specified
- The change could introduce blocking operations in async request paths
- The change could significantly increase database load

### 5.5 When a Decision Affects Multiple Modules

- The change would require modifications to more than 3 modules
- The change would introduce new cross-module dependencies
- The change would modify a shared library or utility that other modules depend on
- The change would affect the monorepo's build, test, or deployment configuration
- The change would require updates to the CI/CD pipeline

---

## 6. Rule Priority

When rules conflict, the following hierarchy applies:

| Priority | Rule Category | Examples | Can Be Overridden? |
|----------|---------------|----------|-------------------|
| 1 (Highest) | Security rules | Auth required, input validation, no secrets | Never |
| 2 | Architectural rules | Module structure, layer separation, DI | Only with architect approval |
| 3 | TypeScript strict mode | No `any`, strict null checks, no ts-ignore | Only with documented exception |
| 4 | Code generation rules | DTO validation, Swagger decorators, transactions | Rarely, with justification |
| 5 | Pattern consistency rules | Naming conventions, folder structure, imports | Usually not |
| 6 | Style and formatting | Prettier settings, comment style, whitespace | Yes, if consistent within file |

**Conflict Resolution Process**:
1. Identify the conflicting rules and their priority levels
2. The higher-priority rule wins
3. If both rules are same priority, ask for clarification
4. Document the conflict and resolution in a comment in the PR
