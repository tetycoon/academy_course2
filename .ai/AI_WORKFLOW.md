# AI_WORKFLOW.md — Detailed Step-by-Step Workflow

This file defines the complete, ordered workflow that all AI agents must follow when working on tasks in this codebase. It covers six phases: Discovery, Analysis, Design, Implementation, Verification, and Documentation/Completion.

---

## Phase 1: Discovery

The goal of this phase is to orient yourself within the project and understand the full context before making any changes.

### Step 1.1: Read the Repository README

- Open the repository root `README.md`
- Understand the project's purpose, architecture, and technology stack
- Note the monorepo structure (apps, packages, shared libraries)
- Identify the package/workspace relevant to your task

### Step 1.2: Read .ai/AGENTS.md

- Understand your responsibilities and limitations as an AI agent
- Internalize the project philosophy (Clean Architecture, SOLID, etc.)
- Review the code review expectations so you know what you'll be judged against

### Step 1.3: Read .ai/PROJECT_STRUCTURE.md

- Understand the folder layout of the monorepo
- Note where shared code lives
- Understand how modules are organized
- Identify where your changes will go

### Step 1.4: Read Domain-Specific Rule Files

Based on the nature of your task, read the relevant rule files:

| Task Type | Additional Files |
|-----------|-----------------|
| API work | `.ai/API_CONVENTIONS.md` if it exists |
| Database work | `.ai/PRISMA_RULES.md` if it exists |
| UI work | `.ai/UI_CONVENTIONS.md` if it exists |
| Testing | `.ai/TESTING_GUIDELINES.md` if it exists |
| General | Fall back to `.ai/AI_RULES.md` and `.ai/AI_CHECKLIST.md` |

### Step 1.5: Search for Existing Implementations Similar to the Task

Use the search tools to find analogous code in the codebase:

```bash
# Find similar services
grep -r "class.*Service" --include="*.ts" apps/api/src/modules/

# Find similar controllers
grep -r "class.*Controller" --include="*.ts" apps/api/src/modules/

# Find similar DTOs
find apps/api/src/modules -name "*.dto.ts" | head -20

# Find similar Prisma queries
grep -r "prisma\." --include="*.ts" apps/api/src/ | head -30
```

Read at least 2-3 existing implementations to understand the pattern before proceeding.

---

## Phase 2: Analysis

The goal of this phase is to identify exactly what needs to change and understand the full impact of those changes.

### Step 2.1: Identify the Exact Files That Need Changes

Create an exhaustive list of files that will be:

- **Created**: New files needed (services, controllers, DTOs, tests)
- **Modified**: Existing files that need edits
- **Deleted**: Files that need removal (rare)

Be specific — include the full file paths relative to the workspace root.

### Step 2.2: Read All Those Files Completely

- For every file you plan to modify, read it in its entirety
- Understand the imports, the class structure, the method signatures
- Note any dependencies on other modules or services
- Understand how errors are currently handled in each file

### Step 2.3: Identify Patterns Used

For each file you will modify or create, identify:

- **Naming conventions**: camelCase for variables, PascalCase for classes, kebab-case for files
- **Decorator patterns**: `@Controller()`, `@Injectable()`, `@Module()`, `@Get()`, etc.
- **Error handling**: Try/catch, custom exceptions, exception filters
- **Dependency injection**: How are providers registered and injected
- **Testing**: `describe`/`it` structure, mocks, test setup

### Step 2.4: Check for Shared Utilities

Before writing any new code, confirm that no shared utility already exists:

- Search `@/common/` or `@/shared/` for relevant helpers
- Check `src/common/decorators/` for custom decorators
- Check `src/common/filters/` for exception filters
- Check `src/common/interceptors/` for interceptors
- Check `src/common/guards/` for guards
- Check `src/common/dto/` for shared DTOs
- Check `src/common/interfaces/` for shared interfaces
- Check `src/utils/` for utility functions

### Step 2.5: Verify the Data Flow

Trace the data flow for the feature you're implementing:

