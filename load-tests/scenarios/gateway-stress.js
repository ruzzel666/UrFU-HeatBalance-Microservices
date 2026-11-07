import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';
import { getBaseUrl } from '../config/environments.js';
import { getServiceToken, getAuthHeaders } from '../helpers/auth.js';
import { getChamberPayload } from '../helpers/payloads.js';

const RateLimitHits = new Counter('nginx_rate_limit_429_hits');
const ServerErrors = new Rate('server_5xx_errors');

export const options = {
  stages: [
    { duration: '10s', target: 20 },
    { duration: '20s', target: 60 }, // Push beyond 50 req/sec to test Nginx burst limits
    { duration: '15s', target: 80 }, // Stress peak
    { duration: '10s', target: 0 },  // Recovery
  ],
  thresholds: {
    // Under stress, we should have ZERO 5xx crashes (server errors)
    server_5xx_errors: ['rate==0'],
  },
};

export default function () {
  const baseUrl = getBaseUrl();
  const token = getServiceToken(baseUrl);
  const headers = getAuthHeaders(token);
  const payload = JSON.stringify(getChamberPayload(__ITER));

  const res = http.post(`${baseUrl}/api/v1/chamber/calculate`, payload, {
    headers,
    timeout: '5s',
  });

  const is5xx = res.status >= 500;
  ServerErrors.add(is5xx);

  if (res.status === 429) {
    RateLimitHits.add(1);
  }

  check(res, {
    'Gateway responds (200 OK or 429 Rate Limited)': (r) => r.status === 200 || r.status === 429,
    'No 5xx server crashes': (r) => r.status < 500,
  });

  // Rapid requests without long sleep to test burst thresholds
  sleep(0.05);
}
