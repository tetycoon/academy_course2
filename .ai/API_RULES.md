# API Design & Implementation Rules

## Table of Contents
1. [Purpose & Scope](#purpose--scope)
2. [General Principles](#general-principles)
3. [RESTful Conventions](#restful-conventions)
4. [URL Structure](#url-structure)
5. [HTTP Verbs & Their Usage](#http-verbs--their-usage)
6. [Standard Response Format](#standard-response-format)
7. [Error Response Format](#error-response-format)
8. [Pagination](#pagination)
9. [Versioning](#versioning)
10. [API Documentation (Swagger)](#api-documentation-swagger)
11. [HTTP Status Codes](#http-status-codes)
12. [Controller Structure](#controller-structure)
13. [Input Validation (DTOs)](#input-validation-dtos)
14. [Authentication & Guards](#authentication--guards)
15. [Error Handling (Filters)](#error-handling-filters)
16. [Transform Interceptor](#transform-interceptor)
17. [File Upload Rules](#file-upload-rules)
18. [Caching Strategy](#caching-strategy)
19. [Testing Requirements](#testing-requirements)
20. [Good & Bad Examples](#good--bad-examples)
21. [Checklist](#checklist)

---

## Purpose & Scope

This document defines the **mandatory** rules for designing, implementing, and maintaining all REST APIs within this project. Every developer **must** follow these conventions to ensure consistency, maintainability, and professionalism across the entire codebase.

Violations of these rules **must** be caught in code review and corrected before merging.

---

## General Principles

1. **Consistency** — All endpoints follow the same structural and naming conventions.
2. **Security** — Every endpoint is secured by default; public endpoints are explicitly opted in.
3. **Statelessness** — The API does not rely on server-side session state; authentication is via JWT tokens.
4. **Layered Architecture** — Controllers handle HTTP concerns only; business logic lives in services; data access lives in repositories/Prisma.
5. **Self-Descriptiveness** — Every endpoint is documented via Swagger decorators.
6. **Backward Compatibility** — Breaking changes require a new API version.
7. **Idempotency** — GET, PUT, DELETE operations are idempotent where semantically appropriate.
8. **Defense in Depth** — Validation occurs at the DTO level, service level, and database level.

---

## RESTful Conventions

### Nouns, Not Verbs

Use nouns to represent resources, **not** actions.

✅ **Good**
```
GET    /api/users
POST   /api/users
GET    /api/users/:id
PUT    /api/users/:id
DELETE /api/users/:id
```

❌ **Bad**
```
GET  /api/getUsers
POST /api/createUser
POST /api/deleteUser?id=1
GET  /api/user-list
```

### Plural Resource Names

Always use **plural** nouns for collection resources.

✅ **Good**
```
GET    /api/courses
GET    /api/courses/:id
GET    /api/courses/:id/lessons
```

❌ **Bad**
```
GET    /api/course
GET    /api/course/123
GET    /api/getCourseLessons
```

### Resource Relationships

Use nested routes to express resource relationships (up to 2 levels deep).

✅ **Good**
```
GET    /api/courses/:courseId/lessons
POST   /api/courses/:courseId/lessons
GET    /api/courses/:courseId/lessons/:lessonId
PUT    /api/courses/:courseId/lessons/:lessonId
DELETE /api/courses/:courseId/lessons/:lessonId
```

---

## URL Structure

### Base Pattern

```
/{version}/api/{resource}
/{version}/api/{resource}/:id
/{version}/api/{resource}/:id/{child-resource}
/{version}/api/{resource}/:id/{child-resource}/:childId
```

**Version** is always `v1`, `v2`, etc., passed as a URL prefix.

### Query Parameters

- `?skip=0&take=10` — Pagination (always use `skip` and `take`, never `page`/`limit`)
- `?sort=createdAt&order=desc` — Sorting
- `?search=term` — Full-text search (when applicable)
- `?filter[field]=value` — Filtering (when applicable)

### URL Rules

1. No trailing slashes.
2. All lowercase.
3. Hyphens for multi-word resources: `/api/course-categories`, never `/api/courseCategories`.
4. No file extensions (`.json`, `.xml`).
5. Query parameter values must be URL-encoded.

---

## HTTP Verbs & Their Usage

| Verb     | Purpose                        | Idempotent | Body Required | Response |
|----------|--------------------------------|------------|---------------|----------|
| `GET`    | Retrieve resource(s)           | Yes        | No            | 200      |
| `POST`   | Create a resource              | No         | Yes           | 201      |
| `PUT`    | Full replacement of a resource | Yes        | Yes           | 200      |
| `PATCH`  | Partial update of a resource   | No         | Yes           | 200      |
| `DELETE` | Remove a resource              | Yes        | No            | 200/204  |

### Special Cases

- **POST for actions** — When an action does not map to CRUD, use a verb-based sub-resource:
  - `POST /api/auth/login`
  - `POST /api/auth/register`
  - `POST /api/orders/:id/cancel`
  - `POST /api/users/:id/activate`

- **Bulk operations** — Use a dedicated endpoint:
  - `POST /api/users/bulk-create`
  - `POST /api/users/bulk-delete`

---

## Standard Response Format

All successful responses are wrapped by `TransformInterceptor` into this structure:

```json
{
  "success": true,
  "data": {},
  "message": "Success",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "path": "/api/resource"
}
```

### Rules

1. `data` is always an object. For collections, use `{ items: [], total: number }`.
2. `message` is a human-readable string. Default is `"Success"`. Override only for meaningful context.
3. `timestamp` is ISO 8601 UTC, automatically added by the interceptor.
4. `path` is the original request path, automatically added by the interceptor.

### Implementation (TransformInterceptor)

```typescript
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
  timestamp: string;
  path: string;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, SuccessResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<SuccessResponse<T>> {
    const request = context.switchToHttp().getRequest();
    const path = request.url;

    return next.handle().pipe(
      map((data) => ({
        success: true,
        data,
        message: 'Success',
        timestamp: new Date().toISOString(),
        path,
      })),
    );
  }
}
```

### Overriding the Message

```typescript
// In a controller or service
@HttpCode(201)
@Post()
async create(@Body() dto: CreateUserDto) {
  const user = await this.userService.create(dto);
  return {
    data: user,
    message: 'User created successfully',
  };
}
```

---

## Error Response Format

All errors are caught by global exception filters and returned as:

```json
{
  "success": false,
  "message": "Error description",
  "error": "ErrorType",
  "statusCode": 400,
  "timestamp": "2024-01-01T00:00:00.000Z",
  "path": "/api/resource"
}
```

### Validation Errors (class-validator)

```json
{
  "success": false,
  "message": "Validation failed",
  "error": "BadRequestException",
  "statusCode": 422,
  "timestamp": "2024-01-01T00:00:00.000Z",
  "path": "/api/users",
  "validationErrors": [
    {
      "field": "email",
      "errors": ["email must be a valid email address"]
    },
    {
      "field": "password",
      "errors": [
        "password must be at least 8 characters",
        "password must contain a number"
      ]
    }
  ]
}
```

---

## Pagination

### Query Parameters

- `skip` — Number of records to skip (default: `0`)
- `take` — Number of records to return (default: `10`, max: `100`)

### Request Example

```
GET /api/users?skip=0&take=10
```

### Response Format

```json
{
  "success": true,
  "data": {
    "items": [ ... ],
    "pagination": {
      "skip": 0,
      "take": 10,
      "totalItems": 247,
      "totalPages": 25,
      "hasNextPage": true,
      "hasPreviousPage": false
    }
  },
  "message": "Success",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "path": "/api/users"
}
```

### Pagination Decorator (Utility)

```typescript
import { ApiQuery } from '@nestjs/swagger';

export function ApiPagination() {
  return (target: any, key: string, descriptor: PropertyDescriptor) => {
    ApiQuery({ name: 'skip', required: false, type: Number, example: 0 })(target, key, descriptor);
    ApiQuery({ name: 'take', required: false, type: Number, example: 10 })(target, key, descriptor);
  };
}
```

### Pagination DTO

```typescript
import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class PaginationDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip?: number = 0;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  take?: number = 10;
}
```

### Service Layer Pattern

```typescript
async findAll(pagination: PaginationDto) {
  const { skip, take } = pagination;
  const [items, total] = await this.prisma.$transaction([
    this.prisma.user.findMany({
      skip,
      take,
      orderBy: { createdAt: 'desc' },
    }),
    this.prisma.user.count(),
  ]);

  return {
    items,
    pagination: {
      skip,
      take,
      totalItems: total,
      totalPages: Math.ceil(total / take),
      hasNextPage: skip + take < total,
      hasPreviousPage: skip > 0,
    },
  };
}
```

---

## Versioning

### Strategy: URL Prefix Versioning

We use **URL prefix versioning** (`/v1/api/...`, `/v2/api/...`) because it is the most explicit and easy to route.

```typescript
// main.ts
import { VersioningType } from '@nestjs/common';

app.enableVersioning({
  type: VersioningType.URI,
  defaultVersion: '1',
});
```

### Controller Versioning

```typescript
@Controller({ path: 'users', version: '1' })
export class UsersControllerV1 { ... }

@Controller({ path: 'users', version: '2' })
export class UsersControllerV2 { ... }
```

### When to Version

- Removing a field from the response
- Changing the data type of a field
- Changing the request/response structure
- Changing endpoint behavior in a breaking way

### When NOT to Version

- Adding a new optional field
- Adding a new endpoint
- Fixing a bug
- Performance improvements

### Deprecation

```typescript
@ApiDeprecated()
@Controller({ path: 'users', version: '1' })
export class UsersControllerV1 { ... }
```

---

## API Documentation (Swagger)

### Every endpoint must be documented with Swagger decorators.

```typescript
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Users')
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List all users', description: 'Returns paginated list of users' })
  @ApiBearerAuth()
  @ApiPagination()
  @ApiResponse({ status: 200, description: 'Users retrieved successfully', type: [UserResponseDto] })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async findAll(@Query() pagination: PaginationDto) {
    return this.usersService.findAll(pagination);
  }
}
```

### Global Swagger Setup

```typescript
// main.ts
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const config = new DocumentBuilder()
  .setTitle('Antony Online Course API')
  .setDescription('API documentation for Antony Online Course Platform')
  .setVersion('1.0')
  .addBearerAuth()
  .addCookieAuth('access_token')
  .build();

const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('api/docs', app, document);
```

### Required Decorators Per Endpoint

| Decorator                     | Required | Purpose                     |
|-------------------------------|----------|-----------------------------|
| `@ApiOperation()`             | Yes      | Describe the endpoint       |
| `@ApiResponse()`              | Yes      | Document response schemas   |
| `@ApiBearerAuth()`            | Yes*     | If endpoint requires auth   |
| `@ApiQuery()`                 | Yes*     | For query parameters        |
| `@ApiParam()`                 | Yes*     | For path parameters         |
| `@ApiBody()`                  | Yes*     | For request body            |

---

## HTTP Status Codes

### Standard Usage

| Status Code | When to Use                                          |
|-------------|------------------------------------------------------|
| `200 OK`    | Successful GET, PUT, PATCH, DELETE                   |
| `201 Created` | Successful POST (resource created)               |
| `204 No Content` | Successful DELETE (no body) or successful action |
| `400 Bad Request` | Malformed request, missing required fields        |
| `401 Unauthorized` | Missing or invalid authentication token           |
| `403 Forbidden` | Authenticated but not permitted to access resource |
| `404 Not Found` | Resource does not exist                            |
| `409 Conflict` | Duplicate resource, conflicting state               |
| `422 Unprocessable Entity` | Validation errors                                  |
| `429 Too Many Requests` | Rate limit exceeded                                |
| `500 Internal Server Error` | Unexpected server error                            |
| `503 Service Unavailable` | Service temporarily unavailable (maintenance)      |

### Rules

1. Never return `200` for creation; use `201`.
2. Never return `500` for client errors; use appropriate 4xx codes.
3. Never return a 4xx or 5xx with a body that does not follow the error format.

---

## Controller Structure

### Mandatory Rules

1. **No business logic in controllers** — Controllers only orchestrate HTTP concerns (parse request, delegate to service, return response).
2. **No direct Prisma calls in controllers** — The controller must not import PrismaService.
3. **No direct database queries** — All data access goes through services.
4. **Constructor injection only** — No `@Inject()` decorator unless absolutely necessary.
5. **Swagger decorators on every method** — See documentation section.

### Controller Template

```typescript
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { PaginationDto } from '../common/dto/pagination.dto';

@ApiTags('Users')
@Controller({ path: 'users', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new user' })
  @ApiResponse({ status: 201, description: 'User created', type: UserResponseDto })
  @ApiResponse({ status: 422, description: 'Validation failed' })
  async create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all users' })
  @ApiResponse({ status: 200, description: 'Users retrieved', type: [UserResponseDto] })
  async findAll(@Query() pagination: PaginationDto) {
    return this.usersService.findAll(pagination);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiResponse({ status: 200, description: 'User retrieved', type: UserResponseDto })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a user' })
  @ApiResponse({ status: 200, description: 'User updated', type: UserResponseDto })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 422, description: 'Validation failed' })
  async update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a user' })
  @ApiResponse({ status: 204, description: 'User deleted' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async remove(@Param('id') id: string): Promise<void> {
    return this.usersService.remove(id);
  }
}
```

---

## Input Validation (DTOs)

### Rules

1. Every request body and query parameter **must** have a corresponding DTO class.
2. DTOs use `class-validator` decorators for validation.
3. DTOs use `class-transformer` decorators for type transformation.
4. Never validate in the controller; validation happens automatically via `ValidationPipe`.
5. DTOs are placed in a `dto/` subdirectory within the module.

### DTO Template

```typescript
import {
  IsString,
  IsEmail,
  IsOptional,
  MinLength,
  MaxLength,
  IsEnum,
  IsBoolean,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '../enums/role.enum';

export class CreateUserDto {
  @ApiProperty({ example: 'john@example.com', description: 'User email address' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'John Doe', description: 'Full name' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'P@ssw0rd!', description: 'User password', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  @ApiPropertyOptional({ enum: Role, default: Role.STUDENT })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ description: 'Profile bio' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'john@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

export class UserResponseDto {
  @ApiProperty({ example: 'uuid-string' })
  @IsUUID()
  id: string;

  @ApiProperty({ example: 'john@example.com' })
  email: string;

  @ApiProperty({ example: 'John Doe' })
  name: string;

  @ApiProperty({ enum: Role })
  role: Role;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
```

### Global ValidationPipe Setup

```typescript
// main.ts
import { ValidationPipe } from '@nestjs/common';

app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,          // Strip unknown properties
    forbidNonWhitelisted: true, // Throw on unknown properties
    transform: true,          // Auto-transform types
    transformOptions: {
      enableImplicitConversion: true,
    },
  }),
);
```

---

## Authentication & Guards

### Default: Protected

All routes are **protected by default**. Public routes must be explicitly marked.

```typescript
@Controller({ path: 'users', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController { ... }
```

### Making Routes Public

```typescript
import { Public } from '../auth/decorators/public.decorator';

@Public()
@Post('login')
async login(@Body() dto: LoginDto) { ... }
```

### Role-Based Access

```typescript
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';

@Roles(Role.ADMIN)
@Delete(':id')
async remove(@Param('id') id: string) { ... }
```

### Getting Current User

```typescript
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Get('me')
async getProfile(@CurrentUser() user: JwtPayload) {
  return this.usersService.getProfile(user.sub);
}
```

---

## Error Handling (Filters)

### Global Exception Filter

```typescript
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let error = 'InternalServerError';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exResponse = exception.getResponse();
      if (typeof exResponse === 'string') {
        message = exResponse;
      } else if (typeof exResponse === 'object') {
        message = (exResponse as any).message || exception.message;
        error = (exResponse as any).error || exception.name;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
      error = exception.name;
    }

    response.status(statusCode).json({
      success: false,
      message,
      error,
      statusCode,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
```

### Registration in main.ts

```typescript
app.useGlobalFilters(new GlobalExceptionFilter());
```

---

## Transform Interceptor

### Full Implementation

```typescript
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface WrappedResponse<T> {
  success: boolean;
  data: T;
  message: string;
  timestamp: string;
  path: string;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, WrappedResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<WrappedResponse<T>> {
    const request = context.switchToHttp().getRequest<Request>();
    const path = request.url;

    return next.handle().pipe(
      map((data) => {
        // If the controller already returned a custom response, merge it
        const responseData = data?.data ?? data;
        const message = data?.message ?? 'Success';

        return {
          success: true,
          data: responseData,
          message,
          timestamp: new Date().toISOString(),
          path,
        };
      }),
    );
  }
}
```

### Registration

```typescript
// main.ts
app.useGlobalInterceptors(new TransformInterceptor());
```

---

## File Upload Rules

### Endpoint Pattern

```typescript
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';

@Post('upload')
@UseInterceptors(
  FileInterceptor('file', {
    storage: diskStorage({
      destination: join(__dirname, '../../uploads'),
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
      },
    }),
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB
    },
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.match(/^image\/(jpg|jpeg|png|gif|webp)$/)) {
        cb(new BadRequestException('Only image files are allowed'), false);
      }
      cb(null, true);
    },
  }),
)
@ApiConsumes('multipart/form-data')
@ApiBody({
  schema: {
    type: 'object',
    properties: {
      file: { type: 'string', format: 'binary' },
    },
  },
})
async uploadFile(@UploadedFile() file: Express.Multer.File) {
  return { url: `/uploads/${file.filename}` };
}
```

---

## Caching Strategy

### Route-Level Caching (for GET requests)

```typescript
import { CacheTTL } from '@nestjs/cache-manager';

@Get()
@CacheTTL(60) // seconds
async findAll() { ... }
```

### Cache Invalidation on Mutations

```typescript
import { CacheKey } from '@nestjs/cache-manager';

@Post()
@CacheKey('users') // Invalidate cache
async create(@Body() dto: CreateUserDto) {
  return this.usersService.create(dto);
}
```

---

## Testing Requirements

### Controller Tests

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;
  let service: UsersService;

  const mockService = {
    findAll: jest.fn().mockResolvedValue({ items: [], pagination: {} }),
    findOne: jest.fn().mockResolvedValue({ id: '1', name: 'Test' }),
    create: jest.fn().mockResolvedValue({ id: '1', name: 'Test' }),
    update: jest.fn().mockResolvedValue({ id: '1', name: 'Updated' }),
    remove: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: mockService }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    service = module.get<UsersService>(UsersService);
  });

  it('should return all users', async () => {
    const result = await controller.findAll({ skip: 0, take: 10 });
    expect(result).toEqual({ items: [], pagination: {} });
    expect(service.findAll).toHaveBeenCalledWith({ skip: 0, take: 10 });
  });
});
```

### E2E Tests

```typescript
import * as request from 'supertest';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { INestApplication } from '@nestjs/common';

describe('Users (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('GET /v1/api/users', () => {
    return request(app.getHttpServer())
      .get('/v1/api/users?skip=0&take=10')
      .expect(200)
      .expect((res) => {
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveProperty('items');
        expect(res.body.data).toHaveProperty('pagination');
      });
  });

  afterAll(async () => {
    await app.close();
  });
});
```

---

## Good & Bad Examples

### Example 1: Creating a Course

#### ✅ Good

**Controller:**
```typescript
@Post()
@HttpCode(HttpStatus.CREATED)
@ApiOperation({ summary: 'Create a new course' })
@ApiResponse({ status: 201, type: CourseResponseDto })
async create(@Body() dto: CreateCourseDto) {
  return this.coursesService.create(dto);
}
```

**Service:**
```typescript
async create(dto: CreateCourseDto) {
  const course = await this.prisma.course.create({ data: dto });
  return new CourseResponseDto(course);
}
```

#### ❌ Bad

```typescript
@Post()
async createCourse(@Body() body: any) {
  // No DTO, no validation, no Swagger
  const course = await this.prisma.course.create({
    data: {
      title: body.title,
      description: body.description,
      price: body.price,
    },
  });
  return course; // Returns DB model directly, no transformation
}
```

### Example 2: Updating a Lesson

#### ✅ Good

```typescript
@Put(':courseId/lessons/:lessonId')
@ApiOperation({ summary: 'Update a lesson within a course' })
async updateLesson(
  @Param('courseId', ParseUUIDPipe) courseId: string,
  @Param('lessonId', ParseUUIDPipe) lessonId: string,
  @Body() dto: UpdateLessonDto,
) {
  return this.lessonsService.update(courseId, lessonId, dto);
}
```

#### ❌ Bad

```typescript
@Put('lesson')
async updateLesson(@Query() query: any, @Body() body: any) {
  // Lacks proper route nesting, no type safety, no validation
  return this.prisma.lesson.update({
    where: { id: query.id },
    data: body,
  });
}
```

### Example 3: Error Handling

#### ✅ Good

```typescript
@Get(':id')
async findOne(@Param('id', ParseUUIDPipe) id: string) {
  const user = await this.usersService.findOne(id);
  if (!user) {
    throw new NotFoundException(`User with ID ${id} not found`);
  }
  return user;
}
```

#### ❌ Bad

```typescript
@Get(':id')
async findOne(@Param('id') id: string) {
  // No validation on param, no error handling
  const user = await this.prisma.user.findUnique({ where: { id } });
  return user; // Returns null if not found
}
```

### Example 4: Pagination

#### ✅ Good

```typescript
@Get()
async findAll(@Query() pagination: PaginationDto) {
  return this.usersService.findAll(pagination);
}
```

#### ❌ Bad

```typescript
@Get()
async findAll(@Query('page') page: number, @Query('limit') limit: number) {
  // Custom non-standard pagination, no defaults, no max limit
  return this.prisma.user.findMany({
    skip: (page - 1) * limit,
    take: limit,
  });
}
```

---

## Checklist

### Before Creating a New Endpoint

- [ ] Have I identified the correct resource name (plural noun)?
- [ ] Have I determined the correct HTTP verb for the operation?
- [ ] Is there an existing endpoint that already serves this purpose?
- [ ] Do I need a new controller or can I add to an existing one?
- [ ] Have I planned the URL structure following RESTful conventions?

### During Implementation

- [ ] DTO created with proper class-validator decorators
- [ ] Response DTO created (if different from input DTO)
- [ ] Controller method has all Swagger decorators (@ApiOperation, @ApiResponse, @ApiBearerAuth)
- [ ] Service method contains all business logic (controller has none)
- [ ] Prisma queries are optimized (no N+1, includes relations with `include` or `select`)
- [ ] Pagination applied for list endpoints (including skip/take validation)
- [ ] Proper HTTP status code returned (201 for creation, 204 for deletion, etc.)
- [ ] ParseUUIDPipe used for all UUID path parameters
- [ ] whitelist: true and forbidNonWhitelisted: true respected by DTOs

### Before Merging

- [ ] Swagger docs render correctly with proper schemas
- [ ] All inputs validated and sanitized
- [ ] Authentication guards in place (unless public)
- [ ] Authorization checks for role-based access (if applicable)
- [ ] Error responses follow the standard error format
- [ ] No hardcoded values in the endpoint
- [ ] Unit tests pass
- [ ] E2E tests pass (if applicable)
- [ ] No console.log or debug code left behind
- [ ] No sensitive data exposed in responses (passwords, tokens)

### Code Review Checklist

- [ ] Controller has no business logic or direct Prisma calls
- [ ] No `any` types used in controller signatures
- [ ] DTOs whitelist unknown properties
- [ ] All path params validated with ParseUUIDPipe
- [ ] All query params have default values
- [ ] Error messages are meaningful and user-friendly
- [ ] Response structure follows the standard format
- [ ] Empty arrays returned instead of null for collections
- [ ] No breaking changes to existing API consumers
