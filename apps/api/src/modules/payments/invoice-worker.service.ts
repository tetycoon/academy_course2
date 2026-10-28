import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { InvoiceOutbox, OutboxStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { InvoiceOutboxService } from './invoice-outbox.service';

export const KNOWN_PRODUCTION_GAS_URLS = [
  'AKfycbwl1WKBrQxxMRbz7aj6GBUNbmR4ePHshhrBwcNjhxorIayQpMTmHaHHT_MvTroQ-ZrFbA', // Academy prod
  'AKfycbwGaOKJYsQiHuhueRVy_iosxeKKO1qPj748jnUqkfwnmYmvgxWdkHiXB4cON6wF4iXnaA', // AI BGM prod
  'AKfycbwP2rffwhgGYQjJFlfxYU4XHt-jFbUlWtYPAJOZcxIO--yvw2NTlnLvJDHHh4_giLq7', // Claude Masterclass prod
  'AKfycbzF4e05xth7Kdzx8gJKXI-vqPgKUSacLE8aGRT8hvg-7B75qvQw_gYwmRacsq3cNIsD', // Consulting prod
  'AKfycbzuTE9PUoTneN4PF0TKhHwrDXZEfSo-92Ly10dHFd8pGsY1DzjmBa6A5A3aTCRSd6TpFQ', // Professionals prod
];

export interface AppsScriptInvoiceResponse {
  success: boolean;
  status?: number;
  invoiceNumber?: string;
  invoiceUrl?: string;
  invoice?: {
    verified?: boolean;
    status?: string;
    paymentId?: string;
    orderId?: string;
    invoiceNumber?: string;
    invoiceUrl?: string;
    invoiceDate?: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    courseName?: string;
    totalAmountPaid?: number;
  };
  alreadyProcessed?: boolean;
  verified?: boolean;
  error?: string;
}

export type HttpTransportFn = (url: string, payload: any) => Promise<AppsScriptInvoiceResponse>;

/**
 * Generates an HMAC-SHA256 authenticated access token for Apps Script getVerifiedInvoice.
 * Format: `<expiryMs>.<signature>`
 * Signature canonical message: `cleanPayId|cleanOrdId|expiryMs`
 * Default expiry window: 5 minutes (300,000 ms).
 */
export function generateInvoiceAccessToken(
  paymentId: string,
  orderId: string,
  secret: string,
  expiryMs?: number,
): string {
  const cleanPayId = String(paymentId || '').trim();
  const cleanOrdId = String(orderId || '').trim();
  const exp = expiryMs ?? (Date.now() + 5 * 60 * 1000);
  const signature = createHmac('sha256', secret)
    .update(`${cleanPayId}|${cleanOrdId}|${exp}`)
    .digest('hex');
  return `${exp}.${signature}`;
}

/**
 * Validates an HMAC-SHA256 authenticated access token against Apps Script getVerifiedInvoice rules.
 */
export function verifyInvoiceAccessToken(
  token: string,
  paymentId: string,
  orderId: string,
  secret: string,
): { valid: boolean; error?: string } {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, error: 'MALFORMED_TOKEN' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, error: 'MALFORMED_TOKEN' };
  }
  const exp = parseInt(parts[0], 10);
  const providedSig = parts[1].trim().toLowerCase();
  const now = Date.now();
  if (isNaN(exp) || now > exp) {
    return { valid: false, error: 'EXPIRED_TOKEN' };
  }
  const cleanPayId = String(paymentId || '').trim();
  const cleanOrdId = String(orderId || '').trim();
  if (!/^pay_[A-Za-z0-9_]+$/.test(cleanPayId) || !/^order_[A-Za-z0-9_]+$/.test(cleanOrdId)) {
    return { valid: false, error: 'INVALID_IDENTIFIERS' };
  }
  const expectedSig = createHmac('sha256', secret)
    .update(`${cleanPayId}|${cleanOrdId}|${exp}`)
    .digest('hex');

  const bufProvided = Buffer.from(providedSig);
  const bufExpected = Buffer.from(expectedSig);
  if (bufProvided.length !== bufExpected.length || !timingSafeEqual(bufProvided, bufExpected)) {
    return { valid: false, error: 'INVALID_SIGNATURE' };
  }
  return { valid: true };
}

