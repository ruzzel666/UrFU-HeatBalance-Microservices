import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { InputNumber, Select } from 'antd';
import { useUnits } from '../../context/UnitsContext';
import {
  DIMENSIONS,
  convertFromCanonical as registryConvertFromCanonical,
  convertToCanonical as registryConvertToCanonical,
} from '../../utils/unitRegistry';

/**
 * UnitAwareInput component:
 * Bridges Ant Design's InputNumber and Form.Item with dimensional unit conversions.
 * Internally stores and outputs canonical SI values to Form.Item,
 * while rendering and accepting user edits in the active display unit.
 */
export default function UnitAwareInput({
  dimension,
  value,
  onChange,
  min,
  max,
  step = 1,
  precision,
  placeholder,
  id,
  style,
  disabled = false,
  className,
  size = 'middle',
  unit: controlledUnit,
  onUnitChange,
  ...restProps
}) {
  const unitsContext = useUnits();
  const globalUnits = unitsContext?.units;
  const dim = dimension ? DIMENSIONS[dimension] : null;

  // Initial unit: controlled prop -> global unit context -> canonical -> undefined
  const defaultUnitId = useMemo(() => {
    if (controlledUnit && dim?.units?.[controlledUnit]) return controlledUnit;
    if (globalUnits?.[dimension] && dim?.units?.[globalUnits[dimension]]) {
      return globalUnits[dimension];
    }
    return dim?.canonical;
  }, [controlledUnit, globalUnits, dimension, dim]);

  const [localUnit, setLocalUnit] = useState(defaultUnitId);

  // Sync with global preset/unit changes unless explicitly controlled
  useEffect(() => {
    if (controlledUnit && dim?.units?.[controlledUnit]) {
      setLocalUnit(controlledUnit);
    } else if (globalUnits?.[dimension] && dim?.units?.[globalUnits[dimension]]) {
      setLocalUnit(globalUnits[dimension]);
    }
  }, [controlledUnit, globalUnits, dimension, dim]);

  const activeUnit = controlledUnit || localUnit || dim?.canonical;

  const handleUnitSelect = useCallback(
    (newUnit) => {
      setLocalUnit(newUnit);
      if (onUnitChange) {
        onUnitChange(newUnit);
      }
    },
    [onUnitChange]
  );

  // Convert incoming canonical value to current display unit
  const displayValue = useMemo(() => {
    if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
      return value ?? undefined;
    }
    if (!dim || !activeUnit) return value;
    const num = Number(value);
    const converted = registryConvertFromCanonical(num, dimension, activeUnit);
    return precision !== undefined ? Number(converted.toFixed(precision)) : converted;
  }, [value, dimension, activeUnit, dim, precision]);

  // Convert user edited display value back to canonical for Form.Item
  const handleInputChange = useCallback(
    (newDisplayVal) => {
      if (
        newDisplayVal === null ||
        newDisplayVal === undefined ||
        newDisplayVal === '' ||
        Number.isNaN(Number(newDisplayVal))
      ) {
        onChange?.(null);
        return;
      }
      if (!dim || !activeUnit) {
        onChange?.(newDisplayVal);
        return;
      }
      const canonicalVal = registryConvertToCanonical(
        Number(newDisplayVal),
        dimension,
        activeUnit
      );
      onChange?.(canonicalVal);
    },
    [onChange, dim, activeUnit, dimension]
  );

  // Convert min and max constraints if provided
  const displayMin = useMemo(() => {
    if (min === undefined || min === null || !dim || !activeUnit) return min;
    return registryConvertFromCanonical(min, dimension, activeUnit);
  }, [min, dim, activeUnit, dimension]);

  const displayMax = useMemo(() => {
    if (max === undefined || max === null || !dim || !activeUnit) return max;
    return registryConvertFromCanonical(max, dimension, activeUnit);
  }, [max, dim, activeUnit, dimension]);

  // Inline unit selector dropdown addon
  const unitSelector = dim ? (
    <Select
      value={activeUnit}
      onChange={handleUnitSelect}
      popupMatchSelectWidth={false}
      size={size}
      disabled={disabled}
      style={{ minWidth: 64 }}
      aria-label="Выбор единицы измерения"
      options={Object.values(dim.units).map((u) => ({
        label: u.label,
        value: u.id,
      }))}
    />
  ) : null;

  return (
    <InputNumber
      value={displayValue}
      onChange={handleInputChange}
      addonAfter={unitSelector}
      min={displayMin}
      max={displayMax}
      step={step}
      precision={precision}
      placeholder={placeholder}
      id={id}
      disabled={disabled}
      className={className}
      size={size}
      style={{ width: '100%', ...style }}
      {...restProps}
    />
  );
}
