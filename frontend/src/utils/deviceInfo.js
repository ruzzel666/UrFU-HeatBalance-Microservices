/**
 * Утилиты для идентификации клиентского устройства в системе HeatBalance.
 * Используются для умной 2FA (пропуск ввода кода на доверенных устройствах)
 * и отображения активных сессий в профиле.
 */

const DEVICE_ID_KEY = 'hb_device_id';

/**
 * Получает существующий или генерирует новый стойкий идентификатор устройства (UUID).
 * Сохраняется в localStorage браузера.
 */
export function getOrCreateDeviceId() {
  let deviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      deviceId = crypto.randomUUID();
    } else {
      deviceId = 'dev_' + Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
    }
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
}

/**
 * Определяет человекочитаемое имя браузера и операционной системы.
 * Пример: "Chrome (Windows)", "Firefox (Linux)", "Safari (iOS)".
 */
export function getDeviceName() {
  if (typeof navigator === 'undefined') return 'Веб-браузер';

  const ua = navigator.userAgent || '';

  // Определение браузера
  let browser = 'Браузер';
  if (ua.includes('Edg/')) browser = 'Microsoft Edge';
  else if (ua.includes('OPR/') || ua.includes('Opera/')) browser = 'Opera';
  else if (ua.includes('Chrome/')) browser = 'Google Chrome';
  else if (ua.includes('Firefox/')) browser = 'Mozilla Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Apple Safari';
  else if (ua.includes('MSIE') || ua.includes('Trident/')) browser = 'Internet Explorer';

  // Определение ОС
  let os = 'ПК';
  if (ua.includes('Windows NT 10.0')) os = 'Windows 10/11';
  else if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone')) os = 'iPhone (iOS)';
  else if (ua.includes('iPad')) os = 'iPad (iPadOS)';
  else if (ua.includes('Macintosh') || ua.includes('Mac OS X')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} (${os})`;
}

/**
 * Определяет тип устройства: 'mobile' или 'desktop'.
 */
export function isMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}
