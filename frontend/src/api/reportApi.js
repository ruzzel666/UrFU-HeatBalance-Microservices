import axiosInstance, { getUseMocks } from './axiosInstance';

/**
 * Вспомогательная функция для инициирования скачивания Blob-файла в браузере.
 */
export function downloadBlob(blob, defaultFilename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', defaultFilename);
  document.body.appendChild(link);
  link.click();
  link.parentNode.removeChild(link);
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

/**
 * Извлечение имени файла из HTTP-заголовка Content-Disposition.
 */
function extractFilename(contentDisposition, defaultFilename) {
  if (!contentDisposition) return defaultFilename;
  const match = contentDisposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return defaultFilename;
}

/**
 * Генерация mock-файла в режиме работы без backend (Vite mock mode).
 */
function generateMockBlob(format, datasetName, calculationType, result) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeName = (datasetName || 'report').replace(/\s+/g, '_');

  switch (format) {
    case 'csv': {
      const csvContent =
        '\uFEFFПараметр;Значение\n' +
        `Комплекс;UrFU HeatBalance\n` +
        `Вариант;${datasetName || 'Расчёт'}\n` +
        `КПД;${((result?.efficiency || 0.65) * 100).toFixed(2)} %\n` +
        `Подвод энергии;${result?.totalInputKJPerHour || 1500000} кДж/ч\n` +
        `Полезное тепло;${result?.usefulHeatKJPerHour || 975000} кДж/ч\n` +
        `Потери;${result?.lossesKJPerHour || 525000} кДж/ч\n`;
      return {
        blob: new Blob([csvContent], { type: 'text/csv;charset=utf-8' }),
        filename: `heat-balance-${safeName}-${timestamp}.csv`,
      };
    }
    case 'xml': {
      const xmlContent =
        `<?xml version="1.0" encoding="utf-8"?>\n` +
        `<HeatBalanceReport generator="UrFU HeatBalance" generatedAt="${new Date().toISOString()}">\n` +
        `  <Metadata>\n` +
        `    <DatasetName>${datasetName || 'Расчёт'}</DatasetName>\n` +
        `    <CalculationType>${calculationType || 2}</CalculationType>\n` +
        `  </Metadata>\n` +
        `  <Summary>\n` +
        `    <TotalInputKJPerHour>${result?.totalInputKJPerHour || 1500000}</TotalInputKJPerHour>\n` +
        `    <UsefulHeatKJPerHour>${result?.usefulHeatKJPerHour || 975000}</UsefulHeatKJPerHour>\n` +
        `    <LossesKJPerHour>${result?.lossesKJPerHour || 525000}</LossesKJPerHour>\n` +
        `    <Efficiency>${result?.efficiency || 0.65}</Efficiency>\n` +
        `  </Summary>\n` +
        `</HeatBalanceReport>`;
      return {
        blob: new Blob([xmlContent], { type: 'application/xml;charset=utf-8' }),
        filename: `heat-balance-${safeName}-${timestamp}.xml`,
      };
    }
    case 'json': {
      const jsonContent = JSON.stringify(
        {
          generator: 'UrFU HeatBalance Mock Report',
          generatedAt: new Date().toISOString(),
          datasetName,
          calculationType,
          result,
        },
        null,
        2
      );
      return {
        blob: new Blob([jsonContent], { type: 'application/json;charset=utf-8' }),
        filename: `heat-balance-${safeName}-${timestamp}.json`,
      };
    }
    case 'excel':
    case 'xlsx': {
      const tsvContent =
        '\uFEFFПараметр\tЗначение\n' +
        `UrFU HeatBalance\tОтчёт\n` +
        `Вариант\t${datasetName || 'Расчёт'}\n` +
        `КПД\t${((result?.efficiency || 0.65) * 100).toFixed(2)}%\n`;
      return {
        blob: new Blob([tsvContent], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        filename: `heat-balance-${safeName}-${timestamp}.xlsx`,
      };
    }
    case 'pdf':
    default: {
      const textContent =
        `%PDF-1.4\nUrFU HeatBalance Report: ${datasetName || 'Расчёт'}\n` +
        `КПД: ${((result?.efficiency || 0.65) * 100).toFixed(2)}%\n`;
      return {
        blob: new Blob([textContent], { type: 'application/pdf' }),
        filename: `heat-balance-${safeName}-${timestamp}.pdf`,
      };
    }
  }
}

/**
 * Экспорт отчёта по идентификатору сохранённого расчёта (Run ID).
 *
 * @param {string} runId - GUID расчёта
 * @param {string} [format='pdf'] - формат (pdf, excel, csv, xml, json)
 */
export async function exportReportByRun(runId, format = 'pdf') {
  if (getUseMocks()) {
    console.log('[API Mock] exportReportByRun', { runId, format });
    const { blob, filename } = generateMockBlob(format, `Run_${runId.substring(0, 8)}`, 2, null);
    downloadBlob(blob, filename);
    return;
  }

  const response = await axiosInstance.get(`/reports/${runId}/export`, {
    params: { format },
    responseType: 'blob',
  });

  const extension = format === 'excel' ? 'xlsx' : format;
  const defaultFilename = `heat-balance-${runId.substring(0, 8)}.${extension}`;
  const filename = extractFilename(response.headers['content-disposition'], defaultFilename);

  downloadBlob(response.data, filename);
}

/**
 * Прямой экспорт результатов расчёта без предварительного сохранения в БД.
 *
 * @param {object} payload - данные расчёта
 * @param {string} payload.format - формат отчёта (pdf, excel, csv, xml, json)
 * @param {string} [payload.datasetName] - название варианта расчёта
 * @param {number} payload.calculationType - тип агрегата (1: Conveyor, 2: Chamber, 3: Electric, 4: Drum)
 * @param {object} payload.result - результаты расчёта HeatBalanceResult
 * @param {string} [payload.comment] - примечания к расчёту
 */
export async function exportReportDirect(payload) {
  const {
    format = 'pdf',
    datasetName = 'Расчёт теплового баланса',
    calculationType = 2,
    result,
    comment = '',
  } = payload;

  if (getUseMocks()) {
    console.log('[API Mock] exportReportDirect', payload);
    const { blob, filename } = generateMockBlob(format, datasetName, calculationType, result);
    downloadBlob(blob, filename);
    return;
  }

  const response = await axiosInstance.post(
    '/reports/export',
    {
      format,
      datasetName,
      calculationType,
      result,
      comment,
      inputParameters: payload.inputParameters,
      chartImages: payload.chartImages,
    },
    {
      responseType: 'blob',
    }
  );

  const extension = format === 'excel' ? 'xlsx' : format;
  const defaultFilename = `heat-balance-${format}-${Date.now()}.${extension}`;
  const filename = extractFilename(response.headers['content-disposition'], defaultFilename);

  downloadBlob(response.data, filename);
}
