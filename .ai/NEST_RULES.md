# NestJS 10 Rules

## Overview

This document defines the standards for writing NestJS backend code. All server-side code MUST follow these rules to ensure consistency, security, and maintainability.

## Table of Contents

1. [NestJS Version](#1-nestjs-version)
2. [Feature Module Structure](#2-feature-module-structure)
3. [Controllers](#3-controllers)
4. [Services](#4-services)
5. [DTOs with Class-Validator](#5-dtos-with-class-validator)
6. [ValidationPipe Configuration](#6-validationpipe-configuration)
7. [Guards](#7-guards)
8. [Interceptors](#8-interceptors)
9. [Exception Filters](#9-exception-filters)
10. [Dependency Injection](#10-dependency-injection)
11. [ConfigModule for Environment Variables](#11-configmodule-for-environment-variables)
12. [Logger Per Service](#12-logger-per-service)
13. [Swagger Decorators](#13-swagger-decorators)
14. [Main.ts Configuration](#14-maints-configuration)
15. [No Business Logic in Controllers](#15-no-business-logic-in-controllers)
16. [Proper HTTP Status Codes](#16-proper-http-status-codes)
17. [Naming Conventions](#17-naming-conventions)
18. [Module Architecture](#18-module-architecture)
19. [Testing](#19-testing)
20. [Checklist](#20-checklist)

---

## 1. NestJS Version

### Available Features (NestJS 10)

This project uses NestJS 10 with the following packages:
- `@nestjs/common`, `@nestjs/core` — framework
- `@nestjs/config` — environment configuration
- `@nestjs/swagger` — API documentation
- `@nestjs/throttler` — rate limiting
- `@nestjs/bull` — queue processing with Redis
- `@nestjs/passport`, `@nestjs/jwt` — authentication
- `@nestjs/schedule` — cron jobs
- `class-validator`, `class-transformer` — DTO validation
- `@prisma/client` — database ORM

### What NOT to Use

- `@nestjs/typeorm` — We use Prisma, not TypeORM
- `@nestjs/mongoose` — We use PostgreSQL, not MongoDB
- `@nestjs/graphql` — REST API only
- `@nestjs/sequelize` — Prisma is the ORM

---

## 2. Feature Module Structure

### Rule

Each feature MUST be self-contained in its own module directory with the following structure:

```
src/
├── modules/
│   ├── courses/
│   │   ├── controllers/
│   │   │   └── courses.controller.ts
│   │   ├── services/
│   │   │   └── courses.service.ts
│   │   ├── dto/
│   │   │   ├── create-course.dto.ts
│   │   │   ├── update-course.dto.ts
│   │   │   └── query-course.dto.ts
│   │   ├── entities/          # (Prisma types — not TypeORM entities)
│   │   ├── interfaces/
│   │   ├── guards/            # Feature-specific guards
│   │   ├── decorators/
│   │   ├── filters/
│   │   ├── pipes/
│   │   ├── tests/
│   │   │   ├── courses.controller.spec.ts
│   │   │   └── courses.service.spec.ts
│   │   └── courses.module.ts
│   ├── auth/
│   ├── users/
│   └── payments/
├── common/
│   ├── guards/
│   │   ├── jwt-auth.guard.ts
│   │   └── roles.guard.ts
│   ├── interceptors/
│   │   ├── transform.interceptor.ts
│   │   └── logging.interceptor.ts
│   ├── filters/
│   │   ├── http-exception.filter.ts
│   │   └── prisma-client-exception.filter.ts
│   ├── pipes/
│   │   └── validation.pipe.ts
│   └── decorators/
│       ├── current-user.decorator.ts
│       └── roles.decorator.ts
├── config/
│   ├── database.config.ts
│   └── app.config.ts
├── prisma/
│   ├── prisma.service.ts
│   └── prisma.module.ts
└── main.ts
```

### Good Example

```typescript
// modules/courses/courses.module.ts
@Module({
  imports: [
    PrismaModule,
    forwardRef(() => AuthModule),
  ],
  controllers: [CoursesController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}
```

### Bad Example

```typescript
// ❌ Everything in one file
@Module({ ... })
export class AppModule {}  // ❌ Monolithic — no feature separation

// ❌ Missing exports
@Module({
  controllers: [CoursesController],
  providers: [CoursesService],
  // No exports — other modules can't use CoursesService
})
export class CoursesModule {}
```

---

## 3. Controllers

### Rule

Controllers MUST ONLY define routes and delegate to services. NO business logic in controllers.

### Good Example

```typescript
// modules/courses/controllers/courses.controller.ts
@ApiTags('Courses')
@ApiBearerAuth()
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new course' })
  @ApiResponse({ status: 201, description: 'Course created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async create(@Body() dto: CreateCourseDto): Promise<CourseResponse> {
    return this.coursesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get paginated course list' })
  @ApiResponse({ status: 200, description: 'Returns course list' })
  async findAll(@Query() query: QueryCourseDto): Promise<PaginatedResult<CourseResponse>> {
    return this.coursesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get course by ID' })
  @ApiResponse({ status: 200, description: 'Returns course' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CourseResponse> {
    return this.coursesService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a course' })
  @ApiResponse({ status: 200, description: 'Course updated' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCourseDto,
  ): Promise<CourseResponse> {
    return this.coursesService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a course' })
  @ApiResponse({ status: 200, description: 'Course deleted' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.coursesService.remove(id);
  }
}
```

### Bad Example

```typescript
// ❌ Business logic in controller
@Controller('courses')
export class CoursesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  @Post()
  async create(@Body() dto: any) {
    // ❌ Validation logic in controller
    if (!dto.title || dto.title.length < 3) {
      throw new BadRequestException('Title must be at least 3 characters');
    }

    // ❌ Direct database access
    const course = await this.prisma.course.create({ data: dto });

    // ❌ Business logic side effect
    await this.mailService.sendNotification('course.created');

    // ❌ Manual response formatting
    return { status: 'success', data: course };
  }
}
```

---

## 4. Services

### Rule

Services MUST have a single responsibility and contain all business logic. They interact with the database through PrismaService.

### Good Example

```typescript
// modules/courses/services/courses.service.ts
@Injectable()
export class CoursesService {
  private readonly logger = new Logger(CoursesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async create(dto: CreateCourseDto): Promise<CourseResponse> {
    this.logger.log(`Creating course: ${dto.title}`);

    const course = await this.prisma.course.create({
      data: {
        title: dto.title,
        description: dto.description,
        price: dto.price,
        categoryId: dto.categoryId,
        instructorId: dto.instructorId,
      },
      include: {
        category: true,
        instructor: { select: { id: true, name: true, email: true } },
      },
    });

    await this.notificationService.notifyCourseCreated(course);

    return this.toResponse(course);
  }

  async findAll(query: QueryCourseDto): Promise<PaginatedResult<CourseResponse>> {
    const { page = 1, limit = 10, search, categoryId } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.CourseWhereInput = {
      deletedAt: null,
      ...(search && {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }),
      ...(categoryId && { categoryId }),
    };

    const [courses, total] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          category: true,
          instructor: { select: { id: true, name: true, email: true } },
          _count: { select: { enrollments: true, lessons: true } },
        },
      }),
      this.prisma.course.count({ where }),
    ]);

    return {
      data: courses.map((c) => this.toResponse(c)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<CourseResponse> {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        category: true,
        instructor: { select: { id: true, name: true, email: true } },
        lessons: { orderBy: { order: 'asc' } },
        _count: { select: { enrollments: true } },
      },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID "${id}" not found`);
    }

    return this.toResponse(course);
  }

  async update(id: string, dto: UpdateCourseDto): Promise<CourseResponse> {
    await this.findOne(id); // Ensures existence

    const course = await this.prisma.course.update({
      where: { id },
      data: dto,
      include: { category: true, instructor: true },
    });

    return this.toResponse(course);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id); // Ensures existence

    await this.prisma.course.update({
      where: { id },
      data: { deletedAt: new Date() }, // Soft delete
    });

    this.logger.log(`Course deleted: ${id}`);
  }

  private toResponse(course: any): CourseResponse {
    // Map Prisma model to response DTO
    return plainToInstance(CourseResponse, course, { excludeExtraneousValues: true });
  }
}
```

### Bad Example

```typescript
// ❌ Multiple responsibilities
@Injectable()
export class CourseService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: any) {
    // ❌ No DTO validation assumed
    return this.prisma.course.create({ data: dto });
  }

  // ❌ Should not handle emails here directly (use a notification service)
  async createAndSendEmail(dto: any) {
    const course = await this.prisma.course.create({ data: dto });
    await sendEmail(course); // ❌ Direct email sending
    return course;
  }

  // ❌ Returns raw Prisma model — exposes all fields
  async findOne(id: string) {
    return this.prisma.course.findUnique({ where: { id } });
  }
}
```

---

## 5. DTOs with Class-Validator

### Rule

All request DTOs MUST use `class-validator` decorators for validation. Use `class-transformer` for type transformation.

### Good Example

```typescript
// modules/courses/dto/create-course.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsUUID,
  Min,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCourseDto {
  @ApiProperty({ description: 'Course title', example: 'Introduction to React' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ description: 'Course description', example: 'Learn React from scratch' })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ description: 'Course price in cents', example: 2999 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ description: 'Category ID', example: 'uuid-here' })
  @IsUUID()
  @IsNotEmpty()
  categoryId: string;

  @ApiProperty({ description: 'Instructor ID', example: 'uuid-here' })
  @IsUUID()
  @IsNotEmpty()
  instructorId: string;
}

// modules/courses/dto/query-course.dto.ts
import { IsOptional, IsString, IsUUID, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryCourseDto {
  @ApiPropertyOptional({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({ example: 10 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  limit?: number = 10;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  categoryId?: string;
}

// modules/courses/dto/update-course.dto.ts
import { PartialType } from '@nestjs/swagger';
import { CreateCourseDto } from './create-course.dto';

export class UpdateCourseDto extends PartialType(CreateCourseDto) {}
```

### Bad Example

```typescript
// ❌ No validation at all
export class CreateCourseDto {
  title: string;
  description: string;
  price: number;
}

// ❌ Using interfaces instead of classes (can't use class-validator decorators)
export interface CreateCourseDto {
  title: string;
}

// ❌ Missing nested validation
export class CreateCourseDto {
  @IsString()
  title: string;

  @ValidateNested() // ❌ Missing @Type decorator
  metadata: object;
}
```

---

## 6. ValidationPipe Configuration

### Rule

The `ValidationPipe` MUST be configured globally with `whitelist: true`, `transform: true`, and `forbidNonWhitelisted: true`.

### Good Example

```typescript
// main.ts
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,             // Strip unknown properties
      transform: true,             // Auto-transform types (string -> number, etc.)
      forbidNonWhitelisted: true,  // Throw error on unknown properties
      errorHttpStatusCode: 422,    // Use 422 Unprocessable Entity for validation errors
      transformOptions: {
        enableImplicitConversion: false, // Explicit conversion via @Type() decorators
      },
    }),
  );

  await app.listen(3000);
}
```

### Bad Example

```typescript
// ❌ Global pipe not configured — each controller must import manually
// ❌ Missing whitelist — unknown properties pass through
// ❌ Missing transform — query params stay as strings
```

---

## 7. Guards

### Rule

- `JwtAuthGuard` — Applied globally for all routes (except public ones)
- `RolesGuard` — Applied per-route or per-controller for role-based access
- Public routes use `@Public()` decorator to skip auth

### Good Example

```typescript
// common/guards/jwt-auth.guard.ts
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

// common/decorators/public.decorator.ts
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

// common/decorators/roles.decorator.ts
export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

// common/guards/roles.guard.ts
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) return true;

    const { user } = context.switchToHttp().getRequest();
    return requiredRoles.some((role) => user.role === role);
  }
}

// Usage in main.ts
app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));

// Usage in controller
@Public()
@Post('register')
async register(@Body() dto: RegisterDto) { ... }

@Roles(UserRole.ADMIN)
@Delete(':id')
async remove(@Param('id') id: string) { ... }
```

### Bad Example

```typescript
// ❌ No guards — any unauthenticated request passes through
@Controller('courses')
export class CoursesController {
  @Post()
  async create(@Body() dto: CreateCourseDto) {
    // Anyone can create courses
  }
}

// ❌ Manual auth check in controller
@Post()
async create(@Req() req: Request, @Body() dto: CreateCourseDto) {
  const token = req.headers.authorization;
  if (!token) throw new UnauthorizedException(); // ❌ Should be a guard
}
```

---

## 8. Interceptors

### Rule

Use interceptors for cross-cutting concerns: response transformation, logging, timing, caching.

### Good Example

```typescript
// common/interceptors/transform.interceptor.ts
interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
  path?: string;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    const request = context.switchToHttp().getRequest();
    const statusCode = context.switchToHttp().getResponse().statusCode;

    return next.handle().pipe(
      map((data) => ({
        statusCode,
        message: 'Success',
        data: data ?? null,
        timestamp: new Date().toISOString(),
        path: request.url,
      })),
    );
  }
}

// common/interceptors/logging.interceptor.ts
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const now = Date.now();

    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse();
        const duration = Date.now() - now;
        this.logger.log(`${method} ${url} ${response.statusCode} ${duration}ms`);
      }),
    );
  }
}

