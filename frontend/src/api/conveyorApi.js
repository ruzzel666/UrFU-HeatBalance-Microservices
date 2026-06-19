import axiosInstance from './axiosInstance';
import { fetchConveyorResult as fetchMock } from '../mocks/conveyorMock';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';

/**
 * Расчёт теплового баланса конвейерной сушильной печи.
 *
 * @param {object} inputData - данные формы
 * @param {object} [options] - доп. опции
 * @param {string} [options.accept='application/json'] - формат ответа (json/xml)
 * @returns {Promise<object>} результаты расчёта
 */
export async function calculateConveyor(inputData, options = {}) {
  if (USE_MOCKS) {
    console.log('[API Mock] calculateConveyor', inputData);
    return fetchMock(inputData);
  }

  const accept = options.accept || 'application/json';

  const response = await axiosInstance.post('/conveyor/calculate', inputData, {
    headers: { Accept: accept },
  });

  return response.data;
}
