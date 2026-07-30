# Courses Module

## Purpose
Manage online courses. Admin creates/publishes courses with description, syllabus, banner, and benefits. Visitors and customers can browse published courses.

## Frontend

### Components (Landing)
| Component | Route | Description |
|-----------|-------|-------------|
| `HomePage` | `/` | Hero banner, featured courses, new courses, popular courses, categories, testimonials, FAQs |
| `CourseCard` | — | Image, title, price, trainer, duration — reused in lists |
| `CourseListPage` | `/courses` | All courses with search bar, category filter, sort |
| `CourseDetailPage` | `/courses/:slug` | Banner, description, syllabus, benefits, trainer details, plans, pricing, Enroll CTA |
| `FeaturedCourses` | — | Horizontal scroll section on homepage |
| `CategorySection` | — | Course categories with count |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `AdminCourseList` | `/admin/courses` | Table with title, status, plans count, actions |
| `CourseForm` | `/admin/courses/new` | Form — title, slug, description, banner upload, syllabus editor, benefits list |
| `CourseEdit` | `/admin/courses/:id/edit` | Pre-filled form |
| `SyllabusBuilder` | — | Drag-and-drop module/lesson organizer |
| `PublishToggle` | — | Toggle draft/published status |

### States
- **Loading**: Skeleton cards on course list and detail
- **Empty**: "No courses found" with illustration
- **Error**: Toast on publish failure, image upload failure
- **Edge Cases**: Slug auto-generated from title (unique constraint); banner image max 2MB; syllabus with unlimited modules

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/courses` | Public | List published courses (search, filter, paginate) |
| `GET` | `/api/courses/featured` | Public | Featured courses for landing |
| `GET` | `/api/courses/popular` | Public | Popular courses (by enrollment count) |
| `GET` | `/api/courses/new` | Public | Recently added courses |
| `GET` | `/api/courses/:slug` | Public | Course detail with plans, trainer, syllabus |
| `POST` | `/api/courses` | Admin | Create course |
| `PATCH` | `/api/courses/:id` | Admin | Update course |
| `DELETE` | `/api/courses/:id` | Admin | Soft delete |
| `PATCH` | `/api/courses/:id/publish` | Admin | Toggle publish status |

### Query Parameters (Public List)

| Param | Type | Description |
|-------|------|-------------|
| `search` | string | Search by title |
| `category` | string | Filter by category |
| `level` | string | Filter by level (beginner/intermediate/advanced) |
| `sort` | string | `newest` | `popular` | `price-low` | `price-high` |
| `page` | number | Page number |
| `limit` | number | Per page |

### Service Methods

| Method | Description |
|--------|-------------|
| `findAll(query)` | Published courses with filters, pagination, includes plan count |
| `findBySlug(slug)` | Single course with plans, trainer, full syllabus |
| `findFeatured()` | Featured courses (max 8) |
| `findPopular()` | Top 6 by enrollment count |
| `findNew()` | Latest 6 courses |
| `create(data)` | Create with auto-slug generation |
| `update(id, data)` | Update all fields |
| `softDelete(id)` | Set `deletedAt` timestamp |
| `togglePublish(id)` | Switch `draft` ↔ `published` |

## Database Schema

```prisma
model Course {
  id          String   @id @default(uuid())
  title       String
  slug        String   @unique
  description String?
  banner      String?
  duration    String?
  syllabus    Json?
  benefits    Json?
  status      String   @default("draft")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  deletedAt   DateTime?

  plans       CoursePlan[]
  enrollments Enrollment[]
  sessions    Session[]
  videos      RecordedVideo[]
  materials   Material[]
  certificates Certificate[]
  batches     Batch[]

  @@index([status])
  @@index([slug])
  @@index([createdAt])
}
```

### Syllabus JSON Structure
```json
[
  {
    "module": "Introduction",
    "lessons": [
      { "title": "Welcome", "duration": "10 min" },
      { "title": "Setup", "duration": "15 min" }
    ]
  },
  {
    "module": "Core Concepts",
    "lessons": [
      { "title": "Topic 1", "duration": "30 min" },
      { "title": "Topic 2", "duration": "25 min" }
    ]
  }
]
```

### Status Values
| Status | Description |
|--------|-------------|
| `draft` | Not visible to visitors |
| `published` | Visible on landing pages, available for enrollment |
| `archived` | Hidden, existing enrollees retain access |

## Module Relationships

```
CoursesModule
  ├── CoursePlansModule (one course has many plans)
  ├── EnrollmentsModule (one course has many enrollments)
  ├── SessionsModule (one course has many live sessions)
  ├── RecordedVideosModule (one course has many videos)
  ├── MaterialsModule (one course has many materials)
  ├── CertificatesModule (one course has many certificates)
  ├── BatchesModule (one course can have many batches)
  └── CategoriesModule (optional — course belongs to category)
```

### Visibility Rules
| Course Status | Public List | Course Detail | Enroll |
|---------------|-------------|---------------|--------|
| `draft` | Hidden | Hidden | Hidden |
| `published` | Shown | Shown | Enabled |
| `archived` | Hidden | Hidden | Disabled |
