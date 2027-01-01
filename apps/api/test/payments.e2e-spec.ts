import { INestApplication } from '@nestjs/common';
import { createE2eApp, loginAdmin, authHeader } from './e2e-utils';

describe('Payments (e2e) — functional checklist 7.2.4', () => {
  let app: INestApplication;
  let http: ReturnType<typeof createE2eApp> extends Promise<infer T> ? T['http'] : never;
  let prisma: ReturnType<typeof createE2eApp> extends Promise<infer T> ? T['prisma'] : never;
  let adminToken: string;

  let courseId: string;
  let planId: string;

  beforeAll(async () => {
    ({ app, http, prisma } = await createE2eApp());
    adminToken = await loginAdmin(http, prisma);

    const course = await prisma.course.findFirstOrThrow({
      where: { status: 'PUBLISHED', plans: { some: {} } },
      include: { plans: { take: 1 } },
    });
    courseId = course.id;
    planId = course.plans[0].id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Order creation', () => {
    it('returns 400 for an invalid plan (not in course)', async () => {
      const otherPlan = await prisma.coursePlan.findFirstOrThrow({
        where: { courseId: { not: courseId } },
      });

      await http
        .post('/api/payments/create-order')
        .send({
          courseId,
          planId: otherPlan.id,
          customerData: {
            name: 'Test Buyer',
            email: 'buyer@example.com',
          },
        })
        expect(400);
    });

    it('creates an order for a valid course + plan → 200 with orderId', async () => {
      const res = await http
        .post('/api/payments/create-order')
        .send({
          courseId,
          planId,
          customerData: {
            name: 'Test Buyer',
            email: 'buyer@example.com',
            mobile: '9876543210',
          },
        })
        .expect(200);

      expect(res.body.data.orderId).toBeTruthy();
      expect(res.body.data.keyId).toBe('rzp_test_dummy');

      const payment = await prisma.payment.findUnique({
        where: { razorpayOrderId: res.body.data.orderId },
      });
      expect(payment?.status).toBe('CREATED');
      expect(payment?.customerEmail).toBe('buyer@example.com');
    });
  });

  describe('Payment verification', () => {
    it('marks payment failed and returns 400 for an invalid signature', async () => {
      const res = await http
        .post('/api/payments/create-order')
        .send({
          courseId,
          planId,
          customerData: { name: 'Fail Buyer', email: 'failbuyer@example.com' },
        })
        .expect(200);

      const orderId = res.body.data.orderId;

      await http
        .post('/api/payments/verify')
        .send({
          razorpayOrderId: orderId,
          razorpayPaymentId: 'pay_invalid',
          razorpaySignature: 'tampered-signature',
        })
        expect(400);

      const payment = await prisma.payment.findUnique({
        where: { razorpayOrderId: orderId },
      });
      expect(payment?.status).toBe('FAILED');
    });

    it('returns 404 for an unknown order', async () => {
      await http
        .post('/api/payments/verify')
        .send({
          razorpayOrderId: 'order_unknown',
          razorpayPaymentId: 'pay_unknown',
          razorpaySignature: 'sig',
        })
        .expect(404);
    });
  });

  describe('Webhook', () => {
    it('accepts a payment.captured webhook and creates customer + enrollment', async () => {
      const order = await http
        .post('/api/payments/create-order')
        .send({
          courseId,
          planId,
          customerData: {
            name: 'Webhook Buyer',
            email: `webhook-${Date.now()}@example.com`,
          },
        })
        .expect(200);

      const orderId = order.body.data.orderId;

      await http
        .post('/api/payments/webhook')
        .send({
          event: 'payment.captured',
          payload: {
            payment: { entity: { id: `pay_captured_${Date.now()}`, order_id: orderId } },
          },
        })
        .expect(200);

      const payment = await prisma.payment.findUnique({
        where: { razorpayOrderId: orderId },
        include: { customer: true, enrollment: true },
      });

      expect(payment?.status).toBe('CAPTURED');
      expect(payment?.customer).toBeTruthy();
      expect(payment?.enrollment?.status).toBe('ACTIVE');
    });
  });

  describe('Admin payment list', () => {
    it('returns the seeded payment list for admin', async () => {
      const res = await http
        .get('/api/payments')
        .set(authHeader(adminToken))
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.data)).toBe(true);
    });
  });
});
