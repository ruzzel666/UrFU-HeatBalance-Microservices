export const electricMockResponse = {
  unitType: 3, // ElectricKiln
  totalInputKJPerHour: 345600.0,
  usefulHeatKJPerHour: 400816.0,
  lossesKJPerHour: 86370.0,
  unaccountedKJPerHour: -141586.0,
  efficiency: 0.8258,
  components: [
    { name: 'Нагрев сухого материала', valueKJPerHour: 109200.0 },
    { name: 'Испарение влаги', valueKJPerHour: 291616.0 },
    { name: 'Потери с вентиляцией', valueKJPerHour: 15000.0 },
    { name: 'Потери через внешние стенки', valueKJPerHour: 71370.0 },
    { name: 'Невязка баланса', valueKJPerHour: -141586.0 }
  ],
  notes: 'Расчет выполнен по детальной модели электрической печи.',
  heatBalanceNoRecirculation: {
    totalHeat: {
      value: 345600.0,
      unit: 'кДж',
      label: 'Сумма Q'
    },
    items: [
      { key: 'Q_material', label: 'Полезный нагрев материала (Q_м)', value: 109200.0, percent: 31.6, unit: 'кДж' },
      { key: 'Q_moisture', label: 'Испарение и нагрев влаги (Q_вл)', value: 291616.0, percent: 84.4, unit: 'кДж' },
      { key: 'Q_ventilation', label: 'Потери с вентиляцией (Q_вент)', value: 15000.0, percent: 4.3, unit: 'кДж' },
      { key: 'Q_losses', label: 'Потери в окружающую среду (Q_пот)', value: 71370.0, percent: 20.7, unit: 'кДж' },
      { key: 'Q_discrepancy', label: 'Невязка баланса (Q_невяз)', value: -141586.0, percent: -41.0, unit: 'кДж' }
    ]
  },
  summary: {
    efficiency: { value: 82.58, unit: '%', symbol: 'η', label: 'Энергетический КПД печи' },
    totalFuelHeat: { value: 345600.0, unit: 'кДж/ч', symbol: 'Q_прих', label: 'Подведенная электроэнергия' },
    heatPerKgMoisture: { value: 1.05, unit: 'кВт·ч/кг', symbol: 'q_эл', label: 'Удельный расход электроэнергии' },
    removedMoisture: { value: 95.2, unit: 'кг/ч', symbol: 'W_исп', label: 'Масса испаренной влаги' },
    productivity: { value: 1000.0, unit: 'кг/ч', symbol: 'G_см', label: 'Производительность по сухому материалу' }
  }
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
