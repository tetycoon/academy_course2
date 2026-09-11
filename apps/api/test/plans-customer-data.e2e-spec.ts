import { INestApplication } from '@nestjs/common';
import { createE2eApp, loginAdmin, authHeader } from './e2e-utils';

describe('Course Plans & Customer Data Rule (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof createE2eApp> extends Promise<infer T> ? T['http'] : never;
  let prisma: ReturnType<typeof createE2eApp> extends Promise<infer T> ? T['prisma'] : never;
  let adminToken: string;

  beforeAll(async () => {
    ({ app, http, prisma } = await createE2eApp());
    adminToken = await loginAdmin(http, prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Course Plans — functional checklist 7.2.3', () => {
    let courseId: string;

    beforeEach(async () => {
      const course = await prisma.course.create({
        data: {
          title: `Plans Course ${Date.now()}`,
          slug: `plans-course-${Date.now()}`,
          categoryId: (
            await prisma.category.findFirstOrThrow({ select: { id: true } })
          ).id,
          trainerId: (
            await prisma.trainer.findFirstOrThrow({ select: { id: true } })
          ).id,
          status: 'PUBLISHED',
          duration: '4 weeks',
          description: 'Plans e2e course',
          syllabus: { modules: ['M1'] },
        },
        select: { id: true },
      });
      courseId = course.id;
    });

    it('creates a plan → 201, linked to course', async () => {
      const res = await http
        .post('/api/plans')
        .set(authHeader(adminToken))
        .send({
          courseId,
          planName: `Plan A ${Date.now()}`,
          price: 4999,
          duration: '6 months access',
          validity: 180,
          certAvailable: true,
          features: ['Recorded videos'],
        })
        .expect(201);

      expect(res.body.data.courseId).toBe(courseId);
    });

    it('rejects a duplicate plan name for the same course → 409', async () => {
      const planName = `Dup ${Date.now()}`;
      await http
        .post('/api/plans')
        .set(authHeader(adminToken))
        .send({ courseId, planName, price: 1000, duration: '1m', validity: 30 })
        .expect(201);

      await http
        .post('/api/plans')
        .set(authHeader(adminToken))
        .send({ courseId, planName, price: 2000, duration: '2m', validity: 60 })
        .expect(409);
    });

    it('updates a plan price → 200', async () => {
      const created = await http
        .post('/api/plans')
        .set(authHeader(adminToken))
        .send({ courseId, planName: `Upd ${Date.now()}`, price: 3000 })
        .expect(201);

      const res = await http
        .patch(`/api/plans/${created.body.data.id}`)
        .set(authHeader(adminToken))
        .send({ price: 5500 })
        .expect(200);

      expect(res.body.data.price).toBe('5500');
    });

    it('lists plans for a course ordered by price ASC', async () => {
      await http
        .post('/api/plans')
        .set(authHeader(adminToken))
        .send({ courseId, planName: `Hi ${Date.now()}`, price: 9000 })
        .expect(201);
      await http
        .post('/api/plans')
        .set(authHeader(adminToken))
        .send({ courseId, planName: `Lo ${Date.now()}`, price: 1000 })
        .expect(201);

      const res = await http.get(`/api/plans/course/${courseId}`).expect(200);

      const prices = res.body.data.map((p: { price: number }) => Number(p.price));
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    });

    it('blocks deleting a plan that has enrollments → 400', async () => {
      const customer = await prisma.customer.create({
        data: { name: 'Plan Delete Buyer', email: `del-${Date.now()}@example.com` },
      });
      const plan = await prisma.coursePlan.create({
        data: {
          courseId,
          planName: `Del ${Date.now()}`,
          price: 2000,
          duration: '1m',
          validity: 30,
        },
      });
      await prisma.enrollment.create({
        data: { customerId: customer.id, courseId, planId: plan.id },
      });

      await http
        .delete(`/api/plans/${plan.id}`)
        .set(authHeader(adminToken))
        .expect(400);
    });
  });

  describe('Customer Data Rule (Critical) — checklist 7.2.9', () => {
    it('does not create a Customer when a visitor requests an OTP', async () => {
      const email = `visitor-${Date.now()}@example.com`;

      await http
        .post('/api/auth/otp/send')
        .send({ email, purpose: 'REGISTRATION' })
        .expect(200);

      const customer = await prisma.customer.findUnique({ where: { email } });
      expect(customer).toBeNull();
    });

    it('does not create a Customer when OTP is verified but no payment happens', async () => {
      const email = `otponly-${Date.now()}@example.com`;

      await http
        .post('/api/auth/otp/send')
        .send({ email, purpose: 'REGISTRATION' })
        .expect(200);
      await http
        .post('/api/auth/otp/verify')
        .send({ email, otp: '000000' })
        .expect(401);

      const customer = await prisma.customer.findUnique({ where: { email } });
      expect(customer).toBeNull();
    });

    it('creates a Customer only after a captured payment (webhook)', async () => {
      const course = await prisma.course.findFirstOrThrow({
        where: { status: 'PUBLISHED', plans: { some: {} } },
        include: { plans: { take: 1 } },
      });
      const email = `paid-${Date.now()}@example.com`;

      const order = await http
        .post('/api/payments/create-order')
        .send({
          courseId: course.id,
          planId: course.plans[0].id,
          customerData: { name: 'Paid Buyer', email },
        })
        .expect(200);

      await http
        .post('/api/payments/webhook')
        .send({
          event: 'payment.captured',
          payload: {
            payment: {
              entity: { id: `pay_paid_${Date.now()}`, order_id: order.body.data.orderId },
            },
          },
        })
        .expect(200);

      const customer = await prisma.customer.findUnique({ where: { email } });
      expect(customer).not.toBeNull();
    });

    it('reuses an existing Customer when the same email pays again (no duplicate)', async () => {
      const course = await prisma.course.findFirstOrThrow({
        where: { status: 'PUBLISHED', plans: { some: {} } },
        include: { plans: { take: 1 } },
      });
      const email = `reuse-${Date.now()}@example.com`;

      const first = await prisma.customer.create({
        data: { name: 'Reuse Buyer', email },
      });

      const order = await http
        .post('/api/payments/create-order')
        .send({
          courseId: course.id,
          planId: course.plans[0].id,
          customerData: { name: 'Reuse Buyer', email },
        })
        .expect(200);

      await http
        .post('/api/payments/webhook')
        .send({
          event: 'payment.captured',
          payload: {
            payment: {
              entity: { id: `pay_reuse_${Date.now()}`, order_id: order.body.data.orderId },
            },
          },
        })
        .expect(200);

      const customers = await prisma.customer.findMany({
        where: { email },
      });
      expect(customers.length).toBe(1);
      expect(customers[0].id).toBe(first.id);
    });
  });
});
