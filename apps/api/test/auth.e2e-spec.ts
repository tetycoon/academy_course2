import { INestApplication } from '@nestjs/common';
import {
  createE2eApp,
  authHeader,
  customerToken,
  createPaidCustomer,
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
    it('returns 400 for invalid email on send', async () => {
      await http
        .post('/api/auth/otp/send')
        .send({ email: 'not-an-email' })
        .expect(400);
    });

    it('returns 200 and sends OTP for a valid email', async () => {
      const res = await http
        .post('/api/auth/otp/send')
        .send({ email: 'e2e-visitor@example.com' })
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
        .send({ email: 'brute@example.com' })
        .expect(200);

      for (let i = 0; i < 3; i++) {
        await http
          .post('/api/auth/otp/verify')
          .send({ email: 'brute@example.com', otp: '000000' })
          .expect(401);
      }

      const res = await http
        .post('/api/auth/otp/verify')
        .send({ email: 'brute@example.com', otp: '000000' })
        .expect(429);

      expect(res.body.statusCode).toBe(429);
    });
  });

  describe('Admin auth — functional checklist 7.2.1', () => {
    it('logs in with seeded admin credentials', async () => {
      const res = await http
        .post('/api/auth/login')
        .send({ email: 'admin@antonycourses.com', password: 'admin123' })
        .expect(200);

      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.body.data.admin.email).toBe('admin@antonycourses.com');
    });

    it('rejects invalid admin credentials with 401', async () => {
      await http
        .post('/api/auth/login')
        .send({ email: 'admin@antonycourses.com', password: 'wrong-password' })
        .expect(401);
    });

    it('returns 401 on protected route without token', async () => {
      await http.get('/api/courses/admin').expect(401);
    });

    it('returns 403 for a customer token on an admin-only route', async () => {
      const customer = await createPaidCustomer(
        prisma,
        `customer-403-${Date.now()}@example.com`,
      );
      const token = customerToken(app, customer.id);

      await http
        .get('/api/courses/admin')
        .set(authHeader(token))
        .expect(403);
    });
  });

  describe('Refresh token — functional checklist 7.2.1', () => {
    it('issues a new access token with a valid refresh token', async () => {
      const login = await http
        .post('/api/auth/login')
        .send({ email: 'admin@antonycourses.com', password: 'admin123' })
        .expect(200);

      const refreshToken = login.body.data.refreshToken;

      const res = await http
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(res.body.data.accessToken).toBeTruthy();
    });

    it('returns 401 with an invalid refresh token', async () => {
      await http
        .post('/api/auth/refresh')
        .send({ refreshToken: 'garbage' })
        .expect(401);
    });
  });
});
