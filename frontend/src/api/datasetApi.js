import axiosInstance from './axiosInstance';

/**
 * Получение всех вариантов расчётов текущего пользователя.
 */
export async function getDatasets() {
  const response = await axiosInstance.get('/datasets');
  return response.data;
}

/**
 * Сохранение нового варианта расчёта.
 * 
 * @param {object} datasetData - данные варианта { name, calculationType, comment, inputJson }
 */
export async function createDataset(datasetData) {
  const response = await axiosInstance.post('/datasets', datasetData);
  return response.data;
}

/**
 * Удаление варианта расчёта по ID.
 */
export async function deleteDataset(id) {
  const response = await axiosInstance.delete(`/datasets/${id}`);
  return response.data;
}

/**
 * Обновление существующего варианта расчёта по ID.
 */
export async function updateDataset(id, datasetData) {
  const response = await axiosInstance.put(`/datasets/${id}`, datasetData);
  return response.data;
}

