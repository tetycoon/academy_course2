# Design Patterns

> **Purpose**: Catalog the design patterns used in the Antony online course platform, explain when and why to use each, and provide authoritative examples. This document ensures consistent application of patterns and serves as a reference for all developers.

---

## Table of Contents

1. [Module Pattern (NestJS Modules)](#module-pattern-nestjs-modules)
2. [Dependency Injection (NestJS DI)](#dependency-injection-nestjs-di)
3. [Singleton](#singleton)
4. [Strategy](#strategy)
5. [Decorator](#decorator)
6. [Interceptor (Aspect-Oriented)](#interceptor-aspect-oriented)
7. [Observer (Event Emitter)](#observer-event-emitter)
8. [Factory](#factory)
9. [Repository](#repository)
10. [Middleware Pipeline (Chain of Responsibility)](#middleware-pipeline-chain-of-responsibility)
11. [Controller-Service-Repository Layering](#controller-service-repository-layering)
12. [Pattern Selection Guide](#pattern-selection-guide)

---

## Module Pattern (NestJS Modules)

### Intent
Encapsulate related features (controllers, services, providers) into cohesive units with controlled public API.

### When to Use
- Grouping related domain functionality (courses, users, payments).
- Encapsulating third-party integrations.
- Creating reusable feature packages.
- Organizing code by domain boundary.

### Structure

```
courses/
  ├── courses.controller.ts
  ├── courses.service.ts
  ├── courses.module.ts
  ├── dto/
  ├── guards/
  └── tests/
```

### Implementation

```typescript
// ✅ Standard feature module
@Module({
  imports: [
    PrismaModule,
    forwardRef(() => PaymentsModule), // Cross-module dependency
  ],
  controllers: [CoursesController, AdminCoursesController],
  providers: [
    CoursesService,
    CourseProgressService,
    CourseOwnerGuard,
  ],
  exports: [
    CoursesService, // Public API — available to other modules
  ],
})
export class CoursesModule {}

// ✅ Dynamic module with configuration
@Module({})
export class CacheModule {
  static register(options: CacheModuleOptions): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        { provide: 'CACHE_OPTIONS', useValue: options },
        CacheService,
      ],
      exports: [CacheService],
    };
  }
}

// ✅ Global module for shared infrastructure
@Global()
@Module({
  providers: [PrismaService, LoggerService],
  exports: [PrismaService, LoggerService],
})
export class CoreModule {}
```

### Rules

| Rule | Explanation |
|------|-------------|
| One module per domain directory | Each feature folder has exactly one module file |
| Exports are the public API | Only export what other modules should use |
| Use `forwardRef` sparingly | Circular dependencies are a code smell |
| `@Global()` only for true cross-cutting | Database, logging, config |
| Dynamic modules for configurable features | Cache, mail, file storage |

### Anti-Patterns

```typescript
// ❌ God module — everything in one place
@Module({
  imports: [TypeOrmModule, RedisModule, BullModule, MailerModule, ...],
  providers: [/* 20+ providers */],
  exports: [/* 15+ exports */],
  controllers: [/* 10+ controllers */],
})
export class AppModule {}

// ❌ Module with no cohesive domain
@Module({
  providers: [AuthService, CacheService, PdfService, EmailService],
  // ❌ Mixed concerns
})
export class UtilsModule {}
```

---

## Dependency Injection (NestJS DI)

### Intent
Invert control of dependency creation and lifetime — classes request dependencies through their constructor, and the DI container provides them.

### When to Use
- Every service, controller, guard, interceptor, and filter.
- Any class that depends on other classes.
- Configuring different implementations for different environments.
- Testing — swap real implementations with mocks.

### Implementation

```typescript
// ✅ Standard DI via constructor injection
@Injectable()
export class EnrollmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    @Inject('CACHE_SERVICE') private readonly cache: ICacheService,
    private readonly logger: Logger,
  ) {}
}

// ✅ Provider registration (in module)
@Module({
  providers: [
    EnrollmentService,
    {
      provide: 'CACHE_SERVICE',
      useClass: RedisCacheService,
    },
    {
      provide: 'CONFIG',
      useValue: { ttl: 300, prefix: 'app:' },
    },
    {
      provide: 'MAILER',
      useFactory: (config: MailConfig) => new Mailer(config),
      inject: [MailConfig],
    },
    {
      provide: PaymentService,
      useExisting: StripePaymentService, // Alias
    },
  ],
})
export class EnrollmentModule {}

// ✅ Testing with DI
const module = await Test.createTestingModule({
  providers: [
    EnrollmentService,
    { provide: PrismaService, useValue: mockPrisma },
    { provide: 'CACHE_SERVICE', useValue: mockCache },
  ],
}).compile();

const service = module.get(EnrollmentService);
```

### Injection Tokens

| Token Type | Example | When |
|-----------|---------|------|
| Class token | `PrismaService` | Most cases |
| String token | `'CACHE_SERVICE'` | Interface-based DI |
| Symbol token | `const LOGGER = Symbol('LOGGER')` | Avoiding collisions |
| Injection token | `@Inject(forwardRef(() => OtherService))` | Circular dependencies |

### Rules

- Constructor injection only (no property injection).
- One dependency per line in constructor.
- Use interfaces/custom tokens for external services.
- Prefer class tokens for internal services.
- Avoid `@Optional()` unless truly optional.
- Modules should explicitly declare all providers.

### Anti-Patterns

```typescript
// ❌ Service locator anti-pattern
@Injectable()
export class BadService {
  private readonly prisma: PrismaService;

  constructor() {
    // ❌ Manually resolving — breaks testability
    this.prisma = new PrismaService();
  }
}

// ❌ Direct instantiation
const service = new EnrollmentService(); // ❌ Cannot inject mocks

// ❌ Property injection (NestJS supports it but don't use it)
@Injectable()
export class BadService {
  @Inject(PrismaService) // ❌ Property injection
  private readonly prisma: PrismaService;
}
```

---

## Singleton

### Intent
Ensure a class has exactly one instance and provide a global point of access to it.

### When to Use
- Shared infrastructure: database connections, Redis clients, logger.
- Stateless services that are expensive to create.
- Global state that must be consistent (configuration).
- In NestJS, all `@Injectable()` classes are singletons by default within a module.

### Implementation

```typescript
// ✅ NestJS services are singletons by default
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  private static instance: PrismaService;

  // ✅ Optionally enforce singleton externally
  constructor() {
    super();
    if (PrismaService.instance) {
      return PrismaService.instance; // Return existing instance
    }
    PrismaService.instance = this;
  }

  async onModuleInit() {
    await this.$connect();
  }

  // ✅ Graceful shutdown
  async enableShutdownHooks(app: INestApplication) {
    this.$on('beforeExit', async () => {
      await app.close();
    });
  }
}

// ✅ Global module — single instance across app
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

### Singleton Lifetime

```
Application start
  │
  ├─ PrismaService (instantiated once)
  ├─ LoggerService (instantiated once)
  ├─ ConfigService (instantiated once)
  │
  ├─ Request scope (per request)
  │   ├─ Request-scoped service
  │   └─ ...
  │
  └─ Transient (per injection)
      └─ Transient service
```

### Rules

- Default scope is singleton — use it for stateless services.
- Do NOT use singleton for request-scoped data.
- Override scope with `@Injectable({ scope: Scope.REQUEST })` when needed.
- Singletons must be thread-safe (no mutable shared state).
- Test singleton behavior carefully — shared state can cause flaky tests.

### Anti-Patterns

```typescript
// ❌ Singleton with mutable state (not thread-safe)
@Injectable()
export class RequestContextService {
  private currentUser: User; // ❌ Shared mutable state

  setCurrentUser(user: User) {
    this.currentUser = user; // ❌ Will leak between requests
  }

  getCurrentUser(): User {
    return this.currentUser;
  }
}

// ❌ Manual singleton implementation (NestJS does this already)
export class ConfigService {
  private static instance: ConfigService;

  static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }
}
```

---

## Strategy

### Intent
Define a family of algorithms, encapsulate each one, and make them interchangeable. The strategy pattern lets the algorithm vary independently from clients that use it.

### When to Use
- Multiple authentication providers (Google, Facebook, GitHub).
- Multiple payment gateways (Stripe, PayPal, Razorpay).
- Multiple notification channels (Email, SMS, Push).
- Multiple file storage backends (S3, Local, GCS).
- Multiple content delivery methods (Streaming, Download, HLS).

### Implementation

```typescript
// ✅ Strategy interface
export interface PaymentGateway {
  readonly name: string;
  createPayment(amount: number, currency: string): Promise<PaymentIntent>;
  confirmPayment(paymentIntentId: string): Promise<PaymentResult>;
  refundPayment(paymentIntentId: string, amount?: number): Promise<RefundResult>;
}

// ✅ Concrete strategies
@Injectable()
export class StripePaymentGateway implements PaymentGateway {
  readonly name = 'stripe';

  constructor(@Inject('STRIPE_CLIENT') private readonly stripe: Stripe) {}

  async createPayment(amount: number, currency: string): Promise<PaymentIntent> {
    const intent = await this.stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: currency.toLowerCase(),
    });
    return { id: intent.id, clientSecret: intent.client_secret };
  }

  async confirmPayment(paymentIntentId: string): Promise<PaymentResult> {
    const intent = await this.stripe.paymentIntents.retrieve(paymentIntentId);
    return { success: intent.status === 'succeeded', transactionId: intent.id };
  }

  async refundPayment(paymentIntentId: string, amount?: number): Promise<RefundResult> {
    const refund = await this.stripe.refunds.create({
      payment_intent: paymentIntentId,
      amount: amount ? Math.round(amount * 100) : undefined,
    });
    return { success: refund.status === 'succeeded', refundId: refund.id };
  }
}

@Injectable()
export class PayPalPaymentGateway implements PaymentGateway {
  readonly name = 'paypal';

  constructor(@Inject('PAYPAL_CLIENT') private readonly paypal: any) {}

  async createPayment(amount: number, currency: string): Promise<PaymentIntent> {
    const order = await this.paypal.orders.create({
      intent: 'CAPTURE',
      purchase_units: [{ amount: { currency_code: currency, value: amount.toString() } }],
    });
    return { id: order.id, clientSecret: order.id };
  }

  async confirmPayment(orderId: string): Promise<PaymentResult> {
    const capture = await this.paypal.orders.capture(orderId);
    return { success: capture.status === 'COMPLETED', transactionId: capture.id };
  }

  async refundPayment(captureId: string, amount?: number): Promise<RefundResult> {
    const refund = await this.paypal.captures.refund(captureId, {
      amount: amount ? { value: amount.toString(), currency_code: 'USD' } : undefined,
    });
    return { success: refund.status === 'COMPLETED', refundId: refund.id };
  }
}

// ✅ Context — uses strategy without knowing concrete implementation
@Injectable()
export class PaymentService {
  private readonly gateways = new Map<string, PaymentGateway>();

  constructor(@Inject('PAYMENT_GATEWAYS') gateways: PaymentGateway[]) {
    gateways.forEach((g) => this.gateways.set(g.name, g));
  }

  async processPayment(
    provider: string,
    amount: number,
    currency: string,
  ): Promise<PaymentIntent> {
    const gateway = this.gateways.get(provider);
    if (!gateway) {
      throw new BadRequestException(`Unsupported payment provider: ${provider}`);
    }
    return gateway.createPayment(amount, currency);
  }
}

// ✅ Module registration — adding new strategy requires no modification
const paymentGatewayProvider = {
  provide: 'PAYMENT_GATEWAYS',
  useFactory: (...gateways: PaymentGateway[]) => gateways,
  inject: [StripePaymentGateway, PayPalPaymentGateway],
};

@Module({
  providers: [PaymentService, StripePaymentGateway, PayPalPaymentGateway, paymentGatewayProvider],
  exports: [PaymentService],
})
export class PaymentsModule {}
```

### When NOT to Use Strategy

- Only one implementation exists (single concrete class).
- Algorithms are not interchangeable (different signatures).
- Performance is critical and virtual dispatch is a concern.
- Strategy count will always be 1-2 (use conditional instead).

---

## Decorator

### Intent
Attach additional responsibilities or metadata to objects or functions dynamically. Decorators provide a flexible alternative to subclassing for extending functionality.

### When to Use
- Marking routes as public (`@Public()`).
- Assigning role requirements (`@Roles('ADMIN')`).
- Extracting current user (`@CurrentUser()`).
- Adding metadata to handlers.
- Validating parameters.

### Implementation

```typescript
// ✅ Custom decorator — marking routes as public
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

// Usage
@Controller('auth')
export class AuthController {
  @Public() // ✅ Skips JWT authentication
  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
}

// ✅ Custom decorator — role-based access
export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

// ✅ Custom decorator — extract current user
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (data: keyof User | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as User;
    return data ? user?.[data] : user;
  },
);

// Usage
@Controller('profile')
export class ProfileController {
  @Get()
  async getProfile(@CurrentUser() user: User) {
    return this.profileService.getProfile(user.id);
  }

  @Get('email')
  async getEmail(@CurrentUser('email') email: string) {
    return { email };
  }
}

// ✅ Combined decorators
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  @Get('users')
  @Roles('ADMIN')
  async getUsers() {
    return this.adminService.getUsers();
  }
}
```

### Decorator Types in NestJS

| Decorator | Purpose | Example |
|-----------|---------|---------|
| `@Controller()` | Define route prefix | `@Controller('courses')` |
| `@Get()`, `@Post()`, etc. | HTTP method routing | `@Get(':id')` |
| `@Injectable()` | Mark DI provider | `@Injectable()` |
| `@Module()` | Define module | `@Module({})` |
| `@UseGuards()` | Apply guards | `@UseGuards(JwtAuthGuard)` |
| `@UseInterceptors()` | Apply interceptors | `@UseInterceptors(LoggingInterceptor)` |
| `@UsePipes()` | Apply pipes | `@UsePipes(ValidationPipe)` |
| `@UseFilters()` | Apply filters | `@UseFilters(HttpExceptionFilter)` |
| `@SetMetadata()` | Attach metadata | `@SetMetadata('key', value)` |
| `@Param()`, `@Query()`, `@Body()` | Extract request parts | `@Body() dto: CreateDto` |
| `createParamDecorator()` | Custom param decorator | `@CurrentUser()` |

### Custom Decorator Rules

- Name clearly indicates what the decorator does (`@Roles`, not `@Auth`).
- Keep decorator logic minimal — delegate to guards/interceptors.
- Use `SetMetadata` with a unique key (prefix to avoid collisions).
- Param decorators should be pure — no side effects.
- Test decorators in isolation.

### Anti-Patterns

```typescript
// ❌ Decorator with business logic
export function ValidateAccess() {
  return function (target: any, key: string, descriptor: PropertyDescriptor) {
    const original = descriptor.value;
    descriptor.value = async function (...args: any[]) {
      // ❌ Decorator should not contain business logic
      const user = args[0];
      const course = await this.courseService.findById(args[1]);
      if (!course.isPublished || !user.isActive) {
        throw new ForbiddenException();
      }
      return original.apply(this, args);
    };
  };
}
// ✅ Correct approach: use Guard or Interceptor instead
```

---

## Interceptor (Aspect-Oriented)

### Intent
Intercept incoming requests and outgoing responses to add cross-cutting behavior without modifying controller logic.

### When to Use
- Response transformation (wrapping in standard envelope).
- Logging request/response data.
- Timing request execution.
- Caching responses.
- Transaction management.
- Setting response headers.

### Implementation

```typescript
// ✅ TransformInterceptor — wraps all responses in standard format
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data) => ({
        success: true,
        data,
        timestamp: new Date().toISOString(),
        path: context.switchToHttp().getRequest().url,
      })),
    );
  }
}

// Standard response format:
// {
//   "success": true,
//   "data": { ... },
//   "timestamp": "2024-01-01T00:00:00.000Z",
//   "path": "/api/courses"
// }

// ✅ LoggingInterceptor — logs request/response timing
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: Logger) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: (data) => {
          const duration = Date.now() - startTime;
          this.logger.log(`${method} ${url} ${duration}ms`, context.getClass().name);
        },
        error: (error) => {
          const duration = Date.now() - startTime;
          this.logger.error(`${method} ${url} ${duration}ms - ${error.message}`, error.stack);
        },
      }),
    );
  }
}