@Injectable()
export class InvoiceWorkerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(InvoiceWorkerService.name);
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;
  private customTransport: HttpTransportFn | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly outboxService: InvoiceOutboxService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * For testing: allows injecting a custom mock transport without live network requests
   */
  setTransport(transport: HttpTransportFn | null) {
    this.customTransport = transport;
  }

  async onApplicationBootstrap() {
    const isEnabled = this.configService.get('INVOICE_WORKER_ENABLED');
    if (isEnabled === 'false' || isEnabled === false) {
      this.logger.warn('Academy Invoice Background Worker is DISABLED via INVOICE_WORKER_ENABLED=false.');
      return;
    }

    this.logger.log('Starting Academy Invoice Background Worker...');
    // Immediate startup pass to discover and resume pending outbox rows after restart
    await this.processDueTasks();

    // Start background polling loop (every 30 seconds)
    const intervalMs = Number(this.configService.get('INVOICE_WORKER_POLL_INTERVAL_MS')) || 30000;
    this.timer = setInterval(() => {
      this.processDueTasks().catch((err) => {
        this.logger.error(`Error in scheduled invoice worker loop: ${err.message}`);
      });
    }, intervalMs);
  }

  onApplicationShutdown() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.logger.log('Stopped Academy Invoice Background Worker.');
    }
  }

  /**
   * Discovers and processes all due pending and stale processing outbox tasks.
   * Employs atomic conditional claiming (CAS) so that competing worker instances
   * in a multi-pod cluster never claim or dispatch the same task.
   */
  async processDueTasks(batchSize = 10): Promise<number> {
    const isEnabled = this.configService.get('INVOICE_WORKER_ENABLED');
    if (isEnabled === 'false' || isEnabled === false) {
      return 0;
    }

    if (this.isProcessing) return 0;
    this.isProcessing = true;

    try {
      const dueTasks = await this.outboxService.fetchDueTasks(batchSize);
      if (dueTasks.length === 0) return 0;

      this.logger.log(`Discovered ${dueTasks.length} eligible invoice outbox task(s)`);

      let processedCount = 0;
      for (const task of dueTasks) {
        if (task.status === OutboxStatus.HELD_FOR_REVIEW) {
          continue;
        }

        // Atomic compare-and-swap claim (Fix 2 & Fix 3)
        const claim = await this.outboxService.claimTask(task);
        if (!claim.claimed) {
          this.logger.debug(
            `Task ${task.id} could not be claimed (already claimed by another worker or not eligible); skipping.`,
          );
          continue;
        }

        // Only the worker instance that won the atomic claim executes the task
        await this.processSingleTask(task, claim.isRecovery);
        processedCount++;
      }

      return processedCount;
    } catch (err) {
      this.logger.error(`Error in processDueTasks: ${(err as Error).message}`);
      return 0;
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Processes a single claimed outbox task with pre-retry reconciliation and timeout protection.
   * If isRecovery is true or attempts > 0, performs pre-retry reconciliation to verify whether
   * an invoice was already issued by Apps Script before issuing a dispatch.
   */
  async processSingleTask(task: InvoiceOutbox, isRecovery = false): Promise<void> {
    if (task.status === OutboxStatus.HELD_FOR_REVIEW) {
      this.logger.warn(`Task ${task.id} is held for review; skipping invoice generation.`);
      return;
    }

    try {
      const endpoint = this.resolveAndValidateEndpoint();
      const invoiceTokenSecret = this.resolveInvoiceTokenSecret();
      const webhookProxySecret = this.resolveWebhookProxySecret();

      // Pre-retry reconciliation: check provider before dispatching to prevent duplicate invoices
      if (task.attempts > 0 || isRecovery) {
        this.logger.log(
          `Task ${task.id} is on retry/recovery (attempts=${task.attempts}, isRecovery=${isRecovery}); executing pre-retry reconciliation...`,
        );
        const reconResult = await this.queryExistingInvoice(endpoint, invoiceTokenSecret, task);

        const existingInvNumber =
          reconResult?.invoiceNumber ||
          (reconResult as any)?.invoice?.invoiceNumber ||
          (reconResult as any)?.invoice?.invoiceNo;
        const existingInvUrl =
          reconResult?.invoiceUrl ||
          (reconResult as any)?.invoice?.invoiceUrl;

        if (reconResult && reconResult.verified && existingInvNumber) {
          this.logger.log(
            `Reconciliation found existing invoice ${existingInvNumber} for payment ${task.paymentId}`,
          );
          await this.outboxService.markCompleted(
            task.id,
            task.paymentId,
            existingInvNumber,
            existingInvUrl,
          );
          return;
        }

        // If reconciliation query threw an error or network was unreachable, back off to avoid duplicate creation
        if (reconResult === null) {
          throw new Error(
            'RECONCILIATION_UNREACHABLE: Failed to query existing invoice status from provider. Backing off to prevent duplicate creation.',
          );
        }
      }

      // Dispatch invoice creation to Apps Script
      const response = await this.dispatchInvoiceCreation(endpoint, webhookProxySecret, task);

      const invoiceNumber =
        response.invoiceNumber || (response as any).invoice?.invoiceNumber;
      const invoiceUrl =
        response.invoiceUrl || (response as any).invoice?.invoiceUrl;

      if (response.success && invoiceNumber) {
        await this.outboxService.markCompleted(
          task.id,
          task.paymentId,
          invoiceNumber,
          invoiceUrl,
        );
        this.logger.log(`Invoice ${invoiceNumber} generated and recorded for task ${task.id}`);
      } else {
        const errorMsg = response.error || 'APPS_SCRIPT_INVOICE_FAILED';
        await this.outboxService.recordAttemptFailure(task.id, errorMsg, task.attempts);
      }
    } catch (err) {
      const errorMsg = (err as Error).message || 'UNKNOWN_WORKER_ERROR';
      this.logger.error(`Failed processing invoice outbox task ${task.id}: ${errorMsg}`);
      await this.outboxService.recordAttemptFailure(task.id, errorMsg, task.attempts);
    }
  }

  /**
   * Validates and derives the Apps Script endpoint with strict staging isolation
   */
  resolveAndValidateEndpoint(): string {
    const url =
      this.configService.get<string>('APPS_SCRIPT_INVOICE_URL') ||
      this.configService.get<string>('APPS_SCRIPT_URL_ACADEMY') ||
      'https://script.google.com/macros/s/AKfycb_staging_mock_worker_endpoint/exec';

    const env = (this.configService.get<string>('NODE_ENV') || 'development').toLowerCase();

    // Staging isolation: reject production Apps Script endpoints in staging / dev / test
    if (env !== 'production') {
      for (const prodKey of KNOWN_PRODUCTION_GAS_URLS) {
        if (url.includes(prodKey)) {
          throw new Error(
            `PRODUCTION_APPS_SCRIPT_REJECTED: Refusing to dispatch invoice request to production Apps Script endpoint from ${env} environment.`,
          );
        }
      }
    }

    return url;
  }

  /**
   * Resolves dedicated INVOICE_TOKEN_SECRET for invoice access tokens
   */
  resolveInvoiceTokenSecret(): string {
    return (
      this.configService.get<string>('INVOICE_TOKEN_SECRET') ||
      this.configService.get<string>('WEBHOOK_PROXY_SECRET') ||
      'default_local_test_secret_32_characters_long'
    );
  }

  /**
   * Resolves WEBHOOK_PROXY_SECRET for direct invoice creation requests
   */
  resolveWebhookProxySecret(): string {
    return (
      this.configService.get<string>('WEBHOOK_PROXY_SECRET') ||
      this.configService.get<string>('INVOICE_TOKEN_SECRET') ||
      'default_local_test_secret_32_characters_long'
    );
  }

  /**
   * Backward-compatible alias for existing callers
   */
  resolveWorkerSecret(): string {
    return this.resolveWebhookProxySecret();
  }

  /**
   * Pre-retry reconciliation query against Apps Script getVerifiedInvoice.
   * Generates a canonical, HMAC-SHA256 authenticated token matching Apps Script's
   * getVerifiedInvoiceRecord contract: `<expiryMs>.<hmacSignature>`.
   */
  async queryExistingInvoice(
    endpoint: string,
    secret: string,
    task: InvoiceOutbox,
  ): Promise<AppsScriptInvoiceResponse | null> {
    const cleanPayId = String(task.razorpayPayId || '').trim();
    const cleanOrdId = String(task.razorpayOrdId || '').trim();
    const token = generateInvoiceAccessToken(cleanPayId, cleanOrdId, secret);

    const queryPayload = {
      action: 'getVerifiedInvoice',
      paymentId: cleanPayId,
      orderId: cleanOrdId,
      token,
      email: task.customerEmail,
    };

    try {
      return await this.callTransport(endpoint, queryPayload);
    } catch (e) {
      this.logger.warn(`Pre-retry reconciliation check query failed: ${(e as Error).message}`);
      return null;
    }
  }

  /**
   * Sends verified invoice creation request to Apps Script
   */
  async dispatchInvoiceCreation(
    endpoint: string,
    secret: string,
    task: InvoiceOutbox,
  ): Promise<AppsScriptInvoiceResponse> {
    const timestamp = Date.now();
    const cleanPayId = String(task.razorpayPayId || '').trim();
    const cleanOrdId = String(task.razorpayOrdId || '').trim();
    const amountStr = String(task.amount);

    const payload = {
      action: 'createVerifiedInvoice',
      paymentId: cleanPayId,
      orderId: cleanOrdId,
      customerName: task.customerName,
      customerEmail: task.customerEmail,
      customerMobile: task.customerMobile,
      billingState: task.billingState,
      customerGstin: task.customerGstin,
      courseTitle: task.courseTitle,
      amount: Number(task.amount),
      timestamp,
      signature: createHmac('sha256', secret)
        .update(`invoice|${cleanPayId}|${cleanOrdId}|${amountStr}|${timestamp}`)
        .digest('hex'),
    };

    return this.callTransport(endpoint, payload);
  }

  private async callTransport(endpoint: string, payload: any): Promise<AppsScriptInvoiceResponse> {
    if (this.customTransport) {
      return this.customTransport(endpoint, payload);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`APPS_SCRIPT_HTTP_ERROR: Received HTTP ${res.status}`);
      }

      return (await res.json()) as AppsScriptInvoiceResponse;
    } finally {
      clearTimeout(timeout);
    }
  }
}
