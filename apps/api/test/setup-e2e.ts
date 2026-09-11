// Every value here is a default, not an override: the ports below match a plain
// `docker compose up` on the documented ports, but a developer whose stack is
// mapped elsewhere (or CI) can point the suite at it by exporting the same
// variables. Hard-coding them made the suite unrunnable on any other layout.
function fallback(name: string, value: string): void {
  if (!process.env[name]) {
    process.env[name] = value;
  }
}

process.env.NODE_ENV = 'test';

// Ports match infrastructure/compose/docker-compose.dev.yml, so `pnpm test:e2e`
// works against a plain `docker compose up` with nothing exported. The database
// is a separate `_test` schema on the same server — it is written to and left
// dirty, so it must never point at the development database.
fallback(
  'DATABASE_URL',
  'postgresql://antony:antony123@127.0.0.1:5436/antony_course_platform_test',
);
fallback('REDIS_URL', 'redis://127.0.0.1:6381');
fallback('REDIS_HOST', '127.0.0.1');
fallback('REDIS_PORT', '6381');
fallback('SMTP_HOST', '127.0.0.1');
fallback('SMTP_PORT', '1027');

process.env.API_PORT = '4001';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret';
process.env.JWT_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.RAZORPAY_KEY_ID = 'rzp_test_dummy';
process.env.RAZORPAY_KEY_SECRET = 'dummy-secret';
// Required, not optional: with no webhook secret configured the API refuses
// every webhook outright (fail closed), so leaving this unset made the payment
// webhook tests fail for an environment reason rather than a behavioural one.
// Signature checking itself is stubbed by MockRazorpayService.
process.env.RAZORPAY_WEBHOOK_SECRET = 'dummy-webhook-secret';
