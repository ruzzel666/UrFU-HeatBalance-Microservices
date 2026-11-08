import { describe, it, expect } from 'vitest';
import {
  CALCULATION_TYPES,
  CALCULATION_TYPE_CONFIG,
  getCalculationTypeConfig,
  getCalculationRoute,
} from '../constants/calculationTypes';
import {
  chamberFurnaceSchema,
  conveyorFurnaceSchema,
  drumDryerSchema,
  electricFurnaceSchema,
  getSchemaByType,
  getSchemaById,
  ALL_SCHEMAS,
} from '../schemas';

describe('Calculation Types Constants', () => {
  it('defines frozen CALCULATION_TYPES enum matching backend C# contracts', () => {
    expect(CALCULATION_TYPES.CONVEYOR).toBe(1);
    expect(CALCULATION_TYPES.CHAMBER).toBe(2);
    expect(CALCULATION_TYPES.ELECTRIC).toBe(3);
    expect(CALCULATION_TYPES.DRUM).toBe(4);

    expect(Object.isFrozen(CALCULATION_TYPES)).toBe(true);

    // Verify immutability
    expect(() => {
      CALCULATION_TYPES.CONVEYOR = 999;
    }).toThrow();
  });

  it('defines frozen CALCULATION_TYPE_CONFIG with metadata for all 4 types', () => {
    expect(Object.isFrozen(CALCULATION_TYPE_CONFIG)).toBe(true);

    [CALCULATION_TYPES.CONVEYOR, CALCULATION_TYPES.CHAMBER, CALCULATION_TYPES.ELECTRIC, CALCULATION_TYPES.DRUM].forEach(type => {
      const config = CALCULATION_TYPE_CONFIG[type];
      expect(config).toBeDefined();
      expect(config.id).toBe(type);
      expect(typeof config.title).toBe('string');
      expect(typeof config.route).toBe('string');
      expect(typeof config.icon).toBe('string');
      expect(typeof config.color).toBe('string');
      expect(typeof config.apiEndpoint).toBe('string');
    });
  });

  it('helper functions resolve config and routes correctly', () => {
    expect(getCalculationTypeConfig(1)?.backendName).toBe('ConveyorKiln');
    expect(getCalculationTypeConfig(2)?.backendName).toBe('ChamberKiln');
    expect(getCalculationTypeConfig(3)?.backendName).toBe('ElectricKiln');
    expect(getCalculationTypeConfig(4)?.backendName).toBe('DrumDryer');

    expect(getCalculationRoute(1)).toBe('/conveyor-furnace');
    expect(getCalculationRoute(2)).toBe('/chamber-furnace');
    expect(getCalculationRoute(3)).toBe('/electric-furnace');
    expect(getCalculationRoute(4)).toBe('/drum-dryer');
    expect(getCalculationRoute(999)).toBe('/');
  });
});

describe('Schemas Registry & Lookup', () => {
  it('registers all 4 schemas in ALL_SCHEMAS', () => {
    expect(ALL_SCHEMAS.length).toBe(4);
    expect(ALL_SCHEMAS).toContain(chamberFurnaceSchema);
    expect(ALL_SCHEMAS).toContain(conveyorFurnaceSchema);
    expect(ALL_SCHEMAS).toContain(drumDryerSchema);
    expect(ALL_SCHEMAS).toContain(electricFurnaceSchema);
  });

  it('getSchemaByType retrieves exact schema instance by type number', () => {
    expect(getSchemaByType(1)).toBe(conveyorFurnaceSchema);
    expect(getSchemaByType(2)).toBe(chamberFurnaceSchema);
    expect(getSchemaByType(3)).toBe(electricFurnaceSchema);
    expect(getSchemaByType(4)).toBe(drumDryerSchema);
    expect(getSchemaByType(999)).toBeNull();
  });

  it('getSchemaById retrieves schema by unique id slug', () => {
    expect(getSchemaById('conveyor-furnace')).toBe(conveyorFurnaceSchema);
    expect(getSchemaById('chamber-furnace')).toBe(chamberFurnaceSchema);
    expect(getSchemaById('electric-furnace')).toBe(electricFurnaceSchema);
    expect(getSchemaById('drum-dryer')).toBe(drumDryerSchema);
    expect(getSchemaById('unknown')).toBeNull();
  });
});