// Usage in main.ts
app.useGlobalInterceptors(new TransformInterceptor(), new LoggingInterceptor());
```

### Bad Example

```typescript
// ❌ Different response shapes across endpoints
@Get()
findAll() {
  return { courses: [...], total: 10 }; // One shape
}

@Get(':id')
findOne() {
  return { data: course, success: true }; // Different shape
}

// ❌ Manually logging in every endpoint
@Get()
findAll() {
  console.log('GET /courses'); // ❌ Should be an interceptor
  return this.coursesService.findAll();
}
```

---

## 9. Exception Filters

### Rule

Use exception filters to catch and format all errors consistently.

### Good Example

```typescript
// common/filters/http-exception.filter.ts
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    const errorResponse = {
      statusCode: status,
      message: typeof exceptionResponse === 'string'
        ? exceptionResponse
        : (exceptionResponse as any).message || exception.message,
      error: (exceptionResponse as any).error || exception.name,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    this.logger.error(
      `${request.method} ${request.url} - ${status} ${JSON.stringify(errorResponse.message)}`,
    );

    response.status(status).json(errorResponse);
  }
}

// common/filters/prisma-client-exception.filter.ts
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaClientExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = 500;
    let message = 'Internal server error';

    switch (exception.code) {
      case 'P2002': // Unique constraint violation
        status = 409;
        message = `A record with this ${(exception.meta?.target as string[])?.join(', ') || 'value'} already exists`;
        break;
      case 'P2025': // Record not found
        status = 404;
        message = 'Record not found';
        break;
      case 'P2003': // Foreign key constraint failed
        status = 400;
        message = 'Referenced record does not exist';
        break;
    }

    response.status(status).json({
      statusCode: status,
      message,
      error: 'Database Error',
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
```

### Bad Example

```typescript
// ❌ No exception filter — default NestJS error handling
// Errors leak internal details in production

// ❌ Inconsistent error handling
@Get(':id')
findOne(@Param('id') id: string) {
  try {
    return this.coursesService.findOne(id);
  } catch (error) {
    return { error: error.message }; // ❌ Different format from other endpoints
  }
}
```

---

## 10. Dependency Injection

### Rule

Always use constructor injection with the `@Injectable()` decorator. NEVER use `@Inject()` unless necessary for non-class tokens.

### Good Example

```typescript
@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly cacheManager: Cache,
  ) {}
}
```

### Bad Example

```typescript
// ❌ Manual instantiation
export class CoursesService {
  private prisma: PrismaService;

