# Error Handling Strategy

> **Purpose**: Define a comprehensive, consistent error handling strategy for the Antony online course platform. Errors are inevitable — how we handle them determines application reliability, debuggability, and user trust. Every layer must handle errors according to these rules.

---

## Table of Contents

1. [Error Handling Philosophy](#error-handling-philosophy)
2. [Error Response Format](#error-response-format)
3. [Global Exception Filter](#global-exception-filter)
4. [Prisma Exception Filter](#prisma-exception-filter)
5. [HTTP Exception Filter](#http-exception-filter)
6. [Service-Level Error Handling](#service-level-error-handling)
7. [Validation Errors](#validation-errors)
8. [Logging Strategy](#logging-strategy)
9. [Error Status Code Reference](#error-status-code-reference)
10. [Graceful Degradation](#graceful-degradation)
11. [Frontend Error Handling](#frontend-error-handling)
12. [Error Handling Checklist](#error-handling-checklist)

---

## Error Handling Philosophy

### Core Tenets

1. **Never trust user input** — validate everything at every boundary.
2. **Never trust external services** — assume Redis, Stripe, email services can fail.
3. **Never crash the process** — catch and handle gracefully.
4. **Never leak internals** — no stack traces in production responses.
5. **Never swallow errors silently** — log every error at an appropriate level.
6. **Fail fast** — detect errors as early as possible.
7. **Provide actionable messages** — tell the user what they can do to fix it.

### Error Handling Layers

`
User Input
    |
    v
+----------------------+
|  DTO Validation       |  class-validator, custom pipes
|  (400 Bad Request)    |
+----------------------+
    |
    v
+----------------------+
|  Guard                |  Authentication/Authorization
|  (401/403)            |
+----------------------+
    |
    v
+----------------------+
|  Controller           |  Param validation, routing errors
|  (400/404)            |
+----------------------+
    |
    v
+----------------------+
|  Service              |  Business logic errors
|  (404/409/422/403)    |  Throw HTTP exceptions
+----------------------+
    |
    v
+----------------------+
|  Repository           |  Database errors
|  (500)                |  Let Prisma exceptions propagate
+----------------------+
    |
    v
+----------------------+
|  Exception Filters    |  Catch and format all errors
|  (Standard response)  |
+----------------------+
`

---

## Error Response Format

### Standard Error Response

`	ypescript
interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  error?: string;
  details?: ValidationError[];
  timestamp: string;
  path: string;
  requestId?: string;
}

interface ValidationError {
  field: string;
  constraints: string[];
  value?: any;
}
`

### Success vs Error Response

`json
{
  "success": true,
  "data": {},
  "timestamp": "2024-01-01T00:00:00.000Z",
  "path": "/api/courses"
}

{
  "success": false,
  "statusCode": 404,
  "message": "Course with id abc-123 not found",
  "error": "Not Found",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "path": "/api/courses/abc-123",
  "requestId": "req-456"
}

{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": [
    { "field": "email", "constraints": ["email must be a valid email address"], "value": "not-an-email" },
    { "field": "password", "constraints": ["password must be at least 8 characters"], "value": "short" }
  ],
  "timestamp": "2024-01-01T00:00:00.000Z",
  "path": "/api/auth/register"
}
`

---

## Global Exception Filter

Catches all unhandled exceptions and returns a consistent error response.

`	ypescript
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly logger: Logger,
    @Inject(REQUEST) private readonly request: Request,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let statusCode = 500;
    let message = 'Internal server error';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exResponse = exception.getResponse();
      message = typeof exResponse === 'string'
        ? exResponse
        : (exResponse as any).message ?? exception.message;
      error = exception.name.replace('Exception', '');
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      statusCode = this.mapPrismaError(exception);
      message = this.getPrismaErrorMessage(exception);
      error = 'Database Error';
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      statusCode = 400;
      message = 'Invalid database query';
      error = 'Validation Error';
    }

    if (statusCode >= 500) {
      this.logger.error(
        '[' + req.method + '] ' + req.url + ' - ' + statusCode + ' - ' + message,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(
        '[' + req.method + '] ' + req.url + ' - ' + statusCode + ' - ' + message,
      );
    }

    response.status(statusCode).json({
      success: false,
      statusCode,
      message,
      ...(error && { error }),
      timestamp: new Date().toISOString(),
      path: req.url,
      requestId: req['requestId'],
    });
  }

  private mapPrismaError(error: Prisma.PrismaClientKnownRequestError): number {
    switch (error.code) {
      case 'P2002': return 409;
      case 'P2025': return 404;
      case 'P2003': return 400;
      case 'P2014': return 400;
      case 'P2016': return 400;
      default: return 500;
    }
  }

  private getPrismaErrorMessage(error: Prisma.PrismaClientKnownRequestError): string {
    switch (error.code) {
      case 'P2002':
        const target = (error.meta?.target as string[])?.join(', ') ?? 'field';
        return 'A record with this ' + target + ' already exists';
      case 'P2025':
        return 'Record not found';
      case 'P2003':
        return 'Referenced record does not exist';
      default:
        return 'Database operation failed';
    }
  }
}
`

---

## Prisma Exception Filter

Handles Prisma-specific database errors with user-friendly messages.

`	ypescript
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const { statusCode, message } = this.handlePrismaError(exception);

    this.logger.warn(
      '[PrismaError] ' + exception.code + ' - ' + request.method + ' ' + request.url + ': ' + message,
    );

    response.status(statusCode).json({
      success: false,
      statusCode,
      message,
      error: 'Database Error',
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }

  private handlePrismaError(error: Prisma.PrismaClientKnownRequestError): { statusCode: number; message: string } {
    switch (error.code) {
      case 'P2000': return { statusCode: 400, message: 'Value too long for column' };
      case 'P2001': return { statusCode: 404, message: 'Record does not exist' };
      case 'P2002': {
        const fields = (error.meta?.target as string[])?.join(', ') ?? 'unknown';
        return { statusCode: 409, message: 'A record with the same ' + fields + ' already exists' };
      }
      case 'P2003': {
        const field = (error.meta?.field_name as string) ?? 'unknown';
        return { statusCode: 400, message: 'Invalid reference: ' + field };
      }
      case 'P2004': return { statusCode: 409, message: 'Constraint violation on the database' };
      case 'P2005': return { statusCode: 400, message: 'Invalid value stored in database' };
      case 'P2006': return { statusCode: 400, message: 'Provided value is not valid for this field' };
      case 'P2007': return { statusCode: 400, message: 'Database validation error' };
      case 'P2008': return { statusCode: 500, message: 'Query execution error' };
      case 'P2009': return { statusCode: 500, message: 'Query validation error' };
      case 'P2010': return { statusCode: 500, message: 'Raw query execution failed' };
      case 'P2011': return { statusCode: 400, message: 'Null constraint violation' };
      case 'P2012': return { statusCode: 400, message: 'Missing required value' };
      case 'P2013': return { statusCode: 400, message: 'Missing required argument' };
      case 'P2014': {
        const relation = (error.meta?.relation_name as string) ?? 'unknown';
        return { statusCode: 400, message: 'Required relation ' + relation + ' is missing' };
      }
      case 'P2015': return { statusCode: 404, message: 'Related record not found' };
      case 'P2016': return { statusCode: 400, message: 'Query interpretation error' };
      case 'P2017': return { statusCode: 400, message: 'Parent record not connected' };
      case 'P2018': return { statusCode: 404, message: 'Required connected record not found' };
      case 'P2019': return { statusCode: 400, message: 'Input error: wrong type' };
      case 'P2020': return { statusCode: 400, message: 'Value out of range' };
      case 'P2021': return { statusCode: 500, message: 'Table does not exist in the database' };
      case 'P2022': return { statusCode: 500, message: 'Column does not exist in the database' };
      case 'P2023': return { statusCode: 500, message: 'Inconsistent column data' };
      case 'P2024': return { statusCode: 504, message: 'Database connection timeout' };
      case 'P2025': {
        const cause = (error.meta?.cause as string) ?? 'record';
        return { statusCode: 404, message: 'Operation failed because ' + cause + ' was not found' };
      }
      case 'P2026': return { statusCode: 500, message: 'Unsupported database feature' };
      case 'P2027': return { statusCode: 500, message: 'Multiple database errors occurred' };
      default: return { statusCode: 500, message: 'Unexpected database error' };
    }
  }
}
`

---

## HTTP Exception Filter

Handles known HTTP exceptions thrown by the application.

`	ypescript
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const statusCode = exception.getStatus();
    const exceptionResponse = exception.getResponse();
    let message = exception.message;
    let error: string | undefined;

    if (typeof exceptionResponse === 'object') {
      message = (exceptionResponse as any).message ?? message;
      error = (exceptionResponse as any).error ?? undefined;
    }

    if (statusCode >= 500) {
      this.logger.error('[' + request.method + '] ' + request.url + ' - ' + statusCode, exception.stack);
    } else if (statusCode >= 400) {
      this.logger.warn('[' + request.method + '] ' + request.url + ' - ' + statusCode + ' - ' + message);
    }

    response.status(statusCode).json({
      success: false,
      statusCode,
      message: Array.isArray(message) ? message.join('; ') : message,
      ...(error && { error }),
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
`

---

## Service-Level Error Handling

### Error Handling Rules for Services

| Situation | Action | Exception |
|-----------|--------|-----------|
| Entity not found | Throw NotFoundException | NotFoundException |
| Duplicate resource | Throw ConflictException | ConflictException |
| Invalid input/business rule | Throw BadRequestException | BadRequestException |
| Missing permissions | Throw ForbiddenException | ForbiddenException |
| Not authenticated | Throw UnauthorizedException | UnauthorizedException |
| Unprocessable business state | Throw UnprocessableEntityException | UnprocessableEntityException |
| External service failure | Log, throw InternalServerErrorException | InternalServerErrorException |
| Database unexpected error | Log, throw InternalServerErrorException | InternalServerErrorException |

### Good Example

`	ypescript
@Injectable()
export class CourseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: Logger,
  ) {}

  async findById(id: string): Promise<Course> {
    try {
      const course = await this.prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw new NotFoundException('Course with id ' + id + ' not found');
      }
      return course;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('Failed to fetch course ' + id, error instanceof Error ? error.stack : error);
      throw new InternalServerErrorException('Failed to retrieve course');
    }
  }

  async create(dto: CreateCourseDto, userId: string): Promise<Course> {
    try {
      const existing = await this.prisma.course.findFirst({
        where: { title: dto.title, instructorId: userId },
      });
      if (existing) {
        throw new ConflictException('You already have a course with this title');
      }
      const course = await this.prisma.course.create({
        data: { ...dto, instructorId: userId },
      });
      this.logger.log('Course created: ' + course.id + ' by user ' + userId);
      return course;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A course with this slug already exists');
      }
      this.logger.error('Failed to create course', error instanceof Error ? error.stack : error);
      throw new InternalServerErrorException('Failed to create course');
    }
  }
}
`

### Bad Example

`	ypescript
// Returning error objects instead of throwing
async findById(id: string): Promise<Course | { error: string }> {
  try {
    return await this.prisma.course.findUnique({ where: { id } });
  } catch (error) {
    return { error: 'Database error' };
  }
}

// Returning null instead of throwing
async findById(id: string): Promise<Course | null> {
  const course = await this.prisma.course.findUnique({ where: { id } });
  if (!course) return null;
  return course;
}

// Swallowing errors silently
async findById(id: string): Promise<Course> {
  try {
    return await this.prisma.course.findUnique({ where: { id } });
  } catch (error) {
    // Swallowed
  }
  return null!;
}

// Double logging
async findById(id: string): Promise<Course> {
  try {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) {
      this.logger.warn('Course not found: ' + id);
      throw new NotFoundException('Course not found');
    }
    return course;
  } catch (error) {
    this.logger.error('Error: ' + error);
    throw error;
  }
}

// console.log in production
catch (error) {
  console.log('Error:', error);
}
`

---

## Validation Errors

### DTO Validation

`	ypescript
import { IsEmail, IsNotEmpty, MinLength, MaxLength, IsOptional, IsString, Matches } from 'class-validator';

export class CreateUserDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(128, { message: 'Password must not exceed 128 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/, {
    message: 'Password must contain uppercase, lowercase, number, and special character',
  })
  password: string;

  @IsString()
  @IsOptional()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(100, { message: 'Name must not exceed 100 characters' })
  name?: string;
}
`

### Global ValidationPipe Configuration

`	ypescript
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: true },
    }),
  );
  await app.listen(3000);
}
`

---

## Logging Strategy

### Log Levels

| Level | When | Example |
|-------|------|---------|
| error | System is broken or data is corrupted | Database connection failed, payment failed, unexpected exception |
| warn | Something unexpected but recoverable | Validation failed, rate limit near threshold, deprecated API used |
| log | Normal application events | User registered, course created, payment completed |
| erbose | Detailed operational information | Cache hit/miss, query timing, request params |
| debug | Development-only information | SQL queries, state transitions |

### Logging Rules

`	ypescript
// GOOD — structured logging at service boundaries
@Injectable()
export class PaymentService {
  constructor(private readonly logger: Logger) {}

  async processPayment(orderId: string, amount: number): Promise<PaymentResult> {
    this.logger.log('Processing payment for order ' + orderId + ', amount ' + amount);
    try {
      const result = await this.stripeClient.charges.create({
        amount: Math.round(amount * 100),
        currency: 'usd',
        metadata: { orderId },
      });
      this.logger.log('Payment succeeded for order ' + orderId + ': ' + result.id);
      return { success: true, transactionId: result.id };
    } catch (error) {
      this.logger.error('Payment failed for order ' + orderId + ': ' + error.message, error.stack);
      throw new InternalServerErrorException('Payment processing failed');
    }
  }
}

// BAD — console.log in production
catch (error) {
  console.log('Error:', error);
}

// BAD — logging sensitive data
this.logger.log('User password: ' + password);
this.logger.log('Credit card: ' + cardNumber);

// BAD — logging without context
this.logger.error('Something went wrong');
`

---

## Error Status Code Reference

### Complete Status Code Guide

| Code | Name | When to Use | Example |
|------|------|-------------|---------|
| 400 | Bad Request | Invalid input, missing fields, validation failure | Email format invalid, password too short |
| 401 | Unauthorized | Missing or invalid authentication token | No JWT token provided, expired token |
| 403 | Forbidden | Authenticated but lacks permission | Student trying to access admin endpoints |
| 404 | Not Found | Resource does not exist | Course id not found, user not found |
| 409 | Conflict | Resource already exists or state conflict | Duplicate email, already enrolled |
| 422 | Unprocessable Entity | Business rule violation | Course is full, payment declined |
| 429 | Too Many Requests | Rate limit exceeded | Too many login attempts |
| 500 | Internal Server Error | Unexpected server failure | Database connection lost, unhandled error |
| 502 | Bad Gateway | Upstream service failed | Redis unavailable, Stripe API down |
| 503 | Service Unavailable | Server temporarily overloaded | During deployment, maintenance |
| 504 | Gateway Timeout | Upstream service timed out | External API timeout |

### Mapping Business Errors to Status Codes

`	ypescript
// 400 — Bad Request: client error
throw new BadRequestException('Course title is required');

// 401 — Unauthorized: authentication failure
throw new UnauthorizedException('Invalid credentials');

// 403 — Forbidden: authorization failure
throw new ForbiddenException('You do not have permission to publish courses');

// 404 — Not Found: resource missing
throw new NotFoundException('Course with id ' + id + ' not found');

// 409 — Conflict: state conflict
throw new ConflictException('A user with this email already exists');

// 422 — Unprocessable Entity: business rule
throw new UnprocessableEntityException('Course has reached maximum capacity');

// BAD — inappropriate status codes
throw new NotFoundException('Invalid password');
throw new BadRequestException('User not found');
throw new UnauthorizedException('Course is full');
`

---

## Graceful Degradation

### External Service Failures

`	ypescript
@Injectable()
export class CacheService {
  constructor(
    @Inject('REDIS_CLIENT') private readonly redis: Redis | null,
    private readonly logger: Logger,
  ) {}

  async get<T>(key: string): Promise<T | null> {
    if (!this.redis) {
      this.logger.warn('Redis not available, skipping cache read');
      return null;
    }
    try {
      const value = await this.redis.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      this.logger.error('Cache read failed for key ' + key, error);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttl = 300): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.setex(key, ttl, JSON.stringify(value));
    } catch (error) {
      this.logger.error('Cache write failed for key ' + key, error);
    }
  }
}

@Injectable()
export class EmailService {
  constructor(private readonly logger: Logger) {}

  async sendWelcomeEmail(userId: string, email: string): Promise<void> {
    try {
      await this.emailClient.send({ to: email, template: 'welcome', data: { userId } });
    } catch (error) {
      this.logger.error('Failed to send welcome email to ' + email, error);
      await this.emailQueue.add({ userId, email, type: 'welcome' });
    }
  }
}

// BAD — crashing when external service fails
async sendWelcomeEmail(userId: string, email: string): Promise<void> {
  await this.emailClient.send({ to: email, template: 'welcome' });
}
`

---

## Frontend Error Handling

### API Error Interceptor

`	ypescript
const apiClient = axios.create({ baseURL: '/api' });

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    if (!error.response) {
      showToast({ type: 'error', message: 'Network error. Please check your connection.' });
      return Promise.reject(error);
    }

    const { status, data } = error.response;

    switch (status) {
      case 401:
        authStore.clearSession();
        window.location.href = '/login?expired=true';
        break;
      case 403:
        showToast({ type: 'error', message: 'You do not have permission to perform this action.' });
        break;
      case 404:
        showToast({ type: 'error', message: data.message || 'Resource not found.' });
        break;
      case 409:
        showToast({ type: 'warning', message: data.message || 'This action conflicts with existing data.' });
        break;
      case 422:
        showToast({ type: 'error', message: data.message || 'Unable to process your request.' });
        break;
      case 429:
        showToast({ type: 'warning', message: 'Too many requests. Please slow down.' });
        break;
      case 500:
      case 502:
      case 503:
        showToast({ type: 'error', message: 'Server error. Please try again later.' });
        break;
      default:
        showToast({ type: 'error', message: data.message || 'An unexpected error occurred.' });
    }

    return Promise.reject(error);
  },
);
`

### Error Boundary Component

`	ypescript
import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode; onError?: (error: Error, errorInfo: ErrorInfo) => void },
  ErrorBoundaryState
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Component error:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="error-boundary">
          <h2>Something went wrong</h2>
          <p>Please refresh the page or try again later.</p>
          <button onClick={() => this.setState({ hasError: false, error: null })}>Try Again</button>
        </div>
      );
    }
    return this.props.children;
  }
}
`

---

## Error Handling Checklist

### Backend Checklist

- [ ] Global exception filter registered and catches all exceptions?
- [ ] Prisma exception filter handles all P-code errors with user-friendly messages?
- [ ] HTTP exception filter standardizes error responses?
- [ ] All service methods wrap business logic in try-catch?
- [ ] HTTP exceptions thrown from services (not error objects)?
- [ ] Validation pipe configured with whitelist and forbidNonWhitelisted?
- [ ] DTOs have appropriate validation decorators?
- [ ] Logging at every error boundary?
- [ ] No console.log anywhere in production code?
- [ ] No sensitive data logged (passwords, tokens, PII)?
- [ ] Graceful degradation for Redis, email, external APIs?
- [ ] Stack traces never sent in production responses?
- [ ] Appropriate HTTP status codes used everywhere?
- [ ] Error response format is consistent?
- [ ] Request ID or correlation ID on error responses?

### Frontend Checklist

- [ ] Axios interceptor centralizes API error handling?
- [ ] 401 responses trigger logout + redirect?
- [ ] 403 responses show permission error?
- [ ] 404 responses show not found message?
- [ ] 409 responses show conflict message?
- [ ] 429 responses show rate limit message?
- [ ] 5xx responses show generic server error message?
- [ ] Network errors show connectivity message?
- [ ] Error boundary wraps each page/section?
- [ ] User-friendly error messages (no technical jargon)?
- [ ] Retry mechanism for transient failures?
- [ ] Loading states during form submission?

### Common Anti-Patterns

`	ypescript
// catch and do nothing (swallowed error)
try { risky(); } catch {}

// catch and return null
try { return risky(); } catch { return null; }

// logging and rethrowing (double handling)
try { risky(); } catch (e) { log(e); throw e; }

// throwing generic Error instead of HTTP exception
throw new Error('Not found');

// exposing internal details in production
res.status(500).json({ error: err.stack });

// inconsistent error response format
// Some places return { error: 'not found' }
// Others return { message: '404', details: 'Course not found' }

// using wrong status code
throw new NotFoundException('Invalid password');
throw new BadRequestException('Server error');
`

---

> **Errors are facts of life in software. How we handle them separates reliable systems from fragile ones. Every error must be caught, logged, and presented to the user with actionable information, while never exposing internal implementation details.**