// ✅ CacheInterceptor — simple in-memory cache
@Injectable()
export class CacheInterceptor implements NestInterceptor {
  private readonly cache = new Map<string, { data: any; expiresAt: number }>();

  constructor(private readonly config: CacheConfig) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const key = `${request.method}:${request.url}`;

    // Return cached response if valid
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return of(cached.data);
    }

    return next.handle().pipe(
      tap((data) => {
        this.cache.set(key, { data, expiresAt: Date.now() + this.config.ttlMs });
      }),
    );
  }
}
```

### Interceptor Order

```typescript
// Interceptors execute in declaration order (outer to inner):
@UseInterceptors(LoggingInterceptor, CacheInterceptor, TransformInterceptor)
@Controller('courses')
export class CoursesController {}

// Execution flow:
// 1. LoggingInterceptor (before)
// 2. CacheInterceptor (before)
// 3. TransformInterceptor (before)
// 4. Controller method
// 5. TransformInterceptor (after) — transforms response
// 6. CacheInterceptor (after) — caches response
// 7. LoggingInterceptor (after) — logs timing
```

### Rules

- Interceptors for cross-cutting concerns only.
- Don't put business logic in interceptors.
- Keep interceptors stateless (or use request-scoped).
- One interceptor = one concern.
- Document ordering dependencies.

---

## Observer (Event Emitter)

### Intent
Define a one-to-many dependency between objects so that when one object changes state, all its dependents are notified and updated automatically.

### When to Use
- Cross-module communication without tight coupling.
- Notification systems (email, SMS, push).
- Audit logging.
- Analytics events.
- Side effects after domain operations.
- Event-driven workflows.

### Implementation

```typescript
// ✅ Define events
export class UserEnrolledEvent {
  constructor(
    public readonly userId: string,
    public readonly courseId: string,
    public readonly enrolledAt: Date,
  ) {}
}

