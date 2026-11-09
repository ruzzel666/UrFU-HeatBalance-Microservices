import React, { useState, useId, useEffect } from 'react';
import {
  Row,
  Col,
  Card,
  Button,
  Space,
  Tag,
  Spin,
  Alert,
  Statistic,
  Table,
  Progress,
  Typography,
} from 'antd';
import {
  SaveOutlined,
  ThunderboltOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { useLiveCalculation } from '../../hooks/useLiveCalculation';
import { DryerUnitType } from '../../workers/calculateCommon';
import ProvenanceTooltip from '../Provenance/ProvenanceTooltip';

const { Text, Title } = Typography;

/**
 * SplitPaneCalculator:
 * Two-pane layout with parameter configuration on the left and live,
 * non-blocking Web Worker heat balance results on the right.
 * Preserves the authoritative "Рассчитать и сохранить" server submission.
 */
export default function SplitPaneCalculator({
  unitType = DryerUnitType.ConveyorKiln,
  title = 'Расчёт теплового баланса',
  form,
  initialValues = {},
  children,
  onSaveAndCalculateServer,
  serverLoading = false,
  serverResult = null,
  extraHeaderActions = null,
}) {
  const componentId = useId();
  const [formValues, setFormValues] = useState(initialValues);

  // Sync initialValues when they change externally (e.g., loaded dataset)
  useEffect(() => {
    if (initialValues && Object.keys(initialValues).length > 0) {
      setFormValues(initialValues);
    }
  }, [initialValues]);

  const { liveResult, isCalculating, error, durationMs } = useLiveCalculation(
    unitType,
    formValues,
    { debounceMs: 300, enabled: true }
  );

  const displayResult = liveResult;

  const handleFormChange = (_, allValues) => {
    setFormValues({ ...allValues });
  };

  const handleReset = () => {
    if (form) {
      form.resetFields();
      setFormValues(initialValues);
    }
  };

  // Balance breakdown table columns
  const columns = [
    {
      title: 'Статья теплового баланса',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <ProvenanceTooltip itemKey={name} itemName={name} />,
    },
    {
      title: 'Расход, кДж/ч',
      dataIndex: 'valueKJPerHour',
      key: 'valueKJPerHour',
      align: 'right',
      render: (val) =>
        typeof val === 'number'
          ? Math.round(val).toLocaleString('ru-RU')
          : val,
    },
    {
      title: 'Доля, %',
      dataIndex: 'percentage',
      key: 'percentage',
      align: 'right',
      width: 90,
      render: (pct) =>
        typeof pct === 'number' ? `${pct.toFixed(1)}%` : pct,
    },
  ];

  return (
    <div className="split-pane-calculator-wrapper" style={{ width: '100%' }}>
      <Row gutter={[24, 24]}>
        {/* Left Pane: Parameter Form */}
        <Col xs={24} lg={12} xl={13}>
          <Card
            title={
              <Space>
                <Title level={4} style={{ margin: 0 }}>
                  {title}
                </Title>
              </Space>
            }
            extra={extraHeaderActions}
            style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
            styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column' } }}
          >
            <div style={{ flex: 1 }}>
              {/* If children is a function, pass onValuesChange helper, else render as is */}
              {typeof children === 'function'
                ? children({ onValuesChange: handleFormChange, formValues })
                : children}
            </div>

            {/* Preserved Authoritative Save & Calculate Button */}
            <div
              style={{
                marginTop: 24,
                paddingTop: 16,
                borderTop: '1px solid #f0f0f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <Button
                icon={<ReloadOutlined />}
                onClick={handleReset}
                disabled={serverLoading}
              >
                Сбросить
              </Button>

              <Button
                type="primary"
                size="large"
                icon={<SaveOutlined />}
                loading={serverLoading}
                onClick={onSaveAndCalculateServer}
                id="btn-calculate"
                data-testid="btn-calculate-and-save"
                style={{
                  background: 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)',
                  boxShadow: '0 2px 6px rgba(24, 144, 255, 0.35)',
                }}
              >
                Рассчитать и сохранить на сервере
              </Button>
            </div>
          </Card>
        </Col>

        {/* Right Pane: Live Calculation Results via Web Worker */}
        <Col xs={24} lg={12} xl={11}>
          <Card
            title={
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  width: '100%',
                }}
              >
                <Space>
                  <ThunderboltOutlined style={{ color: '#fa8c16' }} />
                  <span style={{ fontWeight: 600 }}>Живой тепловой баланс</span>
                </Space>

                <div>
                  {isCalculating ? (
                    <Tag color="processing">
                      <Spin size="small" style={{ marginRight: 6 }} />
                      Расчёт в воркере...
                    </Tag>
                  ) : error ? (
                    <Tag color="warning">Проверьте данные</Tag>
                  ) : (
                    <Tag color="success" icon={<CheckCircleOutlined />}>
                      Web Worker {durationMs ? `(${durationMs.toFixed(1)} мс)` : ''}
                    </Tag>
                  )}
                </div>
              </div>
            }
            style={{ height: '100%' }}
          >
            {error && (
              <Alert
                type="warning"
                message="Предупреждение расчёта"
                description={error}
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}

            {displayResult ? (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                {/* Efficiency Gauge Card */}
                <Card
                  size="small"
                  style={{
                    background: '#fafafa',
                    borderRadius: 8,
                    border: '1px solid #f0f0f0',
                  }}
                >
                  <Row align="middle" gutter={16}>
                    <Col span={10}>
                      <ProvenanceTooltip
                        itemKey="КПД агрегата"
                        itemName="Тепловой КПД (η)"
                      >
                        <Statistic
                          title="Тепловой КПД (η)"
                          value={displayResult.summary.efficiency.value}
                          precision={1}
                          suffix="%"
                          valueStyle={{
                            color:
                              displayResult.summary.efficiency.value >= 60
                                ? '#52c41a'
                                : displayResult.summary.efficiency.value >= 30
                                ? '#faad14'
                                : '#f5222d',
                            fontWeight: 700,
                          }}
                        />
                      </ProvenanceTooltip>
                    </Col>
                    <Col span={14}>
                      <Progress
                        percent={Math.min(100, Math.max(0, displayResult.summary.efficiency.value))}
                        strokeColor={{
                          '0%': '#faad14',
                          '100%': '#52c41a',
                        }}
                        status="active"
                      />
                    </Col>
                  </Row>
                </Card>

                {/* Key Metrics Grid */}
                <Row gutter={[12, 12]}>
                  <Col span={12}>
                    <Card size="small" style={{ borderRadius: 6 }}>
                      <ProvenanceTooltip
                        itemKey="Подведённое тепло"
                        itemName="Подведённое тепло (Q_прих)"
                      >
                        <Statistic
                          title="Подведённое тепло"
                          value={Math.round(displayResult.totalInputKJPerHour)}
                          suffix="кДж/ч"
                          valueStyle={{ fontSize: 16 }}
                        />
                      </ProvenanceTooltip>
                    </Card>
                  </Col>

                  <Col span={12}>
                    <Card size="small" style={{ borderRadius: 6 }}>
                      <ProvenanceTooltip
                        itemKey="Удельный расход теплоты на 1 кг влаги"
                        itemName="Удельный расход (q_исп)"
                      >
                        <Statistic
                          title="Расход на 1 кг влаги"
                          value={displayResult.summary.heatPerKgMoisture.value}
                          suffix="кДж/кг"
                          valueStyle={{ fontSize: 16 }}
                        />
                      </ProvenanceTooltip>
                    </Card>
                  </Col>

                  <Col span={12}>
                    <Card size="small" style={{ borderRadius: 6 }}>
                      <ProvenanceTooltip
                        itemKey="Масса испаренной влаги"
                        itemName="Испаренная влага (W_исп)"
                      >
                        <Statistic
                          title="Испаренная влага"
                          value={displayResult.summary.removedMoisture.value}
                          suffix="кг/ч"
                          valueStyle={{ fontSize: 16 }}
                        />
                      </ProvenanceTooltip>
                    </Card>
                  </Col>

                  <Col span={12}>
                    <Card size="small" style={{ borderRadius: 6 }}>
                      <ProvenanceTooltip
                        itemKey="Производительность по сухому материалу"
                        itemName="Сухая производительность (G_см)"
                      >
                        <Statistic
                          title="Сухой продукт"
                          value={displayResult.summary.productivity.value}
                          suffix="кг/ч"
                          valueStyle={{ fontSize: 16 }}
                        />
                      </ProvenanceTooltip>
                    </Card>
                  </Col>
                </Row>

                {/* Diagnostic Notes */}
                {displayResult.notes && (
                  <Alert
                    type="error"
                    message="Энергетический дисбаланс"
                    description={displayResult.notes}
                    showIcon
                  />
                )}

                {/* Balance Components Table */}
                <Table
                  dataSource={displayResult.heatBalanceNoRecirculation.items}
                  columns={columns}
                  rowKey="name"
                  size="small"
                  pagination={false}
                  bordered
                  summary={() => (
                    <Table.Summary.Row style={{ background: '#fafafa', fontWeight: 600 }}>
                      <Table.Summary.Cell index={0}>
                        <ProvenanceTooltip
                          itemKey="Суммарный приход тепла"
                          itemName="Итого расход тепла"
                        />
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={1} align="right">
                        {Math.round(displayResult.totalInputKJPerHour).toLocaleString('ru-RU')}
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={2} align="right">
                        100.0%
                      </Table.Summary.Cell>
                    </Table.Summary.Row>
                  )}
                />
              </Space>
            ) : (
              <div
                style={{
                  padding: 40,
                  textAlign: 'center',
                  color: '#8c8c8c',
                  background: '#fafafa',
                  borderRadius: 8,
                }}
              >
                <Spin spinning={isCalculating} tip="Инициализация вычислений...">
                  <Text type="secondary">
                    Заполните параметры слева для отображения теплового баланса в реальном времени.
                  </Text>
                </Spin>
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
