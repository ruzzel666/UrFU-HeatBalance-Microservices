import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Row,
  Col,
  Select,
  Table,
  Tag,
  Typography,
  Space,
  Alert,
  Statistic,
  Divider,
  Button,
  Badge,
  Spin,
} from 'antd';
import {
  SwapOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  MinusOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { getDatasets } from '../../api/datasetApi';
import { calculateCommon, DryerUnitType } from '../../workers/calculateCommon';
import { adaptFormToCommonInput } from '../../workers/formToCommonAdapter';
import ProvenanceTooltip from '../../components/Provenance/ProvenanceTooltip';

const { Title, Text, Paragraph } = Typography;

// Sample fallback scenarios if no saved scenarios exist in the database yet
const DEFAULT_PRESET_SCENARIOS = [
  {
    id: 'preset-standard',
    name: 'Базовый режим (Конвейерная печь, Wвх=30%, Wвых=10%)',
    calculationType: DryerUnitType.ConveyorKiln,
    inputJson: JSON.stringify({
      wetMaterialMassFlowKgPerHour: 1000,
      moistureInMassFraction: 0.30,
      moistureOutMassFraction: 0.10,
      materialTempInC: 20,
      materialTempOutC: 80,
      fuelMassFlowKgPerHour: 20,
      fuelLowerHeatingValueKJPerKg: 42000,
      heatLossFraction: 0.15,
    }),
  },
  {
    id: 'preset-optimized',
    name: 'Оптимизированный режим (Снижение потерь, глубокая рекуперация)',
    calculationType: DryerUnitType.ConveyorKiln,
    inputJson: JSON.stringify({
      wetMaterialMassFlowKgPerHour: 1000,
      moistureInMassFraction: 0.30,
      moistureOutMassFraction: 0.08,
      materialTempInC: 25,
      materialTempOutC: 85,
      fuelMassFlowKgPerHour: 17.5,
      fuelLowerHeatingValueKJPerKg: 42000,
      heatLossFraction: 0.10,
    }),
  },
  {
    id: 'preset-chamber-heavy',
    name: 'Камерная печь (Керамический массив, 10 т)',
    calculationType: DryerUnitType.ChamberKiln,
    inputJson: JSON.stringify({
      dryMaterialMass: 10000,
      initialMoisture: 12,
      finalMoisture: 2,
      initialMaterialTemp: 15,
      fuelMassFlowKgPerHour: 35,
      fuelLowerHeatingValueKJPerKg: 37222.4,
      heatLossFraction: 0.20,
    }),
  },
];

/**
 * ScenarioCompareView:
 * Scientific side-by-side A/B comparison for thermal balance scenarios.
 * Computes deltas, percentages, and thermodynamic efficiency improvement indicators.
 */
export default function ScenarioCompareView() {
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [scenarioAId, setScenarioAId] = useState(null);
  const [scenarioBId, setScenarioBId] = useState(null);

  // Load datasets from backend API with preset fallback
  const fetchDatasets = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getDatasets();
      const list = Array.isArray(data) && data.length > 0 ? data : DEFAULT_PRESET_SCENARIOS;
      setDatasets(list);

      // Select default A and B
      if (list.length >= 2) {
        setScenarioAId(list[0].id);
        setScenarioBId(list[1].id);
      } else if (list.length === 1) {
        setScenarioAId(list[0].id);
        setScenarioBId(list[0].id);
      }
    } catch (e) {
      console.warn('Could not load remote datasets, falling back to local presets:', e);
      setDatasets(DEFAULT_PRESET_SCENARIOS);
      setScenarioAId(DEFAULT_PRESET_SCENARIOS[0].id);
      setScenarioBId(DEFAULT_PRESET_SCENARIOS[1].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const scenarioA = useMemo(
    () => datasets.find((d) => String(d.id) === String(scenarioAId)) || null,
    [datasets, scenarioAId]
  );

  const scenarioB = useMemo(
    () => datasets.find((d) => String(d.id) === String(scenarioBId)) || null,
    [datasets, scenarioBId]
  );

  // Compute calculation results for Scenario A and Scenario B
  const calculationData = useMemo(() => {
    if (!scenarioA || !scenarioB) return null;

    let parsedInputA = {};
    let parsedInputB = {};

    try {
      parsedInputA =
        typeof scenarioA.inputJson === 'string'
          ? JSON.parse(scenarioA.inputJson)
          : scenarioA.inputJson || {};
    } catch (e) {
      parsedInputA = {};
    }

    try {
      parsedInputB =
        typeof scenarioB.inputJson === 'string'
          ? JSON.parse(scenarioB.inputJson)
          : scenarioB.inputJson || {};
    } catch (e) {
      parsedInputB = {};
    }

    const commonInputA = adaptFormToCommonInput(
      scenarioA.calculationType || DryerUnitType.ConveyorKiln,
      parsedInputA
    );
    const commonInputB = adaptFormToCommonInput(
      scenarioB.calculationType || DryerUnitType.ConveyorKiln,
      parsedInputB
    );

    const resultA = calculateCommon(commonInputA);
    const resultB = calculateCommon(commonInputB);

    return {
      parsedInputA,
      parsedInputB,
      commonInputA,
      commonInputB,
      resultA,
      resultB,
    };
  }, [scenarioA, scenarioB]);

  // Swap Scenarios A and B
  const handleSwap = () => {
    const temp = scenarioAId;
    setScenarioAId(scenarioBId);
    setScenarioBId(temp);
  };

  // Helper for trend badge
  const renderTrendTag = (diffAbsolute, diffPercent, higherIsBetter, unit = '') => {
    if (Math.abs(diffAbsolute) < 0.0001) {
      return (
        <Tag icon={<MinusOutlined />} color="default">
          Без изменений
        </Tag>
      );
    }

    const isImprovement = higherIsBetter ? diffAbsolute > 0 : diffAbsolute < 0;
    const sign = diffAbsolute > 0 ? '+' : '';
    const formattedAbs = `${sign}${diffAbsolute.toFixed(1)}${unit ? ` ${unit}` : ''}`;
    const formattedPct = `${sign}${diffPercent.toFixed(1)}%`;

    return (
      <Tag
        color={isImprovement ? 'success' : 'error'}
        icon={isImprovement ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
        style={{ fontWeight: 600 }}
      >
        {isImprovement ? 'Улучшение: ' : 'Ухудшение: '}
        {formattedAbs} ({formattedPct})
      </Tag>
    );
  };

  // Build Balance Articles Diff Table Data
  const articlesDiffData = useMemo(() => {
    if (!calculationData) return [];

    const { resultA, resultB } = calculationData;
    const itemsA = resultA.heatBalanceNoRecirculation.items || [];
    const itemsB = resultB.heatBalanceNoRecirculation.items || [];

    const names = Array.from(new Set([...itemsA.map((i) => i.name), ...itemsB.map((i) => i.name)]));

    return names.map((name) => {
      const itemA = itemsA.find((i) => i.name === name) || { valueKJPerHour: 0, percentage: 0 };
      const itemB = itemsB.find((i) => i.name === name) || { valueKJPerHour: 0, percentage: 0 };

      const diffVal = itemB.valueKJPerHour - itemA.valueKJPerHour;
      const diffPct = itemA.valueKJPerHour > 0 ? (diffVal / itemA.valueKJPerHour) * 100 : 0;
      const diffShare = itemB.percentage - itemA.percentage;

      // Determine if lower is better (e.g. losses/unaccounted)
      const isLoss = name.includes('Потери') || name.includes('Невязка');
      const higherIsBetter = !isLoss;

      return {
        key: name,
        name,
        valA: itemA.valueKJPerHour,
        pctA: itemA.percentage,
        valB: itemB.valueKJPerHour,
        pctB: itemB.percentage,
        diffAbsolute: diffVal,
        diffPercent: diffPct,
        diffShare,
        higherIsBetter,
      };
    });
  }, [calculationData]);

  // Build Parameter Variations Diff Data
  const parametersDiffData = useMemo(() => {
    if (!calculationData) return [];

    const { commonInputA, commonInputB } = calculationData;

    const paramLabels = {
      wetMaterialMassFlowKgPerHour: { label: 'Расход влажного материала (G_вл)', unit: 'кг/ч', higherIsBetter: true },
      moistureInMassFraction: { label: 'Начальная влажность (w_вх)', unit: 'доля', higherIsBetter: false },
      moistureOutMassFraction: { label: 'Конечная влажность (w_вых)', unit: 'доля', higherIsBetter: false },
      materialTempInC: { label: 'Температура материала вх. (t_вх)', unit: '°C', higherIsBetter: true },
      materialTempOutC: { label: 'Температура материала вых. (t_вых)', unit: '°C', higherIsBetter: true },
      totalInputKJPerHour: { label: 'Подводимая энергия (Q_прих)', unit: 'кДж/ч', higherIsBetter: false },
      heatLossFraction: { label: 'Коэффициент теплопотерь (β_пот)', unit: 'доля', higherIsBetter: false },
    };

    return Object.keys(paramLabels).map((key) => {
      const meta = paramLabels[key];
      const valA = commonInputA[key] ?? 0;
      const valB = commonInputB[key] ?? 0;
      const diffAbs = valB - valA;
      const diffPct = valA !== 0 ? (diffAbs / Math.abs(valA)) * 100 : 0;
      const hasChanged = Math.abs(diffAbs) > 0.0001;

      return {
        key,
        label: meta.label,
        unit: meta.unit,
        valA,
        valB,
        diffAbs,
        diffPct,
        hasChanged,
        higherIsBetter: meta.higherIsBetter,
      };
    });
  }, [calculationData]);

  const articlesColumns = [
    {
      title: 'Статья теплового баланса',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <ProvenanceTooltip itemKey={name} itemName={name} />,
    },
    {
      title: 'Сценарий A (Базовый)',
      dataIndex: 'valA',
      key: 'valA',
      align: 'right',
      render: (val, record) => (
        <span>
          <Text strong>{Math.round(val).toLocaleString('ru-RU')}</Text> кДж/ч{' '}
          <Text type="secondary" style={{ fontSize: 12 }}>
            ({record.pctA.toFixed(1)}%)
          </Text>
        </span>
      ),
    },
    {
      title: 'Сценарий B (Сравниваемый)',
      dataIndex: 'valB',
      key: 'valB',
      align: 'right',
      render: (val, record) => (
        <span>
          <Text strong>{Math.round(val).toLocaleString('ru-RU')}</Text> кДж/ч{' '}
          <Text type="secondary" style={{ fontSize: 12 }}>
            ({record.pctB.toFixed(1)}%)
          </Text>
        </span>
      ),
    },
    {
      title: 'Абсолютная разница (Δ)',
      dataIndex: 'diffAbsolute',
      key: 'diffAbsolute',
      align: 'right',
      render: (diff, record) => {
        const sign = diff > 0 ? '+' : '';
        return (
          <span style={{ fontWeight: 600 }}>
            {sign}
            {Math.round(diff).toLocaleString('ru-RU')} кДж/ч
          </span>
        );
      },
    },
    {
      title: 'Оценка изменения',
      key: 'evaluation',
      align: 'center',
      render: (_, record) =>
        renderTrendTag(
          record.diffAbsolute,
          record.diffPercent,
          record.higherIsBetter,
          'кДж/ч'
        ),
    },
  ];

  const parametersColumns = [
    {
      title: 'Параметр процесса',
      dataIndex: 'label',
      key: 'label',
      render: (label, record) => (
        <Space>
          {record.hasChanged ? (
            <Badge status="processing" text={label} />
          ) : (
            <Text type="secondary">{label}</Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Единица',
      dataIndex: 'unit',
      key: 'unit',
      width: 90,
    },
    {
      title: 'Сценарий A',
      dataIndex: 'valA',
      key: 'valA',
      align: 'right',
      render: (val) => (typeof val === 'number' ? Number(val.toFixed(3)) : val),
    },
    {
      title: 'Сценарий B',
      dataIndex: 'valB',
      key: 'valB',
      align: 'right',
      render: (val, record) => (
        <Text strong={record.hasChanged}>
          {typeof val === 'number' ? Number(val.toFixed(3)) : val}
        </Text>
      ),
    },
    {
      title: 'Изменение (Δ)',
      dataIndex: 'diffAbs',
      key: 'diffAbs',
      align: 'right',
      render: (diff, record) => {
        if (!record.hasChanged) return <Text type="secondary">—</Text>;
        const sign = diff > 0 ? '+' : '';
        return (
          <Text type={diff > 0 ? 'success' : 'danger'}>
            {sign}
            {Number(diff.toFixed(3))} ({sign}
            {record.diffPct.toFixed(1)}%)
          </Text>
        );
      },
    },
  ];

  const resultA = calculationData?.resultA;
  const resultB = calculationData?.resultB;

  const effA = resultA ? resultA.summary.efficiency.value : 0;
  const effB = resultB ? resultB.summary.efficiency.value : 0;
  const effDiff = effB - effA;
  const effPctDiff = effA > 0 ? (effDiff / effA) * 100 : 0;

  const specificHeatA = resultA ? resultA.summary.heatPerKgMoisture.value : 0;
  const specificHeatB = resultB ? resultB.summary.heatPerKgMoisture.value : 0;
  const specificHeatDiff = specificHeatB - specificHeatA;

  return (
    <div className="scenario-compare-view" style={{ padding: '0 0 24px 0' }}>
      <Card style={{ marginBottom: 24 }}>
        <Row justify="space-between" align="middle" gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <Title level={3} style={{ margin: 0 }}>
              Сравнительный анализ сценариев A / B
            </Title>
            <Paragraph type="secondary" style={{ margin: '4px 0 0 0' }}>
              Инструмент оценки термодинамической эффективности и анализа разницы статей
              теплового баланса между альтернативными технологическими режимами.
            </Paragraph>
          </Col>
          <Col xs={24} md={12} style={{ textAlign: 'right' }}>
            <Button
              icon={<ReloadOutlined />}
              onClick={fetchDatasets}
              loading={loading}
            >
              Обновить список сценариев
            </Button>
          </Col>
        </Row>

        <Divider style={{ margin: '16px 0' }} />

        {/* Scenario Selection Selectors */}
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={11}>
            <Card
              size="small"
              title={
                <Space>
                  <Tag color="blue">Сценарий A</Tag>
                  <span>Базовый вариант</span>
                </Space>
              }
              style={{ background: '#f0f5ff', borderColor: '#adc6ff' }}
            >
              <Select
                value={scenarioAId}
                onChange={setScenarioAId}
                style={{ width: '100%' }}
                placeholder="Выберите базовый сценарий A"
                options={datasets.map((d) => ({
                  value: d.id,
                  label: `${d.name} (${d.comment || 'без комментария'})`,
                }))}
              />
            </Card>
          </Col>

          <Col xs={24} md={2} style={{ textAlign: 'center' }}>
            <Button
              shape="circle"
              icon={<SwapOutlined />}
              size="large"
              onClick={handleSwap}
              title="Поменять местами сценарии A и B"
            />
          </Col>

          <Col xs={24} md={11}>
            <Card
              size="small"
              title={
                <Space>
                  <Tag color="cyan">Сценарий B</Tag>
                  <span>Сравниваемый вариант</span>
                </Space>
              }
              style={{ background: '#e6fffb', borderColor: '#87e8de' }}
            >
              <Select
                value={scenarioBId}
                onChange={setScenarioBId}
                style={{ width: '100%' }}
                placeholder="Выберите сравниваемый сценарий B"
                options={datasets.map((d) => ({
                  value: d.id,
                  label: `${d.name} (${d.comment || 'без комментария'})`,
                }))}
              />
            </Card>
          </Col>
        </Row>
      </Card>

      {/* KPI Comparison Summary Cards */}
      {resultA && resultB && (
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <ProvenanceTooltip itemKey="КПД печи" itemName="Тепловой КПД (η)">
                <Statistic
                  title="Тепловой КПД (Сценарий A ➔ B)"
                  value={effB}
                  precision={1}
                  suffix="%"
                  valueStyle={{
                    color: effDiff >= 0 ? '#3f8600' : '#cf1322',
                  }}
                  prefix={effDiff >= 0 ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
                />
              </ProvenanceTooltip>
              <div style={{ marginTop: 8 }}>
                {renderTrendTag(effDiff, effPctDiff, true, '%')}
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} lg={6}>
            <Card>
              <ProvenanceTooltip
                itemKey="Удельный расход теплоты на 1 кг влаги"
                itemName="Удельный расход (q_исп)"
              >
                <Statistic
                  title="Расход на 1 кг влаги (A ➔ B)"
                  value={specificHeatB}
                  precision={0}
                  suffix="кДж/кг"
                  valueStyle={{
                    color: specificHeatDiff <= 0 ? '#3f8600' : '#cf1322',
                  }}
                  prefix={specificHeatDiff <= 0 ? <ArrowDownOutlined /> : <ArrowUpOutlined />}
                />
              </ProvenanceTooltip>
              <div style={{ marginTop: 8 }}>
                {renderTrendTag(
                  specificHeatDiff,
                  specificHeatA > 0 ? (specificHeatDiff / specificHeatA) * 100 : 0,
                  false,
                  'кДж/кг'
                )}
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} lg={6}>
            <Card>
              <ProvenanceTooltip
                itemKey="Потери (условно)"
                itemName="Тепловые потери (Q_пот)"
              >
                <Statistic
                  title="Тепловые потери (A ➔ B)"
                  value={Math.round(resultB.lossesKJPerHour)}
                  precision={0}
                  suffix="кДж/ч"
                  valueStyle={{
                    color:
                      resultB.lossesKJPerHour <= resultA.lossesKJPerHour
                        ? '#3f8600'
                        : '#cf1322',
                  }}
                />
              </ProvenanceTooltip>
              <div style={{ marginTop: 8 }}>
                {renderTrendTag(
                  resultB.lossesKJPerHour - resultA.lossesKJPerHour,
                  resultA.lossesKJPerHour > 0
                    ? ((resultB.lossesKJPerHour - resultA.lossesKJPerHour) /
                        resultA.lossesKJPerHour) *
                        100
                    : 0,
                  false,
                  'кДж/ч'
                )}
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} lg={6}>
            <Card>
              <ProvenanceTooltip
                itemKey="Производительность по сухому материалу"
                itemName="Сухая производительность (G_см)"
              >
                <Statistic
                  title="Производительность (A ➔ B)"
                  value={resultB.summary.productivity.value}
                  precision={1}
                  suffix="кг/ч"
                />
              </ProvenanceTooltip>
              <div style={{ marginTop: 8 }}>
                {renderTrendTag(
                  resultB.summary.productivity.value - resultA.summary.productivity.value,
                  resultA.summary.productivity.value > 0
                    ? ((resultB.summary.productivity.value -
                        resultA.summary.productivity.value) /
                        resultA.summary.productivity.value) *
                        100
                    : 0,
                  true,
                  'кг/ч'
                )}
              </div>
            </Card>
          </Col>
        </Row>
      )}

      {/* Side-by-side Balance Articles Comparison Table */}
      <Card
        title={
          <Space>
            <CheckCircleOutlined style={{ color: '#1890ff' }} />
            <span>Сопоставление статей теплового баланса (кДж/ч и %)</span>
          </Space>
        }
        style={{ marginBottom: 24 }}
      >
        <Table
          dataSource={articlesDiffData}
          columns={articlesColumns}
          pagination={false}
          size="middle"
          bordered
        />
      </Card>

      {/* Input Parameters Variations Table */}
      <Card
        title={
          <Space>
            <ExclamationCircleOutlined style={{ color: '#fa8c16' }} />
            <span>Сравнение варьируемых параметров исходных данных</span>
          </Space>
        }
      >
        <Table
          dataSource={parametersDiffData}
          columns={parametersColumns}
          pagination={false}
          size="small"
          bordered
        />
      </Card>
    </div>
  );
}