export class PaymentCompletedEvent {
  constructor(
    public readonly userId: string,
    public readonly amount: number,
    public readonly transactionId: string,
  ) {}
}

export class CoursePublishedEvent {
  constructor(
    public readonly courseId: string,
    public readonly publishedAt: Date,
  ) {}
}

// ✅ Event emitter service (wrapping NestJS EventEmitter2)
@Injectable()
export class EventService {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  emit(event: object): void {
    this.eventEmitter.emit(event.constructor.name, event);
  }

  async emitAsync(event: object): Promise<void> {
    await this.eventEmitter.emitAsync(event.constructor.name, event);
  }
}

// ✅ Publisher — emits events after domain operations
@Injectable()
export class EnrollmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventService: EventService,
  ) {}

  async enrollUser(courseId: string, userId: string): Promise<Enrollment> {
    const enrollment = await this.prisma.enrollment.create({
      data: { courseId, userId, enrolledAt: new Date() },
    });

    // ✅ Publish event — listeners handle side effects
    this.eventService.emit(new UserEnrolledEvent(userId, courseId, enrollment.enrolledAt));
    return enrollment;
  }
}

// ✅ Listener — handles side effects in separate module
@Injectable()
export class EnrollmentListener {
  constructor(
    private readonly emailService: EmailService,
    private readonly analyticsService: AnalyticsService,
    private readonly logger: Logger,
  ) {
    // Register handlers
    this.eventService.eventEmitter.on(UserEnrolledEvent.name, (event: UserEnrolledEvent) => {
      this.handleUserEnrolled(event).catch((err) => this.logger.error('Enrollment handler failed', err));
    });
  }