  constructor() {
    this.prisma = new PrismaService(); // ❌ No DI — can't mock in tests
  }
}

// ❌ Property injection instead of constructor
@Injectable()
export class CoursesService {
  @Inject(PrismaService)
  private prisma: PrismaService; // ❌ Prefer constructor injection
}
```

---

## 11. ConfigModule for Environment Variables

### Rule

Use `@nestjs/config` with validation using Joi or Zod. NEVER access `process.env` directly in services.

### Good Example

```typescript
// config/app.config.ts
import { registerAs } from '@nestjs/config';
import * as Joi from 'joi';

export const appConfig = registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  apiPrefix: process.env.API_PREFIX || 'api',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(','),
}));

// Validation schema
export const validationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string().uri().required(),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('7d'),
  REDIS_URL: Joi.string().uri().required(),
});

// Usage in service
@Injectable()
export class CoursesService {
  constructor(
    @Inject(appConfig.KEY)
    private readonly config: ConfigType<typeof appConfig>,
  ) {}

  getApiPrefix(): string {
    return this.config.apiPrefix; // ✅ Typed, validated
  }
}
```

### Bad Example

```typescript
// ❌ Direct process.env access
@Injectable()
export class CoursesService {
  private readonly apiUrl = process.env.API_URL; // ❌ Not validated, no type safety
  private readonly secret = process.env.JWT_SECRET; // ❌ Direct access
}
```

---

## 12. Logger Per Service

### Rule

Every injectable class MUST have its own `Logger` instance with the class name as context.

### Good Example

```typescript
@Injectable()
export class CoursesService {
  private readonly logger = new Logger(CoursesService.name);