```
HTTP Request
  → Controller (parse, validate)
    → Service (business logic)
      → Prisma Service (data access)
        → Database
      ← Prisma Service
    ← Service
  ← Controller
← HTTP Response
```

For each stage, understand:
- What data is expected (DTO)
- What validations are applied
- What transformations occur
- What errors can be thrown
- What data is returned

### Step 2.6: Identify Security Boundaries

Map the security requirements:

- Is authentication required? Which guard?
- Is authorization required? Which roles/permissions?
- Is the data sensitive? Should it be sanitized?
- Are there rate limiting concerns?
- Are there CORS considerations?
- Are there file upload or binary data concerns?

---

## Phase 3: Design

The goal of this phase is to design the solution before writing any code.

### Step 3.1: Determine Which Modules Are Affected

List all modules that will be touched by this change:

- **Primary module**: The module where the main logic lives
- **Supporting modules**: Modules that provide dependencies (Auth, Prisma, etc.)
- **Shared modules**: Any changes to common/shared code
- **Consumer modules**: Any modules that call the new API

For each module, note:
- The module's public API (exports)
- What needs to be added to the module's exports
- What new providers need to be registered

### Step 3.2: Design the Solution Using Existing Patterns

Base your design on the patterns observed in Phase 2:

- If the existing pattern for a CRUD resource is: `Service` → `Controller` → `Module`, follow the same
- If the existing pattern for query parameters is a dedicated `QueryDto` class, create one
- If the existing error handling pattern is: service throws `NotFoundException` → controller catches via filter, replicate it

**Do not invent new patterns** unless there is strong justification and you've asked for guidance.

### Step 3.3: Check If New DTOs, Services, or Modules Are Needed

Create a checklist:

- [ ] Is a new DTO needed for the request body? → Create `dto/create-resource.dto.ts`
- [ ] Is a new DTO needed for query parameters? → Create `dto/resource-query.dto.ts`
- [ ] Is a new DTO needed for the response? → Create `dto/resource-response.dto.ts`
- [ ] Is a new service needed? → Create `resource.service.ts`
- [ ] Is a new controller needed? → Create `resource.controller.ts`
- [ ] Is a new module needed? → Create `resource.module.ts` + register in parent module
- [ ] Are new guards needed? → Create in `common/guards/` or module-level
- [ ] Are new decorators needed? → Create in `common/decorators/`

### Step 3.4: Plan the Database Changes (If Any)

If the task involves database changes, design:

- **New models**: Name, fields, types, relations, indexes
- **New fields**: Field name, type, default value, optional/required, relation
- **New enums**: Enum name, values
- **Migrations**: Note that a new migration must be created, never modify existing ones
- **Seed data**: Check if seed data is needed for the new model

All database models must follow:
- PascalCase, singular names (e.g., `CourseEnrollment`, not `course_enrollments`)
- UUID primary keys (`@id @default(uuid())`)
- `createdAt` and `updatedAt` fields
- Proper mixin or implicit relations with `onDelete` behavior
- Indexes on foreign keys for query performance

### Step 3.5: Design API Endpoints Following REST Conventions

| Action | Method | Endpoint | Body | Response |
|--------|--------|----------|------|----------|
| List | GET | `/api/resource` | Query DTO | `{ data: Resource[], total, page, limit }` |
| Get one | GET | `/api/resource/:id` | — | `{ data: Resource }` |
| Create | POST | `/api/resource` | Create DTO | `{ data: Resource }` (201) |
| Update | PUT | `/api/resource/:id` | Update DTO | `{ data: Resource }` |
| Patch | PATCH | `/api/resource/:id` | Partial DTO | `{ data: Resource }` |
| Delete | DELETE | `/api/resource/:id` | — | `{ message: 'Deleted' }` (200) |

Naming rules:
- Use plural nouns for resources: `/api/users`, `/api/courses`
- Use kebab-case for multi-word resources: `/api/course-categories`
- Nest related resources: `/api/courses/:courseId/lessons`
- Use query parameters for filtering, sorting, pagination
- Use path parameters for resource identification

### Step 3.6: Plan Error Handling Strategy

For each endpoint, identify:

