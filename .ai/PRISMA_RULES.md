# Prisma ORM Rules

## Overview

This document defines standards for using Prisma ORM in this project. All database access MUST go through Prisma. These rules ensure consistent schema design, query performance, and migration workflows.

## Table of Contents

1. [Schema Standards](#1-schema-standards)
2. [UUID Primary Keys](#2-uuid-primary-keys)
3. [Timestamps](#3-timestamps)
4. [Soft Delete](#4-soft-delete)
5. [Indexes on Foreign Keys](#5-indexes-on-foreign-keys)
6. [Unique Constraints](#6-unique-constraints)
7. [Relations with onDelete](#7-relations-with-ondelete)
8. [Transactions](#8-transactions)
9. [Pagination](#9-pagination)
10. [No N+1 Queries](#10-no-n1-queries)
11. [No Raw SQL](#11-no-raw-sql)
12. [Migration Workflow](#12-migration-workflow)
13. [Seed Patterns](#13-seed-patterns)
14. [Prisma Service Setup](#14-prisma-service-setup)
15. [Query Performance](#15-query-performance)
16. [Checklist](#16-checklist)

---

## 1. Schema Standards

### Rule

- Model names: PascalCase, singular
- Field names: camelCase
- Table names: pluralized snake_case (Prisma does this automatically by default)
- Each model in its own logical section with clear comments

### Good Example

```prisma
// schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Core: User ───────────────────────────────────────
model User {
  id        String   @id @default(uuid())
  email     String   @unique
  password  String
  name      String
  role      Role     @default(STUDENT)
  avatarUrl String?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  courses    Course[]
  enrollments Enrollment[]
  reviews    Review[]

  @@map("users")
}

// ─── Core: Course ─────────────────────────────────────
model Course {
  id          String   @id @default(uuid())
  title       String
  description String   @db.Text
  price       Int      // Price in cents
  status      CourseStatus @default(DRAFT)
  categoryId  String
  instructorId String

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  category    Category    @relation(fields: [categoryId], references: [id])
  instructor  User        @relation(fields: [instructorId], references: [id])
  lessons     Lesson[]
  enrollments Enrollment[]
  reviews     Review[]

  @@index([categoryId])
  @@index([instructorId])
  @@index([status, createdAt])
  @@map("courses")
}
```

### Bad Example

```prisma
// ❌ Wrong naming conventions
model courses {                    // ❌ Should be PascalCase singular
  id        String   @id @default(uuid())
  Title     String                 // ❌ Should be camelCase
  CreatedAt DateTime               // ❌ Should be camelCase
  category_id String               // ❌ Should be camelCase
}

// ❌ No comments, no @@map
model Category { ... }
```

---

## 2. UUID Primary Keys

### Rule

ALL models MUST use UUID primary keys with `@default(uuid())`. NEVER use auto-increment integers.

### Good Example

```prisma
model User {
  id String @id @default(uuid())
  // ...
}

model Course {
  id String @id @default(uuid())
  // ...
}
```

### Bad Example

```prisma
model User {
  id Int @id @default(autoincrement()) // ❌ Use UUID for distributed systems
}

model Course {
  id String @id @default(cuid()) // ❌ Prefer uuid() over cuid()
}
```

### Why UUIDs?

- Globally unique across distributed systems
- No sequential enumeration (security)
- Can be generated client-side
- No conflicts with sharding/migration

---

## 3. Timestamps

### Rule

Every model MUST have:
- `createdAt DateTime @default(now())`
- `updatedAt DateTime @updatedAt`

### Good Example

```prisma
model Category {
  id        String   @id @default(uuid())
  name      String
  slug      String   @unique

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  courses Course[]

  @@map("categories")
}
```

### Bad Example

```prisma
model Category {
  id   String @id @default(uuid())
  name String
  // ❌ Missing createdAt and updatedAt
}
```

---

## 4. Soft Delete

### Rule

Use `deletedAt DateTime?` for entities that should not be hard-deleted. All queries MUST filter `deletedAt: null` by default.

### Good Example

```prisma
model User {
  id        String    @id @default(uuid())
  email     String    @unique
  deletedAt DateTime?
  // ...
}

// Service layer — always filter deletedAt
async function findAllUsers(): Promise<User[]> {
  return this.prisma.user.findMany({
    where: { deletedAt: null }, // ✅ Soft delete filter
  });
}

// Service layer — soft delete
async function deleteUser(id: string): Promise<void> {
  await this.prisma.user.update({
    where: { id },
    data: { deletedAt: new Date() }, // ✅ Soft delete
  });
}

// Admin query — include deleted
async function findAllUsersIncludingDeleted(): Promise<User[]> {
  return this.prisma.user.findMany({
    where: { deletedAt: { not: null } }, // Only deleted
  });
}
```

### Bad Example

```prisma
model User {
  // ❌ No soft delete
}

// ❌ Hard delete
async function deleteUser(id: string): Promise<void> {
  await this.prisma.user.delete({ where: { id } }); // ❌ Data lost forever
}

// ❌ Forgetting to filter deletedAt
async function findAllUsers(): Promise<User[]> {
  return this.prisma.user.findMany(); // ❌ Includes soft-deleted records
}
```

---

## 5. Indexes on Foreign Keys

### Rule

ALL foreign key fields MUST have an index (`@@index`). Also index frequently queried fields.

### Good Example

```prisma
model Course {
  id           String   @id @default(uuid())
  title        String
  categoryId   String
  instructorId String
  status       CourseStatus @default(DRAFT)
  createdAt    DateTime @default(now())

  category   Category @relation(fields: [categoryId], references: [id])
  instructor User     @relation(fields: [instructorId], references: [id])

  @@index([categoryId])      // ✅ Foreign key index
  @@index([instructorId])    // ✅ Foreign key index
  @@index([status])          // ✅ Frequently queried field
  @@index([status, createdAt]) // ✅ Composite index for common query pattern
}

model Enrollment {
  id       String @id @default(uuid())
  userId   String
  courseId String
  progress Int    @default(0)

  user   User   @relation(fields: [userId], references: [id])
  course Course @relation(fields: [courseId], references: [id])

  @@index([userId])          // ✅ Foreign key index
  @@index([courseId])        // ✅ Foreign key index
  @@unique([userId, courseId]) // ✅ Prevent duplicate enrollment
}
```

### Bad Example

```prisma
model Course {
  categoryId   String
  instructorId String

  category   Category @relation(fields: [categoryId], references: [id])
  instructor User     @relation(fields: [instructorId], references: [id])

  // ❌ Missing indexes on foreign keys
}

model Enrollment {
  userId   String
  courseId String
  // ❌ Missing indexes — N+1 will be very slow
}
```

---

## 6. Unique Constraints

### Rule

Use `@@unique` for compound unique constraints. Use `@unique` for single-field uniqueness.

### Good Example

```prisma
// Single field unique
model User {
  email String @unique
  slug  String @unique
}

// Compound unique (prevents duplicate enrollment)
model Enrollment {
  userId   String
  courseId String
  progress Int @default(0)

  user   User   @relation(fields: [userId], references: [id])
  course Course @relation(fields: [courseId], references: [id])

  @@unique([userId, courseId])
  @@index([userId])
  @@index([courseId])
}
```

### Bad Example

```prisma
model Enrollment {
  userId   String
  courseId String
  progress Int @default(0)

  // ❌ No unique constraint — user can enroll in same course multiple times
  // ❌ No indexes — queries will be slow
}
```

---

## 7. Relations with onDelete

### Rule

Always specify `onDelete` behavior for relations. Choose the appropriate action:

| Action | When to Use |
|--------|-------------|
| `Cascade` | Child records should be deleted with parent (e.g., delete lessons when course is deleted) |
| `SetNull` | Child records should remain but orphaned (e.g., set courseId to null when course is deleted) |
| `Restrict` | Prevent deletion if children exist (e.g., can't delete category with courses) |
| `NoAction` | Same as Restrict in PostgreSQL (deferrable) |

### Good Example

```prisma
model Category {
  id      String   @id @default(uuid())
  name    String
  courses Course[]

  @@map("categories")
}

model Course {
  id         String   @id @default(uuid())
  title      String
  categoryId String

  category Category @relation(fields: [categoryId], references: [id], onDelete: Restrict)

  lessons Lesson[]

  @@index([categoryId])
}

model Lesson {
  id        String @id @default(uuid())
  title     String
  courseId  String
  order     Int

  course Course @relation(fields: [courseId], references: [id], onDelete: Cascade)

  @@index([courseId])
}

model User {
  id          String       @id @default(uuid())
  name        String
  reviews     Review[]
}

model Review {
  id     String @id @default(uuid())
  userId String
  text   String

  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  course Course @relation(fields: [courseId], references: [id], onDelete: Cascade)

  @@unique([userId, courseId])
}
```

### Bad Example

```prisma
model Course {
  category Category @relation(fields: [categoryId], references: [id])
  // ❌ No onDelete specified — Prisma defaults to NoAction, but explicit is better

  lessons Lesson[]  // ❌ No onDelete Cascade — deleting course will fail if lessons exist
}
```

---

## 8. Transactions

### Rule

Use `$transaction` for multi-step operations that must be atomic. Use the interactive API for complex transactions.

### Good Example

```prisma
// Simple transaction (batch mode)
async function createCourseWithLessons(data: CreateCourseWithLessonsDto): Promise<Course> {
  const [course] = await this.prisma.$transaction([
    this.prisma.course.create({
      data: {
        title: data.title,
        description: data.description,
        price: data.price,
        categoryId: data.categoryId,
        instructorId: data.instructorId,
      },
    }),
    ...data.lessons.map((lesson, index) =>
      this.prisma.lesson.create({
        data: {
          title: lesson.title,
          content: lesson.content,
          order: index + 1,
          courseId: '', // Will be updated after course creation
        },
      }),
    ),
  ]);

  return course;
}

// Interactive transaction (recommended for complex logic)
async function enrollUserInCourse(userId: string, courseId: string): Promise<Enrollment> {
  return this.prisma.$transaction(async (tx) => {
    // Check if course exists and is published
    const course = await tx.course.findUnique({
      where: { id: courseId },
      select: { id: true, status: true, price: true, _count: { select: { enrollments: true } } },
    });

    if (!course) throw new NotFoundException('Course not found');
    if (course.status !== 'PUBLISHED') throw new BadRequestException('Course is not published');

    // Check for existing enrollment
    const existing = await tx.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });

    if (existing) throw new ConflictException('Already enrolled');

    // Create enrollment
    const enrollment = await tx.enrollment.create({
      data: { userId, courseId, progress: 0 },
    });

    // Create initial progress records for all lessons
    const lessons = await tx.lesson.findMany({
      where: { courseId },
      select: { id: true },
    });

    if (lessons.length > 0) {
      await tx.progress.createMany({
        data: lessons.map((lesson) => ({
          enrollmentId: enrollment.id,
          lessonId: lesson.id,
          completed: false,
        })),
      });
    }

    return enrollment;
  });
}
```

### Bad Example

```typescript
// ❌ No transaction — partial failure possible
async function enrollUserInCourse(userId: string, courseId: string): Promise<Enrollment> {
  const course = await this.prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new NotFoundException();

  const enrollment = await this.prisma.enrollment.create({
    data: { userId, courseId },
  });

  // ❌ If this fails, enrollment is already created
  const lessons = await this.prisma.lesson.findMany({ where: { courseId } });
  await this.prisma.progress.createMany({
    data: lessons.map((l) => ({ enrollmentId: enrollment.id, lessonId: l.id, completed: false })),
  });

  return enrollment;
}
```

---

## 9. Pagination

### Rule

Use `skip` / `take` for pagination. Always return total count for UI pagination.

### Good Example

```typescript
async function findAll(query: QueryCourseDto): Promise<PaginatedResult<Course>> {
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

  // Use $transaction for count + data in one go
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
    data: courses,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPreviousPage: page > 1,
    },
  };
}
```

### Bad Example

```typescript
// ❌ No pagination — returns all records
async function findAll(): Promise<Course[]> {
  return this.prisma.course.findMany(); // ❌ Could return millions of records
}

// ❌ Using offset without limit
async function findAll(page: number): Promise<Course[]> {
  return this.prisma.course.findMany({ skip: (page - 1) * 10 }); // ❌ No take — returns everything from offset
}

// ❌ Inefficient — separate queries without $transaction
async function findAll(page: number): Promise<{ data: Course[]; total: number }> {
  const courses = await this.prisma.course.findMany({ skip: (page - 1) * 10, take: 10 });
  const total = await this.prisma.course.count(); // ❌ These are separate transactions
  return { data: courses, total };
}
```

---

## 10. No N+1 Queries

### Rule

Use `include` or `select` to eagerly load related data. NEVER fetch related data in a loop.

### Good Example

```typescript
// ✅ Eager loading with include
async function getCoursesWithRelations(): Promise<Course[]> {
  return this.prisma.course.findMany({
    include: {
      category: true,
      instructor: { select: { id: true, name: true, email: true } },
      _count: { select: { enrollments: true, lessons: true } },
    },
  });
}

// ✅ Using select for specific fields (more efficient)
async function getCourseSummaries(): Promise<CourseSummary[]> {
  return this.prisma.course.findMany({
    select: {
      id: true,
      title: true,
      price: true,
      category: { select: { name: true } },
      instructor: { select: { name: true } },
      _count: { select: { enrollments: true } },
    },
  });
}

// ✅ Batch loading with Promise.all (when you must)
async function getCourseWithProgress(courseId: string, userId: string) {
  const course = await this.prisma.course.findUnique({
    where: { id: courseId },
    include: {
      lessons: { orderBy: { order: 'asc' } },
    },
  });

  // Single query for progress
  const progress = await this.prisma.progress.findMany({
    where: {
      enrollment: { userId, courseId },
    },
  });

  return { course, progress };
}
```

### Bad Example

```typescript
// ❌ N+1 query
async function getCourseList(): Promise<Course[]> {
  const courses = await this.prisma.course.findMany();

  // ❌ One query per course
  for (const course of courses) {
    course.category = await this.prisma.category.findUnique({
      where: { id: course.categoryId },
    });
  }

  return courses;
}

// ❌ N+1 in resolver
async function getCourseReviewCounts(): Promise<number[]> {
  const courses = await this.prisma.course.findMany();

  // ❌ Query in a loop
  const counts = await Promise.all(
    courses.map((c) =>
      this.prisma.review.count({ where: { courseId: c.id } }),
    ),
  );

  return counts;
}
// ✅ Better: use _count
```

---

## 11. No Raw SQL

### Rule

Use Prisma's query API. Raw SQL (`$queryRaw`, `$executeRaw`) is STRICTLY FORBIDDEN unless there is absolutely no Prisma alternative (approved by lead developer).

### Good Example

```typescript
// ✅ Use Prisma's API for all operations
async function getPublishedCourses(): Promise<Course[]> {
  return this.prisma.course.findMany({
    where: {
      status: 'PUBLISHED',
      deletedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    include: { category: true },
  });
}

// ✅ Use Prisma's aggregation
async function getCategoryStats(): Promise<{ categoryId: string; count: number }[]> {
  return this.prisma.course.groupBy({
    by: ['categoryId'],
    _count: { id: true },
    where: { deletedAt: null },
  });
}

// ✅ Use Prisma's native features before considering raw SQL
async function updateAllCoursePrices(percentage: number): Promise<void> {
  await this.prisma.course.updateMany({
    where: { deletedAt: null },
    data: { price: { multiply: percentage } },
  });
}
```

### Bad Example

```typescript
// ❌ Raw SQL when Prisma API exists
await this.prisma.$queryRaw`SELECT * FROM courses WHERE status = 'PUBLISHED'`;
// ❌ No type safety, no validation, SQL injection risk

// ❌ Raw SQL for simple query
await this.prisma.$executeRaw`UPDATE courses SET price = price * 1.1`;
// ✅ Prisma: this.prisma.course.updateMany({ data: { price: { multiply: 1.1 } } })
```

---

## 12. Migration Workflow

### Rule

Follow this strict workflow for database schema changes:

### Development Workflow

```bash
# 1. Modify schema.prisma
# 2. Create migration
npx prisma migrate dev --name descriptive_name

# 3. Generate Prisma Client
npx prisma generate

# 4. Apply to production
npx prisma migrate deploy
```

### Good Practices

```bash
# ✅ Good migration names
npx prisma migrate dev --name add-course-status-field
npx prisma migrate dev --name create-enrollment-table
npx prisma migrate dev --name add-unique-constraint-user-email

# ✅ Reset (development only — drops all data)
npx prisma migrate reset

# ✅ Check migration status
npx prisma migrate status
```

### Bad Practices

```bash
# ❌ Vague migration names
npx prisma migrate dev --name fix
npx prisma migrate dev --name update
npx prisma migrate dev --name changes

# ❌ Editing existing migration files after they've been applied
# ❌ Running migrate dev on production
```

### Migration Rules

- NEVER edit an applied migration file
- One logical change per migration
- Always test migrations on a copy of production data before deploying
- Use `migrate deploy` (not `migrate dev`) in CI/CD

---

## 13. Seed Patterns

### Rule

Use `prisma/seed.ts` for database seeding. Seeds MUST be idempotent (safe to run multiple times).

### Good Example

```typescript
// prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Seed roles if they don't exist (idempotent)
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN' },
  });

  // Seed admin user (idempotent)
  const adminEmail = 'admin@example.com';
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash('admin123', 12);
    await prisma.user.create({
      data: {
        email: adminEmail,
        password: hashedPassword,
        name: 'Admin User',
        role: 'ADMIN',
      },
    });
    console.log('Admin user created');
  }

  // Seed categories
  const categories = [
    { name: 'Web Development', slug: 'web-development' },
    { name: 'Mobile Development', slug: 'mobile-development' },
    { name: 'Data Science', slug: 'data-science' },
    { name: 'Design', slug: 'design' },
  ];

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
  }

  console.log('Categories seeded');

  // Seed sample courses (idempotent — check by slug)
  const instructor = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const webDevCategory = await prisma.category.findUnique({ where: { slug: 'web-development' } });

  if (instructor && webDevCategory) {
    const courseSlug = 'intro-to-react';
    const existingCourse = await prisma.course.findFirst({ where: { title: 'Introduction to React' } });

    if (!existingCourse) {
      await prisma.course.create({
        data: {
          title: 'Introduction to React',
          description: 'Learn React from scratch. Covers components, hooks, state management, and more.',
          price: 2999,
          status: 'PUBLISHED',
          categoryId: webDevCategory.id,
          instructorId: instructor.id,
        },
      });
    }
  }

  console.log('Seeding complete');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

### Configuration

```json
// package.json
{
  "prisma": {
    "seed": "ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seed.ts"
  }
}
```

### Bad Example

```typescript
// ❌ Not idempotent — will fail on second run
async function main() {
  await prisma.user.create({
    data: { email: 'admin@example.com', password: 'admin123', name: 'Admin', role: 'ADMIN' },
  });
  // ❌ Throws on second run due to unique constraint
}

// ❌ Hardcoded IDs
await prisma.course.create({
  data: { id: 'fixed-id-123', title: 'Test', ... } // ❌ ID collision risk
});

// ❌ No error handling
async function main() {
  await prisma.user.create({ data: { ... } });
  // ❌ If this fails, prisma.$disconnect() is never called
}
```

---

## 14. Prisma Service Setup

### Rule

Use a singleton PrismaService that extends PrismaClient and handles connection lifecycle.

### Good Example

```typescript
// prisma/prisma.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ],
    });

    // Log slow queries in development
    if (process.env.NODE_ENV === 'development') {
      this.$on('query' as any, (e: any) => {
        if (e.duration > 100) {
          this.logger.warn(`Slow query (${e.duration}ms): ${e.query}`);
        }
      });
    }
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Connected to database');
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Disconnected from database');
  }
}

// prisma/prisma.module.ts
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

### Bad Example

```typescript
// ❌ No service — manual instantiation in each service
export class CoursesService {
  private prisma = new PrismaClient(); // ❌ Connects/disconnects per service
}
```

---

## 15. Query Performance

### Rule

Always optimize queries for performance. Use `select` over `include` when you only need specific fields.

### Good Performance Patterns

```typescript
// ✅ Use select instead of include for specific fields
// Faster: fewer columns returned
const users = await this.prisma.user.findMany({
  select: {
    id: true,
    name: true,
    email: true,
  },
});

// ✅ Use batch create
await this.prisma.lesson.createMany({
  data: lessons, // Array of lesson data
});

// ✅ Use updateMany for bulk updates
await this.prisma.course.updateMany({
  where: { status: 'DRAFT' },
  data: { status: 'ARCHIVED' },
});

// ✅ Use count instead of findMany for counts
const total = await this.prisma.course.count({ where: { status: 'PUBLISHED' } });

// ✅ Use aggregate for sums, averages
const stats = await this.prisma.course.aggregate({
  _avg: { price: true },
  _count: { id: true },
  where: { status: 'PUBLISHED' },
});
```

### Bad Performance Patterns

```typescript
// ❌ Loading all fields when only a few are needed
const users = await this.prisma.user.findMany(); // ❌ Includes password hash

// ❌ Creating records in a loop
for (const lesson of lessons) {
  await this.prisma.lesson.create({ data: lesson }); // ❌ N queries
}

// ✅ Better: await this.prisma.lesson.createMany({ data: lessons });

// ❌ Counting with findMany
const courses = await this.prisma.course.findMany(); // ❌ Loads all records
const count = courses.length;

// ✅ Better: const count = await this.prisma.course.count();
```

---

## 16. Checklist

Before submitting Prisma-related code for review, ensure:

- [ ] Model names are PascalCase and singular
- [ ] Field names are camelCase
- [ ] UUID primary keys on all models (`@default(uuid())`)
- [ ] createdAt (`@default(now())`) and updatedAt (`@updatedAt`) on every model
- [ ] Soft delete with `deletedAt DateTime?` where applicable
- [ ] Foreign keys have `@@index`
- [ ] Compound unique constraints use `@@unique`
- [ ] Relations specify `onDelete` (Cascade/SetNull/Restrict)
- [ ] `$transaction` used for multi-step operations
- [ ] Pagination uses `skip`/`take` with total count
- [ ] No N+1 queries — use `include` or `select`
- [ ] No raw SQL (unless absolutely necessary and approved)
- [ ] Migration names are descriptive
- [ ] Seed files are idempotent
- [ ] PrismaService is a singleton (NestJS global module)
- [ ] `select` used over `include` when only specific fields needed
- [ ] Batch operations (`createMany`, `updateMany`) used where appropriate
- [ ] No editing of applied migration files
- [ ] `prisma generate` run after schema changes
- [ ] No `any` types — use Prisma generated types