  async create(dto: CreateCourseDto): Promise<CourseResponse> {
    this.logger.log(`Creating course: ${dto.title}`);
    // ...
    this.logger.debug(`Course created with ID: ${course.id}`);
  }
}
```

### Bad Example

```typescript
// ❌ No logger
@Injectable()
export class CoursesService {
  async create(dto: CreateCourseDto): Promise<CourseResponse> {
    console.log('Creating course'); // ❌ Use Logger, not console
    // ...
  }
}
```

---

## 13. Swagger Decorators

### Rule

Every endpoint MUST be decorated with Swagger decorators for API documentation.

### Good Example

```typescript
@ApiTags('Courses')
@ApiBearerAuth()
@Controller('courses')
export class CoursesController {
  @Post()
  @ApiOperation({ summary: 'Create a new course', description: 'Creates a course with the provided data' })
  @ApiBody({ type: CreateCourseDto })
  @ApiResponse({ status: 201, description: 'Course created successfully', type: CourseResponse })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 409, description: 'Course with this title already exists' })
  async create(@Body() dto: CreateCourseDto): Promise<CourseResponse> {
    return this.coursesService.create(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get course by ID' })
  @ApiParam({ name: 'id', description: 'Course UUID', example: '123e4567-e89b-12d3-a456-426614174000' })
  @ApiResponse({ status: 200, description: 'Returns the course', type: CourseResponse })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CourseResponse> {
    return this.coursesService.findOne(id);
  }
}
```

### Bad Example

```typescript
// ❌ No Swagger decorators
@Controller('courses')
export class CoursesController {
  @Post()
  async create(@Body() dto: CreateCourseDto): Promise<CourseResponse> {
    return this.coursesService.create(dto);
  }
}
// ❌ API docs will be empty — no tags, no response descriptions
```

---

## 14. Main.ts Configuration

### Rule

The `main.ts` file MUST configure security, CORS, validation, and Swagger.

### Good Example

```typescript
// main.ts
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import * as cookieParser from 'cookie-parser';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Security
  app.use(helmet());
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Compression
  app.use(compression());

  // Cookie parser
  app.use(cookieParser());

  // Global prefix
  app.setGlobalPrefix('api');

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Swagger
  const config = new DocumentBuilder()
    .setTitle('Antony Online Course API')
    .setDescription('API documentation for the online course platform')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Auth', 'Authentication endpoints')
    .addTag('Courses', 'Course management endpoints')
    .addTag('Users', 'User management endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  // Start server
  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`Application running on http://localhost:${port}`);
  logger.log(`Swagger docs at http://localhost:${port}/api/docs`);
}

