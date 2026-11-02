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

/* ===== Response Interceptor: обработка ошибок и мониторинг здоровья сервисов ===== */
axiosInstance.interceptors.response.use(
  (response) => {
    try {
      window.dispatchEvent(new CustomEvent('api_health_changed', { detail: { status: 'healthy' } }));
    } catch (e) {}
    return response;
  },
  (error) => {
    const { response } = error;

    if (!response) {
      try {
        window.dispatchEvent(new CustomEvent('api_health_changed', { detail: { status: 'error', reason: 'network' } }));
      } catch (e) {}
      message.error('Ошибка сети: сервер недоступен. Проверьте подключение.');
      return Promise.reject(error);
    }

    if (response.status >= 500) {
      try {
        window.dispatchEvent(new CustomEvent('api_health_changed', { detail: { status: 'error', code: response.status } }));
      } catch (e) {}
    }

    switch (response.status) {
      case 401:
        message.warning('Сессия истекла. Пожалуйста, войдите в систему заново.');
        localStorage.removeItem('auth_token');
        localStorage.removeItem('username');
        window.location.href = '/login';
        break;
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
  return import.meta.env.VITE_USE_MOCKS !== 'false';
}

export function setUseMocks(useMocks) {
  localStorage.setItem('vite_use_mocks', useMocks ? 'true' : 'false');
}

export default axiosInstance;
