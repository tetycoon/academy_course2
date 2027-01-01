import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  InvoiceWorkerService,
  generateInvoiceAccessToken,
  verifyInvoiceAccessToken,
} from './invoice-worker.service';
import { InvoiceOutboxService } from './invoice-outbox.service';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxStatus } from '@prisma/client';
import { createHmac } from 'crypto';

describe('InvoiceWorkerService', () => {
  let worker: InvoiceWorkerService;
  let outboxService: any;
  let prisma: any;
  let config: any;

  const mockTask = {
    id: 'outbox-task-1',
    paymentId: 'pay-uuid-1',
    razorpayPayId: 'pay_test_123',
    razorpayOrdId: 'order_test_123',
    customerName: 'Karthik',
    customerEmail: 'karthik@example.com',
    customerMobile: '9876543210',
    billingState: 'Tamil Nadu',
    customerGstin: null,
    courseTitle: 'Tech Tycoon Academy',
    amount: 4999 as any,
    status: OutboxStatus.PENDING,
    attempts: 0,
    lastError: null,
    nextAttemptAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    outboxService = {
      fetchDueTasks: jest.fn().mockResolvedValue([mockTask]),
      claimTask: jest.fn().mockResolvedValue({ claimed: true, isRecovery: false }),
      markProcessing: jest.fn().mockResolvedValue(mockTask),
      markCompleted: jest.fn().mockResolvedValue(mockTask),
      recordAttemptFailure: jest.fn().mockResolvedValue(mockTask),
    };

    prisma = {};

    config = {
      get: jest.fn((key: string) => {
        if (key === 'NODE_ENV') return 'staging';
        if (key === 'APPS_SCRIPT_INVOICE_URL') return 'https://script.google.com/macros/s/AKfycb_staging_mock/exec';
        if (key === 'INVOICE_TOKEN_SECRET') return 'test_invoice_token_secret_32_characters_1234';
        if (key === 'WEBHOOK_PROXY_SECRET') return 'test_secret_32_characters_high_entropy_1234';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoiceWorkerService,
        { provide: InvoiceOutboxService, useValue: outboxService },
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    worker = module.get<InvoiceWorkerService>(InvoiceWorkerService);
  });

  afterEach(() => {
    worker.onApplicationShutdown();
    jest.clearAllMocks();
  });

  it('discovers pending outbox rows and successfully dispatches them', async () => {
    const mockTransport = jest.fn().mockResolvedValue({
      success: true,
      invoiceNumber: 'STAGE-INV-2001',
      invoiceUrl: 'https://staging.docs/inv-2001.pdf',
    });
    worker.setTransport(mockTransport);

    const count = await worker.processDueTasks();

    expect(count).toBe(1);
    expect(outboxService.fetchDueTasks).toHaveBeenCalledWith(10);
    expect(outboxService.claimTask).toHaveBeenCalledWith(mockTask);
    expect(mockTransport).toHaveBeenCalledTimes(1);
    expect(outboxService.markCompleted).toHaveBeenCalledWith(
      'outbox-task-1',
      'pay-uuid-1',
      'STAGE-INV-2001',
      'https://staging.docs/inv-2001.pdf',
    );
  });

  it('discovers pending rows immediately during application bootstrap', async () => {
    const mockTransport = jest.fn().mockResolvedValue({
      success: true,
      invoiceNumber: 'STAGE-INV-2002',
    });
    worker.setTransport(mockTransport);

    await worker.onApplicationBootstrap();

    expect(outboxService.fetchDueTasks).toHaveBeenCalled();
    expect(outboxService.markCompleted).toHaveBeenCalled();
  });

  describe('Fix 2 — Atomic Worker Claiming with Competing Workers', () => {
    it('ensures only the winning worker instance dispatches a task when two workers compete', async () => {
      // Shared task visible to both workers
      const sharedTask = { ...mockTask, id: 'competing-task-1' };

      // Worker 1: claim succeeds (CAS returned count === 1)
      const outbox1 = {
        fetchDueTasks: jest.fn().mockResolvedValue([sharedTask]),
        claimTask: jest.fn().mockResolvedValue({ claimed: true, isRecovery: false }),
        markCompleted: jest.fn().mockResolvedValue(sharedTask),
        recordAttemptFailure: jest.fn(),
      };

      // Worker 2: claim fails (CAS returned count === 0 because Worker 1 claimed first)
      const outbox2 = {
        fetchDueTasks: jest.fn().mockResolvedValue([sharedTask]),
        claimTask: jest.fn().mockResolvedValue({ claimed: false, isRecovery: false }),
        markCompleted: jest.fn(),
        recordAttemptFailure: jest.fn(),
      };

      const worker1 = new InvoiceWorkerService(prisma, outbox1 as any, config);
      const worker2 = new InvoiceWorkerService(prisma, outbox2 as any, config);

      const transport1 = jest.fn().mockResolvedValue({ success: true, invoiceNumber: 'STAGE-INV-W1' });
      const transport2 = jest.fn().mockResolvedValue({ success: true, invoiceNumber: 'STAGE-INV-W2' });

      worker1.setTransport(transport1);
      worker2.setTransport(transport2);

      // Both workers execute processDueTasks concurrently
      const [count1, count2] = await Promise.all([
        worker1.processDueTasks(),
        worker2.processDueTasks(),
      ]);

      // Worker 1 won the claim and dispatched
      expect(count1).toBe(1);
      expect(transport1).toHaveBeenCalledTimes(1);
      expect(outbox1.markCompleted).toHaveBeenCalledWith(
        'competing-task-1',
        'pay-uuid-1',
        'STAGE-INV-W1',
        undefined,
      );

      // Worker 2 lost the claim and SKIPPED dispatch entirely
      expect(count2).toBe(0);
      expect(transport2).not.toHaveBeenCalled();
      expect(outbox2.markCompleted).not.toHaveBeenCalled();
    });
  });

  describe('Fix 3 — Safe Stale PROCESSING Task Recovery', () => {
    it('reconciles with invoice provider before retrying a recovered stale task', async () => {
      const recoveredTask = {
        ...mockTask,
        status: OutboxStatus.PROCESSING,
        attempts: 1,
      };

      outboxService.fetchDueTasks.mockResolvedValue([recoveredTask]);
      outboxService.claimTask.mockResolvedValue({ claimed: true, isRecovery: true });

      // Mock provider reconciliation response: Invoice was ALREADY created before crash!
      const mockTransport = jest.fn().mockImplementation((_url, payload) => {
        if (payload.action === 'getVerifiedInvoice') {
          return Promise.resolve({
            success: true,
            verified: true,
            invoiceNumber: 'STAGE-INV-RECOVERED-88',
            invoiceUrl: 'https://staging.docs/inv-88.pdf',
          });
        }
        return Promise.resolve({ success: false });
      });
      worker.setTransport(mockTransport);

      await worker.processDueTasks();

      // Verified: Reconciliation was called with getVerifiedInvoice
      expect(mockTransport).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ action: 'getVerifiedInvoice', paymentId: 'pay_test_123' }),
      );

      // Verified: Marked completed with existing invoice number WITHOUT calling createVerifiedInvoice
      expect(outboxService.markCompleted).toHaveBeenCalledWith(
        'outbox-task-1',
        'pay-uuid-1',
        'STAGE-INV-RECOVERED-88',
        'https://staging.docs/inv-88.pdf',
      );
      expect(mockTransport).not.toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ action: 'createVerifiedInvoice' }),
      );
    });

    it('safely dispatches invoice creation when reconciliation confirms no invoice exists', async () => {
      const recoveredTask = {
        ...mockTask,
        status: OutboxStatus.PROCESSING,
        attempts: 1,
      };

      outboxService.fetchDueTasks.mockResolvedValue([recoveredTask]);
      outboxService.claimTask.mockResolvedValue({ claimed: true, isRecovery: true });

      // Provider confirms NO invoice exists yet
      const mockTransport = jest.fn().mockImplementation((_url, payload) => {
        if (payload.action === 'getVerifiedInvoice') {
          return Promise.resolve({
            success: false,
            verified: false,
            error: 'INVOICE_NOT_FOUND',
          });
        }
        if (payload.action === 'createVerifiedInvoice') {
          return Promise.resolve({
            success: true,
            invoiceNumber: 'STAGE-INV-NEW-99',
            invoiceUrl: 'https://staging.docs/inv-99.pdf',
          });
        }
        return Promise.resolve({ success: false });
      });
      worker.setTransport(mockTransport);

      await worker.processDueTasks();

      // First checked getVerifiedInvoice
      expect(mockTransport).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ action: 'getVerifiedInvoice' }),
      );

      // Then created invoice
      expect(mockTransport).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ action: 'createVerifiedInvoice' }),
      );
      expect(outboxService.markCompleted).toHaveBeenCalledWith(
        'outbox-task-1',
        'pay-uuid-1',
        'STAGE-INV-NEW-99',
        'https://staging.docs/inv-99.pdf',
      );
    });

    it('backs off without creating a duplicate invoice if provider reconciliation query fails/times out', async () => {
      const recoveredTask = {
        ...mockTask,
        status: OutboxStatus.PROCESSING,
        attempts: 1,
      };

      outboxService.fetchDueTasks.mockResolvedValue([recoveredTask]);
      outboxService.claimTask.mockResolvedValue({ claimed: true, isRecovery: true });

      // Provider network is down or query times out (throws)
      const mockTransport = jest.fn().mockRejectedValue(new Error('ETIMEDOUT'));
      worker.setTransport(mockTransport);

      await worker.processDueTasks();

      // Reconciliation was attempted
      expect(mockTransport).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ action: 'getVerifiedInvoice' }),
      );

      // Must NOT dispatch createVerifiedInvoice
      expect(mockTransport).not.toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ action: 'createVerifiedInvoice' }),
      );

      // Records failure with backoff to retry safely later
      expect(outboxService.recordAttemptFailure).toHaveBeenCalledWith(
        'outbox-task-1',
        expect.stringContaining('RECONCILIATION_UNREACHABLE'),
        1,
      );
    });
  });

  describe('Fix 4 — Reconciliation-Token Contract & Cryptographic Verification', () => {
    const testSecret = 'test_secret_32_characters_high_entropy_1234';
    const payId = 'pay_real_abc123';
    const ordId = 'order_real_xyz789';

    it('generates a valid token matching <expiryMs>.<signature> and verifies successfully', () => {
      const expiry = Date.now() + 300000;
      const token = generateInvoiceAccessToken(payId, ordId, testSecret, expiry);

      expect(token).toMatch(/^\d+\.[a-f0-9]{64}$/);

      const verification = verifyInvoiceAccessToken(token, payId, ordId, testSecret);
      expect(verification.valid).toBe(true);
    });

    it('rejects a malformed token missing the dot separator', () => {
      const badToken = 'malformed_hex_token_without_separator';
      const result = verifyInvoiceAccessToken(badToken, payId, ordId, testSecret);
      expect(result.valid).toBe(false);
      expect(result.error).toBe('MALFORMED_TOKEN');
    });

    it('rejects an expired token where now > exp', () => {
      const pastExpiry = Date.now() - 10000; // 10 seconds ago
      const expiredToken = generateInvoiceAccessToken(payId, ordId, testSecret, pastExpiry);

      const result = verifyInvoiceAccessToken(expiredToken, payId, ordId, testSecret);
      expect(result.valid).toBe(false);
      expect(result.error).toBe('EXPIRED_TOKEN');
    });

    it('rejects a token when paymentId or orderId does not match (binding check)', () => {
      const token = generateInvoiceAccessToken(payId, ordId, testSecret);

      // Attempting to use token for a different paymentId
      const wrongPayResult = verifyInvoiceAccessToken(token, 'pay_different_999', ordId, testSecret);
      expect(wrongPayResult.valid).toBe(false);
      expect(wrongPayResult.error).toBe('INVALID_SIGNATURE');

      // Attempting to use token for a different orderId
      const wrongOrdResult = verifyInvoiceAccessToken(token, payId, 'order_different_999', testSecret);
      expect(wrongOrdResult.valid).toBe(false);
      expect(wrongOrdResult.error).toBe('INVALID_SIGNATURE');
    });

    it('worker queryExistingInvoice transmits token formatted exactly as Apps Script expects', async () => {
      let capturedPayload: any = null;
      const mockTransport = jest.fn().mockImplementation((_url, payload) => {
        capturedPayload = payload;
        return Promise.resolve({
          success: true,
          verified: true,
          invoiceNumber: 'STAGE-INV-MATCHED-1',
        });
      });
      worker.setTransport(mockTransport);

      const result = await worker.queryExistingInvoice(
        'https://staging.script/exec',
        testSecret,
        mockTask as any,
      );

      expect(result).toBeDefined();
      expect(capturedPayload).toBeDefined();
      expect(capturedPayload.action).toBe('getVerifiedInvoice');
      expect(capturedPayload.paymentId).toBe('pay_test_123');
      expect(capturedPayload.orderId).toBe('order_test_123');

      // Verify token format: <expiry>.<sig>
      const token = capturedPayload.token;
      expect(token).toMatch(/^\d+\.[a-f0-9]{64}$/);

      // Verify token with real verification function
      const verification = verifyInvoiceAccessToken(
        token,
        'pay_test_123',
        'order_test_123',
        testSecret,
      );
      expect(verification.valid).toBe(true);
    });
  });

  describe('Staging Isolation & Fail-Closed Guard', () => {
    it('fails closed and blocks dispatch if production Apps Script endpoint is configured in staging', async () => {
      config.get = jest.fn((key: string) => {
        if (key === 'NODE_ENV') return 'staging';
        if (key === 'APPS_SCRIPT_INVOICE_URL') {
          return 'https://script.google.com/macros/s/AKfycbwl1WKBrQxxMRbz7aj6GBUNbmR4ePHshhrBwcNjhxorIayQpMTmHaHHT_MvTroQ-ZrFbA/exec';
        }
        return null;
      });

      await worker.processDueTasks();

      expect(outboxService.recordAttemptFailure).toHaveBeenCalledWith(
        'outbox-task-1',
        expect.stringContaining('PRODUCTION_APPS_SCRIPT_REJECTED'),
        0,
      );
    });

    it('skips outbox tasks that are in HELD_FOR_REVIEW state', async () => {
      const heldTask = { ...mockTask, status: OutboxStatus.HELD_FOR_REVIEW };
      outboxService.fetchDueTasks.mockResolvedValue([heldTask]);

      const mockTransport = jest.fn();
      worker.setTransport(mockTransport);

      await worker.processDueTasks();

      expect(outboxService.claimTask).not.toHaveBeenCalled();
      expect(mockTransport).not.toHaveBeenCalled();
    });

    it('emergency stop: skips claiming and processing when INVOICE_WORKER_ENABLED is false', async () => {
      config.get = jest.fn((key: string) => {
        if (key === 'INVOICE_WORKER_ENABLED') return 'false';
        if (key === 'NODE_ENV') return 'staging';
        return null;
      });

      const mockTransport = jest.fn();
      worker.setTransport(mockTransport);

      const processed = await worker.processDueTasks();

      expect(processed).toBe(0);
      expect(outboxService.fetchDueTasks).not.toHaveBeenCalled();
      expect(outboxService.claimTask).not.toHaveBeenCalled();
      expect(mockTransport).not.toHaveBeenCalled();
    });

    it('emergency stop: skips bootstrap polling timer when INVOICE_WORKER_ENABLED is false', async () => {
      config.get = jest.fn((key: string) => {
        if (key === 'INVOICE_WORKER_ENABLED') return 'false';
        if (key === 'NODE_ENV') return 'staging';
        return null;
      });

      const processSpy = jest.spyOn(worker, 'processDueTasks');
      await worker.onApplicationBootstrap();

      expect(processSpy).not.toHaveBeenCalled();
    });
  });
});
