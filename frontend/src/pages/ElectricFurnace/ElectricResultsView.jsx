import { Card, Statistic, Row, Col, Typography, Tag, Button, Alert } from 'antd';
import {
  FireOutlined,
  ThunderboltOutlined,
  ExperimentOutlined,
  ArrowLeftOutlined,
  FilePdfOutlined,
  WarningOutlined
} from '@ant-design/icons';
import ResultsTable from '../../components/ResultsTable/ResultsTable';
import HeatBalanceChart from '../../components/HeatBalanceChart/HeatBalanceChart';
import EfficiencyGauge from '../../components/EfficiencyGauge/EfficiencyGauge';

const { Title, Text } = Typography;

function fmt(num) {
  if (num == null) return '—';
  return num.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Компонент отображения результатов расчёта электрической сушильной печи.
 * @param {{ data: object, onBack: () => void }} props
 */
export default function ElectricResultsView({ data, onBack }) {
  const {
    totalInputKJPerHour,
    usefulHeatKJPerHour,
    lossesKJPerHour,
    unaccountedKJPerHour,
    efficiency,
    components,
    notes
  } = data;

  // Маппинг компонентов баланса для ResultsTable и HeatBalanceChart
  const balanceItems = components.map((c, i) => ({
    key: `comp_${i}`,
    label: c.name,
    value: c.valueKJPerHour,
    percent: totalInputKJPerHour > 0 ? (c.valueKJPerHour / totalInputKJPerHour) * 100 : 0,
    unit: 'кДж/ч'
  }));

  const totalHeat = {
    value: totalInputKJPerHour,
    unit: 'кДж/ч',
    label: 'Суммарный теплоподвод (Q эл)'
  };

  return (
    <div className="results-view">
      {/* Header with back link and export button */}
      <div className="results-header-nav" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 10 }}>
        <a className="back-link" onClick={onBack} id="btn-back-to-form" style={{ marginBottom: 0 }}>
          <ArrowLeftOutlined /> Назад к форме
        </a>
        <Button
          type="primary"
          icon={<FilePdfOutlined />}
          onClick={() => window.print()}
          id="btn-export-pdf"
          className="export-btn"
        >
          Экспорт в PDF
        </Button>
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
          className="animate-fade-in-up"
        />
      )}

      {/* Summary Cards */}
      <Row gutter={[16, 16]} className="summary-cards animate-fade-in-up" style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="summary-card">
            <EfficiencyGauge
              value={efficiency * 100}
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
        className="results-section animate-fade-in-up delay-1"
        title={
          <div className="section-header">
            <Title level={4} style={{ margin: 0 }}>Тепловой баланс электрической сушильной печи</Title>
          </div>
        }
      >
        <Row gutter={[24, 24]}>
          <Col xs={24} xl={14}>
            <ResultsTable
              items={balanceItems}
              totalHeat={totalHeat}
            />
          </Col>
          <Col xs={24} xl={10}>
            <HeatBalanceChart
              items={balanceItems}
              title="Распределение тепловой энергии"
            />
          </Col>
        </Row>
      </Card>
    </div>
  );
}
