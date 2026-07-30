# SOLID + DRY Principles

> **Purpose**: Ensure maintainable, scalable, and reusable code across the Antony online course platform. These principles are the foundation of our architecture and must be followed in every module, service, component, and utility.

---

## Table of Contents

1. [S — Single Responsibility Principle (SRP)](#s--single-responsibility-principle-srp)
2. [O — Open/Closed Principle (OCP)](#o--openclosed-principle-ocp)
3. [L — Liskov Substitution Principle (LSP)](#l--liskov-substitution-principle-lsp)
4. [I — Interface Segregation Principle (ISP)](#i--interface-segregation-principle-isp)
5. [D — Dependency Inversion Principle (DIP)](#d--dependency-inversion-principle-dip)
6. [DRY — Don't Repeat Yourself](#dry--dont-repeat-yourself)
7. [KISS — Keep It Simple, Stupid](#kiss--keep-it-simple-stupid)
8. [YAGNI — You Ain't Gonna Need It](#yagni--you-aint-gonna-need-it)
9. [Enforcement & Code Review Checklist](#enforcement--code-review-checklist)

---

## S — Single Responsibility Principle (SRP)

> **A class should have one, and only one, reason to change.**

### Rules

| Layer | Responsibility | Forbidden Responsibility |
|-------|---------------|------------------------|
| **Controller** | Handle HTTP requests/responses, route validation | Business logic, database calls |
| **Service** | Business logic, orchestration | HTTP serialization, direct response handling |
| **Repository / PrismaService** | Data access, query building | Business decisions, validation |
| **DTO / Validation** | Input validation, type safety | Business logic, data transformation |
| **Guard** | Authorization checks | Business logic, data fetching |
| **Interceptor** | Cross-cutting concerns (logging, transformation) | Business logic |
| **Filter** | Error handling, response formatting | Business decisions |
| **Module** | Dependency wiring, feature grouping | All of the above |

### Good Example

```typescript
// ✅ Controller: ONLY handles HTTP
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<UserResponseDto> {
    const user = await this.usersService.findById(id);
    return this.usersService.toResponseDto(user);
  }
}

// ✅ Service: ONLY handles business logic
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }

  toResponseDto(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }
}

// ✅ DTO: ONLY handles validation
export class CreateUserDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password: string;

  @IsString()
  @IsOptional()
  name?: string;
}

// ✅ Guard: ONLY handles auth
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err: any, user: any): any {
    if (err || !user) {
      throw err || new UnauthorizedException();
    }
    return user;
  }
}
```

### Bad Example

```typescript
// ❌ Controller doing business logic
@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':id')
  async findOne(@Param('id') id: string) {
    // ❌ Controller should NOT call prisma directly
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      return { statusCode: 404, message: 'User not found' };
    }
    // ❌ Controller should not format response manually
    return {
      id: user.id,
      email: user.email,
      name: user.name,
    };
  }
}

// ❌ Service handling HTTP concerns
@Injectable()
export class UsersService {
  async findById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    // ❌ Service should not throw HTTP exceptions
    if (!user) {
      throw new NotFoundException();
    }
    // ❌ Service should not handle HTTP headers
    return { data: user, status: 'success' };
  }
}
```

### Enforcement Checklist

- [ ] Does the class have more than one reason to change?
- [ ] Can you describe the class responsibility in one sentence?
- [ ] Are there mixed concerns (HTTP + business logic + data access)?
- [ ] Does the method name reflect exactly what it does?

---

## O — Open/Closed Principle (OCP)

> **Software entities should be open for extension, but closed for modification.**

### Rules

- Use NestJS module system to extend functionality without modifying existing code.
- Prefer strategy pattern for varying behaviors.
- Use dependency injection to provide alternative implementations.
- Never modify a working class to add new behavior — extend or compose instead.
- Use inheritance, interfaces, or composition to achieve extensibility.

### Good Example

```typescript
// ✅ Open for extension via strategy pattern
export interface AuthProvider {
  readonly name: string;
  authenticate(token: string): Promise<AuthUser>;
  validate(payload: AuthUser): Promise<boolean>;
}

@Injectable()
export class GoogleAuthProvider implements AuthProvider {
  readonly name = 'google';

  async authenticate(token: string): Promise<AuthUser> {
    return this.googleClient.verifyIdToken(token);
  }

  async validate(payload: AuthUser): Promise<boolean> {
    return !!payload.email;
  }
}

@Injectable()
export class FacebookAuthProvider implements AuthProvider {
  readonly name = 'facebook';

  async authenticate(token: string): Promise<AuthUser> {
    return this.fbClient.validateToken(token);
  }

  async validate(payload: AuthUser): Promise<boolean> {
    return payload.emailVerified === true;
  }
}

// ✅ AuthService is closed for modification, open for extension
@Injectable()
export class AuthService {
  private readonly providers = new Map<string, AuthProvider>();

  constructor(@Inject(AUTH_PROVIDERS) providers: AuthProvider[]) {
    providers.forEach((p) => this.providers.set(p.name, p));
  }

  async authenticate(providerName: string, token: string): Promise<AuthUser> {
    const provider = this.providers.get(providerName);
    if (!provider) {
      throw new UnauthorizedException(`Unknown auth provider: ${providerName}`);
    }
    return provider.authenticate(token);
  }
}

// ✅ Adding a new provider: create class, register in module — no modification needed
// auth.module.ts
const authProviders: Provider[] = [
  GoogleAuthProvider,
  FacebookAuthProvider,
  {
    provide: AUTH_PROVIDERS,
    useFactory: (...providers: AuthProvider[]) => providers,
    inject: [GoogleAuthProvider, FacebookAuthProvider],
  },
];
```

### Bad Example

```typescript
// ❌ Closed for extension — requires modification to add new provider
@Injectable()
export class AuthService {
  async authenticate(provider: string, token: string): Promise<AuthUser> {
    if (provider === 'google') {
      // ❌ Modifying this method for each new provider violates OCP
      const user = await this.googleAuth(token);
      return user;
    } else if (provider === 'facebook') {
      const user = await this.facebookAuth(token);
      return user;
    }
    // ❌ Adding a new provider means editing this file
    throw new UnauthorizedException('Unknown provider');
  }
}
```

### Extension Patterns

| Pattern | Use Case | Example |
|---------|----------|---------|
| **Strategy** | Multiple algorithms or behaviors | Auth providers, payment gateways |
| **Decorator** | Adding responsibilities dynamically | Guards, interceptors |
| **Template Method** | Skeleton with overridable steps | Report generation, data import |
| **Observer** | Event-driven extensions | Notification system |
| **Module Configuration** | Feature toggles via config | `forRootAsync`, `register` |

---

## L — Liskov Substitution Principle (LSP)

> **Derived types must be completely substitutable for their base types.**

### Rules

- Subtypes must preserve the behavior of their base type.
- Preconditions cannot be strengthened in subtypes.
- Postconditions cannot be weakened in subtypes.
- Invariants must be preserved.
- TypeScript interfaces should be designed so all implementations are interchangeable.
- Never throw unexpected exception types in overridden methods.

### Good Example

```typescript
// ✅ All guards are substitutable for CanActivate
interface CanActivate {
  canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean>;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    return !!request.user;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.get<string[]>('roles', context.getHandler());
    if (!requiredRoles) return true;
    const { user } = context.switchToHttp().getRequest();
    return requiredRoles.some((role) => user.roles?.includes(role));
  }
}

// ✅ Both guards can be used interchangeably as CanActivate
// No consumer needs to know which guard is active

// ✅ Controller using guards — any CanActivate implementation works
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin')
export class AdminController {}
```

### Bad Example

```typescript
// ❌ Strengthening preconditions
@Injectable()
export class StrictGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    // ❌ Requires specific request type unknown to base contract
    if (!(context.switchToHttp().getRequest() instanceof FastifyRequest)) {
      throw new Error('Only Fastify supported');
    }
    return true;
  }
}

// ❌ Weakening postconditions
@Injectable()
export class LazyGuard implements CanActivate {
  canActivate(_context: ExecutionContext): boolean {
    // ❌ Sometimes returns undefined instead of boolean
    if (Math.random() > 0.5) return true;
    // ❌ Missing return — falsy but not intentional
  }
}

// ❌ Throwing unexpected exception types
@Injectable()
export class BrokenGuard implements CanActivate {
  canActivate(_context: ExecutionContext): boolean {
    throw new TypeError('Unexpected type');
  }
}
```

### LSP Violation Detection

| Violation | Symptom | Fix |
|-----------|---------|-----|
| Strengthened preconditions | Guard fails for valid requests | Accept all valid ExecutionContexts |
| Weakened postconditions | Guard returns unexpected types | Strict return type enforcement |
| New exceptions | Consumer crash | Match base type exception contract |
| Side effects | State changes not in base contract | Remove side effects |
| Invariant violation | Broke parent constraints | Preserve invariants |

---

## I — Interface Segregation Principle (ISP)

> **Clients should not be forced to depend on interfaces they do not use.**

### Rules

- Create focused, single-purpose interfaces.
- Split large interfaces into smaller, specific ones.
- DTOs should be specific to each operation (Create vs Update).
- A service interface should only expose methods its consumers need.
- Avoid "fat" interfaces with many optional properties.
- Prefer many small interfaces over one large interface.

### Good Example

```typescript
// ✅ Segregated DTOs — each consumer gets exactly what it needs
export class CreateUserDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password: string;

  @IsString()
  @IsOptional()
  name?: string;
}

export class UpdateUserDto {
  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  name?: string;
}

export class UserResponseDto {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

// ✅ Segregated service interfaces
export interface IUserReader {
  findById(id: string): Promise<UserResponseDto>;
  findAll(pagination: PaginationDto): Promise<PaginatedResult<UserResponseDto>>;
}

export interface IUserWriter {
  create(dto: CreateUserDto): Promise<UserResponseDto>;
  update(id: string, dto: UpdateUserDto): Promise<UserResponseDto>;
  delete(id: string): Promise<void>;
}

// ✅ A consumer that only reads users doesn't depend on write methods
@Injectable()
export class UserProfileController {
  constructor(private readonly userReader: IUserReader) {}
}

// ✅ Focused guard interfaces
export interface IRoleCheck {
  hasRole(user: User, role: string): boolean;
}

export interface IPermissionCheck {
  hasPermission(user: User, permission: string): boolean;
}
```

### Bad Example

```typescript
// ❌ Fat interface — forces all consumers to depend on methods they don't use
export interface IUserService {
  create(dto: CreateUserDto): Promise<User>;
  update(id: string, dto: UpdateUserDto): Promise<User>;
  delete(id: string): Promise<void>;
  findById(id: string): Promise<User | null>;
  findAll(query: any): Promise<User[]>;
  activate(id: string): Promise<void>;
  deactivate(id: string): Promise<void>;
  sendVerificationEmail(id: string): Promise<void>;
  exportCsv(): Promise<Buffer>;
  importCsv(file: Express.Multer.File): Promise<void>;
  // ❌ A read-only consumer must depend on all of these
}

// ❌ Giant DTO — every field optional, no clear boundaries
export class UserDto {
  @IsOptional()
  id?: string;
  @IsOptional()
  email?: string;
  @IsOptional()
  password?: string;
  @IsOptional()
  name?: string;
  @IsOptional()
  role?: string;
  @IsOptional()
  isActive?: boolean;
  @IsOptional()
  createdAt?: Date;
  @IsOptional()
  updatedAt?: Date;
  // ❌ Consumer can't tell which fields are needed for which operation
}
```

### Interface Size Guidelines

| Scenario | Max Properties | Split When |
|----------|---------------|------------|
| DTO | 5-7 fields | Different operations need different fields |
| Service | 5-6 methods | Read vs Write consumers differ |
| Repository | 6-8 methods | Query vs Command concerns diverge |
| Config | 8-10 options | Configuration domains differ |
| Guard | 1-2 methods | Multiple authorization concerns |

---

## D — Dependency Inversion Principle (DIP)

> **Depend on abstractions, not on concretions.**

### Rules

- High-level modules should not depend on low-level modules. Both should depend on abstractions.
- Abstractions should not depend on details. Details should depend on abstractions.
- Use NestJS dependency injection to inject abstractions.
- Services should depend on `PrismaService` interface, not on concrete PrismaClient.
- Controllers should depend on service interfaces, not service implementations.
- Use `@Inject()` decorator with custom tokens for external dependencies.
- Avoid `new` keyword for complex dependencies — use DI container.

### Good Example

```typescript
// ✅ Abstraction (interface)
export interface ICacheService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttl?: number): Promise<void>;
  delete(key: string): Promise<void>;
}

// ✅ Low-level detail depends on abstraction
@Injectable()
export class RedisCacheService implements ICacheService {
  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async get<T>(key: string): Promise<T | null> {
    const value = await this.redis.get(key);
    return value ? JSON.parse(value) : null;
  }

  async set<T>(key: string, value: T, ttl = 300): Promise<void> {
    await this.redis.set(key, JSON.stringify(value), 'EX', ttl);
  }

  async delete(key: string): Promise<void> {
    await this.redis.del(key);
  }
}

// ✅ High-level module depends on abstraction
@Injectable()
export class CourseService {
  constructor(
    private readonly prisma: PrismaService, // Abstraction
    @Inject('ICacheService') private readonly cache: ICacheService, // Abstraction
    @Inject('ILogger') private readonly logger: ILogger, // Abstraction
  ) {}

  async getCourses(): Promise<Course[]> {
    const cached = await this.cache.get<Course[]>('courses:all');
    if (cached) return cached;

    const courses = await this.prisma.course.findMany();
    await this.cache.set('courses:all', courses, 600);
    return courses;
  }
}

// ✅ Module wires concretions to abstractions
@Module({
  providers: [
    CourseService,
    { provide: 'ICacheService', useClass: RedisCacheService },
    { provide: 'ILogger', useClass: AppLogger },
  ],
})
export class CourseModule {}
```

### Bad Example

```typescript
// ❌ High-level module depends on low-level detail directly
@Injectable()
export class CourseService {
  private redis: Redis; // ❌ Direct dependency on Redis class

  constructor() {
    // ❌ Using 'new' — hard coupling, untestable
    this.redis = new Redis({ host: 'localhost', port: 6379 });
  }

  async getCourses(): Promise<Course[]> {
    const cached = await this.redis.get('courses:all'); // ❌ Coupled to Redis
    if (cached) return JSON.parse(cached);

    // ❌ Direct Prisma dependency
    const courses = await prisma.course.findMany();
    return courses;
  }
}

// ❌ No abstraction for external service
@Injectable()
export class PaymentService {
  constructor(private readonly stripe: Stripe) {} // ❌ Depends on concrete Stripe SDK

  async charge(amount: number, token: string) {
    return this.stripe.charges.create({ amount, source: token });
  }
}

// ❌ Controller depending on concrete service (not interface)
@Injectable()
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {} // ❌ Not using interface
}
```

### DI Pattern Guidelines

| Scenario | Approach | Token |
|----------|----------|-------|
| External client (Redis, Stripe) | Interface + provider factory | `'REDIS_CLIENT'`, `'STRIPE_CLIENT'` |
| Configurable service | Interface + dynamic provider | `'ICacheService'` |
| Multiple implementations | `@Inject()` with custom token | `'IEmailService'` |
| Testing | Override provider in TestModule | Same token |

---

## DRY — Don't Repeat Yourself

> **Every piece of knowledge must have a single, unambiguous, authoritative representation within a system.**

### Rules

- Business logic lives in **ONE** place — the service layer.
- Shared types belong in the `@antony/types` package (or `shared/types`).
- Shared UI components belong in the `@antony/ui` package (or `shared/ui`).
- Shared configuration belongs in the `@antony/config` package (or `shared/config`).
- Repetitive frontend patterns must be extracted into reusable hooks.
- Do **NOT** duplicate: validation rules, API call logic, type definitions, utility functions, configuration values.

### What Never to Duplicate

| Artifact | Single Location | Why |
|----------|----------------|-----|
| User type definition | `@antony/types/src/user.ts` | Used in frontend, backend, tests |
| API client | `shared/api/client.ts` | Centralized base URL, auth, error handling |
| Validation decorators | `shared/decorators/validation.ts` | Consistent validation everywhere |
| Date formatting | `shared/utils/date.ts` | One format standard across app |
| Error codes | `shared/constants/errors.ts` | Frontend and backend use same codes |
| Enum values | `@antony/types/src/enums.ts` | Single source of truth |
| Configuration keys | `@antony/config/src/keys.ts` | No string duplication |
| Pagination logic | `shared/utils/pagination.ts` | Consistent skip/take/count |
| Auth header logic | `shared/utils/auth.ts` | All API calls use same token logic |
| i18n translations | `shared/i18n/` | One translation file per language |

### Good Example

```typescript
// ✅ Single source of truth for user types
// packages/types/src/user.ts
export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export enum UserRole {
  STUDENT = 'STUDENT',
  INSTRUCTOR = 'INSTRUCTOR',
  ADMIN = 'ADMIN',
}

// ✅ Shared validation (used by both frontend and backend)
// shared/decorators/validation.ts
import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';

export function IsPassword(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isPassword',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: string): boolean {
          return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(value);
        },
        defaultMessage(): string {
          return 'Password must have uppercase, lowercase, number, and special character';
        },
      },
    });
  };
}

// ✅ Reusable hook for data fetching
// shared/hooks/useApi.ts
export function useApi<T>(endpoint: string, options?: ApiOptions) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const result = await apiClient.get<T>(endpoint, options);
        setData(result);
      } catch (err) {
        setError(parseApiError(err));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [endpoint]);

  return { data, loading, error, refetch };
}
```

### Bad Example

```typescript
// ❌ Duplicated user type across files
// backend/src/users/types.ts
export interface BackendUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

// frontend/src/types/user.ts
export interface FrontendUser {
  id: string;
  email: string;
  name: string;
  role: string;
}
// ❌ Now needs manual sync — will drift

// ❌ Duplicated validation
// backend/src/auth/dto/login.dto.ts
export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;
}

// frontend/src/validators/login.ts
export const validateLogin = (email: string, password: string): string[] => {
  const errors: string[] = [];
  if (!email.includes('@')) errors.push('Invalid email');
  if (password.length < 8) errors.push('Password too short');
  return errors;
};
// ❌ Validation rules duplicated — one will inevitably lag

// ❌ Duplicated API call logic
// backend/src/analytics/analytics.service.ts
async getAnalytics(): Promise<Analytics> {
  const response = await fetch('http://localhost:3000/api/courses');
  const courses = await response.json();
  // ...
}

// backend/src/reports/reports.service.ts
async getReportData(): Promise<any> {
  const response = await fetch('http://localhost:3000/api/courses');
  const courses = await response.json();
  // ...
}
// ❌ API fetching logic duplicated — errors propagate twice
```

### Refactoring Duplication

| Duplication Type | Refactor To | Effort |
|-----------------|-------------|--------|
| Identical code blocks | Shared utility function | Low |
| Similar but not identical | Parameterized function | Medium |
| Same logic, different layers | Service extraction | Medium |
| Same types across packages | Shared types package | High (one-time) |
| Same UI patterns | Shared component library | Medium |
| Same config values | Config module | Low |
| Same validation | Shared decorators | Medium |

---

## KISS — Keep It Simple, Stupid

> **Most systems work best if they are kept simple rather than made complex.**

### Rules

- Solve the problem at hand, not every possible future problem.
- If a solution feels complex, it probably is — step back and simplify.
- Break down complex functions into smaller, focused ones.
- Prefer flat structures over deep nesting.
- Use early returns to reduce indentation.
- Choose readability over cleverness.
- Avoid premature abstraction.
- Prefer libraries over custom implementations for standard problems.

### Good Example

```typescript
// ✅ Simple, readable function
function calculateCourseProgress(user: User, course: Course): number {
  const totalLessons = course.sections.reduce((sum, s) => sum + s.lessons.length, 0);
  if (totalLessons === 0) return 0;

  const completedLessons = user.progress.filter((p) => p.completed).length;
  return Math.round((completedLessons / totalLessons) * 100);
}

// ✅ Early returns for clarity
function canAccessCourse(user: User, course: Course): boolean {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'INSTRUCTOR' && course.instructorId === user.id) return true;
  if (course.isPublished && user.enrollments.includes(course.id)) return true;
  return false;
}

// ✅ Simple error handling
async function enrollUser(userId: string, courseId: string): Promise<void> {
  const user = await this.usersService.findById(userId);
  if (!user) throw new NotFoundException('User not found');

  const course = await this.coursesService.findById(courseId);
  if (!course) throw new NotFoundException('Course not found');

  if (user.enrollments.includes(courseId)) {
    throw new ConflictException('Already enrolled');
  }

  if (course.price > 0 && !user.hasPaid(courseId)) {
    throw new BadRequestException('Payment required');
  }

  await this.enrollmentsService.create(userId, courseId);
}
```

### Bad Example

```typescript
// ❌ Overly complex
function calculateCourseProgress(user: User, course: Course): number {
  // ❌ Unnecessary generics, streams, and complexity
  return course.sections
    .flatMap((section) => section.lessons)
    .reduce((acc, lesson, _, arr) => {
      const progress = user.progress.find((p) => p.lessonId === lesson.id);
      return acc + (progress?.completed ? 1 / arr.length : 0);
    }, 0) * 100;
}

// ❌ Deep nesting — hard to follow
async function enrollUser(userId: string, courseId: string): Promise<void> {
  try {
    const user = await this.usersService.findById(userId);
    if (user) {
      const course = await this.coursesService.findById(courseId);
      if (course) {
        if (!user.enrollments.includes(courseId)) {
          if (course.price > 0) {
            if (user.hasPaid(courseId)) {
              await this.enrollmentsService.create(userId, courseId);
            } else {
              throw new BadRequestException('Payment required');
            }
          } else {
            await this.enrollmentsService.create(userId, courseId);
          }
        } else {
          throw new ConflictException('Already enrolled');
        }
      } else {
        throw new NotFoundException('Course not found');
      }
    } else {
      throw new NotFoundException('User not found');
    }
  } catch (error) {
    throw error;
  }
}
// ❌ Yet another footgun — unnecessary try-catch rethrow
```

### Complexity Checklist

- [ ] Function more than 40 lines? Split it.
- [ ] More than 3 levels of nesting? Flatten with early returns.
- [ ] More than 3 parameters? Use an options object.
- [ ] Can you explain the function in one sentence?
- [ ] Are there unnecessary abstractions or indirections?
- [ ] Does the code use patterns that add complexity without benefit?

---

## YAGNI — You Ain't Gonna Need It

> **Always implement things when you actually need them, never when you merely foresee that you might need them.**

### Rules

- Don't add functionality until it's required.
- No speculative generics or abstractions.
- No unused imports, variables, or parameters.
- No commented-out code.
- No "future-proofing" without a concrete requirement.
- No prematurely optimized code.
- Delete dead code immediately.
- Remove unused dependencies from `package.json`.

### Good Example

```typescript
// ✅ Only the methods needed right now
export class UserService {
  async findById(id: string): Promise<User> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async create(dto: CreateUserDto): Promise<User> {
    return this.prisma.user.create({ data: dto });
  }
  // ❌ No "exportUsers", "importUsers", "mergeUsers" — not needed yet
}

// ✅ Simple implementation — no speculative generics
function paginate<T>(items: T[], page: number, limit: number): PaginatedResult<T> {
  const start = (page - 1) * limit;
  return {
    data: items.slice(start, start + limit),
    total: items.length,
    page,
    limit,
  };
}
```

### Bad Example

```typescript
// ❌ Speculative generic — "might need this later"
export interface IRepository<T extends Identifiable, Q extends QueryParams, R extends ResponseFormatter> {
  findOne(query: Q): Promise<T | null>;
  findAll(query: Q): Promise<R>;
  create(data: Partial<T>): Promise<T>;
  update(id: string, data: Partial<T>): Promise<T>;
  delete(id: string): Promise<void>;
  export(format: ExportFormat): Promise<Buffer>;
  import(data: Buffer, format: ImportFormat): Promise<number>;
  stream(query: Q): AsyncIterable<T>;
  watch(id: string): Observable<T>;
  history(id: string): Promise<AuditLog[]>;
  restore(id: string, version: number): Promise<T>;
}

// ❌ Unused imports left in code
import { Observable, from, of } from 'rxjs'; // ❌ Only 'of' is used
import { map, filter, switchMap, catchError, tap } from 'rxjs/operators'; // ❌ All unused

// ❌ Commented-out dead code
// async function oldLoginMethod() {
//   // Old implementation before we migrated to JWT
//   // Keeping this just in case we need to roll back
// }

// ❌ Guessing future requirements
export class CourseService {
  // ❌ "We might need multi-language support someday"
  private translations: Map<string, Map<string, string>> = new Map();

  // ❌ "Maybe we'll support blockchain certificates"
  async mintCertificateNft(userId: string, courseId: string): Promise<string> {
    throw new Error('Not implemented yet');
  }
}
```

### YAGNI Violation Detection

| Violation | Sign | Action |
|-----------|------|--------|
| Unused import | Linter warning | Remove immediately |
| Dead code | Commented-out blocks | Delete — git has history |
| Speculative generics | Overly parameterized types | Simplify to concrete types |
| Unused parameters | Parameters never read | Remove them |
| Future-proofing | Comments like "might need" | Delete the code |
| Premature optimization | Complex caching with no perf data | Simplify, measure later |
| Unused dependencies | In `package.json`, never imported | Remove |

---

## Enforcement & Code Review Checklist

### Automated Checks

- [ ] ESLint configured with `@typescript-eslint/no-unused-vars` as error
- [ ] ESLint configured with `no-duplicate-imports` rule
- [ ] Prettier formatting enforced
- [ ] TypeScript strict mode enabled
- [ ] Import lint rules (`import/no-unused-modules`)

### Manual Code Review Checklist

#### SRP
- [ ] Does each class have one clear responsibility?
- [ ] Are controllers free of business logic?
- [ ] Are services free of HTTP concerns?
- [ ] Do DTOs only handle validation?

#### OCP
- [ ] Can new behavior be added without modifying existing code?
- [ ] Are strategies used for varying behavior?
- [ ] Is the module system used for extension?

#### LSP
- [ ] Do all implementations of an interface behave consistently?
- [ ] Are preconditions/postconditions consistent across implementations?
- [ ] No unexpected exception types in overrides?

#### ISP
- [ ] Are interfaces small and focused?
- [ ] Do consumers only depend on what they use?
- [ ] Are DTOs specific to their operation?

#### DIP
- [ ] Do high-level modules depend on abstractions?
- [ ] Is NestJS DI used for dependency management?
- [ ] No `new` for complex dependencies?

#### DRY
- [ ] Is business logic in one place?
- [ ] Are shared types in a shared package?
- [ ] No duplicated validation, API calls, or config?

#### KISS
- [ ] Is the solution the simplest possible?
- [ ] Are functions under 40 lines?
- [ ] No unnecessary abstraction?

#### YAGNI
- [ ] No unused imports or variables?
- [ ] No speculative code?
- [ ] All code serves a current requirement?

---

> **These principles are not optional. Every pull request must adhere to SOLID, DRY, KISS, and YAGNI. Code that violates these principles will be rejected.**
