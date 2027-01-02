import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  createE2eApp,
  authHeader,
  customerToken,
  createPaidCustomer,
  loginAdmin,
  seedAdminOtp,
  E2E_ADMIN,
} from './e2e-utils';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof createE2eApp> extends Promise<infer T> ? T['http'] : never;
  let prisma: ReturnType<typeof createE2eApp> extends Promise<infer T> ? T['prisma'] : never;

  beforeAll(async () => {
    ({ app, http, prisma } = await createE2eApp());
  });

  afterAll(async () => {
    await app.close();
  });

  describe('OTP — functional checklist 7.2.1', () => {
    // Fresh addresses per run. Requesting a code starts a resend cooldown and a
    // failed-attempt lock that both outlive the process, so a fixed address makes
    // the suite pass once and then 429 on every re-run inside the window.
    const runId = Date.now();
    const visitorEmail = `e2e-visitor-${runId}@example.com`;
    const bruteEmail = `brute-${runId}@example.com`;

    it('returns 400 for invalid email on send', async () => {
      await http
        .post('/api/auth/otp/send')
        .send({ email: 'not-an-email', purpose: 'REGISTRATION' })
        .expect(400);
    });

    it('returns 200 and sends OTP for a valid email', async () => {
      const res = await http
        .post('/api/auth/otp/send')
        .send({ email: visitorEmail, purpose: 'REGISTRATION' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toBe('OTP sent successfully');
    });

    it('returns 401 for an unrequested OTP verify', async () => {
      await http
        .post('/api/auth/otp/verify')
        .send({ email: 'nobody@example.com', otp: '123456' })
        .expect(401);
    });

    it('returns 429 after too many failed attempts (brute-force lock)', async () => {
      await http
        .post('/api/auth/otp/send')
        .send({ email: bruteEmail, purpose: 'REGISTRATION' })
        .expect(200);

      for (let i = 0; i < 3; i++) {
        await http
          .post('/api/auth/otp/verify')
          .send({ email: bruteEmail, otp: '000000' })
          .expect(401);
      }

      const res = await http
        .post('/api/auth/otp/verify')
        .send({ email: bruteEmail, otp: '000000' })
        .expect(429);

      expect(res.body.statusCode).toBe(429);
    });
  });

  describe('Admin auth — functional checklist 7.2.1', () => {
    // Admin sign-in is passwordless, like the student flow. The old
    // `/api/auth/login` password endpoint no longer exists, so these now
    // exercise the OTP route that replaced it.
    it('signs an admin in with an emailed OTP', async () => {
      const token = await loginAdmin(http, prisma);

      expect(token).toBeTruthy();
    });

    it('rejects an incorrect OTP with 401', async () => {
      // A fresh code is required: the sign-in above consumed the previous one,
      // and a used code is rejected as a bad request, not as a bad credential.
      await seedAdminOtp(prisma);

      await http
        .post('/api/auth/admin/verify-otp')
        .send({ email: E2E_ADMIN.email, otp: '000000' })
        .expect(401);
    });

    it('refuses to issue an admin code to an address that is not an admin', async () => {
      const res = await http
        .post('/api/auth/otp/send')
        .send({ email: 'definitely-not-an-admin@example.com', purpose: 'ADMIN_LOGIN' })
        .expect(401);

      expect(res.body.message).toBe('This email is not authorized for admin access.');
    });

    it('returns 401 on protected route without token', async () => {
      await http.get('/api/courses/admin').expect(401);
    });

    it('returns 403 for a customer token on an admin-only route', async () => {
      const customer = await createPaidCustomer(
        prisma,
        `customer-403-${Date.now()}@example.com`,
      );
      const token = await customerToken(app, prisma, customer.id);

      await http
        .get('/api/courses/admin')
        .set(authHeader(token))
        .expect(403);
    });
  });

  describe('Refresh token — functional checklist 7.2.1', () => {
    it('issues a new access token from the refresh cookie', async () => {
      // The refresh token is never returned in a response body — it is set as
      // an httpOnly cookie so page scripts cannot read it. The agent below
      // keeps that cookie between requests, exactly as a browser would.
      const agent = request.agent(app.getHttpServer());
      const otp = await seedAdminOtp(prisma);

      await agent
        .post('/api/auth/admin/verify-otp')
        .send({ email: E2E_ADMIN.email, otp })
        .expect(200);

      const res = await agent.post('/api/auth/refresh').expect(200);

      expect(res.body.data.accessToken).toBeTruthy();
      // Still absent from the body after rotation.
      expect(res.body.data.refreshToken).toBeUndefined();
    });

    it('returns 401 with an invalid refresh token', async () => {
      await http
        .post('/api/auth/refresh')
        .send({ refreshToken: 'garbage' })
        .expect(401);
    });
  });
});
