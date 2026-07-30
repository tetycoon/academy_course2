# Materials Module

## Purpose
Manage downloadable learning materials (PDF notes, study guides, assignments, resource files) for courses. Admin uploads materials organized by course. Customers can download only materials for their purchased courses.

## Frontend

### Components (Customer Portal)
| Component | Route | Description |
|-----------|-------|-------------|
| `MaterialsList` | `/my-courses/:id/materials` | List of downloadable files with title, type icon, download button |
| `MaterialDownload` | — | Download button with file size, click to download |
| `ResourceCard` | — | Icon, title, format badge, download count |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `MaterialList` | `/admin/courses/:courseId/materials` | Table — title, file type, order, download URL |
| `MaterialUploadForm` | `/admin/courses/:courseId/materials/upload` | Upload — title, file (PDF/doc/link), order |
| `MaterialEdit` | `/admin/materials/:id/edit` | Edit title, replace file |

### States
- **Loading**: Skeleton file list
- **Empty**: "No materials available for this course"
- **Downloading**: Progress bar or spinner during file download
- **Edge Cases**: Large PDFs streamed via presigned URLs; link-type materials open in new tab

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/materials` | Admin | Upload material |
| `GET` | `/api/materials/course/:courseId` | Enrollment | List materials for course |
| `GET` | `/api/materials/:id/download` | Enrollment | Get download URL (presigned) |
| `PATCH` | `/api/materials/:id` | Admin | Update |
| `DELETE` | `/api/materials/:id` | Admin | Delete |

### Service Methods

| Method | Description |
|--------|-------------|
| `create(data)` | Save material metadata, upload file to cloud storage |
| `findByCourse(courseId, customerId)` | List — checks enrollment access |
| `getDownloadUrl(id, customerId)` | Generate presigned download URL (expires in 1 hour) |
| `delete(id)` | Remove from DB and cloud storage |

## Database Schema

```prisma
model Material {
  id        String   @id @default(uuid())
  courseId   String
  title     String
  fileUrl   String
  type      String?   // pdf | doc | link | zip
  fileSize  Int?      // bytes
  order     Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  course    Course   @relation(fields: [courseId], references: [id])

  @@index([courseId])
  @@index([order])
}
```

## Module Relationships

```
MaterialsModule
  ├── CoursesModule (material belongs to course)
  ├── EnrollmentsModule (access control — enrollment check)
  └── Cloud Storage (file storage — S3/Spaces with presigned URLs)
```

### Access Control
```typescript
async getMaterials(courseId: string, customerId: string) {
  const enrollment = await this.prisma.enrollment.findFirst({
    where: { customerId, courseId, status: { in: ['active', 'completed'] } }
  });

  if (!enrollment) {
    throw new ForbiddenException('No active enrollment for this course');
  }

  return this.prisma.material.findMany({
    where: { courseId },
    orderBy: { order: 'asc' }
  });
}
```
