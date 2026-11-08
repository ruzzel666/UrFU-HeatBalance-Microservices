import { CALCULATION_TYPES } from '../constants/calculationTypes';
import { chamberFurnaceSchema } from './chamberFurnaceSchema';
import { conveyorFurnaceSchema } from './conveyorFurnaceSchema';
import { drumDryerSchema } from './drumDryerSchema';
import { electricFurnaceSchema } from './electricFurnaceSchema';

export {
  chamberFurnaceSchema,
  conveyorFurnaceSchema,
  drumDryerSchema,
  electricFurnaceSchema,
};

export const SCHEMAS_BY_TYPE = Object.freeze({
  [CALCULATION_TYPES.CONVEYOR]: conveyorFurnaceSchema,
  [CALCULATION_TYPES.CHAMBER]: chamberFurnaceSchema,
  [CALCULATION_TYPES.ELECTRIC]: electricFurnaceSchema,
  [CALCULATION_TYPES.DRUM]: drumDryerSchema,
});

export const ALL_SCHEMAS = Object.freeze([
  conveyorFurnaceSchema,
  chamberFurnaceSchema,
  electricFurnaceSchema,
  drumDryerSchema,
]);

/**
 * Resolves schema by numeric calculation type.
 * @param {number|string} type
 * @returns {object|null}
 */
export function getSchemaByType(type) {
  const numType = Number(type);
  return SCHEMAS_BY_TYPE[numType] || null;
}

/**
 * Resolves schema by string id ('chamber-furnace', 'conveyor-furnace', etc.)
 * @param {string} id
 * @returns {object|null}
 */
export function getSchemaById(id) {
  return ALL_SCHEMAS.find(schema => schema.id === id) || null;
}
