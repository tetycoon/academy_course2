# Certificates Module

## Purpose
Manage course completion certificates. Admin generates certificates after course completion. Certificates are delivered via email (PDF attachment) and WhatsApp. Public verification page allows anyone to verify certificate authenticity by certificate ID.

## Frontend

### Components (Customer Portal)
| Component | Route | Description |
|-----------|-------|-------------|
| `CertificatesPage` | `/dashboard/certificates` | Gallery of earned certificates |
| `CertificateCard` | — | Thumbnail, course name, completion date, download button |
| `CertificatePreview` | `/certificates/:certId` | Full certificate view with download |
| `DownloadButton` | — | Download PDF |

### Components (Public)
| Component | Route | Description |
|-----------|-------|-------------|
| `VerifyPage` | `/certificates/verify/:certId` | Public verification — shows customer name, course name, completion date, issued by, valid badge |
| `VerifyInput` | `/certificates/verify` | Input field to enter certificate ID |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `CertificateList` | `/admin/certificates` | Table — cert ID, customer, course, status, issue date |
| `GenerateButton` | `/admin/enrollments/:id` | Generate certificate from enrollment |
| `SendButton` | — | Re-send certificate via email |
| `RevokeButton` | — | Revoke certificate |

### States
- **Loading**: Skeleton on certificates page
- **Empty**: "No certificates earned yet" (shown before course completion)
- **Generated**: Badge with "Generated" status, download disabled until sent
- **Sent**: Badge with "Sent" status, download enabled
- **Revoked**: Badge with "Revoked" — visible only to admin
- **Verified (Public)**: Green checkmark + certificate details
- **Invalid (Public)**: Red X + "Certificate not found"

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/certificates` | Admin | Generate certificate |
| `GET` | `/api/certificates` | Customer | My certificates |
| `GET` | `/api/certificates/:id` | Customer | Certificate detail |
| `GET` | `/api/certificates/verify/:certId` | Public | Verify certificate |
| `GET` | `/api/certificates/:id/download` | Customer | Download certificate PDF |
| `POST` | `/api/certificates/:id/send` | Admin | Re-send certificate |
| `PATCH` | `/api/certificates/:id/revoke` | Admin | Revoke certificate |

### Service Methods

| Method | Description |
|--------|-------------|
| `generate(enrollmentId)` | 1. Verify enrollment is completed 2. Generate unique cert ID 3. Generate PDF 4. Upload to cloud storage 5. Save record |
| `findByCustomer(customerId)` | All certificates for customer |
| `verify(certId)` | Public lookup — returns customer name, course name, date, status |
| `getDownloadUrl(id)` | Presigned URL for PDF download |
| `send(id)` | Email PDF attachment + WhatsApp notification |
| `revoke(id)` | Set status=revoked, invalidate public verification |

## Database Schema

```prisma
model Certificate {
  id              String   @id @default(uuid())
  customerId      String
  courseId        String
  enrollmentId    String?
  certificateId   String   @unique
  certificateUrl  String?
  issuedAt        DateTime @default(now())
  status          String   @default("generated")

  customer    Customer   @relation(fields: [customerId], references: [id])
  course      Course     @relation(fields: [courseId], references: [id])
  enrollment  Enrollment? @relation(fields: [enrollmentId], references: [id])

  @@index([customerId])
  @@index([certificateId])
  @@index([status])
}
```

### Certificate ID Format
```
ANT-{YEAR}-{SEQUENCE}
Example: ANT-2024-0001, ANT-2024-0002
```

### Status Lifecycle
```
generated → sent → [active]
                      → revoked
```

| Status | Public Verify | Customer Download |
|--------|---------------|-------------------|
| `generated` | Shows valid | Enabled |
| `sent` | Shows valid | Enabled |
| `revoked` | Shows revoked | Disabled |

### PDF Generation Structure
```
┌─────────────────────────────────────┐
│           Certificate               │
│           of Completion             │
│                                     │
│     This is to certify that         │
│                                     │
│         [Customer Name]             │
│                                     │
│     has successfully completed      │
│                                     │
│         [Course Name]               │
│                                     │
│     on [Completion Date]            │
│                                     │
│     Certificate ID: ANT-2024-0001  │
│                                     │
│     ─── Antony Courses ───         │
│                                     │
└─────────────────────────────────────┘
```

## Module Relationships

```
CertificatesModule
  ├── EnrollmentsModule (cert generated from completed enrollment)
  ├── CustomersModule (cert belongs to customer)
  ├── CoursesModule (cert belongs to course)
  ├── NotificationsModule (sends cert via email + WhatsApp)
  └── Cloud Storage (PDF file storage)
```

### Generation Transaction
```typescript
async generate(enrollmentId: string) {
  const enrollment = await this.prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: { customer: true, course: true }
  });

  if (enrollment.status !== 'completed') {
    throw new BadRequestException('Enrollment must be completed first');
  }

  const sequence = await this.getNextSequence();
  const certId = `ANT-${new Date().getFullYear()}-${String(sequence).padStart(4, '0')}`;

  const pdfUrl = await this.pdfService.generate({
    customerName: enrollment.customer.name,
    courseName: enrollment.course.title,
    completionDate: enrollment.completedAt,
    certificateId: certId
  });

  return this.prisma.certificate.create({
    data: {
      customerId: enrollment.customerId,
      courseId: enrollment.courseId,
      enrollmentId: enrollment.id,
      certificateId: certId,
      certificateUrl: pdfUrl,
      status: 'generated'
    }
  });
}
```
