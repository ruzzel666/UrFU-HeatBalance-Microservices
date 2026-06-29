export const conveyorMockResponse = {
  unitType: 1, // ConveyorKiln
  totalInputKJPerHour: 2450000.0,
  usefulHeatKJPerHour: 1850000.0,
  lossesKJPerHour: 600000.0,
  unaccountedKJPerHour: 0.0,
  efficiency: 0.7551,
  components: [
    { name: 'Испарение и нагрев влаги', valueKJPerHour: 1200000.0 },
    { name: 'Нагрев сухого материала', valueKJPerHour: 650000.0 },
    { name: 'Нагрев транспорта', valueKJPerHour: 150000.0 },
    { name: 'Потери с газами', valueKJPerHour: 350000.0 },
    { name: 'Потери в среду', valueKJPerHour: 100000.0 }
  ],
  fuelCombustion: {
    aerodynamics: {
      relativeConsumption: { value: 1.03, unit: '', symbol: 'Z', label: 'Относительный расход' },
      exitEnthalpy: { value: 744.40, unit: 'кДж/м³', symbol: 'i₀', label: 'Энтальпия газов на выходе из топки' },
      exitTemperature: { value: 531.70, unit: '°С', symbol: 't₀', label: 'Температура газов на выходе из топки' },
      flueGasEnthalpy: { value: 3349.80, unit: 'кДж/м³', symbol: 'Iф', label: 'Теплосодержание топочных газов' },
      airAmountToReduce: { value: 3.50, unit: 'м³/м³', symbol: 'Хв', label: 'Кол-во воздуха для снижения энтальпии' },
    },
    oxygenAndAir: {
      oxygenVolume: { value: 2.074, unit: 'м³/м³', symbol: 'Vo₂', label: 'Объём кислорода' },
      airVolumeTheoretical: { value: 9.872, unit: 'м³/м³', symbol: 'Lo', label: 'Теоретический объём воздуха' },
      airVolumeActual: { value: 11.846, unit: 'м³/м³', symbol: 'Lα', label: 'Действительный объём воздуха' },
    },
    combustionProductsAlpha1: {
      co2: { value: 1.067, unit: 'м³/м³', symbol: 'V°CO₂', label: 'CO₂' },
      h2o: { value: 2.034, unit: 'м³/м³', symbol: 'V°H₂O', label: 'H₂O' },
      n2: { value: 7.827, unit: 'м³/м³', symbol: 'V°N₂', label: 'N₂' },
      total: { value: 10.929, unit: 'м³/м³', symbol: 'V°', label: 'Общий объём' },
    },
    combustionProductsAlpha115: {
      co2: { value: 1.067, unit: 'м³/м³', symbol: 'VαCO₂', label: 'CO₂' },
      h2o: { value: 2.069, unit: 'м³/м³', symbol: 'VαH₂O', label: 'H₂O' },
      n2: { value: 9.388, unit: 'м³/м³', symbol: 'VαN₂', label: 'N₂' },
      o2excess: { value: 0.415, unit: 'м³/м³', symbol: 'VО₂изб', label: 'O₂ избыточный' },
      total: { value: 12.939, unit: 'м³/м³', symbol: 'Vα', label: 'Общий объём' },
    },
    compositionAlpha1: {
      co2: { value: 9.77, unit: '%', symbol: 'V°CO₂', label: 'CO₂' },
      h2o: { value: 18.61, unit: '%', symbol: 'V°H₂O', label: 'H₂O' },
      n2: { value: 71.62, unit: '%', symbol: 'V°N₂', label: 'N₂' },
    },
    compositionAlpha115: {
      co2: { value: 8.25, unit: '%', symbol: 'VαCO₂', label: 'CO₂' },
      h2o: { value: 15.99, unit: '%', symbol: 'VαH₂O', label: 'H₂O' },
      n2: { value: 72.56, unit: '%', symbol: 'VαN₂', label: 'N₂' },
      o2excess: { value: 3.20, unit: '%', symbol: 'VО₂изб', label: 'O₂ избыточный' },
    },
    combustionHeat: {
      lowerHeatValue: { value: 37222.40, unit: 'кДж/м³', symbol: 'Qₙ', label: 'Низшая теплота сгорания' },
      theoreticalCombustionTemp: { value: 1848.34, unit: '°С', symbol: 'tтα', label: 'Теоретическая температура горения' },
      balanceCombustionTemp: { value: 1825.53, unit: '°С', symbol: 'tбα', label: 'Балансовая температура горения' },
    },
  },
  heatBalanceNoRecirculation: {
    items: [
      { key: 'Q_vl', label: 'Нагрев и испарение влаги (Q_вл)', value: 1200000.0, percent: 48.98, unit: 'кДж' },
      { key: 'Q_material', label: 'Полезный нагрев материала (Q_м)', value: 650000.0, percent: 26.53, unit: 'кДж' },
      { key: 'Q_transport', label: 'Нагрев конвейера/транспорта (Q_тр)', value: 150000.0, percent: 6.12, unit: 'кДж' },
      { key: 'Q_exhaust', label: 'Потери с уходящими газами (Q_ух)', value: 350000.0, percent: 14.29, unit: 'кДж' },
      { key: 'Q_losses', label: 'Потери в окружающую среду (Q_пот)', value: 100000.0, percent: 4.08, unit: 'кДж' },
    ],
    totalHeat: { value: 2450000.0, unit: 'кДж', label: 'Сумма Q' },
  },
  heatBalanceWithRecirculation: {
    items: [
      { key: 'Q_vl_p', label: 'Нагрев и испарение влаги (Q_вл\')', value: 1200000.0, percent: 52.29, unit: 'кДж' },
      { key: 'Q_material_p', label: 'Полезный нагрев материала (Q_м\')', value: 650000.0, percent: 28.32, unit: 'кДж' },
      { key: 'Q_transport_p', label: 'Нагрев конвейера/транспорта (Q_тр\')', value: 150000.0, percent: 6.54, unit: 'кДж' },
      { key: 'Q_exhaust_p', label: 'Потери с уходящими газами (Q_ух\')', value: 195000.0, percent: 8.50, unit: 'кДж' },
      { key: 'Q_losses_p', label: 'Потери в окружающую среду (Q_пот\')', value: 100000.0, percent: 4.36, unit: 'кДж' },
    ],
    totalHeat: { value: 2295000.0, unit: 'кДж', label: 'Сумма Q\'' },
  },
  summary: {
    efficiency: { value: 75.51, unit: '%', symbol: 'η', label: 'КПД печи' },
    fuelConsumption: { value: 0.0175, unit: 'м³/с', symbol: 'В', label: 'Расход топлива' },
    totalFuelHeat: { value: 2450000.0, unit: 'кДж', symbol: 'Qxh', label: 'Теплота топлива' },
    heatPerKgMoisture: { value: 27222.20, unit: 'кДж/кг', symbol: 'qисп', label: 'Расход теплоты на 1 кг влаги' },
    removedMoisture: { value: 90.0, unit: 'кг', symbol: 'Gвод', label: 'Количество удалённой влаги' },
    productivity: { value: 0.277, unit: 'кг/с', symbol: 'П', label: 'Производительность по сухому материалу' },
  },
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
