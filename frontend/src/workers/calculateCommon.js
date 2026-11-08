/**
 * Faithful mathematical JavaScript port of
 * backend/HeatBalanceSystem2/HeatBalance.Math/HeatBalanceCalculations.cs:99–165 (CalculateCommon)
 * 
 * Provides pure, zero-dependency thermodynamic heat balance calculation
 * across all 4 furnace and dryer types.
 */

export const DryerUnitType = {
  ConveyorKiln: 1,
  ChamberKiln: 2,
  ElectricKiln: 3,
  DrumDryer: 4,
};

// Physical constants from standard methodology
export const PHYSICAL_CONSTANTS = {
  CpDryKJPerKgK: 1.3,     // Условная теплоёмкость сухого вещества, кДж/(кг·К)
  CpWaterKJPerKgK: 4.186, // Удельная теплоёмкость жидкой воды, кДж/(кг·К)
  LatentKJPerKg: 2257.0,  // Теплота фазового перехода (парообразования) при ~100°C, кДж/кг
  NaturalGasLHV: 37222.40 // Стандартная низшая теплота сгорания природного газа, кДж/м³
};

/**
 * Calculates common heat balance for thermal aggregates.
 * 
 * @param {Object} input
 * @param {number} input.unitType - DryerUnitType enum value (1: Conveyor, 2: Chamber, 3: Electric, 4: Drum)
 * @param {number} input.wetMaterialMassFlowKgPerHour - G_wet (kg/h) > 0
 * @param {number} input.moistureInMassFraction - w_in (wet basis fraction [0, 1))
 * @param {number} input.moistureOutMassFraction - w_out (wet basis fraction [0, 1))
 * @param {number} input.materialTempInC - t_mat,in (°C)
 * @param {number} input.materialTempOutC - t_mat,out (°C)
 * @param {number} input.totalInputKJPerHour - Q_total,in (kJ/h) >= 0
 * @param {number} input.heatLossFraction - beta_loss ([0, 1])
 * @returns {Object} Complete HeatBalanceResult with balance components, summary metrics and compatibility tables
 */
export function calculateCommon(input) {
  const {
    unitType = DryerUnitType.ConveyorKiln,
    wetMaterialMassFlowKgPerHour,
    moistureInMassFraction,
    moistureOutMassFraction,
    materialTempInC,
    materialTempOutC,
    totalInputKJPerHour,
    heatLossFraction,
  } = input;

  // Validation guards matching C# HeatBalanceCalculations.cs:109–115
  if (wetMaterialMassFlowKgPerHour <= 0) {
    throw new RangeError('Массовый расход влажного материала должен быть > 0');
  }
  if (moistureInMassFraction < 0 || moistureInMassFraction >= 1) {
    throw new RangeError('Начальная влажность должна быть в диапазоне [0, 1)');
  }
  if (moistureOutMassFraction < 0 || moistureOutMassFraction >= 1) {
    throw new RangeError('Конечная влажность должна быть в диапазоне [0, 1)');
  }
  if (moistureOutMassFraction > moistureInMassFraction) {
    throw new Error('Конечная влажность не может быть больше начальной.');
  }
  if (totalInputKJPerHour < 0) {
    throw new RangeError('Подводимая теплота не может быть отрицательной');
  }
  if (heatLossFraction < 0 || heatLossFraction > 1) {
    throw new RangeError('Доля тепловых потерь должна быть в диапазоне [0, 1]');
  }

  const { CpDryKJPerKgK, CpWaterKJPerKgK, LatentKJPerKg } = PHYSICAL_CONSTANTS;

  // Mass balance equations
  const mDry = wetMaterialMassFlowKgPerHour * (1.0 - moistureInMassFraction);
  const mWaterIn = wetMaterialMassFlowKgPerHour * moistureInMassFraction;
  const mWaterOut = (mDry * moistureOutMassFraction) / (1.0 - moistureOutMassFraction);
  const mEvap = Math.max(0.0, mWaterIn - mWaterOut);

  // Temperature rise
  const dTMaterial = materialTempOutC - materialTempInC;

  // Heat balance articles
  const qHeatDry = mDry * CpDryKJPerKgK * dTMaterial;
  const qHeatEvapWaterTo100 = mEvap * CpWaterKJPerKgK * (100.0 - materialTempInC);
  const qLatent = mEvap * LatentKJPerKg;

  const useful = qHeatDry + qHeatEvapWaterTo100 + qLatent;
  const losses = totalInputKJPerHour * heatLossFraction;
  const unaccounted = totalInputKJPerHour - useful - losses;

  let notes = '';
  if (unaccounted < 0) {
    notes =
      'ВНИМАНИЕ: по введённым данным требуемая полезная теплота превышает подводимую энергию. ' +
      'Проверьте расход топлива/мощность и исходные параметры.';
  }

  // Thermal efficiency clamped to [0, 1]
  const efficiency =
    totalInputKJPerHour <= 0 ? 0 : Math.min(Math.max(useful / totalInputKJPerHour, 0), 1);

  const components = [
    { name: 'Нагрев сухого материала', valueKJPerHour: qHeatDry },
    { name: 'Нагрев испаряющейся влаги до 100°C', valueKJPerHour: qHeatEvapWaterTo100 },
    { name: 'Парообразование влаги', valueKJPerHour: qLatent },
    { name: 'Потери (условно)', valueKJPerHour: losses },
    { name: 'Невязка/прочее', valueKJPerHour: unaccounted },
  ];

  const items = components.map((c) => ({
    id: c.name,
    name: c.name,
    valueKJPerHour: c.valueKJPerHour,
    percentage:
      totalInputKJPerHour > 0 ? (c.valueKJPerHour / totalInputKJPerHour) * 100.0 : 0.0,
  }));

  const totalHeat = {
    value: totalInputKJPerHour,
    unit: 'кДж/ч',
    symbol: 'Q_прих',
    label: 'Суммарный приход тепла',
  };

  const balanceTable = {
    totalHeat,
    items,
  };

  const summary = {
    efficiency: {
      value: Math.round(efficiency * 10000) / 100, // percentage e.g. 75.07
      unit: '%',
      symbol: 'η',
      label: 'КПД агрегата',
    },
    totalFuelHeat: {
      value: Math.round(totalInputKJPerHour * 100) / 100,
      unit: 'кДж/ч',
      symbol: 'Q_прих',
      label: 'Подведённое тепло',
    },
    heatPerKgMoisture: {
      value: mEvap > 0 ? Math.round((totalInputKJPerHour / mEvap) * 100) / 100 : 0,
      unit: 'кДж/кг',
      symbol: 'q_исп',
      label: 'Удельный расход теплоты на 1 кг влаги',
    },
    removedMoisture: {
      value: Math.round(mEvap * 100) / 100,
      unit: 'кг/ч',
      symbol: 'W_исп',
      label: 'Масса испаренной влаги',
    },
    productivity: {
      value: Math.round(mDry * 100) / 100,
      unit: 'кг/ч',
      symbol: 'G_см',
      label: 'Производительность по сухому материалу',
    },
  };

  return {
    unitType,
    totalInputKJPerHour,
    usefulHeatKJPerHour: useful,
    lossesKJPerHour: losses,
    unaccountedKJPerHour: unaccounted,
    efficiency,
    components,
    notes,
    heatBalanceNoRecirculation: balanceTable,
    heatBalanceWithRecirculation: balanceTable,
    summary,
  };
}
