# Batches Module

## Purpose
Manage course batches and slot timing. Admin creates batches with assigned trainer, slot time, meeting link, and date range. Customers are assigned to batches for live session scheduling.

## Frontend

### Components (Customer Portal)
| Component | Route | Description |
|-----------|-------|-------------|
| `BatchInfo` | `/my-courses/:id` | Batch name, slot timing, trainer name, meeting link |
| `UpcomingSessions` | `/my-courses/:id` | Sessions under this batch with join links |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `BatchList` | `/admin/batches` | Table — name, course, trainer, slot time, customer count |
| `BatchForm` | `/admin/batches/new` | Create — name, select course, select trainer, slot time, meeting link, start/end date |
| `BatchEdit` | `/admin/batches/:id/edit` | Edit batch details |
| `BatchCustomers` | `/admin/batches/:id/customers` | Assign/remove customers to batch |
| `SlotTimePicker` | — | Time range selector (e.g., 10:00 AM - 11:00 AM) |

### States
- **Loading**: Skeleton on batch list
- **Empty**: "No batches created yet"
- **Edge Cases**: Batch cannot be deleted if customers are assigned; slot time conflicts with trainer's existing batches

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/batches` | Admin | List all batches |
| `GET` | `/api/batches/:id` | Admin | Batch detail |
| `POST` | `/api/batches` | Admin | Create batch |
| `PATCH` | `/api/batches/:id` | Admin | Update batch |
| `DELETE` | `/api/batches/:id` | Admin | Delete batch |
| `POST` | `/api/batches/:id/assign` | Admin | Assign customers to batch |

### Service Methods

| Method | Description |
|--------|-------------|
| `findAll(query)` | List with course + trainer + customer count |
| `findById(id)` | Batch detail with all customers |
| `create(data)` | Create batch (check trainer slot conflict) |
| `update(id, data)` | Update slot, trainer, meeting link |
| `delete(id)` | Delete if no customers assigned |
| `assignCustomers(batchId, customerIds)` | Link customers to batch via Enrollment |
| `getMyBatch(customerId)` | Get batch info for customer's enrollment |

## Database Schema

```prisma
model Batch {
  id          String    @id @default(uuid())
  name        String
  courseId    String?
  trainerId   String?
  slotTime    String?
  meetingLink String?
  startDate   DateTime?
  endDate     DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  course      Course?      @relation(fields: [courseId], references: [id])
  trainer     Trainer?     @relation(fields: [trainerId], references: [id])
  enrollments Enrollment[]
  sessions    Session[]

  @@index([trainerId])
  @@index([courseId])
}
```

### Slot Conflict Detection
```typescript
async checkSlotConflict(trainerId: string, slotTime: string, startDate: Date, endDate: Date) {
  const existing = await this.prisma.batch.findFirst({
    where: {
      trainerId,
      slotTime,
      startDate: { lte: endDate },
      endDate: { gte: startDate }
    }
  });
  if (existing) {
    throw new ConflictException('Trainer already assigned to a batch in this slot');
  }
}
```

## Module Relationships

```
BatchesModule
  ├── TrainersModule (batch assigned to trainer)
  ├── CoursesModule (batch belongs to course)
  ├── EnrollmentsModule (batch assigned to enrollments)
  └── SessionsModule (sessions organized by batch)
```

### Customer sees batch info via:
```
Customer
  → Enrollments (filter: customerId, batchId not null)
    → Batch (batchId)
      → trainer name, slotTime, meetingLink, Session[]
```

### Batch → Enrollment Assignment
```
Admin creates Batch → customers are independent
Admin assigns customer to batch → Enrollment.batchId = batchId
Customer sees batch info in My Courses page
```
