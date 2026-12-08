import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Typography,
  Row,
  Col,
  Space,
  Tag,
  Divider,
  Switch,
  Button,
  Progress,
  Badge,
  Modal,
  message,
} from 'antd';
import {
  ApiOutlined,
  CloudSyncOutlined,
  ThunderboltOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  ReloadOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import axios from 'axios';
import { getSystemHealth } from '../../../api/usersApi';
import { getUseMocks, setUseMocks } from '../../../api/axiosInstance';
import ExportAllCalculationsButton from '../../../components/ExportAllCalculationsButton';
import { useUnits } from '../../../context/UnitsContext';
import { useTheme } from '../../../App';

const { Text, Paragraph } = Typography;

export default function SystemConfigTab() {
  const [useMocks, setUseMocksState] = useState(() => getUseMocks());
  const [healthChecking, setHealthChecking] = useState(false);
  const [healthResults, setHealthResults] = useState(null);
  const [storageStats, setStorageStats] = useState({ bytes: 0, keys: 0 });

  const { resetUnitsToDefaults } = useUnits();
  const { setThemeName } = useTheme();

  const updateStorageStats = useCallback(() => {
    let bytes = 0;
    let keys = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          bytes += (key.length + (localStorage.getItem(key) || '').length) * 2;
          keys++;
        }
      }
    } catch {
      // ignore
    }
    setStorageStats({ bytes, keys });
  }, []);

  useEffect(() => {
    updateStorageStats();
  }, [updateStorageStats]);

  const handleMockToggle = (checked) => {
    setUseMocks(checked);
    setUseMocksState(checked);
    message.success(
      checked
        ? 'Демонстрационный режим (Mocks) включен'
        : 'Рабочий режим (API Gateway) включен'
    );
  };

  const runClusterHealthcheck = async () => {
    setHealthChecking(true);
    const servicesToCheck = [
      { id: 'gateway', name: 'API Gateway :5000', port: 5000, keywords: ['gateway', 'шлюз'] },
      { id: 'auth', name: 'HeatBalance.Auth :5001', port: 5001, keywords: ['auth', 'аутентификации'] },
      { id: 'dataset', name: 'DatasetService :5100', port: 5100, keywords: ['dataset', 'наборов данных'] },
      { id: 'conveyor', name: 'ConveyorKiln :5101', port: 5101, keywords: ['conveyor', 'конвейер'] },
      { id: 'chamber', name: 'ChamberKiln :5102', port: 5102, keywords: ['chamber', 'камерн'] },
      { id: 'electric', name: 'ElectricKiln :5103', port: 5103, keywords: ['electric', 'электрич'] },
      { id: 'drum', name: 'DrumDryer :5104', port: 5104, keywords: ['drum', 'барабан'] },
      { id: 'run', name: 'RunService :5200', port: 5200, keywords: ['run', 'расчетный'] },
      { id: 'report', name: 'ReportService :5300', port: 5300, keywords: ['report', 'отчетов'] },
      { id: 'iot', name: 'IoTService :5400', port: 5400, keywords: ['iot'] },
      { id: 'analytics', name: 'AnalyticsService :5007', port: 5007, keywords: ['analytics', 'аналитик'] },
      { id: 'expert', name: 'ExpertService :5500', port: 5500, keywords: ['expert', 'эксперт'] },
    ];

    const results = {};
    const startTime = performance.now();

    if (useMocks) {
      await new Promise((r) => setTimeout(r, 120));
      servicesToCheck.forEach((s) => {
        const lat = Math.round(12 + Math.random() * 18);
        results[s.id] = { name: s.name, status: 'mock_active', latency: lat, ok: true };
      });
      setHealthResults(results);
      setHealthChecking(false);
      message.success('Диагностика завершена (демонстрационный режим)');
      return;
    }

    try {
      const healthData = await getSystemHealth();
      const totalElapsed = Math.round(performance.now() - startTime);

      if (Array.isArray(healthData) && healthData.length > 0) {
        servicesToCheck.forEach((s) => {
          const found = healthData.find((h) =>
            s.keywords.some((kw) => (h.name || '').toLowerCase().includes(kw))
          );

          if (found) {
            const isHealthy = found.status === 'Healthy';
            results[s.id] = {
              name: s.name,
              status: isHealthy ? 'healthy' : 'offline',
              latency: typeof found.latencyMs === 'number'
                ? Math.max(1, found.latencyMs)
                : (isHealthy ? Math.max(1, Math.round(totalElapsed / servicesToCheck.length)) : 0),
              ok: isHealthy,
              details: found.details || found.url,
            };
          } else {
            results[s.id] = {
              name: s.name,
              status: 'offline',
              latency: 0,
              ok: false,
            };
          }
        });

        setHealthResults(results);
        setHealthChecking(false);
        message.success('Диагностика кластера микросервисов завершена успешно');
        return;
      }
    } catch (backendErr) {
      console.warn('Backend cluster healthcheck unavailable, switching to parallel probes:', backendErr);
    }

    // Fallback parallel probe (only in local dev where microservice ports are directly reachable)
    const protocol = window.location.protocol;
    const host = window.location.hostname || 'localhost';
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';

    if (!isLocalHost) {
      servicesToCheck.forEach((s) => {
        results[s.id] = { name: s.name, status: 'offline', latency: 0, ok: false, error: 'Health API unavailable' };
      });
      setHealthResults(results);
      setHealthChecking(false);
      message.error('Не удалось получить статус кластера от сервера диагностики');
      return;
    }

    await Promise.all(
      servicesToCheck.map(async (s) => {
        const probeStart = performance.now();
        const probeUrl = `${protocol}//${host}:${s.port}/health`;
        try {
          await axios.get(probeUrl, { timeout: 2000 });
          const lat = Math.max(1, Math.round(performance.now() - probeStart));
          results[s.id] = { name: s.name, status: 'healthy', latency: lat, ok: true };
        } catch (err) {
          const lat = Math.max(1, Math.round(performance.now() - probeStart));
          if (err.response && err.response.status < 500) {
            results[s.id] = { name: s.name, status: 'healthy', latency: lat, ok: true };
          } else {
            results[s.id] = { name: s.name, status: 'offline', latency: lat, ok: false, error: err.message };
          }
        }
      })
    );

    setHealthResults(results);
    setHealthChecking(false);
    message.success('Диагностика кластера микросервисов завершена');
  };

  const handleClearCache = () => {
    Modal.confirm({
      title: 'Очистить локальный кэш и черновики?',
      content: 'Будут удалены сохранённые в браузере черновики форм расчётов, фильтры и временные данные. Настройки профиля сохранятся.',
      okText: 'Очистить',
      cancelText: 'Отмена',
      okType: 'danger',
      onOk: () => {
        const preserveKeys = ['auth_token', 'username', 'theme', 'hb_units_config', 'hb_units_preset'];
        const saved = {};
        preserveKeys.forEach((k) => {
          const val = localStorage.getItem(k);
          if (val) saved[k] = val;
        });
        localStorage.clear();
        Object.entries(saved).forEach(([k, val]) => localStorage.setItem(k, val));
        updateStorageStats();
        message.success('Локальный кэш успешно очищен!');
      },
    });
  };

  const handleResetAllSettings = () => {
    Modal.confirm({
      title: 'Сбросить все настройки к заводским?',
      content: 'Цветовая схема, система единиц измерения, параметры интерфейса и флаги отладки вернутся к первоначальным значениям.',
      okText: 'Сбросить всё',
      cancelText: 'Отмена',
      okType: 'danger',
      onOk: () => {
        resetUnitsToDefaults();
        setThemeName('light');
        setUseMocks(false);
        setUseMocksState(false);
        localStorage.removeItem('hb_compact_tables');
        localStorage.removeItem('hb_enable_animations');
        localStorage.removeItem('hb_number_precision');
        message.success('Все параметры системы сброшены к стандартным значениям');
      },
    });
  };

  return (
    <div className="system-config-tab-pane">
      <Row gutter={[24, 24]}>
        {/* Mock Mode */}
        <Col xs={24}>
          <Card
            title={
              <Space>
                <ApiOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Режим взаимодействия с бэкендом (Mock Mode)</span>
              </Space>
            }
            className="settings-card"
          >
            <Row align="middle" justify="space-between">
              <Col xs={24} md={16}>
                <Space align="start" size="middle">
                  <ApiOutlined style={{ fontSize: 28, color: 'var(--color-primary)', marginTop: 4 }} />
                  <div>
                    <Text strong style={{ fontSize: 16, color: 'var(--text-primary)' }}>
                      Демонстрационный режим расчётов (Mock Mode)
                    </Text>
                    <br />
                    <Text type="secondary">
                      При включении расчёты будут мгновенно выполняться на клиенте без обращения к серверному кластеру.
                      Режим позволяет проводить демонстрации, тестировать интерфейс и обучать персонал автономно.
                    </Text>
                    <div style={{ marginTop: 8 }}>
                      <Badge
                        status={useMocks ? 'processing' : 'success'}
                        text={
                          <Text style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                            {useMocks
                              ? 'Активен демонстрационный режим (локальная имитация данных)'
                              : 'Активен рабочий режим (прямые запросы к YARP API Gateway :5000)'}
                          </Text>
                        }
                      />
                    </div>
                  </div>
                </Space>
              </Col>
              <Col xs={24} md={6} style={{ textAlign: 'right', marginTop: 12 }}>
                <Switch
                  checked={useMocks}
                  onChange={handleMockToggle}
                  checkedChildren="MOCKS"
                  unCheckedChildren="API"
                  size="large"
                />
              </Col>
            </Row>
          </Card>
        </Col>

        {/* Cluster Healthcheck */}
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <CloudSyncOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Экспресс-диагностика кластера микросервисов</span>
              </Space>
            }
            className="settings-card"
          >
            <Paragraph type="secondary">
              Тестирование отклика и сетевой задержки (Latency) всех 10 микросервисов платформы и шлюза API:
            </Paragraph>

            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              loading={healthChecking}
              onClick={runClusterHealthcheck}
              size="large"
              style={{ marginBottom: 20 }}
            >
              Запустить диагностику кластера
            </Button>

            {healthResults ? (
              <div className="healthcheck-grid">
                <Row gutter={[12, 12]}>
                  {Object.entries(healthResults).map(([svcId, res]) => (
                    <Col xs={24} sm={12} key={svcId}>
                      <div className={`health-item-card ${res.ok ? 'healthy' : 'failed'}`}>
                        <div className="health-item-header">
                          <Text strong style={{ color: 'var(--text-primary)' }}>{res.name || svcId}</Text>
                          <Tag color={res.status === 'mock_active' ? 'purple' : res.ok ? 'success' : 'error'}>
                            {res.status === 'mock_active' ? 'MOCK' : res.ok ? 'ONLINE' : 'OFFLINE'}
                          </Tag>
                        </div>
                        <div className="health-item-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Задержка: {res.latency} мс
                          </Text>
                          {res.details && (
                            <Text type={res.ok ? 'secondary' : 'danger'} style={{ fontSize: 11 }}>
                              {res.details}
                            </Text>
                          )}
                        </div>
                      </div>
                    </Col>
                  ))}
                </Row>
              </div>
            ) : (
              <div className="healthcheck-placeholder">
                <Text type="secondary">
                  Нажмите кнопку «Запустить диагностику кластера» для опроса статуса микросервисов.
                </Text>
              </div>
            )}
          </Card>
        </Col>

        {/* Storage, Data Export & Environment */}
        <Col xs={24} lg={10}>
          <Card
            title={
              <Space>
                <DatabaseOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Хранилище, экспорт и среда</span>
              </Space>
            }
            className="settings-card"
          >
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <div>
                <Text type="secondary">Занятый объём браузерного хранилища:</Text>
                <br />
                <Text strong style={{ color: 'var(--text-primary)', fontSize: 16 }}>
                  {(storageStats.bytes / 1024).toFixed(1)} КБ ({storageStats.keys} ключей в localStorage)
                </Text>
                <Progress
                  percent={Math.min(Math.round((storageStats.bytes / (5 * 1024 * 1024)) * 100), 100)}
                  size="small"
                  status="active"
                  strokeColor="var(--color-primary)"
                />
              </div>

              <Divider style={{ margin: '8px 0' }} />

              <div>
                <Text strong style={{ display: 'block', marginBottom: 8, color: 'var(--text-primary)' }}>
                  Экспорт базы расчётов платформы:
                </Text>
                <ExportAllCalculationsButton />
              </div>

              <Divider style={{ margin: '8px 0' }} />

              <Space direction="vertical" style={{ width: '100%' }}>
                <Button
                  danger
                  icon={<DeleteOutlined />}
                  onClick={handleClearCache}
                  block
                >
                  Очистить кэш расчётов и черновики
                </Button>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={handleResetAllSettings}
                  block
                >
                  Сбросить все настройки к заводским
                </Button>
              </Space>

              <Divider style={{ margin: '8px 0' }} />

              <div className="system-info-box">
                <Text strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 4 }}>
                  <InfoCircleOutlined style={{ marginRight: 6 }} />
                  Сведения о версии сборки
                </Text>
                <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                  Клиентский интерфейс: React v19.2.6 (Vite v8, Ant Design v6.4.3)
                </Text>
                <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                  Целевой API Gateway: {import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'}
                </Text>
              </div>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
