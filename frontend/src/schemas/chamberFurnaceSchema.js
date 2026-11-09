import { CALCULATION_TYPES } from '../constants/calculationTypes';
import { calculateChamberFurnace } from '../api/chamberFurnaceApi';

export const chamberFurnaceSchema = Object.freeze({
  id: 'chamber-furnace',
  calculationType: CALCULATION_TYPES.CHAMBER,
  title: 'Камерная сушильная печь',
  subtitle: 'Расчёт теплового баланса · Ввод исходных данных',
  badgeTag: '25+ параметров',
  icon: 'FireOutlined',
  color: 'volcano',
  calculateApi: calculateChamberFurnace,
  defaultValues: Object.freeze({
    // Материал
    dryMaterialMass: 10000,
    initialMoisture: 8,
    finalMoisture: 2,
    initialMaterialTemp: 0,

    // Топливо и воздух
    airFlowCoefficient: 1.15,
    cartAndFurnaceMass: 2000,
    airTemperature: 20,
    recirculateTemp: 230,
    deltaAlpha: 0.3,

    // Геометрия
    brickThickness: 0.12,
    doorThickness: 0.04,
    backfillThickness: 0.08,
    innerDoorArea: 9.25,
    outletDiameter: 0.095,
    furnaceCrossSectionArea: 0.432,
    innerWallArea: 39.5,
    outerWallArea: 46,
    midWallArea: 42.8,
    vaultArea: 28.9,
    stackingHeight: 2,

    // Время
    dryingTime: 28800,
    tempRiseTime: 14400,
    holdingTime: 14400,
    coolingTime: 25200,

    // Температурный режим
    tempSchedule: [
      { period: 0, tStart: 550, tMid: 800, tEnd: 650 },
      { period: 1, tStart: 200, tMid: 400, tEnd: 400 },
      { period: 2, tStart: 100, tMid: 330, tEnd: 350 },
    ],
  }),
  tabs: Object.freeze([
    {
      key: 'material',
      label: 'Материал',
      icon: 'ExperimentOutlined',
      description: 'Характеристики высушиваемого материала: масса, влажность, начальная температура.',
      fields: [
        {
          name: 'dryMaterialMass',
          label: 'Масса сухого материала',
          dimension: 'massFlow',
          unit: 'кг',
          symbol: 'G с.м',
          min: 0.1,
          max: 1000000,
          step: 1,
          required: true,
        },
        {
          name: 'initialMoisture',
          label: 'Начальная влажность форм',
          unit: '%',
          symbol: 'W₁нач',
          min: 0,
          max: 100,
          step: 0.1,
          required: true,
        },
        {
          name: 'finalMoisture',
          label: 'Конечная влажность форм',
          unit: '%',
          symbol: 'W₂кон',
          min: 0,
          max: 100,
          step: 0.1,
          required: true,
          validate: (value, getFieldValue) => {
            const initial = getFieldValue('initialMoisture');
            if (value !== undefined && initial !== undefined && value > initial) {
              return 'Конечная влажность не может быть больше начальной';
            }
            return null;
          },
        },
        {
          name: 'initialMaterialTemp',
          label: 'Начальная температура материала',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tм.нач',
          min: -50,
          max: 1000,
          step: 1,
          required: true,
        },
      ],
    },
    {
      key: 'fuel',
      label: 'Топливо и воздух',
      icon: 'FireOutlined',
      description: 'Параметры сжигания топлива: коэффициент расхода воздуха, температуры, рециркуляция.',
      fields: [
        { name: 'airFlowCoefficient', label: 'Коэффициент расхода воздуха', unit: '', symbol: 'α', min: 0.1, max: 10, step: 0.01, required: true },
        { name: 'cartAndFurnaceMass', label: 'Масса выносной топки и тележки', dimension: 'mass', unit: 'кг', symbol: 'Мтоп+тел', min: 0, max: 100000, step: 10, required: true },
        { name: 'airTemperature', label: 'Температура воздуха', dimension: 'temperature', unit: '°С', symbol: 'tвозд', min: -50, max: 100, required: true },
        { name: 'recirculateTemp', label: 'Температура рециркулята в конце сушки', dimension: 'temperature', unit: '°С', symbol: 'tрец', min: 0, max: 1000, required: true },
        { name: 'deltaAlpha', label: 'Увеличение коэффициента расхода воздуха (рециркуляция)', unit: '', symbol: 'Δα', min: 0, max: 5, step: 0.01, required: true },
      ],
    },
    {
      key: 'geometry',
      label: 'Геометрия печи',
      icon: 'ColumnWidthOutlined',
      description: 'Геометрические размеры камеры: толщины стенок, площади поверхностей, высота садки.',
      fields: [
        { name: 'brickThickness', label: 'Толщина кирпича', dimension: 'length', unit: 'м', symbol: 'Sкирп', min: 0.001, max: 10, step: 0.001, required: true },
        { name: 'doorThickness', label: 'Толщина двери', dimension: 'length', unit: 'м', symbol: 'Sдвери', min: 0.001, max: 10, step: 0.001, required: true },
        { name: 'backfillThickness', label: 'Толщина засыпки', dimension: 'length', unit: 'м', symbol: 'Sзасып', min: 0.001, max: 10, step: 0.001, required: true },
        { name: 'innerDoorArea', label: 'Площадь внутренней поверхности двери', dimension: 'area', unit: 'м²', symbol: 'Fдвери', min: 0.01, max: 1000, step: 0.01, required: true },
        { name: 'outletDiameter', label: 'Диаметр отверстия выходного сечения топок', dimension: 'length', unit: 'м', symbol: 'D', min: 0.001, max: 10, step: 0.001, required: true },
        { name: 'furnaceCrossSectionArea', label: 'Площадь поперечного сечения топки', dimension: 'area', unit: 'м²', symbol: 'Fсеч', min: 0.001, max: 100, step: 0.001, required: true },
        { name: 'innerWallArea', label: 'Площадь внутренней поверхности стен', dimension: 'area', unit: 'м²', symbol: 'Fвнутр', min: 0.01, max: 10000, step: 0.01, required: true },
        { name: 'outerWallArea', label: 'Площадь внешней поверхности стен', dimension: 'area', unit: 'м²', symbol: 'Fвнешн', min: 0.01, max: 10000, step: 0.01, required: true },
        { name: 'midWallArea', label: 'Площадь средней поверхности стен', dimension: 'area', unit: 'м²', symbol: 'Fсред', min: 0.01, max: 10000, step: 0.01, required: true },
        { name: 'vaultArea', label: 'Площадь свода', dimension: 'area', unit: 'м²', symbol: 'Fсвода', min: 0.01, max: 10000, step: 0.01, required: true },
        { name: 'stackingHeight', label: 'Высота верха садки над уровнем пола', dimension: 'length', unit: 'м', symbol: 'L', min: 0.1, max: 50, step: 0.1, required: true },
      ],
    },
    {
      key: 'time',
      label: 'Время',
      icon: 'ClockCircleOutlined',
      description: 'Временные характеристики процесса сушки: время каждого периода в секундах.',
      fields: [
        { name: 'dryingTime', label: 'Время сушки', dimension: 'time', unit: 'с', symbol: 'τсушки', min: 1, max: 1000000, step: 1, required: true },
        { name: 'tempRiseTime', label: 'Время подъёма температуры', dimension: 'time', unit: 'с', symbol: 'τподъём', min: 1, max: 1000000, step: 1, required: true },
        { name: 'holdingTime', label: 'Время выдержки', dimension: 'time', unit: 'с', symbol: 'τвыдерж', min: 1, max: 1000000, step: 1, required: true },
        { name: 'coolingTime', label: 'Время охлаждения', dimension: 'time', unit: 'с', symbol: 'τохл', min: 1, max: 1000000, step: 1, required: true },
      ],
    },
    {
      key: 'tempSchedule',
      label: 'Температурный режим',
      icon: 'DashboardOutlined',
      description: 'Изменение температур газовой среды в процессе сушки по периодам (0 — начальный, 1 — подъём, 2 — выдержка).',
      customComponent: 'TempScheduleTable',
    },
  ]),

  transformToApi: (values) => {
    if (!values) return {};
    const { variantName, variantComment, ...calcInput } = values;
    return calcInput;
  },

  transformFromApi: (apiData) => {
    if (!apiData) return {};
    return { ...apiData };
  },
});
