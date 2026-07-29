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
  InputNumber,
  Select,
  Tooltip,
  Row,
  Col,
  Descriptions,
  Statistic,
  Popconfirm,
  Checkbox,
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
  DeleteOutlined,
  EyeOutlined,
  DashboardOutlined,
  LineChartOutlined,
  ClusterOutlined,
  ThunderboltOutlined,
  HistoryOutlined,
  ArrowLeftOutlined
} from '@ant-design/icons';
import { 
  getDevices, 
  createDevice, 
  deleteDevice, 
  getTelemetryLogs, 
  sendTelemetry,
  getDeviceGroups,
  createDeviceGroup,
  deleteDeviceGroup,
  calculateGroupTelemetry,
  getGroupHistory
} from '../../api/iotApi';
import { getDatasets } from '../../api/datasetApi';
import ResultsView from '../ChamberFurnace/ResultsView';
import ConveyorResultsView from '../ConveyorFurnace/ConveyorResultsView';
import ElectricResultsView from '../ElectricFurnace/ElectricResultsView';
import DrumDryerResultsView from '../DrumDryer/DrumDryerResultsView';
import './IoTPanel.css';

const { Title, Paragraph, Text } = Typography;

/* ===== Каталог типов промышленных датчиков ===== */
const SENSOR_CATALOG = [
  {
    id: 0,
    name: 'Датчик температуры',
    icon: '🌡️',
    description: 'Измеряет температуру среды внутри печи',
    fields: [
      { key: 'airTemperature', label: 'Температура воздуха', unit: '°C', defaultValue: 20 },
      { key: 'initialMaterialTemp', label: 'Температура материала', unit: '°C', defaultValue: 0 },
      { key: 'recirculateTemp', label: 'Температура рециркулята', unit: '°C', defaultValue: 230 },
    ]
  },
  {
    id: 1,
    name: 'Датчик давления',
    icon: '💨',
    description: 'Измеряет давление газов в рабочей камере',
    fields: [
      { key: 'gasPressureKPa', label: 'Давление газа', unit: 'кПа', defaultValue: 101.3, step: 0.1 },
      { key: 'airPressureKPa', label: 'Давление воздуха', unit: 'кПа', defaultValue: 101.3, step: 0.1 },
    ]
  },
  {
    id: 2,
    name: 'Датчик влажности',
    icon: '💧',
    description: 'Измеряет влажность материала до и после обработки',
    fields: [
      { key: 'initialMoisture', label: 'Начальная влажность', unit: '%', defaultValue: 8, step: 0.1 },
      { key: 'finalMoisture', label: 'Конечная влажность', unit: '%', defaultValue: 2, step: 0.1 },
    ]
  },
  {
    id: 3,
    name: 'Расходомер газа',
    icon: '⛽',
    description: 'Измеряет расход газообразного топлива',
    fields: [
      { key: 'airFlowCoefficient', label: 'Коэффициент расхода воздуха (α)', unit: '', defaultValue: 1.15, step: 0.01 },
      { key: 'deltaAlpha', label: 'Увеличение α при рециркуляции (Δα)', unit: '', defaultValue: 0.3, step: 0.01 },
    ]
  },
  {
    id: 4,
    name: 'Весовой датчик',
    icon: '⚖️',
    description: 'Измеряет массу загружаемого материала',
    fields: [
      { key: 'dryMaterialMass', label: 'Масса сухого материала', unit: 'кг', defaultValue: 10000 },
      { key: 'cartAndFurnaceMass', label: 'Масса тележки и оснастки', unit: 'кг', defaultValue: 2000 },
    ]
  },
  {
    id: 5,
    name: 'Датчик мощности',
    icon: '⚡',
    description: 'Измеряет потребляемую электрическую мощность нагревателей',
    fields: [
      { key: 'heatingElementPower', label: 'Мощность нагревателя', unit: 'кВт', defaultValue: 120 },
    ]
  },
  {
    id: 6,
    name: 'Датчик напряжения',
    icon: '🔌',
    description: 'Измеряет напряжение питания нагревательных элементов',
    fields: [
      { key: 'voltageV', label: 'Напряжение', unit: 'В', defaultValue: 380 },
      { key: 'currentA', label: 'Сила тока', unit: 'А', defaultValue: 315, step: 0.1 },
    ]
  },
  {
    id: 7,
    name: 'Таймер процесса',
    icon: '⏱️',
    description: 'Фиксирует длительность технологических этапов',
    fields: [
      { key: 'dryingTime', label: 'Время сушки', unit: 'с', defaultValue: 28800 },
      { key: 'tempRiseTime', label: 'Время подъёма температуры', unit: 'с', defaultValue: 14400 },
      { key: 'holdingTime', label: 'Время выдержки', unit: 'с', defaultValue: 14400 },
      { key: 'coolingTime', label: 'Время охлаждения', unit: 'с', defaultValue: 25200 },
    ]
  },
  {
    id: 8,
    name: 'Датчик скорости вращения',
    icon: '🔄',
    description: 'Измеряет частоту вращения барабана сушилки',
    fields: [
      { key: 'drumRotationSpeed', label: 'Частота вращения', unit: 'об/мин', defaultValue: 3.5, step: 0.1 },
    ]
  },
  {
    id: 9,
    name: 'Газоанализатор',
    icon: '🧪',
    description: 'Анализирует состав дымовых газов (CO₂, O₂ и др.)',
    fields: [
      { key: 'co2Percentage', label: 'Содержание CO₂', unit: '%', defaultValue: 12.5, step: 0.1 },
      { key: 'o2Percentage', label: 'Содержание O₂', unit: '%', defaultValue: 5.0, step: 0.1 },
      { key: 'coPercentage', label: 'Содержание CO', unit: '%', defaultValue: 0.1, step: 0.01 },
    ]
  },
];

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

  // Results Modal
  const [resultLog, setResultLog] = useState(null);

  // Send Telemetry Modal
  const [sendModalDevice, setSendModalDevice] = useState(null);
  const [sendForm] = Form.useForm();
  const [isSending, setIsSending] = useState(false);

  // Group State
  const [groups, setGroups] = useState([]);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [createGroupModalOpen, setCreateGroupModalOpen] = useState(false);
  const [groupForm] = Form.useForm();
  const [isSubmittingGroup, setIsSubmittingGroup] = useState(false);
  const [calculatingGroupId, setCalculatingGroupId] = useState(null);

  // Form watchers & filtered lists for furnace-specific isolation
  const selectedDeviceFurnaceType = Form.useWatch('calculationType', form);
  const selectedGroupFurnaceType = Form.useWatch('calculationType', groupForm);

  const filteredDeviceDatasets = selectedDeviceFurnaceType !== undefined && selectedDeviceFurnaceType !== null
    ? datasets.filter(d => Number(d.calculationType) === Number(selectedDeviceFurnaceType))
    : datasets;

  const filteredGroupDatasets = selectedGroupFurnaceType !== undefined && selectedGroupFurnaceType !== null
    ? datasets.filter(d => Number(d.calculationType) === Number(selectedGroupFurnaceType))
    : datasets;

  const availableGroupDevices = selectedGroupFurnaceType !== undefined && selectedGroupFurnaceType !== null
    ? devices.filter(d => Number(d.calculationType) === Number(selectedGroupFurnaceType))
    : [];

  // Group History Modal State
  const [groupHistoryModalGroup, setGroupHistoryModalGroup] = useState(null);
  const [groupHistoryLogs, setGroupHistoryLogs] = useState([]);
  const [groupHistoryLoading, setGroupHistoryLoading] = useState(false);

  async function loadDevices() {
    setLoading(true);
    try {
      const data = await getDevices();
      setDevices(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function loadGroups() {
    setGroupsLoading(true);
    try {
      const data = await getDeviceGroups();
      setGroups(data);
    } catch (e) {
      console.error(e);
    } finally {
      setGroupsLoading(false);
    }
  }

  async function loadDatasets() {
    try {
      const data = await getDatasets(); // Load current user's datasets only
      setDatasets(data);
    } catch (e) {
      console.error(e);
    }
  }

  async function loadTelemetry(deviceId) {
    setTelemetryLoading(true);
    try {
      const data = await getTelemetryLogs(deviceId);
      setTelemetryLogs(prev => ({ ...prev, [deviceId]: data }));
    } catch (e) {
      console.error(e);
    } finally {
      setTelemetryLoading(false);
    }
  }

  useEffect(() => {
    loadDevices();
    loadDatasets();
    loadGroups();
  }, []);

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

  const handleDeleteDevice = async (deviceId, deviceName) => {
    try {
      await deleteDevice(deviceId);
      message.success(`Устройство "${deviceName}" удалено!`);
      loadDevices();
      loadGroups();
      if (expandedDeviceLogs === deviceId) {
        setExpandedDeviceLogs(null);
      }
    } catch (e) {
      console.error(e);
      message.error('Ошибка при удалении устройства: ' + (e.response?.data || e.message));
    }
  };

  const handleCreateGroup = async (values) => {
    setIsSubmittingGroup(true);
    try {
      const result = await createDeviceGroup(values);
      message.success(`Группа устройств "${result.name}" создана!`);
      setCreateGroupModalOpen(false);
      groupForm.resetFields();
      loadGroups();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при создании группы: ' + (e.response?.data || e.message));
    } finally {
      setIsSubmittingGroup(false);
    }
  };

  const handleDeleteGroup = async (groupId, groupName) => {
    try {
      await deleteDeviceGroup(groupId);
      message.success(`Группа "${groupName}" удалена!`);
      loadGroups();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при удалении группы: ' + (e.response?.data || e.message));
    }
  };

  const handleCalculateGroup = async (group) => {
    setCalculatingGroupId(group.id);
    try {
      const resultLog = await calculateGroupTelemetry(group.id);
      if (resultLog.status === 'Success' || resultLog.status === 1) {
        message.success(`Расчёт группы "${group.name}" выполнен! КПД: ${(resultLog.efficiency || 0).toFixed(2)}%`);
        setResultLog({ ...resultLog, calculationType: group.calculationType, groupName: group.name });
      } else {
        message.error(`Ошибка при расчёте группы: ${resultLog.errorMessage || 'Неизвестная ошибка'}`);
      }
      loadGroups();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при выполнении расчёта группы: ' + (e.response?.data || e.message));
    } finally {
      setCalculatingGroupId(null);
    }
  };

  const handleOpenGroupHistory = async (group) => {
    setGroupHistoryModalGroup(group);
    setGroupHistoryLoading(true);
    try {
      const history = await getGroupHistory(group.id);
      setGroupHistoryLogs(history);
    } catch (e) {
      console.error(e);
    } finally {
      setGroupHistoryLoading(false);
    }
  };

  // Get sensor fields for a given device (from its sensorType)
  const getSensorFields = (device) => {
    if (!device) return [];
    const type = device.sensorType !== undefined && device.sensorType !== null ? Number(device.sensorType) : null;
    const sensor = SENSOR_CATALOG.find(s => Number(s.id) === type);
    return sensor?.fields || SENSOR_CATALOG[0].fields;
  };

  const getSensorLabel = (sensorType) => {
    if (sensorType === undefined || sensorType === null) return 'Неизвестный';
    const type = Number(sensorType);
    const sensor = SENSOR_CATALOG.find(s => Number(s.id) === type);
    return sensor ? `${sensor.icon} ${sensor.name}` : 'Неизвестный';
  };

  const handleOpenSendModal = (device) => {
    setSendModalDevice(device);
    const fields = getSensorFields(device);
    const defaults = {};
    fields.forEach(f => { defaults[f.key] = f.defaultValue; });
    setTimeout(() => sendForm.setFieldsValue(defaults), 0);
  };

  const handleSendTelemetry = async () => {
    if (!sendModalDevice) return;
    setIsSending(true);
    try {
      const values = await sendForm.validateFields();
      const result = await sendTelemetry(sendModalDevice.accessToken, values);
      message.success(`Телеметрия отправлена! Log ID: ${result.logId}`);
      setSendModalDevice(null);
      sendForm.resetFields();
      loadDevices();
      if (expandedDeviceLogs === sendModalDevice.id) {
        setTimeout(() => loadTelemetry(sendModalDevice.id), 2000);
      }
    } catch (e) {
      if (e.errorFields) {
        message.error('Заполните все обязательные поля!');
      } else {
        console.error(e);
        message.error('Ошибка при отправке телеметрии: ' + (e.response?.data || e.message));
      }
    } finally {
      setIsSending(false);
    }
  };

  const parseResultSummary = (resultJson) => {
    if (!resultJson) return null;
    try {
      return JSON.parse(resultJson);
    } catch { return null; }
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    message.success(`${label} скопирован в буфер обмена!`);
  };

  const getFurnaceLabel = (type) => {
    switch (Number(type)) {
      case 1: return 'Конвейерная печь';
      case 2: return 'Камерная печь';
      case 3: return 'Электрическая печь';
      case 4: return 'Сушильный барабан';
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
      title: 'Тип датчика',
      dataIndex: 'sensorType',
      key: 'sensorType',
      render: (type) => <Tag color="purple">{getSensorLabel(type)}</Tag>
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
        <Space size="small">
          <Button 
            type="default"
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
          <Tooltip title="Отправить данные с датчика">
            <Button
              type="primary"
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => handleOpenSendModal(record)}
            />
          </Tooltip>
          <Popconfirm
            title="Удалить устройство?"
            description={`Вы действительно хотите удалить "${record.name}"?`}
            onConfirm={() => handleDeleteDevice(record.id, record.name)}
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Удалить устройство">
              <Button
                type="primary"
                danger
                size="small"
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const groupColumns = [
    {
      title: 'Название установки / группы',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (text) => <Text strong>{text}</Text>
    },
    {
      title: 'Тип установки',
      dataIndex: 'calculationType',
      key: 'calculationType',
      width: 150,
      render: (type) => <Tag color="blue">{getFurnaceLabel(type)}</Tag>
    },
    {
      title: 'Шаблон (Dataset)',
      dataIndex: 'datasetId',
      key: 'datasetId',
      width: 160,
      render: (id) => {
        const ds = datasets.find(d => d.id === id);
        return <Text>{ds ? ds.name : id.substring(0, 8) + '...'}</Text>;
      }
    },
    {
      title: 'Входящие датчики',
      dataIndex: 'deviceIds',
      key: 'deviceIds',
      width: 320,
      render: (ids) => {
        if (!ids || ids.length === 0) return <Text type="secondary">Нет привязанных датчиков</Text>;
        return (
          <div style={{ maxWidth: 320, display: 'flex', flexWrap: 'wrap', gap: '4px 4px' }}>
            {ids.map(id => {
              const d = devices.find(dev => dev.id === id);
              if (!d) return null;
              return (
                <Tag key={id} color="purple" style={{ margin: 0, fontSize: 12 }}>
                  {getSensorLabel(d.sensorType)} ({d.name})
                </Tag>
              );
            })}
          </div>
        );
      }
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 250,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Выполнить единый расчёт КПД установки по актуальным показаниям всех привязанных датчиков">
            <Button
              type="primary"
              size="small"
              icon={<ThunderboltOutlined />}
              loading={calculatingGroupId === record.id}
              onClick={() => handleCalculateGroup(record)}
            >
              Расчёт группы
            </Button>
          </Tooltip>
          <Tooltip title="История расчётов группы">
            <Button
              size="small"
              icon={<HistoryOutlined />}
              onClick={() => handleOpenGroupHistory(record)}
            >
              История
            </Button>
          </Tooltip>
          <Popconfirm
            title="Удалить группу?"
            description={`Вы действительно хотите удалить группу "${record.name}"?`}
            onConfirm={() => handleDeleteGroup(record.id, record.name)}
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Удалить группу">
              <Button
                type="primary"
                danger
                size="small"
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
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

  const getParsedResultData = (log) => {
    if (!log || !log.resultJson) return null;
    try {
      return typeof log.resultJson === 'string' ? JSON.parse(log.resultJson) : log.resultJson;
    } catch (e) {
      console.error('Failed to parse resultJson:', e);
      return null;
    }
  };

  if (resultLog) {
    const data = getParsedResultData(resultLog);
    const calcType = Number(resultLog.calculationType ?? 1);

    return (
      <div className="iot-panel-container" style={{ padding: '24px 32px' }}>
        <Card className="iot-card" style={{ marginBottom: 20, borderRadius: 12 }}>
          <Row align="middle" justify="space-between" wrap gutter={[16, 16]}>
            <Col>
              <Space size="middle" wrap>
                <Button 
                  icon={<ArrowLeftOutlined />} 
                  type="primary"
                  size="large"
                  onClick={() => setResultLog(null)}
                >
                  Вернуться к IoT Панели
                </Button>
                <Title level={3} style={{ margin: 0 }}>
                  <DashboardOutlined /> Результаты расчёта установки: {resultLog.groupName || getFurnaceLabel(calcType)}
                </Title>
                <Tag color="blue" style={{ fontSize: 14, padding: '4px 12px', borderRadius: 6 }}>
                  {getFurnaceLabel(calcType)}
                </Tag>
              </Space>
            </Col>
            <Col>
              <Tag icon={<HistoryOutlined />} color="default" style={{ fontSize: 13, padding: '4px 10px', borderRadius: 6 }}>
                Дата расчёта: {new Date(resultLog.timestamp || Date.now()).toLocaleString('ru-RU')}
              </Tag>
            </Col>
          </Row>
        </Card>

        {data ? (
          calcType === 1 ? (
            <ConveyorResultsView data={data} onBack={() => setResultLog(null)} />
          ) : calcType === 2 ? (
            <ResultsView data={data} onBack={() => setResultLog(null)} />
          ) : calcType === 3 ? (
            <ElectricResultsView data={data} onBack={() => setResultLog(null)} />
          ) : calcType === 4 ? (
            <DrumDryerResultsView data={data} onBack={() => setResultLog(null)} />
          ) : (
            <ResultsView data={data} onBack={() => setResultLog(null)} />
          )
        ) : (
          <Alert 
            message="Ошибка формата данных" 
            description="Не удалось распарсить результат расчёта установки." 
            type="error" 
            showIcon 
          />
        )}
      </div>
    );
  }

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
          <Button icon={<ReloadOutlined />} onClick={() => { loadDevices(); loadGroups(); }}>Обновить данные</Button>
          <Button 
            icon={<ClusterOutlined />}
            onClick={() => setCreateGroupModalOpen(true)}
          >
            Создать группу устройств
          </Button>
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
                  scroll={{ x: 'max-content' }}
                />
              </Card>
            )
          },
          {
            key: 'groups',
            label: 'Группы устройств (Установки)',
            children: (
              <Card className="iot-card">
                <Table 
                  dataSource={groups} 
                  columns={groupColumns} 
                  rowKey="id" 
                  loading={groupsLoading}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 'max-content' }}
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
                    scroll={{ x: 'max-content' }}
                    columns={[
                      {
                        title: 'Время приема',
                        dataIndex: 'timestamp',
                        key: 'timestamp',
                        render: (t) => new Date(t).toLocaleString('ru-RU')
                      },
                      {
                        title: 'Статус',
                        dataIndex: 'status',
                        key: 'status',
                        width: 120,
                        render: (status) => getStatusTag(status)
                      },
                      {
                        title: 'Действия',
                        key: 'actions',
                        render: (_, record) => (
                          <Button 
                            size="small" 
                            type="primary"
                            ghost
                            onClick={() => setDetailedLog(record)}
                          >
                            Показания
                          </Button>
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
            name="sensorType"
            label="Тип датчика"
            rules={[{ required: true, message: 'Выберите тип датчика!' }]}
            tooltip="Каждый тип определяет, какие параметры устройство будет передавать"
          >
            <Select placeholder="Выберите тип датчика...">
              {SENSOR_CATALOG.map(s => (
                <Select.Option key={s.id} value={s.id}>
                  {s.icon} {s.name} — <Text type="secondary" style={{ fontSize: 12 }}>{s.description}</Text>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="calculationType"
            label="Тип промышленной печи"
            rules={[{ required: true, message: 'Выберите тип печи!' }]}
          >
            <Select 
              placeholder="Выберите установку..."
              onChange={() => form.setFieldsValue({ datasetId: undefined })}
            >
              <Select.Option value={1}>Конвейерная печь</Select.Option>
              <Select.Option value={2}>Камерная печь</Select.Option>
              <Select.Option value={3}>Электрическая печь</Select.Option>
              <Select.Option value={4}>Сушильный барабан</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="datasetId"
            label="Шаблон Dataset (Исходные настройки печи)"
            rules={[{ required: true, message: 'Выберите шаблон!' }]}
            tooltip="Данный датасет будет использоваться в качестве основы. Показания датчиков будут перезаписывать соответствующие параметры в нем при расчете."
          >
            <Select 
              placeholder="Выберите сохраненный вариант расчета..."
              notFoundContent={selectedDeviceFurnaceType !== undefined && selectedDeviceFurnaceType !== null 
                ? `У вас нет сохраненных шаблонов расчёта для установки "${getFurnaceLabel(selectedDeviceFurnaceType)}".`
                : "Сначала выберите тип печи выше."}
            >
              {filteredDeviceDatasets.map(d => (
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
        title={<span><PlayCircleOutlined /> Отправка показаний — {sendModalDevice?.name}</span>}
        open={!!sendModalDevice}
        onCancel={() => { setSendModalDevice(null); sendForm.resetFields(); }}
        onOk={handleSendTelemetry}
        okText="Отправить показания"
        cancelText="Отмена"
        confirmLoading={isSending}
        width={650}
        destroyOnClose
      >
        <div style={{ marginTop: 16 }}>
          <Alert
            message="Ввод показаний датчиков"
            description="Измените параметры и нажмите 'Отправить показания'. Данные будут наложены на шаблон устройства и запустят автоматический расчёт теплового баланса."
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />
          <Form form={sendForm} layout="vertical">
            <Row gutter={[16, 0]}>
              {getSensorFields(sendModalDevice).map(field => (
                <Col xs={24} md={12} key={field.key}>
                  <Form.Item
                    name={field.key}
                    label={<span>{field.label} {field.unit && <Text type="secondary">({field.unit})</Text>}</span>}
                    rules={[{ required: true, message: 'Обязательное поле' }]}
                  >
                    <InputNumber
                      style={{ width: '100%' }}
                      step={field.step || 1}
                      precision={field.step && field.step < 1 ? 2 : 0}
                    />
                  </Form.Item>
                </Col>
              ))}
            </Row>
          </Form>
        </div>
      </Modal>


      {/* Create Device Group Modal */}
      <Modal
        title={<span><ClusterOutlined /> Создание группы устройств (Установки)</span>}
        open={createGroupModalOpen}
        onCancel={() => setCreateGroupModalOpen(false)}
        footer={null}
        destroyOnClose
        width={650}
      >
        <Form
          form={groupForm}
          layout="vertical"
          onFinish={handleCreateGroup}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="name"
            label="Название группы / установки"
            rules={[{ required: true, message: 'Введите название группы!' }]}
          >
            <Input placeholder="Например, Комплекс сушки и обжига печи №1" />
          </Form.Item>

          <Form.Item
            name="calculationType"
            label="Тип промышленной печи"
            rules={[{ required: true, message: 'Выберите тип печи!' }]}
          >
            <Select 
              placeholder="Выберите тип печи..."
              onChange={() => groupForm.setFieldsValue({ datasetId: undefined, deviceIds: [] })}
            >
              <Select.Option value={1}>Конвейерная печь</Select.Option>
              <Select.Option value={2}>Камерная печь</Select.Option>
              <Select.Option value={3}>Электрическая печь</Select.Option>
              <Select.Option value={4}>Сушильный барабан</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="datasetId"
            label="Базовый шаблон Dataset"
            rules={[{ required: true, message: 'Выберите шаблон!' }]}
            tooltip="На этот шаблон будут накладываться совместные показания всех привязанных датчиков при выполнении расчёта группы."
          >
            <Select 
              placeholder="Выберите базовый вариант расчета..."
              notFoundContent={selectedGroupFurnaceType !== undefined && selectedGroupFurnaceType !== null 
                ? `У вас нет сохраненных шаблонов расчёта для установки "${getFurnaceLabel(selectedGroupFurnaceType)}".`
                : "Сначала выберите тип печи выше."}
            >
              {filteredGroupDatasets.map(d => (
                <Select.Option key={d.id} value={d.id}>
                  {d.name} ({getFurnaceLabel(d.calculationType)})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="deviceIds"
            label="Привязанные датчики"
            rules={[{ required: true, message: 'Выберите хотя бы один датчик!' }]}
            tooltip="Отметьте датчики, принадлежащие выбранному типу печи, показания которых будут объединяться при едином расчёте."
          >
            {selectedGroupFurnaceType === undefined || selectedGroupFurnaceType === null ? (
              <Alert 
                type="info" 
                message="Сначала выберите тип промышленной печи выше, чтобы отобразить датчики этой печи." 
                showIcon 
              />
            ) : availableGroupDevices.length === 0 ? (
              <Alert 
                type="warning" 
                message={`У вас пока нет зарегистрированных датчиков для установки "${getFurnaceLabel(selectedGroupFurnaceType)}". Сначала зарегистрируйте датчик для этой печи.`} 
                showIcon 
              />
            ) : (
              <Checkbox.Group style={{ width: '100%' }}>
                <Row gutter={[16, 12]}>
                  {availableGroupDevices.map(d => (
                    <Col span={12} key={d.id}>
                      <Checkbox value={d.id}>
                        <Space>
                          <Tag color="purple">{getSensorLabel(d.sensorType)}</Tag>
                          <span>{d.name}</span>
                        </Space>
                      </Checkbox>
                    </Col>
                  ))}
                </Row>
              </Checkbox.Group>
            )}
          </Form.Item>

          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: 24 }}>
            <Space>
              <Button onClick={() => setCreateGroupModalOpen(false)}>Отмена</Button>
              <Button type="primary" htmlType="submit" loading={isSubmittingGroup}>
                Создать группу
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Group History Log Modal */}
      <Modal
        title={<span><HistoryOutlined /> История расчётов группы — {groupHistoryModalGroup?.name}</span>}
        open={!!groupHistoryModalGroup}
        onCancel={() => setGroupHistoryModalGroup(null)}
        footer={[<Button key="close" type="primary" onClick={() => setGroupHistoryModalGroup(null)}>Закрыть</Button>]}
        width={750}
      >
        <div style={{ marginTop: 16 }}>
          <Table 
            dataSource={groupHistoryLogs}
            loading={groupHistoryLoading}
            rowKey="id"
            pagination={{ pageSize: 5 }}
            columns={[
              {
                title: 'Время расчёта',
                dataIndex: 'timestamp',
                key: 'timestamp',
                render: (t) => new Date(t).toLocaleString('ru-RU')
              },
              {
                title: 'Статус',
                dataIndex: 'status',
                key: 'status',
                render: (status) => getStatusTag(status)
              },
              {
                title: 'КПД группы (η)',
                key: 'efficiency',
                render: (_, record) => record.efficiency != null ? (
                  <Tag color="green" style={{ fontSize: 14, padding: '2px 10px' }}>
                    <DashboardOutlined /> {record.efficiency.toFixed(2)}%
                  </Tag>
                ) : <Text type="secondary">—</Text>
              },
              {
                title: 'Действия',
                key: 'actions',
                render: (_, record) => record.resultJson ? (
                  <Button 
                    size="small" 
                    type="primary" 
                    ghost 
                    icon={<EyeOutlined />}
                    onClick={() => {
                      setResultLog({ ...record, calculationType: groupHistoryModalGroup.calculationType, groupName: groupHistoryModalGroup.name });
                      setGroupHistoryModalGroup(null);
                    }}
                  >
                    Результат
                  </Button>
                ) : null
              }
            ]}
          />
        </div>
      </Modal>
    </div>
  );
}
