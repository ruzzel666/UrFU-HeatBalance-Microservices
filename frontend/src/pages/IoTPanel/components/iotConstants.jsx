import React from 'react';
import { Tag, message } from 'antd';
import {
  FireOutlined,
  CloudOutlined,
  ExperimentOutlined,
  DeploymentUnitOutlined,
  DatabaseOutlined,
  ThunderboltOutlined,
  ApiOutlined,
  ClockCircleOutlined,
  SyncOutlined,
  DotChartOutlined,
  InboxOutlined,
  BorderOutlined,
  AimOutlined,
  SwapOutlined,
} from '@ant-design/icons';

/* ===== Каталог типов промышленных датчиков ===== */
export const SENSOR_CATALOG = [
  {
    id: 0,
    name: 'Датчик температуры',
    icon: <FireOutlined aria-hidden="true" />,
    description: 'Измеряет температуру среды внутри печи',
    fields: [
      { key: 'airTemperature', label: 'Температура воздуха', unit: '°C', defaultValue: 20 },
      { key: 'initialMaterialTemp', label: 'Температура материала', unit: '°C', defaultValue: 0 },
      { key: 'recirculateTemp', label: 'Температура рециркулята', unit: '°C', defaultValue: 230 },
    ]
  },
  {
    id: 1,
    name: 'Датчик давления',
    icon: <CloudOutlined aria-hidden="true" />,
    description: 'Измеряет давление газов в рабочей камере',
    fields: [
      { key: 'gasPressureKPa', label: 'Давление газа', unit: 'кПа', defaultValue: 101.3, step: 0.1 },
      { key: 'airPressureKPa', label: 'Давление воздуха', unit: 'кПа', defaultValue: 101.3, step: 0.1 },
    ]
  },
  {
    id: 2,
    name: 'Датчик влажности',
    icon: <ExperimentOutlined aria-hidden="true" />,
    description: 'Измеряет влажность материала до и после обработки',
    fields: [
      { key: 'initialMoisture', label: 'Начальная влажность', unit: '%', defaultValue: 8, step: 0.1 },
      { key: 'finalMoisture', label: 'Конечная влажность', unit: '%', defaultValue: 2, step: 0.1 },
    ]
  },
  {
    id: 3,
    name: 'Расходомер газа',
    icon: <DeploymentUnitOutlined aria-hidden="true" />,
    description: 'Измеряет расход газообразного топлива',
    fields: [
      { key: 'airFlowCoefficient', label: 'Коэффициент расхода воздуха (α)', unit: '', defaultValue: 1.15, step: 0.01 },
      { key: 'deltaAlpha', label: 'Увеличение α при рециркуляции (Δα)', unit: '', defaultValue: 0.3, step: 0.01 },
    ]
  },
  {
    id: 4,
    name: 'Весовой датчик',
    icon: <DatabaseOutlined aria-hidden="true" />,
    description: 'Измеряет массу загружаемого материала',
    fields: [
      { key: 'dryMaterialMass', label: 'Масса сухого материала', unit: 'кг', defaultValue: 10000 },
      { key: 'cartAndFurnaceMass', label: 'Масса тележки и оснастки', unit: 'кг', defaultValue: 2000 },
    ]
  },
  {
    id: 5,
    name: 'Датчик мощности',
    icon: <ThunderboltOutlined aria-hidden="true" />,
    description: 'Измеряет потребляемую электрическую мощность нагревателей',
    fields: [
      { key: 'heatingElementPower', label: 'Мощность нагревателя', unit: 'кВт', defaultValue: 120 },
    ]
  },
  {
    id: 6,
    name: 'Датчик напряжения',
    icon: <ApiOutlined aria-hidden="true" />,
    description: 'Измеряет напряжение питания нагревательных элементов',
    fields: [
      { key: 'voltageV', label: 'Напряжение', unit: 'В', defaultValue: 380 },
      { key: 'currentA', label: 'Сила тока', unit: 'А', defaultValue: 315, step: 0.1 },
    ]
  },
  {
    id: 7,
    name: 'Таймер процесса',
    icon: <ClockCircleOutlined aria-hidden="true" />,
    description: 'Фиксирует длительность технологических этапов',
    fields: [
      { key: 'dryingTime', label: 'Время сушки', unit: 'с', defaultValue: 28800 },
      { key: 'tempRiseTime', label: 'Время подъёма температуры', unit: 'с', defaultValue: 14400 },
      { key: 'holdingTime', label: 'Время выдержки', unit: 'с', defaultValue: 14400 },
      { key: 'coolingTime', label: 'Время охлаждения', unit: 'с', defaultValue: 25200 },
    ]
  },
  {
    id: 8,
    name: 'Датчик скорости вращения',
    icon: <SyncOutlined aria-hidden="true" />,
    description: 'Измеряет частоту вращения барабана сушилки',
    fields: [
      { key: 'drumRotationSpeed', label: 'Частота вращения', unit: 'об/мин', defaultValue: 3.5, step: 0.1 },
    ]
  },
  {
    id: 9,
    name: 'Газоанализатор',
    icon: <DotChartOutlined aria-hidden="true" />,
    description: 'Анализирует состав дымовых газов (CO₂, O₂ и др.)',
    fields: [
      { key: 'co2Percentage', label: 'Содержание CO₂', unit: '%', defaultValue: 12.5, step: 0.1 },
      { key: 'o2Percentage', label: 'Содержание O₂', unit: '%', defaultValue: 5.0, step: 0.1 },
      { key: 'coPercentage', label: 'Содержание CO', unit: '%', defaultValue: 0.1, step: 0.01 },
    ]
  },
  {
    id: 10,
    name: 'Датчик теплового потока',
    icon: <FireOutlined aria-hidden="true" />,
    description: 'Измеряет тепловой поток через ограждения печи (стенки, свод, двери)',
    fields: [
      { key: 'wallsHtc', label: 'Коэффициент теплоотдачи стенок', unit: 'Вт/(м²·°С)', defaultValue: 8.5, step: 0.1 },
      { key: 'wallsTempDiff', label: 'Перепад температуры на стенках', unit: '°C', defaultValue: 40 },
      { key: 'vaultHtc', label: 'Коэффициент теплоотдачи свода', unit: 'Вт/(м²·°С)', defaultValue: 9.0, step: 0.1 },
      { key: 'vaultTempDiff', label: 'Перепад температуры на своде', unit: '°C', defaultValue: 35 },
    ]
  },
  {
    id: 11,
    name: 'Датчик расхода воды',
    icon: <InboxOutlined aria-hidden="true" />,
    description: 'Измеряет расход и температуру охлаждающей воды',
    fields: [
      { key: 'coolingWaterFlow', label: 'Расход охлаждающей воды', unit: 'м³/ч', defaultValue: 2.5, step: 0.1 },
      { key: 'waterInletTemp', label: 'Температура воды на входе', unit: '°C', defaultValue: 15 },
      { key: 'waterOutletTemp', label: 'Температура воды на выходе', unit: '°C', defaultValue: 45 },
    ]
  },
  {
    id: 12,
    name: 'Датчик толщины футеровки',
    icon: <BorderOutlined aria-hidden="true" />,
    description: 'Измеряет толщину и характеристики огнеупорной кладки',
    fields: [
      { key: 'brickThickness', label: 'Толщина кирпичной кладки', unit: 'м', defaultValue: 0.12, step: 0.01 },
      { key: 'backfillThickness', label: 'Толщина засыпки', unit: 'м', defaultValue: 0.08, step: 0.01 },
      { key: 'doorThickness', label: 'Толщина двери', unit: 'м', defaultValue: 0.04, step: 0.01 },
    ]
  },
  {
    id: 13,
    name: 'Пирометр (ИК-датчик)',
    icon: <AimOutlined aria-hidden="true" />,
    description: 'Бесконтактное ИК-измерение температуры поверхностей печи',
    fields: [
      { key: 'outerWallTemp', label: 'Температура наружной стенки', unit: '°C', defaultValue: 60 },
      { key: 'outerVaultTemp', label: 'Температура наружного свода', unit: '°C', defaultValue: 55 },
      { key: 'outerDoorTemp', label: 'Температура наружной двери', unit: '°C', defaultValue: 65 },
    ]
  },
  {
    id: 14,
    name: 'Датчик расхода воздуха',
    icon: <SwapOutlined aria-hidden="true" />,
    description: 'Измеряет расход и температуру вентиляционного воздуха',
    fields: [
      { key: 'airFlowRate', label: 'Расход вентиляционного воздуха', unit: 'м³/ч', defaultValue: 500 },
      { key: 'inletAirTemp', label: 'Температура входящего воздуха', unit: '°C', defaultValue: 20 },
      { key: 'outletAirTemp', label: 'Температура уходящего воздуха', unit: '°C', defaultValue: 130 },
      { key: 'airHeatCapacity', label: 'Теплоёмкость воздуха', unit: 'кДж/(м³·°С)', defaultValue: 1.32, step: 0.01 },
    ]
  },
];

