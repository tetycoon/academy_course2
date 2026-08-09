import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

export const options = {
  stages: [
    { duration: '5m', target: 300 },
    { duration: '10m', target: 300 },
    { duration: '5m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<800', 'p(99)<1500'],
    http_req_failed: ['rate<0.01'],
    iterations: ['count>10000'],
  },
};

const courseListTrend = new Trend('course_list_duration');
const errorRate = new Rate('error_rate');

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';

export default function () {
  const pages = ['1', '2', '3', '4', '5'];
  const page = pages[__ITER % pages.length];

  const res = http.get(`${BASE_URL}/api/courses?page=${page}&pageSize=10`);

  check(res, {
    'soak course list status is 200': (r) => r.status === 200,
  });

  courseListTrend.add(res.timings.duration);
  errorRate.add(res.status !== 200);

  sleep(1);
}
