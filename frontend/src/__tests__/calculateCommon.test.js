import { describe, it, expect } from 'vitest';
import {
  calculateCommon,
  DryerUnitType,
  PHYSICAL_CONSTANTS,
} from '../workers/calculateCommon';
import { adaptFormToCommonInput } from '../workers/formToCommonAdapter';

describe('calculateCommon - Mathematical Port', () => {
  it('faithfully calculates ConveyorKiln reference baseline matching C# test case', () => {
    // Reference case from backend/HeatBalanceSystem2/HeatBalance.Math.Tests/UnitTest1.cs:7–35
    const input = {
      unitType: DryerUnitType.ConveyorKiln,
      wetMaterialMassFlowKgPerHour: 1000,
      moistureInMassFraction: 0.30,
      moistureOutMassFraction: 0.10,
      materialTempInC: 20,
      materialTempOutC: 80,
      totalInputKJPerHour: 840000.0, // 20 kg/h * 42000 kJ/kg
      heatLossFraction: 0.15,
    };

    const result = calculateCommon(input);

    expect(result.unitType).toBe(DryerUnitType.ConveyorKiln);
    expect(result.totalInputKJPerHour).toBeCloseTo(840000.0, 1);
    expect(result.lossesKJPerHour).toBeCloseTo(126000.0, 1);

    // Useful heat in range [630000, 632000] as specified in C# UnitTest1.cs
    expect(result.usefulHeatKJPerHour).toBeGreaterThan(630000);
    expect(result.usefulHeatKJPerHour).toBeLessThan(632000);

    // Unaccounted / discrepancy > 0
    expect(result.unaccountedKJPerHour).toBeGreaterThan(0);

    // Efficiency in % ~ 75.07%
    expect(result.efficiency * 100).toBeCloseTo(75.07, 1);
    expect(result.summary.efficiency.value).toBeCloseTo(75.07, 1);

    // Strict 1st Law of Thermodynamics (Energy Conservation):
    // Useful + Losses + Unaccounted == TotalInput
    const totalComponentsSum =
      result.usefulHeatKJPerHour +
      result.lossesKJPerHour +
      result.unaccountedKJPerHour;
    expect(totalComponentsSum).toBeCloseTo(result.totalInputKJPerHour, 5);

    // Components list matches 5 canonical articles
    expect(result.components).toHaveLength(5);
    const sumFromComponentsList = result.components.reduce(
      (acc, c) => acc + c.valueKJPerHour,
      0
    );
    expect(sumFromComponentsList).toBeCloseTo(result.totalInputKJPerHour, 5);
  });

  it('calculates ChamberKiln reference case with heatLossFraction = 0.20', () => {
    // Reference case from backend/HeatBalanceSystem2/HeatBalance.Math.Tests/UnitTest1.cs:38–59
    const input = {
      unitType: DryerUnitType.ChamberKiln,
      wetMaterialMassFlowKgPerHour: 1000,
      moistureInMassFraction: 0.30,
      moistureOutMassFraction: 0.10,
      materialTempInC: 20,
      materialTempOutC: 80,
      totalInputKJPerHour: 840000.0,
      heatLossFraction: 0.20,
    };

    const result = calculateCommon(input);

    expect(result.unitType).toBe(DryerUnitType.ChamberKiln);
    expect(result.lossesKJPerHour).toBeCloseTo(168000.0, 1);
    expect(result.unaccountedKJPerHour).toBeGreaterThan(0);
    expect(result.usefulHeatKJPerHour + result.lossesKJPerHour + result.unaccountedKJPerHour).toBeCloseTo(
      840000.0,
      5
    );
  });

  it('calculates ElectricKiln reference case (P = 233.33 kW)', () => {
    // Reference case from backend/HeatBalanceSystem2/HeatBalance.Math.Tests/UnitTest1.cs:104–123
    const input = {
      unitType: DryerUnitType.ElectricKiln,
      wetMaterialMassFlowKgPerHour: 1000,
      moistureInMassFraction: 0.30,
      moistureOutMassFraction: 0.10,
      materialTempInC: 20,
      materialTempOutC: 80,
      totalInputKJPerHour: 840000.0, // 233.3333333333 * 3600
      heatLossFraction: 0.10,
    };

    const result = calculateCommon(input);

    expect(result.unitType).toBe(DryerUnitType.ElectricKiln);
    expect(result.lossesKJPerHour).toBeCloseTo(84000.0, 1);
    expect(result.unaccountedKJPerHour).toBeGreaterThan(0);
  });

  it('calculates DrumDryer reference case with heatLossFraction = 0.18', () => {
    // Reference case from backend/HeatBalanceSystem2/HeatBalance.Math.Tests/UnitTest1.cs:173–193
    const input = {
      unitType: DryerUnitType.DrumDryer,
      wetMaterialMassFlowKgPerHour: 1000,
      moistureInMassFraction: 0.30,
      moistureOutMassFraction: 0.10,
      materialTempInC: 20,
      materialTempOutC: 80,
      totalInputKJPerHour: 840000.0,
      heatLossFraction: 0.18,
    };

    const result = calculateCommon(input);

    expect(result.unitType).toBe(DryerUnitType.DrumDryer);
    expect(result.lossesKJPerHour).toBeCloseTo(151200.0, 1);
    expect(result.unaccountedKJPerHour).toBeGreaterThan(0);
  });

  it('verifies exact physical constants match the C# methodology', () => {
    expect(PHYSICAL_CONSTANTS.CpDryKJPerKgK).toBe(1.3);
    expect(PHYSICAL_CONSTANTS.CpWaterKJPerKgK).toBe(4.186);
    expect(PHYSICAL_CONSTANTS.LatentKJPerKg).toBe(2257.0);
  });

  it('triggers diagnostic notes when useful heat exceeds total input energy', () => {
    const deficitInput = {
      unitType: DryerUnitType.ConveyorKiln,
      wetMaterialMassFlowKgPerHour: 5000,
      moistureInMassFraction: 0.50,
      moistureOutMassFraction: 0.05,
      materialTempInC: 10,
      materialTempOutC: 95,
      totalInputKJPerHour: 10000.0, // Insufficient energy
      heatLossFraction: 0.15,
    };

    const result = calculateCommon(deficitInput);

    expect(result.unaccountedKJPerHour).toBeLessThan(0);
    expect(result.notes).toContain('ВНИМАНИЕ: по введённым данным требуемая полезная теплота');
    expect(result.efficiency).toBe(1.0); // Clamped to 1
  });

  describe('Validation bounds and error checking', () => {
    const base = {
      unitType: DryerUnitType.ConveyorKiln,
      wetMaterialMassFlowKgPerHour: 1000,
      moistureInMassFraction: 0.3,
      moistureOutMassFraction: 0.1,
      materialTempInC: 20,
      materialTempOutC: 80,
      totalInputKJPerHour: 800000,
      heatLossFraction: 0.15,
    };

    it('rejects wetMaterialMassFlowKgPerHour <= 0', () => {
      expect(() => calculateCommon({ ...base, wetMaterialMassFlowKgPerHour: 0 })).toThrow(
        RangeError
      );
      expect(() => calculateCommon({ ...base, wetMaterialMassFlowKgPerHour: -10 })).toThrow(
        RangeError
      );
    });

    it('rejects moistureInMassFraction outside [0, 1)', () => {
      expect(() => calculateCommon({ ...base, moistureInMassFraction: -0.01 })).toThrow(
        RangeError
      );
      expect(() => calculateCommon({ ...base, moistureInMassFraction: 1.0 })).toThrow(
        RangeError
      );
    });

    it('rejects moistureOutMassFraction outside [0, 1)', () => {
      expect(() => calculateCommon({ ...base, moistureOutMassFraction: -0.01 })).toThrow(
        RangeError
      );
      expect(() => calculateCommon({ ...base, moistureOutMassFraction: 1.0 })).toThrow(
        RangeError
      );
    });

    it('rejects moistureOutMassFraction > moistureInMassFraction', () => {
      expect(() =>
        calculateCommon({
          ...base,
          moistureInMassFraction: 0.10,
          moistureOutMassFraction: 0.20,
        })
      ).toThrow('Конечная влажность не может быть больше начальной.');
    });

    it('rejects totalInputKJPerHour < 0', () => {
      expect(() => calculateCommon({ ...base, totalInputKJPerHour: -100 })).toThrow(
        RangeError
      );
    });

    it('rejects heatLossFraction outside [0, 1]', () => {
      expect(() => calculateCommon({ ...base, heatLossFraction: -0.05 })).toThrow(
        RangeError
      );
      expect(() => calculateCommon({ ...base, heatLossFraction: 1.05 })).toThrow(
        RangeError
      );
    });
  });
});

