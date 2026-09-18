import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  DIMENSIONS,
  PRESETS,
  convertFromCanonical,
  convertToCanonical,
  getUnitLabel,
} from '../utils/unitRegistry';

const STORAGE_KEY_UNITS = 'hb_units_config';
const STORAGE_KEY_PRESET = 'hb_units_preset';

const DEFAULT_PRESET = 'si';
const DEFAULT_UNITS = PRESETS.si.units;

export const UnitsContext = createContext({
  preset: DEFAULT_PRESET,
  units: DEFAULT_UNITS,
  setUnit: () => {},
  applyPreset: () => {},
  convertFromCanonical: () => 0,
  convertToCanonical: () => 0,
  getLabel: () => '',
  resetToDefaults: () => {},
});

export function UnitsProvider({ children }) {
  const [preset, setPreset] = useState(() => {
    return localStorage.getItem(STORAGE_KEY_PRESET) || DEFAULT_PRESET;
  });

  const [units, setUnits] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_UNITS);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to parse saved units:', e);
    }
    return DEFAULT_UNITS;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_PRESET, preset);
    localStorage.setItem(STORAGE_KEY_UNITS, JSON.stringify(units));
  }, [preset, units]);

  const applyPreset = (presetId) => {
    const selected = PRESETS[presetId];
    if (!selected || !selected.units) return;
    setPreset(presetId);
    setUnits(selected.units);
  };

  const setUnit = (dimensionId, unitId) => {
    setUnits((prev) => {
      const next = { ...prev, [dimensionId]: unitId };
      // Check if matches any preset
      let matchedPreset = 'custom';
      for (const [pKey, pVal] of Object.entries(PRESETS)) {
        if (pVal.units) {
          const isMatch = Object.entries(pVal.units).every(
            ([dim, u]) => next[dim] === u
          );
          if (isMatch) {
            matchedPreset = pKey;
            break;
          }
        }
      }
      setPreset(matchedPreset);
      return next;
    });
  };

  const resetToDefaults = () => {
    setPreset(DEFAULT_PRESET);
    setUnits(DEFAULT_UNITS);
  };

  const value = useMemo(() => ({
    preset,
    units,
    setUnit,
    applyPreset,
    convertFromCanonical: (val, dimensionId) =>
      convertFromCanonical(val, dimensionId, units[dimensionId]),
    convertToCanonical: (val, dimensionId) =>
      convertToCanonical(val, dimensionId, units[dimensionId]),
    getLabel: (dimensionId) => getUnitLabel(dimensionId, units[dimensionId]),
    resetToDefaults,
  }), [preset, units]);

  return (
    <UnitsContext.Provider value={value}>
      {children}
    </UnitsContext.Provider>
  );
}

export const useUnits = () => useContext(UnitsContext);
