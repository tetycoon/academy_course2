import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PaymentsService } from './payments.service';
import { InvoiceOutboxService, STALE_PROCESSING_THRESHOLD_MS } from './invoice-outbox.service';
import { InvoiceWorkerService, generateInvoiceAccessToken, verifyInvoiceAccessToken } from './invoice-worker.service';
import { PricingService } from './pricing.service';
import { RazorpayService } from './razorpay.service';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxStatus } from '@prisma/client';
import { createHmac } from 'crypto';

describe('GST Invoice Automation — Isolated Staging Smoke Test Suite', () => {
  let paymentsService: PaymentsService;
  let outboxService: InvoiceOutboxService;
  let workerService: InvoiceWorkerService;
  let razorpayService: RazorpayService;
  let pricingService: PricingService;

  // In-memory isolated database state
  const db = {
    payments: new Map<string, any>(),
    outbox: new Map<string, any>(),
    orders: new Map<string, any>(),
    users: new Map<string, any>(),
    auditLogs: [] as any[],
  };

  const STAGING_SECRET = 'staging_mock_secret_32_chars_123456';
  const STAGING_ENDPOINT = 'https://script.google.com/macros/s/AKfycb_staging_mock_worker_endpoint/exec';

  const mockPrismaClient = {
    payment: {
      findUnique: jest.fn(({ where }) => Promise.resolve(db.payments.get(where.id) || null)),
      findFirst: jest.fn(({ where }) => {
        for (const p of db.payments.values()) {
          if (where.razorpayPaymentId && p.razorpayPaymentId === where.razorpayPaymentId) return Promise.resolve(p);
          if (where.orderId && p.orderId === where.orderId) return Promise.resolve(p);
        }
        return Promise.resolve(null);
      }),
      create: jest.fn(({ data }) => {
        const id = data.id || `pay-uuid-${Date.now()}`;
        const record = { ...data, id, createdAt: new Date(), updatedAt: new Date() };
        db.payments.set(id, record);
        return Promise.resolve(record);
      }),
      update: jest.fn(({ where, data }) => {
        const existing = db.payments.get(where.id);
        const updated = { ...existing, ...data, updatedAt: new Date() };
        db.payments.set(where.id, updated);
        return Promise.resolve(updated);
      }),
    },
    invoiceOutbox: {
      findUnique: jest.fn(({ where }) => {
        for (const o of db.outbox.values()) {
          if (where.paymentId && o.paymentId === where.paymentId) return Promise.resolve(o);
          if (where.id && o.id === where.id) return Promise.resolve(o);
        }
        return Promise.resolve(null);
      }),
      findMany: jest.fn(({ where }) => {
        const now = new Date();
        const results: any[] = [];
        for (const task of db.outbox.values()) {
          if (where.OR) {
            const matchesPending = task.status === OutboxStatus.PENDING && task.nextAttemptAt <= now;
            const staleThreshold = new Date(now.getTime() - STALE_PROCESSING_THRESHOLD_MS);
            const matchesStale = task.status === OutboxStatus.PROCESSING && task.updatedAt <= staleThreshold;
            if (matchesPending || matchesStale) results.push(task);
          } else if (task.status === where.status) {
            results.push(task);
          }
        }
        return Promise.resolve(results);
      }),
      upsert: jest.fn(({ where, create }) => {
        for (const [id, o] of db.outbox.entries()) {
          if (o.paymentId === where.paymentId) {
            return Promise.resolve(o); // Idempotent: do not overwrite
          }
        }
        const newId = `outbox-uuid-${Date.now()}`;
        const record = { ...create, id: newId, createdAt: new Date(), updatedAt: new Date(), attempts: 0, nextAttemptAt: new Date() };
        db.outbox.set(newId, record);
        return Promise.resolve(record);
      }),
      updateMany: jest.fn(({ where, data }) => {
        let count = 0;
        for (const [id, task] of db.outbox.entries()) {
          if (task.id === where.id) {
            if (where.status && task.status !== where.status) continue;
            if (where.updatedAt?.lte && task.updatedAt > where.updatedAt.lte) continue;
            const updated = { ...task, ...data, updatedAt: data.updatedAt || new Date() };
            if (data.attempts?.increment) updated.attempts = (task.attempts || 0) + data.attempts.increment;
            db.outbox.set(id, updated);
            count++;
          }
        }
        return Promise.resolve({ count });
      }),
      update: jest.fn(({ where, data }) => {
        const task = db.outbox.get(where.id);
        const updated = { ...task, ...data, updatedAt: new Date() };
        if (data.attempts?.increment) updated.attempts = (task.attempts || 0) + data.attempts.increment;
        db.outbox.set(where.id, updated);
        return Promise.resolve(updated);
      }),
    },
    auditLog: {
      create: jest.fn(({ data }) => {
        db.auditLogs.push(data);
        return Promise.resolve(data);
      }),
    },
  };

  type MockTx = typeof mockPrismaClient;

  const mockPrisma = {
    ...mockPrismaClient,
    $transaction: jest.fn(<T>(callback: (tx: MockTx) => Promise<T>): Promise<T> => callback(mockPrismaClient)),
  };

  beforeAll(async () => {
    const mockConfig = {
      get: jest.fn((key: string, defaultVal?: any) => {
        switch (key) {
          case 'NODE_ENV': return 'staging';
          case 'RAZORPAY_KEY_ID': return 'rzp_test_placeholder_key_id';
          case 'RAZORPAY_KEY_SECRET': return 'rzp_test_placeholder_key_secret';
          case 'RAZORPAY_WEBHOOK_SECRET': return 'rzp_webhook_secret_32_chars_123';
          case 'APPS_SCRIPT_INVOICE_URL': return STAGING_ENDPOINT;
          case 'INVOICE_TOKEN_SECRET': return STAGING_SECRET;
          case 'WEBHOOK_PROXY_SECRET': return STAGING_SECRET;
          default: return defaultVal;
        }
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoiceOutboxService,
        InvoiceWorkerService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    outboxService = module.get<InvoiceOutboxService>(InvoiceOutboxService);
    workerService = module.get<InvoiceWorkerService>(InvoiceWorkerService);
  });

  beforeEach(() => {
    db.payments.clear();
    db.outbox.clear();
    db.orders.clear();
    db.auditLogs = [];
    jest.clearAllMocks();
  });

  afterAll(() => {
    workerService.onApplicationShutdown();
  });

  it('Stage 1: Simulates payment capture and transactional outbox task creation', async () => {
    const paymentId = 'pay_test_smoke_1001';
    const orderId = 'order_test_smoke_1001';

    // Seed Payment record in DB
    const payment = await mockPrisma.payment.create({
      data: {
        id: 'payment-db-id-1',
        razorpayPaymentId: paymentId,
        orderId: orderId,
        amount: 4999,
        status: 'CAPTURED',
        currency: 'INR',
      },
    });

    // Enqueue outbox task for verified Tamil Nadu customer
    const outboxTask = await outboxService.enqueueTask(mockPrisma, {
      paymentId: payment.id,
      razorpayPayId: paymentId,
      razorpayOrdId: orderId,
      customerName: 'Karthik Raja',
      customerEmail: 'karthik.raja@example.com',
      customerMobile: '9876543210',
      billingState: 'Tamil Nadu',
      courseTitle: 'Tech Tycoon Full Stack Course',
      amount: 4999,
    });

    expect(outboxTask.status).toBe(OutboxStatus.PENDING);
    expect(outboxTask.billingState).toBe('Tamil Nadu');
    expect(db.outbox.size).toBe(1);
  });

  it('Stage 2: Processes invoice creation via worker, updating Payment record with invoice number', async () => {
    const paymentId = 'pay_test_smoke_1002';
    const orderId = 'order_test_smoke_1002';

    const payment = await mockPrisma.payment.create({
      data: {
        id: 'payment-db-id-2',
        razorpayPaymentId: paymentId,
        orderId: orderId,
        amount: 4999,
        status: 'CAPTURED',
        currency: 'INR',
      },
    });

    await outboxService.enqueueTask(mockPrisma, {
      paymentId: payment.id,
      razorpayPayId: paymentId,
      razorpayOrdId: orderId,
      customerName: 'Ananya Sharma',
      customerEmail: 'ananya@example.com',
      customerMobile: '9123456780',
      billingState: 'Tamil Nadu',
      courseTitle: 'Tech Tycoon AI Course',
      amount: 4999,
    });

    // Mock staging Apps Script response
    const mockTransport = jest.fn().mockResolvedValue({
      success: true,
      invoiceNumber: 'STAGE-INV-1002',
      invoiceUrl: 'https://staging.docs/inv-1002.pdf',
    });
    workerService.setTransport(mockTransport);

    const processed = await workerService.processDueTasks();
    expect(processed).toBe(1);

    // Verify Payment row updated
    const updatedPayment = db.payments.get(payment.id);
    expect(updatedPayment.invoiceNumber).toBe('STAGE-INV-1002');
    expect(updatedPayment.invoiceUrl).toBe('https://staging.docs/inv-1002.pdf');
    expect(updatedPayment.invoiceIssuedAt).toBeInstanceOf(Date);

    // Verify Outbox task completed
    const tasks = Array.from(db.outbox.values());
    expect(tasks[0].status).toBe(OutboxStatus.COMPLETED);
  });

  it('Stage 3: Prevents duplicate invoice issuance on repeated payment webhooks', async () => {
    const paymentId = 'pay_test_smoke_1003';
    const orderId = 'order_test_smoke_1003';

    const payment = await mockPrisma.payment.create({
      data: {
        id: 'payment-db-id-3',
        razorpayPaymentId: paymentId,
        orderId: orderId,
        amount: 4999,
        status: 'CAPTURED',
        currency: 'INR',
      },
    });

    // First webhook arrives -> enqueues task
    await outboxService.enqueueTask(mockPrisma, {
      paymentId: payment.id,
      razorpayPayId: paymentId,
      razorpayOrdId: orderId,
      customerName: 'Suresh Kumar',
      customerEmail: 'suresh@example.com',
      billingState: 'Tamil Nadu',
      courseTitle: 'Tech Tycoon Masterclass',
      amount: 4999,
    });

    expect(db.outbox.size).toBe(1);

    // Duplicate webhook arrives -> upsert matches existing paymentId and leaves row unchanged
    await outboxService.enqueueTask(mockPrisma, {
      paymentId: payment.id,
      razorpayPayId: paymentId,
      razorpayOrdId: orderId,
      customerName: 'Suresh Kumar',
      customerEmail: 'suresh@example.com',
      billingState: 'Tamil Nadu',
      courseTitle: 'Tech Tycoon Masterclass',
      amount: 4999,
    });

    expect(db.outbox.size).toBe(1); // No second task created
  });

  it('Stage 4: Reconciles timeout safely without issuing a second invoice', async () => {
    const paymentId = 'pay_test_smoke_1004';
    const orderId = 'order_test_smoke_1004';

    const payment = await mockPrisma.payment.create({
      data: {
        id: 'payment-db-id-4',
        razorpayPaymentId: paymentId,
        orderId: orderId,
        amount: 4999,
        status: 'CAPTURED',
        currency: 'INR',
      },
    });

    await outboxService.enqueueTask(mockPrisma, {
      paymentId: payment.id,
      razorpayPayId: paymentId,
      razorpayOrdId: orderId,
      customerName: 'Priya Raman',
      customerEmail: 'priya@example.com',
      billingState: 'Tamil Nadu',
      courseTitle: 'Tech Tycoon Coding',
      amount: 4999,
    });

    // Simulate timeout on first attempt
    const outboxTaskId = Array.from(db.outbox.keys())[0];
    await outboxService.recordAttemptFailure(outboxTaskId, 'ETIMEDOUT', 0);

    const taskAfterFailure = db.outbox.get(outboxTaskId);
    expect(taskAfterFailure.attempts).toBe(1);
    expect(taskAfterFailure.status).toBe(OutboxStatus.PENDING);

    // Simulate that the 1-minute backoff window has elapsed and the task is now due for retry
    taskAfterFailure.nextAttemptAt = new Date(Date.now() - 1000);
    db.outbox.set(outboxTaskId, taskAfterFailure);

    // On retry (attempts > 0), worker executes pre-retry reconciliation
    const mockTransport = jest.fn().mockImplementation((_url, payload) => {
      if (payload.action === 'getVerifiedInvoice') {
        // Apps Script confirms invoice WAS generated during the timed-out attempt
        return Promise.resolve({
          success: true,
          verified: true,
          invoiceNumber: 'STAGE-INV-EXISTING-1004',
          invoiceUrl: 'https://staging.docs/inv-1004.pdf',
        });
      }
      // If createVerifiedInvoice were called, it would fail
      return Promise.resolve({ success: false, error: 'SHOULD_NOT_BE_CALLED' });
    });
    workerService.setTransport(mockTransport);

    // Process retry pass
    await workerService.processDueTasks();

    // Verify reconciliation recovered invoice without calling creation endpoint
    expect(mockTransport).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ action: 'getVerifiedInvoice', paymentId: 'pay_test_smoke_1004' }),
    );
    expect(mockTransport).not.toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ action: 'createVerifiedInvoice' }),
    );

    // Verify Payment updated with existing invoice number
    const updatedPayment = db.payments.get(payment.id);
    expect(updatedPayment.invoiceNumber).toBe('STAGE-INV-EXISTING-1004');
    expect(db.outbox.get(outboxTaskId).status).toBe(OutboxStatus.COMPLETED);
  });
});
