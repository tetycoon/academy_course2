import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { RazorpayService } from '../src/modules/payments/razorpay.service';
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

  return { app, prisma, http: request(app.getHttpServer()) };
}

export async function loginAdmin(
  http: request.SuperTest<request.Test>,
): Promise<string> {
  const res = await http
    .post('/api/auth/login')
    .send({ email: 'admin@antonycourses.com', password: 'admin123' })
    .expect(200);

  return res.body.data?.accessToken;
}

export function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

export function customerToken(app: INestApplication, customerId: string): string {
  const jwt = app.get(JwtService);
  return jwt.sign(
    { sub: customerId, email: 'customer@example.com', role: Role.CUSTOMER },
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
