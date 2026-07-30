# Trainers Module

## Purpose
Manage trainer profiles. Trainers are internal resources managed by admin — there is no trainer portal or login. Admin creates/edits trainers and assigns them to courses, batches, and enrollments.

## Frontend

### Components (Public)
| Component | Route | Description |
|-----------|-------|-------------|
| `TrainerCard` | `/courses/:slug` | Trainer name, image, specialization, experience — shown on course detail |
| `TrainerHighlight` | `/` | "Our Trainers" section on landing page |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `TrainerList` | `/admin/trainers` | Table — name, qualification, specialization, assigned courses count |
| `TrainerForm` | `/admin/trainers/new` | Create — name, qualification, experience, specialization, bio, profile image upload |
| `TrainerEdit` | `/admin/trainers/:id/edit` | Pre-filled edit form |
| `TrainerSchedule` | `/admin/trainers/:id/schedule` | View trainer's upcoming sessions |

### States
- **Loading**: Skeleton cards on trainer list
- **Empty**: "No trainers added yet"
- **Edge Cases**: Trainer cannot be deleted if assigned to active enrollments or batches

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/trainers` | Public | List all trainers |
| `GET` | `/api/trainers/:id` | Public | Trainer detail |
| `POST` | `/api/trainers` | Admin | Create trainer |
| `PATCH` | `/api/trainers/:id` | Admin | Update trainer |
| `DELETE` | `/api/trainers/:id` | Admin | Delete trainer |

### Service Methods

| Method | Description |
|--------|-------------|
| `findAll()` | List all trainers (active) |
| `findById(id)` | Single trainer with assigned courses count |
| `create(data)` | Create trainer profile |
| `update(id, data)` | Update fields |
| `delete(id)` | Soft delete — fails if has active enrollments |

## Database Schema

```prisma
model Trainer {
  id             String   @id @default(uuid())
  name           String
  qualification  String?
  experience     String?
  specialization String?
  bio            String?
  image          String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  deletedAt      DateTime?

  enrollments    Enrollment[]
  batches        Batch[]
  sessions       Session[]

  @@index([name])
}
```

## Module Relationships

```
TrainersModule
  ├── CoursesModule (trainer assigned to courses)
  ├── EnrollmentsModule (trainer assigned to enrollments)
  ├── BatchesModule (trainer leads batches)
  └── SessionsModule (trainer conducts live sessions)
```

### Assignment Points
| Assignment | Table | Cardinality |
|-----------|-------|-------------|
| Trainer → Enrollment | Enrollment.trainerId | One trainer has many enrollments |
| Trainer → Batch | Batch.trainerId | One trainer leads many batches |
| Trainer → Session | Session.trainerId | One trainer conducts many sessions |

### Delete Restriction
```typescript
async delete(id: string) {
  const activeEnrollments = await this.prisma.enrollment.count({
    where: { trainerId: id, status: 'active' }
  });

  if (activeEnrollments > 0) {
    throw new BadRequestException(
      'Cannot delete trainer with active enrollments. Reassign students first.'
    );
  }

  return this.prisma.trainer.update({
    where: { id },
    data: { deletedAt: new Date() }
  });
}
```
