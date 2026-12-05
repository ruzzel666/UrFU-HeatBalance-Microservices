import http from 'k6/http';
import { check } from 'k6';
import { getBaseUrl, getRunServiceSecret } from '../config/environments.js';

let cachedToken = null;
let tokenExpiry = 0;

/**
 * Retrieves a machine-to-machine JWT Bearer token using OpenIddict client_credentials grant.
 * This is non-interactive, reliable for automated load tests and CI/CD pipelines.
 *
 * @param {string} [baseUrl] - Base URL (default from env)
 * @param {string} [clientId='heatbalance-run-service']
 * @param {string} [clientSecret] - Run service secret
 * @param {string} [scope='datasets:read conveyor:calculate chamber:calculate electric:calculate drum:calculate']
 * @returns {string|null} access_token
 */
export function getServiceToken(
  baseUrl = getBaseUrl(),
  clientId = 'heatbalance-run-service',
  clientSecret = getRunServiceSecret(),
  scope = 'datasets:read conveyor:calculate chamber:calculate electric:calculate drum:calculate expert:read'
) {
  const now = Date.now();
  if (cachedToken && tokenExpiry > now + 60000) {
    return cachedToken;
  }

  // Token endpoint can be accessed via /connect/token directly on auth or through Gateway
  const tokenUrl = `${baseUrl}/connect/token`;

  const payload = {
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
    scope: scope,
  };

  const params = {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    timeout: '10s',
  };

  const res = http.post(tokenUrl, payload, params);

  const ok = check(res, {
    'Auth token acquired successfully (200)': (r) => r.status === 200,
    'Response contains access_token': (r) => {
      try {
        const body = JSON.parse(r.body);
        return typeof body.access_token === 'string' && body.access_token.length > 20;
      } catch (e) {
        return false;
      }
    },
  });

  if (!ok) {
    console.error(`Failed to acquire token from ${tokenUrl}: Status=${res.status}, Body=${res.body}`);
    return null;
  }

  const json = JSON.parse(res.body);
  cachedToken = json.access_token;
  tokenExpiry = now + (json.expires_in || 3600) * 1000;
  return cachedToken;
}

/**
 * Returns default headers with optional Authorization bearer token.
 *
 * @param {string} [token]
 * @returns {object} headers
 */
export function getAuthHeaders(token) {
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
}
