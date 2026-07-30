# Phase 5 — Razorpay Integration

## Goal
Implement end-to-end payment processing with Razorpay. This is the critical revenue flow — handles order creation, checkout, signature verification, customer creation (only on first purchase), enrollment creation, course access unlock, invoice generation, and refund processing.

## Modules Involved

| Module | File | Usage in This Phase |
|--------|------|---------------------|
| Payments | `06-Payments-Module.md` | Core — order creation, verification, refund |
| Customers | `02-Customers-Module.md` | Customer record creation on first payment |
| Enrollments | `05-Enrollments-Module.md` | Enrollment creation after successful payment |
| Courses | `03-Courses-Module.md` | Validate course + plan before order |
| CoursePlans | `04-CoursePlans-Module.md` | Get plan price for order amount |
| Notifications | `13-Notifications-Module.md` | Trigger payment + enrollment notifications |

## Detailed Development Tasks

### 5.1 Backend — Razorpay Integration

#### 5.1.1 Razorpay SDK Setup

| Task | Details |
|------|---------|
| Install razorpay SDK | `pnpm add razorpay --filter @antony/api` |
| Configure credentials | `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in environment variables |
| Create RazorpayService | Wrapper service for razorpay SDK methods |
| RazorpayModule | Module with service export |

#### 5.1.2 Order Creation (`POST /api/payments/create-order`)

| Task | Details |
|------|---------|
| Validate request | Check course exists and is published |
| Validate plan | Check plan exists for course and get price |
| Check existing customer | Look up customer by email (null for first-timers) |
| Create Razorpay order | Call `razorpay.orders.create({ amount, currency, receipt })` |
| Store pending payment | Create Payment record with status="created", razorpayOrderId |
| Return response | `{ orderId, amount, currency, keyId }` to frontend |

```typescript
// Order creation flow
async createOrder(dto: CreateOrderDto) {
  const plan = await this.prisma.coursePlan.findUnique({
    where: { id: dto.planId },
    include: { course: true }
  });

  const amountInPaise = Math.round(plan.price.toNumber() * 100);

  const razorpayOrder = await this.razorpay.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt: `rcpt_${Date.now()}`
  });

  // Store temporary customer data in Redis (for first-time buyers)
  if (dto.customerData) {
    await this.redis.set(
      `temp_customer:${razorpayOrder.id}`,
      JSON.stringify(dto.customerData),
      'EX',
      1800 // 30 min
    );
  }

  await this.prisma.payment.create({
    data: {
      razorpayOrderId: razorpayOrder.id,
      amount: plan.price,
      status: 'created'
    }
  });

  return {
    orderId: razorpayOrder.id,
    amount: amountInPaise,
    currency: 'INR',
    keyId: process.env.RAZORPAY_KEY_ID
  };
}
```

#### 5.1.3 Payment Verification (`POST /api/payments/verify`)

| Task | Details |
|------|---------|
| Validate signature | HMAC SHA-256 with `razorpay_order_id + "|" + razorpay_payment_id` using `key_secret` |
| Find pending payment | By razorpayOrderId |
| Database transaction | Start Prisma $transaction |
| Find/create customer | Check existing by email OR create new from Redis temp data |
| Create enrollment | `{ customerId, courseId, planId, status: "active" }` |
| Update payment | Set customerId, enrollmentId, status="captured", paidAt=now |
| Clear temp data | Delete Redis temp_customer key |
| Trigger notifications | Payment success email + WhatsApp |
| Return response | `{ success: true, enrollmentId, customer }` |

```typescript
// Payment verification flow (inside $transaction)
async verifyPayment(dto: VerifyPaymentDto) {
  const expectedSig = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${dto.razorpayOrderId}|${dto.razorpayPaymentId}`)
    .digest('hex');

  if (expectedSig !== dto.razorpaySignature) {
    await this.prisma.payment.update({
      where: { razorpayOrderId: dto.razorpayOrderId },
      data: { status: 'failed' }
    });
    throw new BadRequestException('Invalid payment signature');
  }

  return this.prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { razorpayOrderId: dto.razorpayOrderId },
      data: {
        razorpayPaymentId: dto.razorpayPaymentId,
        status: 'captured',
        paidAt: new Date()
      },
      include: { enrollment: true }
    });

    // Get temp customer data from Redis
    const tempData = await this.redis.get(`temp_customer:${dto.razorpayOrderId}`);
    const customerData = JSON.parse(tempData || '{}');

    // Find or create customer
    let customer = await tx.customer.findUnique({
      where: { email: customerData.email }
    });

    if (!customer) {
      customer = await tx.customer.create({
        data: {
          name: customerData.name,
          email: customerData.email,
          mobile: customerData.mobile,
          city: customerData.city,
          state: customerData.state
        }
      });
    }

    // Create enrollment
    const enrollment = await tx.enrollment.create({
      data: {
        customerId: customer.id,
        courseId: payment.courseId,
        planId: payment.planId,
        status: 'active',
        enrolledAt: new Date()
      }
    });

    // Link payment to enrollment
    await tx.payment.update({
      where: { id: payment.id },
      data: { customerId: customer.id, enrollmentId: enrollment.id }
    });

    // Clear temp data
    await this.redis.del(`temp_customer:${dto.razorpayOrderId}`);

    // Send notifications
    await this.notificationsService.sendPaymentConfirmation(customer.id, payment);
    await this.notificationsService.sendEnrollmentConfirmation(customer.id, enrollment);

    return { success: true, enrollmentId: enrollment.id, customer };
  });
}
```

#### 5.1.4 Webhook Handler (`POST /api/payments/webhook`)

| Task | Details |
|------|---------|
| Verify webhook signature | Razorpay webhook signature verification with webhook secret |
| Handle `payment.captured` | Update payment status if not already captured |
| Handle `payment.failed` | Update payment status to failed |
| Handle `payment.refunded` | Update payment status to refunded |
| Idempotency | Check `razorpayPaymentId` to prevent double processing |

#### 5.1.5 Refund Processing (`POST /api/payments/:id/refund`)

| Task | Details |
|------|---------|
| Validate payment | Must be status="captured" |
| Call Razorpay refund | `razorpay.payments.refund(paymentId, { amount })` |
| Update database | Set status="refunded", refundedAt=now |
| Update enrollment | Set enrollment status="cancelled" |
| Notify customer | Send refund confirmation email |

### 5.2 Frontend — Checkout Flow

#### 5.2.1 Checkout Page (`/enroll/:courseId`)

| Component | Task | Details |
|-----------|------|---------|
| CheckoutPage | Build page | Multi-step: OTP (if new) → Details (if new) → Payment |
| StepIndicator | Build stepper | Visual step progress — Email → Details → Payment |
| OTP Step | Reuse from Auth | Email input → OTP verify → detect new/returning |
| Details Step | Build form | Name, mobile, city, state — only for first-time customers |
| Plan Selector | Build selector | Radio cards — show plan name, price, features |
| Order Summary | Build summary | Course name, plan, amount, total |
| Pay Now Button | Build button | Triggers Razorpay checkout |

#### 5.2.2 Razorpay Checkout Integration

| Task | Details |
|------|---------|
| Load Razorpay script | Dynamic script injection (`https://checkout.razorpay.com/v1/checkout.js`) |
| Open checkout | Call `new Razorpay(options).open()` |
| Configure options | `key`, `amount`, `currency`, `name`, `description`, `order_id`, `prefill`, `theme` |
| Handle success | `payment.on('success')` → call verify API |
| Handle failure | `payment.on('error')` → show failure page |
| Handle close | `payment.on('close')` → show "Payment cancelled" state |

```typescript
// Frontend Razorpay integration
const handlePayment = async () => {
  const { orderId, amount, keyId } = await axios.post('/api/payments/create-order', {
    courseId,
    planId,
    customerData: isNewCustomer ? detailsForm : undefined
  });

  const options = {
    key: keyId,
    amount,
    currency: 'INR',
    name: 'Antony Courses',
    description: course.title,
    order_id: orderId,
    prefill: { email: customerEmail, contact: customerMobile },
    theme: { color: '#6366f1' },
    handler: async (response) => {
      setIsProcessing(true);
      try {
        const result = await axios.post('/api/payments/verify', {
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature
        });
        navigate(`/payment/success?enrollmentId=${result.enrollmentId}`);
      } catch (err) {
        navigate('/payment/failed');
      }
    },
    modal: {
      ondismiss: () => navigate('/payment/cancelled')
    }
  };

  const rzp = new Razorpay(options);
  rzp.open();
};
```

#### 5.2.3 Payment Result Pages

| Component | Route | Task |
|-----------|-------|------|
| PaymentSuccess | `/payment/success` | Green checkmark, "Payment Successful!", enrollment details, "Go to My Courses" button |
| PaymentFailed | `/payment/failed` | Red X, "Payment Failed", specific reason, "Try Again" button, support contact |
| PaymentCancelled | `/payment/cancelled` | "Payment Cancelled", "Return to Course" button |

### 5.3 Backend — Additional Services

| Service | Task | Details |
|---------|------|---------|
| CustomerService.create | Implement | Create customer from temp data after payment verify |
| CustomerService.findByEmail | Implement | Check if returning customer during OTP verify |
| EnrollmentService.create | Implement | Create enrollment with status=active, progress=0 |
| InvoiceService | Implement | Generate receipt/invoice JSON or PDF with payment details |

### 5.4 Testing

| Area | Tests |
|------|-------|
| Order creation | Valid course+plan → order created; invalid course → error |
| Signature verification | Valid signature → success; invalid → 400 |
| Customer creation | New email → customer created; existing email → reused |
| Enrollment creation | Post-payment → enrollment exists with status=active |
| Refund | Captured payment → refund → status=refunded, enrollment=cancelled |
| Webhook | payment.captured event → status update |
| Frontend flow | Complete flow: select plan → details → Razorpay → verify → success page |
| Edge cases | Duplicate webhook, network failure during verify, payment timeout |

## Deliverables

| Deliverable | Description |
|-------------|-------------|
| Razorpay Order API | Create order with course/plan validation |
| Razorpay Verify API | Signature verification + customer creation + enrollment + notifications |
| Webhook Handler | payment.captured/failed/refunded event handling |
| Refund API | Full/partial refund with enrollment cancellation |
| Checkout Page | Multi-step: OTP → Details → Payment |
| Razorpay Checkout | Full integration with all states (success/fail/cancel) |
| Payment Result Pages | Success, failed, cancelled pages with appropriate CTAs |
| Invoice Generation | Receipt with payment details |

## Estimated Duration: 7–10 days
