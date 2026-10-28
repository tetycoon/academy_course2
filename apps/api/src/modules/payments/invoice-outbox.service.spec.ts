import { Test, TestingModule } from '@nestjs/testing';
import { InvoiceOutboxService, STALE_PROCESSING_THRESHOLD_MS } from './invoice-outbox.service';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxStatus } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

describe('InvoiceOutboxService', () => {
  let service: InvoiceOutboxService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      invoiceOutbox: {
        upsert: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      payment: {
        update: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoiceOutboxService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<InvoiceOutboxService>(InvoiceOutboxService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Fix 1 — Schema Consistency & Audit Preservation', () => {
    it('verifies schema.prisma declares onDelete: Restrict to preserve audit evidence', () => {
      const schemaPath = path.resolve(__dirname, '../../../../../prisma/schema.prisma');
      const schemaContent = fs.readFileSync(schemaPath, 'utf8');

      // Verify InvoiceOutbox relation has onDelete: Restrict
      expect(schemaContent).toMatch(/model\s+InvoiceOutbox\s+\{[\s\S]*?payment\s+Payment\s+@relation\([\s\S]*?onDelete:\s*Restrict[\s\S]*?\}/);

      // Verify billingState is nullable in schema to support HELD_FOR_REVIEW without DB constraint errors
      expect(schemaContent).toMatch(/model\s+InvoiceOutbox\s+\{[\s\S]*?billingState\s+String\?[\s\S]*?\}/);
    });
  });

  describe('enqueueTask & Billing State Handling (Fix 1)', () => {
    const baseParams = {
      paymentId: 'pay-123',
      razorpayPayId: 'pay_xyz123',
      razorpayOrdId: 'order_abc123',
      customerName: 'Test Student',
      customerEmail: 'test@techtycoon.in',
      customerMobile: '9876543210',
      courseTitle: 'Tech Tycoon Academy Pass',
      amount: 2949,
    };

    it('sets status to PENDING for valid Tamil Nadu state', async () => {
      const tx = {
        invoiceOutbox: {
          upsert: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'outbox-1', ...args.create })),
        },
      };

      const result = await service.enqueueTask(tx, {
        ...baseParams,
        billingState: 'Tamil Nadu',
      });

      expect(tx.invoiceOutbox.upsert).toHaveBeenCalledWith({
        where: { paymentId: 'pay-123' },
        create: expect.objectContaining({
          status: OutboxStatus.PENDING,
          billingState: 'Tamil Nadu',
          lastError: null,
        }),
        update: {},
      });
      expect(result.status).toBe(OutboxStatus.PENDING);
    });

    it('sets status to HELD_FOR_REVIEW when billing state is missing (never silently defaults to TN)', async () => {
      const tx = {
        invoiceOutbox: {
          upsert: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'outbox-2', ...args.create })),
        },
      };

      const result = await service.enqueueTask(tx, {
        ...baseParams,
        billingState: null,
      });

      expect(tx.invoiceOutbox.upsert).toHaveBeenCalledWith({
        where: { paymentId: 'pay-123' },
        create: expect.objectContaining({
          status: OutboxStatus.HELD_FOR_REVIEW,
          billingState: null,
          lastError: expect.stringContaining('MISSING_BILLING_STATE'),
        }),
        update: {},
      });
      expect(result.status).toBe(OutboxStatus.HELD_FOR_REVIEW);
      expect(result.lastError).toContain('MISSING_BILLING_STATE');
    });

    it('sets status to HELD_FOR_REVIEW when billing state is invalid', async () => {
      const tx = {
        invoiceOutbox: {
          upsert: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'outbox-3', ...args.create })),
        },
      };

      const result = await service.enqueueTask(tx, {
        ...baseParams,
        billingState: 'InvalidAtlantisState',
      });

      expect(tx.invoiceOutbox.upsert).toHaveBeenCalledWith({
        where: { paymentId: 'pay-123' },
        create: expect.objectContaining({
          status: OutboxStatus.HELD_FOR_REVIEW,
          billingState: 'InvalidAtlantisState',
          lastError: expect.stringContaining('INVALID_BILLING_STATE'),
        }),
        update: {},
      });
      expect(result.status).toBe(OutboxStatus.HELD_FOR_REVIEW);
    });

    it('sets status to HELD_FOR_REVIEW for valid non-Tamil Nadu state (gating unverified interstate invoices)', async () => {
      const tx = {
        invoiceOutbox: {
          upsert: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'outbox-4', ...args.create })),
        },
      };

      const result = await service.enqueueTask(tx, {
        ...baseParams,
        billingState: 'Karnataka',
      });

      expect(tx.invoiceOutbox.upsert).toHaveBeenCalledWith({
        where: { paymentId: 'pay-123' },
        create: expect.objectContaining({
          status: OutboxStatus.HELD_FOR_REVIEW,
          billingState: 'Karnataka',
          lastError: expect.stringContaining('INTERSTATE_INVOICE_GATED'),
        }),
        update: {},
      });
      expect(result.status).toBe(OutboxStatus.HELD_FOR_REVIEW);
    });
  });

  describe('fetchDueTasks (Fix 2 & Fix 3)', () => {
    it('queries candidate tasks that are PENDING or stale PROCESSING', async () => {
      prisma.invoiceOutbox.findMany.mockResolvedValue([
        { id: 'task-1', status: OutboxStatus.PENDING },
        { id: 'task-2', status: OutboxStatus.PROCESSING },
      ]);

      const tasks = await service.fetchDueTasks(5);
      expect(prisma.invoiceOutbox.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            {
              status: OutboxStatus.PENDING,
              nextAttemptAt: { lte: expect.any(Date) },
            },
            {
              status: OutboxStatus.PROCESSING,
              updatedAt: { lte: expect.any(Date) },
            },
          ],
        },
        take: 5,
        orderBy: { nextAttemptAt: 'asc' },
      });
      expect(tasks).toHaveLength(2);
    });
  });

  describe('claimTask — Atomic CAS Claiming (Fix 2)', () => {
    const mockTask = {
      id: 'task-atomic-1',
      status: OutboxStatus.PENDING,
      attempts: 0,
    } as any;

    it('successfully claims a PENDING task when CAS succeeds (count === 1)', async () => {
      prisma.invoiceOutbox.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.claimTask(mockTask);

      expect(prisma.invoiceOutbox.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'task-atomic-1',
          status: OutboxStatus.PENDING,
        },
        data: {
          status: OutboxStatus.PROCESSING,
          updatedAt: expect.any(Date),
        },
      });
      expect(result).toEqual({ claimed: true, isRecovery: false });
    });

    it('rejects claim when another worker already claimed the task (count === 0)', async () => {
      prisma.invoiceOutbox.updateMany.mockResolvedValue({ count: 0 });

      const result = await service.claimTask(mockTask);

      expect(result).toEqual({ claimed: false, isRecovery: false });
    });
  });

  describe('claimTask — Stale PROCESSING Recovery (Fix 3)', () => {
    it('claims a stale PROCESSING task older than threshold as a recovery lease', async () => {
      const staleDate = new Date(Date.now() - (STALE_PROCESSING_THRESHOLD_MS + 60000));
      const staleTask = {
        id: 'task-stale-1',
        status: OutboxStatus.PROCESSING,
        attempts: 1,
        updatedAt: staleDate,
      } as any;

      prisma.invoiceOutbox.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.claimTask(staleTask);

      expect(prisma.invoiceOutbox.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'task-stale-1',
          status: OutboxStatus.PROCESSING,
          updatedAt: { lte: expect.any(Date) },
        },
        data: {
          updatedAt: expect.any(Date),
          attempts: { increment: 1 },
          lastError: expect.stringContaining('RECOVERED_FROM_STALE_PROCESSING'),
        },
      });
      expect(result).toEqual({ claimed: true, isRecovery: true });
    });

    it('refuses to claim or steal an active healthy lease (count === 0)', async () => {
      const activeTask = {
        id: 'task-active-1',
        status: OutboxStatus.PROCESSING,
        attempts: 0,
        updatedAt: new Date(), // Active right now
      } as any;

      prisma.invoiceOutbox.updateMany.mockResolvedValue({ count: 0 });

      const result = await service.claimTask(activeTask);

      expect(result).toEqual({ claimed: false, isRecovery: true });
    });

    it('returns claimed: false for non-claimable states (e.g. HELD_FOR_REVIEW, COMPLETED)', async () => {
      const heldTask = {
        id: 'task-held-1',
        status: OutboxStatus.HELD_FOR_REVIEW,
      } as any;

      const result = await service.claimTask(heldTask);
      expect(result).toEqual({ claimed: false, isRecovery: false });
      expect(prisma.invoiceOutbox.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('markCompleted', () => {
    it('atomically updates both Outbox and Payment', async () => {
      prisma.invoiceOutbox.update.mockResolvedValue({ id: 'task-1', status: OutboxStatus.COMPLETED });
      prisma.payment.update.mockResolvedValue({ id: 'pay-123', invoiceNumber: 'TT/26-27/10048' });

      await service.markCompleted('task-1', 'pay-123', 'TT/26-27/10048', 'https://invoice.url');

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.invoiceOutbox.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: expect.objectContaining({ status: OutboxStatus.COMPLETED }),
      });
      expect(prisma.payment.update).toHaveBeenCalledWith({
        where: { id: 'pay-123' },
        data: expect.objectContaining({
          invoiceNumber: 'TT/26-27/10048',
          invoiceUrl: 'https://invoice.url',
          invoiceIssuedAt: expect.any(Date),
        }),
      });
    });
  });

  describe('recordAttemptFailure', () => {
    it('calculates exponential backoff for retries', async () => {
      prisma.invoiceOutbox.update.mockResolvedValue({ id: 'task-1' });

      await service.recordAttemptFailure('task-1', 'Network timeout', 0);

      expect(prisma.invoiceOutbox.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: expect.objectContaining({
          attempts: { increment: 1 },
          lastError: 'Network timeout',
          status: OutboxStatus.PENDING,
          nextAttemptAt: expect.any(Date),
        }),
      });
    });

    it('marks task as FAILED when max attempts are reached', async () => {
      prisma.invoiceOutbox.update.mockResolvedValue({ id: 'task-1' });

      await service.recordAttemptFailure('task-1', 'Permanent error', 4);

      expect(prisma.invoiceOutbox.update).toHaveBeenCalledWith({
        where: { id: 'task-1' },
        data: expect.objectContaining({
          status: OutboxStatus.FAILED,
        }),
      });
    });
  });
});
