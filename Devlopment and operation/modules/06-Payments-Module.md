# Payments Module

## Purpose
Handle all Razorpay payment operations including order creation, payment verification, signature validation, and payment history tracking. This module is the critical gate — customer records and enrollments are created ONLY after successful payment verification.

## Frontend

### Components (Enrollment Flow)
| Component | Route | Description |
|-----------|-------|-------------|
| `RazorpayCheckout` | `/enroll/:courseId/checkout` | Launches Razorpay checkout modal with order details |
| `PaymentSuccess` | `/payment/success` | Success page with receipt, course access link, confirmation message |
| `PaymentFailed` | `/payment/failed` | Error page with retry button, support contact |
| `PaymentPending` | `/payment/pending` | Waiting page for webhook confirmation |

### Components (Customer Portal)
| Component | Route | Description |
|-----------|-------|-------------|
| `PaymentHistory` | `/dashboard/payments` | Table of all past payments |
| `InvoiceDownload` | — | Download payment receipt/invoice |

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `PaymentTable` | `/admin/payments` | All transactions — order ID, payment ID, customer, amount, status, date |
| `PaymentDetail` | `/admin/payments/:id` | Full payment info with Razorpay dashboard link |
| `RefundButton` | — | Initiate refund (with confirmation modal) |

### States
- **Loading**: Razorpay script loading spinner
- **Processing**: "Do not close this page" during payment verification
- **Success**: Green checkmark + enrollment confirmation
- **Failure**: Red error + specific reason (payment declined, timeout, network error)
- **Edge Cases**: Browser closed mid-payment — payment may succeed but verify not called (handled by webhook); duplicate order IDs prevented

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/payments/create-order` | JWT | Create Razorpay order |
| `POST` | `/api/payments/verify` | JWT | Verify payment signature |
| `POST` | `/api/payments/webhook` | Webhook | Razorpay webhook handler |
| `GET` | `/api/payments` | Admin | List all payments |
| `GET` | `/api/payments/my` | Customer | Own payment history |
| `GET` | `/api/payments/:id` | Mixed | Payment detail |
| `POST` | `/api/payments/:id/refund` | Admin | Process refund |

### DTOs

```typescript
// CreateOrderDto
{
  courseId: string,
  planId: string,
  customerData: {            // Only for first-time customers
    name: string,
    email: string,
    mobile?: string,
    city?: string,
    state?: string
  }
}

// CreateOrderResponse
{
  orderId: string,          // Razorpay order ID
  amount: number,           // Amount in paise
  currency: string,         // "INR"
  keyId: string,            // Razorpay API key (frontend)
  customerEmail: string,
  customerName: string
}

// VerifyPaymentDto
{
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
}
```

### Service Methods

| Method | Description |
|--------|-------------|
| `createOrder(data)` | 1. Validate course + plan 2. Create pending Payment record 3. Call Razorpay API 4. Return order ID |
| `verifyPayment(dto)` | 1. HMAC SHA-256 signature verify 2. If valid → create Customer + Enrollment + unlock course 3. If invalid → mark payment failed |
| `handleWebhook(payload)` | Handle `payment.captured`, `payment.failed` events |
| `findAll(query)` | Paginated payment list with filters |
| `findByCustomer(customerId)` | Customer's payment history |
| `refund(id)` | Call Razorpay refund API, update status |

### Razorpay Signature Verification
```typescript
// HMAC SHA-256 verify
const expectedSignature = crypto
  .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
  .update(`${razorpayOrderId}|${razorpayPaymentId}`)
  .digest('hex');

if (expectedSignature !== razorpaySignature) {
  throw new BadRequestException('Invalid payment signature');
}
```

## Database Schema

```prisma
model Payment {
  id                String    @id @default(uuid())
  customerId        String?
  enrollmentId      String?
  razorpayOrderId   String    @unique
  razorpayPaymentId String    @unique
  amount            Decimal
  currency          String    @default("INR")
  status            String    @default("created")
  paymentMethod     String?
  invoiceUrl        String?
  paidAt            DateTime  @default(now())
  refundedAt        DateTime?

  customer     Customer?   @relation(fields: [customerId], references: [id])
  enrollment   Enrollment? @relation(fields: [enrollmentId], references: [id])

  @@index([customerId])
  @@index([razorpayOrderId])
  @@index([status])
  @@index([paidAt])
}
```

### Payment Status Lifecycle
```
created → processing → captured → [completed]
                                         → refunded
                    → failed → [dead]
```

| Status | Meaning |
|--------|---------|
| `created` | Razorpay order created, waiting for payment |
| `processing` | Payment received, verifying signature |
| `captured` | Payment success, customer+enrollment created |
| `failed` | Payment declined or signature invalid |
| `refunded` | Admin initiated refund |

## Module Relationships

```
PaymentsModule
  ├── Razorpay API (external — order creation, verification, refund)
  ├── CustomersModule (creates customer on payment success)
  ├── EnrollmentsModule (creates enrollment on payment success)
  ├── CoursesModule (validates course exists before order)
  ├── CoursePlansModule (validates plan, gets price)
  └── NotificationsModule (triggers payment success notifications)
```

### Payment → Enrollment Transaction
```typescript
async verifyPayment(dto: VerifyPaymentDto) {
  // 1. Verify signature
  // 2. Find pending Payment record by razorpayOrderId

  return await this.prisma.$transaction(async (tx) => {
    // 3. Update Payment status to "captured"
    // 4. Find or create Customer (from temporary session data)
    // 5. Create Enrollment (status: "active")
    // 6. Link Payment to Enrollment
    // 7. Send notifications
    // 8. Return success response
  });
}
```