bootstrap();
```

### Bad Example

```typescript
// ❌ Minimal/no configuration
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(3000);
}
// ❌ No CORS, no Helmet, no validation, no Swagger
```

---

## 15. No Business Logic in Controllers

### Rule

Controllers MUST only delegate to services. They MUST NOT contain:
- Database queries
- Complex calculations
- Conditional business logic
- Calls to third-party services

### Good Example

```typescript
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post()
  async create(@Body() dto: CreateCourseDto): Promise<CourseResponse> {
    return this.coursesService.create(dto); // ✅ Single line delegation
  }
}
```

### Bad Example

```typescript
@Controller('courses')
export class CoursesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  @Post()
  async create(@Body() dto: any, @Req() req: Request) {
    // ❌ Validation
    if (!dto.title) throw new BadRequestException('Title required');

    // ❌ Database query
    const existing = await this.prisma.course.findFirst({ where: { title: dto.title } });
    if (existing) throw new ConflictException('Title exists');

    // ❌ Create in database
    const course = await this.prisma.course.create({ data: dto });

    // ❌ Side effects
    await this.mailService.send('created');

    // ❌ Response formatting
    return { success: true, data: course };
  }
}
```

---

## 16. Proper HTTP Status Codes

### Rule

Use the correct HTTP status codes consistently:

| Status | Usage |
|--------|-------|
| 200 | Successful GET, PATCH, PUT, DELETE |
| 201 | Successful POST (creation) |
| 204 | Successful DELETE (no content) |
| 400 | Validation error, bad request |
| 401 | Unauthenticated (no/invalid token) |
| 403 | Forbidden (authenticated but insufficient role) |
| 404 | Resource not found |
| 409 | Conflict (duplicate, state conflict) |
| 422 | Validation failed (with details) |
| 429 | Rate limit exceeded |
| 500 | Internal server error |

### Good Example

```typescript
@Post()
@HttpCode(HttpStatus.CREATED) // 201
@ApiResponse({ status: 201 })
async create(@Body() dto: CreateCourseDto) {
  return this.coursesService.create(dto);
}

