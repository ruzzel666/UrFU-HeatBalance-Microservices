import axiosInstance from './axiosInstance';
import { fetchElectricResult as fetchMock } from '../mocks/electricMock';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';

/**
 * Расчёт теплового баланса электрической сушильной печи.
 *
 * @param {object} inputData - данные формы
 * @param {object} [options] - доп. опции
 * @param {string} [options.accept='application/json'] - формат ответа (json/xml)
 * @returns {Promise<object>} результаты расчёта
 */
export async function calculateElectric(inputData, options = {}) {
  if (USE_MOCKS) {
    console.log('[API Mock] calculateElectric', inputData);
    return fetchMock(inputData);
  }

  const accept = options.accept || 'application/json';

  const response = await axiosInstance.post('/electric/calculate', inputData, {
    headers: { 
      Accept: accept,
      'X-Skip-Auth-Redirect': 'true'
    },
  });

  return response.data;
}