- **400 Bad Request**: Validation errors (class-validator) — handled globally by `ValidationPipe`
- **401 Unauthorized**: Missing or invalid token — handled by `AuthGuard`
- **403 Forbidden**: Valid token but insufficient permissions — thrown by service
- **404 Not Found**: Resource doesn't exist — thrown by service as `NotFoundException`
- **409 Conflict**: Duplicate resource or state conflict — thrown by service as `ConflictException`
- **500 Internal Server Error**: Unexpected error — caught by global exception filter

Define which service methods throw which exceptions, and ensure consistency.

---

## Phase 4: Implementation

The goal of this phase is to write the code following the design from Phase 3.

### Step 4.1: Start with Type Definitions

Create or update type definitions first:

```typescript
// types/resource.types.ts (or within the DTO file)
export interface ResourceFilter {
  status?: ResourceStatus;
  categoryId?: string;
  search?: string;
}

export interface ResourceListResult {
  data: Resource[];
  total: number;
  page: number;
  limit: number;
}
```

Types drive everything else. Get them right first.

### Step 4.2: Implement Data Access Layer (Prisma)

If using Prisma:

```typescript
// resource.repository.ts (optional, or inline in service)
@Injectable()
export class ResourceRepository {
  constructor(private prisma: PrismaService) {}

  async findAll(filter: ResourceFilter, pagination: PaginationDto) {
    const where = this.buildWhere(filter);
    const [data, total] = await this.prisma.$transaction([
      this.prisma.resource.findMany({
        where,
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
        orderBy: { createdAt: 'desc' },
        include: { category: true },
      }),
      this.prisma.resource.count({ where }),
    ]);
    return { data, total, page: pagination.page, limit: pagination.limit };
  }

  async findById(id: string) {
    return this.prisma.resource.findUnique({
      where: { id },
      include: { category: true },
    });
  }

  async create(data: CreateResourceDto) {
    return this.prisma.resource.create({ data });
  }

  async update(id: string, data: UpdateResourceDto) {
    return this.prisma.resource.update({ where: { id }, data });
  }

  async delete(id: string) {
    return this.prisma.resource.delete({ where: { id } });
  }

  private buildWhere(filter: ResourceFilter): Prisma.ResourceWhereInput {
    const where: Prisma.ResourceWhereInput = {};
    if (filter.status) where.status = filter.status;
    if (filter.categoryId) where.categoryId = filter.categoryId;
    if (filter.search) where.name = { contains: filter.search, mode: 'insensitive' };
    return where;
  }
}
```

### Step 4.3: Implement Services

```typescript
// resource.service.ts
@Injectable()
export class ResourceService {
  constructor(
    private resourceRepository: ResourceRepository,
    private logger: LoggerService,
  ) {}

  async findAll(filter: ResourceFilter, pagination: PaginationDto) {
    return this.resourceRepository.findAll(filter, pagination);
  }

  async findById(id: string) {
    const resource = await this.resourceRepository.findById(id);
    if (!resource) {
      throw new NotFoundException(`Resource with ID ${id} not found`);
    }
    return resource;
  }

  async create(dto: CreateResourceDto) {
    const existing = await this.resourceRepository.findByName(dto.name);
    if (existing) {
      throw new ConflictException(`Resource with name '${dto.name}' already exists`);
    }
    return this.resourceRepository.create(dto);
  }

  async update(id: string, dto: UpdateResourceDto) {
    await this.findById(id); // ensures exists
    return this.resourceRepository.update(id, dto);
  }

  async delete(id: string) {
    await this.findById(id); // ensures exists
    await this.resourceRepository.delete(id);
    return { message: 'Resource deleted successfully' };
  }
}
```

### Step 4.4: Implement Controllers

