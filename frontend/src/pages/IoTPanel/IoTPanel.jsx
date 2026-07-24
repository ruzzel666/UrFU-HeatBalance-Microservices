import { useState, useEffect } from 'react';
import {
  Typography,
  Card,
  Tabs,
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Tooltip,
  message,
  Alert,
  Empty
} from 'antd';
import {
  ApiOutlined,
  CopyOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  PlusOutlined,
  LineChartOutlined
} from '@ant-design/icons';
import { getDevices, createDevice, getTelemetryLogs, sendTelemetry } from '../../api/iotApi';
import { getDatasets } from '../../api/datasetApi';
import './IoTPanel.css';

const { Title, Paragraph, Text } = Typography;

export default function IoTPanel() {
  const [activeTab, setActiveTab] = useState('devices');
  const [loading, setLoading] = useState(false);
  const [devices, setDevices] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [telemetryLogs, setTelemetryLogs] = useState({});
  const [expandedDeviceLogs, setExpandedDeviceLogs] = useState(null);
  const [telemetryLoading, setTelemetryLoading] = useState(false);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Detailed Log Modal
  const [detailedLog, setDetailedLog] = useState(null);

  // Send Telemetry Modal
  const [sendModalDevice, setSendModalDevice] = useState(null);
  const [telemetryPayload, setTelemetryPayload] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Check roles
  const [isAdmin, setIsAdmin] = useState(false);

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
    loadDevices();
    loadDatasets();
  }, []);

  const loadDevices = async () => {
    setLoading(true);
    try {
      const data = await getDevices();
      setDevices(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadDatasets = async () => {
    try {
      const data = await getDatasets(true); // Load all options
      setDatasets(data);
    } catch (e) {
      console.error(e);
    }
  };

  const loadTelemetry = async (deviceId) => {
    setTelemetryLoading(true);
    try {
      const data = await getTelemetryLogs(deviceId);
      setTelemetryLogs(prev => ({ ...prev, [deviceId]: data }));
    } catch (e) {
      console.error(e);
    } finally {
      setTelemetryLoading(false);
    }
  };

  const handleCreateDevice = async (values) => {
    setIsSubmitting(true);
    try {
      const result = await createDevice(values);
      message.success(`Устройство "${result.name}" зарегистрировано!`);
      setCreateModalOpen(false);
      form.resetFields();
      loadDevices();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getSamplePayload = (calculationType) => {
    switch (calculationType) {
      case 0: // Конвейерная
        return JSON.stringify({
          fuelConsumptionM3h: 120,
          airTemperatureC: 350,
          flueGasTemperatureC: 450,
          excessAirRatio: 1.15
        }, null, 2);
      case 1: // Камерная
        return JSON.stringify({
          fuelConsumptionM3h: 85,
          airTemperatureC: 280,
          flueGasTemperatureC: 520,
          excessAirRatio: 1.2
        }, null, 2);
      case 2: // Электрическая
        return JSON.stringify({
          heatingElementPowerKW: 120,
          furnaceVolumeM3: 2.5,
          efficiencyHEAT: 0.94,
          airExcessRatio: 1.1
        }, null, 2);
      case 3: // Сушильный барабан
        return JSON.stringify({
          fuelConsumptionM3h: 95,
          materialMoistureIn: 18.5,
          materialMoistureOut: 2.0,
          dryingTemperatureC: 380
        }, null, 2);
      default:
        return '{}';
    }
  };

  const handleOpenSendModal = (device) => {
    setSendModalDevice(device);
    setTelemetryPayload(getSamplePayload(device.calculationType));
  };

  const handleSendTelemetry = async () => {
    if (!sendModalDevice) return;
    setIsSending(true);
    try {
      const parsedPayload = JSON.parse(telemetryPayload);
      const result = await sendTelemetry(sendModalDevice.accessToken, parsedPayload);
      message.success(`Телеметрия отправлена! Log ID: ${result.logId}`);
      setSendModalDevice(null);
      setTelemetryPayload('');
      // Refresh telemetry if viewing this device
      if (expandedDeviceLogs === sendModalDevice.id) {
        setTimeout(() => loadTelemetry(sendModalDevice.id), 2000);
      }
    } catch (e) {
      if (e instanceof SyntaxError) {
        message.error('Некорректный JSON! Проверьте формат данных.');
      } else {
        console.error(e);
        message.error('Ошибка при отправке телеметрии: ' + (e.response?.data || e.message));
      }
    } finally {
      setIsSending(false);
    }
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    message.success(`${label} скопирован в буфер обмена!`);
  };

  const getFurnaceLabel = (type) => {
    switch (type) {
      case 0: return 'Конвейерная печь';
      case 1: return 'Камерная печь';
      case 2: return 'Электрическая печь';
      case 3: return 'Сушильный барабан';
      default: return 'Неизвестный тип';
    }
  };

  const getStatusTag = (status) => {
    switch (status) {
      case 0:
      case 'Pending':
        return <Tag color="warning">В очереди</Tag>;
      case 1:
      case 'Success':
        return <Tag color="success">Успешно</Tag>;
      case 2:
      case 'ParsingError':
        return <Tag color="error">Ошибка JSON</Tag>;
      case 3:
      case 'CalculationError':
        return <Tag color="error">Ошибка расчета</Tag>;
      default:
        return <Tag color="default">Неизвестно</Tag>;
    }
  };

  const deviceColumns = [
    {
      title: 'Название устройства',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <Text strong>{text}</Text>
    },
    {
      title: 'Тип установки',
      dataIndex: 'calculationType',
      key: 'calculationType',
      render: (type) => <Tag color="blue">{getFurnaceLabel(type)}</Tag>
    },
    {
      title: 'Шаблон (Dataset)',
      dataIndex: 'datasetId',
      key: 'datasetId',
      render: (id) => {
        const ds = datasets.find(d => d.id === id);
        return <Text>{ds ? ds.name : id.substring(0, 8) + '...'}</Text>;
      }
    },
    {
      title: 'Токен доступа (для датчика)',
      dataIndex: 'accessToken',
      key: 'accessToken',
      render: (token) => (
        <Space>
          <code className="iot-token-badge">{token}</code>
          <Button 
            size="small" 
            type="text" 
            icon={<CopyOutlined />} 
            onClick={() => copyToClipboard(token, 'Токен доступа')}
          />
        </Space>
      )
    },
    {
      title: 'Активность',
      dataIndex: 'lastSeenAt',
      key: 'lastSeenAt',
      render: (date) => date ? (
        <Tag color="cyan">В сети: {new Date(date).toLocaleString('ru-RU')}</Tag>
      ) : (
        <Tag color="default">Нет данных</Tag>
      )
    },
    {
      title: 'Действия',
      key: 'action',
      render: (_, record) => (
        <Space direction="vertical" size={4}>
          <Button 
            type="primary"
            ghost
            size="small"
            icon={<ReloadOutlined />}
            onClick={() => {
              setExpandedDeviceLogs(record.id);
              loadTelemetry(record.id);
              setActiveTab('telemetry');
            }}
          >
            История телеметрии
          </Button>
          <Button
            size="small"
            icon={<PlayCircleOutlined />}
            onClick={() => handleOpenSendModal(record)}
          >
            Отправить данные
          </Button>
        </Space>
      )
    }
  ];

  // Dummy simulation data for real-time monitoring chart
  const mockRealTimeCOP = [
    { time: '11:00', value: 82.5 },
    { time: '11:10', value: 83.1 },
    { time: '11:20', value: 81.8 },
    { time: '11:30', value: 84.0 },
    { time: '11:40', value: 85.6 },
    { time: '11:50', value: 84.9 }
  ];

  return (
    <div className="iot-panel-container">
      <div className="iot-header">
        <div>
          <Title level={2} className="iot-title">
            <ApiOutlined /> Панель управления IoT
          </Title>
          <Paragraph className="iot-subtitle">
            Интеграция промышленных контроллеров и сбор телеметрии с датчиков печей в реальном времени.
          </Paragraph>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadDevices}>Обновить данные</Button>
          <Button 
            type="primary" 
            icon={<PlusOutlined />}
            onClick={() => setCreateModalOpen(true)}
          >
            Зарегистрировать прибор
          </Button>
        </Space>
      </div>

      <Alert 
        message="Инструкция для разработчиков"
        description={
          <span>
            Для передачи показаний используйте <strong>POST</strong> запрос на адрес <code>https://heatbalance.ru/api/iot/telemetry</code> с обязательным заголовком <code>X-Device-Token: [Токен доступа]</code>. Тело запроса должно быть JSON-объектом, содержащим измеряемые параметры.
          </span>
        }
        type="info"
        showIcon
        className="iot-instructions-alert"
      />

      <Tabs 
        activeKey={activeTab} 
        onChange={setActiveTab}
        className="iot-tabs"
        items={[
          {
            key: 'devices',
            label: 'Подключенные устройства',
            children: (
              <Card className="iot-card">
                <Table 
                  dataSource={devices} 
                  columns={deviceColumns} 
                  rowKey="id" 
                  loading={loading}
                  pagination={{ pageSize: 10 }}
                />
              </Card>
            )
          },
          {
            key: 'telemetry',
            label: 'История телеметрии',
            children: (
              <Card className="iot-card">
                <div style={{ marginBottom: 16 }}>
                  <Text>Выберите устройство для просмотра логов: </Text>
                  <Select 
                    style={{ width: 300, marginLeft: 8 }}
                    placeholder="Выберите прибор..."
                    value={expandedDeviceLogs}
                    onChange={(val) => {
                      setExpandedDeviceLogs(val);
                      loadTelemetry(val);
                    }}
                    options={devices.map(d => ({ label: d.name, value: d.id }))}
                  />
                </div>

                {expandedDeviceLogs ? (
                  <Table 
                    dataSource={telemetryLogs[expandedDeviceLogs] || []}
                    loading={telemetryLoading}
                    rowKey="id"
                    columns={[
                      {
                        title: 'Время приема',
                        dataIndex: 'timestamp',
                        key: 'timestamp',
                        render: (t) => new Date(t).toLocaleString('ru-RU')
                      },
                      {
                        title: 'Статус обработки',
                        dataIndex: 'status',
                        key: 'status',
                        render: (status) => getStatusTag(status)
                      },
                      {
                        title: 'Результат КПД (%)',
                        key: 'efficiency',
                        render: (_, record) => record.status === 1 ? (
                          <Text strong type="success">Авторасчет пройден</Text>
                        ) : (
                          <Text type="secondary">—</Text>
                        )
                      },
                      {
                        title: 'Показания датчиков',
                        key: 'actions',
                        render: (_, record) => (
                          <Space>
                            <Button 
                              size="small" 
                              onClick={() => setDetailedLog(record)}
                            >
                              Посмотреть payload (JSON)
                            </Button>
                          </Space>
                        )
                      }
                    ]}
                  />
                ) : (
                  <Empty description="Выберите прибор, чтобы просмотреть его логи телеметрии." />
                )}
              </Card>
            )
          },
          {
            key: 'monitoring',
            label: 'Мониторинг эффективности (КПД)',
            children: (
              <Card className="iot-card">
                <Title level={4}><LineChartOutlined /> Динамика энергетического КПД (η)</Title>
                <Paragraph>
                  Анализ энергоэффективности печей на основе непрерывных данных телеметрии.
                </Paragraph>
                
                <div className="iot-chart-wrapper">
                  <div className="iot-chart-header">
                    <Text strong>Электропечь №1</Text>
                    <Tag color="success">Текущий КПД: 84.9%</Tag>
                  </div>
                  
                  {/* Custom SVG Line Chart */}
                  <svg className="iot-svg-chart" viewBox="0 0 500 150">
                    <defs>
                      <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e8590c" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#e8590c" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {/* Grid Lines */}
                    <line x1="0" y1="25" x2="500" y2="25" stroke="rgba(255,255,255,0.05)" />
                    <line x1="0" y1="75" x2="500" y2="75" stroke="rgba(255,255,255,0.05)" />
                    <line x1="0" y1="125" x2="500" y2="125" stroke="rgba(255,255,255,0.05)" />
                    
                    {/* Area path */}
                    <path 
                      d="M 10 130 L 10 110 L 100 100 L 200 120 L 300 90 L 400 60 L 490 70 L 490 150 L 10 150 Z" 
                      fill="url(#chartGrad)" 
                    />
                    
                    {/* Line path */}
                    <path 
                      d="M 10 110 L 100 100 L 200 120 L 300 90 L 400 60 L 490 70" 
                      fill="none" 
                      stroke="#e8590c" 
                      strokeWidth="3" 
                      strokeLinecap="round"
                    />
                    
                    {/* Chart Dots */}
                    <circle cx="10" cy="110" r="4" fill="#e8590c" />
                    <circle cx="100" cy="100" r="4" fill="#e8590c" />
                    <circle cx="200" cy="120" r="4" fill="#e8590c" />
                    <circle cx="300" cy="90" r="4" fill="#e8590c" />
                    <circle cx="400" cy="60" r="4" fill="#e8590c" />
                    <circle cx="490" cy="70" r="4" fill="#e8590c" />
                  </svg>
                  
                  <div className="iot-chart-labels">
                    <span>11:00</span>
                    <span>11:10</span>
                    <span>11:20</span>
                    <span>11:30</span>
                    <span>11:40</span>
                    <span>11:50</span>
                  </div>
                </div>
              </Card>
            )
          }
        ]}
      />

      {/* Register Device Modal */}
      <Modal
        title="Регистрация нового IoT-устройства"
        open={createModalOpen}
        onCancel={() => setCreateModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateDevice}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="name"
            label="Имя устройства / Название датчика"
            rules={[{ required: true, message: 'Введите имя прибора!' }]}
          >
            <Input placeholder="Например, Расходомер сушильного барабана №1" />
          </Form.Item>

          <Form.Item
            name="calculationType"
            label="Тип промышленной печи"
            rules={[{ required: true, message: 'Выберите тип печи!' }]}
          >
            <Select placeholder="Выберите установку...">
              <Select.Option value={0}>Конвейерная печь</Select.Option>
              <Select.Option value={1}>Камерная печь</Select.Option>
              <Select.Option value={2}>Электрическая печь</Select.Option>
              <Select.Option value={3}>Сушильный барабан</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="datasetId"
            label="Шаблон Dataset (Исходные настройки печи)"
            rules={[{ required: true, message: 'Выберите шаблон!' }]}
            tooltip="Данный датасет будет использоваться в качестве основы. Показания датчиков будут перезаписывать соответствующие параметры в нем при расчете."
          >
            <Select placeholder="Выберите сохраненный вариант расчета...">
              {datasets.map(d => (
                <Select.Option key={d.id} value={d.id}>
                  {d.name} ({getFurnaceLabel(d.calculationType)})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: 24 }}>
            <Space>
              <Button onClick={() => setCreateModalOpen(false)}>Отмена</Button>
              <Button type="primary" htmlType="submit" loading={isSubmitting}>
                Зарегистрировать
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Telemetry Payload Detailed Modal */}
      <Modal
        title="Сырые показания датчиков (JSON)"
        open={!!detailedLog}
        onCancel={() => setDetailedLog(null)}
        footer={[
          <Button key="close" type="primary" onClick={() => setDetailedLog(null)}>
            Закрыть
          </Button>
        ]}
        width={600}
      >
        {detailedLog && (
          <div style={{ marginTop: 16 }}>
            <div style={{ marginBottom: 12 }}>
              <Text type="secondary">Время приема: </Text>
              <Text strong>{new Date(detailedLog.timestamp).toLocaleString('ru-RU')}</Text>
            </div>
            {detailedLog.errorMessage && (
              <Alert 
                message="Ошибка при автоматическом расчете"
                description={detailedLog.errorMessage}
                type="error"
                showIcon
                style={{ marginBottom: 16 }}
              />
            )}
            <pre className="iot-payload-code">
              {detailedLog.payloadJson}
            </pre>
          </div>
        )}
      </Modal>

      {/* Send Telemetry Modal */}
      <Modal
        title={<span><PlayCircleOutlined /> Отправка телеметрии — {sendModalDevice?.name}</span>}
        open={!!sendModalDevice}
        onCancel={() => { setSendModalDevice(null); setTelemetryPayload(''); }}
        onOk={handleSendTelemetry}
        okText="Отправить"
        cancelText="Отмена"
        confirmLoading={isSending}
        width={650}
        destroyOnClose
      >
        <div style={{ marginTop: 16 }}>
          <Alert
            message="Симуляция отправки данных с датчика"
            description={
              <span>
                Введите JSON-объект с показаниями, которые будут отправлены как телеметрия.
                Параметры будут наложены на шаблонный Dataset устройства и запустят автоматический расчёт теплового баланса.
              </span>
            }
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />
          <div style={{ marginBottom: 8 }}>
            <Text strong>JSON-объект с показаниями датчиков:</Text>
          </div>
          <Input.TextArea
            rows={10}
            value={telemetryPayload}
            onChange={(e) => setTelemetryPayload(e.target.value)}
            style={{ fontFamily: 'monospace', fontSize: 13 }}
            placeholder='{\n  "parameterName": value\n}'
          />
          <div style={{ marginTop: 8 }}>
            <Text type="secondary">Токен устройства: </Text>
            <code className="iot-token-badge">{sendModalDevice?.accessToken}</code>
          </div>
        </div>
      </Modal>
    </div>
  );
}
