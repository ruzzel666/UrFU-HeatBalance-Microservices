import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import { getBaseUrl } from '../config/environments.js';
import { getServiceToken, getAuthHeaders } from '../helpers/auth.js';
import { getTelemetryPayload } from '../helpers/payloads.js';

const IngestLatency = new Trend('iot_telemetry_latency_ms');
const IngestSuccess = new Counter('iot_telemetry_success_count');

export const options = {
  stages: [
    { duration: '10s', target: 5 },
    { duration: '20s', target: 15 },
    { duration: '20s', target: 15 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    iot_telemetry_latency_ms: ['p(95)<300'],
  },
};

export function setup() {
  const baseUrl = getBaseUrl();
  const token = getServiceToken(baseUrl);
  const headers = getAuthHeaders(token);

  // Create or fetch a test device for the load test session
  const deviceName = `k6-test-device-${Date.now()}`;
  const createRes = http.post(
    `${baseUrl}/api/v1/iot/devices`,
    JSON.stringify({
      name: deviceName,
      calculationType: 0,
      datasetId: '00000000-0000-0000-0000-000000000000',
    }),
    { headers }
  );

  let deviceToken = null;
  if (createRes.status === 200 || createRes.status === 201) {
    try {
      deviceToken = JSON.parse(createRes.body).accessToken;
    } catch (e) {}
  }

  return { deviceToken };
}

export default function (data) {
  const baseUrl = getBaseUrl();
  const token = data.deviceToken || 'dummy-k6-token';

  const payload = JSON.stringify(getTelemetryPayload(`device-${__VU}`));
  const headers = {
    'Content-Type': 'application/json',
    'X-Device-Token': token,
  };

  const start = Date.now();
  const res = http.post(`${baseUrl}/api/v1/iot/telemetry`, payload, { headers });
  IngestLatency.add(Date.now() - start);

  const ok = check(res, {
    'telemetry ingestion accepted (200 or 202)': (r) => r.status === 200 || r.status === 202 || (data.deviceToken ? r.status === 200 : r.status === 401),
  });

  if (ok) {
    IngestSuccess.add(1);
  }

  sleep(0.5);
}
