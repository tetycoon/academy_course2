import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

export const options = {
  stages: [
    { duration: '1m', target: 100 },
    { duration: '2m', target: 500 },
    { duration: '3m', target: 500 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<900'],
    http_req_failed: ['rate<0.01'],
    course_list_duration: ['p(95)<500'],
  },
};

const courseListTrend = new Trend('course_list_duration');
const errorRate = new Rate('error_rate');

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';

export default function () {
  const res = http.get(`${BASE_URL}/api/courses?page=1&pageSize=10`);

  check(res, {
    'course list status is 200': (r) => r.status === 200,
    'course list body is valid JSON': (r) => {
      try {
        return r.json() !== null;
      } catch {
        return false;
      }
    },
  });

  courseListTrend.add(res.timings.duration);
  errorRate.add(res.status !== 200);

  sleep(1);
}
