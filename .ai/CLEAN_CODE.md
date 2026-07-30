# Clean Code Practices

> **Purpose**: Establish consistent, readable, and maintainable code standards across the Antony online course platform. Clean code is not about personal preference — it is a professional discipline that directly impacts bug rates, onboarding time, and feature velocity.

---

## Table of Contents

1. [Naming Conventions](#naming-conventions)
2. [Functions & Methods](#functions--methods)
3. [Variables & Constants](#variables--constants)
4. [Classes & Interfaces](#classes--interfaces)
5. [Error Handling](#error-handling)
6. [Comments & Documentation](#comments--documentation)
7. [Imports & Module Organization](#imports--module-organisation)
8. [File & Folder Structure](#file--folder-structure)
9. [Formatting & Style](#formatting--style)
10. [TypeScript-Specific Rules](#typescript-specific-rules)
11. [Testing Conventions](#testing-conventions)
12. [Code Review Checklist](#code-review-checklist)

---

## Naming Conventions

### Variables & Parameters

| Convention | Pattern | Good | Bad |
|-----------|---------|------|-----|
| Local variables | camelCase | `courseTitle`, `userEmail` | `x`, `data`, `temp` |
| Boolean variables | Prefix with `is`, `has`, `can`, `should` | `isPublished`, `hasPermission`, `canDelete`, `shouldRefresh` | `active`, `publishFlag`, `flag1` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT`, `DEFAULT_PAGE_SIZE` | `maxRetryCount`, `MaxRetryCount` |
| Enums | PascalCase for enum, UPPER_SNAKE_CASE for values | `UserRole.ADMIN` | `userRole.admin` |
| Private properties | Prefix with `#` (ES private) or no prefix | `#cache = new Map()` | `_cache` (avoid unless needed) |

### Functions & Methods

| Convention | Pattern | Good | Bad |
|-----------|---------|------|-----|
| Functions | Verb or verb phrase | `createUser`, `getCourses`, `validateEmail` | `userCreation`, `coursesList`, `email` |
| Boolean-returning | `is*`, `has*`, `can*` | `isValidEmail()`, `hasRole()`, `canEnroll()` | `checkEmail()`, `roleCheck()` |
| Event handlers | `on*`, `handle*` | `onSubmit`, `handlePaymentSuccess` | `submitFunc`, `paymentHandler` |
| Async functions | Suffix not needed (context indicates) | `getUser()` | `getUserAsync()` |
| Private methods | No prefix (TypeScript `private` keyword) | `private validateInput()` | `private _validateInput()` |

### Classes & Interfaces

| Convention | Pattern | Good | Bad |
|-----------|---------|------|-----|
| Classes | PascalCase, noun | `CourseService`, `UsersController` | `courseService`, `Util` |
| Interfaces | PascalCase, noun, no `I` prefix | `User`, `CourseResponse` | `IUser`, `IUserInterface` |
| Abstract classes | PascalCase, `Abstract` prefix or `Base` | `AbstractPaymentProvider`, `BaseEntity` | `Payment`, `EntityBase` |
| DTOs | PascalCase + `Dto` suffix | `CreateUserDto`, `LoginRequestDto` | `CreateUser`, `LoginRequest` |
| Guards | PascalCase + `Guard` suffix | `JwtAuthGuard`, `RolesGuard` | `Jwt`, `Auth`, `RoleChecker` |
| Decorators | PascalCase | `@Public()`, `@CurrentUser()` | `@public`, `@current_user` |
| Exceptions/Filters | PascalCase + `Filter` | `HttpExceptionFilter`, `PrismaExceptionFilter` | `HttpFilter`, `ErrorFilter` |

### Good Example — All Together

```typescript
// ✅ Clear, descriptive naming
export class EnrollmentService {
  async enrollUser(courseId: string, userId: string): Promise<Enrollment> {
    const course = await this.courseService.findById(courseId);
    if (!course?.isPublished) {
      throw new BadRequestException('Course is not published');
    }
    const hasCapacity = course.maxStudents > course.enrolledCount;
    if (!hasCapacity) {
      throw new ConflictException('Course is full');
    }
    const isAlreadyEnrolled = await this.enrollmentRepository.exists(courseId, userId);
    if (isAlreadyEnrolled) {
      throw new ConflictException('User is already enrolled');
    }
    return this.enrollmentRepository.create(courseId, userId);
  }
}
```

### Bad Example — Naming

```typescript
// ❌ Cryptic, unclear naming
export class Service {
  async doStuff(a: string, b: string): Promise<any> {
    const x = await this.db.find(a); // ❌ What is x?
    if (x?.flag) { // ❌ What does flag mean?
      const y = await this.other.get(b); // ❌ What is y?
      return y.data; // ❌ What shape is data?
    }
    return { status: 'fail' };
  }
}
```

---

## Functions & Methods

### Rules

- A function should do **ONE** thing.
- Functions should be small — **under 40 lines** preferred.
- 3 or fewer parameters. Use an options object for more.
- No side effects unless function name implies them.
- Return early to reduce nesting.
- One level of abstraction per function.
- No flag parameters — split into two functions.

### Function Length Guidelines

| Function Type | Max Lines | Notes |
|--------------|-----------|-------|
| Controller method | 10 | Delegate to service |
| Service method | 30 | One business operation |
| Utility function | 20 | One transformation |
| Private helper | 15 | Very focused |
| React component | 80 | Including JSX |
| Custom hook | 60 | Logic only |

### Good Example

```typescript
// ✅ Single responsibility — clear, small, focused
function processPayment(order: Order, paymentMethod: PaymentMethod): PaymentResult {
  const validationResult = validatePaymentInput(order, paymentMethod);
  if (!validationResult.isValid) {
    return { success: false, error: validationResult.error };
  }

  return executePaymentTransaction(order, paymentMethod);
}

function validatePaymentInput(order: Order, paymentMethod: PaymentMethod): ValidationResult {
  if (!order || !order.totalAmount) {
    return { isValid: false, error: 'Invalid order' };
  }
  if (paymentMethod.expiresAt < new Date()) {
    return { isValid: false, error: 'Payment method expired' };
  }
  return { isValid: true };
}

function executePaymentTransaction(order: Order, paymentMethod: PaymentMethod): PaymentResult {
  try {
    const charge = paymentMethod.charge(order.totalAmount);
    return { success: true, transactionId: charge.id };
  } catch (error) {
    this.logger.error(`Payment failed for order ${order.id}`, error);
    return { success: false, error: 'Payment processing failed' };
  }
}
```

### Bad Example

```typescript
// ❌ Too many responsibilities, too long, flag parameter
async function process(
  items: any[],
  type: string,
  flag: boolean, // ❌ Flag parameter
  callback?: Function
): Promise<any> {
  let result: any[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (type === 'course') {
      if (flag) {
        // ❌ Mixed levels of abstraction
        const user = await fetch('http://...');
        const data = await user.json();
        result.push({ ...item, enrolled: data.enrolled });
      } else {
        result.push(item);
      }
    } else if (type === 'lesson') {
      // ❌ Should be a separate function
      if (item.isPublished) {
        const videoUrl = item.videoUrl;
        const duration = item.duration;
        result.push({ title: item.title, videoUrl, duration });
      }
    } else if (type === 'quiz') {
      // ❌ More unrelated logic
      const questions = item.questions.filter((q: any) => q.isActive);
      const passingScore = item.passingScore || 70;
      result.push({ ...item, questions, passingScore });
    }
  }
  if (callback) callback(result); // ❌ Side effect
  return result;
}
```

### Parameter Rules

```typescript
// ✅ 0-2 parameters: standard
function enrollStudent(courseId: string): void {}

// ✅ 3+ parameters: use options object
interface EnrollStudentOptions {
  courseId: string;
  userId: string;
  paymentMethodId?: string;
  couponCode?: string;
  sendConfirmation?: boolean;
}
function enrollStudent(options: EnrollStudentOptions): void {}

// ❌ Too many positional parameters
function enrollStudent(
  courseId: string,
  userId: string,
  paymentMethodId?: string,
  couponCode?: string,
  sendConfirmation?: boolean
): void {}
// ❌ Caller must remember position of each parameter
```

### Early Return Pattern

```typescript
// ✅ Guard clauses make the happy path obvious
async function getCourseContent(courseId: string, userId: string): Promise<Lesson[]> {
  const course = await this.courseService.findById(courseId);
  if (!course) throw new NotFoundException('Course not found');

  const enrollment = await this.enrollmentService.findByCourseAndUser(courseId, userId);
  if (!enrollment) throw new ForbiddenException('Not enrolled');

  const isContentReleased = course.startDate <= new Date();
  if (!isContentReleased) {
    return [];
  }

  return this.lessonService.findByCourse(courseId);
}

// ❌ Nested — happy path is buried
async function getCourseContent(courseId: string, userId: string): Promise<Lesson[]> {
  const course = await this.courseService.findById(courseId);
  if (course) {
    const enrollment = await this.enrollmentService.findByCourseAndUser(courseId, userId);
    if (enrollment) {
      if (course.startDate <= new Date()) {
        return this.lessonService.findByCourse(courseId);
      } else {
        return [];
      }
    } else {
      throw new ForbiddenException('Not enrolled');
    }
  } else {
    throw new NotFoundException('Course not found');
  }
}
```

---

## Variables & Constants

### Rules

- No magic numbers or strings — use constants or enums.
- Use `const` by default, `let` only when reassigning.
- Never use `var`.
- Declare variables as close to their usage as possible.
- Destructure objects and arrays for clarity.
- Limit variable scope to the smallest block possible.

### Magic Values

```typescript
// ✅ Constants with clear names
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_SALT_ROUNDS = 12;
export const JWT_EXPIRATION_HOURS = 24;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const CACHE_TTL_SECONDS = {
  COURSES: 300,
  USER_PROFILE: 600,
  LESSONS: 120,
};

export const ERROR_CODES = {
  NOT_FOUND: 'RESOURCE_NOT_FOUND',
  DUPLICATE: 'DUPLICATE_RESOURCE',
  VALIDATION: 'VALIDATION_ERROR',
} as const;

// Usage
if (password.length < PASSWORD_MIN_LENGTH) {
  throw new BadRequestException(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
}

// ❌ Magic numbers and strings
if (password.length < 8) { // ❌ What is 8?
  throw new BadRequestException('Password too short');
}
if (user.status === 'a') { // ❌ What does 'a' mean?
  // ...
}
wait(5000); // ❌ 5000 what? Milliseconds? Seconds?
```

### Destructuring

```typescript
// ✅ Destructuring for clarity
async function sendWelcomeEmail(user: User): Promise<void> {
  const { email, name } = user; // ✅ Clear intent
  const subject = `Welcome ${name}!`;
  await this.emailService.send({ to: email, subject });
}

// ❌ Repeated property access
async function sendWelcomeEmail(user: User): Promise<void> {
  await this.emailService.send({
    to: user.email,
    subject: `Welcome ${user.name}!`,
    html: `<h1>Hello ${user.name}</h1>`,
  });
}
```

---

## Classes & Interfaces

### Class Design Rules

- Classes should be small (under 300 lines).
- Public methods should form the complete API.
- Private methods are implementation details.
- Prefer composition over inheritance.
- Keep cohesion high — methods should use many of the class's properties.
- Avoid static methods that depend on state.
- No God classes (classes that do everything).

### Interface Design Rules

- Interfaces are contracts — design them carefully.
- Methods should be few and focused.
- Return types should be stable (prefer DTOs).
- Every method should have a clear pre/post condition.
- Document parameters that are `undefined`-safe vs not.

### Good Example

```typescript
// ✅ Clean, focused class
@Injectable()
export class EnrollmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly logger: Logger,
  ) {}

  async getEnrollments(courseId: string, pagination: PaginationDto): Promise<PaginatedEnrollments> {
    const [enrollments, total] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: { courseId },
        skip: pagination.skip,
        take: pagination.limit,
        include: { user: { select: { id: true, email: true, name: true } } },
      }),
      this.prisma.enrollment.count({ where: { courseId } }),
    ]);
    return { data: enrollments, total, ...pagination };
  }

  async enrollUser(courseId: string, userId: string): Promise<Enrollment> {
    await this.ensureNotEnrolled(courseId, userId);
    await this.ensureCourseCapacity(courseId);
    const enrollment = await this.prisma.enrollment.create({
      data: { courseId, userId, enrolledAt: new Date() },
    });
    await this.emailService.sendEnrollmentConfirmation(userId, courseId);
    this.logger.log(`User ${userId} enrolled in course ${courseId}`);
    return enrollment;
  }

  async cancelEnrollment(courseId: string, userId: string): Promise<void> {
    await this.prisma.enrollment.delete({
      where: { courseId_userId: { courseId, userId } },
    });
    await this.emailService.sendEnrollmentCancellation(userId, courseId);
  }

  private async ensureNotEnrolled(courseId: string, userId: string): Promise<void> {
    const existing = await this.prisma.enrollment.findUnique({
      where: { courseId_userId: { courseId, userId } },
    });
    if (existing) throw new ConflictException('Already enrolled');
  }

  private async ensureCourseCapacity(courseId: string): Promise<void> {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { maxStudents: true, _count: { select: { enrollments: true } } },
    });
    if (course && course._count.enrollments >= course.maxStudents) {
      throw new ConflictException('Course is full');
    }
  }
}
```

### Bad Example

```typescript
// ❌ God class — does everything
@Injectable()
export class Utils {
  static formatDate(date: Date): string { /* ... */ }
  static validateEmail(email: string): boolean { /* ... */ }
  static sendEmail(to: string, subject: string): void { /* ... */ }
  static generateReport(data: any): Buffer { /* ... */ }
  static connectToRedis(): Redis { /* ... */ }
  static hashPassword(pw: string): string { /* ... */ }
  static parseCsv(data: string): any[] { /* ... */ }
  static exportToPdf(html: string): Buffer { /* ... */ }
  static translate(key: string, lang: string): string { /* ... */ }
  // ❌ 20+ unrelated methods — no cohesion
}

// ❌ Class is 800 lines
export class CourseService {
  // 500 lines of course business logic
  // 200 lines of payment processing
  // 100 lines of email templates
  // ❌ Multiple responsibilities
}
```

---

## Error Handling

See also the full [ERROR_HANDLING.md](./ERROR_HANDLING.md) document.

### Core Rules

- Throw HTTP exceptions from services (never return error objects).
- Catch errors at service boundaries and log them.
- Never swallow errors silently (`catch {}`).
- Use typed error handling — match on error types.
- Validation errors through `class-validator`.
- No stack traces in production responses.

### Good Example

```typescript
// ✅ Consistent error handling
async findById(id: string): Promise<User> {
  try {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  } catch (error) {
    if (error instanceof NotFoundException) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      this.logger.error(`Database error fetching user ${id}`, error);
      throw new InternalServerErrorException('Database error');
    }
    this.logger.error(`Unexpected error fetching user ${id}`, error);
    throw new InternalServerErrorException('An unexpected error occurred');
  }
}
```

### Bad Example

```typescript
// ❌ Swallowing errors
async findById(id: string): Promise<User | null> {
  try {
    return await this.prisma.user.findUnique({ where: { id } });
  } catch {
    return null; // ❌ Lost error information — caller doesn't know why
  }
}

// ❌ Inconsistent — sometimes throws, sometimes returns
async findById(id: string): Promise<User | { error: string }> {
  try {
    return await this.prisma.user.findUnique({ where: { id } });
  } catch (error) {
    return { error: error.message }; // ❌ Mixed return types
  }
}

// ❌ Console.log in production
catch (error) {
  console.log('Error:', error); // ❌ Use Logger instead
}
```

---

## Comments & Documentation

### Rules

- Prefer self-documenting code over comments.
- Use comments to explain **WHY**, not **WHAT**.
- No commented-out code — ever.
- No trailing or inline comments stating the obvious.
- Keep TODOs to a minimum and assign them.
- Document public API with JSDoc where useful.
- Update comments when code changes — stale comments are worse than no comments.

### Good Example

```typescript
// ✅ WHY comment — explains non-obvious decision
// Use soft delete instead of hard delete because
// enrollments reference course history for reporting.
async deleteCourse(id: string): Promise<void> {
  await this.prisma.course.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

// ✅ Self-documenting code — no comment needed
async function isCourseAccessible(courseId: string, userId: string): Promise<boolean> {
  const course = await this.courseService.findById(courseId);
  if (!course?.isPublished) return false;
  const enrollment = await this.enrollmentService.findByCourseAndUser(courseId, userId);
  return enrollment !== null;
}
```

### Bad Example

```typescript
// ❌ WHAT comment — states the obvious
// This function creates a new user
async function createUser(dto: CreateUserDto): Promise<User> {
  // Hash the password
  const hashedPassword = await bcrypt.hash(dto.password, 12);
  // Create the user
  return this.prisma.user.create({
    data: { ...dto, password: hashedPassword },
  });
}

// ❌ Commented-out dead code
// async function oldLogin(email: string, password: string) {
//   const user = await User.findOne({ email });
//   if (!user) throw new Error('User not found');
//   const valid = await bcrypt.compare(password, user.password);
//   if (!valid) throw new Error('Invalid password');
//   return { token: jwt.sign({ id: user.id }, SECRET) };
// }

// ❌ Stale comment that doesn't match code
// Returns the total number of enrolled students
function getEnrolledCount(courseId: string): Promise<number> {
  return this.prisma.enrollment.count({
    where: { courseId, status: 'ACTIVE' }, // ❌ Comment didn't mention status filter
  });
}
```

### JSDoc Guidelines

```typescript
// ✅ JSDoc for public API — only when needed
/**
 * Enrolls a user in a course after validating capacity and duplicate enrollment.
 *
 * @param courseId - The unique identifier of the course
 * @param userId - The unique identifier of the user
 * @throws {NotFoundException} If course or user doesn't exist
 * @throws {ConflictException} If user is already enrolled or course is full
 * @returns The created enrollment record
 */
async enrollUser(courseId: string, userId: string): Promise<Enrollment> {
  // ...
}

// ❌ JSDoc that just repeats the code
/** @param id - The id */
/** @returns The user */
async findById(id: string): Promise<User> {
  // ❌ These comments add zero value
}
```

---

## Imports & Module Organization

### Rules

- No unused imports — configure ESLint to enforce.
- Group imports by origin: external → internal → relative.
- Sort imports alphabetically within groups.
- Use barrel files (`index.ts`) for directories.
- Avoid deep relative imports (`../../../shared/...`).
- Prefer path aliases (`@antony/...` or `@/...`).

### Import Order

```typescript
// ✅ Proper import organization

// 1. External / third-party
import { Injectable, NotFoundException } from '@nestjs/common';
import { IsEmail, IsNotEmpty } from 'class-validator';
import { z } from 'zod';

// 2. Internal modules (via path alias)
import { PrismaService } from '@/prisma/prisma.service';
import { EmailService } from '@/email/email.service';
import { UserRole } from '@/types/enums';

// 3. Relative imports (keep to minimum)
import { calculateProgress } from '../utils/progress';

// ❌ Messy imports
import { Injectable } from '@nestjs/common';
import { calculateProgress } from '../../../utils/progress';
import { z } from 'zod';
import { IsEmail } from 'class-validator';
import { PrismaService } from '@/prisma/prisma.service';
import { UserRole } from '@/types/enums';
```

### Barrel File Pattern

```typescript
// ✅ services/index.ts
export { CourseService } from './course.service';
export { EnrollmentService } from './enrollment.service';
export { PaymentService } from './payment.service';

// ✅ Usage
import { CourseService, EnrollmentService } from '@/services';
```

---

## File & Folder Structure

### Module Structure

```
src/
  courses/
    dto/
      create-course.dto.ts
      update-course.dto.ts
      course-response.dto.ts
      query-courses.dto.ts
    entities/
      course.entity.ts
    interfaces/
      course-service.interface.ts
    guards/
      course-owner.guard.ts
    controllers/
      courses.controller.ts
      admin-courses.controller.ts
    services/
      courses.service.ts
      course-progress.service.ts
    tests/
      courses.controller.spec.ts
      courses.service.spec.ts
    courses.module.ts
    index.ts
```

### File Size Limits

| File Type | Max Lines | Notes |
|-----------|-----------|-------|
| Controller | 150 | Only HTTP handling |
| Service | 300 | Business logic |
| DTO | 80 | Validation rules |
| Guard | 60 | Auth/authorization |
| Interceptor | 80 | Cross-cutting |
| Filter | 80 | Error handling |
| Module | 60 | Dependency wiring |
| Entity | 100 | Properties + methods |
| Interface | 40 | Method signatures |

### Consistent File Naming

| Convention | Examples |
|-----------|----------|
| `*.controller.ts` | `users.controller.ts` |
| `*.service.ts` | `users.service.ts` |
| `*.module.ts` | `users.module.ts` |
| `*.guard.ts` | `jwt-auth.guard.ts` |
| `*.interceptor.ts` | `logging.interceptor.ts` |
| `*.filter.ts` | `http-exception.filter.ts` |
| `*.pipe.ts` | `validation.pipe.ts` |
| `*.decorator.ts` | `current-user.decorator.ts` |
| `*.dto.ts` | `create-user.dto.ts` |
| `*.interface.ts` | `user-service.interface.ts` |
| `*.entity.ts` | `user.entity.ts` |
| `*.spec.ts` | `users.service.spec.ts` |
| `*.e2e-spec.ts` | `users.e2e-spec.ts` |

---

## Formatting & Style

### Rules (enforced by Prettier)

- Single quotes, not double.
- Semicolons required.
- 2-space indentation (not tabs).
- Trailing commas in objects and arrays.
- 100-character line width.
- No trailing whitespace.
- Space before function parentheses.
- Spaces inside curly braces.

### TypeScript-Specific

```typescript
// ✅ Preferred patterns

// 1. Explicit return type for public methods
async createUser(dto: CreateUserDto): Promise<UserResponseDto> {
  // ...
}

// 2. const assertions for literal types
const ROLES = ['ADMIN', 'INSTRUCTOR'] as const;

// 3. Satisfies for type narrowing
const config = {
  nodeEnv: 'production',
  port: 3000,
} as const satisfies AppConfig;

// 4. Readonly for immutable state
private readonly cache: ReadonlyMap<string, Course> = new Map();

// 5. Nullish coalescing over ||
const name = user.name ?? 'Anonymous';
const count = options.limit ?? DEFAULT_PAGE_SIZE;

// 6. Optional chaining
const instructorEmail = course?.instructor?.email;

// 7. Discriminated unions for complex state
type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: string };

// ❌ Don't
export async function createUser(dto: CreateUserDto) { // ❌ Missing return type
  return this.prisma.user.create({ data: dto });
}

const value = options.limit || 20; // ❌ || includes empty string, 0
```

### Type vs Interface

```typescript
// ✅ Use interface for object shapes (extensible)
interface User {
  id: string;
  email: string;
}

// ✅ Use type for unions, intersections, primitives, tuples
type Status = 'active' | 'inactive' | 'pending';
type ApiResponse<T> = { data: T; error: null } | { data: null; error: string };
type Point = [number, number];
type UserMap = Map<string, User>;

// ❌ Don't use interface for unions
interface Status { // ❌ Wrong
  value: 'active' | 'inactive';
}
```

---

## Testing Conventions

### Test Structure (AAA Pattern)

```typescript
// ✅ Arrange, Act, Assert
describe('EnrollmentService', () => {
  describe('enrollUser', () => {
    it('should create enrollment when user is not already enrolled', async () => {
      // Arrange
      const userId = 'user-1';
      const courseId = 'course-1';
      const enrollmentData = { courseId, userId, enrolledAt: expect.any(Date) };
      jest.spyOn(prisma.enrollment, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.course, 'findUnique').mockResolvedValue({ maxStudents: 100, _count: { enrollments: 5 } });
      jest.spyOn(prisma.enrollment, 'create').mockResolvedValue(enrollmentData as any);

      // Act
      const result = await service.enrollUser(courseId, userId);

      // Assert
      expect(result).toEqual(enrollmentData);
      expect(prisma.enrollment.create).toHaveBeenCalledWith({
        data: { courseId, userId, enrolledAt: expect.any(Date) },
      });
    });

    it('should throw ConflictException when user is already enrolled', async () => {
      // Arrange
      jest.spyOn(prisma.enrollment, 'findUnique').mockResolvedValue({ id: 'existing' } as any);

      // Act & Assert
      await expect(service.enrollUser('course-1', 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException when course is full', async () => {
      // Arrange
      jest.spyOn(prisma.enrollment, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.course, 'findUnique').mockResolvedValue({
        maxStudents: 10,
        _count: { enrollments: 10 },
      } as any);

      // Act & Assert
      await expect(service.enrollUser('course-1', 'user-1')).rejects.toThrow(ConflictException);
    });
  });
});
```

### Bad Example

```typescript
// ❌ Bad test — tests too many things, no AAA
describe('EnrollmentService', () => {
  it('test enrollment', async () => {
    const result = await service.enrollUser('course-1', 'user-1');
    expect(result).toBeDefined();
    // ❌ Testing multiple scenarios in one test
    const result2 = await service.enrollUser('course-1', 'user-1');
    expect(result2).toBeNull();
    // ❌ No arrange, no clear assertion
  });
});

// ❌ No assertion
it('should work') // ❌ Empty test — dangerous pass

// ❌ Overly specific mocking
it('should call prisma with correct args', async () => {
  const spy = jest.spyOn(prisma.enrollment, 'create');
  await service.enrollUser('course-1', 'user-1');
  expect(spy).toHaveBeenCalledWith({ data: { courseId: 'course-1', userId: 'user-1', enrolledAt: expect.any(Date) } });
  // ❌ Only tests mock interaction, not behavior
});
```

### Test Naming

```typescript
// ✅ Descriptive
it('should throw NotFoundException when course does not exist')
it('should return paginated enrollments when given valid courseId')
it('should send confirmation email on successful enrollment')
it('should not enroll user when payment is pending')

// ❌ Vague
it('should work')
it('test enrollment')
it('check error')
it('validates input')
```

---

## Code Review Checklist

### Readability
- [ ] Can you understand the code without comments?
- [ ] Are variable names descriptive and unambiguous?
- [ ] Are functions under 40 lines?
- [ ] Do functions do one thing?
- [ ] Is nesting kept to 3 levels or fewer?

### Naming
- [ ] Boolean variables use `is`/`has`/`can` prefix?
- [ ] Constants are UPPER_SNAKE_CASE?
- [ ] Classes are PascalCase?
- [ ] Functions are verbs?
- [ ] No single-letter variable names?

### Structure
- [ ] File follows the module structure conventions?
- [ ] Imports are organized and clean?
- [ ] No unused imports?
- [ ] Barrel files used for directory exports?

### Error Handling
- [ ] All error paths are handled?
- [ ] No `catch {}` without logging?
- [ ] HTTP exceptions used appropriately?
- [ ] No `console.log` (Logger used instead)?

### Cleanliness
- [ ] No commented-out code?
- [ ] No magic numbers or strings?
- [ ] No TODOs without an issue reference?
- [ ] No deeply nested ternaries?
- [ ] No `any` types (unless unavoidable)?

### Testing
- [ ] Tests follow AAA pattern?
- [ ] Test names describe expected behavior?
- [ ] No tests that don't test anything?
- [ ] Both positive and negative cases tested?

---

> **Clean code is not optional. Every pull request must meet these standards. Code that is difficult to read or maintain will be rejected.**
