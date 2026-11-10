/**
 * Утилиты пакетного экспорта расчётов системы UrFU HeatBalance.
 * Поддерживает:
 * 1. Генерацию единого ZIP-архива с индивидуальными файлами расчётов по папкам типов печей
 *    и вложением общего реестра расчётов (00_Сводный_реестр_расчётов.xlsx).
 * 2. Одиночную выгрузку сводной таблицы-реестра (XLSX, CSV, HTML, XML, JSON).
 */

import { downloadBlob, exportBatchArchiveApi } from '../api/reportApi';

let xlsxModulePromise = null;
let jszipModulePromise = null;

async function getXlsx() {
  if (!xlsxModulePromise) {
    xlsxModulePromise = import('xlsx');
  }
  return xlsxModulePromise;
}

async function getJSZip() {
  if (!jszipModulePromise) {
    jszipModulePromise = import('jszip').then((m) => m.default || m);
  }
  return jszipModulePromise;
}

export function getFurnaceName(type) {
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
      return 'Печь общего назначения';
  }
}

export function getFurnaceFolder(type) {
  switch (Number(type)) {
    case 1:
      return 'Конвейерные печи';
    case 2:
      return 'Камерные печи';
    case 3:
      return 'Электрические печи';
    case 4:
      return 'Сушильные барабаны';
    default:
      return 'Печи общего назначения';
  }
}

/**
 * Извлечение и нормализация ключевых теплофизических показателей из любого формата результата.
 * Корректно разбирает результаты расчётов конвейерной, камерной, электрической печи,
 * сушильного барабана, а также телеметрии IoT.
 *
 * @param {object} result - объект с результатами расчёта
 * @returns {object} { efficiency, totalInputKJPerHour, usefulHeatKJPerHour, lossesKJPerHour }
 */
export function extractMetricsFromResult(result) {
  if (!result || typeof result !== 'object') {
    return {
      efficiency: null,
      totalInputKJPerHour: null,
      usefulHeatKJPerHour: null,
      lossesKJPerHour: null,
    };
  }

  // 1. Извлечение КПД (%)
  let eff = null;
  if (result.efficiency != null && !isNaN(result.efficiency)) {
    eff = Number(result.efficiency);
  } else if (result.summary?.efficiency?.value != null && !isNaN(result.summary.efficiency.value)) {
    eff = Number(result.summary.efficiency.value);
  } else if (typeof result.summary?.efficiency === 'number' && !isNaN(result.summary.efficiency)) {
    eff = Number(result.summary.efficiency);
  }

  let effPercent = null;
  if (eff != null && !isNaN(eff)) {
    effPercent = eff <= 1.0 ? eff * 100 : eff;
  }

  // 2. Подвод тепла (кДж/ч)
  let totalInput = null;
  if (result.totalInputKJPerHour != null && !isNaN(result.totalInputKJPerHour)) {
    totalInput = Number(result.totalInputKJPerHour);
  } else if (result.heatBalanceNoRecirculation?.totalHeat?.value != null) {
    totalInput = Number(result.heatBalanceNoRecirculation.totalHeat.value);
  } else if (result.summary?.totalFuelHeat?.value != null) {
    totalInput = Number(result.summary.totalFuelHeat.value);
  }

  // 3. Полезное тепло (кДж/ч)
  let usefulHeat = null;
  if (result.usefulHeatKJPerHour != null && !isNaN(result.usefulHeatKJPerHour)) {
    usefulHeat = Number(result.usefulHeatKJPerHour);
  } else if (Array.isArray(result.heatBalanceNoRecirculation?.items)) {
    const usefulItems = result.heatBalanceNoRecirculation.items.filter((i) =>
      ['Q1', 'Q_vl', 'Q_material', 'Q_moisture', 'q1', 'useful'].includes(i.key)
    );
    if (usefulItems.length > 0) {
      usefulHeat = usefulItems.reduce((sum, it) => sum + (Number(it.value) || 0), 0);
    }
  }

  // Взаимоувязка: вычисление полезного тепла через КПД и общий подвод
  if (usefulHeat == null && totalInput != null && effPercent != null) {
    usefulHeat = (totalInput * effPercent) / 100;
  }

  // Вычисление КПД через отношение полезного тепла к общему подводу
  if (effPercent == null && usefulHeat != null && totalInput != null && totalInput > 0) {
    effPercent = (usefulHeat / totalInput) * 100;
  }

  // 4. Потери тепла (кДж/ч)
  let losses = null;
  if (result.lossesKJPerHour != null && !isNaN(result.lossesKJPerHour)) {
    losses = Number(result.lossesKJPerHour);
  } else if (totalInput != null && usefulHeat != null) {
    losses = Math.max(0, totalInput - usefulHeat);
  }

  return {
    efficiency: effPercent != null ? Number(effPercent.toFixed(2)) : null,
    totalInputKJPerHour: totalInput != null ? Math.round(totalInput) : null,
    usefulHeatKJPerHour: usefulHeat != null ? Math.round(usefulHeat) : null,
    lossesKJPerHour: losses != null ? Math.round(losses) : null,
  };
}