describe('Calculator Schemas Contracts & Immutability', () => {
  const schemas = [
    { name: 'chamber', schema: chamberFurnaceSchema, expectedType: 2, expectedId: 'chamber-furnace' },
    { name: 'conveyor', schema: conveyorFurnaceSchema, expectedType: 1, expectedId: 'conveyor-furnace' },
    { name: 'electric', schema: electricFurnaceSchema, expectedType: 3, expectedId: 'electric-furnace' },
    { name: 'drum', schema: drumDryerSchema, expectedType: 4, expectedId: 'drum-dryer' },
  ];

  schemas.forEach(({ name, schema, expectedType, expectedId }) => {
    it(`${name} schema enforces immutable calculationType, valid id, title, and calculateApi`, () => {
      expect(schema.id).toBe(expectedId);
      expect(schema.calculationType).toBe(expectedType);
      expect(typeof schema.title).toBe('string');
      expect(typeof schema.subtitle).toBe('string');
      expect(typeof schema.calculateApi).toBe('function');
      expect(Object.isFrozen(schema)).toBe(true);

      expect(() => {
        schema.calculationType = 999;
      }).toThrow();
    });

    it(`${name} schema has valid tabs with icons, labels, and fields`, () => {
      expect(Array.isArray(schema.tabs)).toBe(true);
      expect(schema.tabs.length).toBeGreaterThan(0);

      schema.tabs.forEach(tab => {
        expect(typeof tab.key).toBe('string');
        expect(typeof tab.label).toBe('string');
        expect(tab.icon).toBeDefined();

        if (tab.fields) {
          expect(Array.isArray(tab.fields)).toBe(true);
          tab.fields.forEach(field => {
            expect(typeof field.name).toBe('string');
            expect(typeof field.label).toBe('string');
            expect(field.min).toBeDefined();
            expect(field.max).toBeDefined();
          });
        }
      });
    });

    it(`${name} schema provides non-empty defaultValues`, () => {
      expect(schema.defaultValues).toBeDefined();
      expect(typeof schema.defaultValues).toBe('object');
      expect(Object.keys(schema.defaultValues).length).toBeGreaterThan(5);
    });
  });
});

describe('Field Validations in Schemas', () => {
  it('validates finalMoisture <= initialMoisture across all applicable schemas', () => {
    const moistureSchemas = [
      chamberFurnaceSchema,
      conveyorFurnaceSchema,
      drumDryerSchema,
      electricFurnaceSchema,
    ];

    moistureSchemas.forEach(schema => {
      let finalMoistureField = null;
      for (const tab of schema.tabs) {
        if (tab.fields) {
          const found = tab.fields.find(f => f.name === 'finalMoisture');
          if (found) {
            finalMoistureField = found;
            break;
          }
        }
      }

      expect(finalMoistureField).toBeDefined();
      expect(typeof finalMoistureField.validate).toBe('function');

      const mockGetFieldValue = (field) => {
        if (field === 'initialMoisture') return 10;
        return null;
      };

      // Invalid case: final moisture > initial moisture
      expect(finalMoistureField.validate(15, mockGetFieldValue)).toBeTruthy();

      // Valid cases: final moisture <= initial moisture
      expect(finalMoistureField.validate(10, mockGetFieldValue)).toBeNull();
      expect(finalMoistureField.validate(2, mockGetFieldValue)).toBeNull();
    });
  });
});

