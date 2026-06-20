export const electricMockResponse = {
  unitType: 3, // ElectricKiln
  totalInputKJPerHour: 720000.0,
  usefulHeatKJPerHour: 630561.0,
  lossesKJPerHour: 72000.0,
  unaccountedKJPerHour: 17439.0,
  efficiency: 0.8758,
  components: [
    { name: 'Нагрев сухого материала', valueKJPerHour: 54600.0 },
    { name: 'Нагрев испаряющейся влаги до 100°C', valueKJPerHour: 74411.0 },
    { name: 'Парообразование влаги', valueKJPerHour: 501550.0 },
    { name: 'Потери (условно)', valueKJPerHour: 72000.0 },
    { name: 'Невязка/прочее', valueKJPerHour: 17439.0 }
  ],
  notes: ''
};

/**
 * Имитация запроса к API с задержкой.
 * @param {object} _inputData - данные формы (не используются в моке)
 * @returns {Promise<object>} мок-ответ
 */
export function fetchElectricResult(_inputData) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(electricMockResponse);
    }, 1000 + Math.random() * 800);
  });
}