```typescript
// resource.controller.ts
@ApiTags('Resources')
@Controller('resources')
@UseGuards(JwtAuthGuard)
export class ResourceController {
  constructor(private resourceService: ResourceService) {}

  @Get()
  @ApiOperation({ summary: 'List all resources with pagination and filtering' })
  @ApiResponse({ status: 200, description: 'Paginated list of resources' })
  async findAll(
    @Query() query: ResourceQueryDto,
  ) {
    const result = await this.resourceService.findAll(query, query);
    return new ApiResponse(result.data, 'Resources retrieved successfully', result.total, result.page, result.limit);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a resource by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'The resource' })
  @ApiResponse({ status: 404, description: 'Resource not found' })
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    const resource = await this.resourceService.findById(id);
    return new ApiResponse(resource, 'Resource retrieved successfully');
  }

  @Post()
  @ApiOperation({ summary: 'Create a new resource' })
  @ApiResponse({ status: 201, description: 'Resource created' })
  @ApiResponse({ status: 409, description: 'Resource with this name already exists' })
  async create(@Body(ValidationPipe) dto: CreateResourceDto) {
    const resource = await this.resourceService.create(dto);
    return new ApiResponse(resource, 'Resource created successfully');
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a resource' })
  @ApiResponse({ status: 200, description: 'Resource updated' })
  @ApiResponse({ status: 404, description: 'Resource not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(ValidationPipe) dto: UpdateResourceDto,
  ) {
    const resource = await this.resourceService.update(id, dto);
    return new ApiResponse(resource, 'Resource updated successfully');
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a resource' })
  @ApiResponse({ status: 200, description: 'Resource deleted' })
  @ApiResponse({ status: 404, description: 'Resource not found' })
  async delete(@Param('id', ParseUUIDPipe) id: string) {
    await this.resourceService.delete(id);
    return new ApiResponse(null, 'Resource deleted successfully');
  }
}
```

### Step 4.5: Add DTOs and Validation

```typescript
// dto/create-resource.dto.ts
export class CreateResourceDto {
  @ApiProperty({ example: 'Introduction to TypeScript' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ example: 'A comprehensive guide to TypeScript...', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ example: 'active', enum: ResourceStatus })
  @IsEnum(ResourceStatus)
  @IsNotEmpty()
  status: ResourceStatus;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  @IsNotEmpty()
  categoryId: string;
}

// dto/update-resource.dto.ts
export class UpdateResourceDto extends PartialType(CreateResourceDto) {}

// dto/resource-query.dto.ts
export class ResourceQueryDto extends PaginationDto {
  @ApiProperty({ required: false, enum: ResourceStatus })
  @IsOptional()
  @IsEnum(ResourceStatus)
  status?: ResourceStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
```

### Step 4.6: Add Swagger Documentation

Every endpoint must be fully documented with Swagger decorators. This is non-negotiable. See Step 4.4 for the decorator patterns.

### Step 4.7: Wire Up Modules

```typescript
// resource.module.ts
@Module({
  imports: [PrismaModule, LoggerModule],
  controllers: [ResourceController],
  providers: [ResourceService, ResourceRepository],
  exports: [ResourceService],
})
export class ResourceModule {}
```

Then register the module in the parent module:

```typescript
// app.module.ts (or feature module)
@Module({
  imports: [
    ResourceModule,
    // other modules
  ],
})
export class AppModule {}
```

### Step 4.8: Write Tests

```typescript
// resource.service.spec.ts
describe('ResourceService', () => {
  let service: ResourceService;
  let repository: jest.Mocked<ResourceRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ResourceService,
        {
          provide: ResourceRepository,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            findByName: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ResourceService>(ResourceService);
    repository = module.get(ResourceRepository) as jest.Mocked<ResourceRepository>;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findById', () => {
    it('should return resource when found', async () => {
      const mockResource = { id: '1', name: 'Test' };
      repository.findById.mockResolvedValue(mockResource);
      const result = await service.findById('1');
      expect(result).toEqual(mockResource);
    });

    it('should throw NotFoundException when not found', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.findById('1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should throw ConflictException when name exists', async () => {
      repository.findByName.mockResolvedValue({ id: '1', name: 'Existing' });
      await expect(service.create({ name: 'Existing' } as any)).rejects.toThrow(ConflictException);
    });

    it('should create resource when name is unique', async () => {
      repository.findByName.mockResolvedValue(null);
      repository.create.mockResolvedValue({ id: '1', name: 'New' });
      const result = await service.create({ name: 'New' } as any);
      expect(result).toEqual({ id: '1', name: 'New' });
    });
  });
});
```

