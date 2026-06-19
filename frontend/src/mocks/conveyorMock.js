export const conveyorMockResponse = {
  unitType: 1, // ConveyorKiln
  totalInputKJPerHour: 840000.0,
  usefulHeatKJPerHour: 631000.0,
  lossesKJPerHour: 126000.0,
  unaccountedKJPerHour: 83000.0,
  efficiency: 0.7512,
  components: [
    { name: 'Нагрев сухого материала', valueKJPerHour: 300000.0 },
    { name: 'Нагрев испаряющейся влаги до 100°C', valueKJPerHour: 81000.0 },
    { name: 'Парообразование влаги', valueKJPerHour: 250000.0 },
    { name: 'Потери (условно)', valueKJPerHour: 126000.0 },
    { name: 'Невязка/прочее', valueKJPerHour: 83000.0 }
  ],
  notes: ''
};

/**
 * Имитация запроса к API с задержкой.
 * @param {object} _inputData - данные формы (не используются в моке)
 * @returns {Promise<object>} мок-ответ
 */
export function fetchConveyorResult(_inputData) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(conveyorMockResponse);
    }, 1000 + Math.random() * 800);
  });
}
