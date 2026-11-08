/**
 * Calculation type constants matching backend C# contracts:
 * backend/HeatBalanceSystem2/src/Shared/HeatBalance.Contracts/CalculationType.cs
 *
 * ConveyorKiln = 1
 * ChamberKiln = 2
 * ElectricKiln = 3
 * DrumDryer = 4
 */

export const CALCULATION_TYPES = Object.freeze({
  CONVEYOR: 1,
  CHAMBER: 2,
  ELECTRIC: 3,
  DRUM: 4,
});

export const CALCULATION_TYPE_CONFIG = Object.freeze({
  [CALCULATION_TYPES.CONVEYOR]: Object.freeze({
    id: CALCULATION_TYPES.CONVEYOR,
    key: 'conveyor',
    backendName: 'ConveyorKiln',
    title: 'Конвейерная сушильная печь',
    shortTitle: 'Конвейерная печь',
    route: '/conveyor-furnace',
    icon: 'SlidersOutlined',
    color: 'blue',
    tagColor: 'processing',
    apiEndpoint: '/conveyor/calculate',
  }),
  [CALCULATION_TYPES.CHAMBER]: Object.freeze({
    id: CALCULATION_TYPES.CHAMBER,
    key: 'chamber',
    backendName: 'ChamberKiln',
    title: 'Камерная сушильная печь',
    shortTitle: 'Камерная печь',
    route: '/chamber-furnace',
    icon: 'FireOutlined',
    color: 'volcano',
    tagColor: 'volcano',
    apiEndpoint: '/chamber/calculate',
  }),
  [CALCULATION_TYPES.ELECTRIC]: Object.freeze({
    id: CALCULATION_TYPES.ELECTRIC,
    key: 'electric',
    backendName: 'ElectricKiln',
    title: 'Электрическая сушильная печь',
    shortTitle: 'Электропечь',
    route: '/electric-furnace',
    icon: 'ThunderboltOutlined',
    color: 'gold',
    tagColor: 'warning',
    apiEndpoint: '/electric/calculate',
  }),
  [CALCULATION_TYPES.DRUM]: Object.freeze({
    id: CALCULATION_TYPES.DRUM,
    key: 'drum',
    backendName: 'DrumDryer',
    title: 'Сушильный барабан',
    shortTitle: 'Сушильный барабан',
    route: '/drum-dryer',
    icon: 'ExperimentOutlined',
    color: 'cyan',
    tagColor: 'cyan',
    apiEndpoint: '/drum/calculate',
  }),
});

/**
 * Returns configuration for given calculation type.
 * @param {number} type
 * @returns {object|null}
 */
export function getCalculationTypeConfig(type) {
  const numType = Number(type);
  return CALCULATION_TYPE_CONFIG[numType] || null;
}

/**
 * Returns navigation route for given calculation type.
 * @param {number} type
 * @returns {string}
 */
export function getCalculationRoute(type) {
  const config = getCalculationTypeConfig(type);
  return config ? config.route : '/';
}
