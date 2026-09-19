import { useState } from 'react';
import { Button, Dropdown, message } from 'antd';
import {
  DownloadOutlined,
  DownOutlined,
  FilePdfOutlined,
  FileExcelOutlined,
  FileTextOutlined,
  CodeOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { exportReportDirect, exportReportByRun } from '../../api/reportApi';

const FORMAT_ITEMS = [
  {
    key: 'pdf',
    icon: <FilePdfOutlined style={{ color: '#e03131' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Печатный отчёт PDF (.pdf)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Официальный бланк с шапкой и таблицами</div>
      </div>
    ),
  },
  {
    key: 'excel',
    icon: <FileExcelOutlined style={{ color: '#2b8a3e' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Таблица Excel (.xlsx)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Сводный баланс и статьи с формулами</div>
      </div>
    ),
  },
  {
    type: 'divider',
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
        <div style={{ fontSize: '11px', color: '#888' }}>Иерархическая схема для АСУ ТП и ERP</div>
      </div>
    ),
  },
  {
    key: 'json',
    icon: <FileTextOutlined style={{ color: '#f08c00' }} />,
    label: (
      <div>
        <div style={{ fontWeight: 600 }}>Машиночитаемый JSON (.json)</div>
        <div style={{ fontSize: '11px', color: '#888' }}>Полная модель расчёта для внешних API</div>
      </div>
    ),
  },
];

/**
 * Захват SVG-элемента из DOM в формате Base64 PNG для вставки в Excel.
 */
async function captureSvgElement(selector) {
  try {
    const svg = document.querySelector(selector);
    if (!svg) return null;

    const xml = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = svg.clientWidth || 960;
          canvas.height = svg.clientHeight || 440;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

export default function ExportReportButton({
  data,
  inputData,
  runId,
  datasetName = 'Расчёт теплового баланса',
  calculationType = 2,
  comment = '',
  buttonText = 'Экспорт',
  type = 'primary',
  id = 'btn-export-report',
  className = '',
  size = 'middle',
}) {
  const [loading, setLoading] = useState(false);

  const handleExport = async ({ key: format }) => {
    setLoading(true);
    const hideLoadingMsg = message.loading(`Формирование отчёта (${format.toUpperCase()})...`, 0);

    try {
      if (runId) {
        await exportReportByRun(runId, format);
      } else {
        const chartImages = {};
        if (format === 'excel' || format === 'pdf') {
          const sankeyPng = await captureSvgElement('.sankey-wrapper svg, .sankey-container svg');
          if (sankeyPng) {
            chartImages.sankey = sankeyPng;
          }
        }

        await exportReportDirect({
          format,
          datasetName,
          calculationType,
          result: data,
          comment,
          inputParameters: inputData,
          chartImages: Object.keys(chartImages).length > 0 ? chartImages : undefined,
        });
      }
      message.success(`Отчёт (${format.toUpperCase()}) успешно сформирован и загружен!`);
    } catch (err) {
      console.error('Ошибка при экспорте отчёта:', err);
      message.error(
        `Не удалось сформировать отчёт: ${err?.response?.data?.error || err.message || 'Ошибка сервера'}`
      );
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
        icon={loading ? <LoadingOutlined /> : <DownloadOutlined />}
        loading={loading}
        id={id}
        size={size}
        className={`export-btn ${className}`}
      >
        {buttonText} <DownOutlined style={{ fontSize: '10px', marginLeft: 4 }} />
      </Button>
    </Dropdown>
  );
}