---

## Phase 5: Verification

The goal of this phase is to verify the correctness, safety, and completeness of the implementation.

### Step 5.1: Run TypeScript Compilation Check

```bash
npm run typecheck
# or
npx tsc --noEmit
```

Fix all type errors. There must be zero TypeScript compilation errors.

### Step 5.2: Run Linter

```bash
npm run lint
# or
npx eslint . --ext .ts,.tsx
```

Fix all lint errors. There must be zero lint errors and zero warnings.

### Step 5.3: Run Tests

```bash
# Unit tests
npm run test

# Specific file
npm run test -- --testPathPattern="resource.service.spec"

# E2E tests (if applicable)
npm run test:e2e
```

All tests must pass. If any tests fail:
1. Determine if the failure is caused by your changes
2. If yes, fix the code or update the tests to match the new behavior
3. If no (pre-existing flaky test), note it in the PR description

### Step 5.4: Verify API Endpoints Work

If you can run the application:

1. Start the dev server: `npm run start:dev`
2. Hit the new endpoints with curl or a REST client
3. Verify:
   - Happy path returns correct data with correct status code
   - Validation errors return 400 with proper error messages
   - Missing resources return 404
   - Unauthorized access returns 401
   - Forbidden access returns 403

### Step 5.5: Check for Security Issues

Run through the security checklist again:

- [ ] Authentication applied to all protected endpoints
- [ ] Authorization checks in place for sensitive operations
- [ ] Input validated on all mutation endpoints
- [ ] No secrets exposed in code or responses
- [ ] SQL injection prevented (using Prisma parameterized queries)
- [ ] XSS prevented (React escaping, no dangerouslySetInnerHTML)
- [ ] No mass assignment vulnerabilities
- [ ] CORS configured appropriately

### Step 5.6: Verify No Existing Functionality Is Broken

- Run the full test suite
- Check that existing API endpoints still return the same responses (contract tests)
- Verify that the database migration is backwards-compatible if rolling back is needed
- Check that any deprecated endpoints are still operational during the deprecation period

---

## Phase 6: Documentation and Completion

The goal of this phase is to ensure everything is documented and the task is fully complete.

### Step 6.1: Update Relevant Documentation

- If you added a new module, create or update the module-level README
- If you changed an API contract, update the API documentation
- If you added environment variables, update `.env.example`
- If you added a new package dependency, update the workspace documentation

### Step 6.2: Generate or Update Swagger

Ensure the Swagger/OpenAPI documentation reflects the new endpoints:

```bash
# Start the app and visit /api/docs (or wherever Swagger UI is mounted)
```

Verify that:
- All new endpoints appear in the Swagger UI
- All DTOs have proper examples and descriptions
- All response schemas are accurate
- All auth requirements are indicated with the padlock icon

### Step 6.3: Summarize What Was Done

Write a clear summary of the changes, including:

1. **What was implemented**: Brief description of the feature or fix
2. **Files created**: List of new files with their purpose
3. **Files modified**: List of changed files with what changed
4. **Database changes**: Any schema changes or new migrations
5. **Configuration changes**: New environment variables or config options
6. **API changes**: New or modified endpoints

### Step 6.4: List Any Follow-Up Items

Identify any remaining work that was outside the scope of the current task:

- Backlog items for future sprints
- Performance optimizations that could be done later
- Technical debt that was introduced (intentionally)
- Tests that should be added in a follow-up
- Migration steps that need to be run in production
- Deprecation notices for any old endpoints or features

---

## Workflow Summary Diagram

```
 DISCOVERY
    ↓
  ANALYSIS
    ↓
  DESIGN
    ↓
IMPLEMENTATION
    ↓
 VERIFICATION
    ↓
COMPLETION
```

Each phase feeds into the next. Do not skip phases. Do not reorder phases. If you discover new information in a later phase that invalidates decisions made in an earlier phase, go back and revisit the earlier phase before proceeding.
