import React from 'react';
import {
  Card,
  Row,
  Col,
  Statistic,
  Table,
  Button,
  Space,
  Segmented,
  Select,
  Tag,
  Tooltip,
  Typography,
  Empty,
} from 'antd';
import {
  LineChartOutlined,
  ClusterOutlined,
  ApiOutlined,
  ReloadOutlined,
  DashboardOutlined,
  HistoryOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import ExportAllCalculationsButton from '../../../components/ExportAllCalculationsButton';
import { getStatusTag, getFurnaceLabel, getSensorLabel } from './iotConstants';

const { Title, Text } = Typography;

export default function EfficiencyMonitoringTab({
  groups,
  devices,
  monitoringType,
  setMonitoringType,
  selectedMonitoringTargetId,
  setSelectedMonitoringTargetId,
  monitoringLogs,
  monitoringLoading,
  onRefresh,
  onViewBalance,
}) {
  const validEffs = (monitoringLogs || [])
    .map((l) => l.efficiencyValue)
    .filter((val) => val !== null && val !== undefined && !isNaN(val));

  const latest = validEffs.length > 0 ? validEffs[validEffs.length - 1] : null;
  const avg =
    validEffs.length > 0 ? validEffs.reduce((a, b) => a + b, 0) / validEffs.length : null;
  const min = validEffs.length > 0 ? Math.min(...validEffs) : null;
  const max = validEffs.length > 0 ? Math.max(...validEffs) : null;

  const getEffColor = (val) => {
    if (val === null) return 'default';
    if (val >= 80) return '#52c41a';
    if (val >= 60) return '#fa8c16';
    return '#f5222d';
  };

  const chartLogs = (monitoringLogs || []).filter(
    (l) => l.efficiencyValue !== null && l.efficiencyValue !== undefined && !isNaN(l.efficiencyValue)
  );

  const effs = chartLogs.map((l) => l.efficiencyValue);
  const minE = Math.max(0, Math.floor(Math.min(...effs, 0) - 5));
  const maxE = Math.min(100, Math.ceil(Math.max(...effs, 100) + 5));
  const rangeE = maxE - minE || 1;

  const chartWidth = 650;
  const chartHeight = 160;
  const padLeft = 45;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 30;
  const drawW = chartWidth - padLeft - padRight;
  const drawH = chartHeight - padTop - padBottom;

  const points = chartLogs.map((log, index) => {
    const x =
      chartLogs.length > 1
        ? padLeft + (index / (chartLogs.length - 1)) * drawW
        : padLeft + drawW / 2;
    const y = padTop + drawH - ((log.efficiencyValue - minE) / rangeE) * drawH;
    return { x, y, log };
  });

  let pathD = '';
  let areaD = '';

  if (points.length === 1) {
    pathD = `M ${padLeft} ${points[0].y} L ${chartWidth - padRight} ${points[0].y}`;
    areaD = `M ${padLeft} ${points[0].y} L ${chartWidth - padRight} ${points[0].y} L ${chartWidth - padRight} ${padTop + drawH} L ${padLeft} ${padTop + drawH} Z`;
  } else if (points.length > 1) {
    pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + drawH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + drawH).toFixed(1)} Z`;
  }

  return (
    <Card className="iot-card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 20,
        }}
      >
        <div>
          <Title level={4} style={{ margin: 0 }}>
            <LineChartOutlined /> Мониторинг энергетического КПД (η)
          </Title>
          <Text type="secondary">
            Анализ динамики энергоэффективности оборудования по данным телеметрии
          </Text>
        </div>
        <Space wrap>
          <Segmented
            options={[
              { label: 'Группы (Установки)', value: 'group', icon: <ClusterOutlined /> },
              { label: 'Отдельные датчики', value: 'device', icon: <ApiOutlined /> },
            ]}
            value={monitoringType}
            onChange={(val) => {
              setMonitoringType(val);
              setSelectedMonitoringTargetId(null);
            }}
          />
          <Select
            style={{ width: 280 }}
            placeholder={monitoringType === 'group' ? 'Выберите группу...' : 'Выберите датчик...'}
            value={selectedMonitoringTargetId}
            onChange={setSelectedMonitoringTargetId}
            options={
              monitoringType === 'group'
                ? (groups || []).map((g) => ({
                    label: `${g.name} (${getFurnaceLabel(g.calculationType)})`,
                    value: g.id,
                  }))
                : (devices || []).map((d) => ({
                    label: `${d.name} (${getSensorLabel(d.sensorType)})`,
                    value: d.id,
                  }))
            }
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={() => onRefresh(monitoringType, selectedMonitoringTargetId)}
            loading={monitoringLoading}
          />
        </Space>
      </div>

      {/* KPI Metrics Summary Row */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card
            size="small"
            style={{
              background: 'var(--bg-card, var(--ant-color-bg-container))',
              borderRadius: 8,
              borderColor: 'var(--border-color, rgba(148, 163, 184, 0.25))',
            }}
          >
            <Statistic
              title="Текущий КПД (η)"
              value={latest !== null ? latest.toFixed(2) : '—'}
              suffix="%"
              valueStyle={{ color: getEffColor(latest), fontWeight: 700 }}
              prefix={<DashboardOutlined />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card
            size="small"
            style={{
              background: 'var(--bg-card, var(--ant-color-bg-container))',
              borderRadius: 8,
              borderColor: 'var(--border-color, rgba(148, 163, 184, 0.25))',
            }}
          >
            <Statistic
              title="Средний КПД"
              value={avg !== null ? avg.toFixed(2) : '—'}
              suffix="%"
              valueStyle={{ color: getEffColor(avg) }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card
            size="small"
            style={{
              background: 'var(--bg-card, var(--ant-color-bg-container))',
              borderRadius: 8,
              borderColor: 'var(--border-color, rgba(148, 163, 184, 0.25))',
            }}
          >
            <Statistic
              title="Диапазон Min ... Max"
              value={min !== null && max !== null ? `${min.toFixed(1)}% ... ${max.toFixed(1)}%` : '—'}
              valueStyle={{ fontSize: 16, marginTop: 4 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card
            size="small"
            style={{
              background: 'var(--bg-card, var(--ant-color-bg-container))',
              borderRadius: 8,
              borderColor: 'var(--border-color, rgba(148, 163, 184, 0.25))',
            }}
          >
            <Statistic
              title="Всего расчётов"
              value={(monitoringLogs || []).length}
              prefix={<HistoryOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* SVG Line Chart */}
      {chartLogs.length === 0 ? (
        <Card
          style={{
            background: 'var(--bg-card, var(--ant-color-bg-container))',
            textAlign: 'center',
            padding: '30px 0',
            borderRadius: 8,
            borderColor: 'var(--border-color, rgba(148, 163, 184, 0.25))',
          }}
        >
          <Empty
            description={
              <span>
                Нет зафиксированных расчётов КПД для данного объекта.<br />
                <Text type="secondary" style={{ fontSize: 13 }}>
                  Отправьте телеметрию или выполните расчёт группы, чтобы сформировать график динамики КПД.
                </Text>
              </span>
            }
          />
        </Card>
      ) : (
        <div className="iot-chart-wrapper" style={{ maxWidth: '100%' }}>
          <div className="iot-chart-header">
            <Text strong>График динамики КПД</Text>
            <Tag color="cyan">Зафиксировано точек: {chartLogs.length}</Tag>
          </div>

          <svg className="iot-svg-chart" viewBox={`0 0 ${chartWidth} ${chartHeight}`} style={{ overflow: 'visible' }} aria-label="График динамики КПД">
            <defs>
              <linearGradient id="realChartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1890ff" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#1890ff" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Y Grid lines and labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
              const val = (maxE - ratio * rangeE).toFixed(0);
              const yPos = padTop + ratio * drawH;
              return (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={yPos}
                    x2={chartWidth - padRight}
                    y2={yPos}
                    stroke="var(--border-color, rgba(148, 163, 184, 0.25))"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 8}
                    y={yPos + 4}
                    fill="var(--text-secondary, #64748b)"
                    fontSize="10"
                    textAnchor="end"
                  >
                    {val}%
                  </text>
                </g>
              );
            })}

            {/* Area path */}
            <path d={areaD} fill="url(#realChartGrad)" />

            {/* Line path */}
            <path
              d={pathD}
              fill="none"
              stroke="#1890ff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Interactive Data Dots with Tooltip */}
            {points.map((p, idx) => (
              <g key={idx}>
                <Tooltip
                  title={
                    <div>
                      <div>
                        <strong>Время:</strong> {new Date(p.log.timestamp).toLocaleString('ru-RU')}
                      </div>
                      <div>
                        <strong>КПД (η):</strong>{' '}
                        <span style={{ color: '#52c41a', fontWeight: 'bold' }}>
                          {p.log.efficiencyValue.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  }
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="5"
                    fill="#1890ff"
                    stroke="#ffffff"
                    strokeWidth="2"
                    style={{ cursor: 'pointer' }}
                  />
                </Tooltip>
              </g>
            ))}
          </svg>

          {/* X-axis time labels */}
          <div className="iot-chart-labels" style={{ paddingLeft: padLeft, paddingRight: padRight }}>
            {points.length > 0 && (
              <span>
                {new Date(points[0].log.timestamp).toLocaleTimeString('ru-RU', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
            {points.length > 2 && (
              <span>
                {new Date(points[Math.floor(points.length / 2)].log.timestamp).toLocaleTimeString('ru-RU', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
            {points.length > 1 && (
              <span>
                {new Date(points[points.length - 1].log.timestamp).toLocaleTimeString('ru-RU', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
        </div>
      )}

      {/* History Table */}
      <div style={{ marginTop: 28 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 12,
          }}
        >
          <Title level={5} style={{ margin: 0 }}>
            Журнал расчётов оборудования
          </Title>
          <ExportAllCalculationsButton
            scope="iot"
            data={monitoringLogs}
            buttonText="Выгрузить расчёты IoT"
            type="primary"
            size="middle"
            id="btn-export-iot-monitoring"
          />
        </div>
        <Table
          dataSource={monitoringLogs}
          loading={monitoringLoading}
          rowKey="id"
          pagination={{
            pageSize: 25,
            showSizeChanger: true,
            pageSizeOptions: ['10', '25', '50', '100'],
            showTotal: (total, range) => `${range[0]}-${range[1]} из ${total} расчётов`,
          }}
          scroll={{ x: 'max-content' }}
          columns={[
            {
              title: 'Время расчёта',
              dataIndex: 'timestamp',
              key: 'timestamp',
              render: (t) => new Date(t).toLocaleString('ru-RU'),
            },
            {
              title: 'Объект',
              key: 'targetName',
              render: (_, record) => <Text strong>{record.targetName}</Text>,
            },
            {
              title: 'Статус',
              dataIndex: 'status',
              key: 'status',
              width: 120,
              render: (s) => getStatusTag(s),
            },
            {
              title: 'Энергетический КПД (η)',
              key: 'efficiency',
              render: (_, record) =>
                record.efficiencyValue !== null && record.efficiencyValue !== undefined ? (
                  <Tag color="green" style={{ fontSize: 13, padding: '2px 8px' }}>
                    <DashboardOutlined /> {record.efficiencyValue.toFixed(2)}%
                  </Tag>
                ) : (
                  <Text type="secondary">—</Text>
                ),
            },
            {
              title: 'Действия',
              key: 'actions',
              render: (_, record) =>
                record.resultJson ? (
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    icon={<EyeOutlined />}
                    onClick={() =>
                      onViewBalance({
                        ...record,
                        calculationType: record.calculationType,
                        groupName: record.targetName,
                      })
                    }
                  >
                    Просмотреть баланс
                  </Button>
                ) : null,
            },
          ]}
        />
      </div>
    </Card>
  );
}
