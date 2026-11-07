import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';
import { getBaseUrl } from '../config/environments.js';
import { getServiceToken, getAuthHeaders } from '../helpers/auth.js';
import {
  getChamberPayload,
  getConveyorPayload,
  getDrumPayload,
  getElectricPayload,
} from '../helpers/payloads.js';

// Custom Metrics
const CalcDuration = new Trend('heatbalance_calc_duration_ms');
const CalcErrors = new Rate('heatbalance_calc_error_rate');
const CalcTotal = new Counter('heatbalance_calc_total_count');

export const options = {
  stages: [
    { duration: '10s', target: 5 },  // Ramp-up to 5 concurrent users
    { duration: '30s', target: 20 }, // Scale to 20 concurrent users
    { duration: '30s', target: 20 }, // Sustain peak load
    { duration: '10s', target: 0 },  // Graceful ramp-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],                // Error rate under 2%
    http_req_duration: ['p(95)<800', 'p(99)<1500'], // 95% under 800ms, 99% under 1500ms
    heatbalance_calc_error_rate: ['rate<0.02'],
    heatbalance_calc_duration_ms: ['p(95)<800'],
  },
};

const FURNACES = [
  { name: 'chamber', path: '/api/v1/chamber/calculate', getPayload: getChamberPayload },
  { name: 'conveyor', path: '/api/v1/conveyor/calculate', getPayload: getConveyorPayload },
  { name: 'drum', path: '/api/v1/drum/calculate', getPayload: getDrumPayload },
  { name: 'electric', path: '/api/v1/electric/calculate', getPayload: getElectricPayload },
];

export default function () {
  const baseUrl = getBaseUrl();
  const token = getServiceToken(baseUrl);
  const headers = getAuthHeaders(token);

  // Pick furnace based on VU and iteration to evenly distribute load
  const index = (__VU + __ITER) % FURNACES.length;
  const furnace = FURNACES[index];
  const payload = JSON.stringify(furnace.getPayload(__ITER));

  const start = Date.now();
  const res = http.post(`${baseUrl}${furnace.path}`, payload, {
    headers,
    tags: { furnace: furnace.name },
  });
  const duration = Date.now() - start;

  CalcDuration.add(duration);
  CalcTotal.add(1);

  const isSuccess = check(res, {
    'calculation status is 200': (r) => r.status === 200,
    'result contains valid numbers': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.totalInputKJPerHour > 0 || body.usefulHeatKJPerHour > 0;
      } catch {
        return false;
      }
    },
  });

  CalcErrors.add(!isSuccess);

  // Think time between 0.3s and 1.2s to simulate real human/worker interactions
  sleep(0.3 + Math.random() * 0.9);
}