/**
 * Расчёт сводных статистических показателей по списку расчётов.
 */
export function computeSummary(items = []) {
  const totalCount = items.length;
  let mainCount = 0;
  let iotCount = 0;
  let effSum = 0;
  let effCount = 0;
  const furnaceCounts = {};

  items.forEach((item) => {
    if (item.source === 'main') {
      mainCount++;
    } else {
      iotCount++;
    }

    if (item.efficiency !== null && item.efficiency !== undefined && !isNaN(item.efficiency)) {
      const val = item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency;
      effSum += val;
      effCount++;
    }

    const fname = item.furnaceLabel || getFurnaceName(item.furnaceType);
    furnaceCounts[fname] = (furnaceCounts[fname] || 0) + 1;
  });

  const avgEfficiency = effCount > 0 ? effSum / effCount : 0;

  return {
    totalCount,
    mainCount,
    iotCount,
    avgEfficiency: Number(avgEfficiency.toFixed(2)),
    furnaceCounts,
  };
}

/**
 * Генерация безопасного имени файла для выгрузки.
 */
function makeFilename(scope, format) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const ext = format === 'excel' ? 'xlsx' : format;
  return `heatbalance-${scope}-calculations-${timestamp}.${ext}`;
}

/**
 * Очистка имени от символов, недопустимых в именах файлов.
 */
