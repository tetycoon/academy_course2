# TypeScript Rules

## Overview

This document defines TypeScript standards for this project. All code MUST be written in TypeScript with strict mode enabled. These rules ensure type safety, maintainability, and consistency.

## Table of Contents

1. [Strict Mode](#1-strict-mode)
2. [No `any` Types](#2-no-any-types)
3. [Interface vs Type](#3-interface-vs-type)
4. [Generics Usage](#4-generics-usage)
5. [Enums vs Union Types](#5-enums-vs-union-types)
6. [Null vs Undefined](#6-null-vs-undefined)
7. [Type Inference](#7-type-inference)
8. [Type Assertions](#8-type-assertions)
9. [Utility Types](#9-utility-types)
10. [Declaration Merging](#10-declaration-merging)
11. [Module Augmentation Restrictions](#11-module-augmentation-restrictions)
12. [Path Aliases](#12-path-aliases)
13. [Function Signatures](#13-function-signatures)
14. [Async Functions](#14-async-functions)
15. [Discriminated Unions](#15-discriminated-unions)
16. [Type Guards](#16-type-guards)
17. [Checklist](#17-checklist)

---

## 1. Strict Mode

### Rule

TypeScript MUST be configured with strict mode enabled in `tsconfig.json`.

### Configuration

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": false,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true
  }
}
```

### What `strict: true` Enables

| Flag | Description |
|------|-------------|
| `strictNullChecks` | `null` and `undefined` are not assignable to other types |
| `strictFunctionTypes` | Stronger function type parameter checking |
| `strictBindCallApply` | `bind`, `call`, `apply` are properly typed |
| `strictPropertyInitialization` | Class properties must be initialized |
| `noImplicitAny` | No inferred `any` types |
| `noImplicitThis` | No inferred `any` for `this` |

### Good Example

```typescript
function formatDate(date: Date | null): string {
  if (date === null) return 'N/A';  // ✅ Handles null
  return date.toISOString();
}

interface Config {
  apiUrl: string;
  timeout?: number;
}

function getTimeout(config: Config): number {
  return config.timeout ?? 5000; // ✅ Handles undefined with nullish coalescing
}
```

### Bad Example

```typescript
// ❌ strictNullChecks violation
function formatDate(date: Date): string {
  return date.toISOString();
}
formatDate(null); // ❌ Would compile without strict mode

// ❌ noImplicitAny violation
function transform(data) { // ❌ 'data' implicitly has 'any' type
  return data.value;
}
```

---

## 2. No `any` Types

### Rule

NEVER use `any`. If you don't know the type, use `unknown` and narrow it with type guards.

### Good Example

```typescript
// Use unknown for uncertain types
function parseJson(input: string): unknown {
  return JSON.parse(input);
}

// Narrow unknown with type guards
interface ApiError {
  code: number;
  message: string;
}

function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    typeof (error as Record<string, unknown>).code === 'number'
  );
}

// Use generics instead of any
function getFirst<T>(items: T[]): T | undefined {
  return items[0];
}
```

### Bad Example

```typescript
// ❌ Using any
function parseJson(input: string): any { // ❌
  return JSON.parse(input);
}
const result = parseJson('{"name":"John"}');
console.log(result.name); // No type safety

// ❌ Any in function body
function processItems(items: any[]) { // ❌
  items.forEach((item) => console.log(item.name));
}

// ❌ Any for flexibility (use generics instead)
function identity(value: any): any { // ❌
  return value;
}
```

### Exceptions (Rare)

```typescript
// ✅ Exception: Third-party library without types (temporary, create types ASAP)
declare module 'untyped-lib' {
  export function doSomething(input: unknown): unknown;
}

// ✅ Exception: JSON.parse wrapper (returns unknown, not any)
function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
```

---

## 3. Interface vs Type

### Rule

| Use Case | Choose |
|----------|--------|
| Object shapes (classes, DTOs, props) | `interface` |
| Unions, intersections, tuples, primitives | `type` |
| Object types that should be extendable | `interface` (supports declaration merging) |
| Computed/conditional types | `type` |
| Mapping over unions | `type` |

### Good Example

```typescript
// ✅ Interface for object shapes
interface User {
  id: string;
  email: string;
  name?: string;
}

interface UserWithRole extends User {
  role: 'admin' | 'instructor' | 'student';
}

// ✅ Type for unions, tuples, primitives
type UserRole = 'admin' | 'instructor' | 'student';
type StatusCode = 200 | 201 | 400 | 401 | 404 | 500;
type Point = [number, number];
type Nullable<T> = T | null;

// ✅ Type for complex transformations
type ApiResponse<T> = {
  statusCode: number;
  data: T;
  message: string;
};

type UserWithoutPassword = Omit<User, 'password'>;
```

### Bad Example

```typescript
// ❌ Interface for union
interface Status { // ❌ Should be a type
  value: 'active' | 'inactive' | 'draft';
}

// ❌ Type for object that should be extendable
type User = { // ❌ Prefer interface for objects
  id: string;
  email: string;
};

// ❌ Cannot extend type
type AdminUser = User & { role: 'admin' }; // Works but less idiomatic
```

---

## 4. Generics Usage

### Rule

Use generics to create reusable, type-safe components, functions, and utilities.

### Good Example

```typescript
// ✅ Generic function
function first<T>(items: T[]): T | undefined {
  return items[0];
}

// ✅ Generic interface
interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ✅ Generic constraints
interface HasId {
  id: string;
}

function getById<T extends HasId>(items: T[], id: string): T | undefined {
  return items.find((item) => item.id === id);
}

// ✅ Generic React component
interface ListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
}

function List<T>({ items, renderItem }: ListProps<T>) {
  return <>{items.map(renderItem)}</>;
}

// ✅ Generic with multiple type parameters
function pair<A, B>(a: A, b: B): [A, B] {
  return [a, b];
}

// ✅ Generic utility type
type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};
```

### Bad Example

```typescript
// ❌ Missing generic — using any
function first(items: any[]): any { // ❌
  return items[0];
}

// ❌ Unnecessary generic
function getName<T>(user: T): string { // ❌ T is unconstrained, unusable
  return (user as any).name;
}

// ❌ Overly complex generic
function transform<A, B, C, D>(input: A, fn1: (a: A) => B, fn2: (b: B) => C): D { // ❌ Over-engineered
  return fn2(fn1(input)) as any;
}
```

---

## 5. Enums vs Union Types

### Rule

**Prefer union types** for simple string constants. Use **numeric enums** only when mapping to database ENUM types (Prisma enums).

### Good Example

```typescript
// ✅ Union type (preferred for simple cases)
type CourseStatus = 'draft' | 'published' | 'archived';
type UserRole = 'admin' | 'instructor' | 'student';
type SortOrder = 'asc' | 'desc';

function canEdit(role: UserRole): boolean {
  return role === 'admin' || role === 'instructor';
}

// ✅ Const object pattern (when you need runtime iteration)
const COURSE_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
} as const;

type CourseStatus = (typeof COURSE_STATUS)[keyof typeof COURSE_STATUS];

// ✅ Numeric enum for Prisma ENUM mapping
enum PrismaUserRole {
  ADMIN = 'ADMIN',
  INSTRUCTOR = 'INSTRUCTOR',
  STUDENT = 'STUDENT',
}
```

### Bad Example

```typescript
// ❌ Numeric enum for simple UI state
enum Status { // ❌ Prefer union type
  Active,
  Inactive,
  Draft,
}
// ❌ Numeric enums are not type-safe at runtime (any number can be assigned)

// ❌ String enum when union is more concise
enum CourseStatus { // ❌ Prefer 'draft' | 'published' | 'archived'
  Draft = 'draft',
  Published = 'published',
  Archived = 'archived',
}
```

---

## 6. Null vs Undefined

### Rule

| Scenario | Use |
|----------|-----|
| Intentional absence of value | `null` |
| Uninitialized/optional property | `undefined` |
| Optional parameters | `undefined` (use `?`) |
| API responses that explicitly indicate "no value" | `null` (matches JSON semantics) |
| Database nullable fields (Prisma) | `null` |

### Good Example

```typescript
// ✅ undefined for optional properties
interface User {
  id: string;
  name: string;
  email?: string; // undefined — optional
}

// ✅ null for intentional absence
interface ApiResponse<T> {
  data: T | null; // null when no data
  error: string | null; // null when no error
}

// ✅ nullish coalescing for defaults
function getDisplayName(user: User): string {
  return user.name ?? 'Anonymous'; // Handles both null and undefined
}

// ✅ Optional chaining
const email = user?.profile?.email ?? 'N/A';
```

### Bad Example

```typescript
// ❌ Inconsistent null/undefined usage
interface User {
  name: string | null;   // ❌ Use ? for optional
  email: string | undefined; // ❌ Use ? syntax
}

// ❌ Checking both null and undefined unnecessarily
if (user.name !== null && user.name !== undefined) {
  // Use ?? instead
}

// ❌ undefined for database nullable field (Prisma returns null)
// PrismaService returns null (not undefined) for nullable fields
```

---

## 7. Type Inference

### Rule

Let TypeScript infer types where the type is obvious. Explicitly type where inference is unclear or where you want to enforce a contract.

### Good Example

```typescript
// ✅ Inference is fine
const name = 'John'; // inferred as string
const count = 42;    // inferred as number
const items = [1, 2, 3]; // inferred as number[]

// ✅ Explicit type for function return values (public API)
function calculateTotal(prices: number[]): number {
  return prices.reduce((a, b) => a + b, 0);
}

// ✅ Explicit type for complex objects
const config: Config = {
  apiUrl: import.meta.env.VITE_API_URL,
  timeout: 5000,
};

// ✅ As const for literal types
const STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
} as const; // typeof STATUS.ACTIVE is 'active', not string
```

### Bad Example

```typescript
// ❌ Over-explicit typing (redundant)
const name: string = 'John'; // ❌ Inference would be fine
const numbers: number[] = [1, 2, 3]; // ❌ Inference would be fine

// ❌ Missing return type on public function
export async function fetchCourses() { // ❌ Return type should be explicit
  const { data } = await apiClient.get('/courses');
  return data;
}

// ❌ Wrong inference (losing literal type)
const STATUS = {
  ACTIVE: 'active', // Type is string, not 'active'
};
```

---

## 8. Type Assertions

### Rule

Use `as` assertions sparingly. Prefer type guards, declaration, or generics. NEVER use `as any` to bypass type checking.

### Good Example

```typescript
// ✅ Type assertion for DOM elements (safe — DOM API guarantees)
const input = document.getElementById('search-input') as HTMLInputElement;

// ✅ Type assertion for known API response shape
const response = await apiClient.get('/courses');
const courses = response.data as Course[];

// ✅ as const for literal preservation
const ROLE = 'admin' as const;

// ✅ Double assertion through unknown (rare, justified)
const value = JSON.parse(text) as unknown as Course;
```

### Bad Example

```typescript
// ❌ as any — completely bypasses type system
const user = response.data as any; // ❌
const name = user.name; // No type safety

// ❌ Unnecessary assertion
const element = document.querySelector('.foo'); // Type is Element | null
const div = element as HTMLDivElement; // ❌ Could be null

// ✅ Better: proper checks
const element = document.querySelector('.foo');
if (element instanceof HTMLDivElement) {
  // element is HTMLDivElement here
}

// ❌ Asserting away null
const name = user.name!; // ❌ Non-null assertion — could crash at runtime
// ✅ Better: handle null properly
const name = user.name ?? 'Anonymous';
```

---

## 9. Utility Types

### Rule

Use built-in utility types to transform types instead of redefining them.

### Good Example

```typescript
interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

// ✅ Partial — for updates
type UpdateCourseDto = Partial<Omit<Course, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>;

// ✅ Pick — for selecting specific fields
type CourseSummary = Pick<Course, 'id' | 'title' | 'price'>;

// ✅ Omit — for excluding fields
type CourseWithoutTimestamps = Omit<Course, 'createdAt' | 'updatedAt' | 'deletedAt'>;

// ✅ Required — all fields required
type CompleteCourse = Required<Course>;

// ✅ Readonly — immutable
type ReadonlyCourse = Readonly<Course>;

// ✅ Record — dictionary type
type CourseMap = Record<string, Course>;

// ✅ ReturnType — extract return type of function
type CoursesResponse = ReturnType<typeof fetchCourses>;

// ✅ Awaited — unwrap Promise
type Data = Awaited<ReturnType<typeof fetchCourses>>;
```

### Bad Example

```typescript
// ❌ Redefining instead of using utility types
interface CreateCourseDto {
  title: string;
  description?: string;
  price: number;
}

interface UpdateCourseDto {
  title?: string;
  description?: string;
  price?: number;
}
// ✅ Better: type UpdateCourseDto = Partial<CreateCourseDto>;

// ❌ Manual pick
interface CourseSummary {
  id: string;
  title: string;
  price: number;
}
// ✅ Better: type CourseSummary = Pick<Course, 'id' | 'title' | 'price'>;

// ❌ Not using NonNullable
type MaybeString = string | null | undefined;
type DefiniteString = NonNullable<MaybeString>; // string
```

---

## 10. Declaration Merging

### Rule

Use declaration merging ONLY for:
- Extending third-party library types (e.g., adding custom properties to Express `Request`)
- Adding global types for `import.meta.env`

NEVER use declaration merging for:
- Application-level types
- Overriding existing types
- Monkey-patching

### Good Example

```typescript
// ✅ Extending Express Request for auth user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: UserRole;
      };
    }
  }
}

// ✅ Extending ImportMeta for env vars
interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_APP_NAME: string;
  readonly VITE_SENTRY_DSN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

### Bad Example

```typescript
// ❌ Declaring application types via merging
declare global {
  interface Window {
    __MY_APP_CONFIG__: AppConfig; // ❌ Use module exports instead
  }
}

// ❌ Overriding existing types via merging
// lib/types.d.ts
interface Array<T> {
  customMethod(): void; // ❌ Don't pollute global types
}
```

---

## 11. Module Augmentation Restrictions

### Rule

Module augmentation (adding types to existing modules) is RESTRICTED to:
- Adding types for libraries that lack them
- Extending configuration objects for third-party NestJS modules

NEVER augment modules to:
- Change existing type definitions
- Add runtime behavior
- Bypass type checks

### Good Example

```typescript
// ✅ Augmenting a library without types
// types/untyped-lib.d.ts
declare module 'untyped-lib' {
  export interface Options {
    debug?: boolean;
    timeout?: number;
  }

  export function init(options?: Options): void;
  export function process(input: string): Promise<unknown>;
}

// ✅ Augmenting NestJS Swagger config if needed
declare module '@nestjs/swagger' {
  interface SwaggerDocumentOptions {
    extraModels?: Function[];
  }
}
```

### Bad Example

```typescript
// ❌ Changing existing types
// types/override.d.ts
declare module '@tanstack/react-query' {
  // ❌ Don't override library types
  interface UseQueryOptions {
    cacheTime: number; // Already exists with different semantics
  }
}
```

---

## 12. Path Aliases

### Rule

Use `@/` path alias for all internal imports relative to `src/` directory.

### Configuration

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  }
}
```

### Good Example

```typescript
import { PrismaService } from '@/prisma/prisma.service';
import { CoursesService } from '@/modules/courses/services/courses.service';
import type { Course } from '@/modules/courses/types/course';
import { apiClient } from '@/lib/axios';
```

### Bad Example

```typescript
import { PrismaService } from '../../prisma/prisma.service';    // ❌ Relative import
import { CoursesService } from '../courses/services/courses.service'; // ❌ Fragile
```

---

## 13. Function Signatures

### Rule

- Always type parameters
- Always type return values
- Use default parameters, not optional params with manual defaults

### Good Example

```typescript
// ✅ Typed parameters, typed return
function paginate<T>(items: T[], page: number = 1, limit: number = 10): { data: T[]; total: number } {
  const start = (page - 1) * limit;
  return {
    data: items.slice(start, start + limit),
    total: items.length,
  };
}

// ✅ Arrow function with type
const formatPrice = (cents: number, currency: string = 'USD'): string => {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
};
```

### Bad Example

```typescript
// ❌ Missing return type
function paginate(items: unknown[], page = 1, limit = 10) { // ❌ Return type inferred
  // ...
}

// ❌ Optional param with manual default
function formatPrice(cents: number, currency?: string): string {
  const cur = currency ?? 'USD'; // ❌ Use default parameter instead
  return `$${(cents / 100).toFixed(2)}`;
}
```

---

## 14. Async Functions

### Rule

- Always use async/await, not `.then()/.catch()`
- Promise functions MUST have explicit return types
- Use `Promise<T>`, not `Promise<T | undefined>` (use `| undefined` only when necessary)

### Good Example

```typescript
// ✅ Async function with explicit return type
async function fetchCourse(id: string): Promise<Course> {
  const { data } = await apiClient.get(`/courses/${id}`);
  return data;
}

// ✅ Error handling with try/catch
async function safeFetchCourse(id: string): Promise<Course | null> {
  try {
    return await fetchCourse(id);
  } catch (error) {
    logger.error(`Failed to fetch course ${id}`, error);
    return null;
  }
}
```

### Bad Example

```typescript
// ❌ Using .then()
function fetchCourse(id: string): Promise<Course> {
  return apiClient.get(`/courses/${id}`).then((res) => res.data); // ❌ Use async/await
}

// ❌ No return type
async function fetchCourse(id: string) { // ❌ Missing Promise<Course>
  return apiClient.get(`/courses/${id}`);
}
```

---

## 15. Discriminated Unions

### Rule

Use discriminated unions for states that have different shapes based on a "type" or "status" field.

### Good Example

```typescript
// ✅ Discriminated union for API states
type RequestState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: string };

// ✅ Discriminated union for form fields
type FormField<T> =
  | { type: 'text'; value: string; placeholder?: string }
  | { type: 'number'; value: number; min?: number; max?: number }
  | { type: 'select'; value: string; options: { label: string; value: string }[] }
  | { type: 'checkbox'; value: boolean };

// Usage — exhaustive switch
function renderField(field: FormField<unknown>) {
  switch (field.type) {
    case 'text':
      return <input type="text" value={field.value} placeholder={field.placeholder} />;
    case 'number':
      return <input type="number" value={field.value} min={field.min} max={field.max} />;
    case 'select':
      return (
        <select value={field.value}>
          {field.options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </select>
      );
    case 'checkbox':
      return <input type="checkbox" checked={field.value} />;
    default:
      const _exhaustive: never = field;
      return _exhaustive;
  }
}
```

### Bad Example

```typescript
// ❌ No discriminated union — complex optional fields
interface FormField {
  type: 'text' | 'number' | 'select' | 'checkbox';
  value: unknown;
  placeholder?: string;    // Only for text
  min?: number;            // Only for number
  max?: number;            // Only for number
  options?: { label: string; value: string }[]; // Only for select
}
```

---

## 16. Type Guards

### Rule

Use type guards to narrow `unknown`, union types, or any uncertain type.

### Good Example

```typescript
// ✅ Custom type guard
interface Course {
  id: string;
  title: string;
  price: number;
}

function isCourse(value: unknown): value is Course {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    'title' in value &&
    'price' in value
  );
}

// ✅ typeof type guard
function format(value: string | number): string {
  if (typeof value === 'string') return value.trim();
  return value.toFixed(2);
}

// ✅ instanceof type guard
function handleError(error: unknown): string {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return `Database error: ${error.code}`;
  }
  if (error instanceof HttpException) {
    return `HTTP error: ${error.message}`;
  }
  return 'Unknown error';
}

// ✅ in operator type guard
interface AdminUser { role: 'admin'; permissions: string[]; }
interface RegularUser { role: 'user'; teamId: string; }

function getPermissions(user: AdminUser | RegularUser): string[] {
  if ('permissions' in user) return user.permissions;
  return ['read'];
}

// ✅ Array type guard
function isArrayOf<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(guard);
}
```

### Bad Example

```typescript
// ❌ No type guard — unsafe casting
function processData(value: unknown) {
  const data = value as Course; // ❌ Unsafe — could crash at runtime
  console.log(data.title);
}

