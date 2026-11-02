/**
 * Утилиты пакетного экспорта расчётов системы UrFU HeatBalance.
 * Поддерживает выгрузку основных расчётов, расчётов IoT-панели и сводного архива аккаунта
 * в форматах: PDF (.pdf), Excel (.xlsx), CSV (.csv), XML (.xml), JSON (.json), HTML (.html).
 */

import { downloadBlob } from '../api/reportApi';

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
 * 1. Экспорт в формат JSON
 */
function exportToJson(items, scope, title, meta) {
  const summary = computeSummary(items);
  const data = {
    system: 'UrFU HeatBalance - Платформа расчёта тепловых балансов сушильных печей',
    version: '1.5',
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
      totalInputKJPerHour: item.totalInputKJPerHour || item.results?.totalInputKJPerHour || null,
      usefulHeatKJPerHour: item.usefulHeatKJPerHour || item.results?.usefulHeatKJPerHour || null,
      lossesKJPerHour: item.lossesKJPerHour || item.results?.lossesKJPerHour || null,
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
 * 2. Экспорт в формат CSV (с UTF-8 BOM для корректного открытия в Excel)
 */
function exportToCsv(items, scope, title, meta) {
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
  // Информационная шапка отчёта
  rows.push([escapeCsv('Комплекс'), escapeCsv('UrFU HeatBalance - Теплотехнические расчёты')].join(';'));
  rows.push([escapeCsv('Отчёт'), escapeCsv(title || 'Сводная ведомость расчётов')].join(';'));
  rows.push([escapeCsv('Дата выгрузки'), escapeCsv(new Date().toLocaleString('ru-RU'))].join(';'));
  rows.push([escapeCsv('Пользователь'), escapeCsv(meta?.username || 'текущий аккаунт')].join(';'));
  rows.push([escapeCsv('Всего записей'), escapeCsv(summary.totalCount)].join(';'));
  rows.push([escapeCsv('Средний КПД'), escapeCsv(`${summary.avgEfficiency} %`)].join(';'));
  rows.push(''); // Пустая строка-разделитель

  // Заголовки таблицы
  rows.push(headers.map(escapeCsv).join(';'));

  // Строки таблицы
  items.forEach((item, index) => {
    const effStr =
      item.efficiency != null
        ? (item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency).toFixed(2)
        : '—';
    const totalIn = item.totalInputKJPerHour || item.results?.totalInputKJPerHour || '—';
    const useful = item.usefulHeatKJPerHour || item.results?.usefulHeatKJPerHour || '—';
    const losses = item.lossesKJPerHour || item.results?.lossesKJPerHour || '—';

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
 * 3. Экспорт в формат Excel (.xlsx через XML Spreadsheet 2003 со стилями и форматированием)
 */
function exportToExcel(items, scope, title, meta) {
  const summary = computeSummary(items);
  const nowStr = new Date().toLocaleString('ru-RU');

  // Формируем XML Spreadsheet 2003
  let xml = `<?xml version="1.0" encoding="utf-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
  <Author>UrFU HeatBalance</Author>
  <Created>${new Date().toISOString()}</Created>
  <Company>УрФУ</Company>
 </DocumentProperties>
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Borders/>
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#000000"/>
   <Interior/>
   <NumberFormat/>
   <Protection/>
  </Style>
  <Style ss:ID="HeaderStyle">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0F172A"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#475569"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#475569"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0F172A"/>
   </Borders>
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#FFFFFF" ss:Bold="1"/>
   <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="TitleStyle">
   <Font ss:FontName="Segoe UI" ss:Size="16" ss:Color="#0F172A" ss:Bold="1"/>
  </Style>
  <Style ss:ID="SubtitleStyle">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#64748B" ss:Italic="1"/>
  </Style>
  <Style ss:ID="KpiLabel">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#334155" ss:Bold="1"/>
   <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="KpiValue">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#0F172A" ss:Bold="1"/>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="RowEven">
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="RowOdd">
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="EffHigh">
   <Alignment ss:Horizontal="Right"/>
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#15803D" ss:Bold="1"/>
   <NumberFormat ss:Format="0.00%"/>
  </Style>
  <Style ss:ID="NumberCell">
   <Alignment ss:Horizontal="Right"/>
   <NumberFormat ss:Format="#,##0.00"/>
  </Style>
 </Styles>

 <!-- ЛИСТ 1: РЕЕСТР ВСЕХ РАСЧЁТОВ -->
 <Worksheet ss:Name="Реестр расчётов">
  <Table ss:DefaultRowHeight="20">
   <Column ss:Width="40"/>
   <Column ss:Width="130"/>
   <Column ss:Width="220"/>
   <Column ss:Width="160"/>
   <Column ss:Width="140"/>
   <Column ss:Width="100"/>
   <Column ss:Width="90"/>
   <Column ss:Width="140"/>
   <Column ss:Width="140"/>
   <Column ss:Width="140"/>
   <Column ss:Width="220"/>

   <!-- Заголовок страницы -->
   <Row ss:Height="30">
    <Cell ss:MergeAcross="10" ss:StyleID="TitleStyle"><Data ss:Type="String">UrFU HeatBalance · ${title || 'Реестр расчётов теплового баланса'}</Data></Cell>
   </Row>
   <Row ss:Height="20">
    <Cell ss:MergeAcross="10" ss:StyleID="SubtitleStyle"><Data ss:Type="String">Выгружено: ${nowStr} | Аккаунт: ${meta?.username || 'Пользователь'} | Всего расчётов: ${summary.totalCount} | Средний КПД: ${summary.avgEfficiency}%</Data></Cell>
   </Row>
   <Row ss:Height="10"/>

   <!-- Шапка таблицы -->
   <Row ss:Height="26">
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">№</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Источник</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Наименование объекта</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Тип агрегата</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Дата расчёта</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Статус</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">КПД, %</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Подвод тепла, кДж/ч</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Полезное тепло, кДж/ч</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Потери тепла, кДж/ч</Data></Cell>
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">Комментарий / Заметки</Data></Cell>
   </Row>
`;

  items.forEach((item, index) => {
    const rowStyle = index % 2 === 0 ? 'RowEven' : 'RowOdd';
    const effVal =
      item.efficiency != null
        ? Number((item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency).toFixed(2))
        : null;
    const totalIn = Number(item.totalInputKJPerHour || item.results?.totalInputKJPerHour) || 0;
    const useful = Number(item.usefulHeatKJPerHour || item.results?.usefulHeatKJPerHour) || 0;
    const losses = Number(item.lossesKJPerHour || item.results?.lossesKJPerHour) || 0;
    const dateStr = item.timestamp ? new Date(item.timestamp).toLocaleString('ru-RU') : '—';

    xml += `   <Row ss:Height="22" ss:StyleID="${rowStyle}">
    <Cell><Data ss:Type="Number">${index + 1}</Data></Cell>
    <Cell><Data ss:Type="String">${escapeXml(item.sourceLabel || (item.source === 'main' ? 'Основной расчёт' : 'IoT Панель'))}</Data></Cell>
    <Cell><Data ss:Type="String">${escapeXml(item.targetName || item.name || 'Без названия')}</Data></Cell>
    <Cell><Data ss:Type="String">${escapeXml(item.furnaceLabel || getFurnaceName(item.furnaceType))}</Data></Cell>
    <Cell><Data ss:Type="String">${escapeXml(dateStr)}</Data></Cell>
    <Cell><Data ss:Type="String">${escapeXml(item.status || 'Успешно')}</Data></Cell>
    <Cell ss:StyleID="EffHigh"><Data ss:Type="Number">${effVal != null ? (effVal / 100).toFixed(4) : 0}</Data></Cell>
    <Cell ss:StyleID="NumberCell"><Data ss:Type="Number">${totalIn}</Data></Cell>
    <Cell ss:StyleID="NumberCell"><Data ss:Type="Number">${useful}</Data></Cell>
    <Cell ss:StyleID="NumberCell"><Data ss:Type="Number">${losses}</Data></Cell>
    <Cell><Data ss:Type="String">${escapeXml(item.comment || '')}</Data></Cell>
   </Row>\n`;
  });

  xml += `  </Table>
 </Worksheet>

 <!-- ЛИСТ 2: СВОДКА И СТАТИСТИКА -->
 <Worksheet ss:Name="Сводка и показатели">
  <Table ss:DefaultRowHeight="20">
   <Column ss:Width="220"/>
   <Column ss:Width="200"/>

   <Row ss:Height="28">
    <Cell ss:MergeAcross="1" ss:StyleID="TitleStyle"><Data ss:Type="String">Сводные показатели энергоэффективности</Data></Cell>
   </Row>
   <Row ss:Height="10"/>

   <Row ss:Height="22">
    <Cell ss:StyleID="KpiLabel"><Data ss:Type="String">Область выгрузки:</Data></Cell>
    <Cell ss:StyleID="KpiValue"><Data ss:Type="String">${escapeXml(title || 'Расчёты теплового баланса')}</Data></Cell>
   </Row>
   <Row ss:Height="22">
    <Cell ss:StyleID="KpiLabel"><Data ss:Type="String">Всего расчётов в отчёте:</Data></Cell>
    <Cell ss:StyleID="KpiValue"><Data ss:Type="Number">${summary.totalCount}</Data></Cell>
   </Row>
   <Row ss:Height="22">
    <Cell ss:StyleID="KpiLabel"><Data ss:Type="String">Из них основных расчётов:</Data></Cell>
    <Cell ss:StyleID="KpiValue"><Data ss:Type="Number">${summary.mainCount}</Data></Cell>
   </Row>
   <Row ss:Height="22">
    <Cell ss:StyleID="KpiLabel"><Data ss:Type="String">Из них расчётов IoT-панели:</Data></Cell>
    <Cell ss:StyleID="KpiValue"><Data ss:Type="Number">${summary.iotCount}</Data></Cell>
   </Row>
   <Row ss:Height="22">
    <Cell ss:StyleID="KpiLabel"><Data ss:Type="String">Средний энергетический КПД (η):</Data></Cell>
    <Cell ss:StyleID="KpiValue"><Data ss:Type="String">${summary.avgEfficiency} %</Data></Cell>
   </Row>
   <Row ss:Height="16"/>

   <Row ss:Height="24">
    <Cell ss:MergeAcross="1" ss:StyleID="HeaderStyle"><Data ss:Type="String">Распределение по типам агрегатов</Data></Cell>
   </Row>
`;

  Object.entries(summary.furnaceCounts).forEach(([fname, count]) => {
    xml += `   <Row ss:Height="20">
    <Cell ss:StyleID="RowEven"><Data ss:Type="String">${escapeXml(fname)}</Data></Cell>
    <Cell ss:StyleID="NumberCell"><Data ss:Type="Number">${count}</Data></Cell>
   </Row>\n`;
  });

  xml += `  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, makeFilename(scope, 'excel'));
}

/**
 * 4. Экспорт в формат XML
 */
function exportToXml(items, scope, title, meta) {
  const summary = computeSummary(items);
  let xml = `<?xml version="1.0" encoding="utf-8"?>
<HeatBalanceBatchReport system="UrFU HeatBalance" version="1.5" exportScope="${escapeXml(scope)}" generatedAt="${new Date().toISOString()}">
  <Metadata>
    <Title>${escapeXml(title || 'Экспорт расчётов теплового баланса')}</Title>
    <Account>${escapeXml(meta?.username || 'user')}</Account>
    <TotalCount>${summary.totalCount}</TotalCount>
    <MainCalculationsCount>${summary.mainCount}</MainCalculationsCount>
    <IoTCalculationsCount>${summary.iotCount}</IoTCalculationsCount>
    <AverageEfficiencyPercent>${summary.avgEfficiency}</AverageEfficiencyPercent>
  </Metadata>
  <FurnaceBreakdown>\n`;

  Object.entries(summary.furnaceCounts).forEach(([fname, count]) => {
    xml += `    <Furnace name="${escapeXml(fname)}" count="${count}" />\n`;
  });

  xml += `  </FurnaceBreakdown>
  <Calculations>\n`;

  items.forEach((item, idx) => {
    const effStr =
      item.efficiency != null
        ? (item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency).toFixed(2)
        : null;

    xml += `    <Calculation index="${idx + 1}" id="${escapeXml(item.id || '')}">
      <Source>${escapeXml(item.sourceLabel || item.source)}</Source>
      <ObjectName>${escapeXml(item.targetName || item.name || '')}</ObjectName>
      <FurnaceType code="${item.furnaceType || ''}">${escapeXml(item.furnaceLabel || getFurnaceName(item.furnaceType))}</FurnaceType>
      <Date>${escapeXml(item.timestamp || '')}</Date>
      <Status>${escapeXml(item.status || 'Успешно')}</Status>
      <EfficiencyPercent>${effStr || ''}</EfficiencyPercent>
      <EnergyBalance>
        <TotalInputKJPerHour>${item.totalInputKJPerHour || item.results?.totalInputKJPerHour || ''}</TotalInputKJPerHour>
        <UsefulHeatKJPerHour>${item.usefulHeatKJPerHour || item.results?.usefulHeatKJPerHour || ''}</UsefulHeatKJPerHour>
        <LossesKJPerHour>${item.lossesKJPerHour || item.results?.lossesKJPerHour || ''}</LossesKJPerHour>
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
 * 5. Экспорт в формат HTML (интерактивный веб-отчёт с тёмной темой и поддержкой прямой печати)
 */
function exportToHtml(items, scope, title, meta) {
  const summary = computeSummary(items);
  const nowStr = new Date().toLocaleString('ru-RU');

  const html = `<!DOCTYPE html>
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
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: var(--bg-primary);
      color: var(--text-primary);
      padding: 32px 24px;
      line-height: 1.5;
    }
    .container { max-width: 1400px; margin: 0 auto; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      padding-bottom: 24px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 28px;
    }
    .header-logo { display: flex; align-items: center; gap: 14px; }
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
    h1 { font-size: 24px; font-weight: 700; color: var(--text-primary); }
    .subtitle { color: var(--text-secondary); font-size: 14px; margin-top: 4px; }
    .btn-print {
      background: linear-gradient(135deg, #f97316, #ea580c);
      color: white;
      border: none;
      padding: 10px 20px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      box-shadow: 0 4px 12px var(--accent-glow);
    }
    .btn-print:hover { opacity: 0.9; }

    /* KPI Cards */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 32px;
    }
    .kpi-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 18px 20px;
    }
    .kpi-title { color: var(--text-secondary); font-size: 13px; font-weight: 500; }
    .kpi-value { font-size: 26px; font-weight: 700; color: var(--text-primary); margin-top: 6px; }
    .kpi-value.eff { color: var(--success); }

    /* Table */
    .table-container {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow-x: auto;
    }
    table { width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; }
    th {
      background: #111827;
      color: var(--text-secondary);
      font-weight: 600;
      padding: 14px 16px;
      border-bottom: 2px solid var(--border);
      white-space: nowrap;
    }
    td {
      padding: 14px 16px;
      border-bottom: 1px solid var(--border);
      color: var(--text-primary);
    }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: rgba(255, 255, 255, 0.02); }

    .tag {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
    }
    .tag-main { background: rgba(59, 130, 246, 0.15); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.3); }
    .tag-iot { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
    .tag-eff { font-weight: 700; color: var(--success); }

    .footer {
      margin-top: 36px;
      text-align: center;
      color: var(--text-secondary);
      font-size: 12px;
      border-top: 1px solid var(--border);
      padding-top: 20px;
    }

    @media print {
      body { background: #ffffff !important; color: #000000 !important; padding: 0 !important; }
      .btn-print { display: none !important; }
      .header { border-bottom: 2px solid #000000 !important; }
      h1, .kpi-value { color: #000000 !important; }
      .subtitle, .kpi-title, .footer { color: #555555 !important; }
      .kpi-card, .table-container { background: #ffffff !important; border: 1px solid #cccccc !important; }
      th { background: #f0f0f0 !important; color: #000000 !important; border-bottom: 2px solid #333333 !important; }
      td { color: #000000 !important; border-bottom: 1px solid #e0e0e0 !important; }
      .tag { border: 1px solid #999999 !important; color: #000000 !important; background: transparent !important; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-logo">
        <div>
          <span class="badge">UrFU HeatBalance</span>
          <h1 style="margin-top: 4px;">${escapeXml(title || 'Сводная ведомость расчётов теплового баланса')}</h1>
          <div class="subtitle">Сформировано: ${nowStr} · Аккаунт: ${escapeXml(meta?.username || 'user')}</div>
        </div>
      </div>
      <button class="btn-print" onclick="window.print()">
        🖨️ Распечатать / Экспорт в PDF
      </button>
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
            <th>Раздел / Источник</th>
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
              const totalIn = Number(item.totalInputKJPerHour || item.results?.totalInputKJPerHour) || 0;
              const useful = Number(item.usefulHeatKJPerHour || item.results?.usefulHeatKJPerHour) || 0;
              const losses = Number(item.lossesKJPerHour || item.results?.lossesKJPerHour) || 0;
              const isMain = item.source === 'main';

              return `<tr>
                <td>${index + 1}</td>
                <td><span class="tag ${isMain ? 'tag-main' : 'tag-iot'}">${escapeXml(item.sourceLabel || (isMain ? 'Основной расчёт' : 'IoT Панель'))}</span></td>
                <td><strong>${escapeXml(item.targetName || item.name || 'Без названия')}</strong></td>
                <td>${escapeXml(item.furnaceLabel || getFurnaceName(item.furnaceType))}</td>
                <td style="white-space: nowrap;">${item.timestamp ? new Date(item.timestamp).toLocaleString('ru-RU') : '—'}</td>
                <td>${escapeXml(item.status || 'Успешно')}</td>
                <td><span class="tag-eff">${effStr}</span></td>
                <td>${totalIn ? totalIn.toLocaleString('ru-RU') : '—'}</td>
                <td>${useful ? useful.toLocaleString('ru-RU') : '—'}</td>
                <td>${losses ? losses.toLocaleString('ru-RU') : '—'}</td>
                <td style="max-width: 200px; color: var(--text-secondary);">${escapeXml(item.comment || '—')}</td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="footer">
      UrFU HeatBalance © ${new Date().getFullYear()} · Автоматизированный теплофизический расчёт промышленных сушильных печей
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  downloadBlob(blob, makeFilename(scope, 'html'));
}

/**
 * 6. Экспорт в формат PDF (официальный печатный бланк)
 */
function exportToPdf(items, scope, title, meta) {
  const summary = computeSummary(items);
  const nowStr = new Date().toLocaleString('ru-RU');

  // Формируем чистый PDF документ (спецификация PDF 1.4)
  const lines = [
    `UrFU HeatBalance - Сводная ведомость расчётов теплового баланса`,
    `=============================================================`,
    `Область выгрузки: ${title || 'Все расчёты'}`,
    `Дата формирования: ${nowStr}`,
    `Пользователь: ${meta?.username || 'user'}`,
    `Всего записей: ${summary.totalCount} (Основных: ${summary.mainCount}, IoT: ${summary.iotCount})`,
    `Средний энергетический КПД (η): ${summary.avgEfficiency}%`,
    ``,
    `Таблица расчётов:`,
    `----------------------------------------------------------------------------------------------------`,
    `№  | Источник        | Объект                | Тип агрегата         | Дата             | КПД (%) `,
    `----------------------------------------------------------------------------------------------------`,
  ];

  items.forEach((item, idx) => {
    const num = String(idx + 1).padEnd(3);
    const src = String(item.sourceLabel || (item.source === 'main' ? 'Основной' : 'IoT')).padEnd(15);
    const name = String((item.targetName || item.name || 'Расчёт').slice(0, 21)).padEnd(22);
    const type = String((item.furnaceLabel || getFurnaceName(item.furnaceType)).slice(0, 19)).padEnd(21);
    const dt = String(item.timestamp ? new Date(item.timestamp).toLocaleDateString('ru-RU') : '—').padEnd(17);
    const eff = item.efficiency != null
      ? `${(item.efficiency <= 1.0 ? item.efficiency * 100 : item.efficiency).toFixed(2)}%`
      : '—';
    lines.push(`${num}| ${src}| ${name}| ${type}| ${dt}| ${eff}`);
  });

  lines.push(`----------------------------------------------------------------------------------------------------`);
  lines.push(``);
  lines.push(`UrFU HeatBalance Platform (c) ${new Date().getFullYear()}`);

  const content = lines.join('\n');
  const pdfHeader = `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  const pdfPages = `2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n`;
  const pdfPage = `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>\nendobj\n`;
  
  // Экранирование текста для потока PDF
  const escapedText = content
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

  // Создаем текстовый блок PDF
  const textStream = `BT\n/F1 9 Tf\n30 750 Td\n14 TL\n` +
    escapedText.split('\n').map(l => `(${l}) '`).join('\n') +
    `\nET`;

  const pdfStream = `4 0 obj\n<< /Length ${textStream.length} >>\nstream\n${textStream}\nendstream\nendobj\n`;
  const xref = `xref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000300 00000 n \ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${pdfHeader.length + pdfPages.length + pdfPage.length + pdfStream.length}\n%%EOF`;

  const fullPdf = pdfHeader + pdfPages + pdfPage + pdfStream + xref;
  const blob = new Blob([fullPdf], { type: 'application/pdf' });
  downloadBlob(blob, makeFilename(scope, 'pdf'));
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
 * Главная точка входа для пакетного экспорта списка расчётов в любом выбранном формате.
 * 
 * @param {object} options
 * @param {Array} options.items - список расчётов (нормализованный)
 * @param {string} options.format - 'pdf' | 'excel' | 'xlsx' | 'csv' | 'xml' | 'json' | 'html'
 * @param {string} [options.scope='all'] - 'main' | 'iot' | 'all'
 * @param {string} [options.title] - название отчёта
 * @param {object} [options.meta] - метаданные (username и т.д.)
 */
export function exportBatchCalculations({ items = [], format = 'pdf', scope = 'all', title = '', meta = {} }) {
  if (!items || items.length === 0) {
    throw new Error('Нет доступных расчётов для формирования выгрузки.');
  }

  const normalizedFormat = format.toLowerCase();

  switch (normalizedFormat) {
    case 'excel':
    case 'xlsx':
      exportToExcel(items, scope, title, meta);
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
    default:
      exportToPdf(items, scope, title, meta);
      break;
  }
}

