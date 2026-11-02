import { useState } from 'react';
import { Button, Dropdown, message } from 'antd';
import {
  DownloadOutlined,
  DownOutlined,
  FilePdfOutlined,
  FileExcelOutlined,
  FileTextOutlined,
  CodeOutlined,
  GlobalOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { getDatasets } from '../../api/datasetApi';
import { getDevices, getTelemetryLogs, getDeviceGroups, getGroupHistory } from '../../api/iotApi';
import axiosInstance from '../../api/axiosInstance';
import { exportBatchCalculations, getFurnaceName } from '../../utils/batchExportReports';

const FORMAT_ITEMS = [
  {
    key: 'pdf',
    icon: <FilePdfOutlined style={{ color: '#e03131' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Печатный отчёт PDF (.pdf)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Сводная ведомость и показатели для печати</div>
      </div>
    ),
  },
  {
    key: 'excel',
    icon: <FileExcelOutlined style={{ color: '#2b8a3e' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Таблица Excel (.xlsx)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Сводный реестр с форматированием и статьями</div>
      </div>
    ),
  },
  {
    type: 'divider',
  },
  {
    key: 'html',
    icon: <GlobalOutlined style={{ color: '#0284c7' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Интерактивный HTML (.html)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Веб-отчёт с KPI-карточками и кнопкой печати</div>
      </div>
    ),
  },
  {
    key: 'csv',
    icon: <FileTextOutlined style={{ color: '#1971c2' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Данные CSV (.csv)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Таблица с UTF-8 BOM для Excel и Python</div>
      </div>
    ),
  },
  {
    key: 'xml',
    icon: <CodeOutlined style={{ color: '#9c36b5' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Структурированный XML (.xml)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Схема для передачи в АСУ ТП и ERP</div>
      </div>
    ),
  },
  {
    key: 'json',
    icon: <FileTextOutlined style={{ color: '#f08c00' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Машиночитаемый JSON (.json)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Полная модель данных расчётов для API</div>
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

  // Попробуем получить результаты расчётов из RunService, чтобы обогатить данными о КПД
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
    // Игнорируем в случае изоляции сервисов
  }

  return (datasets || []).map((d) => {
    let parsedInput = null;
    try {
      parsedInput = typeof d.inputJson === 'string' ? JSON.parse(d.inputJson) : d.inputJson;
    } catch {
      parsedInput = null;
    }

    const run = runsMap[d.id];
    let parsedResult = null;
    let eff = null;
    if (run?.resultJson) {
      try {
        parsedResult = typeof run.resultJson === 'string' ? JSON.parse(run.resultJson) : run.resultJson;
        eff = parsedResult?.efficiency != null ? parsedResult.efficiency : null;
      } catch {
        parsedResult = null;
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
      status: 'Сохранён',
      comment: d.comment || '',
      efficiency: eff,
      totalInputKJPerHour: parsedResult?.totalInputKJPerHour || null,
      usefulHeatKJPerHour: parsedResult?.usefulHeatKJPerHour || null,
      lossesKJPerHour: parsedResult?.lossesKJPerHour || null,
      inputParameters: parsedInput,
      results: parsedResult,
    };
  });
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
          let eff = log.efficiency;
          let parsedResult = null;
          let parsedPayload = null;

          try {
            parsedPayload = typeof log.payloadJson === 'string' ? JSON.parse(log.payloadJson) : log.payloadJson;
          } catch {
            // ignore
          }

          if (log.resultJson) {
            try {
              parsedResult = typeof log.resultJson === 'string' ? JSON.parse(log.resultJson) : log.resultJson;
              if (eff == null && parsedResult?.efficiency != null) {
                eff = parsedResult.efficiency;
              }
            } catch {
              // ignore
            }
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
            efficiency: eff != null ? eff : null,
            totalInputKJPerHour: parsedResult?.totalInputKJPerHour || null,
            usefulHeatKJPerHour: parsedResult?.usefulHeatKJPerHour || null,
            lossesKJPerHour: parsedResult?.lossesKJPerHour || null,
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
          let eff = log.efficiency;
          let parsedResult = null;
          let parsedPayload = null;

          try {
            parsedPayload = typeof log.mergedPayloadJson === 'string' ? JSON.parse(log.mergedPayloadJson) : log.mergedPayloadJson;
          } catch {
            // ignore
          }

          if (log.resultJson) {
            try {
              parsedResult = typeof log.resultJson === 'string' ? JSON.parse(log.resultJson) : log.resultJson;
              if (eff == null && parsedResult?.efficiency != null) {
                eff = parsedResult.efficiency;
              }
            } catch {
              // ignore
            }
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
            efficiency: eff != null ? eff : null,
            totalInputKJPerHour: parsedResult?.totalInputKJPerHour || null,
            usefulHeatKJPerHour: parsedResult?.usefulHeatKJPerHour || null,
            lossesKJPerHour: parsedResult?.lossesKJPerHour || null,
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
        efficiency: log.efficiencyValue != null ? log.efficiencyValue : log.efficiency,
        totalInputKJPerHour: log.result?.totalInputKJPerHour || null,
        usefulHeatKJPerHour: log.result?.usefulHeatKJPerHour || null,
        lossesKJPerHour: log.result?.lossesKJPerHour || null,
        inputParameters: null,
        results: null,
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

  // Определение дефолтного текста кнопки в зависимости от области
  const defaultText =
    buttonText ||
    (scope === 'main'
      ? 'Выгрузить все расчёты'
      : scope === 'iot'
      ? 'Выгрузить расчёты IoT'
      : 'Выгрузить все расчёты аккаунта');

  const defaultTitle =
    scope === 'main'
      ? 'Сводная ведомость основных расчётов печей'
      : scope === 'iot'
      ? 'Реестр расчётов IoT-панели и телеметрии'
      : 'Полный реестр расчётов аккаунта (Печи и IoT)';

  const handleExport = async ({ key: format }) => {
    setLoading(true);
    const hideLoadingMsg = message.loading(`Формирование отчёта (${format.toUpperCase()})...`, 0);

    try {
      let items = [];

      if (scope === 'main') {
        items = await loadMainCalculations(data);
      } else if (scope === 'iot') {
        items = await loadIotCalculations(data);
      } else {
        // scope === 'all': загружаем и основные, и IoT расчёты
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
      exportBatchCalculations({
        items,
        format,
        scope,
        title: defaultTitle,
        meta: { username },
      });

      message.success(`Отчёт (${format.toUpperCase()}) успешно сформирован и скачан!`);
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

