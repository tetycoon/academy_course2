import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '2m', target: 50 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.02'],
    otp_send_duration: ['p(95)<2000'],
  },
};

const otpSendTrend = new Trend('otp_send_duration');
const errorRate = new Rate('error_rate');

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';

export default function () {
  const email = `k6-${__VU}-${__ITER}@example.com`;

  const res = http.post(
    `${BASE_URL}/api/auth/request-otp`,
    JSON.stringify({ email }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  check(res, {
    'OTP send status is 201 or 200': (r) => r.status === 200 || r.status === 201,
    'OTP send returns success': (r) => {
      try {
        return r.json()?.success === true;
      } catch {
        return false;
      }
    },
  });

  otpSendTrend.add(res.timings.duration);
  errorRate.add(res.status !== 200 && res.status !== 201);

  sleep(2);
}
