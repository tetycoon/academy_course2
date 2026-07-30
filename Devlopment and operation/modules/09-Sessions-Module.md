# Sessions Module (Live Sessions)

## Purpose
Manage live classroom sessions. Admin schedules sessions with meeting links (Zoom/Google Meet/Teams), assigns trainers and batches, and manages reminders. Customers can view upcoming sessions and join live classes for their enrolled courses.

## Frontend

### Components (Customer Portal)
| Component | Route | Description |
|-----------|-------|-------------|
| `LiveSessionsPage` | `/my-courses/:id/sessions` | List of upcoming and past sessions |
| `SessionCard` | — | Title, trainer, date/time, meeting link (active near start time), status badge |
| `JoinButton` | — | Enabled 10 min before session start; disabled after end |
| `UpcomingWidget` | `/dashboard` | Next 3 upcoming sessions across all courses |
| `SessionCountdown` | — | Countdown timer to next session |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `SessionList` | `/admin/sessions` | Filterable table — title, course, trainer, batch, date, status |
| `SessionForm` | `/admin/sessions/new` | Create — title, select course, select trainer, select batch, meeting link, date/time, duration, description |
| `SessionEdit` | `/admin/sessions/:id/edit` | Edit session details |
| `SessionCalendar` | `/admin/sessions/calendar` | Calendar view of all sessions |

### States
- **Loading**: Skeleton on session list
- **Empty**: "No sessions scheduled"
- **Upcoming**: Session card with future date (Join disabled)
- **Live**: Session card highlighted — Join button active
- **Completed**: Muted card with "Completed" badge (Join disabled)
- **Edge Cases**: Meeting link open in new tab; session overlap detection; reminder notif 1 hour before

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/sessions` | Admin | Create session |
| `GET` | `/api/sessions` | Admin | List all sessions (filterable) |
| `GET` | `/api/sessions/upcoming` | Customer | Upcoming sessions for customer's enrolled courses |
| `GET` | `/api/sessions/course/:courseId` | Mixed | Sessions for a course (customer: own enrollment only) |
| `GET` | `/api/sessions/:id` | Mixed | Session detail |
| `PATCH` | `/api/sessions/:id` | Admin | Update |
| `DELETE` | `/api/sessions/:id` | Admin | Delete |
| `POST` | `/api/sessions/:id/remind` | Admin | Send reminder to all enrolled customers |

### Service Methods

| Method | Description |
|--------|-------------|
| `create(data)` | Create session, check trainer availability |
| `findAll(query)` | Paginated with course, trainer, status filters |
| `findUpcoming(customerId)` | Sessions for customer's enrolled courses where scheduledAt > now |
| `findByCourse(courseId)` | All sessions for a course |
| `update(id, data)` | Reschedule, change trainer/link |
| `delete(id)` | Cancel session |
| `getUpcomingReminders()` | Cron job — finds sessions starting within 1 hour, triggers notification |

## Database Schema

```prisma
model Session {
  id          String    @id @default(uuid())
  courseId    String
  trainerId   String?
  batchId     String?
  title       String
  description String?
  meetingLink String
  scheduledAt DateTime
  duration    Int?
  status      String    @default("scheduled")
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  course     Course   @relation(fields: [courseId], references: [id])
  trainer    Trainer? @relation(fields: [trainerId], references: [id])
  batch      Batch?   @relation(fields: [batchId], references: [id])

  @@index([courseId])
  @@index([scheduledAt])
  @@index([status])
  @@index([trainerId])
  @@index([batchId])
}
```

### Session Status Lifecycle
| Status | Meaning | Join Button |
|--------|---------|-------------|
| `scheduled` | Future session | Disabled (shows date/time) |
| `live` | Currently happening | Enabled |
| `completed` | Session over | Disabled (may show recording) |
| `cancelled` | Removed by admin | Hidden |

### Access Control Logic
```typescript
// Customer can view/join session if:
// 1. They have an active enrollment for the session's course
// AND
// 2. (Session has no batch) OR (Session's batch matches customer's enrollment batch)

async canAccess(customerId: string, sessionId: string): Promise<boolean> {
  const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
  const enrollment = await this.prisma.enrollment.findFirst({
    where: {
      customerId,
      courseId: session.courseId,
      status: { in: ['active', 'completed'] }
    }
  });
  if (!enrollment) return false;
  if (session.batchId && enrollment.batchId !== session.batchId) return false;
  return true;
}
```

## Module Relationships

```
SessionsModule
  ├── CoursesModule (session belongs to course)
  ├── TrainersModule (session assigned to trainer)
  ├── BatchesModule (session belongs to batch)
  ├── EnrollmentsModule (access control via enrollment)
  └── NotificationsModule (session reminders)
```

### Reminder Cron Job
```typescript
// Runs every 15 minutes
@Cron('*/15 * * * *')
async sendSessionReminders() {
  const upcomingSessions = await this.prisma.session.findMany({
    where: {
      scheduledAt: {
        gte: new Date(),
        lte: new Date(Date.now() + 60 * 60 * 1000) // within 1 hour
      },
      status: 'scheduled'
    },
    include: { course: { include: { enrollments: { where: { status: 'active' } } } } }
  });

  for (const session of upcomingSessions) {
    for (const enrollment of session.course.enrollments) {
      await this.notificationsService.sendSessionReminder(
        enrollment.customerId,
        session
      );
    }
  }
}
```
