/**
 * HeatBalance Microservices - k6 Environment Profiles
 * Allows seamlessly switching targets between local dev, Docker network, and live production.
 */

export const ENVIRONMENTS = {
  // Docker network (used inside Jenkins pipeline or when running k6 inside Docker)
  docker: {
    baseUrl: 'http://gateway:8080',
    authUrl: 'http://auth:8080',
  },
  // Local host development (via Gateway exposed port or direct host ports)
  local: {
    baseUrl: 'http://localhost:5000',
    authUrl: 'http://localhost:5001',
  },
  // Production / Staging domain
  production: {
    baseUrl: 'https://heatbalance.ru',
    authUrl: 'https://heatbalance.ru',
  },
};

/**
 * Resolves current base URL using __ENV or fallback to docker/local
 */
export function getBaseUrl() {
  if (__ENV.BASE_URL) {
    return __ENV.BASE_URL.replace(/\/$/, '');
  }
  const envName = __ENV.TARGET_ENV || 'docker';
  return (ENVIRONMENTS[envName] || ENVIRONMENTS.docker).baseUrl;
}

export function getRunServiceSecret() {
  if (!__ENV.RUN_SERVICE_SECRET) {
    throw new Error('RUN_SERVICE_SECRET environment variable is required for k6 tests.');
  }
  return __ENV.RUN_SERVICE_SECRET;
}
