/**
 * Realistic payloads for HeatBalance calculation endpoints and IoT ingestion.
 */

export function getChamberPayload(variation = 0) {
  return {
    WetMaterialMassFlowKgPerHour: 1000 + (variation % 100) * 10,
    MoistureInMassFraction: 0.30,
    MoistureOutMassFraction: 0.10,
    MaterialTempInC: 20 + (variation % 10),
    MaterialTempOutC: 80,
    FuelLowerHeatingValueKJPerKg: 42000,
    FuelMassFlowKgPerHour: 20 + (variation % 5),
    HeatLossFraction: 0.15,
  };
}

export function getConveyorPayload(variation = 0) {
  return {
    WetMaterialMassFlowKgPerHour: 1200 + (variation % 50) * 10,
    MoistureInMassFraction: 0.35,
    MoistureOutMassFraction: 0.08,
    MaterialTempInC: 18 + (variation % 5),
    MaterialTempOutC: 85,
    FuelLowerHeatingValueKJPerKg: 42000,
    FuelMassFlowKgPerHour: 24,
    HeatLossFraction: 0.14,
  };
}

export function getDrumPayload(variation = 0) {
  return {
    WetMaterialMassFlowKgPerHour: 1500 + (variation % 40) * 15,
    MoistureInMassFraction: 0.28,
    MoistureOutMassFraction: 0.05,
    MaterialTempInC: 22,
    MaterialTempOutC: 90,
    FuelLowerHeatingValueKJPerKg: 42000,
    FuelMassFlowKgPerHour: 28,
    HeatLossFraction: 0.18,
  };
}

export function getElectricPayload(variation = 0) {
  return {
    WetMaterialMassFlowKgPerHour: 800 + (variation % 30) * 10,
    MoistureInMassFraction: 0.25,
    MoistureOutMassFraction: 0.06,
    MaterialTempInC: 20,
    MaterialTempOutC: 75,
    ElectricPowerKw: 220.0 + (variation % 20),
    HeatLossFraction: 0.10,
  };
}

export function getTelemetryPayload(deviceId = 'sensor-test-01') {
  return {
    DeviceId: deviceId,
    Timestamp: new Date().toISOString(),
    Metrics: {
      temperature_c: 82.5 + (Math.random() * 5 - 2.5),
      pressure_kpa: 101.3 + (Math.random() * 2 - 1),
      humidity_pct: 12.4 + (Math.random() * 4 - 2),
      fuel_flow_kg_h: 21.0 + (Math.random() * 1),
    },
  };
}
