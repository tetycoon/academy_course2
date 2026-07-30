# Database Design & Management Rules

## Table of Contents
1. [Purpose & Scope](#purpose--scope)
2. [ORM & Tools](#orm--tools)
3. [Migrations](#migrations)
4. [Schema Design Principles](#schema-design-principles)
5. [Naming Conventions](#naming-conventions)
6. [Standard Model Fields](#standard-model-fields)
7. [Soft Delete Pattern](#soft-delete-pattern)
8. [Relations](#relations)
9. [Indexing Strategy](#indexing-strategy)
10. [Transactions](#transactions)
11. [Query Optimization](#query-optimization)
12. [Pagination](#pagination)
13. [Seed Data](#seed-data)
14. [Environment-Specific Configurations](#environment-specific-configurations)
15. [Data Validation at Database Level](#data-validation-at-database-level)
16. [Audit Fields & History](#audit-fields--history)
17. [Performance Monitoring](#performance-monitoring)
18. [Good & Bad Examples](#good--bad-examples)
19. [Checklist](#checklist)

---

## Purpose & Scope

This document defines the **mandatory** rules for database design, schema management, query patterns, and data integrity within this project. All developers **must** follow these rules to ensure the database remains consistent, performant, and maintainable as the application grows.

The project uses **PostgreSQL** as the database engine and **Prisma** as the ORM layer. Direct SQL modifications to the database are **strictly forbidden** outside of Prisma migrations.

---

## ORM & Tools

### Prisma Is the Only ORM

- **Prisma** is the sole ORM approved for database access.
- No raw SQL queries unless absolutely necessary and approved (e.g., complex reporting queries that Prisma cannot optimize).
- No other ORMs (TypeORM, Sequelize, MikroORM, Knex) are allowed.
- Prisma Client is the single source of truth for database interactions.

### Project Setup

```prisma
// schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

### Importing Prisma Client

```typescript
// Always use the singleton PrismaService
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.user.findMany();
  }
}
```

### PrismaService Singleton

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

---

## Migrations

### Golden Rule: Never Edit Existing Migrations

Once a migration has been generated and applied, it is **immutable**. Any schema changes require a **new** migration.

### Migration Workflow

```bash
# 1. Edit schema.prisma with your changes
# 2. Generate a new migration
npx prisma migrate dev --name add_course_reviews

# 3. Review the generated SQL in the migrations folder
# 4. Apply the migration
npx prisma migrate deploy

# 5. Regenerate the Prisma client
npx prisma generate
```

### Migration Naming Convention

Migrations must have descriptive, kebab-case names:

```
20240101000001_add_course_reviews/
20240102000002_add_category_field_to_courses/
20240103000003_remove_legacy_rating_column/
```

### Migration Commands by Environment

| Environment | Command                              | Purpose                        |
|-------------|--------------------------------------|--------------------------------|
| Development | `npx prisma migrate dev`             | Create & apply migrations      |
| Test        | `npx prisma migrate dev`             | Same as dev                    |
| Staging     | `npx prisma migrate deploy`          | Apply pending migrations       |
| Production  | `npx prisma migrate deploy`          | Apply pending migrations       |
| CI/CD       | `npx prisma migrate deploy`          | Apply pending migrations       |

### Migration Safety Rules

1. Never run `npx prisma migrate reset` in production.
2. Always back up the database before applying migrations in production.
3. Review the generated SQL before committing the migration.
4. Test migrations on a staging environment first.
5. Avoid long-running migrations that lock large tables for extended periods.
6. Use `prisma migrate deploy` (not `prisma migrate dev`) in production.

### Handling Migration Conflicts

When multiple developers create migrations:

```bash
# 1. Get latest from main
git pull origin main

# 2. Resolve any schema.prisma conflicts manually

# 3. Rebase your migration
npx prisma migrate resolve --applied <your-migration-name>

# 4. Create a new migration on top
npx prisma migrate dev --name resolve_conflicts
```

---

## Schema Design Principles

### Normalization

1. **Third Normal Form (3NF)** is the minimum standard.
2. Avoid storing computed/derived data that can be calculated from other fields.
3. Denormalization is allowed **only** for performance optimization and must be documented.

### Data Types

| Prisma Type   | PostgreSQL Type   | Usage                                       |
|---------------|-------------------|---------------------------------------------|
| `String`      | `TEXT` or `VARCHAR` | Names, descriptions, emails, tokens        |
| `Int`         | `INTEGER`         | Counts, numeric IDs (avoid as PK)           |
| `Float`       | `REAL`            | Degrees, percentages                        |
| `Decimal`     | `DECIMAL(65,30)`  | Money, precise calculations                 |
| `Boolean`     | `BOOLEAN`         | Flags, toggles                              |
| `DateTime`    | `TIMESTAMP(3)`    | Dates and times (always UTC)                |
| `Json`        | `JSONB`           | Flexible metadata, configuration            |
| `Bytes`       | `BYTEA`           | Binary data, hashed tokens                  |
| `BigInt`      | `BIGINT`          | Large numbers                               |

### Field Rules

1. Every field must have an appropriate default value where sensible.
2. Boolean fields must be non-nullable with a default.
3. String fields must have explicit `@db.VarChar(n)` for short strings.
4. Text fields with unbounded length use the default `String` type (maps to `TEXT`).

---

## Naming Conventions

### Prisma Schema Conventions

| Element        | Convention       | Example                    |
|----------------|------------------|----------------------------|
| Model name     | PascalCase       | `Course`, `User`, `Lesson` |
| Field name     | camelCase        | `firstName`, `createdAt`   |
| Enum name      | PascalCase       | `Role`, `CourseLevel`      |
| Enum value     | UPPER_SNAKE_CASE | `ADMIN`, `BEGINNER`        |
| Relation name  | camelCase        | `createdBy`, `category`    |
| Composite key  | camelCase        | `userId_courseId`          |

### Database-Level Naming (Handled by Prisma)

Prisma handles the mapping to snake_case at the database level. You should never need to write raw SQL with column names.

```prisma
// Prisma handles: createdAt -> created_at, updatedAt -> updated_at
// @map and @@map are used for explicit mapping if needed

model User {
  id        String   @id @default(uuid()) @map("id")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("users")
}
```

---

## Standard Model Fields

### Every Model Must Have

```prisma
model Course {
  id        String   @id @default(uuid())
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  // ... business fields ...
}
```

### Field Justification

| Field       | Type       | Required | Purpose                                           |
|-------------|------------|----------|---------------------------------------------------|
| `id`        | `String`   | Yes      | UUID v4 primary key                               |
| `createdAt` | `DateTime` | Yes      | Timestamp of record creation                      |
| `updatedAt` | `DateTime` | Yes      | Timestamp of last update (auto-managed by Prisma) |
| `deletedAt` | `DateTime?`| No*       | Soft delete timestamp (optional, see pattern)     |

### Why UUID Over Auto-Increment

1. **Global uniqueness** — No collision risk across distributed systems.
2. **Security** — No sequential IDs that expose record count or enable enumeration attacks.
3. **Merging** — Safe to merge records from different databases.
4. **Client-side generation** — Can generate IDs before persisting.

---

## Soft Delete Pattern

### Implementation

```prisma
model Course {
  id        String    @id @default(uuid())
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?
}
```

### Query Filtering (Global Middleware)

```typescript
// prisma/middleware/soft-delete.middleware.ts
import { PrismaService } from '../prisma/prisma.service';

export function setupSoftDeleteMiddleware(prisma: PrismaService) {
  const models = ['Course', 'User', 'Lesson', 'Category'];

  prisma.$use(async (params, next) => {
    if (models.includes(params.model)) {
      // Intercept findMany, findFirst, findUnique
      if (params.action.startsWith('find')) {
        if (!params.args) params.args = {};
        if (!params.args.where) params.args.where = {};
        params.args.where.deletedAt = null;
      }

      // Intercept update
      if (params.action === 'update') {
        params.action = 'updateMany';
        if (!params.args) params.args = {};
        params.args.where = { ...params.args.where, deletedAt: null };
      }

      // Intercept delete -> soft delete
      if (params.action === 'delete') {
        params.action = 'update';
        params.args.data = { deletedAt: new Date() };
      }

      // Intercept deleteMany -> soft delete
      if (params.action === 'deleteMany') {
        params.action = 'updateMany';
        params.args.data = { deletedAt: new Date() };
      }
    }
    return next(params);
  });
}
```

### Querying Deleted Records

```typescript
// To include soft-deleted records
await prisma.course.findMany({
  where: { deletedAt: { not: null } },
});

// To find all including deleted
await prisma.course.findMany({
  where: { deletedAt: undefined }, // bypasses middleware
});
```

### Restoration

```typescript
async restore(id: string) {
  return this.prisma.course.update({
    where: { id },
    data: { deletedAt: null },
  });
}
```

### When to NOT Use Soft Delete

- Join tables / many-to-many relations where deletion is permanent.
- Log/tracking tables where records are appended only.
- Temporary or cache data.
- Hard-delete physically when GDPR right-to-erasure is exercised.

---

## Relations

### Defining Relations

```prisma
model User {
  id       String   @id @default(uuid())
  courses  Course[] // User has many courses
  reviews  Review[] // User has many reviews
}

model Course {
  id          String   @id @default(uuid())
  creatorId   String
  creator     User     @relation(fields: [creatorId], references: [id])
  categoryId  String
  category    Category @relation(fields: [categoryId], references: [id])
  lessons     Lesson[]
  reviews     Review[]

  @@index([creatorId])
  @@index([categoryId])
}
```

### Explicit Relation Names

Always use explicit `@relation` names to avoid Prisma generating ambiguous names.

```prisma
// ✅ Good — explicit relation names
model User {
  id               String   @id @default(uuid())
  createdCourses   Course[] @relation("CourseCreator")
  taughtCourses    Course[] @relation("CourseTeacher")
}

model Course {
  id        String @id @default(uuid())
  creatorId String
  creator   User   @relation("CourseCreator", fields: [creatorId], references: [id])
  teacherId String
  teacher   User   @relation("CourseTeacher", fields: [teacherId], references: [id])
}

// ❌ Bad — ambiguous, Prisma will produce confusing relation names
model User {
  id      String   @id @default(uuid())
  courses Course[]
}
```

### One-to-One Relations

```prisma
model User {
  id      String      @id @default(uuid())
  profile Profile?
}

model Profile {
  id     String @id @default(uuid())
  userId String @unique
  user   User   @relation(fields: [userId], references: [id])
}
```

### Many-to-Many Relations

```prisma
// Explicit join table (preferred for additional fields)
model Enrollment {
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  courseId  String
  course    Course   @relation(fields: [courseId], references: [id])
  enrolledAt DateTime @default(now())
  completed Boolean  @default(false)
  grade     Decimal?

  @@id([userId, courseId])
  @@index([courseId])
}

// Implicit many-to-many (use only when no extra fields needed)
model User {
  id      String    @id @default(uuid())
  courses Course[]
}

model Course {
  id    String @id @default(uuid())
  users User[]
}
```

### Relation Deleting Rules

```prisma
model Lesson {
  id       String @id @default(uuid())
  courseId String
  course   Course @relation(fields: [courseId], references: [id], onDelete: Cascade)
}
```

| onDelete Behavior | When to Use                     |
|-------------------|---------------------------------|
| `Cascade`         | Child has no meaning without parent |
| `SetNull`         | Child can exist without parent  |
| `Restrict`        | Prevent deletion if children exist |
| `NoAction`        | Manual handling                 |

---

## Indexing Strategy

### Automatic Indexes

Prisma automatically indexes:
- Primary keys (`@id`)
- Fields with `@unique`

### Required Manual Indexes

```prisma
model Course {
  id         String   @id @default(uuid())
  title      String
  slug       String   @unique
  creatorId  String
  categoryId String
  published  Boolean  @default(false)
  price      Decimal
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([creatorId])        // Foreign key index
  @@index([categoryId])       // Foreign key index
  @@index([published])        // Frequently filtered boolean
  @@index([createdAt])        // Sort/order field
  @@index([price])            // Range/filter queries
  @@index([title])            // Text search prefix
}
```

### Index Rules

1. **Foreign keys** — Always index every foreign key field.
2. **Sort fields** — Index fields used in `orderBy` (typically `createdAt`).
3. **Filter fields** — Index fields used frequently in `where` clauses.
4. **Composite indexes** — For queries filtering on multiple fields.

#### Composite Index Example

```prisma
model Enrollment {
  userId    String
  courseId  String
  completed Boolean

  @@index([userId, completed])  // Queries: "find user's completed enrollments"
  @@index([courseId, completed]) // Queries: "find completed enrollments for course"
}
```

### What NOT to Index

1. Low-cardinality fields with few unique values (e.g., `gender` with only 3 values).
2. Fields never used in `where`, `orderBy`, or `join` operations.
3. Blob/text fields that are rarely searched.

### Monitoring Missing Indexes

```sql
-- Run this in development to find slow queries
-- Enable pg_stat_statements extension if available
SELECT query, calls, total_time, mean_time, rows
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;
```

---

## Transactions

### When to Use Transactions

Use transactions when you need **atomicity** — updating multiple records where all must succeed or all must fail.

#### ✅ Good — Transaction Required

```typescript
async enrollUserInCourse(userId: string, courseId: string) {
  return this.prisma.$transaction(async (tx) => {
    // 1. Check capacity
    const course = await tx.course.findUniqueOrThrow({
      where: { id: courseId },
      select: { capacity: true, _count: { select: { enrollments: true } } },
    });

    if (course._count.enrollments >= course.capacity) {
      throw new BadRequestException('Course is full');
    }

    // 2. Create enrollment
    const enrollment = await tx.enrollment.create({
      data: { userId, courseId },
    });

    // 3. Update course enrollment count (if denormalized)
    await tx.course.update({
      where: { id: courseId },
      data: { enrollmentCount: { increment: 1 } },
    });

    // 4. Create notification
    await tx.notification.create({
      data: {
        userId: course.creatorId,
        type: 'NEW_ENROLLMENT',
        message: `User ${userId} enrolled in course ${courseId}`,
      },
    });

    return enrollment;
  });
}
```

#### ❌ Bad — Missing Transaction

```typescript
async enrollUserInCourse(userId: string, courseId: string) {
  // If this fails after step 1, the user may be partially enrolled
  const course = await this.prisma.course.findUnique({ where: { id: courseId } });
  await this.prisma.enrollment.create({ data: { userId, courseId } });
  await this.prisma.course.update({
    where: { id: courseId },
    data: { enrollmentCount: { increment: 1 } },
  });
}
```

### Interactive Transactions

```typescript
// Preferred pattern — explicit transaction callback
await this.prisma.$transaction(async (tx) => {
  // All operations use `tx` instead of `this.prisma`
  const user = await tx.user.create({ data: { ... } });
  await tx.profile.create({ data: { userId: user.id, ... } });
  return user;
});
```

### Batch Operations

```typescript
// Batch creates within a transaction
await this.prisma.$transaction(
  users.map((user) => this.prisma.user.create({ data: user })),
);

// Batch updates
await this.prisma.$transaction(
  updates.map(({ id, data }) =>
    this.prisma.user.update({ where: { id }, data }),
  ),
);
```

### Transaction Isolation

```prisma
// Prisma uses PostgreSQL's default READ COMMITTED isolation
// For stricter isolation:
await this.prisma.$transaction(
  async (tx) => { /* ... */ },
  { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
);
```

---

## Query Optimization

### N+1 Query Prevention

#### ❌ Bad — N+1 Problem

```typescript
// This executes 1 query for courses + N queries for each course's creator
const courses = await this.prisma.course.findMany();
for (const course of courses) {
  const creator = await this.prisma.user.findUnique({
    where: { id: course.creatorId },
  });
  console.log(creator.name);
}
```

#### ✅ Good — Use `include`

```typescript
// Single query with JOIN
const courses = await this.prisma.course.findMany({
  include: {
    creator: { select: { id: true, name: true, email: true } },
  },
});
```

### Selecting Only Required Fields

#### ❌ Bad — Fetching Everything

```typescript
// Fetches all fields including password hash
return this.prisma.user.findMany();
```

#### ✅ Good — Selective Projection

```typescript
// Only fetch needed fields
return this.prisma.user.findMany({
  select: {
    id: true,
    name: true,
    email: true,
    role: true,
    createdAt: true,
  },
});
```

### Where Clause Optimization

```typescript
// ✅ Good — Indexed fields used in where
await this.prisma.course.findMany({
  where: {
    published: true,
    categoryId: categoryId,
    price: { gte: minPrice, lte: maxPrice },
  },
  orderBy: { createdAt: 'desc' },
  take: 20,
});

// ❌ Bad — Non-indexed field, no pagination
await this.prisma.course.findMany({
  where: {
    description: { contains: searchTerm }, // Full text search, no index
  },
});
```

### Using Raw Queries (When Absolutely Necessary)

```typescript
// Only for complex reporting that Prisma cannot optimize
await this.prisma.$queryRaw`
  SELECT c.id, c.title, COUNT(e.id) as enrollment_count
  FROM courses c
  LEFT JOIN enrollments e ON e.course_id = c.id
  WHERE c.published = true
  GROUP BY c.id, c.title
  HAVING COUNT(e.id) > 10
  ORDER BY enrollment_count DESC
  LIMIT 10;
`;
```

---

## Pagination

### Offset Pagination (Standard)

```typescript
async findAll({ skip = 0, take = 10 }: PaginationDto) {
  const [items, total] = await this.prisma.$transaction([
    this.prisma.course.findMany({
      skip,
      take,
      include: {
        creator: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    this.prisma.course.count(),
  ]);

  return {
    items,
    pagination: {
      skip,
      take,
      total,
      totalPages: Math.ceil(total / take),
      hasNextPage: skip + take < total,
      hasPreviousPage: skip > 0,
    },
  };
}
```

### Cursor-Based Pagination (For Large Datasets)

```typescript
async findAllCursor(cursor?: string, take: number = 10) {
  const items = await this.prisma.course.findMany({
    take: take + 1, // Fetch one extra to determine if there's a next page
    ...(cursor && {
      cursor: { id: cursor },
      skip: 1, // Skip the cursor itself
    }),
    orderBy: { createdAt: 'desc' },
  });

  const hasNextPage = items.length > take;
  if (hasNextPage) items.pop();

  return {
    items,
    pagination: {
      nextCursor: hasNextPage ? items[items.length - 1].id : null,
      hasNextPage,
    },
  };
}
```

---

## Seed Data

### Seed File Structure

```typescript
// prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create admin user
  const admin = await prisma.user.upsert({
    where: { email: 'admin@antonycourses.com' },
    update: {},
    create: {
      email: 'admin@antonycourses.com',
      name: 'Admin User',
      passwordHash: await bcrypt.hash('Admin@123456', 12),
      role: 'ADMIN',
    },
  });

  // Create categories
  const categories = await Promise.all([
    prisma.category.create({
      data: { name: 'Web Development', slug: 'web-development' },
    }),
    prisma.category.create({
      data: { name: 'Data Science', slug: 'data-science' },
    }),
    prisma.category.create({
      data: { name: 'Mobile Development', slug: 'mobile-development' },
    }),
    prisma.category.create({
      data: { name: 'DevOps', slug: 'devops' },
    }),
    prisma.category.create({
      data: { name: 'Design', slug: 'design' },
    }),
  ]);

  // Create sample courses
  await Promise.all(
    categories.map((cat, index) =>
      prisma.course.create({
        data: {
          title: `Introduction to ${cat.name}`,
          slug: `introduction-to-${cat.slug}`,
          description: `A comprehensive introduction to ${cat.name} for beginners.`,
          price: 49.99,
          published: true,
          creatorId: admin.id,
          categoryId: cat.id,
        },
      }),
    ),
  );

  console.log('✅ Seeding complete.');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

### Seed Configuration

```json
// package.json
{
  "prisma": {
    "seed": "ts-node prisma/seed.ts"
  }
}
```

### Seed Rules

1. Seed data must be idempotent (can run multiple times without duplicates).
2. Use `upsert` where possible to avoid duplication.
3. Never seed with real user data or sensitive information.
4. Include a reasonable variety of data to test all query patterns.
5. Seed data must be updated when the schema changes.

---

## Environment-Specific Configurations

### Database URL

```env
# .env (development)
DATABASE_URL="postgresql://user:password@localhost:5432/antony_courses_dev"

# .env.test
DATABASE_URL="postgresql://user:password@localhost:5432/antony_courses_test"

# .env.production
DATABASE_URL="postgresql://user:password@prod-host:5432/antony_courses_prod?sslmode=require"
```

### Prisma Configuration

```prisma
// schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}
```

---

## Data Validation at Database Level

### Unique Constraints

```prisma
model User {
  id    String @id @default(uuid())
  email String @unique // Enforced at DB level
}

model Course {
  id    String @id @default(uuid())
  slug  String @unique // URL-friendly identifier
}
```

### Default Values

```prisma
model Course {
  published Boolean @default(false)
  price     Decimal @default(0)
  rating    Decimal @default(0)
}
```

### Required Fields

```prisma
model User {
  name String // Required by default (no ? mark)
}
```

---

## Audit Fields & History

### Simple Audit Trail

```prisma
model AuditLog {
  id        String   @id @default(uuid())
  userId    String?
  action    String   // 'CREATE', 'UPDATE', 'DELETE'
  entity    String   // 'User', 'Course', etc.
  entityId  String
  oldValue  Json?
  newValue  Json?
  ipAddress String?
  createdAt DateTime @default(now())

  @@index([entity, entityId])
  @@index([userId])
  @@index([createdAt])
}
```

### Application-Level Auditing

```typescript
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    userId?: string;
    action: string;
    entity: string;
    entityId: string;
    oldValue?: any;
    newValue?: any;
    ipAddress?: string;
  }) {
    return this.prisma.auditLog.create({ data: params });
  }
}
```

---

## Performance Monitoring

### Query Logging (Development)

```typescript
// prisma/prisma.service.ts
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor() {
    super({
      log: process.env.NODE_ENV === 'development'
        ? ['query', 'info', 'warn', 'error']
        : ['error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
  }
}
```

### Slow Query Threshold

Add a custom middleware to log slow queries:

```typescript
prisma.$use(async (params, next) => {
  const before = Date.now();
  const result = await next(params);
  const after = Date.now();
  const duration = after - before;

  if (duration > 100) {
    // Log slow queries (>100ms)
    console.warn(`Slow query (${duration}ms): ${params.model}.${params.action}`);
  }

  return result;
});
```

---

## Good & Bad Examples

### Example 1: Creating a User with Profile

#### ✅ Good

```typescript
async createUser(dto: CreateUserDto) {
  return this.prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        passwordHash: await bcrypt.hash(dto.password, 12),
        profile: {
          create: {
            bio: dto.bio,
            avatarUrl: dto.avatarUrl,
          },
        },
      },
      include: {
        profile: true,
      },
    });
    return user;
  });
}
```

#### ❌ Bad

```typescript
async createUser(dto: any) {
  // No transaction, no relation handling, no type safety
  const user = await this.prisma.user.create({
    data: {
      email: dto.email,
      name: dto.name,
      passwordHash: dto.password, // Not hashed!
    },
  });
  await this.prisma.profile.create({
    data: {
      userId: user.id,
      bio: dto.bio,
    },
  });
  return user;
}
```

### Example 2: Listing Courses with Filtering

#### ✅ Good

```typescript
async findAll(query: CourseQueryDto) {
  const where: Prisma.CourseWhereInput = {
    deletedAt: null,
    ...(query.categoryId && { categoryId: query.categoryId }),
    ...(query.published !== undefined && { published: query.published }),
    ...(query.minPrice && { price: { gte: query.minPrice } }),
    ...(query.maxPrice && { price: { lte: query.maxPrice } }),
    ...(query.search && {
      OR: [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ],
    }),
  };

  const [courses, total] = await this.prisma.$transaction([
    this.prisma.course.findMany({
      where,
      skip: query.skip,
      take: query.take,
      include: {
        creator: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
      },
      orderBy: { [query.sort || 'createdAt']: query.order || 'desc' },
    }),
    this.prisma.course.count({ where }),
  ]);

  return { items: courses, total };
}
```

#### ❌ Bad

```typescript
async findAll(page: number, limit: number) {
  // No filtering, no search, no sorting, no total count
  return this.prisma.course.findMany({
    skip: (page - 1) * limit,
    take: limit,
  });
}
```

### Example 3: Handling Relations

#### ✅ Good

```typescript
async getCourseWithDetails(id: string) {
  return this.prisma.course.findUnique({
    where: { id },
    include: {
      creator: {
        select: { id: true, name: true, email: true, profile: true },
      },
      category: true,
      lessons: {
        orderBy: { order: 'asc' },
        select: { id: true, title: true, duration: true, order: true },
      },
      reviews: {
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true } },
        },
      },
      _count: {
        select: { enrollments: true, lessons: true, reviews: true },
      },
    },
  });
}
```

#### ❌ Bad

```typescript
async getCourseWithDetails(id: string) {
  const course = await this.prisma.course.findUnique({
    where: { id },
  });
  const creator = await this.prisma.user.findUnique({
    where: { id: course.creatorId },
  });
  const lessons = await this.prisma.lesson.findMany({
    where: { courseId: id },
  });
  return { ...course, creator, lessons }; // N+1 problem
}
```

### Example 4: Schema Design

#### ✅ Good

```prisma
model Enrollment {
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  courseId  String
  course    Course   @relation(fields: [courseId], references: [id])
  progress  Int      @default(0)
  completed Boolean  @default(false)
  grade     Decimal?
  createdAt DateTime @default(now())

  @@id([userId, courseId])
  @@index([userId, completed])
  @@index([courseId, completed])
  @@index([courseId])
}
```

#### ❌ Bad

```prisma
model Enrollment {
  id          Int    @id @default(autoincrement()) // Sequential ID
  user_id     Int                               // snake_case
  course_id   Int                               // snake_case
  progress    Int?
  is_complete Int?                              // Inconsistent naming and type
  createdAt   String @default("now()")          // Wrong type and default

  @@map("enrollments")
}
```

### Example 5: Indexing

#### ✅ Good

```prisma
model Lesson {
  id        String   @id @default(uuid())
  courseId  String
  title     String
  order     Int
  published Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([courseId])           // Foreign key
  @@index([courseId, order])    // Composite: ordering within course
  @@index([published])          // Filter
  @@index([courseId, published]) // Composite: find published lessons in course
}
```

#### ❌ Bad

```prisma
model Lesson {
  id        String   @id @default(uuid())
  courseId  String
  title     String
  order     Int
  published Boolean  @default(false)
  createdAt DateTime @default(now())

  // No indexes at all — every query is a full table scan
}
```

---

## Checklist

### Schema Design

- [ ] Model name is PascalCase, singular
- [ ] Every model has `id` (UUID), `createdAt`, `updatedAt`
- [ ] Soft delete implemented with `deletedAt DateTime?`
- [ ] Fields use camelCase
- [ ] Explicit `@relation` names used for all relations
- [ ] Foreign keys have `@@index`
- [ ] Frequently filtered fields have `@@index`
- [ ] Sort fields have `@@index`
- [ ] No sequential IDs used as primary keys
- [ ] `@unique` constraint on fields that must be unique
- [ ] Default values provided where appropriate

### Migration Workflow

- [ ] Schema changes always create a new migration
- [ ] Never edited an existing migration
- [ ] Reviewed generated SQL before committing
- [ ] Migration has a descriptive kebab-case name
- [ ] Migration tested on local database
- [ ] Prisma client regenerated after migration

### Query Patterns

- [ ] No N+1 queries (use `include` or `select`)
- [ ] Only required fields selected (use `select` or `include` with `select`)
- [ ] Pagination applied for all list queries
- [ ] Indexed fields used in `where`, `orderBy`, `join`
- [ ] Transactions used for multi-record operations
- [ ] No raw SQL unless absolutely necessary and approved
- [ ] Cursor-based pagination for large datasets

### Seed Data

- [ ] Seed script is idempotent
- [ ] Seed data covers all models and relations
- [ ] No sensitive/real data in seeds
- [ ] Seed updated when schema changes

### Code Review Checklist

- [ ] No raw SQL outside approved exceptions
- [ ] All queries use Prisma Client (not raw strings)
- [ ] Proper includes/selects to avoid N+1
- [ ] Indexes added for new foreign keys and filter fields
- [ ] Migrations are immutable (no edits to existing ones)
- [ ] Transaction boundaries correctly defined
- [ ] No sensitive fields (passwords, tokens) in select/return
- [ ] Soft delete middleware handles all models correctly
