# CoursePlans Module

## Purpose
Manage pricing plans per course. Each course can have multiple plans (e.g., Basic, Standard, Premium) with different prices, durations, features, and certificate availability.

## Frontend

### Components
| Component | Route | Description |
|-----------|-------|-------------|
| `PlanCard` | `/courses/:slug` | Pricing card — plan name, price, features list, duration, "Enroll Now" button |
| `PlanCompare` | `/courses/:slug` | Side-by-side plan comparison table |
| `AdminPlanList` | `/admin/courses/:id/plans` | Table of plans per course |
| `PlanForm` | `/admin/courses/:id/plans/new` | Create form — name, price, duration, features (dynamic list), validity, certificate toggle |
| `PlanEdit` | `/admin/courses/:id/plans/:planId/edit` | Pre-filled form |

### States
- **Loading**: Skeleton plan cards during course detail load
- **Empty**: "No plans added yet" on admin view
- **Selected**: Highlighted plan card when user clicks "Enroll Now"
- **Edge Cases**: Price must be > 0; plan name unique per course; at least one plan required for enrollment

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/courses/:courseId/plans` | Public | Plans for a course |
| `GET` | `/api/plans/:id` | Public | Single plan detail |
| `POST` | `/api/courses/:courseId/plans` | Admin | Create plan |
| `PATCH` | `/api/plans/:id` | Admin | Update plan |
| `DELETE` | `/api/plans/:id` | Admin | Delete plan |

### Service Methods

| Method | Description |
|--------|-------------|
| `findByCourse(courseId)` | All plans for course, ordered by price ASC |
| `findById(id)` | Single plan with course info |
| `create(courseId, data)` | Create plan for course |
| `update(id, data)` | Update price, duration, features |
| `delete(id)` | Delete plan (only if no enrollments reference it) |

## Database Schema

```prisma
model CoursePlan {
  id            String   @id @default(uuid())
  courseId      String
  planName      String
  price         Decimal
  duration      String?
  features      Json?
  validity      Int?
  certAvailable Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  course       Course       @relation(fields: [courseId], references: [id])
  enrollments  Enrollment[]

  @@unique([courseId, planName])
  @@index([courseId])
}
```

### Price Validation
| Field | Rule |
|-------|------|
| `price` | Decimal(10,2), must be > 0 |
| `planName` | Required, unique per course (case-insensitive) |
| `validity` | Integer days — e.g., 90, 180, 365 |
| `certAvailable` | Controls whether enrollment generates certificate |

### Features JSON Structure
```json
[
  { "label": "Live Sessions", "included": true },
  { "label": "Recorded Videos", "included": true },
  { "label": "Study Materials", "included": true },
  { "label": "Certificate", "included": false },
  { "label": "1-on-1 Mentoring", "included": false }
]
```

## Module Relationships

```
CoursePlansModule
  ├── CoursesModule (plan belongs to course)
  ├── EnrollmentsModule (plan referenced by enrollment)
  └── PaymentsModule (plan price used in Razorpay order)
```

### Dependency Rules
| Action | Constraint |
|--------|------------|
| Delete plan | Blocked if any active enrollment references it |
| Update price | Only allowed if no payments yet for this plan |
| Create plan | Requires existing course |
| List plans | Always show all (no status filter — plans are always active) |
