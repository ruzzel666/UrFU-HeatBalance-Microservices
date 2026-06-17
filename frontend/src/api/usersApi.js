import axiosInstance from './axiosInstance';

/**
 * Получить список всех пользователей (только для админов).
 */
export async function getUsers() {
  const response = await axiosInstance.get('/auth/users');
  return response.data;
}

/**
 * Удалить пользователя по ID (только для админов).
 */
export async function deleteUser(id) {
  const response = await axiosInstance.delete(`/auth/users/${id}`);
  return response.data;
}

/**
 * Получить состояние здоровья всех микросервисов (только для админов).
 */
export async function getSystemHealth() {
  const response = await axiosInstance.get('/auth/health');
  return response.data;
}

/**
 * Удалить конкретный расчет по его ID.
 */
export async function deleteRun(id) {
  const response = await axiosInstance.delete(`/runs/${id}`);
  return response.data;
}
