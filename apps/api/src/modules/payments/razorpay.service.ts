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
    const keyId = this.configService.get<string>('RAZORPAY_KEY_ID', '');
    const keySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET', '');

    const hasPlaceholderKeys =
      !keyId ||
      !keySecret ||
      keyId.startsWith('dev-') ||
      keyId.startsWith('your-') ||
      keySecret.startsWith('dev-') ||
      keySecret.startsWith('your-');
    this.testMode =
      this.configService.get<string>('NODE_ENV') !== 'production' &&
      hasPlaceholderKeys;

    if (this.testMode) {
      this.logger.warn(
        'Razorpay running in TEST MODE (placeholder keys detected) — payments are simulated locally.',
      );
    }

    this.client = new Razorpay({
      key_id: this.testMode ? TEST_KEY_ID : keyId,
      key_secret: this.testMode ? TEST_KEY_SECRET : keySecret,
    });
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