  private async handleUserEnrolled(event: UserEnrolledEvent): Promise<void> {
    await Promise.all([
      this.emailService.sendEnrollmentConfirmation(event.userId, event.courseId),
      this.analyticsService.trackEnrollment(event.userId, event.courseId),
    ]);
    this.logger.log(`Processed enrollment event for user ${event.userId}`);
  }
}

// ✅ Another listener — completely decoupled
@Injectable()
export class EnrollmentAuditListener {
  constructor(
    private readonly auditService: AuditService,
    private readonly eventService: EventService,
  ) {
    this.eventService.eventEmitter.on(UserEnrolledEvent.name, (event: UserEnrolledEvent) => {
      this.auditService.log('USER_ENROLLED', {
        userId: event.userId,
        courseId: event.courseId,
        timestamp: event.enrolledAt,
      });
    });
  }
}
```

### Event Naming Convention

```
{Entity}{Action}Event
```

| Event | Publisher | Listeners |
|-------|-----------|-----------|
| `UserRegisteredEvent` | AuthService | EmailService (welcome), AnalyticsService |
| `UserEnrolledEvent` | EnrollmentService | EmailService, AnalyticsService, AuditService |
| `PaymentCompletedEvent` | PaymentService | EmailService (receipt), CourseService (access) |
| `CoursePublishedEvent` | CourseService | SearchService (index), NotificationService |
| `LessonCompletedEvent` | ProgressService | AnalyticsService, BadgeService |

### Rules

- Events are past-tense nouns: `UserEnrolledEvent`, not `EnrollUserEvent`.
- Keep event payloads small — only identifiers and relevant data.
- Do NOT put sensitive data in events (passwords, tokens).
- Listeners should be idempotent (safe to replay).
- Handle listener failures gracefully — don't crash the publisher.
- Use `emitAsync` for critical side effects that must complete.
- Use `emit` for fire-and-forget side effects.

### Anti-Patterns

```typescript
// ❌ Tight coupling via direct service calls
@Injectable()
export class EnrollmentService {
  constructor(
    private readonly emailService: EmailService,  // ❌ Direct dependency
    private readonly analyticsService: AnalyticsService, // ❌ Direct dependency
    private readonly auditService: AuditService, // ❌ Direct dependency
    private readonly badgeService: BadgeService, // ❌ Direct dependency
  ) {}

