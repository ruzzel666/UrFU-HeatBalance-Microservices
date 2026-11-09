import { CALCULATION_TYPES } from '../constants/calculationTypes';
import { calculateConveyor } from '../api/conveyorApi';

export const conveyorFurnaceSchema = Object.freeze({
  id: 'conveyor-furnace',
  calculationType: CALCULATION_TYPES.CONVEYOR,
  title: 'Конвейерная сушильная печь',
  subtitle: 'Расчёт теплового баланса · Ввод исходных данных',
  badgeTag: '18+ параметров',
  icon: 'SlidersOutlined',
  color: 'blue',
  calculateApi: calculateConveyor,
  defaultValues: Object.freeze({
    // Материал
    dryMass: 1200,
    initialMoisture: 10,
    finalMoisture: 2,
    initialTemp: 15,
    finalTemp: 85,
    heatCapacity: 1.3,

    // Транспорт конвейера
    transportMass: 600,
    transportHeatCapacity: 0.50,
    transportInitialTemp: 20,
    transportFinalTemp: 70,

    // Параметры горения
    lowerHeatValue: 37200,
    airExcessRatio: 1.25,
    airTemp: 20,
    exhaustGasTemp: 130,

    // Геометрия свода
    vaultArea: 20,
    vaultHtc: 8.5,
    vaultTempDiff: 40,

    // Геометрия стен
    wallsArea: 35,
    wallsHtc: 9.0,
    wallsTempDiff: 35,

    // Геометрия пода
    bottomArea: 20,
    bottomHtc: 5.0,
    bottomTempDiff: 20,
  }),
  tabs: Object.freeze([
    {
      key: 'material',
      label: 'Материал',
      icon: 'ExperimentOutlined',
      description: 'Параметры высушиваемого материала: масса сухого сырья, влажность, температуры и теплоёмкость.',
      fields: [
        {
          name: 'dryMass',
          label: 'Масса сухого материала',
          dimension: 'massFlow',
          unit: 'кг/ч',
          symbol: 'Gс.м',
          min: 0.1,
          max: 1000000,
          step: 1,
          required: true,
        },
        {
          name: 'initialMoisture',
          label: 'Начальная влажность материала',
          unit: '%',
          symbol: 'W₁нач',
          min: 0,
          max: 99.9,
          step: 0.1,
          required: true,
        },
        {
          name: 'finalMoisture',
          label: 'Конечная влажность материала',
          unit: '%',
          symbol: 'W₂кон',
          min: 0,
          max: 99.9,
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
          name: 'initialTemp',
          label: 'Температура на входе',
          dimension: 'temperature',
          unit: '°С',
          symbol: 't₁',
          min: -50,
          max: 1000,
          step: 1,
          required: true,
        },
        {
          name: 'finalTemp',
          label: 'Температура на выходе',
          dimension: 'temperature',
          unit: '°С',
          symbol: 't₂',
          min: -50,
          max: 1000,
          step: 1,
          required: true,
        },
        {
          name: 'heatCapacity',
          label: 'Удельная теплоемкость сухого материала',
          unit: 'кДж/(кг·°С)',
          symbol: 'cм',
          min: 0.01,
          max: 50,
          step: 0.01,
          required: true,
        },
      ],
    },
    {
      key: 'transport',
      label: 'Транспорт конвейера',
      icon: 'SlidersOutlined',
      description: 'Характеристики конвейерной ленты и транспортировочных тележек.',
      fields: [
        {
          name: 'transportMass',
          label: 'Масса транспортера/тележек',
          dimension: 'massFlow',
          unit: 'кг/ч',
          symbol: 'Gтр',
          min: 0,
          max: 1000000,
          step: 10,
          required: true,
        },
        {
          name: 'transportHeatCapacity',
          label: 'Теплоемкость материала конвейера',
          unit: 'кДж/(кг·°С)',
          symbol: 'cст',
          min: 0.01,
          max: 50,
          step: 0.01,
          required: true,
        },
        {
          name: 'transportInitialTemp',
          label: 'Температура на входе в печь',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tвх.тр',
          min: -50,
          max: 1000,
          step: 1,
          required: true,
        },
        {
          name: 'transportFinalTemp',
          label: 'Температура на выходе из печи',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tвых.тр',
          min: -50,
          max: 1000,
          step: 1,
          required: true,
        },
      ],
    },
    {
      key: 'fuel',
      label: 'Топливо и горение',
      icon: 'FireOutlined',
      description: 'Характеристики топлива, коэффициент избытка воздуха и температура уходящих газов.',
      fields: [
        {
          name: 'lowerHeatValue',
          label: 'Низшая теплота сгорания топлива',
          dimension: 'fuelHeatValue',
          unit: 'кДж/м³',
          symbol: 'Qнр',
          min: 0.1,
          max: 1000000,
          step: 100,
          required: true,
        },
        {
          name: 'airExcessRatio',
          label: 'Коэффициент избытка воздуха',
          unit: '',
          symbol: 'α',
          min: 0.1,
          max: 10,
          step: 0.01,
          required: true,
        },
        {
          name: 'airTemp',
          label: 'Температура дутьевого воздуха',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tв',
          min: -50,
          max: 1000,
          step: 1,
          required: true,
        },
        {
          name: 'exhaustGasTemp',
          label: 'Температура уходящих газов',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tух',
          min: 0,
          max: 2000,
          step: 5,
          required: true,
        },
      ],
    },
    {
      key: 'geometry',
      label: 'Геометрия и теплопотери',
      icon: 'ColumnWidthOutlined',
      description: 'Площади поверхностей, коэффициенты теплоотдачи и температурные напоры свода, стен и пода.',
      fields: [
        { name: 'vaultArea', label: 'Площадь свода', dimension: 'area', unit: 'м²', symbol: 'Fсвод', min: 0.1, max: 1000, step: 0.1, required: true },
        { name: 'vaultHtc', label: 'Коэф. теплоотдачи свода', unit: 'Вт/(м²·°С)', symbol: 'αсвод', min: 0.1, max: 100, step: 0.1, required: true },
        { name: 'vaultTempDiff', label: 'Разность температур свода', unit: '°С', symbol: 'Δtсвод', min: 0.1, max: 1000, step: 0.1, required: true },

        { name: 'wallsArea', label: 'Площадь стен', dimension: 'area', unit: 'м²', symbol: 'Fст', min: 0.1, max: 1000, step: 0.1, required: true },
        { name: 'wallsHtc', label: 'Коэф. теплоотдачи стен', unit: 'Вт/(м²·°С)', symbol: 'αст', min: 0.1, max: 100, step: 0.1, required: true },
        { name: 'wallsTempDiff', label: 'Разность температур стен', unit: '°С', symbol: 'Δtст', min: 0.1, max: 1000, step: 0.1, required: true },

        { name: 'bottomArea', label: 'Площадь пода', dimension: 'area', unit: 'м²', symbol: 'Fпод', min: 0.1, max: 1000, step: 0.1, required: true },
        { name: 'bottomHtc', label: 'Коэф. теплоотдачи пода', unit: 'Вт/(м²·°С)', symbol: 'αпод', min: 0.1, max: 100, step: 0.1, required: true },
        { name: 'bottomTempDiff', label: 'Разность температур пода', unit: '°С', symbol: 'Δtпод', min: 0.1, max: 1000, step: 0.1, required: true },
      ],
    },
  ]),

  transformToApi: (values) => {
    if (!values) return {};
    return {
      materialParameters: {
        dryMass: values.dryMass,
        initialMoisture: values.initialMoisture,
        finalMoisture: values.finalMoisture,
        initialTemp: values.initialTemp,
        finalTemp: values.finalTemp,
        heatCapacity: values.heatCapacity,
      },
      transportParameters: {
        transportMass: values.transportMass,
        transportHeatCapacity: values.transportHeatCapacity,
        transportInitialTemp: values.transportInitialTemp,
        transportFinalTemp: values.transportFinalTemp,
      },
      combustionParameters: {
        lowerHeatValue: values.lowerHeatValue,
        airExcessRatio: values.airExcessRatio,
        airTemp: values.airTemp,
        exhaustGasTemp: values.exhaustGasTemp,
      },
      geometryParameters: {
        surfaces: [
          { name: 'Свод', area: values.vaultArea, heatTransferCoefficient: values.vaultHtc, tempDifference: values.vaultTempDiff },
          { name: 'Стены', area: values.wallsArea, heatTransferCoefficient: values.wallsHtc, tempDifference: values.wallsTempDiff },
          { name: 'Под', area: values.bottomArea, heatTransferCoefficient: values.bottomHtc, tempDifference: values.bottomTempDiff },
        ],
      },
    };
  },

  transformFromApi: (apiData) => {
    if (!apiData) return {};
    if (apiData.materialParameters || apiData.MaterialParameters) {
      const mat = apiData.materialParameters || apiData.MaterialParameters || {};
      const tr = apiData.transportParameters || apiData.TransportParameters || {};
      const comb = apiData.combustionParameters || apiData.CombustionParameters || {};
      const geom = apiData.geometryParameters || apiData.GeometryParameters || {};

      const surfaces = geom.surfaces || geom.Surfaces || [];
      const vault = surfaces.find(s => (s.name || s.Name) === 'Свод');
      const walls = surfaces.find(s => (s.name || s.Name) === 'Стены');
      const bottom = surfaces.find(s => (s.name || s.Name) === 'Под');

      return {
        dryMass: mat.dryMass ?? mat.DryMass ?? 1200,
        initialMoisture: mat.initialMoisture ?? mat.InitialMoisture ?? 10,
        finalMoisture: mat.finalMoisture ?? mat.FinalMoisture ?? 2,
        initialTemp: mat.initialTemp ?? mat.InitialTemp ?? 15,
        finalTemp: mat.finalTemp ?? mat.FinalTemp ?? 85,
        heatCapacity: mat.heatCapacity ?? mat.HeatCapacity ?? 1.3,

        transportMass: tr.transportMass ?? tr.TransportMass ?? 600,
        transportHeatCapacity: tr.transportHeatCapacity ?? tr.TransportHeatCapacity ?? 0.50,
        transportInitialTemp: tr.transportInitialTemp ?? tr.TransportInitialTemp ?? 20,
        transportFinalTemp: tr.transportFinalTemp ?? tr.TransportFinalTemp ?? 70,

        lowerHeatValue: comb.lowerHeatValue ?? comb.LowerHeatValue ?? 37200,
        airExcessRatio: comb.airExcessRatio ?? comb.AirExcessRatio ?? 1.25,
        airTemp: comb.airTemp ?? comb.AirTemp ?? 20,
        exhaustGasTemp: comb.exhaustGasTemp ?? comb.ExhaustGasTemp ?? 130,

        vaultArea: vault ? (vault.area ?? vault.Area ?? 20) : 20,
        vaultHtc: vault ? (vault.heatTransferCoefficient ?? vault.HeatTransferCoefficient ?? 8.5) : 8.5,
        vaultTempDiff: vault ? (vault.tempDifference ?? vault.TempDifference ?? 40) : 40,

        wallsArea: walls ? (walls.area ?? walls.Area ?? 35) : 35,
        wallsHtc: walls ? (walls.heatTransferCoefficient ?? walls.HeatTransferCoefficient ?? 9.0) : 9.0,
        wallsTempDiff: walls ? (walls.tempDifference ?? walls.TempDifference ?? 35) : 35,

        bottomArea: bottom ? (bottom.area ?? bottom.Area ?? 20) : 20,
        bottomHtc: bottom ? (bottom.heatTransferCoefficient ?? bottom.HeatTransferCoefficient ?? 5.0) : 5.0,
        bottomTempDiff: bottom ? (bottom.tempDifference ?? bottom.TempDifference ?? 20) : 20,
      };
    }

    // Legacy format conversion
    const wetFlow = apiData.wetMaterialMassFlowKgPerHour ?? apiData.WetMaterialMassFlowKgPerHour;
    if (wetFlow !== undefined) {
      const moistureIn = apiData.moistureInMassFraction ?? apiData.MoistureInMassFraction ?? 0.1;
      const moistureOut = apiData.moistureOutMassFraction ?? apiData.MoistureOutMassFraction ?? 0.02;
      const wIn = moistureIn > 1 ? moistureIn / 100 : moistureIn;
      const wOut = moistureOut > 1 ? moistureOut / 100 : moistureOut;
      const dryMass = Math.round(wetFlow * (1 - wIn));

      return {
        dryMass,
        initialMoisture: wIn * 100,
        finalMoisture: wOut * 100,
        initialTemp: apiData.materialTempInC ?? apiData.MaterialTempInC ?? 15,
        finalTemp: apiData.materialTempOutC ?? apiData.MaterialTempOutC ?? 85,
        lowerHeatValue: apiData.fuelLowerHeatingValueKJPerKg ?? apiData.FuelLowerHeatingValueKJPerKg ?? 37200,
      };
    }

    return { ...apiData };
  },
});