describe('formToCommonAdapter', () => {
  it('maps flat form percentage inputs into fractional common inputs', () => {
    const formValues = {
      wetMaterialMassFlowKgPerHour: 1200,
      initialMoisture: 25, // 25%
      finalMoisture: 5,    // 5%
      initialMaterialTemp: 18,
      finalMaterialTemp: 85,
      fuelMassFlowKgPerHour: 22,
      fuelLowerHeatingValueKJPerKg: 37200,
      heatLoss: 14, // 14%
    };

    const common = adaptFormToCommonInput(DryerUnitType.ConveyorKiln, formValues);

    expect(common.unitType).toBe(DryerUnitType.ConveyorKiln);
    expect(common.wetMaterialMassFlowKgPerHour).toBe(1200);
    expect(common.moistureInMassFraction).toBeCloseTo(0.25, 3);
    expect(common.moistureOutMassFraction).toBeCloseTo(0.05, 3);
    expect(common.materialTempInC).toBe(18);
    expect(common.materialTempOutC).toBe(85);
    expect(common.heatLossFraction).toBeCloseTo(0.14, 3);
    expect(common.totalInputKJPerHour).toBeCloseTo(22 * 37200, 1);
  });

  it('correctly adapts electric kiln power in kW to kJ/h', () => {
    const formValues = {
      electricPowerKw: 150, // 150 kW * 3600 = 540000 kJ/h
      moistureInMassFraction: 0.2,
      moistureOutMassFraction: 0.05,
    };

    const common = adaptFormToCommonInput(DryerUnitType.ElectricKiln, formValues);

    expect(common.unitType).toBe(DryerUnitType.ElectricKiln);
    expect(common.totalInputKJPerHour).toBe(150 * 3600);
  });

  it('derives wet mass flow from dry mass and drying time for chamber kiln', () => {
    const formValues = {
      dryMaterialMass: 10000, // 10000 kg dry
      initialMoisture: 10,    // 10% moisture -> wet mass = 10000 / 0.9 = 11111.11 kg
      finalMoisture: 2,
      dryingTime: 14400,      // 4 hours (14400 sec)
    };

    const common = adaptFormToCommonInput(DryerUnitType.ChamberKiln, formValues);

    // Flow rate per hour = (11111.11 / 14400) * 3600 = 2777.77 kg/h
    expect(common.wetMaterialMassFlowKgPerHour).toBeCloseTo(2777.78, 0);
  });

  it('ensures safe defaults for empty form values without throwing', () => {
    const common = adaptFormToCommonInput(DryerUnitType.ConveyorKiln, {});

    expect(common.wetMaterialMassFlowKgPerHour).toBeGreaterThan(0);
    expect(common.moistureInMassFraction).toBeGreaterThan(common.moistureOutMassFraction);
    expect(common.totalInputKJPerHour).toBeGreaterThan(0);
    expect(common.materialTempOutC).toBeGreaterThan(common.materialTempInC);

    // Can calculate without exceptions
    const result = calculateCommon(common);
    expect(result.efficiency).toBeGreaterThanOrEqual(0);
  });
});