  async enrollUser(courseId: string, userId: string): Promise<void> {
    const enrollment = await this.prisma.enrollment.create({ ... });

    // ❌ Direct calls — EnrollmentService knows about all side effects
    await this.emailService.sendEnrollmentConfirmation(userId, courseId);
    await this.analyticsService.trackEnrollment(userId, courseId);
    await this.auditService.log('USER_ENROLLED', { userId, courseId });
    await this.badgeService.checkAndAward(userId, courseId);

    return enrollment;
  }
}
// ✅ Use events instead — EnrollmentService only does enrollment
```

---

## Factory

### Intent
Define an interface for creating an object, but let subclasses/implementations decide which class to instantiate. The Factory method lets a class defer instantiation to subclasses.

### When to Use
- Creating DTOs from entities.
- Creating complex objects with multiple steps.
- Creating objects where the concrete type depends on runtime data.
- Creating test data.

### Implementation

```typescript
// ✅ Simple factory — creating DTOs from entities
export class UserDtoFactory {
  static toResponseDto(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  static toProfileDto(user: User): UserProfileDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      enrolledCourses: user._count?.enrollments ?? 0,
      completedCourses: user._count?.completedLessons ?? 0,
    };
  }

  static toAdminDto(user: User): UserAdminDto {
    return {
      ...this.toResponseDto(user),
      lastLoginAt: user.lastLoginAt,
      loginCount: user.loginCount,
      isVerified: user.isVerified,
      notes: user.adminNotes,
    };
  }
}

