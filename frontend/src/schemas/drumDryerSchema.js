import { CALCULATION_TYPES } from '../constants/calculationTypes';
import { calculateDrumDryer } from '../api/drumDryerApi';

export const drumDryerSchema = Object.freeze({
  id: 'drum-dryer',
  calculationType: CALCULATION_TYPES.DRUM,
  title: 'Сушильный барабан',
  subtitle: 'Расчёт теплотехнических параметров · Ввод исходных данных',
  badgeTag: '20+ параметров',
  icon: 'ExperimentOutlined',
  color: 'cyan',
  calculateApi: calculateDrumDryer,
  defaultValues: Object.freeze({
    // Материал
    dryMaterialMass: 8000,
    initialMoisture: 12,
    finalMoisture: 2,
    initialMaterialTemp: 15,
    materialBulkDensity: 1400,
    materialHeatCapacity: 0.84,

    // Топливо и воздух
    airFlowCoefficient: 1.15,
    airTemperature: 20,
    dryingAgentTempIn: 600,
    dryingAgentTempOut: 120,
    recirculateTemp: 180,
    deltaAlpha: 0.25,

    // Геометрия барабана
    drumDiameter: 2.0,
    drumLength: 12.0,
    drumWallThickness: 0.012,
    insulationThickness: 0.05,
    drumInclination: 3,
    fillFactor: 0.15,

    // Время и производительность
    dryingTime: 3600,
    rotationSpeed: 3,
    materialFeedRate: 0.5,
  }),
  tabs: Object.freeze([
    {
      key: 'material',
      label: 'Материал',
      icon: 'ExperimentOutlined',
      description: 'Характеристики высушиваемого материала: масса, влажность, плотность, теплоёмкость.',
      fields: [
        {
          name: 'dryMaterialMass',
          label: 'Масса сухого материала',
          dimension: 'massFlow',
          unit: 'кг',
          symbol: 'Gс.м',
          min: 0.1,
          max: 1000000,
          step: 1,
          required: true,
        },
        {
          name: 'initialMoisture',
          label: 'Начальная влажность',
          unit: '%',
          symbol: 'W₁нач',
          min: 0,
          max: 100,
          step: 0.1,
          required: true,
        },
        {
          name: 'finalMoisture',
          label: 'Конечная влажность',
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
          max: 500,
          step: 1,
          required: true,
        },
        {
          name: 'materialBulkDensity',
          label: 'Насыпная плотность материала',
          unit: 'кг/м³',
          symbol: 'ρнас',
          min: 50,
          max: 5000,
          step: 10,
          required: true,
        },
        {
          name: 'materialHeatCapacity',
          label: 'Удельная теплоёмкость материала',
          unit: 'кДж/(кг·°С)',
          symbol: 'cм',
          min: 0.1,
          max: 5,
          step: 0.01,
          required: true,
        },
      ],
    },
    {
      key: 'fuel',
      label: 'Сушильный агент',
      icon: 'FireOutlined',
      description: 'Параметры сушильного агента и топочных газов, рециркуляция.',
      fields: [
        {
          name: 'airFlowCoefficient',
          label: 'Коэффициент расхода воздуха',
          unit: '',
          symbol: 'α',
          min: 0.1,
          max: 10,
          step: 0.01,
          required: true,
        },
        {
          name: 'airTemperature',
          label: 'Температура воздуха',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tвозд',
          min: -50,
          max: 100,
          step: 1,
          required: true,
        },
        {
          name: 'dryingAgentTempIn',
          label: 'Температура сушильного агента на входе',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tс.а.вх',
          min: 50,
          max: 1000,
          step: 1,
          required: true,
        },
        {
          name: 'dryingAgentTempOut',
          label: 'Температура сушильного агента на выходе',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tс.а.вых',
          min: 20,
          max: 500,
          step: 1,
          required: true,
        },
        {
          name: 'recirculateTemp',
          label: 'Температура рециркулята',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tрец',
          min: 0,
          max: 500,
          step: 1,
          required: true,
        },
        {
          name: 'deltaAlpha',
          label: 'Увеличение коэф. расхода воздуха (рец.)',
          unit: '',
          symbol: 'Δα',
          min: 0,
          max: 5,
          step: 0.01,
          required: true,
        },
      ],
    },
    {
      key: 'geometry',
      label: 'Геометрия барабана',
      icon: 'RadiusSettingOutlined',
      description: 'Конструктивные размеры барабана: диаметр, длина, толщина стенок и изоляции, уклон.',
      fields: [
        { name: 'drumDiameter', label: 'Внутренний диаметр барабана', dimension: 'length', unit: 'м', symbol: 'D', min: 0.3, max: 5, step: 0.1, required: true },
        { name: 'drumLength', label: 'Длина барабана', dimension: 'length', unit: 'м', symbol: 'L', min: 1, max: 30, step: 0.1, required: true },
        { name: 'drumWallThickness', label: 'Толщина стенки барабана', dimension: 'length', unit: 'м', symbol: 'Sст', min: 0.005, max: 0.1, step: 0.001, required: true },
        { name: 'insulationThickness', label: 'Толщина теплоизоляции', dimension: 'length', unit: 'м', symbol: 'Sиз', min: 0, max: 0.5, step: 0.01, required: true },
        { name: 'drumInclination', label: 'Угол наклона барабана', unit: '°', symbol: 'β', min: 0.5, max: 10, step: 0.5, required: true },
        { name: 'fillFactor', label: 'Коэффициент заполнения', unit: '', symbol: 'φ', min: 0.05, max: 0.3, step: 0.01, required: true },
      ],
    },
    {
      key: 'time',
      label: 'Время и кинетика',
      icon: 'ClockCircleOutlined',
      description: 'Режимы вращения, время сушки и подача влажного сырья.',
      fields: [
        { name: 'dryingTime', label: 'Время сушки', dimension: 'time', unit: 'с', symbol: 'τсушки', min: 60, max: 100000, step: 60, required: true },
        { name: 'rotationSpeed', label: 'Частота вращения барабана', unit: 'об/мин', symbol: 'n', min: 0.5, max: 15, step: 0.5, required: true },
        { name: 'materialFeedRate', label: 'Расход материала', dimension: 'massFlow', unit: 'кг/с', symbol: 'Gм', min: 0.01, max: 50, step: 0.01, required: true },
      ],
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