@Delete(':id')
@HttpCode(HttpStatus.NO_CONTENT) // 204
@ApiResponse({ status: 204 })
async remove(@Param('id') id: string): Promise<void> {
  return this.coursesService.remove(id);
}
```

### Bad Example

```typescript
@Post()
async create(@Body() dto: CreateCourseDto) {
  return this.coursesService.create(dto); // ❌ Defaults to 200, should be 201
}

@Delete(':id')
async remove(@Param('id') id: string) {
  return this.coursesService.remove(id); // ❌ Returns 200, should be 204
}
```

---

## 17. Naming Conventions

### Rule

| Element | Convention | Example |
|---------|-----------|---------|
| Classes | PascalCase | `CoursesService`, `CreateCourseDto` |
| Methods | camelCase | `findAll()`, `findOne()` |
| Variables | camelCase | `courseId`, `queryDto` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT` |
| Files (classes) | kebab-case | `courses.service.ts` |
| Files (non-class) | kebab-case | `app.config.ts` |
| Directories | kebab-case | `course-modules/`, `common/` |
| Interfaces | PascalCase with I prefix (optional) | `ICourseService` or just `CourseService` |
| Types | PascalCase | `UserRole`, `SortOrder` |

### Good Example

```typescript
// courses.service.ts
@Injectable()
export class CoursesService {
  async findAll(): Promise<CourseResponse[]> { ... }
  async findOne(id: string): Promise<CourseResponse> { ... }
}
```

### Bad Example

```typescript
// CourseService.ts ❌ PascalCase file
export class course_service { // ❌ Wrong class casing
  Find_All() { ... } // ❌ Wrong method casing
}
```

---

## 18. Module Architecture

### Rule

The AppModule SHOULD import feature modules. Feature modules should be organized by domain.

