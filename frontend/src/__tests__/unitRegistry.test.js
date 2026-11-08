import { describe, it, expect } from 'vitest';
import {
  DIMENSIONS,
  PRESETS,
  convertFromCanonical,
  convertToCanonical,
  getUnitLabel,
} from '../utils/unitRegistry';

describe('unitRegistry - DIMENSIONS structure', () => {
  const expectedDimensions = [
    'massFlow',
    'temperature',
    'heatFlow',
    'fuelHeatValue',
    'volumetricFlow',
    'pressure',
  ];

  it('contains all required engineering dimensions', () => {
    expectedDimensions.forEach((dimId) => {
      expect(DIMENSIONS).toHaveProperty(dimId);
      const dim = DIMENSIONS[dimId];
      expect(dim.id).toBe(dimId);
      expect(typeof dim.name).toBe('string');
      expect(typeof dim.canonical).toBe('string');
      expect(typeof dim.units).toBe('object');
      expect(dim.units).toHaveProperty(dim.canonical);
    });
  });

  it('every unit has valid id, label, name and conversion functions', () => {
    Object.entries(DIMENSIONS).forEach(([dimId, dim]) => {
      Object.entries(dim.units).forEach(([unitId, unit]) => {
        expect(unit.id).toBe(unitId);
        expect(typeof unit.label).toBe('string');
        expect(unit.label.length).toBeGreaterThan(0);
        expect(typeof unit.name).toBe('string');
        expect(typeof unit.toCanonical).toBe('function');
        expect(typeof unit.fromCanonical).toBe('function');
      });
    });
  });

  it('canonical units have identity transformations', () => {
    Object.values(DIMENSIONS).forEach((dim) => {
      const canonicalUnit = dim.units[dim.canonical];
      const testValues = [-100, 0, 1, 42.5, 1000];
      testValues.forEach((val) => {
        expect(canonicalUnit.toCanonical(val)).toBe(val);
        expect(canonicalUnit.fromCanonical(val)).toBe(val);
      });
    });
  });
});

describe('unitRegistry - PRESETS', () => {
  it('contains standard industry presets', () => {
    expect(PRESETS).toHaveProperty('si');
    expect(PRESETS).toHaveProperty('thermal');
    expect(PRESETS).toHaveProperty('imperial');
    expect(PRESETS).toHaveProperty('custom');
  });

  it('si, thermal, and imperial presets map to valid units in DIMENSIONS', () => {
    ['si', 'thermal', 'imperial'].forEach((presetKey) => {
      const preset = PRESETS[presetKey];
      expect(preset.units).toBeDefined();

      Object.entries(preset.units).forEach(([dimId, unitId]) => {
        expect(DIMENSIONS).toHaveProperty(dimId);
        expect(DIMENSIONS[dimId].units).toHaveProperty(unitId);
      });
    });
  });
});

