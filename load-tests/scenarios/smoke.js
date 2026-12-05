import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { getBaseUrl } from '../config/environments.js';
import { getServiceToken, getAuthHeaders } from '../helpers/auth.js';
import {
  getChamberPayload,
  getConveyorPayload,
  getDrumPayload,
  getElectricPayload,
} from '../helpers/payloads.js';

export const options = {
  vus: 2,
  duration: '20s',
  thresholds: {
    http_req_failed: ['rate<0.01'], // < 1% errors
    http_req_duration: ['p(95)<1000'], // 95% of requests below 1000ms (resilient to container cold starts/JIT)
  },
};

export default function () {
  const baseUrl = getBaseUrl();
  const token = getServiceToken(baseUrl);
  const headers = getAuthHeaders(token);

  group('01. Health & Token', () => {
    check(token, {
      'JWT token is valid': (t) => t !== null && t.length > 20,
    });
  });

  group('02. Chamber Kiln Calculation', () => {
    const payload = JSON.stringify(getChamberPayload(1));
    const res = http.post(`${baseUrl}/api/v1/chamber/calculate`, payload, { headers });
    check(res, {
      'chamber: status 200': (r) => r.status === 200,
      'chamber: total input > 0': (r) => {
        try {
          return JSON.parse(r.body).totalInputKJPerHour > 0;
        } catch {
          return false;
        }
      },
    });
  });

  group('03. Conveyor Kiln Calculation', () => {
    const payload = JSON.stringify(getConveyorPayload(1));
    const res = http.post(`${baseUrl}/api/v1/conveyor/calculate`, payload, { headers });
    check(res, {
      'conveyor: status 200': (r) => r.status === 200,
      'conveyor: useful heat > 0': (r) => {
        try {
          return JSON.parse(r.body).usefulHeatKJPerHour > 0;
        } catch {
          return false;
        }
      },
    });
  });

  group('04. Electric Kiln Calculation', () => {
    const payload = JSON.stringify(getElectricPayload(1));
    const res = http.post(`${baseUrl}/api/v1/electric/calculate`, payload, { headers });
    check(res, {
      'electric: status 200': (r) => r.status === 200,
      'electric: losses > 0': (r) => {
        try {
          return JSON.parse(r.body).lossesKJPerHour > 0;
        } catch {
          return false;
        }
      },
    });
  });

  group('05. Drum Dryer Calculation', () => {
    const payload = JSON.stringify(getDrumPayload(1));
    const res = http.post(`${baseUrl}/api/v1/drum/calculate`, payload, { headers });
    check(res, {
      'drum: status 200': (r) => r.status === 200,
      'drum: total input > 0': (r) => {
        try {
          return JSON.parse(r.body).totalInputKJPerHour > 0;
        } catch {
          return false;
        }
      },
    });
  });

  group('06. Datasets Catalog', () => {
    const res = http.get(`${baseUrl}/api/v1/datasets`, { headers });
    check(res, {
      'datasets: status 200': (r) => r.status === 200,
    });
  });

  group('07. Expert System Metadata', () => {
    const res = http.get(`${baseUrl}/api/v1/expert/metadata`, { headers });
    check(res, {
      'expert: status 200': (r) => r.status === 200,
    });
  });

  sleep(1);
}
