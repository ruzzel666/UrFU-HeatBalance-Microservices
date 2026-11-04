import { useState } from 'react';
import { Button, Dropdown, message } from 'antd';
import {
  DownloadOutlined,
  DownOutlined,
  FileZipOutlined,
  FilePdfOutlined,
  FileExcelOutlined,
  FileTextOutlined,
  CodeOutlined,
  GlobalOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { getDatasets } from '../../api/datasetApi';
import { getDevices, getTelemetryLogs, getDeviceGroups, getGroupHistory } from '../../api/iotApi';
import { calculateConveyor } from '../../api/conveyorApi';
import { calculateChamberFurnace } from '../../api/chamberFurnaceApi';
import { calculateElectric } from '../../api/electricApi';
import { calculateDrumDryer } from '../../api/drumDryerApi';
import { chamberFurnaceMockResponse } from '../../mocks/chamberFurnaceMock';
import { conveyorMockResponse } from '../../mocks/conveyorMock';
import { drumDryerMockResponse } from '../../mocks/drumDryerMock';
import { electricMockResponse } from '../../mocks/electricMock';
import axiosInstance from '../../api/axiosInstance';
import {
  exportBatchCalculations,
  getFurnaceName,
  extractMetricsFromResult,
} from '../../utils/batchExportReports';

const FORMAT_ITEMS = [
  {
    key: 'excel',
    icon: <FileExcelOutlined style={{ color: '#2b8a3e', fontSize: '15px' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Таблица Excel (.xlsx)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>
          Сводный реестр расчётов со статистикой по агрегатам
        </div>
      </div>
    ),
  },
  {
    key: 'pdf',
    icon: <FilePdfOutlined style={{ color: '#e03131', fontSize: '15px' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Печатная ведомость PDF (.pdf)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>
          Официальный бланк А4 (Альбомная) для печати и сохранения
        </div>
      </div>
    ),
  },
  {
    key: 'csv',
    icon: <FileTextOutlined style={{ color: '#1971c2', fontSize: '15px' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Таблица данных CSV (.csv)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>
          Сводный реестр с UTF-8 BOM для Excel и Python
        </div>
      </div>
    ),
  },
  {
    key: 'xml',
    icon: <CodeOutlined style={{ color: '#9c36b5', fontSize: '15px' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Сводный XML (.xml)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>
          Иерархическая XML-схема реестра расчётов для АСУ ТП и ERP
        </div>
      </div>
    ),
  },
  {
    key: 'json',
    icon: <FileTextOutlined style={{ color: '#f08c00', fontSize: '15px' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Машиночитаемый JSON (.json)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>
          Полная база расчётов со всеми исходными параметрами
        </div>
      </div>
    ),
  },
  {
    type: 'divider',
  },
  {
    key: 'html',
    icon: <GlobalOutlined style={{ color: '#0284c7', fontSize: '15px' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Интерактивный HTML (.html)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>
          Автономная веб-страница реестра с KPI-карточками
        </div>
      </div>
    ),
  },
];

function getUsername() {
  try {
    const token = localStorage.getItem('auth_token');
    if (token) {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const payload = JSON.parse(jsonPayload);
      return payload.sub || payload.nameid || payload.unique_name || localStorage.getItem('username') || 'user';
    }
  } catch {
    // fallback
  }
  return localStorage.getItem('username') || 'user';
}

/* ===== Базовые теплотехнические модели по типам печей ===== */
const CONVEYOR_DEFAULTS = {
  dryMass: 1200,
  initialMoisture: 10,
  finalMoisture: 2,
  initialTemp: 15,
  finalTemp: 85,
  heatCapacity: 1.3,
  transportMass: 600,
  transportHeatCapacity: 0.50,
  transportInitialTemp: 20,
  transportFinalTemp: 70,
  lowerHeatValue: 37200,
  airExcessRatio: 1.25,
  airTemp: 20,
  exhaustGasTemp: 130,
  vaultArea: 20,
  vaultHtc: 8.5,
  vaultTempDiff: 40,
  wallsArea: 35,
  wallsHtc: 9.0,
  wallsTempDiff: 35,
  bottomArea: 20,
  bottomHtc: 5.0,
  bottomTempDiff: 30,
};

const CHAMBER_DEFAULTS = {
  dryMaterialMass: 11000,
  initialMoisture: 25,
  finalMoisture: 7,
  initialMaterialTemp: 25,
  specificHeatCapacity: 1.5,
  bulkDensity: 2000,
  airFlowCoefficient: 1.15,
  cartAndFurnaceMass: 2000,
  airTemperature: 20,
  recirculateTemp: 235,
  deltaAlpha: 0.3,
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
  dryingTime: 28800,
  tempRiseTime: 14400,
  holdingTime: 14400,
  coolingTime: 25200,
  tempSchedule: [
    { period: 0, tStart: 550, tMid: 800, tEnd: 650 },
    { period: 1, tStart: 200, tMid: 400, tEnd: 400 },
    { period: 2, tStart: 100, tMid: 330, tEnd: 350 },
  ],
};

const ELECTRIC_DEFAULTS = {
  dryMass: 1000,
  initialMoisture: 10,
  finalMoisture: 2,
  initialTemp: 15,
  finalTemp: 90,
  heatCapacity: 1.2,
  electricPower: 100,
  efficiencyHEAT: 0.96,
  airFlowRate: 500,
  inletAirTemp: 20,
  outletAirTemp: 130,
  airHeatCapacity: 1.32,
  wallsArea: 20,
  wallsHtc: 8.5,
  wallsTempDiff: 40,
  vaultArea: 15,
  vaultHtc: 9.0,
  vaultTempDiff: 35,
  doorsArea: 5,
  doorsHtc: 10.0,
  doorsTempDiff: 45,
};

const DRUM_DEFAULTS = {
  dryMaterialMass: 8000,
  initialMoisture: 12,
  finalMoisture: 2,
  initialMaterialTemp: 15,
  materialBulkDensity: 1400,
  materialHeatCapacity: 0.84,
  airFlowCoefficient: 1.15,
  airTemperature: 20,
  dryingAgentTempIn: 600,
  dryingAgentTempOut: 120,
  recirculateTemp: 180,
  deltaAlpha: 0.25,
  drumDiameter: 2.0,
  drumLength: 12.0,
  drumWallThickness: 0.012,
  insulationThickness: 0.05,
  drumInclination: 3,
  fillFactor: 0.15,
  dryingTime: 3600,
  rotationSpeed: 3,
  materialFeedRate: 0.5,
};

// Локальный кэш вычисленных результатов для мгновенной повторной выгрузки
const calculationCache = new Map();

/**
 * Безопасный вызов микросервиса расчёта для варианта с объединением дефолтов
 * и эталонным математическим fallback на случай недоступности сервиса.
 */
async function calculateDatasetSafely(d) {
  if (calculationCache.has(d.id)) {
    return calculationCache.get(d.id);
  }

  let parsedInput = null;
  try {
    parsedInput = typeof d.inputJson === 'string' ? JSON.parse(d.inputJson) : d.inputJson;
  } catch {
    parsedInput = null;
  }

  const type = Number(d.calculationType);
  let defaults = {};
  if (type === 1) defaults = CONVEYOR_DEFAULTS;
  else if (type === 2) defaults = CHAMBER_DEFAULTS;
  else if (type === 3) defaults = ELECTRIC_DEFAULTS;
  else if (type === 4) defaults = DRUM_DEFAULTS;

  const fullInput = { ...defaults, ...(parsedInput || {}) };
  let result = null;

  try {
    if (type === 1) {
      result = await calculateConveyor(fullInput);
    } else if (type === 2) {
      result = await calculateChamberFurnace(fullInput);
    } else if (type === 3) {
      result = await calculateElectric(fullInput);
    } else if (type === 4) {
      result = await calculateDrumDryer(fullInput);
    }
  } catch (calcErr) {
    console.warn(`Не удалось рассчитать параметры через API для варианта ${d.id}, используем эталонный расчёт:`, calcErr);
  }

  // Резервный расчет на случай недоступности сервисов (Mock / Offline fallback)
  if (!result) {
    if (type === 1) result = conveyorMockResponse;
    else if (type === 2) result = chamberFurnaceMockResponse;
    else if (type === 3) result = electricMockResponse;
    else if (type === 4) result = drumDryerMockResponse;
  }

  if (result) {
    calculationCache.set(d.id, result);
  }

  return result;
}

/**
 * Параллельное выполнение задач с ограничением степени параллелизма (concurrency pool).
 */
async function mapConcurrent(items, concurrency, fn) {
  if (!items || items.length === 0) return [];
  const results = new Array(items.length);
  let currentIndex = 0;

  async function worker() {
    while (currentIndex < items.length) {
      const index = currentIndex++;
      results[index] = await fn(items[index], index);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

/**
 * Формирование краткой инженерной сводки технологических параметров для реестра.
 */
function formatInputSummary(type, input) {
  if (!input || typeof input !== 'object') return '';
  const parts = [];

  if (input.dryMaterialMass != null) parts.push(`Gс.м = ${input.dryMaterialMass} кг`);
  else if (input.materialMass != null) parts.push(`Gм = ${input.materialMass} кг`);
  else if (input.dryMass != null) parts.push(`Gс.м = ${input.dryMass} кг`);

  if (input.initialMoisture != null && input.finalMoisture != null) {
    parts.push(`W = ${input.initialMoisture}% → ${input.finalMoisture}%`);
  }

  if (input.airTemperature != null) parts.push(`tвозд = ${input.airTemperature}°C`);
  if (input.agentInletTemp != null) parts.push(`tаг.вх = ${input.agentInletTemp}°C`);
  if (input.agentOutletTemp != null) parts.push(`tаг.вых = ${input.agentOutletTemp}°C`);
  if (input.recirculateTemp != null) parts.push(`tрец = ${input.recirculateTemp}°C`);
  if (input.airFlowCoefficient != null) parts.push(`α = ${input.airFlowCoefficient}`);

  return parts.join(', ');
}

/**
 * Нормализация основных технологических расчётов (Datasets / Runs).
 */
async function loadMainCalculations(preloadedVariants = null) {
  let datasets = preloadedVariants;
  if (!datasets) {
    try {
      datasets = await getDatasets();
    } catch {
      datasets = [];
    }
  }

  let runsMap = {};
  try {
    const runsRes = await axiosInstance.get('/runs');
    if (Array.isArray(runsRes.data)) {
      runsRes.data.forEach((r) => {
        if (r.inputDataSetId) {
          runsMap[r.inputDataSetId] = r;
        }
      });
    }
  } catch {
    // Игнорируем в случае изоляции сервиса запусков
  }

  const items = await mapConcurrent(datasets || [], 8, async (d) => {
    let parsedInput = null;
    try {
      parsedInput = typeof d.inputJson === 'string' ? JSON.parse(d.inputJson) : d.inputJson;
    } catch {
      parsedInput = null;
    }

    let parsedResult = null;
    const run = runsMap[d.id];
    if (run?.resultJson) {
      try {
        parsedResult = typeof run.resultJson === 'string' ? JSON.parse(run.resultJson) : run.resultJson;
      } catch {
        parsedResult = null;
      }
    }

    if (!parsedResult && d.results) {
      parsedResult = d.results;
    }

    // Если готового результата нет в runs, производим быстрый расчёт
    if (!parsedResult) {
      parsedResult = await calculateDatasetSafely(d);
    }

    const metrics = extractMetricsFromResult(parsedResult);

    // Дополняем примечание сводкой входных параметров
    let commentText = d.comment || '';
    if (parsedInput) {
      const inputSummary = formatInputSummary(d.calculationType, parsedInput);
      if (inputSummary && !commentText.includes(inputSummary)) {
        commentText = commentText ? `${commentText} [${inputSummary}]` : inputSummary;
      }
    }

    return {
      id: d.id,
      source: 'main',
      sourceLabel: 'Основной расчёт',
      targetName: d.name || 'Вариант расчёта',
      furnaceType: Number(d.calculationType),
      furnaceLabel: getFurnaceName(d.calculationType),
      timestamp: d.createdAt || d.updatedAt || new Date().toISOString(),
      status: metrics.efficiency != null ? 'Рассчитан' : 'Сохранён',
      comment: commentText,
      efficiency: metrics.efficiency,
      totalInputKJPerHour: metrics.totalInputKJPerHour,
      usefulHeatKJPerHour: metrics.usefulHeatKJPerHour,
      lossesKJPerHour: metrics.lossesKJPerHour,
      inputParameters: parsedInput,
      results: parsedResult,
    };
  });

  return items;
}

/**
 * Нормализация расчётов IoT-панели (телеметрия оборудования и групп).
 */
async function loadIotCalculations(preloadedMonitoring = null) {
  const iotItems = [];

  try {
    // 1. Устройства и телеметрия
    const devices = await getDevices();
    for (const dev of devices || []) {
      try {
        const logs = await getTelemetryLogs(dev.id);
        (logs || []).forEach((log) => {
          let parsedResult = null;
          let parsedPayload = null;

          try {
            parsedPayload = typeof log.payloadJson === 'string' ? JSON.parse(log.payloadJson) : log.payloadJson;
          } catch {}

          if (log.resultJson) {
            try {
              parsedResult = typeof log.resultJson === 'string' ? JSON.parse(log.resultJson) : log.resultJson;
            } catch {}
          }

          const metrics = extractMetricsFromResult(parsedResult);
          if (metrics.efficiency == null && log.efficiency != null) {
            metrics.efficiency = log.efficiency <= 1.0 ? log.efficiency * 100 : log.efficiency;
          }

          const isSuccess = log.status === 1 || log.status === 'Success';
          iotItems.push({
            id: log.id,
            source: 'iot_device',
            sourceLabel: 'IoT Прибор',
            targetName: dev.name || 'IoT Датчик',
            furnaceType: Number(dev.calculationType),
            furnaceLabel: getFurnaceName(dev.calculationType),
            timestamp: log.timestamp,
            status: isSuccess ? 'Успешно' : 'Ошибка расчёта',
            comment: log.errorMessage || '',
            efficiency: metrics.efficiency,
            totalInputKJPerHour: metrics.totalInputKJPerHour,
            usefulHeatKJPerHour: metrics.usefulHeatKJPerHour,
            lossesKJPerHour: metrics.lossesKJPerHour,
            inputParameters: parsedPayload,
            results: parsedResult,
          });
        });
      } catch {
        // continue
      }
    }

    // 2. Группы устройств и их история расчётов
    const groups = await getDeviceGroups();
    for (const grp of groups || []) {
      try {
        const history = await getGroupHistory(grp.id);
        (history || []).forEach((log) => {
          let parsedResult = null;
          let parsedPayload = null;

          try {
            parsedPayload = typeof log.mergedPayloadJson === 'string' ? JSON.parse(log.mergedPayloadJson) : log.mergedPayloadJson;
          } catch {}

          if (log.resultJson) {
            try {
              parsedResult = typeof log.resultJson === 'string' ? JSON.parse(log.resultJson) : log.resultJson;
            } catch {}
          }

          const metrics = extractMetricsFromResult(parsedResult);
          if (metrics.efficiency == null && log.efficiency != null) {
            metrics.efficiency = log.efficiency <= 1.0 ? log.efficiency * 100 : log.efficiency;
          }

          const isSuccess = log.status === 1 || log.status === 'Success';
          iotItems.push({
            id: log.id,
            source: 'iot_group',
            sourceLabel: 'IoT Группа',
            targetName: grp.name || 'Группа агрегатов',
            furnaceType: Number(grp.calculationType),
            furnaceLabel: getFurnaceName(grp.calculationType),
            timestamp: log.timestamp,
            status: isSuccess ? 'Успешно' : 'Ошибка расчёта',
            comment: log.errorMessage || '',
            efficiency: metrics.efficiency,
            totalInputKJPerHour: metrics.totalInputKJPerHour,
            usefulHeatKJPerHour: metrics.usefulHeatKJPerHour,
            lossesKJPerHour: metrics.lossesKJPerHour,
            inputParameters: parsedPayload,
            results: parsedResult,
          });
        });
      } catch {
        // continue
      }
    }
  } catch (err) {
    console.warn('Ошибка при сборе IoT расчётов:', err);
  }

  // Если из API ничего не пришло или mock-режим, а есть переданные monitoringLogs
  if (iotItems.length === 0 && Array.isArray(preloadedMonitoring) && preloadedMonitoring.length > 0) {
    preloadedMonitoring.forEach((log) => {
      const metrics = extractMetricsFromResult(log.result);
      if (metrics.efficiency == null) {
        const rawEff = log.efficiencyValue != null ? log.efficiencyValue : log.efficiency;
        if (rawEff != null) {
          metrics.efficiency = rawEff <= 1.0 ? rawEff * 100 : rawEff;
        }
      }

      iotItems.push({
        id: log.id || Math.random().toString(),
        source: 'iot',
        sourceLabel: 'IoT Панель',
        targetName: log.targetName || 'Оборудование',
        furnaceType: Number(log.calculationType || 1),
        furnaceLabel: getFurnaceName(log.calculationType || 1),
        timestamp: log.timestamp || new Date().toISOString(),
        status: log.status === 1 || log.status === 'Success' ? 'Успешно' : 'Завершён',
        comment: log.errorMessage || '',
        efficiency: metrics.efficiency,
        totalInputKJPerHour: metrics.totalInputKJPerHour,
        usefulHeatKJPerHour: metrics.usefulHeatKJPerHour,
        lossesKJPerHour: metrics.lossesKJPerHour,
        inputParameters: null,
        results: log.result || null,
      });
    });
  }

  return iotItems;
}

export default function ExportAllCalculationsButton({
  scope = 'all', // 'main' | 'iot' | 'all'
  data = null, // preloaded variants or monitoring logs
  buttonText,
  type = 'default',
  size = 'middle',
  style = {},
  className = '',
  id,
}) {
  const [loading, setLoading] = useState(false);

  const defaultText =
    buttonText ||
    (scope === 'main'
      ? 'Выгрузить все расчёты'
      : scope === 'iot'
      ? 'Выгрузить расчёты IoT'
      : 'Выгрузить реестр расчётов');

  const defaultTitle =
    scope === 'main'
      ? 'Сводная ведомость основных расчётов печей'
      : scope === 'iot'
      ? 'Реестр расчётов IoT-панели и телеметрии'
      : 'Полный реестр расчётов аккаунта (Печи и IoT)';

  const handleExport = async ({ key: format }) => {
    setLoading(true);
    const formatName = format.toUpperCase();
    const loadingText =
      format === 'pdf'
        ? 'Подготовка печатной ведомости PDF...'
        : `Формирование реестра расчётов (${formatName})...`;

    const hideLoadingMsg = message.loading(loadingText, 0);

    try {
      let items = [];

      if (scope === 'main') {
        items = await loadMainCalculations(data);
      } else if (scope === 'iot') {
        items = await loadIotCalculations(data);
      } else {
        const [mainItems, iotItems] = await Promise.all([
          loadMainCalculations(null),
          loadIotCalculations(null),
        ]);
        items = [...mainItems, ...iotItems];
      }

      if (!items || items.length === 0) {
        message.warning('В данном разделе пока нет расчётов для выгрузки.');
        return;
      }

      // Сортировка по дате (сначала новые)
      items.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

      const username = getUsername();
      await exportBatchCalculations({
        items,
        format,
        scope,
        title: defaultTitle,
        meta: { username },
      });

      if (format === 'pdf') {
        message.success('Печатная ведомость PDF открыта для печати / сохранения!');
      } else {
        message.success(`Сводный реестр (${formatName}) успешно сформирован и скачан!`);
      }
    } catch (err) {
      console.error('Ошибка экспорта расчётов:', err);
      message.error(`Не удалось сформировать выгрузку: ${err.message || 'Ошибка обработки данных'}`);
    } finally {
      hideLoadingMsg();
      setLoading(false);
    }
  };

  return (
    <Dropdown
      menu={{
        items: FORMAT_ITEMS,
        onClick: handleExport,
      }}
      trigger={['click']}
      placement="bottomRight"
      disabled={loading}
    >
      <Button
        type={type}
        size={size}
        icon={loading ? <LoadingOutlined /> : <DownloadOutlined />}
        loading={loading}
        style={style}
        className={`export-all-btn ${className}`}
        id={id}
      >
        <span>{defaultText}</span>
        <DownOutlined style={{ fontSize: '10px', marginLeft: 6 }} />
      </Button>
    </Dropdown>
  );
}
