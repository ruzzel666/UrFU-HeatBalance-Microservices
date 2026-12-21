import axios from 'axios';
import { message } from 'antd';
import { getOrCreateDeviceId, getDeviceName } from '../utils/deviceInfo';

const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  const hostname = window.location.hostname;
  return `http://${hostname}:5000/api`;
};

const API_BASE_URL = getApiBaseUrl();

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

/* ===== Refresh Token Queue State ===== */
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Safely saves the current pathname and query into sessionStorage
 * and triggers redirection to /login.
 */
export const safeRedirectToLogin = () => {
  try {
    const currentUrl = (window.location?.pathname || '/') + (window.location?.search || '');
    sessionStorage.setItem('redirect_after_login', currentUrl);
  } catch {
    // Ignore environments with restricted storage
  }
  try {
    if (typeof window !== 'undefined' && window.location) {
      window.location.href = '/login';
    }
  } catch {
    // Catch JSDOM 'Not implemented: navigation'
  }
};

/* ===== Request Interceptor: подставляем JWT-токен и идентификатор устройства ===== */
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    try {
      config.headers['X-Device-Id'] = getOrCreateDeviceId();
      config.headers['X-Device-Name'] = getDeviceName();
    } catch {
      // Игнорируем в средах без доступа к localStorage
    }
    return config;
  },
  (error) => Promise.reject(error)
);

/* ===== Response Interceptor: обработка ошибок, silent refresh и мониторинг здоровья ===== */
axiosInstance.interceptors.response.use(
  (response) => {
    try {
      window.dispatchEvent(new CustomEvent('api_health_changed', { detail: { status: 'healthy' } }));
    } catch {
      // Event dispatch not available in non-browser context
    }
    return response;
  },
  async (error) => {
    const { response } = error;

    if (!response) {
      try {
        window.dispatchEvent(new CustomEvent('api_health_changed', { detail: { status: 'error', reason: 'network' } }));
      } catch {
        // Event dispatch not available in non-browser context
      }
      message.error('Ошибка сети: сервер недоступен. Проверьте подключение.');
      return Promise.reject(error);
    }

    if (response.status >= 500) {
      try {
        window.dispatchEvent(new CustomEvent('api_health_changed', { detail: { status: 'error', code: response.status } }));
      } catch {
        // Event dispatch not available in non-browser context
      }
    }

    // 401 Unauthorized: Refresh Token Rotation & Queueing
    if (response.status === 401) {
      const originalRequest = error.config;

      // If request is already retried or is the token endpoint itself, abort and redirect
      if (!originalRequest || originalRequest._retry || originalRequest.url?.includes('/connect/token')) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('username');
        safeRedirectToLogin();
        return Promise.reject(error);
      }

      // If another request is currently refreshing the token, enqueue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            originalRequest.headers = originalRequest.headers || {};
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return axiosInstance(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      const refreshToken = localStorage.getItem('refresh_token');
      if (!refreshToken) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('username');
        safeRedirectToLogin();
        message.warning('Сессия истекла. Пожалуйста, войдите в систему заново.');
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const tokenUrl = API_BASE_URL.replace('/api', '/connect/token');
      const params = new URLSearchParams();
      params.append('grant_type', 'refresh_token');
      params.append('client_id', 'heatbalance-web');
      params.append('refresh_token', refreshToken);

      return new Promise((resolve, reject) => {
        axios
          .post(tokenUrl, params, {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            timeout: 15000,
          })
          .then((res) => {
            const newAccessToken = res.data?.access_token;
            const newRefreshToken = res.data?.refresh_token;

            if (!newAccessToken) {
              throw new Error('Refresh response missing access_token');
            }

            localStorage.setItem('auth_token', newAccessToken);
            if (newRefreshToken) {
              localStorage.setItem('refresh_token', newRefreshToken);
            }

            axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${newAccessToken}`;
            originalRequest.headers = originalRequest.headers || {};
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

            processQueue(null, newAccessToken);
            resolve(axiosInstance(originalRequest));
          })
          .catch((refreshError) => {
            processQueue(refreshError, null);
            localStorage.removeItem('auth_token');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('username');
            safeRedirectToLogin();
            message.warning('Сессия истекла. Пожалуйста, войдите в систему заново.');
            reject(refreshError);
          })
          .finally(() => {
            isRefreshing = false;
          });
      });
    }

    switch (response.status) {
      case 400: {
        const data = response.data;
        const msg =
          (typeof data === 'string' && data) ||
          data?.error ||
          (data?.errors ? Object.values(data.errors).flat().join('; ') : null) ||
          data?.title ||
          data?.message ||
          'Некорректные входные данные.';
        message.error(msg);
        break;
      }
      case 403:
        message.error('Недостаточно прав для выполнения операции.');
        break;
      case 422:
        if (response.data?.errors) {
          const errorMessages = Object.values(response.data.errors).flat().join('; ');
          message.error(`Ошибка валидации: ${errorMessages}`);
        } else {
          message.error('Некорректные данные. Проверьте введённые значения.');
        }
        break;
      case 500:
      case 502:
      case 503:
        message.error('Ошибка сервера. Попробуйте позже.');
        break;
      default:
        message.error(`Ошибка: ${response.statusText || 'Неизвестная ошибка'}`);
    }

    return Promise.reject(error);
  }
);

export function getUseMocks() {
  const localSetting = localStorage.getItem('vite_use_mocks');
  if (localSetting !== null) {
    return localSetting === 'true';
  }
  return import.meta.env.VITE_USE_MOCKS === 'true';
}

export function setUseMocks(useMocks) {
  localStorage.setItem('vite_use_mocks', useMocks ? 'true' : 'false');
}

export default axiosInstance;
