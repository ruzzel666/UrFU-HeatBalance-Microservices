import { useState } from 'react';
import { Card, Statistic, Row, Col, Typography, Alert, Segmented } from 'antd';
import {
  FireOutlined,
  ThunderboltOutlined,
  ExperimentOutlined,
  ArrowLeftOutlined,
  WarningOutlined,
  DashboardOutlined
} from '@ant-design/icons';
import ResultsTable from '../../components/ResultsTable/ResultsTable';
import HeatBalanceChart from '../../components/HeatBalanceChart/HeatBalanceChart';
import EfficiencyGauge from '../../components/EfficiencyGauge/EfficiencyGauge';
import SankeyChart from '../../components/SankeyChart/SankeyChart';
import ThermalMap from '../../components/ThermalMap/ThermalMap';
import ExportReportButton from '../../components/ExportReportButton';
import ProvenanceTooltip from '../../components/Provenance/ProvenanceTooltip';

const { Title, Text } = Typography;

/**
 * Компонент отображения результатов расчёта электрической сушильной печи.
 * @param {{ data: object, inputData?: object, onBack: () => void }} props
 */
export default function ElectricResultsView({ data, inputData, onBack }) {
  const [viewMode, setViewMode] = useState('grid');
  const {
    totalInputKJPerHour,
    usefulHeatKJPerHour,
    lossesKJPerHour,
    unaccountedKJPerHour,
    efficiency,
    components,
    notes,
    heatBalanceNoRecirculation,
    summary
  } = data;

  // Если расчет вернул упрощенную/устаревшую форму результатов
  if (!heatBalanceNoRecirculation || !summary) {
    const legacyItems = (components || []).map((c, i) => ({
      key: `comp_${i}`,
      label: c.name,
      value: c.valueKJPerHour,
      percent: totalInputKJPerHour > 0 ? (c.valueKJPerHour / totalInputKJPerHour) * 100 : 0,
      unit: 'кДж/ч'
    }));

    const legacyTotalHeat = {
      value: totalInputKJPerHour,
      unit: 'кДж/ч',
      label: 'Суммарный теплоподвод (Q эл)'
    };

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
            calculationType={3}
            datasetName="Электрическая сушильная печь"
            id="btn-export-pdf"
          />
        </div>

        {/* Warning/Notes */}
        {notes && (
          <Alert
            message="Внимание"
            description={notes}
            type="warning"
            showIcon
            icon={<WarningOutlined />}
            style={{ marginBottom: 20 }}
          />
        )}

        {/* Summary Cards */}
        <Row gutter={[16, 16]} className="summary-cards" style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12} lg={6}>
            <Card className="summary-card">
              <EfficiencyGauge
                value={(efficiency || 0) * 100}
                label="КПД печи"
                symbol="η"
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="summary-card stat-card">
              <Statistic
                title="Полезная теплота"
                value={usefulHeatKJPerHour}
                precision={2}
                suffix="кДж/ч"
                prefix={<FireOutlined className="stat-icon" />}
              />
              <Text type="secondary" className="stat-symbol">Qполезн</Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="summary-card stat-card">
              <Statistic
                title="Теплопотери"
                value={lossesKJPerHour}
                precision={2}
                suffix="кДж/ч"
                prefix={<ThunderboltOutlined className="stat-icon" />}
              />
              <Text type="secondary" className="stat-symbol">Qпотери</Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="summary-card stat-card">
              <Statistic
                title="Невязка баланса"
                value={unaccountedKJPerHour}
                precision={2}
                suffix="кДж/ч"
                prefix={<ExperimentOutlined className="stat-icon" />}
              />
              <Text type="secondary" className="stat-symbol">Qневяз</Text>
            </Card>
          </Col>
        </Row>

        {/* Heat Balance Section */}
        <Card
          className="results-section"
          title={
            <div className="section-header">
              <Title level={4} style={{ margin: 0 }}>Тепловой баланс электрической сушильной печи</Title>
            </div>
          }
        >
          <Row gutter={[24, 24]}>
            <Col xs={24} xl={14}>
              <ResultsTable
                items={legacyItems}
                totalHeat={legacyTotalHeat}
              />
            </Col>
            <Col xs={24} xl={10}>
              <HeatBalanceChart
                items={legacyItems}
                title="Распределение тепловой энергии"
              />
            </Col>
          </Row>
        </Card>
      </div>
    );
  }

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
          calculationType={3}
          datasetName="Электрическая сушильная печь"
          id="btn-export-pdf"
        />
      </div>

      {/* Summary Cards Row 1 */}
      <Row gutter={[16, 16]} className="summary-cards" style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={8}>
          <Card className="summary-card">
            <EfficiencyGauge
              value={summary.efficiency.value}
              label={summary.efficiency.label}
              symbol={summary.efficiency.symbol}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <Card className="summary-card stat-card">
            <Statistic
              title={summary.productivity?.label || 'Производительность'}
              value={summary.productivity?.value || 0}
              precision={3}
              suffix={summary.productivity?.unit || 'кг/ч'}
              prefix={<DashboardOutlined className="stat-icon" />}
            />
            <Text type="secondary" className="stat-symbol">{summary.productivity?.symbol || 'Gсм'}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={24} lg={8}>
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
      <Row gutter={[16, 16]} className="summary-cards" style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12}>
          <Card className="summary-card stat-card">
            <Statistic
              title={summary.heatPerKgMoisture.label}
              value={summary.heatPerKgMoisture.value}
              precision={4}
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
            <Title level={4} style={{ margin: 0 }}>Тепловой баланс электрической сушильной печи</Title>
            <Segmented
              options={[
                { label: 'Таблица и график', value: 'grid' },
                { label: 'Диаграмма Санкея', value: 'sankey' },
                { label: '🌡️ Тепловая карта', value: 'thermal-map' },
              ]}
              value={viewMode}
              onChange={setViewMode}
              id="electric-view-mode-toggle"
            />
          </div>
        }
      >
        {viewMode === 'grid' && (
          <Row gutter={[24, 24]}>
            <Col xs={24} xl={14}>
              <ResultsTable
                items={heatBalanceNoRecirculation.items}
                totalHeat={heatBalanceNoRecirculation.totalHeat}
              />
            </Col>
            <Col xs={24} xl={10}>
              <HeatBalanceChart
                items={heatBalanceNoRecirculation.items}
                title="Распределение тепловой энергии"
              />
            </Col>
          </Row>
        )}
        {viewMode === 'sankey' && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0', width: '100%' }}>
            <SankeyChart
              items={heatBalanceNoRecirculation.items}
              totalHeat={heatBalanceNoRecirculation.totalHeat}
            />
          </div>
        )}
        {viewMode === 'thermal-map' && (
          <ThermalMap
            furnaceType="electric"
            data={data}
            inputData={inputData}
          />
        )}
      </Card>
    </div>
  );
}
