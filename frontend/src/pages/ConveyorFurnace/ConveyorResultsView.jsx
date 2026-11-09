import { Card, Statistic, Row, Col, Segmented, Typography, Collapse, Table, Tag } from 'antd';
import {
  FireOutlined,
  ThunderboltOutlined,
  ExperimentOutlined,
  ArrowLeftOutlined,
  DashboardOutlined,
} from '@ant-design/icons';
import { useState } from 'react';
import ResultsTable from '../../components/ResultsTable/ResultsTable';
import HeatBalanceChart from '../../components/HeatBalanceChart/HeatBalanceChart';
import EfficiencyGauge from '../../components/EfficiencyGauge/EfficiencyGauge';
import SankeyChart from '../../components/SankeyChart/SankeyChart';
import ThermalMap from '../../components/ThermalMap/ThermalMap';
import ExportReportButton from '../../components/ExportReportButton';
import ProvenanceTooltip from '../../components/Provenance/ProvenanceTooltip';

const { Title, Text } = Typography;

function fmt(num) {
  if (num == null) return '—';
  return num.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Компонент отображения результатов расчёта конвейерной печи.
 * @param {{ data: object, inputData?: object, onBack: () => void }} props
 */
export default function ConveyorResultsView({ data, inputData, onBack }) {
  const [balanceMode, setBalanceMode] = useState('no-recirc');
  const [viewMode, setViewMode] = useState('grid');

  const { fuelCombustion, heatBalanceNoRecirculation, heatBalanceWithRecirculation, summary } = data;

  const activeBalance =
    balanceMode === 'no-recirc' ? heatBalanceNoRecirculation : heatBalanceWithRecirculation;

  // Если расчет вернул упрощенную/устаревшую форму результатов
  if (!fuelCombustion || !heatBalanceNoRecirculation || !summary) {
    const legacyItems = (data.components || []).map((c, i) => ({
      key: `comp_${i}`,
      label: c.name,
      value: c.valueKJPerHour,
      percent: data.totalInputKJPerHour > 0 ? (c.valueKJPerHour / data.totalInputKJPerHour) * 100 : 0,
      unit: 'кДж/ч'
    }));

    const legacyTotalHeat = {
      value: data.totalInputKJPerHour,
      unit: 'кДж/ч',
      label: 'Суммарный теплоподвод (Q топл)'
    };

    return (
      <div className="results-view">
        <div className="results-header-nav" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <a className="back-link" onClick={onBack} id="btn-back-to-form">
            <ArrowLeftOutlined /> Назад к форме
          </a>
          <ExportReportButton
            data={data}
            inputData={inputData}
            calculationType={1}
            datasetName="Конвейерная сушильная печь"
            id="btn-export-pdf"
          />
        </div>

        <Row gutter={[16, 16]} className="summary-cards animate-fade-in-up" style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12} lg={6}>
            <Card className="summary-card">
              <EfficiencyGauge value={(data.efficiency || 0) * 100} label="КПД печи" symbol="η" />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="summary-card stat-card">
              <Statistic title="Полезная теплота" value={data.usefulHeatKJPerHour} suffix="кДж/ч" prefix={<FireOutlined className="stat-icon" />} />
              <Text type="secondary" className="stat-symbol">Qполезн</Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="summary-card stat-card">
              <Statistic title="Теплопотери" value={data.lossesKJPerHour} suffix="кДж/ч" prefix={<ThunderboltOutlined className="stat-icon" />} />
              <Text type="secondary" className="stat-symbol">Qпотери</Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="summary-card stat-card">
              <Statistic title="Невязка баланса" value={data.unaccountedKJPerHour} suffix="кДж/ч" prefix={<ExperimentOutlined className="stat-icon" />} />
              <Text type="secondary" className="stat-symbol">Qневяз</Text>
            </Card>
          </Col>
        </Row>

        <Card className="results-section title-table" title={<Title level={4} style={{ margin: 0 }}>Тепловой баланс</Title>}>
          <Row gutter={[24, 24]}>
            <Col xs={24} xl={14}>
              <ResultsTable items={legacyItems} totalHeat={legacyTotalHeat} />
            </Col>
            <Col xs={24} xl={10}>
              <HeatBalanceChart items={legacyItems} title="Распределение энергии" />
            </Col>
          </Row>
        </Card>
      </div>
    );
  }

  // Детальный вид для новой математической модели
  const aerodynamicsData = Object.values(fuelCombustion.aerodynamics).map((item, i) => ({
    key: i,
    ...item,
  }));

  const oxygenData = Object.values(fuelCombustion.oxygenAndAir).map((item, i) => ({
    key: i,
    ...item,
  }));

  const combustionHeatData = Object.values(fuelCombustion.combustionHeat).map((item, i) => ({
    key: i,
    ...item,
  }));

  const combustionColumns = [
    {
      title: 'Параметр',
      dataIndex: 'label',
      key: 'label',
      render: (text, record) => (
        <ProvenanceTooltip itemKey={record?.symbol || text} itemName={text}>
          <Text>{text}</Text>
        </ProvenanceTooltip>
      ),
    },
    {
      title: 'Значение',
      dataIndex: 'value',
      key: 'value',
      align: 'right',
      render: (val) => <Text strong>{fmt(val)}</Text>,
    },
    {
      title: 'Ед. измерения',
      dataIndex: 'unit',
      key: 'unit',
      width: 120,
      align: 'center',
      render: (unit) => <Tag>{unit || '—'}</Tag>,
    },
    {
      title: 'Обозначение',
      dataIndex: 'symbol',
      key: 'symbol',
      width: 100,
      align: 'center',
      render: (sym) => <Text type="secondary" italic>{sym}</Text>,
    },
  ];

  const productsData = ['co2', 'h2o', 'n2'].map((key) => ({
    key,
    component: fuelCombustion.combustionProductsAlpha1[key]?.label || key,
    alpha1_vol: fuelCombustion.combustionProductsAlpha1[key]?.value,
    alpha1_pct: fuelCombustion.compositionAlpha1[key]?.value,
    alpha115_vol: fuelCombustion.combustionProductsAlpha115[key]?.value,
    alpha115_pct: fuelCombustion.compositionAlpha115[key]?.value,
  }));

  productsData.push({
    key: 'o2excess',
    component: 'O₂ избыточный',
    alpha1_vol: '—',
    alpha1_pct: '—',
    alpha115_vol: fuelCombustion.combustionProductsAlpha115.o2excess?.value,
    alpha115_pct: fuelCombustion.compositionAlpha115.o2excess?.value,
  });

  productsData.push({
    key: 'total',
    component: 'Итого',
    alpha1_vol: fuelCombustion.combustionProductsAlpha1.total?.value,
    alpha1_pct: '100',
    alpha115_vol: fuelCombustion.combustionProductsAlpha115.total?.value,
    alpha115_pct: '100',
  });

  const productsColumns = [
    { title: 'Компонент', dataIndex: 'component', key: 'component', render: (t) => <Text strong={t === 'Итого'}>{t}</Text> },
    {
      title: 'При α = 1',
      children: [
        { title: 'м³/м³', dataIndex: 'alpha1_vol', key: 'a1v', align: 'right', render: (v) => typeof v === 'number' ? fmt(v) : v },
        { title: '%', dataIndex: 'alpha1_pct', key: 'a1p', align: 'right', render: (v) => typeof v === 'number' ? fmt(v) : v },
      ],
    },
    {
      title: 'При α = 1,15',
      children: [
        { title: 'м³/м³', dataIndex: 'alpha115_vol', key: 'a115v', align: 'right', render: (v) => typeof v === 'number' ? fmt(v) : v },
        { title: '%', dataIndex: 'alpha115_pct', key: 'a115p', align: 'right', render: (v) => typeof v === 'number' ? fmt(v) : v },
      ],
    },
  ];

  const collapseItems = [
    {
      key: 'aero',
      label: 'Аэродинамический и температурный режимы',
      children: (
        <Table columns={combustionColumns} dataSource={aerodynamicsData} pagination={false} size="small" bordered />
      ),
    },
    {
      key: 'oxygen',
      label: 'Расчёт кислорода и воздуха',
      children: (
        <Table columns={combustionColumns} dataSource={oxygenData} pagination={false} size="small" bordered />
      ),
    },
    {
      key: 'products',
      label: 'Объём и состав продуктов сгорания',
      children: (
        <Table columns={productsColumns} dataSource={productsData} pagination={false} size="small" bordered />
      ),
    },
    {
      key: 'heat',
      label: 'Теплота сгорания и температуры горения',
      children: (
        <Table columns={combustionColumns} dataSource={combustionHeatData} pagination={false} size="small" bordered />
      ),
    },
  ];

  return (
    <div className="results-view animate-fade-in-up">
      {/* Header with back link and export button */}
      <div className="results-header-nav" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 10 }}>
        <a className="back-link" onClick={onBack} id="btn-back-to-form" style={{ marginBottom: 0 }}>
          <ArrowLeftOutlined /> Назад к форме
        </a>
        <ExportReportButton
          data={data}
          inputData={inputData}
          calculationType={1}
          datasetName="Конвейерная сушильная печь"
          id="btn-export-pdf"
        />
      </div>

      {/* Summary Cards Row 1 */}
      <Row gutter={[16, 16]} className="summary-cards" style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="summary-card">
            <EfficiencyGauge
              value={summary.efficiency.value}
              label={summary.efficiency.label}
              symbol={summary.efficiency.symbol}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="summary-card stat-card">
            <Statistic
              title={summary.fuelConsumption.label}
              value={summary.fuelConsumption.value}
              precision={4}
              suffix={summary.fuelConsumption.unit}
              prefix={<FireOutlined className="stat-icon" />}
            />
            <Text type="secondary" className="stat-symbol">{summary.fuelConsumption.symbol}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="summary-card stat-card">
            <Statistic
              title={summary.productivity?.label || 'Производительность'}
              value={summary.productivity?.value || 0}
              precision={3}
              suffix={summary.productivity?.unit || 'кг/с'}
              prefix={<DashboardOutlined className="stat-icon" />}
            />
            <Text type="secondary" className="stat-symbol">{summary.productivity?.symbol || 'П'}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="summary-card stat-card">
            <Statistic
              title={summary.totalFuelHeat.label}
              value={summary.totalFuelHeat.value}
              precision={2}
              suffix={summary.totalFuelHeat.unit}
              prefix={<FireOutlined className="stat-icon" />}
            />
            <Text type="secondary" className="stat-symbol">{summary.totalFuelHeat.symbol}</Text>
          </Card>
        </Col>
      </Row>

      {/* Summary Cards Row 2 */}
      <Row gutter={[16, 16]} className="summary-cards" style={{ marginBottom: 24, marginTop: 0 }}>
        <Col xs={24} sm={12}>
          <Card className="summary-card stat-card">
            <Statistic
              title={summary.heatPerKgMoisture.label}
              value={summary.heatPerKgMoisture.value}
              precision={2}
              suffix={summary.heatPerKgMoisture.unit}
              prefix={<ThunderboltOutlined className="stat-icon" />}
            />
            <Text type="secondary" className="stat-symbol">{summary.heatPerKgMoisture.symbol}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12}>
          <Card className="summary-card stat-card">
            <Statistic
              title={summary.removedMoisture.label}
              value={summary.removedMoisture.value}
              precision={2}
              suffix={summary.removedMoisture.unit}
              prefix={<ExperimentOutlined className="stat-icon" />}
            />
            <Text type="secondary" className="stat-symbol">{summary.removedMoisture.symbol}</Text>
          </Card>
        </Col>
      </Row>

      {/* Heat Balance */}
      <Card
        className="results-section"
        title={
          <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: 12 }}>
            <Title level={4} style={{ margin: 0 }}>Тепловой баланс конвейерной сушильной печи</Title>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
              <Segmented
                options={[
                  { label: 'Без рециркуляции', value: 'no-recirc' },
                  { label: 'С рециркуляцией', value: 'recirc' },
                ]}
                value={balanceMode}
                onChange={setBalanceMode}
                id="conveyor-balance-mode-toggle"
              />
              <Segmented
                options={[
                  { label: 'Таблица и график', value: 'grid' },
                  { label: 'Диаграмма Санкея', value: 'sankey' },
                  { label: '🌡️ Тепловая карта', value: 'thermal-map' },
                ]}
                value={viewMode}
                onChange={setViewMode}
                id="conveyor-view-mode-toggle"
              />
            </div>
          </div>
        }
      >
        {viewMode === 'grid' && (
          <Row gutter={[24, 24]}>
            <Col xs={24} xl={14}>
              <ResultsTable
                items={activeBalance.items}
                totalHeat={activeBalance.totalHeat}
              />
            </Col>
            <Col xs={24} xl={10}>
              <HeatBalanceChart
                items={activeBalance.items}
                title="Распределение теплоты"
              />
            </Col>
          </Row>
        )}
        {viewMode === 'sankey' && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0', width: '100%' }}>
            <SankeyChart
              items={activeBalance.items}
              totalHeat={activeBalance.totalHeat}
            />
          </div>
        )}
        {viewMode === 'thermal-map' && (
          <ThermalMap
            furnaceType="conveyor"
            data={data}
            inputData={inputData}
          />
        )}
      </Card>

      {/* Fuel Combustion */}
      <Card
        className="results-section"
        title={<Title level={4} style={{ margin: 0 }}>Расчёт горения топлива</Title>}
      >
        <Collapse
          items={collapseItems}
          defaultActiveKey={['aero']}
          className="combustion-collapse"
        />
      </Card>
    </div>
  );
}
