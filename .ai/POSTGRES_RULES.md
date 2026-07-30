# PostgreSQL Rules

## Overview

This document defines PostgreSQL database standards for this project. While Prisma abstracts most database operations, understanding these PostgreSQL principles is essential for schema design, performance optimization, and troubleshooting.

## Table of Contents

1. [UUID Primary Keys](#1-uuid-primary-keys)
2. [Foreign Key Constraints](#2-foreign-key-constraints)
3. [Index Strategies](#3-index-strategies)
4. [Database Normalization](#4-database-normalization)
5. [Timestamps on Every Table](#5-timestamps-on-every-table)
6. [Transactions for Multi-Table Operations](#6-transactions-for-multi-table-operations)
7. [Proper Data Types](#7-proper-data-types)
8. [No Circular References](#8-no-circular-references)
9. [Backup Considerations](#9-backup-considerations)
10. [Performance: Index Only What's Needed](#10-performance-index-only-whats-needed)
11. [Connection Pooling with Prisma](#11-connection-pooling-with-prisma)
12. [Query Optimization](#12-query-optimization)
13. [Security](#13-security)
14. [Checklist](#14-checklist)

---

## 1. UUID Primary Keys

### Rule

ALL tables MUST use UUID primary keys. Never use auto-increment integers.

### Good Example

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    price INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Bad Example

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,  -- ❌ Auto-increment — exposes record count, collision risk
    ...
);
```

### Why UUIDs

- Globally unique — safe for distributed systems
- No sequential enumeration — security through obscurity
- Client-side generation possible
- No conflicts during sharding or replication

### UUID Performance Note

- UUIDs are larger than integers (16 bytes vs 4 bytes)
- Use `gen_random_uuid()` (v4) to avoid index fragmentation issues of v1 UUIDs
- Modern PostgreSQL handles UUID indexes well with sufficient RAM

---

## 2. Foreign Key Constraints

### Rule

ALL relationships between tables MUST have explicit foreign key constraints with appropriate `ON DELETE` behavior.

### Good Example

```sql
CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL,
    instructor_id UUID NOT NULL,

    CONSTRAINT fk_courses_category
        FOREIGN KEY (category_id)
        REFERENCES categories(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_courses_instructor
        FOREIGN KEY (instructor_id)
        REFERENCES users(id)
        ON DELETE RESTRICT
);

CREATE TABLE lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL,
    title VARCHAR(255) NOT NULL,

    CONSTRAINT fk_lessons_course
        FOREIGN KEY (course_id)
        REFERENCES courses(id)
        ON DELETE CASCADE  -- When course is deleted, delete its lessons
);

CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    course_id UUID NOT NULL,

    CONSTRAINT fk_reviews_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_reviews_course
        FOREIGN KEY (course_id)
        REFERENCES courses(id)
        ON DELETE CASCADE
);
```

### Bad Example

```sql
CREATE TABLE courses (
    category_id UUID NOT NULL,
    instructor_id UUID NOT NULL,
    -- ❌ No foreign key constraints — orphaned records possible
);

CREATE TABLE lessons (
    course_id UUID NOT NULL,
    -- ❌ No FK — can reference non-existent course
);
```

### ON DELETE Options

| Action | Behavior |
|--------|----------|
| `CASCADE` | Delete child records when parent is deleted |
| `RESTRICT` | Prevent parent deletion if children exist |
| `SET NULL` | Set foreign key to NULL when parent is deleted |
| `NO ACTION` | Like RESTRICT but deferrable in a transaction |

---

## 3. Index Strategies

### Rule

Index foreign keys and frequently queried fields. Use composite indexes for multi-field queries. Avoid over-indexing.

### Good Example

```sql
-- Index foreign keys
CREATE INDEX idx_courses_category_id ON courses(category_id);
CREATE INDEX idx_courses_instructor_id ON courses(instructor_id);
CREATE INDEX idx_lessons_course_id ON lessons(course_id);
CREATE INDEX idx_enrollments_user_id ON enrollments(user_id);
CREATE INDEX idx_enrollments_course_id ON enrollments(course_id);

-- Index frequently queried fields
CREATE INDEX idx_courses_status ON courses(status);
CREATE INDEX idx_users_email ON users(email);  -- Already has UNIQUE, which creates index

-- Composite indexes for common query patterns
-- Query: WHERE status = 'PUBLISHED' ORDER BY created_at DESC
CREATE INDEX idx_courses_status_created_at ON courses(status, created_at DESC);

-- Query: WHERE category_id = X AND status = 'PUBLISHED'
CREATE INDEX idx_courses_category_status ON courses(category_id, status);

-- Partial index for active users only
CREATE INDEX idx_users_active ON users(id) WHERE deleted_at IS NULL;

-- Index expression for text search (with pg_trgm)
CREATE INDEX idx_courses_title_trgm ON courses USING gin (title gin_trgm_ops);
```

### Bad Example

```sql
-- ❌ No index on foreign key
CREATE TABLE courses (category_id UUID); -- No index on category_id

-- ❌ Over-indexing
CREATE INDEX idx_courses_1 ON courses(title);
CREATE INDEX idx_courses_2 ON courses(title, status);
CREATE INDEX idx_courses_3 ON courses(status, title);
CREATE INDEX idx_courses_4 ON courses(title, status, price);
-- ❌ Too many similar indexes — write overhead without benefit

-- ❌ Index on rarely queried field
CREATE INDEX idx_courses_updated_at ON courses(updated_at); -- If never queried by updated_at
```

### Index Guidelines

- Index foreign keys (always)
- Index columns used in WHERE, JOIN, ORDER BY
- Composite indexes: put high-selectivity columns first
- Use partial indexes for filtered queries (e.g., `WHERE deleted_at IS NULL`)
- Use covering indexes for frequently accessed queries
- Avoid indexes on columns rarely used in queries
- Monitor index usage with `pg_stat_user_indexes`

---

## 4. Database Normalization

### Rule

All tables MUST be in Third Normal Form (3NF).

### 3NF Requirements

1. **1NF**: Atomic values, no repeating groups
2. **2NF**: 1NF + all non-key columns depend on the entire primary key
3. **3NF**: 2NF + no transitive dependencies (non-key column depends on another non-key column)

### Good Example

```sql
-- 3NF Design
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    price INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    category_id UUID NOT NULL REFERENCES categories(id),

    instructor_id UUID NOT NULL REFERENCES users(id)
);

CREATE TABLE course_tags (
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    tag VARCHAR(50) NOT NULL,
    PRIMARY KEY (course_id, tag)
);

-- Computed/derived data is NOT stored
-- Total enrollments, average rating — computed when needed
```

### Bad Example

```sql
-- ❌ Denormalized (violates 3NF)
CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255),
    category_name VARCHAR(100),  -- ❌ Should be category_id referencing categories table
    instructor_name VARCHAR(255), -- ❌ Should be instructor_id referencing users table
    instructor_email VARCHAR(255), -- ❌ Transitive dependency on instructor_name
    tags TEXT[],                   -- ❌ Multi-valued attribute — should be separate table
    total_enrollments INTEGER,    -- ❌ Derived data — compute from enrollments table
    average_rating DECIMAL(3,2)   -- ❌ Derived data — compute from reviews table
);
```

---

## 5. Timestamps on Every Table

### Rule

Every table MUST have `created_at` and `updated_at` columns.

### Good Example

```sql
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ  -- For soft deletes
);

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_categories_updated_at
    BEFORE UPDATE ON categories
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Apply trigger to all tables
CREATE TRIGGER set_courses_updated_at
    BEFORE UPDATE ON courses
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

### Bad Example

```sql
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100)
    -- ❌ No timestamps — no audit trail
);
```

---

## 6. Transactions for Multi-Table Operations

### Rule

Operations that modify multiple tables MUST be wrapped in a transaction.

### Good Example

```sql
-- Enroll a user in a course
BEGIN;

-- Check course exists and is published
SELECT id, status FROM courses WHERE id = $1 AND deleted_at IS NULL;

-- Create enrollment
INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2);

-- Create initial progress records
INSERT INTO progress (enrollment_id, lesson_id, completed)
SELECT $3, id, false FROM lessons WHERE course_id = $2;

COMMIT;
```

### Bad Example

```sql
-- ❌ No transaction — partial failure
INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2);
-- If server crashes here, enrollment exists but no progress records
INSERT INTO progress (enrollment_id, lesson_id, completed) VALUES ($3, $4, false);
```

---

## 7. Proper Data Types

### Rule

Use the most appropriate PostgreSQL data type for each column.

### Good Example

```sql
CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Strings
    title VARCHAR(255) NOT NULL,            -- Short string with max length
    description TEXT,                        -- Long string (no length limit)
    slug VARCHAR(200) NOT NULL UNIQUE,      -- URL-safe identifier
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT', -- Enum-like string

    -- Numeric
    price INTEGER NOT NULL,                 -- Integer (cents) — avoids floating point issues
    rating DECIMAL(3,2),                    -- Decimal for precise fractional values
    duration_minutes INTEGER,               -- Integer for whole numbers

    -- JSON
    metadata JSONB,                          -- JSONB (not JSON) for indexing/querying

    -- Booleans
    is_featured BOOLEAN NOT NULL DEFAULT false,

    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- TIMESTAMPTZ (with time zone)
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,

    -- Arrays
    prerequisites TEXT[],                    -- PostgreSQL array for simple lists

    -- Foreign keys
    category_id UUID NOT NULL REFERENCES categories(id)
);
```

### Bad Example

```sql
CREATE TABLE courses (
    price DECIMAL(10,2),          -- ❌ Use INTEGER for money (cents) to avoid rounding
    description VARCHAR(255),     -- ❌ Too short for descriptions — use TEXT
    metadata JSON,                -- ❌ Use JSONB instead of JSON (no indexing, slower)
    created_at TIMESTAMP,         -- ❌ Use TIMESTAMPTZ to handle time zones
    active SMALLINT DEFAULT 1,    -- ❌ Use BOOLEAN for true/false
    tags VARCHAR(500),            -- ❌ Use TEXT[] for arrays or separate table
);
```

### Data Type Guidelines

| Data | Type | Reason |
|------|------|--------|
| Money (cents) | `INTEGER` | Avoid floating point rounding errors |
| Precise decimal | `DECIMAL(precision, scale)` | E.g., ratings, percentages |
| Long text | `TEXT` | No practical length limit |
| Short text | `VARCHAR(n)` | Enforces max length |
| JSON | `JSONB` | Indexable, queryable |
| Time with timezone | `TIMESTAMPTZ` | Store in UTC, display in local time |
| True/false | `BOOLEAN` | Self-documenting |
| Array | `TEXT[]` or JSONB | For simple lists |
| UUID | `UUID` | Globally unique |
| Binary data | `BYTEA` | For file hashes, encrypted data |

---

## 8. No Circular References

### Rule

Tables MUST NOT have circular foreign key references. This complicates inserts and can cause deadlocks.

### Good Example

```sql
-- Categories -> Courses -> Lessons (linear, no cycles)
CREATE TABLE categories (id UUID PRIMARY KEY, ...);
CREATE TABLE courses (
    id UUID PRIMARY KEY,
    category_id UUID REFERENCES categories(id),
    ...
);
CREATE TABLE lessons (
    id UUID PRIMARY KEY,
    course_id UUID REFERENCES courses(id),
    ...
);
```

### Bad Example

```sql
-- ❌ Circular reference
CREATE TABLE users (
    id UUID PRIMARY KEY,
    current_course_id UUID REFERENCES courses(id) -- FK to courses
);

CREATE TABLE courses (
    id UUID PRIMARY KEY,
    instructor_id UUID REFERENCES users(id) -- FK back to users — CIRCULAR
);

-- ❌ This makes insertion order problematic:
-- Cannot insert user without course, cannot insert course without user
```

---

## 9. Backup Considerations

### Rule

Backups MUST be configured for all environments. Production databases require WAL archiving.

### Good Backup Configuration

```bash
# pg_dump for logical backups (daily)
pg_dump -h localhost -U postgres -d antony_courses \
  --format=custom \
  --compress=9 \
  --file=/backups/antony_courses_$(date +%Y%m%d_%H%M%S).dump

# pg_restore (restore from custom format)
pg_restore -h localhost -U postgres -d antony_courses \
  --clean --if-exists \
  /backups/antony_courses_20240730_120000.dump

# WAL archiving for point-in-time recovery (postgresql.conf)
wal_level = replica
archive_mode = on
archive_command = 'cp %p /backups/wal/%f'

# Verify backup integrity
pg_verifybackup /backups/wal/
```

### Bad Example

```bash
# ❌ No backups
# ❌ Plain format (uncompressed, single file)
pg_dump -h localhost -U postgres -d antony_courses > backup.sql
```

### Backup Strategy

- **Daily**: `pg_dump` with custom format + compression
- **Continuous**: WAL archiving for point-in-time recovery
- **Weekly**: Test restore on staging environment
- **Monthly**: Full disaster recovery drill
- **Retention**: 30 days daily, 12 months monthly

---

## 10. Performance: Index Only What's Needed

### Rule

Index strategically. Each index adds write overhead. Monitor and remove unused indexes.

### Good Example

```sql
-- ✅ Indexes that are needed
CREATE INDEX idx_courses_category ON courses(category_id); -- FK, frequently joined
CREATE INDEX idx_courses_status ON courses(status); -- Filtered in WHERE
CREATE INDEX idx_courses_created_at ON courses(created_at); -- Ordered by frequently

-- ✅ Composite index for common query
CREATE INDEX idx_courses_category_status ON courses(category_id, status)
    WHERE deleted_at IS NULL;
```

### Bad Example

```sql
-- ❌ Unnecessary indexes (write overhead without query benefit)
CREATE INDEX idx_courses_1 ON courses(title);           -- If never searched by title
CREATE INDEX idx_courses_2 ON courses(updated_at);       -- If never filtered by updated_at
CREATE INDEX idx_courses_3 ON courses(is_featured);      -- Low cardinality (boolean) — rarely useful alone
```

### Index Monitoring

```sql
-- Find unused indexes
SELECT
    schemaname || '.' || tablename AS table_name,
    indexrelname AS index_name,
    idx_scan AS index_scans,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes
WHERE idx_scan < 100
ORDER BY idx_scan ASC;
```

---

## 11. Connection Pooling with Prisma

### Rule

Prisma manages connection pooling internally. Configure pool size correctly for the environment.

### Good Example

```env
# .env
DATABASE_URL="postgresql://user:password@localhost:5432/antony_courses?schema=public&connection_limit=20&pool_timeout=10"
```

```typescript
// PrismaService configuration
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
  // Connection pool settings
  // connection_limit: 20 (set in DATABASE_URL query parameter)
});
```

### Bad Example

```env
# ❌ No connection limit — could exhaust database connections
DATABASE_URL="postgresql://user:password@localhost:5432/antony_courses"
```

### Pool Configuration Guidelines

| Environment | Pool Size | Notes |
|-------------|-----------|-------|
| Development | 5-10 | Low concurrency |
| Staging | 10-20 | Moderate concurrency |
| Production | 20-30 | High concurrency |

- Formula: `pool_size = max_connections * 0.75 / number_of_app_instances`
- Monitor with `SELECT * FROM pg_stat_activity WHERE state = 'active'`

---

## 12. Query Optimization

### Rule

Always analyze slow queries and optimize. Use `EXPLAIN ANALYZE` to understand query plans.

### Good Example

```sql
-- Analyze slow query
EXPLAIN ANALYZE
SELECT c.*, cat.name AS category_name
FROM courses c
JOIN categories cat ON cat.id = c.category_id
WHERE c.status = 'PUBLISHED'
  AND c.deleted_at IS NULL
ORDER BY c.created_at DESC
LIMIT 20;

-- Look for:
-- - Sequential scans (Seq Scan) — need index
-- - High cost estimates
-- - Actual vs planned row count mismatch

-- Common optimizations:
-- 1. Add missing indexes
-- 2. Rewrite query to use existing indexes
-- 3. Reduce number of joined tables
-- 4. Use pagination (LIMIT + OFFSET)
-- 5. Avoid SELECT * — select only needed columns
```

### Bad Example

```sql
-- ❌ No analysis — slow queries go unnoticed
-- ❌ SELECT * — returns unnecessary columns
SELECT * FROM courses
JOIN categories ON categories.id = courses.category_id
JOIN instructors ON instructors.id = courses.instructor_id
JOIN lessons ON lessons.course_id = courses.id
WHERE courses.status = 'PUBLISHED';
-- ❌ Returns too much data, multiple joins without need
```

### Query Optimization Checklist

- [ ] Use `EXPLAIN ANALYZE` on slow queries
- [ ] Look for sequential scans on large tables
- [ ] Ensure indexes exist for JOIN, WHERE, ORDER BY columns
- [ ] Use LIMIT for pagination
- [ ] Select only needed columns
- [ ] Avoid functions in WHERE clauses (can't use indexes)
- [ ] Use `LIKE` vs full-text search appropriately

---

## 13. Security

### Rule

Follow database security best practices.

### Good Example

```sql
-- Create dedicated application user (not superuser)
CREATE USER app_user WITH PASSWORD 'strong_password';
GRANT CONNECT ON DATABASE antony_courses TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;

-- Grant minimum required permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- Revoke permissions from public
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;

-- Use prepared statements / parameterized queries (Prisma does this automatically)
-- Never concatenate user input into SQL strings

-- Encrypt sensitive data
CREATE EXTENSION IF NOT EXISTS pgcrypto;
UPDATE users SET password = crypt('user_password', gen_salt('bf', 12));
```

### Bad Example

```sql
-- ❌ Using superuser for application
-- User: postgres with password 'postgres' — default, no restrictions

-- ❌ Granting all permissions
GRANT ALL PRIVILEGES ON DATABASE antony_courses TO app_user;

-- ❌ SQL injection risk (not applicable with Prisma, but relevant for raw SQL)
EXECUTE 'SELECT * FROM users WHERE email = ''' || user_input || '''';
```

---

## 14. Checklist

Before submitting PostgreSQL-related changes for review, ensure:

- [ ] UUID primary keys on all tables (`gen_random_uuid()`)
- [ ] Foreign key constraints on all relationships
- [ ] Explicit `ON DELETE` specified on all FKs
- [ ] Indexes on all foreign keys
- [ ] Composite indexes for multi-field queries
- [ ] Tables in 3NF (no transitive dependencies)
- [ ] `created_at` and `updated_at` on every table
- [ ] Proper data types used (INTEGER for money, TEXT for long strings, JSONB for JSON)
- [ ] No circular foreign key references
- [ ] `TIMESTAMPTZ` used (not `TIMESTAMP`)
- [ ] `JSONB` used (not `JSON`)
- [ ] No unused indexes (monitor with `pg_stat_user_indexes`)
- [ ] Connection pooling configured in DATABASE_URL
- [ ] Slow queries analyzed with `EXPLAIN ANALYZE`
- [ ] Application user has minimum required permissions
- [ ] `pgcrypto` used for password hashing
- [ ] Backup strategy in place (pg_dump + WAL archiving)
- [ ] No raw SQL queries (use Prisma)
- [ ] Partial indexes used for filtered queries
- [ ] `SELECT *` avoided — specific columns selected
