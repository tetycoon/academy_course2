# Enrollments Module

## Purpose
Track customer course enrollments. Created after successful payment. Manages progress tracking, trainer assignment, batch assignment, and course completion status. One customer can have multiple enrollments (multiple courses).

## Frontend

### Components (Customer Portal)
| Component | Route | Description |
|-----------|-------|-------------|
| `MyCoursesPage` | `/my-courses` | List of purchased courses with progress bars |
| `CourseContentPage` | `/my-courses/:id` | Live sessions, recorded videos, materials for enrolled course |
| `EnrollmentCard` | — | Course name, plan, trainer, slot, progress %, completion badge |
| `ProgressBar` | — | Visual % complete indicator |
| `ContinueWatching` | — | Resume last watched video |
| `CourseCompleteBadge` | — | Badge shown when 100% complete |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `EnrollmentTable` | `/admin/enrollments` | Filterable table — customer, course, plan, trainer, batch, progress, status |
| `EnrollmentDetail` | `/admin/enrollments/:id` | Full detail — progress breakdown, session attendance, payment info |
| `AssignTrainerModal` | — | Select trainer + batch for enrollment |
| `ProgressEditor` | — | Manual progress % adjustment |
| `MarkCompleteButton` | — | Mark enrollment as completed |

### States
- **Loading**: Skeleton cards on My Courses page
- **Empty**: "You haven't purchased any courses yet" — with Browse Courses CTA
- **Error**: Toast on trainer assignment failure
- **Edge Cases**: Re-enrollment (customer buys same course again after expiry); transfer enrollment to different batch

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/enrollments` | System | Create enrollment (called after payment verify) |
| `GET` | `/api/enrollments` | Admin | List all enrollments (filterable) |
| `GET` | `/api/enrollments/my` | Customer | Current customer's enrollments |
| `GET` | `/api/enrollments/:id` | Mixed | Enrollment detail |
| `PATCH` | `/api/enrollments/:id/trainer` | Admin | Assign/change trainer |
| `PATCH` | `/api/enrollments/:id/batch` | Admin | Assign/change batch |
| `PATCH` | `/api/enrollments/:id/progress` | Admin | Update progress % |
| `PATCH` | `/api/enrollments/:id/complete` | Admin | Mark course completed |

### Query Parameters (Admin List)

| Param | Type | Description |
|-------|------|-------------|
| `status` | string | `active` | `completed` | `cancelled` |
| `courseId` | string | Filter by course |
| `trainerId` | string | Filter by trainer |
| `batchId` | string | Filter by batch |
| `search` | string | Customer name/email |
| `page` | number | Pagination |

### Service Methods

| Method | Description |
|--------|-------------|
| `create(data)` | Create after payment — sets status=active, progress=0 |
| `findAll(query)` | Paginated list with filters, JOIN customer + course + trainer |
| `findByCustomer(customerId)` | All enrollments for a customer (portal) |
| `findById(id)` | Full detail with all relations |
| `assignTrainer(id, trainerId)` | Update trainer reference |
| `assignBatch(id, batchId)` | Update batch reference |
| `updateProgress(id, progress)` | Set progress 0-100 |
| `markComplete(id)` | Set status=completed, completedAt=now |
| `getStats()` | Active count, completed count, new this month |

## Database Schema

```prisma
model Enrollment {
  id          String   @id @default(uuid())
  customerId  String
  courseId    String
  planId      String?
  trainerId   String?
  batchId     String?
  status      String   @default("active")
  progress    Int      @default(0)
  enrolledAt  DateTime @default(now())
  completedAt DateTime?

  customer     Customer     @relation(fields: [customerId], references: [id])
  course       Course       @relation(fields: [courseId], references: [id])
  plan         CoursePlan?  @relation(fields: [planId], references: [id])
  trainer      Trainer?     @relation(fields: [trainerId], references: [id])
  batch        Batch?       @relation(fields: [batchId], references: [id])
  payment      Payment?
  certificates Certificate[]

  @@unique([customerId, courseId])
  @@index([customerId])
  @@index([courseId])
  @@index([status])
  @@index([trainerId])
}
```

### Status Values

| Status | Description |
|--------|-------------|
| `active` | In progress — customer can access content |
| `completed` | Finished — certificate can be generated |
| `cancelled` | Refunded or admin-cancelled — access revoked |

## Module Relationships

```
EnrollmentsModule
  ├── CustomersModule (enrollment belongs to customer)
  ├── CoursesModule (enrollment belongs to course)
  ├── CoursePlansModule (enrollment references selected plan)
  ├── PaymentsModule (1:1 with payment)
  ├── TrainersModule (trainer assigned to enrollment)
  ├── BatchesModule (batch assigned to enrollment)
  ├── SessionsModule (customer sees sessions via enrollment course + batch)
  ├── RecordedVideosModule (customer sees videos via enrollment course)
  ├── MaterialsModule (customer sees materials via enrollment course)
  ├── CertificatesModule (enrollment has many certificates)
  └── NotificationsModule (enrollment triggers notifications)
```

### Content Access Rule
```
Customer requests course content
  → Check if Enrollment exists with customerId + courseId AND status = "active" or "completed"
    → If yes → serve content
    → If no → 403 Forbidden
```
