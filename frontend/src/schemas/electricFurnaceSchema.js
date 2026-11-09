import { CALCULATION_TYPES } from '../constants/calculationTypes';
import { calculateElectric } from '../api/electricApi';

export const electricFurnaceSchema = Object.freeze({
  id: 'electric-furnace',
  calculationType: CALCULATION_TYPES.ELECTRIC,
  title: 'Электрическая сушильная печь',
  subtitle: 'Расчёт теплового баланса · Ввод исходных данных',
  badgeTag: '15+ параметров',
  icon: 'ThunderboltOutlined',
  color: 'gold',
  calculateApi: calculateElectric,
  defaultValues: Object.freeze({
    // Material
    dryMass: 1000,
    initialMoisture: 10,
    finalMoisture: 2,
    initialTemp: 15,
    finalTemp: 90,
    heatCapacity: 1.2,

    // Electrical
    electricPower: 100,
    efficiencyHEAT: 0.96,

    // Ventilation
    airFlowRate: 500,
    inletAirTemp: 20,
    outletAirTemp: 130,
    airHeatCapacity: 1.32,

    // Geometry
    wallsArea: 20,
    wallsHtc: 8.5,
    wallsTempDiff: 40,

    vaultArea: 15,
    vaultHtc: 9.0,
    vaultTempDiff: 35,

    doorsArea: 5,
    doorsHtc: 10.0,
    doorsTempDiff: 45,
  }),
  tabs: Object.freeze([
    {
      key: 'material',
      label: 'Материал',
      icon: 'ExperimentOutlined',
      description: 'Характеристики сырья: масса, влажность, начальная и конечная температура, удельная теплоёмкость.',
      fields: [
        {
          name: 'dryMass',
          label: 'Масса сухого материала',
          dimension: 'massFlow',
          unit: 'кг/ч',
          symbol: 'Gс.м',
          min: 0.0001,
          max: 1000000,
          step: 1,
          required: true,
        },
        {
          name: 'initialMoisture',
          label: 'Начальная влажность материала',
          unit: '%',
          symbol: 'W₁',
          min: 0,
          max: 99.99,
          step: 0.1,
          required: true,
        },
        {
          name: 'finalMoisture',
          label: 'Конечная влажность материала',
          unit: '%',
          symbol: 'W₂',
          min: 0,
          max: 99.99,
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
          label: 'Начальная температура материала',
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
          label: 'Конечная температура материала',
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
          label: 'Теплоемкость сухого материала',
          unit: 'кДж/(кг·°С)',
          symbol: 'cм',
          min: 0.0001,
          max: 100,
          step: 0.01,
          required: true,
        },
      ],
    },
    {
      key: 'electrical',
      label: 'Электронагрев',
      icon: 'ThunderboltOutlined',
      description: 'Электрическая мощность нагревательных элементов (ТЭНов) и их эффективный тепловой КПД.',
      fields: [
        {
          name: 'electricPower',
          label: 'Электрическая мощность ТЭНов',
          dimension: 'heatFlow',
          unit: 'кВт',
          symbol: 'Pэл',
          min: 0.0001,
          max: 1000000,
          step: 1,
          required: true,
        },
        {
          name: 'efficiencyHEAT',
          label: 'Тепловой КПД ТЭНов',
          unit: 'доля',
          symbol: 'ηтэн',
          min: 0.0001,
          max: 1.0,
          step: 0.01,
          required: true,
        },
      ],
    },
    {
      key: 'ventilation',
      label: 'Вентиляция',
      icon: 'SlidersOutlined',
      description: 'Подача свежего вентиляционного воздуха и удаление влагосодержащих паровоздушных смесей.',
      fields: [
        {
          name: 'airFlowRate',
          label: 'Расход вентиляционного воздуха',
          dimension: 'volumetricFlow',
          unit: 'м³/ч',
          symbol: 'Lв',
          min: 0,
          max: 1000000,
          step: 10,
          required: true,
        },
        {
          name: 'inletAirTemp',
          label: 'Температура входящего воздуха',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tв.вх',
          min: -50,
          max: 1000,
          step: 1,
          required: true,
        },
        {
          name: 'outletAirTemp',
          label: 'Температура уходящего воздуха',
          dimension: 'temperature',
          unit: '°С',
          symbol: 'tух',
          min: -50,
          max: 1000,
          step: 1,
          required: true,
        },
        {
          name: 'airHeatCapacity',
          label: 'Удельная теплоемкость воздуха',
          unit: 'кДж/(м³·°С)',
          symbol: 'cв',
          min: 0.0001,
          max: 100,
          step: 0.01,
          required: true,
        },
      ],
    },
    {
      key: 'geometry',
      label: 'Ограждающие конструкции',
      icon: 'ColumnWidthOutlined',
      description: 'Площади, коэффициенты теплоотдачи и перепады температур стен, свода и дверец камеры.',
      fields: [
        { name: 'wallsArea', label: 'Площадь стен печи', dimension: 'area', unit: 'м²', symbol: 'Fст', min: 0.0001, max: 100000, step: 0.1, required: true },
        { name: 'wallsHtc', label: 'Коэффициент теплоотдачи стен', unit: 'Вт/(м²·°С)', symbol: 'αст', min: 0, max: 1000, step: 0.1, required: true },
        { name: 'wallsTempDiff', label: 'Перепад температур на стенах', unit: '°С', symbol: 'Δtст', min: 0, max: 1000, step: 0.1, required: true },

        { name: 'vaultArea', label: 'Площадь свода печи', dimension: 'area', unit: 'м²', symbol: 'Fсв', min: 0.0001, max: 100000, step: 0.1, required: true },
        { name: 'vaultHtc', label: 'Коэффициент теплоотдачи свода', unit: 'Вт/(м²·°С)', symbol: 'αсв', min: 0, max: 1000, step: 0.1, required: true },
        { name: 'vaultTempDiff', label: 'Перепад температур на своде', unit: '°С', symbol: 'Δtсв', min: 0, max: 1000, step: 0.1, required: true },

        { name: 'doorsArea', label: 'Площадь дверец печи', dimension: 'area', unit: 'м²', symbol: 'Fдв', min: 0.0001, max: 100000, step: 0.1, required: true },
        { name: 'doorsHtc', label: 'Коэффициент теплоотдачи дверец', unit: 'Вт/(м²·°С)', symbol: 'αдв', min: 0, max: 1000, step: 0.1, required: true },
        { name: 'doorsTempDiff', label: 'Перепад температур на дверцах', unit: '°С', symbol: 'Δtдв', min: 0, max: 1000, step: 0.1, required: true },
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
      electricalParameters: {
        electricPower: values.electricPower,
        efficiencyHEAT: values.efficiencyHEAT,
      },
      ventilationParameters: {
        airFlowRate: values.airFlowRate,
        inletAirTemp: values.inletAirTemp,
        outletAirTemp: values.outletAirTemp,
        airHeatCapacity: values.airHeatCapacity,
      },
      geometryParameters: {
        surfaces: [
          {
            name: 'Стены',
            area: values.wallsArea,
            heatTransferCoefficient: values.wallsHtc,
            tempDifference: values.wallsTempDiff,
          },
          {
            name: 'Свод',
            area: values.vaultArea,
            heatTransferCoefficient: values.vaultHtc,
            tempDifference: values.vaultTempDiff,
          },
          {
            name: 'Дверцы',
            area: values.doorsArea,
            heatTransferCoefficient: values.doorsHtc,
            tempDifference: values.doorsTempDiff,
          },
        ],
      },
    };
  },

  transformFromApi: (apiData) => {
    if (!apiData) return {};
    if (apiData.materialParameters || apiData.MaterialParameters) {
      const mat = apiData.materialParameters || apiData.MaterialParameters || {};
      const el = apiData.electricalParameters || apiData.ElectricalParameters || {};
      const vent = apiData.ventilationParameters || apiData.VentilationParameters || {};
      const geom = apiData.geometryParameters || apiData.GeometryParameters || {};

      const surfaces = geom.surfaces || geom.Surfaces || [];
      const walls = surfaces.find(s => (s.name || s.Name) === 'Стены');
      const vault = surfaces.find(s => (s.name || s.Name) === 'Свод');
      const doors = surfaces.find(s => (s.name || s.Name) === 'Дверцы');

      return {
        dryMass: mat.dryMass ?? mat.DryMass ?? 1000,
        initialMoisture: mat.initialMoisture ?? mat.InitialMoisture ?? 10,
        finalMoisture: mat.finalMoisture ?? mat.FinalMoisture ?? 2,
        initialTemp: mat.initialTemp ?? mat.InitialTemp ?? 15,
        finalTemp: mat.finalTemp ?? mat.FinalTemp ?? 90,
        heatCapacity: mat.heatCapacity ?? mat.HeatCapacity ?? 1.2,

        electricPower: el.electricPower ?? el.ElectricPower ?? 100,
        efficiencyHEAT: el.efficiencyHEAT ?? el.EfficiencyHEAT ?? 0.96,

        airFlowRate: vent.airFlowRate ?? vent.AirFlowRate ?? 500,
        inletAirTemp: vent.inletAirTemp ?? vent.InletAirTemp ?? 20,
        outletAirTemp: vent.outletAirTemp ?? vent.OutletAirTemp ?? 130,
        airHeatCapacity: vent.airHeatCapacity ?? vent.AirHeatCapacity ?? 1.32,

        wallsArea: walls ? (walls.area ?? walls.Area ?? 20) : 20,
        wallsHtc: walls ? (walls.heatTransferCoefficient ?? walls.HeatTransferCoefficient ?? 8.5) : 8.5,
        wallsTempDiff: walls ? (walls.tempDifference ?? walls.TempDifference ?? 40) : 40,

        vaultArea: vault ? (vault.area ?? vault.Area ?? 15) : 15,
        vaultHtc: vault ? (vault.heatTransferCoefficient ?? vault.HeatTransferCoefficient ?? 9.0) : 9.0,
        vaultTempDiff: vault ? (vault.tempDifference ?? vault.TempDifference ?? 35) : 35,

        doorsArea: doors ? (doors.area ?? doors.Area ?? 5) : 5,
        doorsHtc: doors ? (doors.heatTransferCoefficient ?? doors.HeatTransferCoefficient ?? 10.0) : 10.0,
        doorsTempDiff: doors ? (doors.tempDifference ?? doors.TempDifference ?? 45) : 45,
      };
    }

    // Legacy format conversion
    const wetFlow = apiData.wetMaterialMassFlowKgPerHour ?? apiData.WetMaterialMassFlowKgPerHour;
    if (wetFlow !== undefined) {
      const moistureIn = apiData.moistureInMassFraction ?? apiData.MoistureInMassFraction ?? 0.1;
      const moistureOut = apiData.moistureOutMassFraction ?? apiData.MoistureOutMassFraction ?? 0.02;
      const heatLoss = apiData.heatLossFraction ?? apiData.HeatLossFraction ?? 0.10;
      const elPower = apiData.electricPowerKw ?? apiData.ElectricPowerKw ?? 100;

      const wIn = moistureIn > 1 ? moistureIn / 100 : moistureIn;
      const wOut = moistureOut > 1 ? moistureOut / 100 : moistureOut;
      const dryMass = Math.round(wetFlow * (1 - wIn));

      return {
        dryMass,
        initialMoisture: wIn * 100,
        finalMoisture: wOut * 100,
        initialTemp: apiData.materialTempInC ?? apiData.MaterialTempInC ?? 15,
        finalTemp: apiData.materialTempOutC ?? apiData.MaterialTempOutC ?? 90,
        electricPower: elPower,
        efficiencyHEAT: 1 - (heatLoss > 1 ? heatLoss / 100 : heatLoss),
      };
    }

    return { ...apiData };
  },
});