// ✅ Factory with runtime type decision
export class NotificationFactory {
  static create(type: NotificationType, payload: NotificationPayload): Notification {
    switch (type) {
      case 'email':
        return new EmailNotification(payload.to, payload.subject, payload.body);
      case 'sms':
        return new SmsNotification(payload.phone, payload.message);
      case 'push':
        return new PushNotification(payload.deviceToken, payload.title, payload.body);
      default:
        throw new BadRequestException(`Unknown notification type: ${type}`);
    }
  }
}

// ✅ Test data factory
export class CourseTestFactory {
  static create(overrides: Partial<CourseCreateInput> = {}): CourseCreateInput {
    return {
      title: 'Test Course',
      description: 'A test course description',
      price: 0,
      isPublished: false,
      categoryId: 'category-1',
      instructorId: 'instructor-1',
      ...overrides,
    };
  }

  static createMany(count: number, overrides: Partial<CourseCreateInput> = {}): CourseCreateInput[] {
    return Array.from({ length: count }, (_, i) =>
      this.create({ title: `Test Course ${i + 1}`, ...overrides }),
    );
  }
}
```

### Factory vs Constructor

| Aspect | Factory | Constructor |
|--------|---------|-------------|
| Naming | Descriptive (`fromEntity`, `toDto`) | Same as class |
| Complexity | Handles complex creation | Simple creation |
| Reuse | Can be shared | One per call |
| Testability | Easy to mock | Harder to mock |
| Return type | Can vary by input | Always same type |

### Anti-Patterns

```typescript
// ❌ Factory with business logic
export class InvoiceFactory {
  static createFromOrder(order: Order): Invoice {
    const invoice = new Invoice();
    invoice.items = order.items;

    // ❌ Business logic should be in service
    let discount = 0;
    if (order.coupon) {
      discount = order.total * 0.1; // ❌ Magic number, business rule
    }
    if (order.user.isPremium) {
      discount += order.total * 0.05; // ❌ Another business rule
    }

    invoice.total = order.total - discount;
    invoice.discount = discount;
    return invoice;
  }
}
```

---

## Repository

### Intent
Mediate between the domain and data mapping layers, acting like an in-memory collection of domain objects.

### When to Use
- Encapsulating database query logic.
- Abstracting the data access layer.
- Providing a collection-like interface for aggregates.
- Centralizing Prisma query logic.

### Implementation

```typescript
// ✅ Repository wrapping Prisma operations
@Injectable()
export class CourseRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string, includeLessons = false): Promise<Course | null> {
    return this.prisma.course.findUnique({
      where: { id },
      include: includeLessons ? { sections: { include: { lessons: true } } } : undefined,
    });
  }

  async findAll(query: CourseQueryDto): Promise<PaginatedResult<Course>> {
    const where = this.buildWhereClause(query);
    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { [query.sortBy ?? 'createdAt']: query.sortOrder ?? 'desc' },
        include: { instructor: { select: { id: true, name: true } } },
      }),
      this.prisma.course.count({ where }),
    ]);
    return { data: courses, total, page: query.page, limit: query.limit };
  }

  async findByCategory(categoryId: string, limit = 10): Promise<Course[]> {
    return this.prisma.course.findMany({
      where: { categoryId, isPublished: true },
      take: limit,
      orderBy: { enrollmentCount: 'desc' },
    });
  }

  async update(id: string, data: Prisma.CourseUpdateInput): Promise<Course> {
    return this.prisma.course.update({ where: { id }, data });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.course.delete({ where: { id } });
  }

  async countByInstructor(instructorId: string): Promise<number> {
    return this.prisma.course.count({ where: { instructorId } });
  }

  private buildWhereClause(query: CourseQueryDto): Prisma.CourseWhereInput {
    const where: Prisma.CourseWhereInput = {};
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.isPublished !== undefined) where.isPublished = query.isPublished;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.minPrice || query.maxPrice) {
      where.price = {};
      if (query.minPrice) where.price.gte = query.minPrice;
      if (query.maxPrice) where.price.lte = query.maxPrice;
    }
    return where;
  }
}
```

### Repository vs Direct Prisma Access

| Aspect | Repository | Direct Prisma |
|--------|-----------|---------------|
| Query complexity | Encapsulated in methods | Spread across services |
| Reusability | High (shared query logic) | Low (duplicated queries) |
| Testability | Mock the repository | Mock Prisma everywhere |
| Domain language | `findPublishedCourses()` | `findMany({ where: { isPublished: true } })` |
| Changes | One place to update | Multiple services |

### Rules

- Repository methods use domain language, not database language.
- Each aggregate root gets its own repository.
- Repository returns domain entities, not Prisma models.
- Query building (where, orderBy) stays inside the repository.
- Transactions belong in the service layer, not the repository.

---

## Middleware Pipeline (Chain of Responsibility)

### Intent
Avoid coupling the sender of a request to its receiver by giving more than one object a chance to handle the request. Chain the receiving objects and pass the request along the chain until an object handles it.

### When to Use
- Request processing pipeline in NestJS.
- Guards (authentication, authorization).
- Interceptors (logging, transformation, caching).
- Pipes (validation, transformation).
- Exception filters (error handling).

### NestJS Request Pipeline

```
Incoming Request
     │
     ▼
