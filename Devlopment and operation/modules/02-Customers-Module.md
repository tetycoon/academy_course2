# Customers Module

## Purpose
Manage paid customer records. Customer records are created ONLY after successful Razorpay payment. No unpaid visitor data is stored. Customers can view their profile, purchase history, and manage their account.

## Frontend

### Components
| Component | Route | Description |
|-----------|-------|-------------|
| `CustomerDetailsForm` | `/enroll/:courseId` | Name, mobile, city, state — collected during enrollment flow |
| `ProfilePage` | `/dashboard/profile` | View/edit profile details |
| `CustomerTable` | `/admin/customers` | Admin table of all paid customers |
| `CustomerDetail` | `/admin/customers/:id` | Admin view — customer info + enrollments + payments |

### Hooks
| Hook | Description |
|------|-------------|
| `useCustomers` | `getCustomers()`, `getCustomer(id)`, `updateProfile(data)` |
| `useAuthStore` | Zugstand — stores `customer` object (id, name, email, mobile) |

### States
- **Loading**: Skeleton rows in admin customer table
- **Empty**: "No customers yet" — only shows when 0 payments completed
- **Error**: Toast on profile update failure
- **Edge Cases**: Mobile number update requires OTP re-verification; email change not allowed

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/customers` | Admin | List all paid customers (paginated) |
| `GET` | `/api/customers/:id` | Admin | Single customer detail |
| `PATCH` | `/api/customers/:id` | Admin | Update customer |
| `GET` | `/api/customers/me` | Customer | Current customer profile |
| `PATCH` | `/api/customers/me` | Customer | Update own profile |

### Query Parameters (Admin List)

| Param | Type | Description |
|-------|------|-------------|
| `search` | string | Search by name, email, mobile |
| `courseId` | string | Filter by purchased course |
| `status` | string | enrollment status |
| `fromDate` | date | Payment date from |
| `toDate` | date | Payment date to |
| `page` | number | Page number (default 1) |
| `limit` | number | Per page (default 20) |

### Service Methods

| Method | Description |
|--------|-------------|
| `findAll(query)` | Paginated list with search/filter — JOIN enrollments, payments |
| `findById(id)` | Single customer with enrollments + payments |
| `findByEmail(email)` | Used by AuthModule to check if returning customer |
| `create(data)` | Called by PaymentsModule after successful payment |
| `update(id, data)` | Update profile fields |
| `getStats()` | Total customers, new this month, active |

## Database Schema

```prisma
model Customer {
  id            String   @id @default(uuid())
  name          String
  email         String   @unique
  mobile        String?
  city          String?
  state         String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  lastLoginAt   DateTime?

  enrollments   Enrollment[]
  payments      Payment[]
  certificates  Certificate[]
  notifications Notification[]
}

// Indexes
@@index([email])
@@index([mobile])
@@index([createdAt])
```

### Key Constraints
| Constraint | Rule |
|------------|------|
| `email` UNIQUE | One customer per email |
| `createdAt` | Set at payment success — never before |
| `lastLoginAt` | Updated on each OTP verify for existing customer |

## Module Relationships

```
CustomersModule
  ├── EnrollmentsModule (one customer has many enrollments)
  ├── PaymentsModule (one customer has many payments)
  ├── CertificatesModule (one customer has many certificates)
  ├── NotificationsModule (one customer has many notifications)
  └── AuthModule (verifyOtp checks if customer exists)
```

### Creation Flow
```
Payment Success
  → PaymentsModule calls CustomersService.create(data)
    → INSERT into Customer table
      → Returns customerId used in Enrollment creation
```

### Query Flow (Admin)
```
GET /api/customers?search=john&courseId=abc
  → CustomersService.findAll()
    → Prisma query with where (name contains, email contains, courseId filter)
      → Returns paginated result with enrollment and payment counts
```
