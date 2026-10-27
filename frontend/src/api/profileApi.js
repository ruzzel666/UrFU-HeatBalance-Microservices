import axiosInstance from './axiosInstance';

/**
 * Получение профиля текущего пользователя.
 */
export async function getProfile() {
  const response = await axiosInstance.get('/auth/profile');
  return response.data;
}

/**
 * Обновление личного профиля (displayName).
 * 
 * @param {object} profileData - данные { displayName }
 */
export async function updateProfile(profileData) {
  const response = await axiosInstance.put('/auth/profile', profileData);
  return response.data;
}

/**
 * Смена пароля пользователя.
 * 
 * @param {object} passwordData - данные { oldPassword, newPassword }
 */
export async function changePassword(passwordData) {
  const response = await axiosInstance.post('/auth/profile/change-password', passwordData);
  return response.data;
}

/**
 * Отправка одноразового 6-значного кода подтверждения на почту пользователя.
 */
export async function sendEmailConfirmationCode() {
  const response = await axiosInstance.post('/auth/profile/send-confirmation-code');
  return response.data;
}

/**
 * Проверка введенного 6-значного кода подтверждения почты.
 * 
 * @param {string} code - 6-значный цифровой код
 */
export async function verifyEmailCode(code) {
  const response = await axiosInstance.post('/auth/profile/verify-email-code', { code });
  return response.data;
}

/**
 * Отправка проверочного кода на Email для подключения 2FA.
 */
export async function send2FaEmailCode() {
  const response = await axiosInstance.post('/auth/profile/2fa/email/send-code');
  return response.data;
}

/**
 * Активация 2FA по Email по проверочному коду.
 * 
 * @param {string} code - 6-значный цифровой код
 */
export async function enable2FaEmail(code) {
  const response = await axiosInstance.post('/auth/profile/2fa/email/enable', { code });
  return response.data;
}

/**
 * Получение параметров настройки приложения-аутентификатора (QR-код и секретный ключ).
 */
export async function setup2FaAuthenticator() {
  const response = await axiosInstance.post('/auth/profile/2fa/authenticator/setup');
  return response.data;
}

/**
 * Активация 2FA через приложение по одноразовому коду из приложения.
 * 
 * @param {string} code - 6-значный код из Google Authenticator / Яндекс Ключ
 */
export async function enable2FaAuthenticator(code) {
  const response = await axiosInstance.post('/auth/profile/2fa/authenticator/enable', { code });
  return response.data;
}

/**
 * Установка приоритетного метода двухфакторной аутентификации.
 * 
 * @param {'Email' | 'Authenticator'} method 
 */
export async function setPreferred2FaMethod(method) {
  const response = await axiosInstance.post('/auth/profile/2fa/set-preferred-method', { method });
  return response.data;
}

/**
 * Отключение двухфакторной аутентификации с подтверждением паролем.
 * 
 * @param {string} password - текущий пароль пользователя
 */
export async function disable2Fa(password) {
  const response = await axiosInstance.post('/auth/profile/2fa/disable', { password });
  return response.data;
}

/**
 * Получение списка активных сессий и устройств пользователя.
 * 
 * @param {string} [currentDeviceId] 
 */
export async function getUserDevices(currentDeviceId) {
  const params = currentDeviceId ? { currentDeviceId } : {};
  const response = await axiosInstance.get('/auth/profile/devices', { params });
  return response.data;
}

/**
 * Отзыв (отвязка) конкретной сессии устройства.
 * 
 * @param {number} id - идентификатор сессии
 */
export async function revokeDevice(id) {
  const response = await axiosInstance.delete(`/auth/profile/devices/${id}`);
  return response.data;
}

/**
 * Отправка проверочного кода на Email для подтверждения завершения других сессий.
 */
export async function sendRevokeDevicesEmailCode() {
  const response = await axiosInstance.post('/auth/profile/devices/send-revoke-code');
  return response.data;
}

/**
 * Отзыв всех других сессий пользователя кроме текущего устройства с проверкой безопасности (2FA или пароль).
 * 
 * @param {object|string} data - { currentDeviceId, code, method, password } или currentDeviceId
 */
export async function revokeOtherDevices(data) {
  const payload = typeof data === 'string' ? { currentDeviceId: data } : data;
  const response = await axiosInstance.post('/auth/profile/devices/revoke-others', payload);
  return response.data;
}



