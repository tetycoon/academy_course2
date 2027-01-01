import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InvoiceOutbox, OutboxStatus } from '@prisma/client';
import { validateAndClassifyBillingState } from './gst-state.validator';

/**
 * Stale processing threshold: 15 minutes (900,000 ms).
 * Worker HTTP requests timeout after 15 seconds (max 5 redirect hops = 75 seconds).
 * A task remaining in PROCESSING for > 15 minutes indicates that the previous worker crashed,
 * died (OOM / pod termination), or encountered an unhandled network partition.
 * 15 minutes is safely 10x the maximum request lifecycle, guaranteeing no active request is interrupted.
 */
export const STALE_PROCESSING_THRESHOLD_MS = 15 * 60 * 1000;

export interface EnqueueInvoiceOutboxParams {
  paymentId: string;
  razorpayPayId: string;
  razorpayOrdId: string;
  customerName: string;
  customerEmail: string;
  customerMobile?: string | null;
  billingState?: string | null;
  customerGstin?: string | null;
  courseTitle: string;
  amount: number | string;
}

export interface ClaimTaskResult {
  claimed: boolean;
  isRecovery: boolean;
}

@Injectable()
export class InvoiceOutboxService {
  private readonly logger = new Logger(InvoiceOutboxService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Atomically enqueues an invoice generation task within an existing Prisma transaction.
   * Explicitly evaluates customer billing state without silent defaults.
   * Missing, invalid, or unverified interstate billing states are routed to HELD_FOR_REVIEW.
   */
  async enqueueTask(
    tx: any,
    params: EnqueueInvoiceOutboxParams,
  ) {
    const classification = validateAndClassifyBillingState(
      params.billingState,
      params.customerGstin,
    );

    let status: OutboxStatus = OutboxStatus.PENDING;
    let lastError: string | null = null;

    if (!classification.isValid) {
      status = OutboxStatus.HELD_FOR_REVIEW;
      lastError = `HELD_FOR_REVIEW: ${classification.reason} (Provided state: '${params.billingState || 'NONE'}')`;
      this.logger.warn(`Invoice outbox held for payment ${params.paymentId}: ${lastError}`);
    } else if (classification.isInterState) {
      // Gate interstate invoices until FunnelsDone IGST Tax ID is verified
      status = OutboxStatus.HELD_FOR_REVIEW;
      lastError = `HELD_FOR_REVIEW: INTERSTATE_INVOICE_GATED - Interstate supply for state '${classification.stateName}' (${classification.stateCode}) held for accountant review pending verified IGST configuration.`;
      this.logger.warn(`Invoice outbox held for payment ${params.paymentId}: ${lastError}`);
    }

    return tx.invoiceOutbox.upsert({
      where: { paymentId: params.paymentId },
      create: {
        paymentId: params.paymentId,
        razorpayPayId: params.razorpayPayId,
        razorpayOrdId: params.razorpayOrdId,
        customerName: params.customerName,
        customerEmail: params.customerEmail,
        customerMobile: params.customerMobile,
        billingState: classification.stateName || params.billingState || null,
        customerGstin: params.customerGstin,
        courseTitle: params.courseTitle,
        amount: params.amount,
        status,
        lastError,
      },
      update: {}, // Idempotent: Never overwrite or re-enqueue an existing task
    });
  }

  /**
   * Fetches candidate tasks that are due for processing:
   * 1. PENDING tasks where nextAttemptAt <= now
   * 2. Stale PROCESSING tasks where updatedAt <= staleThreshold (crashed worker recovery)
   * Tasks in HELD_FOR_REVIEW, COMPLETED, or FAILED are strictly excluded.
   */
  async fetchDueTasks(limit = 10): Promise<InvoiceOutbox[]> {
    const now = new Date();
    const staleThreshold = new Date(now.getTime() - STALE_PROCESSING_THRESHOLD_MS);

    return this.prisma.invoiceOutbox.findMany({
      where: {
        OR: [
          {
            status: OutboxStatus.PENDING,
            nextAttemptAt: { lte: now },
          },
          {
            status: OutboxStatus.PROCESSING,
            updatedAt: { lte: staleThreshold },
          },
        ],
      },
      take: limit,
      orderBy: { nextAttemptAt: 'asc' },
    });
  }

  /**
   * Atomically claims an outbox task for execution using compare-and-swap (CAS).
   * Ensures that in a multi-instance deployment, only ONE worker can claim and dispatch the task.
   * 
   * Case 1: Fresh PENDING task -> transitions to PROCESSING atomically.
   * Case 2: Stale PROCESSING task (crash recovery) -> safely renews the lease only if updatedAt <= staleThreshold,
   *         incrementing attempts to track recovery without stealing active healthy leases.
   */
  async claimTask(task: InvoiceOutbox): Promise<ClaimTaskResult> {
    const now = new Date();

    if (task.status === OutboxStatus.PENDING) {
      const result = await this.prisma.invoiceOutbox.updateMany({
        where: {
          id: task.id,
          status: OutboxStatus.PENDING,
        },
        data: {
          status: OutboxStatus.PROCESSING,
          updatedAt: now,
        },
      });
      return { claimed: result.count > 0, isRecovery: false };
    }

    if (task.status === OutboxStatus.PROCESSING) {
      const staleThreshold = new Date(now.getTime() - STALE_PROCESSING_THRESHOLD_MS);
      const result = await this.prisma.invoiceOutbox.updateMany({
        where: {
          id: task.id,
          status: OutboxStatus.PROCESSING,
          updatedAt: { lte: staleThreshold },
        },
        data: {
          updatedAt: now, // Extend lease
          attempts: { increment: 1 },
          lastError: 'RECOVERED_FROM_STALE_PROCESSING: Leased task recovered after previous worker timeout/crash.',
        },
      });
      return { claimed: result.count > 0, isRecovery: true };
    }

    return { claimed: false, isRecovery: false };
  }

  /**
   * Direct/legacy helper: marks a pending task as actively being processed via atomic CAS
   */
  async markProcessing(id: string) {
    return this.prisma.invoiceOutbox.updateMany({
      where: {
        id,
        status: OutboxStatus.PENDING,
      },
      data: {
        status: OutboxStatus.PROCESSING,
        updatedAt: new Date(),
      },
    });
  }

  /**
   * Marks a task as completed and stores the allocated invoice number on both Outbox and Payment
   */
  async markCompleted(
    id: string,
    paymentId: string,
    invoiceNumber: string,
    invoiceUrl?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.invoiceOutbox.update({
        where: { id },
        data: {
          status: OutboxStatus.COMPLETED,
          updatedAt: now,
        },
      });

      await tx.payment.update({
        where: { id: paymentId },
        data: {
          invoiceNumber,
          invoiceUrl: invoiceUrl || null,
          invoiceIssuedAt: now,
        },
      });

      this.logger.log(`Invoice ${invoiceNumber} successfully reconciled for payment ${paymentId}`);
    });
  }

  /**
   * Marks task failure with exponential backoff retry (1m, 5m, 15m, 1h, 6h)
   */
  async recordAttemptFailure(id: string, errorMsg: string, currentAttempts: number) {
    const maxAttempts = 5;
    const backoffMinutes = [1, 5, 15, 60, 360];
    const isExhausted = currentAttempts + 1 >= maxAttempts;
    const delayMinutes = backoffMinutes[Math.min(currentAttempts, backoffMinutes.length - 1)];
    const nextAttempt = new Date(Date.now() + delayMinutes * 60 * 1000);

    return this.prisma.invoiceOutbox.update({
      where: { id },
      data: {
        attempts: { increment: 1 },
        lastError: String(errorMsg || 'Unknown error').slice(0, 1000),
        status: isExhausted ? OutboxStatus.FAILED : OutboxStatus.PENDING,
        nextAttemptAt: nextAttempt,
      },
    });
  }
}
