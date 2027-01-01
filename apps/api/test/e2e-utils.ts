import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import * as bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { RazorpayService } from '../src/modules/payments/razorpay.service';
import { RedisService } from '../src/common/redis/redis.service';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { PrismaClientExceptionFilter } from '../src/common/filters/prisma-client-exception.filter';

export class MockRazorpayService {
  getKeyId(): string {
    return 'rzp_test_dummy';
  }

  isTestMode(): boolean {
    return false;
  }

  async createOrder(params: {
    amount: number;
    currency?: string;
    receipt?: string;
  }): Promise<{ id: string; amount: number; currency: string }> {
    return {
      id: `order_e2e_${Date.now()}`,
      amount: params.amount,
      currency: params.currency ?? 'INR',
    };
  }

  async fetchPayment(): Promise<{ id: string; status: string } | null> {
    return { id: `pay_e2e_${Date.now()}`, status: 'captured' };
  }

  async createRefund(): Promise<{ id: string; status: string }> {
    return { id: `refund_e2e_${Date.now()}`, status: 'processed' };
  }

  validateWebhookSignature(): boolean {
    return true;
  }
}

export async function createE2eApp(): Promise<{
  app: INestApplication;
  prisma: PrismaService;
  http: request.SuperTest<request.Test>;
}> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(RazorpayService)
    .useClass(MockRazorpayService)
    .compile();

  const app = moduleFixture.createNestApplication();
  app.setGlobalPrefix('api');
  // Mirrors main.ts. Without it `request.cookies` is undefined, so the
  // cookie-authenticated refresh endpoint sees no token and answers 401 —
  // the endpoint would look broken here while working fine in production.
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(
    new HttpExceptionFilter(),
    new PrismaClientExceptionFilter(),
  );
  app.useGlobalInterceptors(new TransformInterceptor());

  await app.init();

  const prisma = app.get(PrismaService);

  await resetAbuseState(app, prisma);

  return { app, prisma, http: request(app.getHttpServer()) };
}

/**
 * Clears the rate-limit counters, the authentication-abuse counters and any
 * automatic IP block before a suite starts.
 *
 * All of these live in Redis, so they survive both the process and the database
 * reset, and every suite runs from the same loopback address. Without this a
 * suite inherits the request budget already spent by whichever suite ran before
 * it — and a suite that deliberately exercises the brute-force lock leaves
 * strikes behind — so a *later* suite fails with 429 for reasons that have
 * nothing to do with the code it is testing.
 *
 * Note this cannot be done by overriding the guard: ClientIpThrottlerGuard is
 * registered under the APP_GUARD token, so `overrideGuard(ClientIpThrottlerGuard)`
 * matches nothing, and overriding APP_GUARD itself would also remove the JWT and
 * roles guards that these tests exist to verify. Limits stay fully in force
 * inside each suite; only state carried in from outside it is dropped.
 */
async function resetAbuseState(app: INestApplication, prisma: PrismaService): Promise<void> {
  await prisma.blockedIp.deleteMany({});

  const redis = app.get(RedisService);

  // The connection is opened eagerly but is not `ready` the instant the app
  // finishes booting. Skipping the reset on a not-yet-connected client made
  // this silently do nothing, which is worse than not having it at all.
  try {
    if (!redis.isAvailable()) {
      await redis.client.connect().catch(() => undefined);
      await new Promise<void>((resolve) => {
        if (redis.isAvailable()) return resolve();
        const timer = setTimeout(resolve, 3000);
        redis.client.once('ready', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }

    if (!redis.isAvailable()) return;

    const keys = await Promise.all([
      redis.client.keys('authabuse:*'),
      redis.client.keys('throttle:*'),
    ]);
    const stale = keys.flat();
    if (stale.length > 0) {
      await redis.client.del(...stale);
    }
  } catch {
    // No counter store means no carried-over strikes to clear.
  }
}

const E2E_ADMIN_EMAIL = 'admin@antonycourses.com';
const E2E_OTP = '123456';

/**
 * Puts a known, unused OTP on record for the admin account and returns it.
 *
 * OTP rows are single-use — verifying one marks it used — so any test that
 * submits a code needs its own freshly seeded row rather than relying on one
 * an earlier test left behind.
 */
export async function seedAdminOtp(prisma: PrismaService): Promise<string> {
  await prisma.admin.upsert({
    where: { email: E2E_ADMIN_EMAIL },
    update: {},
    create: { email: E2E_ADMIN_EMAIL, name: 'E2E Admin', role: Role.ADMIN },
  });

  await prisma.oTPSession.deleteMany({ where: { email: E2E_ADMIN_EMAIL } });
  await prisma.oTPSession.create({
    data: {
      email: E2E_ADMIN_EMAIL,
      otpHash: await bcrypt.hash(E2E_OTP, 10),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  });

  return E2E_OTP;
}

export const E2E_ADMIN = { email: E2E_ADMIN_EMAIL };

/**
 * Signs in as an admin through the real email-OTP flow.
 *
 * This used to POST to `/api/auth/login` with a password. That endpoint no
 * longer exists — the product moved to passwordless sign-in for admins too —
 * which silently broke every e2e suite, since they all start by calling this.
 *
 * The code cannot be read from an inbox in a test, so the OTP row is seeded
 * directly with a known value and the request then goes through the genuine
 * `/auth/admin/verify-otp` endpoint. Everything after the mailbox is exercised
 * for real: the OTP hash comparison, single-use marking, session creation and
 * token issuing.
 */
export async function loginAdmin(
  http: request.SuperTest<request.Test>,
  prisma: PrismaService,
): Promise<string> {
  const otp = await seedAdminOtp(prisma);

  const res = await http
    .post('/api/auth/admin/verify-otp')
    .send({ email: E2E_ADMIN_EMAIL, otp })
    .expect(200);

  return res.body.data?.accessToken;
}

export function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

/**
 * Issues a working customer access token.
 *
 * A hand-signed JWT is not enough on its own: every authenticated request looks
 * the session up in `AuthSession` — that is what makes revocation immediate and
 * what enforces the idle timeout — so a token without a real `sid` is rejected.
 * A matching session row is created here alongside the token.
 */
export async function customerToken(
  app: INestApplication,
  prisma: PrismaService,
  customerId: string,
): Promise<string> {
  const session = await prisma.authSession.create({
    data: {
      userId: customerId,
      role: Role.CUSTOMER,
      // Never matched against anything in tests; the token below is the
      // credential. Real refresh tokens are bcrypt hashes of a random secret.
      refreshTokenHash: 'e2e-not-a-real-refresh-token',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      absoluteExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
    select: { id: true },
  });

  const jwt = app.get(JwtService);
  return jwt.sign(
    { sub: customerId, sid: session.id, role: Role.CUSTOMER },
    { secret: process.env.JWT_SECRET ?? 'test-jwt-secret' },
  );
}

export async function createPaidCustomer(
  prisma: PrismaService,
  email: string,
): Promise<{ id: string; name: string }> {
  return prisma.customer.create({
    data: {
      name: 'E2E Customer',
      email,
      mobile: '9876543210',
      city: 'Chennai',
      state: 'Tamil Nadu',
    },
    select: { id: true, name: true },
  });
}

export async function createEnrollment(
  prisma: PrismaService,
  customerId: string,
  courseId: string,
  planId: string,
): Promise<string> {
  const enrollment = await prisma.enrollment.create({
    data: {
      customerId,
      courseId,
      planId,
      status: 'ACTIVE',
      progress: 0,
    },
    select: { id: true },
  });
  return enrollment.id;
}

export { Role };