┌──────────────────┐
│  Middleware       │  Global middleware (cors, compression, helmet)
└────────┬─────────┘
         ▼
┌──────────────────┐
│  Guards           │  Auth checks, role verification
└────────┬─────────┘
         ▼
┌──────────────────┐
│  Interceptors     │  Request logging, timing, caching
└────────┬─────────┘
         ▼
┌──────────────────┐
│  Pipes            │  Validation, transformation
└────────┬─────────┘
         ▼
┌──────────────────┐
│  Controller       │  Route handler
└────────┬─────────┘
         ▼
┌──────────────────┐
│  Interceptors     │  Response transformation
└────────┬─────────┘
         ▼
┌──────────────────┐
│  Exception Filter │  Error handling (if error occurred)
└──────────────────┘
         ▼
   Outgoing Response
```

### Implementation

```typescript
// ✅ Guard — authorization check
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles) return true;

    const { user } = context.switchToHttp().getRequest();
    return requiredRoles.some((role) => user.roles?.includes(role));
  }
}

// ✅ Pipe — validation
@Injectable()
export class CustomValidationPipe implements PipeTransform {
  transform(value: any, metadata: ArgumentMetadata): any {
    if (metadata.metatype && !this.validateMetaType(value, metadata.metatype)) {
      throw new BadRequestException('Validation failed');
    }
    return value;
  }

  private validateMetaType(value: any, metatype: any): boolean {
    // Custom validation logic
    return true;
  }
}

// ✅ Exception Filter — error handling
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const message = exception instanceof HttpException ? exception.message : 'Internal server error';

    if (status === 500) {
      this.logger.error('Unhandled exception', exception instanceof Error ? exception.stack : String(exception));
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
    });
  }
}

// ✅ Chaining guards, interceptors, pipes
@Controller('courses')
@UseGuards(JwtAuthGuard)
@UseInterceptors(TransformInterceptor)
export class CoursesController {
  @Post()
  @Roles('INSTRUCTOR', 'ADMIN')
  @UsePipes(ValidationPipe)
  async create(@Body() dto: CreateCourseDto) {
    return this.coursesService.create(dto);
  }
}
```

### Chain Rules

- Keep each link in the chain focused on one concern.
- Guards never modify the request — they only allow/deny.
- Interceptors can modify both request and response.
- Pipes transform or validate — they should not throw authorization errors.
- Exception filters are the last resort — catch and format.
- Document the chain order when interceptor ordering matters.

---

## Controller-Service-Repository Layering

### Intent
Separate concerns into three distinct layers where each layer has a specific responsibility and communicates only with the layer below.

### Structure

```
Controller ─────► Service ─────► Repository ─────► Database
   │                │                │
   │ HTTP           │ Business       │ Data
   │ Routing        │ Logic          │ Access
   │ Validation     │ Orchestration  │ Queries
   │ Response       │ Transactions   │ Raw DB
```

### Responsibility Breakdown

| Layer | Responsibilities | Dependencies |
|-------|-----------------|--------------|
| **Controller** | Parse request, call service, return response | Service only |
| **Service** | Business rules, orchestration, transactions, validation | Repository, other services |
| **Repository** | Database queries, pagination, filtering | PrismaService |

### Implementation

```typescript
// ✅ Controller layer
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  async findAll(@Query() query: CourseQueryDto): Promise<PaginatedResponse<CourseDto>> {
    return this.coursesService.findAll(query);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CourseDetailDto> {
    return this.coursesService.findById(id);
  }

  @Post()
  async create(@Body(new ValidationPipe()) dto: CreateCourseDto): Promise<CourseDto> {
    return this.coursesService.create(dto);
  }
}

// ✅ Service layer
@Injectable()
export class CoursesService {
  constructor(
    private readonly courseRepository: CourseRepository,
    private readonly enrollmentService: EnrollmentService,
    private readonly eventService: EventService,
  ) {}

  async findAll(query: CourseQueryDto): Promise<PaginatedResponse<CourseDto>> {
    const result = await this.courseRepository.findAll(query);
    return PaginatedResponse.from(result, CourseDto.fromEntity);
  }

  async findById(id: string): Promise<CourseDetailDto> {
    const course = await this.courseRepository.findById(id, true);
    if (!course) throw new NotFoundException(`Course ${id} not found`);
    return CourseDetailDto.fromEntity(course);
  }

