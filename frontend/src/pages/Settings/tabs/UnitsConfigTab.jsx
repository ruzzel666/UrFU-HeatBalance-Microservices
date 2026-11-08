import { useState } from 'react';
import {
  Card,
  Typography,
  Row,
  Col,
  Space,
  Tag,
  Button,
  Select,
  InputNumber,
  Alert,
} from 'antd';
import {
  ExperimentOutlined,
  ToolOutlined,
  ReloadOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { useUnits } from '../../../context/UnitsContext';
import { DIMENSIONS, PRESETS } from '../../../utils/unitRegistry';

const { Text, Paragraph } = Typography;

export default function UnitsConfigTab() {
  const {
    units,
    preset,
    setUnit,
    applyPreset,
    resetUnitsToDefaults,
    convertFromCanonical,
    getLabel,
  } = useUnits();

  // Sandbox demo values
  const [sandboxValues, setSandboxValues] = useState({
    massFlow: 1200, // kg/h
    temperature: 85, // °C
    heatFlow: 350000, // kJ/h
    fuelHeatValue: 37200, // kJ/kg
  });

  const numberPrecision = parseInt(localStorage.getItem('hb_number_precision') || '2', 10);

  return (
    <div className="units-config-tab-pane">
      <Row gutter={[24, 24]}>
        {/* Отраслевые пресеты */}
        <Col xs={24}>
          <Card
            title={
              <Space>
                <ExperimentOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Отраслевые пресеты единиц измерения</span>
              </Space>
            }
            className="settings-card"
          >
            <Paragraph type="secondary" style={{ marginBottom: 16 }}>
              Выберите готовый инженерный стандарт или настройте каждую размерность индивидуально.
              Математические микросервисы всегда производят расчёты в канонической системе СИ,
              а конвертация для удобства инженера выполняется автоматически на клиенте.
            </Paragraph>

            <Row gutter={[16, 16]}>
              {Object.entries(PRESETS).map(([pKey, pVal]) => {
                const isSelected = preset === pKey;
                return (
                  <Col xs={24} md={8} key={pKey}>
                    <div
                      className={`preset-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => applyPreset(pKey)}
                    >
                      <div className="preset-card-header">
                        <Text strong className="preset-card-title">{pVal.title}</Text>
                      </div>
                      <Paragraph className="preset-card-desc" type="secondary">
                        {pVal.desc}
                      </Paragraph>
                      {isSelected && (
                        <Tag color="volcano" className="preset-active-tag">Активен</Tag>
                      )}
                    </div>
                  </Col>
                );
              })}
            </Row>
          </Card>
        </Col>

        {/* Селекторы физических величин */}
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <ToolOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Категории физических величин</span>
              </Space>
            }
            extra={
              <Button
                icon={<ReloadOutlined />}
                onClick={resetUnitsToDefaults}
                size="middle"
              >
                Сбросить к канонической СИ
              </Button>
            }
            className="settings-card"
          >
            <Row gutter={[16, 16]}>
              {Object.entries(DIMENSIONS).map(([dimKey, dim]) => (
                <Col xs={24} sm={12} key={dimKey} className="dimension-col">
                  <div className="dimension-selector-card">
                    <div className="dimension-label">
                      <Text strong className="dimension-label-text">
                        {dim.name}
                      </Text>
                    </div>
                    <Select
                      value={units[dimKey]}
                      onChange={(val) => setUnit(dimKey, val)}
                      style={{ width: '100%' }}
                      size="large"
                      options={Object.values(dim.units).map((u) => ({
                        value: u.id,
                        label: (
                          <Space>
                            <Tag color="blue">{u.label}</Tag>
                            <span>{u.name}</span>
                          </Space>
                        ),
                      }))}
                    />
                  </div>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>

        {/* Интерактивная песочница пересчёта (Live Sandbox) */}
        <Col xs={24} lg={10}>
          <Card
            title={
              <Space>
                <SwapOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Песочница мгновенного пересчёта</span>
              </Space>
            }
            className="settings-card"
          >
            <Alert
              type="info"
              showIcon
              message="Проверка размерностей в реальном времени"
              description="Измените базовые значения технологического процесса ниже, чтобы увидеть, как они будут представлены в интерфейсе при текущих выбранных единицах."
              style={{ marginBottom: 16 }}
            />

            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <div className="sandbox-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text type="secondary">Расход сырья (канонический: кг/ч):</Text>
                  <InputNumber
                    value={sandboxValues.massFlow}
                    onChange={(val) => setSandboxValues((prev) => ({ ...prev, massFlow: val ?? 0 }))}
                    size="small"
                    style={{ width: 130 }}
                    min={0}
                  />
                </div>
                <div className="sandbox-result-box">
                  <Text strong style={{ fontSize: 18, color: 'var(--color-primary)' }}>
                    {convertFromCanonical(sandboxValues.massFlow, 'massFlow').toFixed(numberPrecision)}{' '}
                    <Tag color="orange">{getLabel('massFlow')}</Tag>
                  </Text>
                </div>
              </div>

              <div className="sandbox-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text type="secondary">Температура материала (каноническая: °C):</Text>
                  <InputNumber
                    value={sandboxValues.temperature}
                    onChange={(val) => setSandboxValues((prev) => ({ ...prev, temperature: val ?? 0 }))}
                    size="small"
                    style={{ width: 130 }}
                  />
                </div>
                <div className="sandbox-result-box">
                  <Text strong style={{ fontSize: 18, color: 'var(--color-primary)' }}>
                    {convertFromCanonical(sandboxValues.temperature, 'temperature').toFixed(numberPrecision)}{' '}
                    <Tag color="orange">{getLabel('temperature')}</Tag>
                  </Text>
                </div>
              </div>

              <div className="sandbox-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text type="secondary">Полезное тепло / Подвод (кДж/ч):</Text>
                  <InputNumber
                    value={sandboxValues.heatFlow}
                    onChange={(val) => setSandboxValues((prev) => ({ ...prev, heatFlow: val ?? 0 }))}
                    size="small"
                    style={{ width: 130 }}
                    min={0}
                  />
                </div>
                <div className="sandbox-result-box">
                  <Text strong style={{ fontSize: 18, color: 'var(--color-primary)' }}>
                    {convertFromCanonical(sandboxValues.heatFlow, 'heatFlow').toFixed(numberPrecision)}{' '}
                    <Tag color="orange">{getLabel('heatFlow')}</Tag>
                  </Text>
                </div>
              </div>

              <div className="sandbox-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text type="secondary">Теплота сгорания топлива (кДж/кг):</Text>
                  <InputNumber
                    value={sandboxValues.fuelHeatValue}
                    onChange={(val) => setSandboxValues((prev) => ({ ...prev, fuelHeatValue: val ?? 0 }))}
                    size="small"
                    style={{ width: 130 }}
                    min={0}
                  />
                </div>
                <div className="sandbox-result-box">
                  <Text strong style={{ fontSize: 18, color: 'var(--color-primary)' }}>
                    {convertFromCanonical(sandboxValues.fuelHeatValue, 'fuelHeatValue').toFixed(numberPrecision)}{' '}
                    <Tag color="orange">{getLabel('fuelHeatValue')}</Tag>
                  </Text>
                </div>
              </div>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
