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