describe('unitRegistry - Unit conversions', () => {
  describe('Temperature conversions', () => {
    it('converts Celsius to Kelvin and back', () => {
      expect(convertFromCanonical(0, 'temperature', 'kelvin')).toBeCloseTo(273.15, 2);
      expect(convertFromCanonical(100, 'temperature', 'kelvin')).toBeCloseTo(373.15, 2);
      expect(convertToCanonical(273.15, 'temperature', 'kelvin')).toBeCloseTo(0, 2);
      expect(convertToCanonical(373.15, 'temperature', 'kelvin')).toBeCloseTo(100, 2);
    });

    it('converts Celsius to Fahrenheit and back', () => {
      expect(convertFromCanonical(0, 'temperature', 'fahrenheit')).toBeCloseTo(32, 2);
      expect(convertFromCanonical(100, 'temperature', 'fahrenheit')).toBeCloseTo(212, 2);
      expect(convertFromCanonical(-40, 'temperature', 'fahrenheit')).toBeCloseTo(-40, 2);
      expect(convertToCanonical(32, 'temperature', 'fahrenheit')).toBeCloseTo(0, 2);
      expect(convertToCanonical(212, 'temperature', 'fahrenheit')).toBeCloseTo(100, 2);
    });
  });

  describe('Mass flow conversions', () => {
    it('converts kg/h to ton/h and back', () => {
      expect(convertFromCanonical(2500, 'massFlow', 'ton_per_h')).toBeCloseTo(2.5, 4);
      expect(convertToCanonical(2.5, 'massFlow', 'ton_per_h')).toBeCloseTo(2500, 4);
    });

    it('converts kg/h to kg/s and back', () => {
      expect(convertFromCanonical(3600, 'massFlow', 'kg_per_s')).toBeCloseTo(1, 4);
      expect(convertToCanonical(1, 'massFlow', 'kg_per_s')).toBeCloseTo(3600, 4);
    });

    it('converts kg/h to g/s and back', () => {
      expect(convertFromCanonical(3600, 'massFlow', 'g_per_s')).toBeCloseTo(1000, 4);
      expect(convertToCanonical(1000, 'massFlow', 'g_per_s')).toBeCloseTo(3600, 4);
    });

    it('converts kg/h to lb/h and back', () => {
      const kgVal = 100;
      const lbVal = convertFromCanonical(kgVal, 'massFlow', 'lb_per_h');
      expect(lbVal).toBeCloseTo(220.462, 2);
      expect(convertToCanonical(lbVal, 'massFlow', 'lb_per_h')).toBeCloseTo(kgVal, 4);
    });
  });

  describe('Heat flow conversions', () => {
    it('converts kJ/h to MJ/h and back', () => {
      expect(convertFromCanonical(50000, 'heatFlow', 'MJ_per_h')).toBeCloseTo(50, 4);
      expect(convertToCanonical(50, 'heatFlow', 'MJ_per_h')).toBeCloseTo(50000, 4);
    });

    it('converts kJ/h to kW and back', () => {
      expect(convertFromCanonical(3600, 'heatFlow', 'kW')).toBeCloseTo(1, 4);
      expect(convertToCanonical(10, 'heatFlow', 'kW')).toBeCloseTo(36000, 4);
    });

    it('converts kJ/h to MW and back', () => {
      expect(convertFromCanonical(3.6e6, 'heatFlow', 'MW')).toBeCloseTo(1, 4);
      expect(convertToCanonical(2.5, 'heatFlow', 'MW')).toBeCloseTo(9e6, 4);
    });

    it('converts kJ/h to Gcal/h and back', () => {
      const canonicalVal = 4.1868e6;
      expect(convertFromCanonical(canonicalVal, 'heatFlow', 'Gcal_per_h')).toBeCloseTo(1, 4);
      expect(convertToCanonical(1, 'heatFlow', 'Gcal_per_h')).toBeCloseTo(canonicalVal, 4);
    });
  });

  describe('Pressure conversions', () => {
    it('converts Pa to kPa and back', () => {
      expect(convertFromCanonical(5000, 'pressure', 'kPa')).toBeCloseTo(5, 4);
      expect(convertToCanonical(5, 'pressure', 'kPa')).toBeCloseTo(5000, 4);
    });

    it('converts Pa to bar and back', () => {
      expect(convertFromCanonical(250000, 'pressure', 'bar')).toBeCloseTo(2.5, 4);
      expect(convertToCanonical(2.5, 'pressure', 'bar')).toBeCloseTo(250000, 4);
    });

    it('converts Pa to mm H2O and back', () => {
      expect(convertFromCanonical(98.0665, 'pressure', 'mm_h2o')).toBeCloseTo(10, 4);
      expect(convertToCanonical(10, 'pressure', 'mm_h2o')).toBeCloseTo(98.0665, 4);
    });

    it('converts Pa to mm Hg and back', () => {
      expect(convertFromCanonical(133.322 * 10, 'pressure', 'mm_hg')).toBeCloseTo(10, 3);
      expect(convertToCanonical(10, 'pressure', 'mm_hg')).toBeCloseTo(1333.22, 2);
    });
  });
});

describe('unitRegistry - Roundtrip property verification', () => {
  const testValues = [0.1, 1, 10, 55.5, 250, 1000, 42000, 1e6];

  Object.entries(DIMENSIONS).forEach(([dimId, dim]) => {
    Object.keys(dim.units).forEach((unitId) => {
      it(`roundtrips faithfully for dimension '${dimId}' unit '${unitId}'`, () => {
        testValues.forEach((val) => {
          const inTarget = convertFromCanonical(val, dimId, unitId);
          const backToCanonical = convertToCanonical(inTarget, dimId, unitId);
          expect(backToCanonical).toBeCloseTo(val, 4);
        });
      });
    });
  });
});

describe('unitRegistry - Edge cases and error tolerance', () => {
  it('handles null, undefined, and NaN gracefully', () => {
    expect(convertFromCanonical(null, 'temperature', 'fahrenheit')).toBeNull();
    expect(convertFromCanonical(undefined, 'temperature', 'fahrenheit')).toBeUndefined();
    expect(convertFromCanonical(NaN, 'temperature', 'fahrenheit')).toBeNaN();

    expect(convertToCanonical(null, 'temperature', 'fahrenheit')).toBeNull();
    expect(convertToCanonical(undefined, 'temperature', 'fahrenheit')).toBeUndefined();
    expect(convertToCanonical(NaN, 'temperature', 'fahrenheit')).toBeNaN();
  });

  it('handles invalid dimension or unit ids gracefully', () => {
    expect(convertFromCanonical(100, 'unknown_dimension', 'celsius')).toBe(100);
    expect(convertToCanonical(100, 'unknown_dimension', 'celsius')).toBe(100);

    // Unknown unit falls back to canonical
    expect(convertFromCanonical(100, 'temperature', 'unknown_unit')).toBe(100);
    expect(convertToCanonical(100, 'temperature', 'unknown_unit')).toBe(100);
  });

  it('getUnitLabel returns correct strings and handles missing keys', () => {
    expect(getUnitLabel('temperature', 'celsius')).toBe('°C');
    expect(getUnitLabel('temperature', 'kelvin')).toBe('K');
    expect(getUnitLabel('temperature', 'fahrenheit')).toBe('°F');
    expect(getUnitLabel('massFlow', 'kg_per_h')).toBe('кг/ч');
    expect(getUnitLabel('heatFlow', 'kW')).toBe('кВт');
    expect(getUnitLabel('pressure', 'bar')).toBe('бар');

    // Fallback for unknown unit in existing dimension
    expect(getUnitLabel('temperature', 'nonexistent')).toBe('°C');
    // Fallback for unknown dimension
    expect(getUnitLabel('nonexistent_dimension', 'any')).toBe('');
  });
});
