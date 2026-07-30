# Performance Rules & Best Practices

> **Purpose**: Define performance standards and optimization strategies for the Antony online course platform. Performance is a feature — slow applications lose users, rank poorly in search, and cost more to operate. Every developer is responsible for writing performant code.

---

## Table of Contents

1. [Database Query Optimization](#database-query-optimisation)
2. [API Performance](#api-performance)
3. [React Frontend Performance](#react-frontend-performance)
4. [Caching Strategy](#caching-strategy)
5. [Image & Asset Optimization](#image--asset-optimisation)
6. [Bundle Size & Code Splitting](#bundle-size--code-splitting)
7. [Monitoring & Metrics](#monitoring--metrics)
8. [Performance Budget](#performance-budget)
9. [Performance Review Checklist](#performance-review-checklist)

---

## Database Query Optimization

### Core Principles

1. **Fetch only what you need** — never `SELECT *`.
2. **Paginate every list endpoint** — no unbounded queries.
3. **Index columns used in WHERE, JOIN, ORDER BY, and GROUP BY.**
4. **Avoid N+1 queries** — use Prisma `include` or batching.
5. **Use raw queries only when Prisma generates suboptimal SQL.**
6. **Batch related queries with `Promise.all`** where independent.
7. **Use `select` to limit fields on related includes.**

### Prisma Select — Fetch Only Needed Fields

```typescript
// ✅ GOOD — only fetch fields the response needs
async getProfile(userId: string): Promise<UserProfileResponse> {
  const user = await this.prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      bio: true,
      _count: {
        select: {
          enrollments: true,
          completedLessons: true,
        },
      },
    },
  });
  // user object is 6 fields instead of 25+ (no passwordHash, etc.)
  return user;
}

// ❌ BAD — fetches all fields including sensitive data
async getProfile(userId: string): Promise<User> {
  const user = await this.prisma.user.findUnique({
    where: { id: userId },
    // Missing select — fetches ALL columns including passwordHash, refreshToken, etc.
  });
  return user;
}
```

### Pagination for List Endpoints

```typescript
// ✅ GOOD — cursor-based pagination (preferred for large datasets)
async getCourses(cursor?: string, limit = 20): Promise<PaginatedCourses> {
  const courses = await this.prisma.course.findMany({
    take: limit + 1, // Fetch one extra to determine if there's a next page
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      title: true,
      price: true,
      thumbnailUrl: true,
      enrollmentCount: true,
    },
  });

  const hasNextPage = courses.length > limit;
  const data = hasNextPage ? courses.slice(0, limit) : courses;
  const nextCursor = hasNextPage ? data[data.length - 1].id : null;

  return { data, nextCursor, hasNextPage };
}

// ✅ GOOD — offset-based pagination (acceptable for admin/internal UIs)
async getCourses(page = 1, limit = 20): Promise<PaginatedCourses> {
  const skip = (page - 1) * limit;
  const [data, total] = await Promise.all([
    this.prisma.course.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: { id: true, title: true, price: true },
    }),
    this.prisma.course.count(),
  ]);

  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// ❌ BAD — no pagination, fetches all records
async getCourses(): Promise<Course[]> {
  // ❌ If there are 100,000 courses, this loads ALL of them
  return this.prisma.course.findMany();
}
```

### Index Strategy

```typescript
// ✅ GOOD — indexes for frequently queried columns
// schema.prisma
model Course {
  id              String   @id @default(cuid())
  title           String
  slug            String   @unique    // Index for URL lookups
  instructorId    String
  categoryId      String
  isPublished     Boolean  @default(false)
  price           Float    @default(0)
  enrollmentCount Int      @default(0)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // Indexes for common query patterns
  @@index([instructorId])             // Queries: courses by instructor
  @@index([categoryId])               // Queries: courses by category
  @@index([isPublished, createdAt])   // Queries: published courses, sorted by date
  @@index([price, isPublished])       // Queries: free vs paid courses
  @@index([title])                    // Queries: search by title (if using string matching)
}

model Enrollment {
  id        String   @id @default(cuid())
  userId    String
  courseId  String
  status    EnrollmentStatus @default(ACTIVE)
  createdAt DateTime @default(now())

  @@unique([userId, courseId])                    // Composite unique index
  @@index([userId, status])                       // Queries: user enrollments by status
  @@index([courseId, status])                     // Queries: course enrollment count
  @@index([createdAt])                            // Queries: recent enrollments
}
```

### Index Rules

| Column Type | Index When | Example |
|-------------|-----------|---------|
| Foreign keys | Always | `instructorId`, `categoryId` |
| Unique identifiers | Always | `slug`, `email` |
| Sort columns | Frequently sorted | `createdAt`, `updatedAt` |
| Filter columns | Frequently filtered | `isPublished`, `status`, `role` |
| Search columns | Text search | `title` (with `pg_trgm` if PostgreSQL) |
| Boolean columns | Only if selective (<50% true) | `isPublished` (composite index) |

### Avoid N+1 Queries

```typescript
// ✅ GOOD — use `include` to fetch related data in one query
async getCourseWithLessons(courseId: string): Promise<CourseDetail> {
  return this.prisma.course.findUnique({
    where: { id: courseId },
    include: {
      instructor: {
        select: { id: true, name: true, avatarUrl: true },
      },
      sections: {
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            orderBy: { order: 'asc' },
            select: {
              id: true,
              title: true,
              duration: true,
              isFree: true,
            },
          },
        },
      },
    },
  });
  // Executes 1 query instead of 1 + N
}

// ❌ BAD — N+1 queries inside a loop
async getCourseWithLessons(courseId: string): Promise<any> {
  const course = await this.prisma.course.findUnique({ where: { id: courseId } });

  // ❌ For each section, another query...
  const sections = await this.prisma.section.findMany({
    where: { courseId },
    orderBy: { order: 'asc' },
  });

  // ❌ For each lesson in each section, another query...
  for (const section of sections) {
    section.lessons = await this.prisma.lesson.findMany({
      where: { sectionId: section.id },
    });
  }
  // Total: 1 + 1 + N queries (where N = number of sections)
  return course;
}
```

### Query Batching with Promise.all

```typescript
// ✅ GOOD — batch independent queries
async getDashboardData(userId: string): Promise<DashboardData> {
  const [enrollments, completedLessons, certificates, recentActivity] = await Promise.all([
    this.prisma.enrollment.findMany({ where: { userId }, include: { course: { select: { id: true, title: true } } } }),
    this.prisma.lessonProgress.count({ where: { userId, completed: true } }),
    this.prisma.certificate.findMany({ where: { userId }, orderBy: { issuedAt: 'desc' }, take: 5 }),
    this.prisma.activity.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 10 }),
  ]);

  return { enrollments, completedLessons, certificates, recentActivity };
  // All 4 queries run in parallel
}

// ❌ BAD — sequential queries
async getDashboardData(userId: string): Promise<DashboardData> {
  // ❌ Each query waits for the previous to complete
  const enrollments = await this.prisma.enrollment.findMany({ where: { userId } });
  const completedLessons = await this.prisma.lessonProgress.count({ where: { userId, completed: true } });
  const certificates = await this.prisma.certificate.findMany({ where: { userId } });
  const recentActivity = await this.prisma.activity.findMany({ where: { userId } });
  // Total time = sum of all 4 query times
  return { enrollments, completedLessons, certificates, recentActivity };
}
```

### Raw Queries (When to Use)

```typescript
// ✅ GOOD — raw query when Prisma generates suboptimal SQL
// Complex aggregation that Prisma handles poorly
async getCourseAnalytics(courseId: string): Promise<CourseAnalytics> {
  const result = await this.prisma.$queryRaw<CourseAnalytics[]>`
    SELECT
      COUNT(DISTINCT e.user_id) as total_enrollments,
      COUNT(DISTINCT lp.user_id) FILTER (WHERE lp.completed = true) as completions,
      AVG(r.rating) as avg_rating,
      COUNT(r.id) as total_reviews,
      SUM(lp.watch_duration_seconds) / 3600.0 as total_watch_hours
    FROM courses c
    LEFT JOIN enrollments e ON e.course_id = c.id
    LEFT JOIN lesson_progress lp ON lp.course_id = c.id
    LEFT JOIN reviews r ON r.course_id = c.id
    WHERE c.id = ${courseId}
    GROUP BY c.id
  `;
  return result[0];
}

// ❌ BAD — raw query when Prisma can do it cleanly
async getCourse(courseId: string): Promise<Course> {
  // ❌ Prisma's generated query is already optimal for simple lookups
  const result = await this.prisma.$queryRaw<Course[]>`
    SELECT id, title, description, price, instructor_id, created_at
    FROM courses
    WHERE id = ${courseId}
    AND deleted_at IS NULL
  `;
  return result[0];
  // ✅ Use prisma.course.findUnique(...) instead
}
```

---

## API Performance

### Compression Middleware

```typescript
// ✅ GOOD — enable compression in main.ts
import * as compression from 'compression';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(compression({
    level: 6,              // Default compression level (1-9)
    threshold: 1024,       // Only compress responses > 1KB
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      return compression.filter(req, res);
    },
  }));

  await app.listen(3000);
}
```

### Response Caching Headers

```typescript
// ✅ GOOD — set cache headers on appropriate endpoints
@Controller('courses')
export class CoursesController {
  @Get()
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  async findAll(@Query() query: CourseQueryDto) {
    return this.coursesService.findAll(query);
  }

  @Get('featured')
  @Header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
  async getFeatured() {
    return this.coursesService.getFeatured();
  }
}

// ✅ GOOD — set no-cache for dynamic/authenticated content
@Controller('profile')
export class ProfileController {
  @Get()
  @Header('Cache-Control', 'private, no-cache, no-store, must-revalidate')
  async getProfile(@CurrentUser() user: User) {
    return this.profileService.getProfile(user.id);
  }
}
```

### Rate Limiting

```typescript
// ✅ GOOD — configure rate limiting in main.ts
import rateLimit from 'express-rate-limit';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(rateLimit({
    windowMs: 60 * 1000,          // 1 minute window
    max: 100,                      // 100 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      statusCode: 429,
      message: 'Too many requests. Please try again later.',
    },
  }));

  // Stricter limits on auth routes
  app.use('/api/auth', rateLimit({
    windowMs: 15 * 60 * 1000,     // 15 minutes
    max: 10,                       // 10 login attempts
    skipSuccessfulRequests: true,
  }));

  await app.listen(3000);
}
```

### Lazy Loading for Heavy Modules

```typescript
// ✅ GOOD — lazy load admin/reporting modules
// app.module.ts
@Module({
  imports: [
    CoreModule,
    AuthModule,
    CoursesModule,
    UsersModule,
    // Heavy modules loaded lazily
  ],
})
export class AppModule {}

// ✅ GOOD — lazy loading via dynamic imports (NestJS)
// admin.module.ts
@Module({
  imports: [
    forwardRef(() => AppModule),
  ],
})
export class AdminModule {}

// ✅ GOOD — async module loading for heavy dependencies
@Module({})
export class ReportsModule {
  static async registerAsync(): Promise<DynamicModule> {
    // Heavy initialization (PDF generation, Excel parsing)
    await initializeReportEngine();
    return {
      module: ReportsModule,
      providers: [ReportService],
      exports: [ReportService],
    };
  }
}
```

### API Response Size Optimization

```typescript
// ✅ GOOD — selective field responses based on context
@Controller('courses')
export class CoursesController {
  // List endpoint — minimal fields
  @Get()
  async findAll(@Query() query: CourseQueryDto): Promise<CourseSummaryDto[]> {
    const courses = await this.coursesService.findAll(query);
    return courses.map((c) => ({
      id: c.id,
      title: c.title,
      price: c.price,
      thumbnailUrl: c.thumbnailUrl,
      enrollmentCount: c.enrollmentCount,
      instructor: { id: c.instructor.id, name: c.instructor.name },
    }));
  }

  // Detail endpoint — full fields
  @Get(':id')
  async findOne(@Param('id') id: string): Promise<CourseDetailDto> {
    const course = await this.coursesService.findById(id);
    return {
      ...course,
      sections: course.sections.map((s) => ({
        id: s.id,
        title: s.title,
        lessons: s.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          duration: l.duration,
          videoUrl: l.videoUrl,
        })),
      })),
    };
  }
}

// ❌ BAD — returns same full data for list endpoint
@Get()
async findAll(): Promise<Course[]> {
  return this.prisma.course.findMany({
    include: { sections: { include: { lessons: true } } },
  });
}
```

---

## React Frontend Performance

### Code Splitting with React.lazy

```typescript
// ✅ GOOD — lazy load heavy components
import { lazy, Suspense } from 'react';

const CourseEditor = lazy(() => import('@/pages/admin/CourseEditor'));
const AnalyticsDashboard = lazy(() => import('@/pages/admin/AnalyticsDashboard'));
const VideoPlayer = lazy(() => import('@/components/VideoPlayer'));

function App() {
  return (
    <Routes>
      <Route path="/admin/courses/:id/edit" element={
        <Suspense fallback={<PageSkeleton />}>
          <CourseEditor />
        </Suspense>
      } />
      <Route path="/admin/analytics" element={
        <Suspense fallback={<PageSkeleton />}>
          <AnalyticsDashboard />
        </Suspense>
      } />
      <Route path="/course/:id/lesson/:lessonId" element={
        <Suspense fallback={<VideoSkeleton />}>
          <VideoPlayer />
        </Suspense>
      } />
    </Routes>
  );
}

// ❌ BAD — eagerly loads everything
import CourseEditor from '@/pages/admin/CourseEditor';
import AnalyticsDashboard from '@/pages/admin/AnalyticsDashboard';
// All components and their dependencies loaded on initial bundle
```

### Memoization

```typescript
// ✅ GOOD — useMemo for expensive computations
function CourseList({ courses, filter }: CourseListProps) {
  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchesSearch = !filter.search ||
        c.title.toLowerCase().includes(filter.search.toLowerCase());
      const matchesCategory = !filter.categoryId || c.categoryId === filter.categoryId;
      const matchesPrice = !filter.maxPrice || c.price <= filter.maxPrice;
      return matchesSearch && matchesCategory && matchesPrice;
    });
  }, [courses, filter]);

  return filteredCourses.map((course) => (
    <CourseCard key={course.id} course={course} />
  ));
}

// ✅ GOOD — useCallback for stable callback references
function EnrollmentButton({ courseId, onEnroll }: EnrollmentButtonProps) {
  const handleEnroll = useCallback(async () => {
    try {
      await enrollInCourse(courseId);
      onEnroll(courseId);
    } catch (error) {
      showError(error);
    }
  }, [courseId, onEnroll]);

  return <Button onClick={handleEnroll}>Enroll Now</Button>;
}

// ❌ BAD — unnecessary memoization (premature optimization)
function UserAvatar({ user }: { user: User }) {
  const initials = useMemo(() => {
    // ❌ Simple string operation — doesn't need memoization
    return user.name.split(' ').map((n) => n[0]).join('');
  }, [user.name]);

  return <Avatar>{initials}</Avatar>;
}
```

### Avoiding Unnecessary Re-renders

```typescript
// ✅ GOOD — React.memo for pure components
const CourseCard = React.memo(({ course }: { course: Course }) => {
  return (
    <div className="course-card">
      <img src={course.thumbnailUrl} alt={course.title} loading="lazy" />
      <h3>{course.title}</h3>
      <p>{course.instructor.name}</p>
      <p className="price">{course.price === 0 ? 'Free' : `$${course.price}`}</p>
    </div>
  );
});

// ✅ GOOD — stable object/array references
function CourseList({ courses }: { courses: Course[] }) {
  const defaultFilter = useMemo(() => ({ search: '', categoryId: '' }), []);
  // ✅ defaultFilter reference never changes

  return <FilteredCourseList courses={courses} initialFilter={defaultFilter} />;
}

// ✅ GOOD — lifting state up to prevent cascading re-renders
function CoursePage() {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  return (
    <div>
      <CourseSidebar onSelect={setSelectedCourseId} />
      {/* ✅ CourseContent only re-renders when selectedCourseId changes */}
      <CourseContent courseId={selectedCourseId} />
    </div>
  );
}

// ❌ BAD — inline object/function creates new reference every render
function CourseList({ courses }: { courses: Course[] }) {
  return (
    <FilteredCourseList
      courses={courses}
      // ❌ New object every render — FilteredCourseList always re-renders
      initialFilter={{ search: '', categoryId: '' }}
    />
  );
}
```

### Proper Key Props in Lists

```typescript
// ✅ GOOD — stable, unique keys
function CourseList({ courses }: { courses: Course[] }) {
  return (
    <div>
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} />
      ))}
    </div>
  );
}

// ❌ BAD — index as key (causes re-render and state issues)
function CourseList({ courses }: { courses: Course[] }) {
  return (
    <div>
      {courses.map((course, index) => (
        <CourseCard key={index} course={course} />
        // ❌ Index changes when list is reordered/filtered
        // ❌ Causes all components to re-render and lose state
      ))}
    </div>
  );
}

// ❌ BAD — unstable key (random or timestamp)
function CourseList({ courses }: { courses: Course[] }) {
  return (
    <div>
      {courses.map((course) => (
        <CourseCard key={Math.random()} course={course} />
        // ❌ Every render gets new keys — React re-creates ALL DOM nodes
      ))}
    </div>
  );
}
```

### Image Optimization

```typescript
// ✅ GOOD — lazy loading with proper sizes
function CourseCard({ course }: { course: Course }) {
  return (
    <div className="course-card">
      <img
        src={course.thumbnailUrl}
        alt={course.title}
        loading="lazy"                        // Native lazy loading
        width={320}
        height={180}
        srcSet={`
          ${course.thumbnailSmall} 320w,
          ${course.thumbnailMedium} 640w,
          ${course.thumbnailLarge} 960w
        `}
        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
      />
    </div>
  );
}

// ❌ BAD — no optimization
function CourseCard({ course }: { course: Course }) {
  return (
    <div className="course-card">
      <img src={course.thumbnailUrl} alt={course.title} />
      {/* ❌ No lazy loading, no srcSet, no dimensions */}
      {/* ❌ Always loads full resolution image */}
    </div>
  );
}
```

### Virtual List for Large Datasets

```typescript
// ✅ GOOD — virtualize long lists
import { FixedSizeList } from 'react-window';

function CourseList({ courses }: { courses: Course[] }) {
  return (
    <FixedSizeList
      height={600}
      itemCount={courses.length}
      itemSize={120}
      width="100%"
    >
      {({ index, style }) => (
        <div style={style}>
          <CourseCard course={courses[index]} />
        </div>
      )}
    </FixedSizeList>
  );
  // ✅ Only renders visible items — handles 10,000+ courses
}
```

### State Management Performance

```typescript
// ✅ GOOD — colocated state (state near where it's used)
function CourseFilters() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  // ✅ State is local to the filter component

  return (
    <div>
      <SearchInput value={search} onChange={setSearch} />
      <CategorySelect value={category} onChange={setCategory} />
    </div>
  );
}

// ❌ BAD — global state for local concerns
// store/courseStore.ts
export const useCourseStore = create<CourseStore>((set) => ({
  filterSearch: '',       // ❌ Should be local state
  filterCategory: '',     // ❌ Should be local state
  currentPage: 1,         // ❌ Should be local state
  // ❌ Changes to these re-render ALL subscribers
}));
```

---

## Caching Strategy

### Cache Layers

```
┌──────────────────────┐
│  Browser Cache        │  Cache-Control headers
│  (User's device)      │  TTL: varies by content
├──────────────────────┤
│  CDN Cache            │  CloudFront, CloudFlare, etc.
│  (Edge locations)     │  TTL: 5-300 seconds
├──────────────────────┤
│  Application Cache    │  In-memory (Node.js process)
│  (NestJS/Express)     │  TTL: 1-60 seconds
├──────────────────────┤
│  Redis Cache          │  Distributed cache
│  (External)           │  TTL: 30-3600 seconds
├──────────────────────┤
│  Database             │  Primary data store
│  (PostgreSQL)         │  No TTL
└──────────────────────┘
```

### Redis Cache Implementation

```typescript
// ✅ GOOD — Redis caching service
@Injectable()
export class CacheService {
  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttlSeconds = 300,
  ): Promise<T> {
    // Try cache first
    const cached = await this.redis.get(key);
    if (cached) {
      return JSON.parse(cached) as T;
    }

    // Cache miss — fetch and store
    const data = await fetchFn();
    await this.redis.setex(key, ttlSeconds, JSON.stringify(data));
    return data;
  }

  async invalidate(pattern: string): Promise<void> {
    const keys = await this.redis.keys(pattern);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }

  async invalidateByTag(tag: string): Promise<void> {
    const keys = await this.redis.smembers(`tag:${tag}`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      await this.redis.del(`tag:${tag}`);
    }
  }
}

// ✅ GOOD — caching course data with tag-based invalidation
@Injectable()
export class CourseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async getPublishedCourses(): Promise<Course[]> {
    return this.cache.getOrSet('courses:published', async () => {
      return this.prisma.course.findMany({
        where: { isPublished: true },
        select: { id: true, title: true, price: true, thumbnailUrl: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    }, 300); // 5 minute TTL
  }

  async updateCourse(id: string, data: UpdateCourseDto): Promise<Course> {
    const course = await this.prisma.course.update({ where: { id }, data });
    // Invalidate related cache entries
    await this.cache.invalidate(`course:${id}`);
    await this.cache.invalidate('courses:published');
    await this.cache.invalidate('courses:featured');
    return course;
  }
}
```

### Cache Invalidation Rules

| Event | Invalidate | Pattern |
|-------|-----------|---------|
| Course published | Course detail, published list, category lists | `course:*`, `courses:published`, `courses:category:*` |
| User enrollment | User dashboard, course enrollment count | `user:${userId}:dashboard`, `course:${courseId}` |
| Lesson completed | User progress, course stats | `user:${userId}:progress:*` |
| Profile update | User profile, session cache | `user:${userId}:profile` |
| Content update | Content detail, search index | `content:${contentId}`, `search:index` |
| Admin action | All cached data (purge) | `*` |

### TTL Guidelines

| Data Type | TTL | Rationale |
|-----------|-----|-----------|
| Course catalog | 5 minutes | Updates are infrequent |
| Course detail | 2 minutes | Price/content changes |
| User profile | 10 minutes | Rarely changes |
| Enrollment data | 1 minute | More dynamic |
| Lesson content | 30 minutes | Almost never changes |
| Search results | 1 minute | Index may update |
| Static content | 1 hour | Terms, about, FAQ |
| Configuration | 5 minutes | env variables |

---

## Image & Asset Optimization

### Image Delivery Pipeline

```
Upload ──► Optimize ──► Generate Variants ──► CDN
              │
              ├─ WebP conversion
              ├─ Resize (thumbnail, medium, large)
              ├─ Strip metadata (EXIF)
              └─ Compress (quality 80%)
```

### Image Sizing Guidelines

| Context | Width | Format | Max Size | Loading |
|---------|-------|--------|----------|---------|
| Course thumbnail (card) | 320px | WebP | 50KB | Lazy |
| Course thumbnail (list) | 640px | WebP | 100KB | Lazy |
| Course thumbnail (hero) | 960px | WebP | 200KB | Eager |
| User avatar | 96px | WebP | 10KB | Lazy |
| Banner image | 1440px | WebP | 300KB | Eager |
| Lesson thumbnail | 640px | WebP | 100KB | Lazy |

### Video Optimization

```typescript
// ✅ GOOD — video player with optimization
function VideoPlayer({ lesson }: { lesson: Lesson }) {
  return (
    <video
      controls
      preload="metadata"                 // Only load metadata initially
      poster={lesson.thumbnailUrl}       // Poster image
      width={854}
      height={480}
    >
      <source src={lesson.hlsUrl} type="application/x-mpegURL" />
      <source src={lesson.mp4Url} type="video/mp4" />
    </video>
  );
}

// ❌ BAD — no optimization
<video controls src={lesson.videoUrl} />
// ❌ Preloads entire video, no poster, no adaptive streaming
```

---

## Bundle Size & Code Splitting

### Bundle Analysis

```bash
# Analyze bundle size
npx source-map-explorer dist/main.js

# Use webpack-bundle-analyzer
npm install --save-dev webpack-bundle-analyzer

# In next.config.js or webpack config
const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');

module.exports = {
  plugins: [
    process.env.ANALYZE && new BundleAnalyzerPlugin(),
  ].filter(Boolean),
};
```

### Import Strategies

```typescript
// ✅ GOOD — tree-shakeable imports
import { Injectable } from '@nestjs/common';
import { isEmail } from 'class-validator';

// ✅ GOOD — dynamic import for heavy libraries
async function generateCertificate(userId: string, courseId: string): Promise<Buffer> {
  const PDFDocument = await import('pdfkit'); // Dynamic import
  const doc = new PDFDocument.default();
  // Generate PDF...
  return doc;
}

// ❌ BAD — importing entire library
import * as _ from 'lodash'; // ❌ Imports entire lodash

// ✅ GOOD — import only what's needed
import debounce from 'lodash/debounce';
import groupBy from 'lodash/groupBy';
```

### Bundle Budget Targets

| Asset | Target | Warning | Critical |
|-------|--------|---------|----------|
| Initial JS (main bundle) | < 150KB | > 200KB | > 300KB |
| Initial CSS | < 30KB | > 50KB | > 80KB |
| Lazy-loaded chunk | < 80KB | > 120KB | > 200KB |
| Total page weight | < 1MB | > 2MB | > 3MB |
| Images per page | < 500KB | > 1MB | > 2MB |
| Fonts | < 50KB | > 100KB | > 200KB |

---

## Monitoring & Metrics

### Key Performance Metrics

| Metric | Target | Warning | Critical |
|--------|--------|---------|----------|
| API response time (p50) | < 100ms | > 200ms | > 500ms |
| API response time (p95) | < 300ms | > 500ms | > 1000ms |
| API response time (p99) | < 500ms | > 1000ms | > 3000ms |
| Database query time (p50) | < 10ms | > 25ms | > 50ms |
| Database query time (p95) | < 50ms | > 100ms | > 200ms |
| Cache hit rate | > 80% | < 70% | < 50% |
| Error rate | < 0.1% | > 0.5% | > 1% |
| CPU usage | < 60% | > 80% | > 90% |
| Memory usage | < 70% | > 85% | > 95% |
| Active database connections | < 50% | > 70% | > 90% |

### Logging Performance Metrics

```typescript
// ✅ GOOD — structured logging with performance data
@Injectable()
export class PerformanceInterceptor implements NestInterceptor {
  constructor(private readonly logger: Logger) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const startTime = process.hrtime.bigint();

    return next.handle().pipe(
      tap({
        next: () => {
          const duration = Number(process.hrtime.bigint() - startTime) / 1_000_000;
          this.logger.log({
            message: 'Request completed',
            method: request.method,
            url: request.url,
            statusCode: context.switchToHttp().getResponse().statusCode,
            durationMs: duration.toFixed(2),
            userId: request.user?.id,
          });
        },
        error: (error) => {
          const duration = Number(process.hrtime.bigint() - startTime) / 1_000_000;
          this.logger.error({
            message: 'Request failed',
            method: request.method,
            url: request.url,
            durationMs: duration.toFixed(2),
            error: error.message,
          });
        },
      }),
    );
  }
}
```

### Database Query Logging (Development)

```typescript
// ✅ GOOD — log slow queries in development
// main.ts
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  if (process.env.NODE_ENV === 'development') {
    app.get(PrismaService).$on('query', (e: Prisma.QueryEvent) => {
      if (e.duration > 100) { // Log queries taking > 100ms
        console.log('\x1b[33m%s\x1b[0m', `SLOW QUERY (${e.duration}ms):`);
        console.log(e.query);
        console.log(e.params);
      }
    });
  }

  await app.listen(3000);
}
```

---

## Performance Budget

### Hard Budget (CI/CD Enforcement)

| Check | Threshold | Action |
|-------|-----------|--------|
| Bundle size (main) | < 200KB | Warning |
| Bundle size (main) | > 300KB | Build failure |
| Lighthouse Performance score | > 85 | Warning |
| Lighthouse Performance score | < 70 | Build failure |
| API p95 response time | < 500ms | Warning |
| API p95 response time | > 1000ms | Alert |

### Soft Budget (Developer Awareness)

| Check | Threshold | Action |
|-------|-----------|--------|
| Page load time | < 3s | Acceptable |
| Page load time | > 5s | Needs optimization |
| Time to Interactive | < 3s | Acceptable |
| Time to Interactive | > 5s | Needs optimization |
| Largest Contentful Paint | < 2.5s | Acceptable |
| Largest Contentful Paint | > 4s | Needs optimization |
| Cumulative Layout Shift | < 0.1 | Acceptable |
| Cumulative Layout Shift | > 0.25 | Needs optimization |
| First Input Delay | < 100ms | Acceptable |
| First Input Delay | > 300ms | Needs optimization |

---

## Performance Review Checklist

### Backend
- [ ] All list endpoints are paginated?
- [ ] Prisma queries use `select` to fetch only needed fields?
- [ ] N+1 queries avoided (proper `include` usage)?
- [ ] Independent queries batched with `Promise.all`?
- [ ] Indexes exist for all WHERE, JOIN, ORDER BY, GROUP BY columns?
- [ ] Compression middleware enabled?
- [ ] Rate limiting configured?
- [ ] Cache headers set on appropriate endpoints?
- [ ] Redis caching for hot data?
- [ ] Cache invalidation on all write operations?
- [ ] Raw queries only when Prisma can't optimize?
- [ ] Heavy modules lazy-loaded?
- [ ] No `SELECT *` anywhere?

### Frontend
- [ ] React.lazy and Suspense for code splitting?
- [ ] useMemo/useCallback for expensive computations?
- [ ] React.memo for pure components?
- [ ] Stable keys in list renders?
- [ ] Virtual lists for large datasets?
- [ ] Images lazy-loaded with proper srcSet/sizes?
- [ ] Bundle size analyzed and under budget?
- [ ] Tree-shakeable imports (no `import *`)?
- [ ] No unnecessary re-renders?
- [ ] State management performance (colocated state)?
- [ ] Video preload set to `metadata`?
- [ ] Proper `Cache-Control` headers?

### Database
- [ ] Prisma schema has appropriate indexes?
- [ ] Query execution plan reviewed for slow queries?
- [ ] No N+1 query patterns?
- [ ] Cursor-based pagination for large datasets?
- [ ] Regular `VACUUM ANALYZE` on PostgreSQL?
- [ ] Connection pooling configured?
- [ ] Long-running queries identified and optimized?

---

> **Performance is not an afterthought — it is a design constraint. Every feature must consider its performance impact before implementation. If a feature cannot be implemented within the performance budget, the implementation must be redesigned.**