describe('Adapters: transformToApi & transformFromApi', () => {
  it('ChamberFurnace: transformToApi strips variant metadata while preserving calculation fields', () => {
    const input = {
      variantName: 'Тест 1',
      variantComment: 'Пояснение',
      dryMaterialMass: 10000,
      initialMoisture: 8,
      finalMoisture: 2,
    };
    const transformed = chamberFurnaceSchema.transformToApi(input);
    expect(transformed.variantName).toBeUndefined();
    expect(transformed.variantComment).toBeUndefined();
    expect(transformed.dryMaterialMass).toBe(10000);
    expect(transformed.initialMoisture).toBe(8);
  });

  it('ConveyorFurnace: transformToApi packs flat values into nested API structure', () => {
    const flat = {
      variantName: 'Конвейер Тест',
      variantComment: 'Комментарий',
      dryMass: 1200,
      initialMoisture: 10,
      finalMoisture: 2,
      initialTemp: 15,
      finalTemp: 85,
      heatCapacity: 1.3,
      transportMass: 600,
      transportHeatCapacity: 0.5,
      transportInitialTemp: 20,
      transportFinalTemp: 70,
      lowerHeatValue: 37200,
      airExcessRatio: 1.25,
      airTemp: 20,
      exhaustGasTemp: 130,
      vaultArea: 20,
      vaultHtc: 8.5,
      vaultTempDiff: 40,
      wallsArea: 35,
      wallsHtc: 9.0,
      wallsTempDiff: 35,
      bottomArea: 20,
      bottomHtc: 5.0,
      bottomTempDiff: 20,
    };

    const apiPayload = conveyorFurnaceSchema.transformToApi(flat);
    expect(apiPayload.materialParameters.dryMass).toBe(1200);
    expect(apiPayload.transportParameters.transportMass).toBe(600);
    expect(apiPayload.combustionParameters.lowerHeatValue).toBe(37200);
    expect(Array.isArray(apiPayload.geometryParameters.surfaces)).toBe(true);
    expect(apiPayload.geometryParameters.surfaces.length).toBe(3);
    expect(apiPayload.geometryParameters.surfaces[0].name).toBe('Свод');
    expect(apiPayload.geometryParameters.surfaces[0].area).toBe(20);
  });

  it('ConveyorFurnace: transformFromApi unpacks nested API structure back to flat form values', () => {
    const nested = {
      materialParameters: {
        dryMass: 1500,
        initialMoisture: 12,
        finalMoisture: 3,
        initialTemp: 18,
        finalTemp: 90,
        heatCapacity: 1.4,
      },
      transportParameters: {
        transportMass: 700,
        transportHeatCapacity: 0.52,
        transportInitialTemp: 22,
        transportFinalTemp: 75,
      },
      combustionParameters: {
        lowerHeatValue: 38000,
        airExcessRatio: 1.3,
        airTemp: 25,
        exhaustGasTemp: 140,
      },
      geometryParameters: {
        surfaces: [
          { name: 'Свод', area: 25, heatTransferCoefficient: 9.0, tempDifference: 45 },
          { name: 'Стены', area: 40, heatTransferCoefficient: 9.5, tempDifference: 38 },
          { name: 'Под', area: 22, heatTransferCoefficient: 5.5, tempDifference: 22 },
        ],
      },
    };

    const flat = conveyorFurnaceSchema.transformFromApi(nested);
    expect(flat.dryMass).toBe(1500);
    expect(flat.initialMoisture).toBe(12);
    expect(flat.transportMass).toBe(700);
    expect(flat.lowerHeatValue).toBe(38000);
    expect(flat.vaultArea).toBe(25);
    expect(flat.wallsArea).toBe(40);
    expect(flat.bottomArea).toBe(22);
  });

  it('ElectricFurnace: transformToApi packs flat values into nested API structure', () => {
    const flat = {
      dryMass: 1000,
      initialMoisture: 10,
      finalMoisture: 2,
      initialTemp: 15,
      finalTemp: 90,
      heatCapacity: 1.2,
      electricPower: 120,
      efficiencyHEAT: 0.95,
      airFlowRate: 550,
      inletAirTemp: 22,
      outletAirTemp: 135,
      airHeatCapacity: 1.35,
      wallsArea: 25,
      wallsHtc: 8.8,
      wallsTempDiff: 42,
      vaultArea: 18,
      vaultHtc: 9.2,
      vaultTempDiff: 38,
      doorsArea: 6,
      doorsHtc: 10.5,
      doorsTempDiff: 48,
    };

    const apiPayload = electricFurnaceSchema.transformToApi(flat);
    expect(apiPayload.materialParameters.dryMass).toBe(1000);
    expect(apiPayload.electricalParameters.electricPower).toBe(120);
    expect(apiPayload.ventilationParameters.airFlowRate).toBe(550);
    expect(apiPayload.geometryParameters.surfaces.length).toBe(3);
    expect(apiPayload.geometryParameters.surfaces[0].name).toBe('Стены');
  });

  it('ElectricFurnace: transformFromApi unpacks nested API structure back to flat form values', () => {
    const nested = {
      materialParameters: {
        dryMass: 1100,
        initialMoisture: 8,
        finalMoisture: 1.5,
      },
      electricalParameters: {
        electricPower: 150,
        efficiencyHEAT: 0.98,
      },
      ventilationParameters: {
        airFlowRate: 600,
      },
      geometryParameters: {
        surfaces: [
          { name: 'Стены', area: 22, heatTransferCoefficient: 8.0, tempDifference: 35 },
          { name: 'Свод', area: 16, heatTransferCoefficient: 8.5, tempDifference: 30 },
          { name: 'Дверцы', area: 5.5, heatTransferCoefficient: 9.5, tempDifference: 40 },
        ],
      },
    };

    const flat = electricFurnaceSchema.transformFromApi(nested);
    expect(flat.dryMass).toBe(1100);
    expect(flat.initialMoisture).toBe(8);
    expect(flat.electricPower).toBe(150);
    expect(flat.efficiencyHEAT).toBe(0.98);
    expect(flat.airFlowRate).toBe(600);
    expect(flat.wallsArea).toBe(22);
    expect(flat.vaultArea).toBe(16);
    expect(flat.doorsArea).toBe(5.5);
  });

  it('DrumDryer: transformToApi strips variant metadata', () => {
    const input = {
      variantName: 'Барабан Тест',
      variantComment: 'Комментарий',
      dryMaterialMass: 8000,
      drumDiameter: 2.0,
      drumLength: 12.0,
    };
    const transformed = drumDryerSchema.transformToApi(input);
    expect(transformed.variantName).toBeUndefined();
    expect(transformed.variantComment).toBeUndefined();
    expect(transformed.dryMaterialMass).toBe(8000);
    expect(transformed.drumDiameter).toBe(2.0);
  });
});
