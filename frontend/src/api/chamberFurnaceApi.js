import axiosInstance, { getUseMocks } from './axiosInstance';
import { fetchChamberFurnaceResult as fetchMock } from '../mocks/chamberFurnaceMock';

/**
 * Расчёт теплового баланса камерной сушильной печи.
 *
 * @param {object} inputData - данные формы
 * @param {object} [options] - доп. опции
 * @param {string} [options.accept='application/json'] - формат ответа (json/xml)
 * @returns {Promise<object>} результаты расчёта
 */
export async function calculateChamberFurnace(inputData, options = {}) {
  if (getUseMocks()) {
    console.log('[API Mock] calculateChamberFurnace', inputData);
    return fetchMock(inputData);
  }

  const accept = options.accept || 'application/json';

  const response = await axiosInstance.post('/chamber/calculate', inputData, {
    headers: { Accept: accept },
  });

  return response.data;
}

/**
 * Получение значений по умолчанию для формы (если backend их предоставляет).
 *
 * @returns {Promise<object>} значения по умолчанию
 */
export async function getChamberFurnaceDefaults() {
  if (getUseMocks()) {
    return null; // используем локальные defaults
  }

  const response = await axiosInstance.get('/chamber-furnace/defaults');
  return response.data;
}
