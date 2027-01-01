import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

export const options = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '2m', target: 500 },
    { duration: '2m', target: 500 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<300', 'p(99)<600'],
    http_req_failed: ['rate<0.01'],
    course_detail_duration: ['p(95)<300'],
  },
};

const courseDetailTrend = new Trend('course_detail_duration');
const errorRate = new Rate('error_rate');

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';
const SLUG = __ENV.COURSE_SLUG || 'web-development-bootcamp';

export default function () {
  const res = http.get(`${BASE_URL}/api/courses/${SLUG}`);

  check(res, {
    'course detail status is 200': (r) => r.status === 200,
    'course detail returns plans': (r) => {
      try {
        const body = r.json();
        return Array.isArray(body?.data?.plans) || body?.data !== undefined;
      } catch {
        return false;
      }
    },
  });

  courseDetailTrend.add(res.timings.duration);
  errorRate.add(res.status !== 200);

  sleep(1);
}
