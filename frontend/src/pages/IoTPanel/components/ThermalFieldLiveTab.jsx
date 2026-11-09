import React from 'react';
import {
  Card,
  Row,
  Col,
  Space,
  Tag,
  Button,
  Select,
  Tooltip,
  Badge,
  Typography,
} from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  FireOutlined,
  ThunderboltOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  ApiOutlined,
} from '@ant-design/icons';
import ThermalMap from '../../../components/ThermalMap/ThermalMap';
import { getFurnaceLabel } from './iotConstants';

const { Title, Text } = Typography;

export default function ThermalFieldLiveTab({
  thermalTarget,
  setThermalTarget,
  groups,
  currentThermalGroup,
  currentThermalLayout,
  liveSensors,
  isLiveStreaming,
  setIsLiveStreaming,
  activeSensorId,
  setActiveSensorId,
  onSimulatePulse,
  onSimulateAnomaly,
  onCalculateGroup,
  calculatingGroupId,
  onSelectSensor,
}) {
  return (
    <Card className="iot-card">
      {/* Header Toolbar */}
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
          <Title level={4} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>🗺️ Тепловое поле установки (Live SCADA)</span>
            <Tag color="cyan">МНК &amp; Фурье</Tag>
            {isLiveStreaming && (
              <Badge
                status="processing"
                text={<span style={{ color: '#52c41a', fontWeight: 600 }}>Live поток</span>}
              />
            )}
          </Title>
          <Text type="secondary">
            Физическое размещение датчиков и пространственный температурный градиент для выбранного агрегата
          </Text>
        </div>

        <Space wrap>
          <Text strong>Агрегат:</Text>
          <Select
            style={{ minWidth: 320 }}
            value={thermalTarget}
            onChange={setThermalTarget}
            options={[
              ...((groups || []).length > 0
                ? [
                    {
                      label: 'Подключенные группы (Установки)',
                      options: groups.map((g) => ({
                        label: `${g.name} (${getFurnaceLabel(g.calculationType)})`,
                        value: g.id,
                      })),
                    },
                  ]
                : []),
              {
                label: 'Технологические схемы (Демо)',
                options: [
                  { label: '🏛️ Камерная печь периодического действия (Демо)', value: 'demo_2' },
                  { label: '⛓️ Конвейерная сушильная печь (Демо)', value: 'demo_1' },
                  { label: '⚡ Электрическая печь сопротивления (Демо)', value: 'demo_3' },
                  { label: '🔄 Промышленный сушильный барабан (Демо)', value: 'demo_4' },
                ],
              },
            ]}
          />

          <Tooltip
            title={
              isLiveStreaming
                ? 'Приостановить поступление микроколебаний телеметрии'
                : 'Возобновить Live-поток телеметрии'
            }
          >
            <Button
              type={isLiveStreaming ? 'default' : 'primary'}
              icon={isLiveStreaming ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={() => setIsLiveStreaming(!isLiveStreaming)}
            >
              {isLiveStreaming ? 'Пауза' : 'Запустить поток'}
            </Button>
          </Tooltip>

          <Tooltip title="Смоделировать мгновенное поступление новой порции телеметрии">
            <Button icon={<ReloadOutlined />} onClick={onSimulatePulse}>
              Импульс
            </Button>
          </Tooltip>

          <Tooltip title="Смоделировать нештатный перегрев для проверки предупреждающей индикации">
            <Button danger icon={<FireOutlined />} onClick={onSimulateAnomaly}>
              Аномалия
            </Button>
          </Tooltip>

          {currentThermalGroup && (
            <Tooltip title="Выполнить единый экспресс-расчёт теплового баланса установки по текущим показаниям датчиков">
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                loading={calculatingGroupId === currentThermalGroup.id}
                onClick={() => onCalculateGroup(currentThermalGroup)}
              >
                Расчёт баланса
              </Button>
            </Tooltip>
          )}
        </Space>
      </div>

      {/* Sub-header with furnace layout info and statistics */}
      <div
        style={{
          background: 'rgba(15, 23, 42, 0.45)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: 10,
          padding: '12px 16px',
          marginBottom: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <Space wrap size="middle">
          <Text strong style={{ fontSize: 14 }}>
            <span style={{ marginRight: 6 }}>{currentThermalLayout.icon}</span>
            {currentThermalLayout.name}
          </Text>
          <Tag color="blue">{currentThermalLayout.sensors.length} контрольных точек</Tag>
          <Tag color="geekblue">
            {liveSensors.filter((s) => s.device).length} приборов привязано
          </Tag>
          {liveSensors.some((s) => s.status === 'alert') && (
            <Tag color="red" icon={<ExclamationCircleOutlined />}>
              Есть зоны перегрева!
            </Tag>
          )}
          {liveSensors.some((s) => s.status === 'warning') &&
            !liveSensors.some((s) => s.status === 'alert') && (
              <Tag color="orange" icon={<WarningOutlined />}>
                Внимание к температурному режиму
              </Tag>
            )}
          {!liveSensors.some((s) => s.status === 'alert' || s.status === 'warning') && (
            <Tag color="green" icon={<CheckCircleOutlined />}>
              Все датчики в норме
            </Tag>
          )}
        </Space>

        <Text type="secondary" style={{ fontSize: 12 }}>
          Кликните по любой контрольной точке на карте или в списке для просмотра параметров
        </Text>
      </div>

      {/* Main ThermalMap Canvas */}
      <div style={{ marginBottom: 24 }}>
        <ThermalMap
          furnaceType={currentThermalLayout.furnaceType}
          sensors={liveSensors}
          activeSensorId={activeSensorId}
          onSelectSensor={onSelectSensor}
        />
      </div>

      {/* Sensor Placement Cards Grid */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
          }}
        >
          <Title level={5} style={{ margin: 0 }}>
            📋 Карта размещения контрольно-измерительных приборов ({currentThermalLayout.sensors.length} точек)
          </Title>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Точки спроектированы в соответствии с теплотехнической архитектурой данного агрегата
          </Text>
        </div>

        <Row gutter={[16, 16]}>
          {liveSensors.map((sensor) => {
            const isSelected = activeSensorId === sensor.id;
            const statusColor =
              sensor.status === 'alert'
                ? '#ef4444'
                : sensor.status === 'warning'
                ? '#f59e0b'
                : '#10b981';

            return (
              <Col xs={24} sm={12} lg={8} key={sensor.id}>
                <div
                  className={`iot-sensor-card ${isSelected ? 'active' : ''}`}
                  onClick={() => onSelectSensor(sensor)}
                  style={{
                    border: isSelected
                      ? '1px solid #38bdf8'
                      : '1px solid rgba(255, 255, 255, 0.08)',
                    background: isSelected
                      ? 'rgba(30, 41, 59, 0.85)'
                      : 'rgba(15, 23, 42, 0.45)',
                    borderRadius: 10,
                    padding: '14px 16px',
                    cursor: 'pointer',
                    transition: 'all 0.25s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minHeight: 140,
                    boxShadow: isSelected ? '0 0 16px rgba(56, 189, 248, 0.2)' : 'none',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: 8,
                      }}
                    >
                      <Space size={6}>
                        <span style={{ fontSize: 18 }}>{sensor.icon}</span>
                        <Text strong style={{ fontSize: 14 }}>
                          {sensor.shortName}
                        </Text>
                      </Space>
                      <Tag
                        color={
                          sensor.status === 'alert'
                            ? 'error'
                            : sensor.status === 'warning'
                            ? 'warning'
                            : 'success'
                        }
                        style={{ margin: 0, fontSize: 11 }}
                      >
                        {sensor.status === 'alert'
                          ? 'Авария'
                          : sensor.status === 'warning'
                          ? 'Внимание'
                          : 'Норма'}
                      </Tag>
                    </div>

                    <Text
                      type="secondary"
                      style={{ fontSize: 12, display: 'block', marginBottom: 8 }}
                    >
                      📍 {sensor.zone}
                    </Text>

                    <div
                      style={{
                        fontSize: 11,
                        color: '#94a3b8',
                        lineHeight: 1.3,
                        marginBottom: 10,
                      }}
                    >
                      {sensor.role}
                    </div>
                  </div>

                  <div
                    style={{
                      borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                      paddingTop: 8,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <span style={{ fontSize: 18, fontWeight: 700, color: statusColor }}>
                        {sensor.value} {sensor.unit}
                      </span>
                      <span style={{ fontSize: 10, color: '#64748b', marginLeft: 6 }}>
                        (Норма: {sensor.minNormal}–{sensor.maxNormal})
                      </span>
                    </div>

                    {sensor.device ? (
                      <Tooltip title={`Привязан прибор "${sensor.device.name}"`}>
                        <Tag color="cyan" style={{ margin: 0, fontSize: 10 }}>
                          <ApiOutlined /> {sensor.device.name.slice(0, 14)}
                        </Tag>
                      </Tooltip>
                    ) : (
                      <Tag color="default" style={{ margin: 0, fontSize: 10, color: '#94a3b8' }}>
                        ◌ Эмуляция
                      </Tag>
                    )}
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      </div>
    </Card>
  );
}
