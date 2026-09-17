import { useState, useEffect } from 'react';
import {
  Typography,
  Card,
  Row,
  Col,
  Statistic,
  Select,
  Table,
  Tag,
  Space,
  Button,
  Spin,
  Alert,
  Empty,
  Progress,
  Tooltip,
  Result
} from 'antd';
import {
  FundOutlined,
  RiseOutlined,
  FallOutlined,
  MinusOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  ReloadOutlined,
  DashboardOutlined,
  FilterOutlined,
  ThunderboltOutlined,
  FireOutlined,
  SlidersOutlined,
  ExperimentOutlined,
  ApiOutlined,
  AimOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  getAnalyticsSummary,
  getEfficiencyTrend,
  getAnomalies,
  getDegradationForecast,
  getRecommendations
} from '../../api/analyticsApi';
import './AnalyticsPage.css';

const { Title, Paragraph, Text } = Typography;

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState('all');
  const [days, setDays] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);

  // Data states
  const [summary, setSummary] = useState(null);
  const [trendData, setTrendData] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [degradation, setDegradation] = useState(null);
  const [recommendations, setRecommendations] = useState([]);

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        const payload = JSON.parse(jsonPayload);
        const roles = payload.role || payload.roles;
        setIsAdmin(Array.isArray(roles) ? roles.includes('Admin') : roles === 'Admin');
      } catch (e) {
        console.error('Error parsing token:', e);
      }
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadAnalytics();
    } else {
      setLoading(false);
    }
  }, [scope, days, isAdmin]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const params = { scope, days: days > 0 ? days : undefined };
      const [sumRes, trendRes, anomRes, degRes, recRes] = await Promise.all([
        getAnalyticsSummary(params),
        getEfficiencyTrend(params),
        getAnomalies(params),
        getDegradationForecast(params),
        getRecommendations(params)
      ]);

      setSummary(sumRes);
      setTrendData(trendRes);
      setAnomalies(anomRes || []);
      setDegradation(degRes);
      setRecommendations(recRes || []);
    } catch (e) {
      console.error('Failed to load analytics:', e);
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (trend) => {
    if (trend === 'up') return <RiseOutlined style={{ color: '#52c41a' }} />;
    if (trend === 'down') return <FallOutlined style={{ color: '#ff4d4f' }} />;
    return <MinusOutlined style={{ color: '#1890ff' }} />;
  };

  const getTrendTag = (trend) => {
    if (trend === 'up') return <span className="trend-badge-up"><RiseOutlined /> Рост эффективности</span>;
    if (trend === 'down') return <span className="trend-badge-down"><FallOutlined /> Снижение эффективности</span>;
    return <span className="trend-badge-stable"><MinusOutlined /> Стабильное состояние</span>;
  };

  const renderTrendChart = () => {
    if (!trendData || !trendData.points || trendData.points.length === 0) {
      return <Empty description="Нет данных по истории расчётов за выбранный период" />;
    }

    const points = trendData.points;
    const maxVal = Math.max(...points.map(p => p.efficiency), 100);
    const minVal = Math.min(...points.map(p => p.efficiency), 0);
    const range = maxVal - minVal || 1;

    const width = 800;
    const height = 260;
    const padding = 40;

    const getX = (idx) => padding + (idx / (points.length - 1 || 1)) * (width - 2 * padding);
    const getY = (val) => height - padding - ((val - minVal) / range) * (height - 2 * padding);

    const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(p.efficiency)}`).join(' ');

    const smaPoints = points.filter(p => p.smoothedEfficiency != null);
    const smaPathD = smaPoints.map((p, i) => {
      const origIdx = points.indexOf(p);
      return `${i === 0 ? 'M' : 'L'} ${getX(origIdx)} ${getY(p.smoothedEfficiency)}`;
    }).join(' ');

    return (
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', minWidth: 600, height: 260 }}>
          {/* Background grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
            const y = height - padding - ratio * (height - 2 * padding);
            const val = (minVal + ratio * range).toFixed(0);
            return (
              <g key={i}>
                <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
                <text x={padding - 8} y={y + 4} fill="rgba(255,255,255,0.45)" fontSize="11" textAnchor="end">{val}%</text>
              </g>
            );
          })}

          {/* Actual Efficiency Line */}
          <path d={pathD} fill="none" stroke="#1890ff" strokeWidth="2.5" />

          {/* SMA Line (if available) */}
          {smaPathD && (
            <path d={smaPathD} fill="none" stroke="#fa8c16" strokeWidth="2" strokeDasharray="5 5" />
          )}

          {/* Points */}
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={getX(i)} cy={getY(p.efficiency)} r="5" fill="#1890ff" stroke="#fff" strokeWidth="2" />
              <title>{`${p.label}\nДата: ${new Date(p.timestamp).toLocaleString('ru-RU')}\nКПД: ${p.efficiency}%`}</title>
            </g>
          ))}
        </svg>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginTop: 12 }}>
          <Space><span style={{ display: 'inline-block', width: 12, height: 3, background: '#1890ff' }}></span> <Text type="secondary">Фактический КПД (η)</Text></Space>
          <Space><span style={{ display: 'inline-block', width: 12, height: 3, background: '#fa8c16', borderStyle: 'dashed' }}></span> <Text type="secondary">Сглаженный тренд (SMA)</Text></Space>
        </div>
      </div>
    );
  };

  if (!isAdmin) {
    return (
      <div className="analytics-container" style={{ padding: '60px 24px', textAlign: 'center' }}>
        <Result
          status="403"
          title="Доступ ограничен"
          subTitle="Модуль предиктивной аналитики находится в режиме разработки и доступен только администраторам системы."
          extra={
            <Button type="primary" onClick={() => navigate('/')}>
              Вернуться на главную
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="analytics-container">
      {/* Header */}
      <div className="analytics-header">
        <div>
          <Title level={2} className="analytics-title">
            <FundOutlined /> Предиктивная аналитика и оптимизация
          </Title>
          <Paragraph className="analytics-subtitle">
            Глобальный анализ технологических режимов, выявление аномалий и оптимизация КПД по всей системе.
          </Paragraph>
        </div>

        <Space wrap>
          <Select
            value={scope}
            onChange={setScope}
            style={{ width: 220 }}
            options={[
              { label: '🔥 Все печи и установки', value: 'all' },
              { label: '⚙️ Конвейерные печи', value: 'conveyor' },
              { label: '🔥 Камерные печи', value: 'chamber' },
              { label: '⚡ Электрические печи', value: 'electric' },
              { label: '🧪 Сушильные барабаны', value: 'drum' },
              { label: '🌐 IoT Телеметрия', value: 'iot' }
            ]}
          />
          <Select
            value={days}
            onChange={setDays}
            style={{ width: 140 }}
            options={[
              { label: 'Всё время', value: 0 },
              { label: 'За 90 дней', value: 90 },
              { label: 'За 30 дней', value: 30 },
              { label: 'За 14 дней', value: 14 },
              { label: 'За 7 дней', value: 7 }
            ]}
          />
          <Button icon={<ReloadOutlined />} onClick={loadAnalytics} loading={loading}>
            Обновить
          </Button>
        </Space>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '80px 0' }}>
          <Spin size="large" tip="Выполняется статистический анализ данных расчётов..." />
        </div>
      ) : (
        <>
          {/* KPI Dashboard Cards */}
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} sm={12} lg={6}>
              <Card className="analytics-kpi-card">
                <Statistic
                  title="Средний системный КПД (η)"
                  value={summary?.averageEfficiency || 0}
                  suffix="%"
                  precision={1}
                  prefix={<DashboardOutlined style={{ color: '#1890ff' }} />}
                />
                <div style={{ marginTop: 8 }}>
                  {getTrendTag(summary?.trend)}
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card className="analytics-kpi-card">
                <Statistic
                  title="Проанализировано расчётов"
                  value={summary?.totalCalculations || 0}
                  prefix={<FilterOutlined style={{ color: '#722ed1' }} />}
                />
                <div style={{ marginTop: 8, fontSize: 13, color: 'rgba(255,255,255,0.65)' }}>
                  Мин: {summary?.minEfficiency || 0}% | Макс: {summary?.maxEfficiency || 0}%
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card className="analytics-kpi-card">
                <Statistic
                  title="Выявлено аномалий"
                  value={summary?.anomalyCount || 0}
                  valueStyle={{ color: (summary?.anomalyCount || 0) > 0 ? '#fa8c16' : '#52c41a' }}
                  prefix={<ExclamationCircleOutlined />}
                />
                <div style={{ marginTop: 8, fontSize: 13, color: 'rgba(255,255,255,0.65)' }}>
                  {(summary?.anomalyCount || 0) === 0 ? 'Отклонений не обнаружено' : 'Требует внимания инженера'}
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card className="analytics-kpi-card">
                <Statistic
                  title="Риск деградации оборудования"
                  value={degradation?.riskLevel === 'high' ? 'Высокий' : degradation?.riskLevel === 'medium' ? 'Средний' : 'Низкий'}
                  valueStyle={{ 
                    color: degradation?.riskLevel === 'high' ? '#ff4d4f' : degradation?.riskLevel === 'medium' ? '#fa8c16' : '#52c41a' 
                  }}
                  prefix={<AimOutlined />}
                />
                <div style={{ marginTop: 8, fontSize: 13, color: 'rgba(255,255,255,0.65)' }}>
                  {degradation?.estimatedThresholdDate 
                    ? `Снижение до 15%: ${new Date(degradation.estimatedThresholdDate).toLocaleDateString('ru-RU')}` 
                    : 'Деградация не прогнозируется'}
                </div>
              </Card>
            </Col>
          </Row>

          {/* Efficiency Trend & Forecast Chart */}
          <Row gutter={[24, 24]} style={{ marginBottom: 24 }}>
            <Col xs={24} lg={16}>
              <Card 
                title={<Space><RiseOutlined /> Динамика и прогнозирование КПД (η)</Space>} 
                className="analytics-card"
              >
                {renderTrendChart()}
              </Card>
            </Col>

            <Col xs={24} lg={8}>
              <Card 
                title={<Space><AimOutlined /> Прогноз стабильности и ресурса</Space>} 
                className="analytics-card"
              >
                <div style={{ marginBottom: 16 }}>
                  <Text type="secondary">Скорость изменения КПД:</Text>
                  <div style={{ fontSize: 20, fontWeight: 'bold', marginTop: 4 }}>
                    {(degradation?.currentSlope || 0) > 0 ? '+' : ''}{(degradation?.currentSlope || 0).toFixed(4)} % / расчёт
                  </div>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <Text type="secondary">Порог предупреждения:</Text>
                  <div style={{ marginTop: 4 }}>
                    <Tag color="volcano" style={{ fontSize: 13, padding: '4px 10px' }}>
                      η ≤ {degradation?.thresholdEfficiency || 15}%
                    </Tag>
                  </div>
                </div>

                {degradation?.estimatedThresholdDate ? (
                  <Alert
                    message="Внимание: Прогнозируется снижения КПД!"
                    description={`Экстраполяция тренда показывает возможное достижение порогового уровня к ${new Date(degradation.estimatedThresholdDate).toLocaleDateString('ru-RU')}. Рекомендуется провести техническое обслуживание.`}
                    type="warning"
                    showIcon
                  />
                ) : (
                  <Alert
                    message="Оборудование работает штатно"
                    description="Тренд эффективности стабилен. Деградация в ближайший период не прогнозируется."
                    type="success"
                    showIcon
                  />
                )}
              </Card>
            </Col>
          </Row>

          {/* Optimization Recommendations & Anomalies Table */}
          <Row gutter={[24, 24]}>
            <Col xs={24} lg={12}>
              <Card 
                title={<Space><ThunderboltOutlined style={{ color: '#fa8c16' }} /> Рекомендации по оптимизации параметров</Space>} 
                className="analytics-card"
              >
                {recommendations.length === 0 ? (
                  <Empty description="Текущие режимы оптимальны, рекомендаций нет." />
                ) : (
                  recommendations.map((rec, idx) => (
                    <div key={idx} className="recommendation-card">
                      <div className="rec-header">
                        <span className="rec-title">{rec.parameterLabel || rec.parameterName}</span>
                        <Tag color={rec.impact === 'high' ? 'red' : rec.impact === 'medium' ? 'orange' : 'blue'}>
                          Важность: {rec.impact === 'high' ? 'Высокая' : rec.impact === 'medium' ? 'Средняя' : 'Низкая'}
                        </Tag>
                      </div>
                      <div className="rec-body">
                        {rec.action === 'increase' ? 'Увеличьте' : 'Уменьшите'} параметр с <b>{rec.currentValue}</b> до <b>{rec.optimalValue}</b> (на {rec.deltaPercent}%).
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card 
                title={<Space><ExclamationCircleOutlined style={{ color: '#ff4d4f' }} /> Выявленные аномалии в режимах</Space>} 
                className="analytics-card"
              >
                <Table
                  dataSource={anomalies}
                  rowKey="logId"
                  pagination={{ pageSize: 5 }}
                  columns={[
                    {
                      title: 'Дата',
                      dataIndex: 'timestamp',
                      key: 'timestamp',
                      render: (t) => new Date(t).toLocaleString('ru-RU')
                    },
                    {
                      title: 'Объект',
                      dataIndex: 'entityName',
                      key: 'entityName'
                    },
                    {
                      title: 'Параметр',
                      dataIndex: 'fieldName',
                      key: 'fieldName'
                    },
                    {
                      title: 'Значение',
                      key: 'val',
                      render: (_, r) => (
                        <Tooltip title={`Среднее норматива: ${r.expectedMean}`}>
                          <Text type={r.severity === 'critical' ? 'danger' : 'warning'} strong>
                            {r.value}
                          </Text>
                        </Tooltip>
                      )
                    },
                    {
                      title: 'Отклонение',
                      key: 'z',
                      render: (_, r) => (
                        <Tag color={r.severity === 'critical' ? 'red' : 'volcano'}>
                          z = {r.zScore}
                        </Tag>
                      )
                    }
                  ]}
                />
              </Card>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}
