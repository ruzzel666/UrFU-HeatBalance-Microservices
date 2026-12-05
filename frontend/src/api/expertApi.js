import axiosInstance from './axiosInstance';

/**
 * Получить метаданные экспертной системы (типы печей, вопросы, рёбра графа, каталог).
 */
export async function getExpertMetadata() {
  const response = await axiosInstance.get('/expert/metadata');
  return response.data;
}

/**
 * Загрузить эталонный пример Профиля 101 (кафедра ТИМ УрФУ).
 */
export async function getExpertExample() {
  const response = await axiosInstance.get('/expert/example');
  return response.data;
}

/**
 * Выполнить логический вывод и верификацию параметров без сохранения в историю.
 */
export async function evaluateExpert(payload) {
  const response = await axiosInstance.post('/expert/evaluate', payload);
  return response.data;
}

/**
 * Выполнить вывод и сохранить консультацию в истории пользователя (PostgreSQL).
 */
export async function createConsultation(payload) {
  const response = await axiosInstance.post('/expert/consultations', payload);
  return response.data;
}

/**
 * Получить список сохранённых консультаций.
 */
export async function getConsultations(all = false) {
  const response = await axiosInstance.get('/expert/consultations', {
    params: all ? { all: true } : undefined,
  });
  return response.data;
}

/**
 * Получить детали сохранённой консультации.
 */
export async function getConsultationById(id) {
  const response = await axiosInstance.get(`/expert/consultations/${id}`);
  return response.data;
}

/**
 * Удалить сохранённую консультацию.
 */
export async function deleteConsultation(id) {
  await axiosInstance.delete(`/expert/consultations/${id}`);
}

/* ==================== АДМИН-РЕДАКТОР БАЗЫ ЗНАНИЙ ЭС ==================== */

export async function getAdminKnowledgeBase() {
  const response = await axiosInstance.get('/expert/admin/kb');
  return response.data;
}

export async function updateAdminProfile(code, payload) {
  await axiosInstance.put(`/expert/admin/profiles/${code}`, payload);
}

export async function createAdminRule(payload) {
  await axiosInstance.post('/expert/admin/rules', payload);
}

export async function updateAdminRule(ruleCode, payload) {
  await axiosInstance.put(`/expert/admin/rules/${encodeURIComponent(ruleCode)}`, payload);
}

export async function deleteAdminRule(ruleCode) {
  await axiosInstance.delete(`/expert/admin/rules/${encodeURIComponent(ruleCode)}`);
}

export async function updateAdminQuestion(id, payload) {
  await axiosInstance.put(`/expert/admin/questions/${id}`, payload);
}

export async function updateAdminEdge(edgeCode, payload) {
  await axiosInstance.put(`/expert/admin/edges/${encodeURIComponent(edgeCode)}`, payload);
}

export async function updateAdminArticle(code, payload) {
  await axiosInstance.put(`/expert/admin/articles/${encodeURIComponent(code)}`, payload);
}

export async function createAdminCatalogUnit(payload) {
  await axiosInstance.post('/expert/admin/catalog', payload);
}

export async function updateAdminCatalogUnit(code, payload) {
  await axiosInstance.put(`/expert/admin/catalog/${encodeURIComponent(code)}`, payload);
}

export async function deleteAdminCatalogUnit(code) {
  await axiosInstance.delete(`/expert/admin/catalog/${encodeURIComponent(code)}`);
}

export async function resetAdminKnowledgeBase() {
  const response = await axiosInstance.post('/expert/admin/reset-seed');
  return response.data;
}
