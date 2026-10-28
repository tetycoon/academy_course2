import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';
import {
  RazorpayService,
  TEST_KEY_ID,
  TEST_KEY_SECRET,
} from './razorpay.service';

jest.mock('razorpay', () => {
  return jest.fn().mockImplementation(() => ({
    orders: {
      create: jest.fn().mockResolvedValue({ id: 'order_live_123', status: 'created' }),
      fetchPayments: jest.fn().mockResolvedValue({ items: [{ id: 'pay_live_123' }] }),
    },
    payments: {
      refund: jest.fn().mockResolvedValue({ id: 'rfnd_live_123', status: 'processed' }),
    },
  }));
});

describe('RazorpayService', () => {
  const createService = (env: Record<string, string | undefined>) => {
    const configService = {
      get: jest.fn((key: string, defaultValue?: string) => env[key] ?? defaultValue),
    } as unknown as ConfigService;
    return new RazorpayService(configService);
  };

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Non-production environment (development / test)', () => {
    it('engages simulated test mode when placeholder keys are detected', () => {
      const service = createService({
        NODE_ENV: 'development',
        RAZORPAY_KEY_ID: 'your-razorpay-key-id',
        RAZORPAY_KEY_SECRET: 'your-razorpay-key-secret',
      });

      expect(service.isTestMode()).toBe(true);
      expect(service.getKeyId()).toBe(TEST_KEY_ID);
      expect(Razorpay).toHaveBeenCalledWith({
        key_id: TEST_KEY_ID,
        key_secret: TEST_KEY_SECRET,
      });
    });

    it('engages simulated test mode when keys are empty', () => {
      const service = createService({
        NODE_ENV: 'development',
        RAZORPAY_KEY_ID: '',
        RAZORPAY_KEY_SECRET: '',
      });

      expect(service.isTestMode()).toBe(true);
      expect(service.getKeyId()).toBe(TEST_KEY_ID);
    });

    it('initializes real Razorpay client in test mode when valid rzp_test_ keys are provided', () => {
      const service = createService({
        NODE_ENV: 'development',
        RAZORPAY_KEY_ID: 'rzp_test_AbCdEf12345678',
        RAZORPAY_KEY_SECRET: 'secret_live_like_random_string_24',
      });

      expect(service.isTestMode()).toBe(false);
      expect(service.getKeyId()).toBe('rzp_test_AbCdEf12345678');
      expect(Razorpay).toHaveBeenCalledWith({
        key_id: 'rzp_test_AbCdEf12345678',
        key_secret: 'secret_live_like_random_string_24',
      });
    });

    it('throws when only Key ID is configured without Key Secret', () => {
      expect(() =>
        createService({
          NODE_ENV: 'development',
          RAZORPAY_KEY_ID: 'rzp_test_AbCdEf12345678',
          RAZORPAY_KEY_SECRET: '',
        }),
      ).toThrow('Incomplete credentials. Both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be provided together.');
    });

    it('throws when Key ID has invalid format (not rzp_test_ or rzp_live_)', () => {
      expect(() =>
        createService({
          NODE_ENV: 'development',
          RAZORPAY_KEY_ID: 'invalid_key_prefix_123',
          RAZORPAY_KEY_SECRET: 'secret_value_12345678',
        }),
      ).toThrow('RAZORPAY_KEY_ID must begin with "rzp_test_" or "rzp_live_"');
    });

    it('throws when Key Secret starts with rzp_ (accidental Key ID duplication)', () => {
      expect(() =>
        createService({
          NODE_ENV: 'development',
          RAZORPAY_KEY_ID: 'rzp_test_AbCdEf12345678',
          RAZORPAY_KEY_SECRET: 'rzp_test_AbCdEf12345678',
        }),
      ).toThrow('RAZORPAY_KEY_SECRET cannot start with "rzp_"');
    });
  });

  describe('Production environment', () => {
    it('throws when credentials are missing or placeholder in production', () => {
      expect(() =>
        createService({
          NODE_ENV: 'production',
          RAZORPAY_KEY_ID: '<live-key-id>',
          RAZORPAY_KEY_SECRET: '<live-key-secret>',
        }),
      ).toThrow('Valid RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured in production.');

      expect(() =>
        createService({
          NODE_ENV: 'production',
          RAZORPAY_KEY_ID: '',
          RAZORPAY_KEY_SECRET: '',
        }),
      ).toThrow('Valid RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured in production.');
    });

    it('throws when rzp_test_ credentials are used in production without explicit approval', () => {
      expect(() =>
        createService({
          NODE_ENV: 'production',
          RAZORPAY_KEY_ID: 'rzp_test_AbCdEf12345678',
          RAZORPAY_KEY_SECRET: 'secret_value_12345678',
        }),
      ).toThrow('Test credentials (rzp_test_*) detected in production mode. Live credentials (rzp_live_*) are required.');
    });

    it('allows rzp_test_ in production only when RAZORPAY_ALLOW_TEST_IN_PROD is explicitly true', () => {
      const service = createService({
        NODE_ENV: 'production',
        RAZORPAY_KEY_ID: 'rzp_test_AbCdEf12345678',
        RAZORPAY_KEY_SECRET: 'secret_value_12345678',
        RAZORPAY_ALLOW_TEST_IN_PROD: 'true',
      });

      expect(service.isTestMode()).toBe(false);
      expect(service.getKeyId()).toBe('rzp_test_AbCdEf12345678');
    });

    it('initializes successfully in production with valid rzp_live_ credentials', () => {
      const service = createService({
        NODE_ENV: 'production',
        RAZORPAY_KEY_ID: 'rzp_live_AbCdEf12345678',
        RAZORPAY_KEY_SECRET: 'super_secret_live_key_xyz',
      });

      expect(service.isTestMode()).toBe(false);
      expect(service.getKeyId()).toBe('rzp_live_AbCdEf12345678');
      expect(Razorpay).toHaveBeenCalledWith({
        key_id: 'rzp_live_AbCdEf12345678',
        key_secret: 'super_secret_live_key_xyz',
      });
    });
  });

  describe('Simulated vs Live operation', () => {
    it('creates simulated order when in testMode', async () => {
      const service = createService({
        NODE_ENV: 'development',
      });

      const order = await service.createOrder({ amount: 50000, currency: 'INR' });
      expect(order.id).toMatch(/^order_test_/);
      expect(order.amount).toBe(50000);
      expect(order.currency).toBe('INR');
      expect(order.status).toBe('created');
    });

    it('delegates order creation to Razorpay client when not in testMode', async () => {
      const service = createService({
        NODE_ENV: 'development',
        RAZORPAY_KEY_ID: 'rzp_test_1234567890',
        RAZORPAY_KEY_SECRET: 'valid_secret_123456',
      });

      const order = await service.createOrder({ amount: 50000, currency: 'INR' });
      expect(order.id).toBe('order_live_123');
    });

    it('validates webhook signature as true in simulated testMode', () => {
      const service = createService({
        NODE_ENV: 'development',
      });

      expect(service.validateWebhookSignature('{}', 'any_sig', 'secret')).toBe(true);
    });
  });
});
