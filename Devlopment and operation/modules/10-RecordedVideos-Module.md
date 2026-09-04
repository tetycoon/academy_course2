# RecordedVideos Module

## Purpose
Manage recorded video content for courses. Admin uploads and organizes videos into modules. Customers can watch videos only for courses they have purchased. Tracks viewing progress for resume functionality.

## Frontend

### Components (Customer Portal)
| Component | Route | Description |
|-----------|-------|-------------|
| `VideoPlayer` | `/my-courses/:id/videos/:videoId` | Video player with progress tracking |
| `ModuleList` | `/my-courses/:id` | Accordion-style module list with video titles, duration, completion checkmarks |
| `VideoCard` | — | Thumbnail, title, duration, watched badge |
| `ContinueWatching` | `/dashboard` | Resume last played video across all courses |
| `PlaylistSidebar` | — | Ordered list of videos in the current module |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `VideoList` | `/admin/courses/:courseId/videos` | Table — module name, title, order, duration, preview link |
| `VideoUploadForm` | `/admin/courses/:courseId/videos/upload` | Upload — title, select module, video file (or external URL), order, duration |
| `VideoEdit` | `/admin/videos/:id/edit` | Edit metadata |
| `ModuleOrganizer` | — | Drag-and-drop reorder modules and videos |

### States
- **Loading**: Video player skeleton
- **Empty**: "No videos uploaded yet"
- **Watching**: Video player with progress bar
- **Completed**: Green checkmark overlay on video thumbnail
- **Edge Cases**: Large video uploads handled via presigned URLs; external video URLs (YouTube/Vimeo) supported
- **Edit behaviour**: A video's course is immutable. For a private/R2-backed video, the edit form omits an empty
  public `videoUrl` so metadata-only edits preserve the private media object and pass URL validation.

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/videos` | Admin | Create video record with a public URL |
| `GET` | `/api/recorded-videos/course/:courseId` | Enrollment | List videos for course |
| `GET` | `/api/recorded-videos/:id` | Enrollment | Single video detail + watch URL |
| `PATCH` | `/api/videos/:id` | Admin | Update metadata; course association is not changed |
| `DELETE` | `/api/videos/:id` | Admin | Delete video |
| `POST` | `/api/recorded-videos/upload/initiate` | Admin | Create a private/R2 upload operation |
| `POST` | `/api/recorded-videos/:id/upload/complete` | Admin | Mark a completed private upload ready |
| `POST` | `/api/recorded-videos/:id/progress` | Customer | Save watch progress (seconds watched) |
| `GET` | `/api/recorded-videos/continue-watching` | Customer | Resume data for all enrolled courses |

### Service Methods

| Method | Description |
|--------|-------------|
| `create(data)` | Save video metadata (file URL from upload service) |
| `findByCourse(courseId, customerId)` | Videos grouped by module — checks enrollment access |
| `findById(id)` | Single video detail |
| `updateProgress(videoId, customerId, seconds)` | Save or update watch progress |
| `getContinueWatching(customerId)` | Last watched video per course, with timestamp |

## Database Schema

```prisma
model RecordedVideo {
  id          String   @id @default(uuid())
  courseId    String
  moduleName  String?
  title       String
  videoUrl    String
  duration    String?
  order       Int      @default(0)
  isFree      Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  course      Course   @relation(fields: [courseId], references: [id])

  @@index([courseId])
  @@index([order])
}

// Watch progress stored in Redis (ephemeral, synced periodically)
// Key: watch:{customerId}:{videoId} → { secondsWatched, completed, updatedAt }
```

### Video Access Control
```typescript
async getVideos(courseId: string, customerId: string) {
  // Check enrollment
  const enrollment = await this.prisma.enrollment.findFirst({
    where: { customerId, courseId, status: { in: ['active', 'completed'] } }
  });

  if (!enrollment && !isAdmin) {
    // Allow only free preview videos
    return this.prisma.recordedVideo.findMany({
      where: { courseId, isFree: true },
      orderBy: { order: 'asc' }
    });
  }

  return this.prisma.recordedVideo.findMany({
    where: { courseId },
    orderBy: { order: 'asc' }
  });
}
```

## Module Relationships

```
RecordedVideosModule
  ├── CoursesModule (video belongs to course)
  ├── EnrollmentsModule (access control)
  ├── Cloud Storage (video file storage — S3/Spaces)
  └── Progress tracking (Redis for watch progress, periodic DB sync)
```

### Module Organization
```
Course
  └── Module 1: Introduction
  │     ├── Video 1: Welcome (5 min)
  │     ├── Video 2: Setup (10 min)
  │     └── Video 3: Overview (15 min)
  └── Module 2: Core Concepts
        ├── Video 4: Topic A (20 min)
        ├── Video 5: Topic B (25 min)
        └── Video 6: Topic C (30 min)
```