  async create(dto: CreateCourseDto): Promise<CourseDto> {
    const course = await this.courseRepository.create(dto);
    this.eventService.emit(new CourseCreatedEvent(course));
    return CourseDto.fromEntity(course);
  }

  async publishCourse(courseId: string, userId: string): Promise<CourseDto> {
    const course = await this.courseRepository.findById(courseId);
    if (!course) throw new NotFoundException();

    if (course.instructorId !== userId) {
      throw new ForbiddenException('Only the instructor can publish');
    }

    const published = await this.courseRepository.update(courseId, { isPublished: true });
    this.eventService.emit(new CoursePublishedEvent(courseId, new Date()));
    return CourseDto.fromEntity(published);
  }
}

// ✅ Repository layer
@Injectable()
export class CourseRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: CourseQueryDto): Promise<{ data: Course[]; total: number }> {
    const where = this.buildWhereQuery(query);
    const [data, total] = await Promise.all([
      this.prisma.course.findMany({ where, skip: query.skip, take: query.limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.course.count({ where }),
    ]);
    return { data, total };
  }

  async create(dto: CreateCourseDto): Promise<Course> {
    return this.prisma.course.create({ data: dto });
  }

  async update(id: string, data: Partial<Course>): Promise<Course> {
    return this.prisma.course.update({ where: { id }, data });
  }

  private buildWhereQuery(query: CourseQueryDto): Prisma.CourseWhereInput {
    // Query building logic
    return {};
  }
}
```

### Layer Communication Rules

| Rule | Explanation |
|------|-------------|
| Controller → Service only | Never call repository from controller |
| Service → Repository and other services | Service orchestrates |
| Service → Controller | Never (inversion) |
| Repository → PrismaService only | Never call other repositories |
| Same layer calls are allowed | Service can call another service |
| Never skip layers | Controller → Repository is forbidden |

### Anti-Patterns

```typescript
// ❌ Controller skipping service layer
@Controller('courses')
export class CoursesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll() {
    // ❌ Controller should not access database directly
    return this.prisma.course.findMany();
  }
}

// ❌ Service calling another service's repository
@Injectable()
export class EnrollmentService {
  constructor(
    // ❌ Should use CourseService, not CourseRepository
    private readonly courseRepository: CourseRepository,
  ) {}

  async enroll(courseId: string, userId: string) {
    const course = await this.courseRepository.findById(courseId);
    // ❌ EnrollmentService shouldn't know about CourseRepository
  }
}

// ❌ Repository with business logic
@Injectable()
export class CourseRepository {
  async enrollStudent(courseId: string, userId: string) {
    // ❌ Business logic in repository
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course.isPublished) throw new Error('Cannot enroll in unpublished course');
    if (course.price > 0) {
      // ❌ Payment logic doesn't belong here
    }
  }
}
```

---

## Pattern Selection Guide

### Decision Matrix

| Problem | Pattern | Reason |
|---------|---------|--------|
| Organization of features | Module | Domain grouping, encapsulation |
| Managing dependencies | DI Container | Inversion of control, testability |
| Shared infrastructure | Singleton | Single database connection, config |
| Multiple interchangeable algorithms | Strategy | Auth providers, payment gateways |
| Adding metadata/capabilities | Decorator | `@Public()`, `@Roles()`, `@CurrentUser()` |
| Cross-cutting concerns | Interceptor | Logging, transformation, caching |
| Decoupled side effects | Observer (Event) | Email, audit, analytics |
| Complex object creation | Factory | DTO creation, test data |
| Data access abstraction | Repository | Encapsulated queries, domain language |
| Request processing pipeline | Chain of Resp. | Guards, pipes, filters |
| Separation of concerns | Controller-Service-Repo | Standard 3-layer architecture |

### Pattern Interaction

```
Module ──► Controller ──► Service ──► Repository ──► PrismaService (Singleton)
                  │             │
              Decorator     Observer
              @Roles()      EventEmitter
              @Public()
              @CurrentUser()
                  │
              Interceptor
              LoggingInterceptor
              TransformInterceptor
                  │
              Guards
              JwtAuthGuard
              RolesGuard
                  │
              Pipes
              ValidationPipe
```

### Anti-Pattern Warning Signs

| Symptom | Likely Missing Pattern |
|---------|----------------------|
| Service with 15+ dependencies | Observer pattern (decouple side effects) |
| Massive switch/if-else on type | Strategy pattern |
| Controller with complex query logic | Repository pattern |
| Duplicated DTO creation code | Factory pattern |
| Tightly coupled modules | Observer pattern |
| Business logic in decorator | Guard/Interceptor pattern |
| Direct `new` calls in services | DI Container |
| Feature directory with 50+ files | Module pattern (split) |

---

> **Patterns are tools, not rules. Apply them when they solve a real problem. Over-engineering with patterns is as harmful as not using them at all. When in doubt, start simple and introduce patterns as complexity demands them.**
