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
import axiosInstance from '../../api/axiosInstance';
import {
  exportBatchCalculations,
  getFurnaceName,
  extractMetricsFromResult,
} from '../../utils/batchExportReports';

const FORMAT_ITEMS = [
  {
    key: 'header-zip',
    type: 'group',
    label: 'Пакетный архив (ZIP с отдельными файлами по папкам)',
    children: [
      {
        key: 'zip-pdf',
        icon: <FileZipOutlined style={{ color: '#e03131', fontSize: '15px' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Архив отчётов PDF (.zip)</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Индивидуальные бланки по каждому расчёту в папках агрегатов + сводный реестр
            </div>
          </div>
        ),
      },
      {
        key: 'zip-excel',
        icon: <FileZipOutlined style={{ color: '#2b8a3e', fontSize: '15px' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Архив таблиц Excel (.zip)</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Отдельная книга .xlsx по каждому расчёту + сводная таблица
            </div>
          </div>
        ),
      },
      {
        key: 'zip-csv',
        icon: <FileZipOutlined style={{ color: '#1971c2', fontSize: '15px' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Архив данных CSV (.zip)</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Файлы таблиц данных .csv по всем агрегатам в папках
            </div>
          </div>
        ),
      },
      {
        key: 'zip-xml',
        icon: <FileZipOutlined style={{ color: '#9c36b5', fontSize: '15px' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Архив моделей XML (.zip)</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Структурированные XML-схемы расчётов для АСУ ТП
            </div>
          </div>
        ),
      },
      {
        key: 'zip-json',
        icon: <FileZipOutlined style={{ color: '#f08c00', fontSize: '15px' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Архив моделей JSON (.zip)</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Полные JSON-модели каждого расчёта для разработчиков
            </div>
          </div>
        ),
      },
    ],
  },
  {
    type: 'divider',
  },
  {
    key: 'header-single',
    type: 'group',
    label: 'Сводные ведомости (один файл со всеми расчётами)',
    children: [
      {
        key: 'excel',
        icon: <FileExcelOutlined style={{ color: '#2b8a3e' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Сводная таблица Excel (.xlsx)</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Единый реестр со всеми расчётами и статьями баланса
            </div>
          </div>
        ),
      },
      {
        key: 'csv',
        icon: <FileTextOutlined style={{ color: '#1971c2' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Сводная таблица CSV (.csv)</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Единая таблица с UTF-8 BOM для быстрого анализа
            </div>
          </div>
        ),
      },
      {
        key: 'html',
        icon: <GlobalOutlined style={{ color: '#0284c7' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Интерактивный HTML (.html)</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Веб-отчёт с KPI-карточками и кнопкой печати
            </div>
          </div>
        ),
      },
      {
        key: 'pdf',
        icon: <FilePdfOutlined style={{ color: '#e03131' }} />,
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>Печатная ведомость PDF</div>
            <div style={{ fontSize: '11px', color: '#888' }}>
              Единый печатный бланк А4 со сводной таблицей
            </div>
          </div>
        ),
      },
    ],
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

/**
 * Нормализация основных технологических расчётов (Datasets / Runs).
 * Автоматически рассчитывает тепловой баланс по сохранённым входным данным,
 * если для варианта отсутствует готовый результат запуска в RunService.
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

  const items = await Promise.all(
    (datasets || []).map(async (d) => {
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

      // Если результата расчёта нет в базе данных runs, вычисляем его на лету
      if (!parsedResult && parsedInput) {
        try {
          const type = Number(d.calculationType);
          if (type === 1) {
            parsedResult = await calculateConveyor(parsedInput);
          } else if (type === 2) {
            parsedResult = await calculateChamberFurnace(parsedInput);
          } else if (type === 3) {
            parsedResult = await calculateElectric(parsedInput);
          } else if (type === 4) {
            parsedResult = await calculateDrumDryer(parsedInput);
          }
        } catch (calcErr) {
          console.warn(`Не удалось рассчитать параметры для варианта ${d.id}:`, calcErr);
        }
      }

      const metrics = extractMetricsFromResult(parsedResult);

      return {
        id: d.id,
        source: 'main',
        sourceLabel: 'Основной расчёт',
        targetName: d.name || 'Вариант расчёта',
        furnaceType: Number(d.calculationType),
        furnaceLabel: getFurnaceName(d.calculationType),
        timestamp: d.createdAt || d.updatedAt || new Date().toISOString(),
        status: 'Сохранён',
        comment: d.comment || '',
        efficiency: metrics.efficiency,
        totalInputKJPerHour: metrics.totalInputKJPerHour,
        usefulHeatKJPerHour: metrics.usefulHeatKJPerHour,
        lossesKJPerHour: metrics.lossesKJPerHour,
        inputParameters: parsedInput,
        results: parsedResult,
      };
    })
  );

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
      ? 'Выгрузить все расчёты (ZIP)'
      : scope === 'iot'
      ? 'Выгрузить расчёты IoT (ZIP)'
      : 'Выгрузить архив расчётов (ZIP)');

  const defaultTitle =
    scope === 'main'
      ? 'Сводная ведомость основных расчётов печей'
      : scope === 'iot'
      ? 'Реестр расчётов IoT-панели и телеметрии'
      : 'Полный реестр расчётов аккаунта (Печи и IoT)';

  const handleExport = async ({ key: format }) => {
    setLoading(true);
    const isZip = format.startsWith('zip-');
    const formatName = format.toUpperCase();
    const loadingText = isZip
      ? `Формирование ZIP-архива расчётов (${format.replace('zip-', '').toUpperCase()})...`
      : `Формирование отчёта (${formatName})...`;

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

      if (isZip) {
        message.success(`ZIP-архив с ${items.length} файлами расчётов и сводным реестром успешно скачан!`);
      } else if (format === 'pdf') {
        message.success('Окно печати PDF успешно подготовлено!');
      } else {
        message.success(`Отчёт (${formatName}) успешно сформирован и скачан!`);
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