### Good Example

```typescript
// app.module.ts
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema,
      load: [appConfig, databaseConfig],
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    CoursesModule,
    PaymentsModule,
    ThrottlerModule.forRoot([
      { ttl: 60000, limit: 60, name: 'global' },
    ]),
    BullModule.forRoot({
      connection: { url: process.env.REDIS_URL },
    }),
    ScheduleModule.forRoot(),
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_FILTER, useClass: PrismaClientExceptionFilter },
  ],
})
export class AppModule {}
```

### Bad Example

```typescript
// ❌ Monolithic — all in AppModule
@Module({
  controllers: [AuthController, CoursesController, UsersController],
  providers: [AuthService, CoursesService, UsersService, PrismaService],
})
export class AppModule {}
```

---

## 19. Testing

### Rule

Every service and controller MUST have unit tests. Use `TestingModule` from `@nestjs/testing`.

### Good Example

```typescript
// modules/courses/tests/courses.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { CoursesService } from '../services/courses.service';
import { PrismaService } from '@/prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('CoursesService', () => {
  let service: CoursesService;
  let prisma: jest.Mocked<PrismaService>;

  const mockCourse = {
    id: 'uuid',
    title: 'Test Course',
    description: 'Description',
    price: 2999,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        {
          provide: PrismaService,
          useValue: {
            course: {
              create: jest.fn().mockResolvedValue(mockCourse),
              findMany: jest.fn().mockResolvedValue([mockCourse]),
              findUnique: jest.fn().mockResolvedValue(mockCourse),
              update: jest.fn().mockResolvedValue(mockCourse),
              count: jest.fn().mockResolvedValue(1),
            },
            $transaction: jest.fn().mockImplementation((cb) => cb()),
          },
        },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
    prisma = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('should return a course by ID', async () => {
      const result = await service.findOne('uuid');
      expect(result).toBeDefined();
      expect(prisma.course.findUnique).toHaveBeenCalledWith({
        where: { id: 'uuid' },
        include: expect.any(Object),
      });
    });

    it('should throw NotFoundException when course does not exist', async () => {
      prisma.course.findUnique.mockResolvedValueOnce(null);
      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });
});
```

### Bad Example

```typescript
// ❌ No tests at all
// ❌ Tests that don't use TestingModule
import { CoursesService } from './courses.service';

describe('CoursesService', () => {
  it('should work', () => {
    const service = new CoursesService(new PrismaService()); // ❌ No mocking
    expect(service).toBeDefined();
  });
});
```

---

## 20. Checklist

Before submitting NestJS code for review, ensure:

- [ ] Feature module structure is followed
- [ ] Controller has NO business logic — only delegates to service
- [ ] Service has single responsibility
- [ ] DTOs use `class-validator` decorators
- [ ] ValidationPipe configured globally (whitelist, transform, forbidNonWhitelisted)
- [ ] JwtAuthGuard applied globally (with @Public() for public routes)
- [ ] RolesGuard applied on protected endpoints
- [ ] TransformInterceptor formats all responses consistently
- [ ] HttpExceptionFilter and PrismaClientExceptionFilter are registered
- [ ] Constructor injection used (not property injection)
- [ ] ConfigModule validates environment variables
- [ ] Logger instance per service with class name as context
- [ ] Swagger decorators on ALL endpoints (@ApiTags, @ApiOperation, @ApiResponse)
- [ ] main.ts has Helmet, Compression, CORS, CookieParser configured
- [ ] Correct HTTP status codes used (201 for create, 204 for delete)
- [ ] Naming conventions followed (PascalCase classes, camelCase methods)
- [ ] Feature module exports services used by other modules
- [ ] No `process.env` directly — always through ConfigService
- [ ] No `console.log` — always through Logger
- [ ] Unit tests exist for services and controllers
- [ ] No raw SQL — use Prisma
- [ ] No `any` types — proper DTOs and interfaces used
- [ ] Circular imports resolved with `forwardRef`
- [ ] All `eslint` and `prettier` checks pass