export const getSensorLabel = (sensorType) => {
  if (sensorType === undefined || sensorType === null) return '';
  const type = Number(sensorType);
  const sensor = SENSOR_CATALOG.find((s) => Number(s.id) === type);
  return sensor ? sensor.name : '';
};

export const getFurnaceLabel = (type) => {
  switch (Number(type)) {
    case 1:
      return 'Конвейерная печь';
    case 2:
      return 'Камерная печь';
    case 3:
      return 'Электрическая печь';
    case 4:
      return 'Сушильный барабан';
    default:
      return 'Неизвестный тип';
  }
};

export const getStatusTag = (status) => {
  switch (status) {
    case 0:
    case 'Pending':
      return <Tag color="warning">В очереди</Tag>;
    case 1:
    case 'Success':
      return <Tag color="success">Успешно</Tag>;
    case 2:
    case 'ParsingError':
      return <Tag color="error">Ошибка JSON</Tag>;
    case 3:
    case 'CalculationError':
      return <Tag color="error">Ошибка расчета</Tag>;
    default:
      return <Tag color="default">Неизвестно</Tag>;
  }
};

export const copyToClipboard = async (text, label) => {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      message.success(`${label} скопирован в буфер обмена!`);
      return true;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (ok) {
      message.success(`${label} скопирован в буфер обмена!`);
      return true;
    }
    throw new Error('Copy command failed');
  } catch {
    message.error(`Не удалось скопировать ${label.toLowerCase()}. Скопируйте вручную.`);
    return false;
  }
};

export const parseResultSummary = (resultJson) => {
  if (!resultJson) return null;
  try {
    return JSON.parse(resultJson);
  } catch {
    return null;
  }
};
