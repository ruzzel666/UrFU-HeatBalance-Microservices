import { DryerUnitType, PHYSICAL_CONSTANTS } from './calculateCommon';

/**
 * Maps arbitrary form field values across all 4 furnace and dryer types
 * into canonical CalculateCommonInput parameters for live Web Worker calculation.
 * 
 * Supports both standard mode (direct mass flows) and detailed mode
 * (dry mass, batch drying time, percentage moisture, electric kW, natural gas Nm³/h or kg/h).
 * 
 * @param {number} unitType - DryerUnitType
 * @param {Record<string, any>} formValues - Current raw values from Ant Design Form
 * @returns {import('./calculateCommon').CalculateCommonInput}
 */
export function adaptFormToCommonInput(unitType, formValues = {}) {
  // Normalize nested structures if present (e.g. detailed models)
  const mat = formValues.materialParameters || {};
  const trans = formValues.transportParameters || {};
  const comb = formValues.combustionParameters || {};
  const elec = formValues.electricalParameters || {};

  // 1. Moisture inputs (support both fraction 0..1 and percentage 0..100)
  let wIn = 0.30;
  let wOut = 0.10;

  if (formValues.moistureInMassFraction !== undefined) {
    const val = Number(formValues.moistureInMassFraction);
    wIn = val > 1 ? val / 100.0 : val;
  } else if (formValues.initialMoisture !== undefined) {
    wIn = Number(formValues.initialMoisture) / 100.0;
  } else if (mat.initialMoisture !== undefined) {
    wIn = Number(mat.initialMoisture) / 100.0;
  }

  if (formValues.moistureOutMassFraction !== undefined) {
    const val = Number(formValues.moistureOutMassFraction);
    wOut = val > 1 ? val / 100.0 : val;
  } else if (formValues.finalMoisture !== undefined) {
    wOut = Number(formValues.finalMoisture) / 100.0;
  } else if (mat.finalMoisture !== undefined) {
    wOut = Number(mat.finalMoisture) / 100.0;
  }

  // Bound moisture fractions
  wIn = Math.min(Math.max(wIn, 0.001), 0.95);
  wOut = Math.min(Math.max(wOut, 0.0), 0.90);
  if (wOut >= wIn) {
    wOut = Math.max(0.0, wIn - 0.01);
  }

  // 2. Material flow (kg/h wet basis)
  let wetFlow = 1000.0;
  if (formValues.wetMaterialMassFlowKgPerHour && Number(formValues.wetMaterialMassFlowKgPerHour) > 0) {
    wetFlow = Number(formValues.wetMaterialMassFlowKgPerHour);
  } else {
    // Derive from dry mass if provided
    const dryMass = Number(
      formValues.dryMaterialMass ||
      formValues.dryMass ||
      mat.dryMass ||
      0
    );
    if (dryMass > 0) {
      const calculatedWetMass = dryMass / (1.0 - wIn);
      // If cycle/drying time is given in seconds
      const dryingTimeSec = Number(formValues.dryingTime || formValues.cycleTime || 0);
      if (dryingTimeSec > 0) {
        wetFlow = (calculatedWetMass / dryingTimeSec) * 3600.0;
      } else {
        wetFlow = calculatedWetMass;
      }
    }
  }
  wetFlow = Math.max(0.1, wetFlow);

  // 3. Temperatures (°C)
  let tIn = 20.0;
  let tOut = 80.0;

  if (formValues.materialTempInC !== undefined) {
    tIn = Number(formValues.materialTempInC);
  } else if (formValues.initialMaterialTemp !== undefined) {
    tIn = Number(formValues.initialMaterialTemp);
  } else if (mat.initialTemp !== undefined) {
    tIn = Number(mat.initialTemp);
  }

  if (formValues.materialTempOutC !== undefined) {
    tOut = Number(formValues.materialTempOutC);
  } else if (formValues.finalMaterialTemp !== undefined) {
    tOut = Number(formValues.finalMaterialTemp);
  } else if (mat.finalTemp !== undefined) {
    tOut = Number(mat.finalTemp);
  }

  // Thermal physics requirement: material temperature out >= in
  if (tOut <= tIn) {
    tOut = tIn + 5.0;
  }

  // 4. Heat loss fraction (0..1)
  let heatLoss = unitType === DryerUnitType.ElectricKiln ? 0.10 : 0.15;
  if (formValues.heatLossFraction !== undefined) {
    const val = Number(formValues.heatLossFraction);
    heatLoss = val > 1 ? val / 100.0 : val;
  } else if (formValues.heatLoss !== undefined) {
    const val = Number(formValues.heatLoss);
    heatLoss = val > 1 ? val / 100.0 : val;
  }
  heatLoss = Math.min(Math.max(heatLoss, 0.01), 0.95);

  // 5. Total Energy Input (kJ/h)
  let totalInput = 0;
  if (formValues.totalInputKJPerHour && Number(formValues.totalInputKJPerHour) > 0) {
    totalInput = Number(formValues.totalInputKJPerHour);
  } else if (unitType === DryerUnitType.ElectricKiln) {
    // Electric kiln: Power in kW * 3600 kJ/kWh * heater efficiency
    const kw = Number(
      formValues.electricPowerKw ||
      formValues.electricPower ||
      elec.electricPower ||
      100.0
    );
    totalInput = Math.max(1.0, kw) * 3600.0;
  } else {
    // Fuel combustion aggregates (Chamber, Conveyor, Drum)
    const lhv = Number(
      formValues.fuelLowerHeatingValueKJPerKg ||
      formValues.lowerHeatValue ||
      comb.lowerHeatValue ||
      PHYSICAL_CONSTANTS.NaturalGasLHV
    );
    const explicitFuelFlow = Number(
      formValues.fuelMassFlowKgPerHour ||
      formValues.fuelConsumption ||
      comb.fuelConsumption ||
      0
    );
    if (explicitFuelFlow > 0) {
      totalInput = explicitFuelFlow * Math.max(1000.0, lhv);
    } else {
      // Estimate fuel energy input from useful drying load so detailed forms without explicit fuel flow
      // do not trigger false "energy imbalance" errors in live preview.
      const mDry = wetFlow * (1.0 - wIn);
      const mWaterIn = wetFlow * wIn;
      const mWaterOut = mDry * (wOut / (1.0 - wOut));
      const mEvap = Math.max(0.0, mWaterIn - mWaterOut);
      const estUseful =
        mDry * PHYSICAL_CONSTANTS.CpDryKJPerKgK * (tOut - tIn) +
        mEvap * PHYSICAL_CONSTANTS.CpWaterKJPerKgK * Math.max(0.0, 100.0 - tIn) +
        mEvap * PHYSICAL_CONSTANTS.LatentKJPerKg;
      const typicalEff = unitType === DryerUnitType.DrumDryer ? 0.25 : 0.35;
      totalInput = Math.max(estUseful / typicalEff, 25.0 * Math.max(1000.0, lhv));
    }
  }

  return {
    unitType: Number(unitType) || DryerUnitType.ConveyorKiln,
    wetMaterialMassFlowKgPerHour: wetFlow,
    moistureInMassFraction: wIn,
    moistureOutMassFraction: wOut,
    materialTempInC: tIn,
    materialTempOutC: tOut,
    totalInputKJPerHour: totalInput,
    heatLossFraction: heatLoss,
  };
}
