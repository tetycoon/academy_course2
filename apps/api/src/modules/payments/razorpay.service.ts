import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';

export const TEST_KEY_ID = 'rzp_test_dummy';
export const TEST_KEY_SECRET = 'dev-razorpay-secret';

@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private readonly client: Razorpay;
  private readonly testMode: boolean;

  constructor(private configService: ConfigService) {
    const rawKeyId = this.configService.get<string>('RAZORPAY_KEY_ID', '').trim();
    const rawKeySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET', '').trim();
    const nodeEnv = (this.configService.get<string>('NODE_ENV') ?? 'development').toLowerCase();

    const { testMode, effectiveKeyId, effectiveKeySecret } = this.validateConfiguration(
      rawKeyId,
      rawKeySecret,
      nodeEnv,
    );

    this.testMode = testMode;

    if (this.testMode) {
      this.logger.warn(
        'Razorpay running in TEST MODE (placeholder keys detected) — payments are simulated locally.',
      );
    } else {
      this.validateWebhookConfiguration(rawKeyId, rawKeySecret);
      this.logger.log(
        `Razorpay initialized successfully (${rawKeyId.startsWith('rzp_test_') ? 'Test' : 'Live'} mode, Key ID: ${rawKeyId.slice(0, 8)}...)`,
      );
    }

    this.client = new Razorpay({
      key_id: effectiveKeyId,
      key_secret: effectiveKeySecret,
    });
  }

  private validateConfiguration(
    keyId: string,
    keySecret: string,
    nodeEnv: string,
  ): { testMode: boolean; effectiveKeyId: string; effectiveKeySecret: string } {
    const isPlaceholderId =
      !keyId ||
      keyId === TEST_KEY_ID ||
      keyId.startsWith('dev-') ||
      keyId.startsWith('your-') ||
      keyId === '<razorpay-key-id>' ||
      keyId === '<live-key-id>';

    const isPlaceholderSecret =
      !keySecret ||
      keySecret === TEST_KEY_SECRET ||
      keySecret.startsWith('dev-') ||
      keySecret.startsWith('your-') ||
      keySecret === '<razorpay-key-secret>' ||
      keySecret === '<live-key-secret>' ||
      keySecret === 'dummy-secret';

    const isProduction = nodeEnv === 'production';

    // 1. In Production: missing or placeholder credentials must fail fast with a clear error
    if (isProduction) {
      if (isPlaceholderId || isPlaceholderSecret) {
        throw new Error(
          'Razorpay configuration error: Valid RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured in production.',
        );
      }

      if (keySecret.startsWith('rzp_')) {
        throw new Error(
          'Razorpay configuration error: RAZORPAY_KEY_SECRET cannot start with "rzp_". Ensure the Key Secret was not set to the Key ID.',
        );
      }

      if (keyId.startsWith('rzp_test_')) {
        const allowTestInProd =
          this.configService.get<string>('RAZORPAY_ALLOW_TEST_IN_PROD') === 'true';
        if (!allowTestInProd) {
          throw new Error(
            'Razorpay configuration error: Test credentials (rzp_test_*) detected in production mode. Live credentials (rzp_live_*) are required.',
          );
        }
      } else if (!keyId.startsWith('rzp_live_')) {
        throw new Error(
          'Razorpay configuration error: RAZORPAY_KEY_ID in production must begin with "rzp_live_" (or "rzp_test_" with explicit approval).',
        );
      }

      return {
        testMode: false,
        effectiveKeyId: keyId,
        effectiveKeySecret: keySecret,
      };
    }

    // 2. In Non-Production (development / test)
    // If both are placeholder or empty, safely engage simulated test mode
    if (isPlaceholderId && isPlaceholderSecret) {
      return {
        testMode: true,
        effectiveKeyId: TEST_KEY_ID,
        effectiveKeySecret: TEST_KEY_SECRET,
      };
    }

    // If one is real and the other is placeholder/missing, fail fast rather than silently falling back
    if (isPlaceholderId !== isPlaceholderSecret) {
      throw new Error(
        'Razorpay configuration error: Incomplete credentials. Both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be provided together.',
      );
    }

    // Both are non-placeholder: validate format
    if (keySecret.startsWith('rzp_')) {
      throw new Error(
        'Razorpay configuration error: RAZORPAY_KEY_SECRET cannot start with "rzp_". Ensure the Key Secret was not set to the Key ID.',
      );
    }

    if (!keyId.startsWith('rzp_test_') && !keyId.startsWith('rzp_live_')) {
      throw new Error(
        'Razorpay configuration error: RAZORPAY_KEY_ID must begin with "rzp_test_" or "rzp_live_".',
      );
    }

    return {
      testMode: false,
      effectiveKeyId: keyId,
      effectiveKeySecret: keySecret,
    };
  }

  private validateWebhookConfiguration(keyId: string, keySecret: string): void {
    const webhookSecret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (webhookSecret) {
      if (webhookSecret === keyId || webhookSecret === keySecret) {
        this.logger.warn(
          'RAZORPAY_WEBHOOK_SECRET matches API Key ID or Key Secret. Webhook secrets are separate tokens generated in the Razorpay Webhooks dashboard.',
        );
      }
    }
  }

  isTestMode(): boolean {
    return this.testMode;
  }

  getKeyId(): string {
    return this.testMode
      ? TEST_KEY_ID
      : this.configService.get<string>('RAZORPAY_KEY_ID', '');
  }

  async createOrder(params: {
    amount: number;
    currency?: string;
    receipt?: string;
    notes?: Record<string, string | number>;
  }) {
    if (this.testMode) {
      const order = {
        id: `order_test_${Date.now()}`,
        amount: params.amount,
        currency: params.currency ?? 'INR',
        receipt: params.receipt,
        status: 'created',
      };
      this.logger.log(`[TEST MODE] Razorpay order created: ${order.id}`);
      return order;
    }

    try {
      return await this.client.orders.create({
        amount: params.amount,
        currency: params.currency ?? 'INR',
        receipt: params.receipt,
        notes: params.notes,
      });
    } catch (error) {
      this.logger.error(
        `Razorpay order creation failed: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async fetchPayment(orderId: string) {
    if (this.testMode) {
      return { id: `pay_test_${Date.now()}`, status: 'captured' };
    }

    const { items } = await this.client.orders.fetchPayments(orderId);
    return items[0] ?? null;
  }

  async createRefund(paymentId: string, amount?: number) {
    if (this.testMode) {
      return {
        id: `refund_test_${Date.now()}`,
        payment_id: paymentId,
        status: 'processed',
      };
    }

    try {
      return await this.client.payments.refund(paymentId, {
        ...(amount ? { amount } : {}),
      });
    } catch (error) {
      this.logger.error(
        `Razorpay refund failed: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  validateWebhookSignature(
    body: string,
    signature: string,
    secret: string,
  ): boolean {
    if (this.testMode) {
      return true;
    }
    return Razorpay.validateWebhookSignature(body, signature, secret);
  }
}