function sanitizeFileName(name, fallback = 'Расчёт') {
  if (!name) return fallback;
  const clean = String(name).replace(/[\\/:*?"<>|\r\n\t]/g, '_').trim();
  return clean || fallback;
}

/**
 * =====================================================================
 * ГЛАВНЫЙ МЕХАНИЗМ: Пакетный экспорт в ZIP-архив с индивидуальными файлами
 * =====================================================================
 * 
 * Если у пользователя 80 расчётов:
 * - Внутри архива создаются подпапки («Конвейерные печи/», «Камерные печи/» и т.д.)
 * - В каждой папке лежат отдельные отчёты в выбранном формате (Вариант_1_2026-11-03.pdf)
 * - В корне архива лежит файл «00_Сводный_реестр_расчётов.xlsx»
 */
export async function exportZipArchive({
  items = [],
  format = 'pdf',
  scope = 'all',
  title = '',
  meta = {},
}) {
  if (!items || items.length === 0) {
    throw new Error('Нет доступных расчётов для формирования архива.');
  }

  const archiveBaseName = `heatbalance-${scope}-${format}-archive`;

  // 1. Первичная попытка: быстрый серверный генератор ReportService (QuestPDF / ClosedXML)
  try {
    await exportBatchArchiveApi({
      format,
      archiveName: archiveBaseName,
      includeSummaryRegistry: true,
      groupByFurnaceType: true,
      items,
    });
    return;
  } catch (backendErr) {
    console.warn('Серверная архивация ReportService недоступна, переключаемся на клиентскую сборку ZIP:', backendErr);
  }

  // 2. Резервный клиентский генератор через JSZip (для mock-режима или при автономной работе)
  const JSZipClass = await getJSZip();
  const zip = new JSZipClass();
  const summary = computeSummary(items);
  const nowStr = new Date().toLocaleString('ru-RU');
  const XLSX = await getXlsx();

  // Файл 00_Сводный_реестр_расчётов.xlsx
  try {
    const summaryWb = XLSX.utils.book_new();
    const summaryRows = [
      ['UrFU HeatBalance — Сводная ведомость расчётов теплового баланса'],
      [`Отчёт: ${title || 'Архив расчётов'} | Дата: ${nowStr} | Пользователь: ${meta?.username || 'user'}`],
      [`Всего записей в архиве: ${summary.totalCount} (Основные: ${summary.mainCount}, IoT: ${summary.iotCount}) | Средний КПД: ${summary.avgEfficiency} %`],
      [],
      [
        '№',
        'Раздел / Папка',
        'Наименование расчёта',
        'Тип агрегата',
        'Дата расчёта',
        'Статус',
        'КПД (%)',
        'Подвод тепла (кДж/ч)',
        'Полезное тепло (кДж/ч)',
        'Потери тепла (кДж/ч)',
        'Комментарий / Примечания',
      ],
    ];

    items.forEach((it, idx) => {
      summaryRows.push([
        idx + 1,
        it.furnaceLabel || getFurnaceFolder(it.furnaceType),
        it.targetName || it.name || 'Без названия',
        it.furnaceLabel || getFurnaceName(it.furnaceType),
        it.timestamp ? new Date(it.timestamp).toLocaleString('ru-RU') : '—',
        it.status || 'Успешно',
        it.efficiency != null ? it.efficiency : '—',
        it.totalInputKJPerHour != null ? it.totalInputKJPerHour : '—',
        it.usefulHeatKJPerHour != null ? it.usefulHeatKJPerHour : '—',
        it.lossesKJPerHour != null ? it.lossesKJPerHour : '—',
        it.comment || '',
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(summaryRows);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 32 },
      { wch: 24 },
      { wch: 20 },
      { wch: 14 },
      { wch: 12 },
      { wch: 24 },
      { wch: 24 },
      { wch: 24 },
      { wch: 36 },
    ];
    XLSX.utils.book_append_sheet(summaryWb, ws, 'Реестр');
    const summaryBuf = XLSX.write(summaryWb, { bookType: 'xlsx', type: 'array' });
    zip.file('00_Сводный_реестр_расчётов.xlsx', summaryBuf);
  } catch (err) {
    console.warn('Не удалось создать файл сводного реестра в ZIP:', err);
  }

  // Индивидуальные файлы расчётов по подпапкам
  const usedPaths = new Set();
  items.forEach((it, idx) => {
    const folder = (it.source === 'iot' || it.source === 'iot_device' || it.source === 'iot_group')
      ? 'IoT и телеметрия/'
      : `${getFurnaceFolder(it.furnaceType)}/`;

    const rawName = it.targetName || it.name || `Расчёт_${idx + 1}`;
    const safeName = sanitizeFileName(rawName);
    const dateStr = it.timestamp
      ? new Date(it.timestamp).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    const baseName = `${safeName}_${dateStr}`;
    const ext = format === 'excel' ? 'xlsx' : format;

    let fullPath = `${folder}${baseName}.${ext}`;
    let counter = 2;
    while (usedPaths.has(fullPath.toLowerCase())) {
      fullPath = `${folder}${baseName}_(${counter}).${ext}`;
      counter++;
    }
    usedPaths.add(fullPath.toLowerCase());

    const fileContent = generateClientFileContent(it, format, XLSX);
    zip.file(fullPath, fileContent);
  });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  downloadBlob(zipBlob, `${archiveBaseName}-${timestamp}.zip`);
}

/**
 * Генерация содержимого одного файла расчёта для клиентского архива.
 */
function generateClientFileContent(item, format, XLSX) {
  const normFormat = format.toLowerCase();
  switch (normFormat) {
    case 'json':
      return JSON.stringify(item, null, 2);

    case 'csv': {
      const rows = [
        'Параметр;Значение',
        `Наименование;${item.targetName || item.name || 'Расчёт'}`,
        `Тип агрегата;${item.furnaceLabel || getFurnaceName(item.furnaceType)}`,
        `Дата расчёта;${item.timestamp || '—'}`,
        `Статус;${item.status || 'Успешно'}`,
        `КПД (%);${item.efficiency != null ? item.efficiency : '—'}`,
        `Подвод тепла (кДж/ч);${item.totalInputKJPerHour != null ? item.totalInputKJPerHour : '—'}`,
        `Полезное тепло (кДж/ч);${item.usefulHeatKJPerHour != null ? item.usefulHeatKJPerHour : '—'}`,
        `Потери тепла (кДж/ч);${item.lossesKJPerHour != null ? item.lossesKJPerHour : '—'}`,
        `Комментарий;${item.comment || ''}`,
      ];
      return '\uFEFF' + rows.join('\r\n');
    }

    case 'excel':
    case 'xlsx': {
      const wb = XLSX.utils.book_new();
      const rows = [
        ['UrFU HeatBalance — Теплотехнический расчёт агрегата'],
        ['Параметр', 'Значение'],
        ['Наименование расчёта', item.targetName || item.name || 'Расчёт'],
        ['Тип агрегата', item.furnaceLabel || getFurnaceName(item.furnaceType)],
        ['Дата расчёта', item.timestamp || '—'],
        ['Статус', item.status || 'Успешно'],
        ['КПД (%)', item.efficiency != null ? Number(item.efficiency) : '—'],
        ['Подвод энергии (кДж/ч)', item.totalInputKJPerHour != null ? Number(item.totalInputKJPerHour) : '—'],
        ['Полезное тепло (кДж/ч)', item.usefulHeatKJPerHour != null ? Number(item.usefulHeatKJPerHour) : '—'],
        ['Потери тепла (кДж/ч)', item.lossesKJPerHour != null ? Number(item.lossesKJPerHour) : '—'],
        ['Комментарий / Примечания', item.comment || ''],
      ];
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [{ wch: 30 }, { wch: 35 }];
      XLSX.utils.book_append_sheet(wb, ws, 'Тепловой баланс');
      return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    }

    case 'xml': {
      return `<?xml version="1.0" encoding="utf-8"?>
<CalculationReport generator="UrFU HeatBalance" generatedAt="${new Date().toISOString()}">
  <Name>${escapeXml(item.targetName || item.name || 'Расчёт')}</Name>
  <FurnaceType code="${item.furnaceType}">${escapeXml(item.furnaceLabel || getFurnaceName(item.furnaceType))}</FurnaceType>
  <Date>${escapeXml(item.timestamp || '')}</Date>
  <Status>${escapeXml(item.status || 'Успешно')}</Status>
  <Metrics>
    <EfficiencyPercent>${item.efficiency != null ? item.efficiency : ''}</EfficiencyPercent>
    <TotalInputKJPerHour>${item.totalInputKJPerHour != null ? item.totalInputKJPerHour : ''}</TotalInputKJPerHour>
    <UsefulHeatKJPerHour>${item.usefulHeatKJPerHour != null ? item.usefulHeatKJPerHour : ''}</UsefulHeatKJPerHour>
    <LossesKJPerHour>${item.lossesKJPerHour != null ? item.lossesKJPerHour : ''}</LossesKJPerHour>
  </Metrics>
  <Comment>${escapeXml(item.comment || '')}</Comment>
</CalculationReport>`;
    }

    case 'pdf':
    default: {
      return generateHtmlReport([item], 'single', item.targetName || item.name, {}, false);
    }
  }
}

/**
 * 1. Экспорт в одиночный формат JSON
 */
export function exportToJson(items, scope, title, meta) {
  const summary = computeSummary(items);
  const data = {
    system: 'UrFU HeatBalance - Платформа расчёта тепловых балансов сушильных печей',
    version: '1.6',
    exportScope: scope,
    title: title || 'Экспорт расчётов теплового баланса',
    exportedAt: new Date().toISOString(),
    account: meta?.username || 'user',
    summary,
    totalItems: items.length,
    calculations: items.map((item, idx) => ({
      index: idx + 1,
      id: item.id,
      source: item.sourceLabel || item.source,
      objectName: item.targetName || item.name,
      furnaceType: item.furnaceLabel || getFurnaceName(item.furnaceType),
      furnaceTypeCode: item.furnaceType,
      date: item.timestamp,
      status: item.status || 'Успешно',
      efficiencyPercent:
        item.efficiency != null
          ? Number((item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency).toFixed(2))
          : null,
      totalInputKJPerHour: item.totalInputKJPerHour != null ? item.totalInputKJPerHour : null,
      usefulHeatKJPerHour: item.usefulHeatKJPerHour != null ? item.usefulHeatKJPerHour : null,
      lossesKJPerHour: item.lossesKJPerHour != null ? item.lossesKJPerHour : null,
      comment: item.comment || '',
      inputParameters: item.inputParameters || null,
      detailedResults: item.results || null,
    })),
  };

  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, makeFilename(scope, 'json'));
}

/**
 * 2. Экспорт в одиночный формат CSV (с UTF-8 BOM и разделителем ';')
 */
export function exportToCsv(items, scope, title, meta) {
  const summary = computeSummary(items);
  const headers = [
    '№',
    'Раздел / Источник',
    'Наименование объекта',
    'Тип печи',
    'Дата и время',
    'Статус',
    'КПД (%)',
    'Подвод тепла (кДж/ч)',
    'Полезное тепло (кДж/ч)',
    'Потери тепла (кДж/ч)',
    'Комментарий / Примечания',
  ];

  const escapeCsv = (val) => {
    if (val == null) return '';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = [];
  rows.push([escapeCsv('Комплекс'), escapeCsv('UrFU HeatBalance - Теплотехнические расчёты')].join(';'));
  rows.push([escapeCsv('Отчёт'), escapeCsv(title || 'Сводная ведомость расчётов')].join(';'));
  rows.push([escapeCsv('Дата выгрузки'), escapeCsv(new Date().toLocaleString('ru-RU'))].join(';'));
  rows.push([escapeCsv('Пользователь'), escapeCsv(meta?.username || 'user')].join(';'));
  rows.push([escapeCsv('Всего записей'), escapeCsv(summary.totalCount)].join(';'));
  rows.push([escapeCsv('Средний КПД'), escapeCsv(`${String(summary.avgEfficiency).replace('.', ',')} %`)].join(';'));
  rows.push('');

  rows.push(headers.map(escapeCsv).join(';'));

  items.forEach((item, index) => {
    let effStr = '—';
    if (item.efficiency != null) {
      const num = item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency;
      effStr = num.toFixed(2).replace('.', ',');
    }

    const totalIn = item.totalInputKJPerHour != null ? String(item.totalInputKJPerHour) : '—';
    const useful = item.usefulHeatKJPerHour != null ? String(item.usefulHeatKJPerHour) : '—';
    const losses = item.lossesKJPerHour != null ? String(item.lossesKJPerHour) : '—';

    const row = [
      escapeCsv(index + 1),
      escapeCsv(item.sourceLabel || (item.source === 'main' ? 'Основной расчёт' : 'IoT Панель')),
      escapeCsv(item.targetName || item.name || 'Без названия'),
      escapeCsv(item.furnaceLabel || getFurnaceName(item.furnaceType)),
      escapeCsv(item.timestamp ? new Date(item.timestamp).toLocaleString('ru-RU') : '—'),
      escapeCsv(item.status || 'Успешно'),
      escapeCsv(effStr),
      escapeCsv(totalIn),
      escapeCsv(useful),
      escapeCsv(losses),
      escapeCsv(item.comment || ''),
    ];
    rows.push(row.join(';'));
  });

  const csvContent = '\uFEFF' + rows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, makeFilename(scope, 'csv'));
}

/**
 * 3. Экспорт в одиночный файл Excel (.xlsx) через xlsx (OpenXML).
 */
export async function exportToExcel(items, scope, title, meta) {
  const summary = computeSummary(items);
  const nowStr = new Date().toLocaleString('ru-RU');
  const XLSX = await getXlsx();

  const rows = [
    ['UrFU HeatBalance — Теплотехнические расчёты сушильных печей'],
    [`Отчёт: ${title || 'Сводная ведомость расчётов'}`],
    [`Дата выгрузки: ${nowStr} | Аккаунт: ${meta?.username || 'user'}`],
    [`Всего записей: ${summary.totalCount} (Основные: ${summary.mainCount}, IoT: ${summary.iotCount}) | Средний КПД: ${summary.avgEfficiency} %`],
    [],
    [
      '№',
      'Раздел / Источник',
      'Наименование объекта',
      'Тип печи',
      'Дата и время',
      'Статус',
      'КПД (%)',
      'Подвод тепла (кДж/ч)',
      'Полезное тепло (кДж/ч)',
      'Потери тепла (кДж/ч)',
      'Комментарий / Примечания',
    ],
  ];

  items.forEach((item, index) => {
    const eff =
      item.efficiency != null
        ? Number((item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency).toFixed(2))
        : null;
    const totalIn = item.totalInputKJPerHour != null ? Number(item.totalInputKJPerHour) : null;
    const useful = item.usefulHeatKJPerHour != null ? Number(item.usefulHeatKJPerHour) : null;
    const losses = item.lossesKJPerHour != null ? Number(item.lossesKJPerHour) : null;

    rows.push([
      index + 1,
      item.sourceLabel || (item.source === 'main' ? 'Основной расчёт' : 'IoT Панель'),
      item.targetName || item.name || 'Без названия',
      item.furnaceLabel || getFurnaceName(item.furnaceType),
      item.timestamp ? new Date(item.timestamp).toLocaleString('ru-RU') : '—',
      item.status || 'Успешно',
      eff != null ? eff : '—',
      totalIn != null ? totalIn : '—',
      useful != null ? useful : '—',
      losses != null ? losses : '—',
      item.comment || '',
    ]);
  });

  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet(rows);

  ws1['!cols'] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 32 },
    { wch: 24 },
    { wch: 22 },
    { wch: 14 },
    { wch: 12 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 36 },
  ];

  XLSX.utils.book_append_sheet(wb, ws1, 'Реестр расчётов');

  const statRows = [
    ['Показатель', 'Значение'],
    ['Всего расчётов в реестре', summary.totalCount],
    ['Основные технологические расчёты', summary.mainCount],
    ['IoT телеметрические расчёты', summary.iotCount],
    ['Средний энергетический КПД (%)', summary.avgEfficiency],
    [],
    ['Тип агрегата / печи', 'Количество расчётов'],
  ];

  Object.entries(summary.furnaceCounts || {}).forEach(([name, count]) => {
    statRows.push([name, count]);
  });

  const ws2 = XLSX.utils.aoa_to_sheet(statRows);
  ws2['!cols'] = [{ wch: 34 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Сводная статистика');

  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, makeFilename(scope, 'excel'));
}

/**
 * 4. Экспорт в одиночный XML
 */
export function exportToXml(items, scope, title, meta) {
  const summary = computeSummary(items);
  let xml = `<?xml version="1.0" encoding="utf-8"?>
<HeatBalanceBatchReport system="UrFU HeatBalance" version="1.6" exportScope="${escapeXml(scope)}" generatedAt="${new Date().toISOString()}">
  <Metadata>
    <Title>${escapeXml(title || 'Экспорт расчётов теплового баланса')}</Title>
    <Account>${escapeXml(meta?.username || 'user')}</Account>
    <TotalCount>${summary.totalCount}</TotalCount>
    <MainCalculationsCount>${summary.mainCount}</MainCalculationsCount>
    <IotCalculationsCount>${summary.iotCount}</IotCalculationsCount>
    <AverageEfficiencyPercent>${summary.avgEfficiency}</AverageEfficiencyPercent>
  </Metadata>
  <Calculations>\n`;

  items.forEach((item, index) => {
    const eff =
      item.efficiency != null
        ? (item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency).toFixed(2)
        : null;

    xml += `    <Calculation index="${index + 1}" id="${escapeXml(item.id)}">
      <Source>${escapeXml(item.sourceLabel || item.source)}</Source>
      <Name>${escapeXml(item.targetName || item.name || 'Без названия')}</Name>
      <FurnaceType code="${item.furnaceType}">${escapeXml(item.furnaceLabel || getFurnaceName(item.furnaceType))}</FurnaceType>
      <Date>${escapeXml(item.timestamp)}</Date>
      <Status>${escapeXml(item.status || 'Успешно')}</Status>
      <EnergyBalance>
        <EfficiencyPercent>${eff !== null ? eff : ''}</EfficiencyPercent>
        <TotalInputKJPerHour>${item.totalInputKJPerHour != null ? item.totalInputKJPerHour : ''}</TotalInputKJPerHour>
        <UsefulHeatKJPerHour>${item.usefulHeatKJPerHour != null ? item.usefulHeatKJPerHour : ''}</UsefulHeatKJPerHour>
        <LossesKJPerHour>${item.lossesKJPerHour != null ? item.lossesKJPerHour : ''}</LossesKJPerHour>
      </EnergyBalance>
      <Comment>${escapeXml(item.comment || '')}</Comment>
    </Calculation>\n`;
  });

  xml += `  </Calculations>
</HeatBalanceBatchReport>`;

  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  downloadBlob(blob, makeFilename(scope, 'xml'));
}

/**
 * Генерация полного HTML-документа для экранного просмотра или печати в PDF.
 */
function generateHtmlReport(items, scope, title, meta, autoPrint = false) {
  const summary = computeSummary(items);
  const nowStr = new Date().toLocaleString('ru-RU');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeXml(title || 'Сводная ведомость расчётов')} - UrFU HeatBalance</title>
  <style>
    :root {
      --bg-primary: #0f172a;
      --bg-card: #1e293b;
      --border: #334155;
      --text-primary: #f8fafc;
      --text-secondary: #94a3b8;
      --accent: #f97316;
      --accent-glow: rgba(249, 115, 22, 0.2);
      --success: #10b981;
      --info: #0284c7;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: var(--bg-primary);
      color: var(--text-primary);
      padding: 24px;
      line-height: 1.5;
    }
    .container { max-width: 1400px; margin: 0 auto; }
    .print-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #1e293b;
      border: 1px solid #475569;
      border-radius: 8px;
      padding: 12px 20px;
      margin-bottom: 24px;
    }
    .print-toolbar-info { font-size: 13px; color: #94a3b8; }
    .print-toolbar-info strong { color: #f8fafc; font-size: 14px; display: block; margin-bottom: 2px; }
    .print-toolbar-actions { display: flex; gap: 10px; }
    .btn { padding: 8px 18px; border-radius: 6px; font-weight: 600; font-size: 13px; cursor: pointer; border: none; transition: all 0.2s; }
    .btn-primary { background: linear-gradient(135deg, #f97316, #ea580c); color: white; box-shadow: 0 2px 8px var(--accent-glow); }
    .btn-primary:hover { opacity: 0.9; transform: translateY(-1px); }
    .btn-secondary { background: #334155; color: #f8fafc; }
    .btn-secondary:hover { background: #475569; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 24px;
    }
    .badge {
      background: var(--accent);
      color: white;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 4px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    h1 { font-size: 22px; font-weight: 700; color: var(--text-primary); }
    .subtitle { color: var(--text-secondary); font-size: 13px; margin-top: 4px; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 28px;
    }
    .kpi-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 16px 20px;
    }
    .kpi-title { color: var(--text-secondary); font-size: 12px; font-weight: 500; }
    .kpi-value { font-size: 24px; font-weight: 700; color: var(--text-primary); margin-top: 4px; }
    .kpi-value.eff { color: var(--success); }
    .table-container {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 8px;
      overflow-x: auto;
    }
    table { width: 100%; border-collapse: collapse; text-align: left; font-size: 12.5px; }
    th {
      background: #111827;
      color: var(--text-secondary);
      font-weight: 600;
      padding: 12px 14px;
      border-bottom: 2px solid var(--border);
      white-space: nowrap;
    }
    td { padding: 11px 14px; border-bottom: 1px solid var(--border); color: var(--text-primary); }
    tr:hover td { background: rgba(255, 255, 255, 0.02); }
    .tag { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: 500; white-space: nowrap; }
    .tag-main { background: rgba(59, 130, 246, 0.15); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.3); }
    .tag-iot { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
    .tag-eff { font-weight: 700; color: var(--success); }
    .footer { margin-top: 32px; text-align: center; color: var(--text-secondary); font-size: 11px; border-top: 1px solid var(--border); padding-top: 16px; }
    @page { size: A4 landscape; margin: 10mm; }
    @media print {
      body { background: #ffffff !important; color: #000000 !important; padding: 0 !important; font-size: 10px !important; }
      .no-print { display: none !important; }
      .header { border-bottom: 2px solid #000000 !important; padding-bottom: 8px !important; margin-bottom: 12px !important; }
      h1 { font-size: 16px !important; color: #000000 !important; }
      .subtitle { color: #475569 !important; font-size: 10px !important; }
      .badge { border: 1px solid #000000 !important; color: #000000 !important; background: transparent !important; }
      .kpi-grid { display: flex !important; flex-direction: row !important; gap: 8px !important; margin-bottom: 14px !important; }
      .kpi-card { background: #f8fafc !important; border: 1px solid #cbd5e1 !important; padding: 8px 12px !important; flex: 1 !important; }
      .kpi-title { color: #475569 !important; font-size: 9px !important; }
      .kpi-value { color: #0f172a !important; font-size: 15px !important; }
      .kpi-value.eff { color: #15803d !important; }
      .table-container { border: 1px solid #cbd5e1 !important; border-radius: 0 !important; }
      table { font-size: 9.5px !important; }
      thead { display: table-header-group !important; }
      tr { page-break-inside: avoid !important; }
      th { background: #f1f5f9 !important; color: #0f172a !important; padding: 6px 8px !important; border: 1px solid #cbd5e1 !important; }
      td { color: #0f172a !important; padding: 5px 8px !important; border: 1px solid #e2e8f0 !important; }
      .tag { border: 1px solid #94a3b8 !important; color: #0f172a !important; background: transparent !important; padding: 1px 4px !important; }
      .footer { border-top: 1px solid #cbd5e1 !important; margin-top: 12px !important; padding-top: 8px !important; color: #64748b !important; }
    }
  </style>
  ${
    autoPrint
      ? `<script>
    window.addEventListener('load', function() {
      setTimeout(function() {
        window.print();
      }, 400);
    });
  </script>`
      : ''
  }
</head>
<body>
  <div class="container">
    <div class="no-print print-toolbar">
      <div class="print-toolbar-info">
        <strong>Печатный отчёт UrFU HeatBalance (A4 Альбомная)</strong>
        <span>Для сохранения отчёта выберите в диалоге: "Целевой принтер" → "Сохранить как PDF" (Save as PDF)</span>
      </div>
      <div class="print-toolbar-actions">
        <button class="btn btn-primary" onclick="window.print()">🖨️ Распечатать / Сохранить в PDF</button>
        <button class="btn btn-secondary" onclick="window.close()">Закрыть</button>
      </div>
    </div>

    <div class="header">
      <div>
        <span class="badge">UrFU HeatBalance</span>
        <h1 style="margin-top: 4px;">${escapeXml(title || 'Сводная ведомость расчётов теплового баланса')}</h1>
        <div class="subtitle">Сформировано: ${nowStr} · Пользователь: ${escapeXml(meta?.username || 'user')}</div>
      </div>
      <div class="no-print">
        <button class="btn btn-primary" onclick="window.print()">🖨️ Печать / PDF</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-title">Всего расчётов в реестре</div>
        <div class="kpi-value">${summary.totalCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-title">Основные расчёты печей</div>
        <div class="kpi-value">${summary.mainCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-title">IoT телеметрические расчёты</div>
        <div class="kpi-value">${summary.iotCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-title">Средний энергетический КПД (η)</div>
        <div class="kpi-value eff">${summary.avgEfficiency}%</div>
      </div>
    </div>

    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>№</th>
            <th>Раздел</th>
            <th>Наименование объекта</th>
            <th>Тип агрегата</th>
            <th>Дата и время</th>
            <th>Статус</th>
            <th>КПД (η)</th>
            <th>Подвод тепла, кДж/ч</th>
            <th>Полезное тепло, кДж/ч</th>
            <th>Потери, кДж/ч</th>
            <th>Примечания</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map((item, index) => {
              const effStr =
                item.efficiency != null
                  ? `${(item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency).toFixed(2)}%`
                  : '—';
              const totalIn = Number(item.totalInputKJPerHour) || 0;
              const useful = Number(item.usefulHeatKJPerHour) || 0;
              const losses = Number(item.lossesKJPerHour) || 0;
              const isMain = item.source === 'main';

              return `<tr>
                <td>${index + 1}</td>
                <td><span class="tag ${isMain ? 'tag-main' : 'tag-iot'}">${escapeXml(item.sourceLabel || (isMain ? 'Основной' : 'IoT'))}</span></td>
                <td><strong>${escapeXml(item.targetName || item.name || 'Без названия')}</strong></td>
                <td>${escapeXml(item.furnaceLabel || getFurnaceName(item.furnaceType))}</td>
                <td style="white-space: nowrap;">${item.timestamp ? new Date(item.timestamp).toLocaleString('ru-RU') : '—'}</td>
                <td>${escapeXml(item.status || 'Успешно')}</td>
                <td><span class="tag-eff">${effStr}</span></td>
                <td>${totalIn ? totalIn.toLocaleString('ru-RU') : '—'}</td>
                <td>${useful ? useful.toLocaleString('ru-RU') : '—'}</td>
                <td>${losses ? losses.toLocaleString('ru-RU') : '—'}</td>
                <td style="max-width: 220px; color: var(--text-secondary);">${escapeXml(item.comment || '—')}</td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="footer">
      UrFU HeatBalance © ${new Date().getFullYear()} · Автоматизированный расчёт тепловых балансов сушильных печей
    </div>
  </div>
</body>
</html>`;
}

/**
 * 5. Экспорт в одиночный HTML
 */
export function exportToHtml(items, scope, title, meta) {
  const html = generateHtmlReport(items, scope, title, meta, false);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  downloadBlob(blob, makeFilename(scope, 'html'));
}

/**
 * 6. Печать одиночного PDF через браузерный модуль
 */
export function exportToPdf(items, scope, title, meta) {
  const html = generateHtmlReport(items, scope, title, meta, true);

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  } else {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    downloadBlob(blob, makeFilename(scope, 'html'));
  }
}

function escapeXml(unsafe) {
  if (unsafe == null) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Главный диспетчер пакетного экспорта:
 * Поддерживает как архивные режимы (zip-pdf, zip-excel, zip-csv, zip-xml, zip-json),
 * так и одиночные сводные ведомости (excel, csv, html, xml, json).
 */
export async function exportBatchCalculations({
  items = [],
  format = 'excel',
  scope = 'all',
  title = '',
  meta = {},
}) {
  if (!items || items.length === 0) {
    throw new Error('Нет доступных расчётов для формирования выгрузки.');
  }

  const normalizedFormat = format.toLowerCase();

  // Режимы архивации ZIP с отдельными файлами (если вызываются)
  if (normalizedFormat.startsWith('zip-')) {
    const subFormat = normalizedFormat.replace('zip-', '');
    return await exportZipArchive({
      items,
      format: subFormat,
      scope,
      title,
      meta,
    });
  }

  // Одиночные сводные ведомости
  switch (normalizedFormat) {
    case 'excel':
    case 'xlsx':
      await exportToExcel(items, scope, title, meta);
      break;
    case 'csv':
      exportToCsv(items, scope, title, meta);
      break;
    case 'xml':
      exportToXml(items, scope, title, meta);
      break;
    case 'json':
      exportToJson(items, scope, title, meta);
      break;
    case 'html':
      exportToHtml(items, scope, title, meta);
      break;
    case 'pdf':
      exportToPdf(items, scope, title, meta);
      break;
    default:
      // По умолчанию - таблица Excel
      await exportToExcel(items, scope, title, meta);
      break;
  }
}