// ❌ Manual check without guard
function isString(value: unknown): boolean {
  return typeof value === 'string';
}
// Usage still needs assertion:
if (isString(value)) {
  (value as string).toUpperCase(); // ❌ Still need 'as'
}

// ✅ Better: use type predicate
function isString(value: unknown): value is string {
  return typeof value === 'string';
}
if (isString(value)) {
  value.toUpperCase(); // ✅ Narrowed to string
}
```

---

## 17. Checklist

Before submitting TypeScript code for review, ensure:

- [ ] `strict: true` in tsconfig.json
- [ ] No `any` types — use `unknown` with type guards
- [ ] `interface` for object shapes, `type` for unions/complex types
- [ ] Generics used for reusable, type-safe abstractions
- [ ] Union types preferred over string enums (numeric enums only for Prisma ENUMs)
- [ ] `null` for intentional absence, `undefined` for optional properties
- [ ] Type assertions (`as`) minimized — type guards preferred
- [ ] Utility types used (Partial, Pick, Omit, etc.) instead of redefinition
- [ ] Declaration merging only for extending library types
- [ ] No module augmentation that overrides existing types
- [ ] `@/` path alias used for all imports
- [ ] Function parameters and return types are explicit
- [ ] async/await preferred over .then()
- [ ] Discriminated unions used for multi-state types
- [ ] Custom type guards used for narrowing unknown types
- [ ] No non-null assertions (`!`) — use nullish coalescing (`??`)
- [ ] No type assertions that bypass TypeScript safety
- [ ] Exhaustive switches use `never` for the default case
- [ ] All `eslint` and `prettier` checks pass
