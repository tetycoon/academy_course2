import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { EnrollmentStatus, PaymentStatus } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { PricingService } from './pricing.service';
import { ContactDetailsService } from '../../common/services/contact-details.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RazorpayService } from './razorpay.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InvoiceOutboxService } from './invoice-outbox.service';

const mockTx = {
  invoiceOutbox: {
    upsert: jest.fn().mockResolvedValue({ id: 'outbox-test' }),
  },
  payment: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  customer: {
    findFirst: jest.fn(),
    create: jest.fn(),
  },
  enrollment: {
    findFirst: jest.fn(),
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};

const mockPrismaService = {
  invoiceOutbox: {
    upsert: jest.fn().mockResolvedValue({ id: 'outbox-test' }),
  },
  payment: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  course: {
    findFirst: jest.fn(),
  },
  coursePlan: {
    findUnique: jest.fn(),
  },
  enrollment: {
    findUnique: jest.fn(),
  },
  // Pricing looks the buyer up to decide whether a convenience fee applies.
  // Defaults to "no existing account", i.e. a first-time buyer.
  customer: {
    findFirst: jest.fn().mockResolvedValue(null),
  },
  courseBundle: {
    findFirst: jest.fn(),
  },
  courseBundleItem: {
    count: jest.fn().mockResolvedValue(0),
  },
  $transaction: jest.fn((cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
};

const mockRazorpayService = {
  createOrder: jest.fn(),
  createRefund: jest.fn(),
  validateWebhookSignature: jest.fn(),
  getKeyId: jest.fn(),
  isTestMode: jest.fn(() => false),
};

const mockConfigService = {
  get: jest.fn(),
};

const mockNotificationsService = {
  send: jest.fn(() => Promise.resolve()),
  sendPaymentConfirmation: jest.fn(() => Promise.resolve()),
  sendEnrollmentConfirmation: jest.fn(() => Promise.resolve()),
  sendRefundConfirmation: jest.fn(() => Promise.resolve()),
};

const mockCourse = {
  id: 'course-1',
  title: 'Complete Web Dev Bootcamp',
  slug: 'complete-web-dev-bootcamp',
  status: 'PUBLISHED',
  deletedAt: null,
};

const mockPlan = {
  id: 'plan-1',
  courseId: 'course-1',
  planName: 'Pro',
  price: 4999,
};

const mockOrderDto = {
  courseId: 'course-1',
  planId: 'plan-1',
  customerData: {
    name: 'John Doe',
    email: 'John@Example.com',
    mobile: '9876543210',
    country: 'IN',
    city: 'Mumbai',
    state: 'MH',
  },
};

const mockCreatedPayment = {
  id: 'payment-1',
  razorpayOrderId: 'order_123',
  amount: 4999,
  currency: 'INR',
  status: PaymentStatus.CREATED,
  courseId: 'course-1',
  planId: 'plan-1',
  customerName: 'John Doe',
  customerEmail: 'john@example.com',
  customerMobile: '9876543210',
  customerCity: 'Mumbai',
  customerState: 'MH',
  customerId: null,
  enrollmentId: null,
  razorpayPaymentId: null,
  paidAt: null,
  refundedAt: null,
  createdAt: new Date(),
};

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: typeof mockPrismaService;
  let razorpay: typeof mockRazorpayService;
  let config: typeof mockConfigService;
  let notifications: typeof mockNotificationsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.useRealTimers();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: RazorpayService, useValue: mockRazorpayService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: NotificationsService, useValue: mockNotificationsService },
        ContactDetailsService,
        InvoiceOutboxService,
        // The real pricing service, backed by the same mocked Prisma. Order
        // totals are a money path: stubbing them would make these tests agree
        // with themselves rather than with what customers are charged.
        {
          provide: PricingService,
          useFactory: () =>
            new PricingService(
              mockPrismaService as unknown as PrismaService,
              new ContactDetailsService(),
            ),
        },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
    razorpay = module.get<RazorpayService>(
      RazorpayService,
    ) as unknown as typeof mockRazorpayService;
    config = module.get<ConfigService>(
      ConfigService,
    ) as unknown as typeof mockConfigService;
    notifications = module.get<NotificationsService>(
      NotificationsService,
    ) as unknown as typeof mockNotificationsService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createOrder', () => {
    it('should create a Razorpay order and persist a CREATED payment', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.coursePlan.findUnique.mockResolvedValue(mockPlan);
      razorpay.createOrder.mockResolvedValue({ id: 'order_123' });
      razorpay.getKeyId.mockReturnValue('key_123');
      prisma.payment.create.mockResolvedValue(mockCreatedPayment);

      const result = await service.createOrder(mockOrderDto);

      expect(razorpay.createOrder).toHaveBeenCalledWith({
        amount: 499900,
        currency: 'INR',
        receipt: expect.any(String),
      });
      expect(prisma.payment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          razorpayOrderId: 'order_123',
          status: PaymentStatus.CREATED,
          courseId: 'course-1',
          planId: 'plan-1',
          customerEmail: 'john@example.com',
          customerCity: 'Mumbai',
        }),
      });
      // Money is persisted as a Prisma.Decimal for exactness, so compare the
      // value rather than the representation.
      const persisted = prisma.payment.create.mock.calls[0][0].data;
      expect(Number(persisted.amount)).toBe(4999);
      expect(result).toEqual(
        expect.objectContaining({
          orderId: 'order_123',
          amount: 499900,
          currency: 'INR',
          keyId: 'key_123',
          customerEmail: 'john@example.com',
        }),
      );
    });

    it('should throw NotFoundException when course is not published', async () => {
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(service.createOrder(mockOrderDto)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when plan belongs to another course', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.coursePlan.findUnique.mockResolvedValue({
        ...mockPlan,
        courseId: 'other-course',
      });

      await expect(service.createOrder(mockOrderDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when country is missing', async () => {
      const invalidDto = {
        ...mockOrderDto,
        customerData: { ...mockOrderDto.customerData, country: '' },
      };

      await expect(service.createOrder(invalidDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when WhatsApp number is missing', async () => {
      const invalidDto = {
        ...mockOrderDto,
        customerData: { ...mockOrderDto.customerData, mobile: '' },
      };

      await expect(service.createOrder(invalidDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when WhatsApp number is invalid for India', async () => {
      const invalidDto = {
        ...mockOrderDto,
        customerData: { ...mockOrderDto.customerData, mobile: '1234567890' }, // Invalid leading digit in India
      };

      await expect(service.createOrder(invalidDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('should charge Indian customer course price with zero conventional fee', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.coursePlan.findUnique.mockResolvedValue({
        ...mockPlan,
        price: 4999,
        conventionalFee: 400,
      });
      razorpay.createOrder.mockResolvedValue({ id: 'order_in_1' });
      razorpay.getKeyId.mockReturnValue('key_123');
      prisma.payment.create.mockResolvedValue({
        ...mockCreatedPayment,
        amount: 4999,
      });

      const result = await service.createOrder({
        ...mockOrderDto,
        customerData: {
          ...mockOrderDto.customerData,
          country: 'IN',
          mobile: '9876543210',
        },
      });

      // For Indian customer, conventionalFee is NOT applied: 4999 * 100 = 499900 paise
      expect(razorpay.createOrder).toHaveBeenCalledWith({
        amount: 499900,
        currency: 'INR',
        receipt: expect.any(String),
      });
      expect(result.amount).toBe(499900);
    });

    it('should charge foreign customer course price plus conventional fee', async () => {
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.coursePlan.findUnique.mockResolvedValue({
        ...mockPlan,
        price: 4999,
        conventionalFee: 400,
      });
      razorpay.createOrder.mockResolvedValue({ id: 'order_us_1' });
      razorpay.getKeyId.mockReturnValue('key_123');
      prisma.payment.create.mockResolvedValue({
        ...mockCreatedPayment,
        amount: 5399,
      });

      const result = await service.createOrder({
        ...mockOrderDto,
        customerData: {
          ...mockOrderDto.customerData,
          country: 'US',
          mobile: '+1 415 555 2671', // Valid US mobile
        },
      });

      // For US customer, conventionalFee (400) is added: (4999 + 400) * 100 = 539900 paise
      expect(razorpay.createOrder).toHaveBeenCalledWith({
        amount: 539900,
        currency: 'INR',
        receipt: expect.any(String),
      });
      expect(result.amount).toBe(539900);
    });
  });

  describe('verifyPayment', () => {
    const SECRET = 'test-key-secret';

    const buildSig = (orderId: string, paymentId: string) =>
      createHmac('sha256', SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

    beforeEach(() => {
      config.get.mockImplementation((key: string) =>
        key === 'RAZORPAY_KEY_SECRET' ? SECRET : undefined,
      );
    });

    it('should throw NotFoundException when order is unknown', async () => {
      prisma.payment.findUnique.mockResolvedValue(null);

      await expect(
        service.verifyPayment({
          razorpayOrderId: 'order_missing',
          razorpayPaymentId: 'pay_1',
          razorpaySignature: 'abc',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException and mark payment FAILED on bad signature', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockCreatedPayment);
      prisma.payment.update.mockResolvedValue({
        ...mockCreatedPayment,
        status: PaymentStatus.FAILED,
      });

      await expect(
        service.verifyPayment({
          razorpayOrderId: 'order_123',
          razorpayPaymentId: 'pay_1',
          razorpaySignature: 'wrong-signature',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.payment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: PaymentStatus.FAILED }),
        }),
      );
    });

    it('should capture payment and create customer + enrollment on valid signature', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockCreatedPayment);
      mockTx.payment.findUnique.mockResolvedValue(mockCreatedPayment);
      mockTx.customer.findFirst.mockResolvedValue(null);
      mockTx.customer.create.mockResolvedValue({
        id: 'customer-1',
        name: 'John Doe',
        email: 'john@example.com',
      });
      mockTx.enrollment.findFirst.mockResolvedValue(null);
      mockTx.enrollment.create.mockResolvedValue({
        id: 'enrollment-1',
        customerId: 'customer-1',
        courseId: 'course-1',
        planId: 'plan-1',
        status: EnrollmentStatus.ACTIVE,
      });
      mockTx.payment.update.mockResolvedValue({
        ...mockCreatedPayment,
        status: PaymentStatus.CAPTURED,
        customerId: 'customer-1',
        enrollmentId: 'enrollment-1',
      });
      prisma.enrollment.findUnique.mockResolvedValue({
        id: 'enrollment-1',
        course: { id: 'course-1', title: 'Complete Web Dev Bootcamp' },
        plan: { id: 'plan-1', planName: 'Pro' },
      });

      const signature = buildSig('order_123', 'pay_1');
      const result = await service.verifyPayment({
        razorpayOrderId: 'order_123',
        razorpayPaymentId: 'pay_1',
        razorpaySignature: signature,
      });

      expect(mockTx.customer.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ email: 'john@example.com' }),
      });
      expect(mockTx.enrollment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          customerId: 'customer-1',
          courseId: 'course-1',
          planId: 'plan-1',
          status: EnrollmentStatus.ACTIVE,
        }),
      });
      expect(mockTx.payment.update).toHaveBeenCalledWith({
        where: { id: 'payment-1' },
        data: expect.objectContaining({
          razorpayPaymentId: 'pay_1',
          customerId: 'customer-1',
          enrollmentId: 'enrollment-1',
          status: PaymentStatus.CAPTURED,
        }),
      });
      expect(result).toEqual({
        success: true,
        enrollmentId: 'enrollment-1',
        bundleId: null,
        customer: {
          id: 'customer-1',
          name: 'John Doe',
          email: 'john@example.com',
        },
      });
      expect(notifications.sendPaymentConfirmation).toHaveBeenCalledTimes(1);
      expect(notifications.sendEnrollmentConfirmation).toHaveBeenCalledTimes(1);
      expect(notifications.sendPaymentConfirmation).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'customer-1',
          courseTitle: 'Complete Web Dev Bootcamp',
          planName: 'Pro',
        }),
      );
    });

    it('should not duplicate enrollment when already active', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockCreatedPayment);
      mockTx.payment.findUnique.mockResolvedValue(mockCreatedPayment);
      mockTx.customer.findFirst.mockResolvedValue({
        id: 'customer-1',
        name: 'John Doe',
        email: 'john@example.com',
      });
      mockTx.enrollment.findFirst.mockResolvedValue({
        id: 'enrollment-1',
        customerId: 'customer-1',
        courseId: 'course-1',
        planId: 'plan-1',
        status: EnrollmentStatus.ACTIVE,
      });
      mockTx.payment.update.mockResolvedValue({
        ...mockCreatedPayment,
        status: PaymentStatus.CAPTURED,
      });

      const signature = buildSig('order_123', 'pay_1');
      await service.verifyPayment({
        razorpayOrderId: 'order_123',
        razorpayPaymentId: 'pay_1',
        razorpaySignature: signature,
      });

      expect(mockTx.customer.create).not.toHaveBeenCalled();
      expect(mockTx.enrollment.create).not.toHaveBeenCalled();
      expect(mockTx.payment.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleWebhook', () => {
    it('should reject webhooks when secret is not configured', async () => {
      config.get.mockReturnValue(undefined);

      await expect(service.handleWebhook(
        Buffer.from(JSON.stringify({ event: 'payment.failed' })),
        'whatever',
      )).rejects.toThrow(UnauthorizedException);
    });

    it('should reject invalid signature when secret is configured', async () => {
      config.get.mockReturnValue('webhook-secret');
      razorpay.validateWebhookSignature.mockReturnValue(false);

      await expect(
        service.handleWebhook(
          Buffer.from(JSON.stringify({ event: 'payment.captured' })),
          'bad-signature',
        ),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw BadRequestException on invalid payload', async () => {
      config.get.mockReturnValue('webhook-secret');
      razorpay.validateWebhookSignature.mockReturnValue(true);

      await expect(
        service.handleWebhook(Buffer.from('not-json'), 'sig'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should mark payment FAILED on payment.failed event', async () => {
      config.get.mockReturnValue('webhook-secret');
      razorpay.validateWebhookSignature.mockReturnValue(true);
      prisma.payment.findFirst.mockResolvedValue(mockCreatedPayment);
      prisma.payment.update.mockResolvedValue({
        ...mockCreatedPayment,
        status: PaymentStatus.FAILED,
      });

      const result = await service.handleWebhook(
        Buffer.from(
          JSON.stringify({
            event: 'payment.failed',
            payload: {
              invoiceOutbox: {
    upsert: jest.fn().mockResolvedValue({ id: 'outbox-test' }),
  },
  payment: {
                entity: { id: 'pay_1', order_id: 'order_123' },
              },
            },
          }),
        ),
        'sig',
      );

      expect(prisma.payment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: PaymentStatus.FAILED,
            razorpayPaymentId: 'pay_1',
          }),
        }),
      );
      expect(result).toEqual({ success: true });
    });

    it('should ignore webhook for unknown payment', async () => {
      config.get.mockReturnValue('webhook-secret');
      razorpay.validateWebhookSignature.mockReturnValue(true);
      prisma.payment.findFirst.mockResolvedValue(null);

      const result = await service.handleWebhook(
        Buffer.from(
          JSON.stringify({
            event: 'payment.captured',
            payload: {
              invoiceOutbox: {
    upsert: jest.fn().mockResolvedValue({ id: 'outbox-test' }),
  },
  payment: { entity: { id: 'pay_x', order_id: 'order_x' } },
            },
          }),
        ),
        'sig',
      );

      expect(result).toEqual({ success: true });
      expect(prisma.payment.update).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return a paginated list with meta', async () => {
      prisma.payment.findMany.mockResolvedValue([mockCreatedPayment]);
      prisma.payment.count.mockResolvedValue(1);

      const result = await service.findAll({ page: 1, pageSize: 10 });

      expect(result.data).toEqual([mockCreatedPayment]);
      expect(result.meta).toEqual({
        total: 1,
        page: 1,
        pageSize: 10,
        pageCount: 1,
      });
      expect(prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 10 }),
      );
    });

    it('should apply search and date filters', async () => {
      prisma.payment.findMany.mockResolvedValue([]);
      prisma.payment.count.mockResolvedValue(0);

      await service.findAll({
        search: 'john',
        from: '2026-01-01',
        to: '2026-12-31',
      });

      const where = prisma.payment.findMany.mock.calls[0][0].where;
      expect(where.OR).toEqual(
        expect.arrayContaining([
          { customerName: { contains: 'john', mode: 'insensitive' } },
        ]),
      );
      expect(where.createdAt).toEqual(
        expect.objectContaining({
          gte: new Date('2026-01-01'),
          lte: new Date('2026-12-31'),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should throw NotFoundException when payment does not exist', async () => {
      prisma.payment.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return the payment with relations', async () => {
      prisma.payment.findFirst.mockResolvedValue(mockCreatedPayment);

      const result = await service.findOne('payment-1');

      expect(result).toEqual(mockCreatedPayment);
      expect(prisma.payment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'payment-1' } }),
      );
    });
  });

  describe('findMy', () => {
    it('should return only the customer payments', async () => {
      prisma.payment.findMany.mockResolvedValue([mockCreatedPayment]);

      const result = await service.findMy('customer-1');

      expect(prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'customer-1' },
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
    });
  });

  describe('generateInvoice', () => {
    it('should throw NotFoundException for an unknown payment', async () => {
      prisma.payment.findFirst.mockResolvedValue(null);

      await expect(service.generateInvoice('missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should fall back to guest snapshot fields before customer capture', async () => {
      prisma.payment.findFirst.mockResolvedValue({
        ...mockCreatedPayment,
        customer: null,
        course: { id: 'course-1', title: 'Complete Web Dev Bootcamp' },
        plan: { id: 'plan-1', planName: 'Pro', price: 4999 },
      });

      const result = await service.generateInvoice('payment-1');

      expect(result.invoiceNumber).toBe('INV-PAYMENT1');
      expect(result.customer).toEqual({
        name: 'John Doe',
        email: 'john@example.com',
        mobile: '9876543210',
        city: 'Mumbai',
        state: 'MH',
      });
      expect(result.course?.title).toBe('Complete Web Dev Bootcamp');
      expect(result.amount).toBe(4999);
    });

    it('should scope to the given customer for my-invoice', async () => {
      prisma.payment.findFirst.mockResolvedValue({
        ...mockCreatedPayment,
        course: { id: 'course-1', title: 'Complete Web Dev Bootcamp' },
        plan: { id: 'plan-1', planName: 'Pro', price: 4999 },
      });

      await service.generateInvoice('payment-1', 'customer-1');

      expect(prisma.payment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'payment-1', customerId: 'customer-1' },
        }),
      );
    });
  });

  describe('refund', () => {
    it('should throw NotFoundException when payment is missing', async () => {
      prisma.payment.findUnique.mockResolvedValue(null);

      await expect(service.refund('missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should reject refund of a payment that is not CAPTURED', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockCreatedPayment);

      await expect(service.refund('payment-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should refund via Razorpay and mark payment + enrollment', async () => {
      prisma.payment.findUnique.mockResolvedValue({
        ...mockCreatedPayment,
        status: PaymentStatus.CAPTURED,
        razorpayPaymentId: 'pay_1',
        customerId: 'customer-1',
        enrollmentId: 'enrollment-1',
      });
      razorpay.createRefund.mockResolvedValue({ id: 'refund_1' });
      mockTx.payment.update.mockResolvedValue({
        ...mockCreatedPayment,
        status: PaymentStatus.REFUNDED,
      });
      mockTx.enrollment.update.mockResolvedValue({ id: 'enrollment-1' });

      const result = await service.refund('payment-1');

      expect(razorpay.createRefund).toHaveBeenCalledWith('pay_1', 499900);
      expect(mockTx.payment.update).toHaveBeenCalledWith({
        where: { id: 'payment-1' },
        data: expect.objectContaining({
          status: PaymentStatus.REFUNDED,
          refundedAt: expect.any(Date),
        }),
      });
      expect(mockTx.enrollment.update).toHaveBeenCalledWith({
        where: { id: 'enrollment-1' },
        data: { status: EnrollmentStatus.CANCELLED },
      });
      expect(result.status).toBe(PaymentStatus.REFUNDED);
      expect(notifications.sendRefundConfirmation).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'customer-1',
          amount: 4999,
          currency: 'INR',
        }),
      );
    });

    it('should wrap Razorpay refund failures in BadRequestException', async () => {
      prisma.payment.findUnique.mockResolvedValue({
        ...mockCreatedPayment,
        status: PaymentStatus.CAPTURED,
        razorpayPaymentId: 'pay_1',
      });
      razorpay.createRefund.mockRejectedValue(new Error('insufficient funds'));

      await expect(service.refund('payment-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
