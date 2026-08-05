import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';

@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private readonly client: Razorpay;

  constructor(private configService: ConfigService) {
    const keyId = this.configService.get<string>(
      'RAZORPAY_KEY_ID',
      'dev-razorpay-key',
    );
    const keySecret = this.configService.get<string>(
      'RAZORPAY_KEY_SECRET',
      'dev-razorpay-secret',
    );

    this.client = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }

  getKeyId(): string {
    return this.configService.get<string>('RAZORPAY_KEY_ID', 'dev-razorpay-key');
  }

  async createOrder(params: {
    amount: number;
    currency?: string;
    receipt?: string;
    notes?: Record<string, string | number>;
  }) {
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
    const { items } = await this.client.orders.fetchPayments(orderId);
    return items[0] ?? null;
  }

  async createRefund(paymentId: string, amount?: number) {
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
    return Razorpay.validateWebhookSignature(body, signature, secret);
  }
}
