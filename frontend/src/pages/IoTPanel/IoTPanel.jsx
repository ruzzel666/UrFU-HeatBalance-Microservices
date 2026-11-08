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
  Empty,
  Segmented,
  Badge,
  Slider,
  Divider,
} from 'antd';
import {
  ApiOutlined,
  CopyOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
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
  ArrowLeftOutlined,
  EditOutlined,
  FireOutlined,
  WarningOutlined,
  CheckOutlined,
  CompassOutlined,
} from '@ant-design/icons';
import { 
  getDevices, 
  createDevice, 
  updateDevice,
  deleteDevice, 
  getTelemetryLogs, 
  sendTelemetry,
  getDeviceGroups,
  createDeviceGroup,
  updateDeviceGroup,
  deleteDeviceGroup,
  calculateGroupTelemetry,
  getGroupHistory
} from '../../api/iotApi';
import { getDatasets } from '../../api/datasetApi';
import ExportAllCalculationsButton from '../../components/ExportAllCalculationsButton';
import ResultsView from '../ChamberFurnace/ResultsView';
import ConveyorResultsView from '../ConveyorFurnace/ConveyorResultsView';
import ElectricResultsView from '../ElectricFurnace/ElectricResultsView';
import DrumDryerResultsView from '../DrumDryer/DrumDryerResultsView';
import ThermalMap from '../../components/ThermalMap/ThermalMap';
import {
  FURNACE_SENSOR_LAYOUTS,
  getFurnaceSensorLayout,
  mapDevicesToSensors,
  generatePerturbedSensors,
} from './furnaceSensorLayouts';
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
  {
    id: 10,
    name: 'Датчик теплового потока',
    icon: '🔥',
    description: 'Измеряет тепловой поток через ограждения печи (стенки, свод, двери)',
    fields: [
      { key: 'wallsHtc', label: 'Коэффициент теплоотдачи стенок', unit: 'Вт/(м²·°С)', defaultValue: 8.5, step: 0.1 },
      { key: 'wallsTempDiff', label: 'Перепад температуры на стенках', unit: '°C', defaultValue: 40 },
      { key: 'vaultHtc', label: 'Коэффициент теплоотдачи свода', unit: 'Вт/(м²·°С)', defaultValue: 9.0, step: 0.1 },
      { key: 'vaultTempDiff', label: 'Перепад температуры на своде', unit: '°C', defaultValue: 35 },
    ]
  },
  {
    id: 11,
    name: 'Датчик расхода воды',
    icon: '🚰',
    description: 'Измеряет расход и температуру охлаждающей воды',
    fields: [
      { key: 'coolingWaterFlow', label: 'Расход охлаждающей воды', unit: 'м³/ч', defaultValue: 2.5, step: 0.1 },
      { key: 'waterInletTemp', label: 'Температура воды на входе', unit: '°C', defaultValue: 15 },
      { key: 'waterOutletTemp', label: 'Температура воды на выходе', unit: '°C', defaultValue: 45 },
    ]
  },
  {
    id: 12,
    name: 'Датчик толщины футеровки',
    icon: '🧱',
    description: 'Измеряет толщину и характеристики огнеупорной кладки',
    fields: [
      { key: 'brickThickness', label: 'Толщина кирпичной кладки', unit: 'м', defaultValue: 0.12, step: 0.01 },
      { key: 'backfillThickness', label: 'Толщина засыпки', unit: 'м', defaultValue: 0.08, step: 0.01 },
      { key: 'doorThickness', label: 'Толщина двери', unit: 'м', defaultValue: 0.04, step: 0.01 },
    ]
  },
  {
    id: 13,
    name: 'Пирометр (ИК-датчик)',
    icon: '🎯',
    description: 'Бесконтактное ИК-измерение температуры поверхностей печи',
    fields: [
      { key: 'outerWallTemp', label: 'Температура наружной стенки', unit: '°C', defaultValue: 60 },
      { key: 'outerVaultTemp', label: 'Температура наружного свода', unit: '°C', defaultValue: 55 },
      { key: 'outerDoorTemp', label: 'Температура наружной двери', unit: '°C', defaultValue: 65 },
    ]
  },
  {
    id: 14,
    name: 'Датчик расхода воздуха',
    icon: '🌬️',
    description: 'Измеряет расход и температуру вентиляционного воздуха',
    fields: [
      { key: 'airFlowRate', label: 'Расход вентиляционного воздуха', unit: 'м³/ч', defaultValue: 500 },
      { key: 'inletAirTemp', label: 'Температура входящего воздуха', unit: '°C', defaultValue: 20 },
      { key: 'outletAirTemp', label: 'Температура уходящего воздуха', unit: '°C', defaultValue: 130 },
      { key: 'airHeatCapacity', label: 'Теплоёмкость воздуха', unit: 'кДж/(м³·°С)', defaultValue: 1.32, step: 0.01 },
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

  // Edit Device Modal State
  const [editDeviceModalOpen, setEditDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [editDeviceForm] = Form.useForm();
  const [isEditingDevice, setIsEditingDevice] = useState(false);
  const selectedEditDeviceFurnaceType = Form.useWatch('calculationType', editDeviceForm);
  const filteredEditDeviceDatasets = selectedEditDeviceFurnaceType !== undefined && selectedEditDeviceFurnaceType !== null
    ? datasets.filter(d => Number(d.calculationType) === Number(selectedEditDeviceFurnaceType))
    : datasets;

  // Edit Group Modal State
  const [editGroupModalOpen, setEditGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [editGroupForm] = Form.useForm();
  const [isEditingGroup, setIsEditingGroup] = useState(false);
  const selectedEditGroupFurnaceType = Form.useWatch('calculationType', editGroupForm);
  const filteredEditGroupDatasets = selectedEditGroupFurnaceType !== undefined && selectedEditGroupFurnaceType !== null
    ? datasets.filter(d => Number(d.calculationType) === Number(selectedEditGroupFurnaceType))
    : datasets;
  const availableEditGroupDevices = selectedEditGroupFurnaceType !== undefined && selectedEditGroupFurnaceType !== null
    ? devices.filter(d => Number(d.calculationType) === Number(selectedEditGroupFurnaceType))
    : [];

  // Group History Modal State
  const [groupHistoryModalGroup, setGroupHistoryModalGroup] = useState(null);
  const [groupHistoryLogs, setGroupHistoryLogs] = useState([]);
  const [groupHistoryLoading, setGroupHistoryLoading] = useState(false);

  // Efficiency Monitoring State
  const [monitoringType, setMonitoringType] = useState('group'); // 'group' | 'device'
  const [selectedMonitoringTargetId, setSelectedMonitoringTargetId] = useState(null);
  const [monitoringLogs, setMonitoringLogs] = useState([]);
  const [monitoringLoading, setMonitoringLoading] = useState(false);

  // Auto-select initial target when opening monitoring tab or switching type
  useEffect(() => {
    if (activeTab === 'monitoring') {
      if (monitoringType === 'group' && groups.length > 0) {
        if (!selectedMonitoringTargetId || !groups.some(g => g.id === selectedMonitoringTargetId)) {
          setSelectedMonitoringTargetId(groups[0].id);
        }
      } else if (monitoringType === 'device' && devices.length > 0) {
        if (!selectedMonitoringTargetId || !devices.some(d => d.id === selectedMonitoringTargetId)) {
          setSelectedMonitoringTargetId(devices[0].id);
        }
      }
    }
  }, [activeTab, monitoringType, groups, devices]);

  // Load telemetry/history logs for monitoring
  const fetchMonitoringData = async (type, targetId) => {
    if (!targetId) {
      setMonitoringLogs([]);
      return;
    }
    setMonitoringLoading(true);
    try {
      if (type === 'group') {
        const history = await getGroupHistory(targetId);
        const targetGroup = groups.find(g => g.id === targetId);
        const parsed = (history || []).map(log => {
          let eff = log.efficiency;
          if (eff === null || eff === undefined) {
            const res = parseResultSummary(log.resultJson);
            if (res) eff = res.efficiency ?? res.eta ?? res.totalEfficiency;
          }
          if (eff !== null && eff !== undefined && eff <= 1.0 && eff > 0) {
            eff = eff * 100;
          }
          return {
            ...log,
            efficiencyValue: eff,
            calculationType: targetGroup?.calculationType ?? 1,
            targetName: targetGroup?.name ?? 'Группа'
          };
        }).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        setMonitoringLogs(parsed);
      } else {
        const logs = await getTelemetryLogs(targetId);
        const targetDevice = devices.find(d => d.id === targetId);
        const parsed = (logs || []).map(log => {
          let eff = null;
          const res = parseResultSummary(log.resultJson);
          if (res) {
            eff = res.efficiency ?? res.eta ?? res.totalEfficiency;
          }
          if (eff !== null && eff !== undefined && eff <= 1.0 && eff > 0) {
            eff = eff * 100;
          }
          return {
            ...log,
            efficiencyValue: eff,
            calculationType: targetDevice?.calculationType ?? 1,
            targetName: targetDevice?.name ?? 'Устройство'
          };
        }).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        setMonitoringLogs(parsed);
      }
    } catch (e) {
      console.error(e);
      setMonitoringLogs([]);
    } finally {
      setMonitoringLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'monitoring' && selectedMonitoringTargetId) {
      fetchMonitoringData(monitoringType, selectedMonitoringTargetId);
    }
  }, [activeTab, monitoringType, selectedMonitoringTargetId]);

  // ===== Состояние вкладки «Тепловое поле (Live)» =====
  const [thermalTarget, setThermalTarget] = useState('demo_2'); // ID группы или 'demo_1'..'demo_4'
  const [isLiveStreaming, setIsLiveStreaming] = useState(true);
  const [liveSensors, setLiveSensors] = useState([]);
  const [activeSensorId, setActiveSensorId] = useState(null);
  const [selectedSensorModal, setSelectedSensorModal] = useState(null);
  const [testSensorValue, setTestSensorValue] = useState(null);

  // Автоматический выбор первой группы при загрузке данных
  useEffect(() => {
    if (groups.length > 0 && thermalTarget === 'demo_2') {
      setThermalTarget(groups[0].id);
    }
  }, [groups]);

  // Определение текущей активной конфигурации печи и группы
  const currentThermalGroup = groups.find(g => g.id === thermalTarget) || null;
  const currentThermalCalcType = currentThermalGroup
    ? Number(currentThermalGroup.calculationType)
    : Number(String(thermalTarget).startsWith('demo_') ? String(thermalTarget).replace('demo_', '') : 2);

  const currentThermalLayout = getFurnaceSensorLayout(currentThermalCalcType);

  // Синхронизация контрольных точек при смене агрегата или поступлении телеметрии
  useEffect(() => {
    const relevantDevices = currentThermalGroup
      ? devices.filter(d => currentThermalGroup.deviceIds?.includes(d.id))
      : devices.filter(d => Number(d.calculationType) === Number(currentThermalCalcType));

    const mapped = mapDevicesToSensors(currentThermalCalcType, relevantDevices, telemetryLogs);
    setLiveSensors(mapped);
  }, [thermalTarget, currentThermalGroup, currentThermalCalcType, devices, telemetryLogs]);

  // Фоновый цикл поступления микроколебаний телеметрии (Live поток) с паузой при неактивной вкладке
  useEffect(() => {
    if (activeTab !== 'thermal-field' || !isLiveStreaming) return;

    let interval = null;

    const startInterval = () => {
      if (!interval && !document.hidden) {
        interval = setInterval(() => {
          if (!document.hidden) {
            setLiveSensors((prev) => generatePerturbedSensors(prev));
          }
        }, 3500);
      }
    };

    const stopInterval = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopInterval();
      } else {
        startInterval();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    startInterval();

    return () => {
      stopInterval();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeTab, isLiveStreaming]);

  // Обработчики симуляции SCADA
  const handleSimulatePulse = () => {
    setLiveSensors(prev => generatePerturbedSensors(prev));
    message.success('Телеметрический импульс зафиксирован! Карта температур пересчитана.');
  };

  const handleSimulateAnomaly = () => {
    setLiveSensors(prev => prev.map(s => {
      const sid = (s.id || '').toLowerCase();
      if (sid.includes('vault') || sid.includes('firing') || sid.includes('heater') || sid.includes('inlet')) {
        return { ...s, value: Math.round(s.maxNormal * 1.22), status: 'alert' };
      }
      if (sid.includes('casing') || sid.includes('shell')) {
        return { ...s, value: Math.round(s.maxNormal * 1.3), status: 'alert' };
      }
      return s;
    }));
    message.warning('Смоделирована технологическая аномалия: превышение предельной температуры свода и кожуха!');
  };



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

  const handleOpenEditDevice = (device) => {
    setEditingDevice(device);
    setEditDeviceModalOpen(true);
    setTimeout(() => editDeviceForm.setFieldsValue({
      name: device.name,
      calculationType: device.calculationType,
      sensorType: device.sensorType,
      datasetId: device.datasetId
    }), 0);
  };

  const handleEditDevice = async (values) => {
    if (!editingDevice) return;
    setIsEditingDevice(true);
    try {
      await updateDevice(editingDevice.id, {
        name: values.name,
        datasetId: values.datasetId,
        sensorType: values.sensorType
      });
      message.success(`Устройство "${values.name}" обновлено!`);
      setEditDeviceModalOpen(false);
      editDeviceForm.resetFields();
      setEditingDevice(null);
      loadDevices();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при обновлении устройства: ' + (e.response?.data || e.message));
    } finally {
      setIsEditingDevice(false);
    }
  };

  const handleOpenEditGroup = (group) => {
    setEditingGroup(group);
    setEditGroupModalOpen(true);
    setTimeout(() => editGroupForm.setFieldsValue({
      name: group.name,
      calculationType: group.calculationType,
      datasetId: group.datasetId,
      deviceIds: group.deviceIds || []
    }), 0);
  };

  const handleEditGroup = async (values) => {
    if (!editingGroup) return;
    setIsEditingGroup(true);
    try {
      await updateDeviceGroup(editingGroup.id, {
        name: values.name,
        datasetId: values.datasetId,
        deviceIds: values.deviceIds
      });
      message.success(`Группа "${values.name}" обновлена!`);
      setEditGroupModalOpen(false);
      editGroupForm.resetFields();
      setEditingGroup(null);
      loadGroups();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при обновлении группы: ' + (e.response?.data || e.message));
    } finally {
      setIsEditingGroup(false);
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
        const effPct = (resultLog.efficiency || 0) <= 1.0 ? (resultLog.efficiency || 0) * 100 : (resultLog.efficiency || 0);
        message.success(`Расчёт группы "${group.name}" выполнен! КПД: ${effPct.toFixed(2)}%`);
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
      width: 160,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="История телеметрии">
            <Button 
              type="default"
              size="small"
              icon={<HistoryOutlined />}
              onClick={() => {
                setExpandedDeviceLogs(record.id);
                loadTelemetry(record.id);
                setActiveTab('telemetry');
              }}
            />
          </Tooltip>
          <Tooltip title="Отправить данные с датчика">
            <Button
              type="primary"
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => handleOpenSendModal(record)}
            />
          </Tooltip>
          <Tooltip title="Изменить устройство">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleOpenEditDevice(record)}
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
      width: 130,
      render: (_, record) => (
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <Tooltip title="Выполнить единый расчёт КПД установки по актуальным показаниям всех привязанных датчиков">
            <Button
              type="primary"
              size="small"
              icon={<ThunderboltOutlined />}
              loading={calculatingGroupId === record.id}
              onClick={() => handleCalculateGroup(record)}
              block
            >
              Расчёт
            </Button>
          </Tooltip>
          <Space size={4}>
            <Tooltip title="История расчётов группы">
              <Button
                size="small"
                icon={<HistoryOutlined />}
                onClick={() => handleOpenGroupHistory(record)}
              />
            </Tooltip>
            <Tooltip title="Изменить группу">
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => handleOpenEditGroup(record)}
              />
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

  const getParsedInputData = (log) => {
    if (!log || !log.inputJson) return null;
    try {
      return typeof log.inputJson === 'string' ? JSON.parse(log.inputJson) : log.inputJson;
    } catch (e) {
      console.error('Failed to parse inputJson:', e);
      return null;
    }
  };

  if (resultLog) {
    const data = getParsedResultData(resultLog);
    const inputData = getParsedInputData(resultLog);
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
                Дата расчёта: {resultLog.timestamp ? new Date(resultLog.timestamp).toLocaleString('ru-RU') : '—'}
              </Tag>
            </Col>
          </Row>
        </Card>

        {data ? (
          calcType === 1 ? (
            <ConveyorResultsView data={data} inputData={inputData} onBack={() => setResultLog(null)} />
          ) : calcType === 2 ? (
            <ResultsView data={data} inputData={inputData} onBack={() => setResultLog(null)} />
          ) : calcType === 3 ? (
            <ElectricResultsView data={data} inputData={inputData} onBack={() => setResultLog(null)} />
          ) : calcType === 4 ? (
            <DrumDryerResultsView data={data} inputData={inputData} onBack={() => setResultLog(null)} />
          ) : (
            <ResultsView data={data} inputData={inputData} onBack={() => setResultLog(null)} />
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
          <Title level={2} className="iot-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span><ApiOutlined /> Панель управления IoT</span>
            <Tag color="gold" style={{ fontSize: 12, lineHeight: '20px', padding: '0 8px', borderRadius: 6, margin: 0, fontWeight: 600, border: 'none' }}>
              бета
            </Tag>
          </Title>
          <Paragraph className="iot-subtitle">
            Интеграция промышленных контроллеров и сбор телеметрии с датчиков печей в реальном времени.
          </Paragraph>
        </div>
        <Space wrap>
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
          <ExportAllCalculationsButton
            scope="iot"
            data={monitoringLogs}
            buttonText="Выгрузить расчёты IoT"
            type="default"
            id="btn-export-iot-header"
          />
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
                  <div>
                    <Title level={4} style={{ margin: 0 }}><LineChartOutlined /> Мониторинг энергетического КПД (η)</Title>
                    <Text type="secondary">Анализ динамики энергоэффективности оборудования по данным телеметрии</Text>
                  </div>
                  <Space flexWrap="wrap">
                    <Segmented
                      options={[
                        { label: 'Группы (Установки)', value: 'group', icon: <ClusterOutlined /> },
                        { label: 'Отдельные датчики', value: 'device', icon: <ApiOutlined /> }
                      ]}
                      value={monitoringType}
                      onChange={(val) => {
                        setMonitoringType(val);
                        setSelectedMonitoringTargetId(null);
                      }}
                    />
                    <Select
                      style={{ width: 280 }}
                      placeholder={monitoringType === 'group' ? "Выберите группу..." : "Выберите датчик..."}
                      value={selectedMonitoringTargetId}
                      onChange={setSelectedMonitoringTargetId}
                      options={
                        monitoringType === 'group'
                          ? groups.map(g => ({ label: `${g.name} (${getFurnaceLabel(g.calculationType)})`, value: g.id }))
                          : devices.map(d => ({ label: `${d.name} (${getSensorLabel(d.sensorType)})`, value: d.id }))
                      }
                    />
                    <Button 
                      icon={<ReloadOutlined />} 
                      onClick={() => fetchMonitoringData(monitoringType, selectedMonitoringTargetId)}
                      loading={monitoringLoading}
                    />
                  </Space>
                </div>

                {/* KPI Metrics Summary Row */}
                {(() => {
                  const validEffs = monitoringLogs
                    .map(l => l.efficiencyValue)
                    .filter(val => val !== null && val !== undefined && !isNaN(val));

                  const latest = validEffs.length > 0 ? validEffs[validEffs.length - 1] : null;
                  const avg = validEffs.length > 0 ? (validEffs.reduce((a, b) => a + b, 0) / validEffs.length) : null;
                  const min = validEffs.length > 0 ? Math.min(...validEffs) : null;
                  const max = validEffs.length > 0 ? Math.max(...validEffs) : null;

                  const getEffColor = (val) => {
                    if (val === null) return 'default';
                    if (val >= 80) return '#52c41a';
                    if (val >= 60) return '#fa8c16';
                    return '#f5222d';
                  };

                  return (
                    <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                      <Col xs={12} sm={6}>
                        <Card size="small" style={{ background: 'rgba(15, 23, 42, 0.4)', borderRadius: 8, borderColor: 'rgba(255,255,255,0.08)' }}>
                          <Statistic 
                            title="Текущий КПД (η)" 
                            value={latest !== null ? latest.toFixed(2) : '—'} 
                            suffix="%" 
                            valueStyle={{ color: getEffColor(latest), fontWeight: 700 }}
                            prefix={<DashboardOutlined />}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Card size="small" style={{ background: 'rgba(15, 23, 42, 0.4)', borderRadius: 8, borderColor: 'rgba(255,255,255,0.08)' }}>
                          <Statistic 
                            title="Средний КПД" 
                            value={avg !== null ? avg.toFixed(2) : '—'} 
                            suffix="%" 
                            valueStyle={{ color: getEffColor(avg) }}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Card size="small" style={{ background: 'rgba(15, 23, 42, 0.4)', borderRadius: 8, borderColor: 'rgba(255,255,255,0.08)' }}>
                          <Statistic 
                            title="Диапазон Min ... Max" 
                            value={min !== null && max !== null ? `${min.toFixed(1)}% ... ${max.toFixed(1)}%` : '—'} 
                            valueStyle={{ fontSize: 16, marginTop: 4 }}
                          />
                        </Card>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Card size="small" style={{ background: 'rgba(15, 23, 42, 0.4)', borderRadius: 8, borderColor: 'rgba(255,255,255,0.08)' }}>
                          <Statistic 
                            title="Всего расчётов" 
                            value={monitoringLogs.length} 
                            prefix={<HistoryOutlined />}
                          />
                        </Card>
                      </Col>
                    </Row>
                  );
                })()}

                {/* SVG Line Chart for Real Monitoring Data */}
                {(() => {
                  const chartLogs = monitoringLogs.filter(l => l.efficiencyValue !== null && l.efficiencyValue !== undefined && !isNaN(l.efficiencyValue));

                  if (chartLogs.length === 0) {
                    return (
                      <Card style={{ background: 'rgba(15, 23, 42, 0.3)', textAlign: 'center', padding: '30px 0', borderRadius: 8, borderColor: 'rgba(255,255,255,0.08)' }}>
                        <Empty 
                          description={
                            <span>
                              Нет зафиксированных расчётов КПД для данного объекта.<br />
                              <Text type="secondary" style={{ fontSize: 13 }}>
                                Отправьте телеметрию или выполните расчёт группы, чтобы сформировать график динамики КПД.
                              </Text>
                            </span>
                          } 
                        />
                      </Card>
                    );
                  }

                  const effs = chartLogs.map(l => l.efficiencyValue);
                  const minE = Math.max(0, Math.floor(Math.min(...effs) - 5));
                  const maxE = Math.min(100, Math.ceil(Math.max(...effs) + 5));
                  const rangeE = maxE - minE || 1;

                  const chartWidth = 650;
                  const chartHeight = 160;
                  const padLeft = 45;
                  const padRight = 20;
                  const padTop = 20;
                  const padBottom = 30;
                  const drawW = chartWidth - padLeft - padRight;
                  const drawH = chartHeight - padTop - padBottom;

                  const points = chartLogs.map((log, index) => {
                    const x = chartLogs.length > 1
                      ? padLeft + (index / (chartLogs.length - 1)) * drawW
                      : padLeft + drawW / 2;
                    const y = padTop + drawH - ((log.efficiencyValue - minE) / rangeE) * drawH;
                    return { x, y, log };
                  });

                  let pathD = '';
                  let areaD = '';

                  if (points.length === 1) {
                    pathD = `M ${padLeft} ${points[0].y} L ${chartWidth - padRight} ${points[0].y}`;
                    areaD = `M ${padLeft} ${points[0].y} L ${chartWidth - padRight} ${points[0].y} L ${chartWidth - padRight} ${padTop + drawH} L ${padLeft} ${padTop + drawH} Z`;
                  } else {
                    pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
                    areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + drawH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + drawH).toFixed(1)} Z`;
                  }

                  return (
                    <div className="iot-chart-wrapper" style={{ maxWidth: '100%' }}>
                      <div className="iot-chart-header">
                        <Text strong>График динамики КПД</Text>
                        <Tag color="cyan">Зафиксировано точек: {chartLogs.length}</Tag>
                      </div>

                      <svg className="iot-svg-chart" viewBox={`0 0 ${chartWidth} ${chartHeight}`} style={{ overflow: 'visible' }}>
                        <defs>
                          <linearGradient id="realChartGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#1890ff" stopOpacity="0.4" />
                            <stop offset="100%" stopColor="#1890ff" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        {/* Y Grid lines and labels */}
                        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                          const val = (maxE - ratio * rangeE).toFixed(0);
                          const yPos = padTop + ratio * drawH;
                          return (
                            <g key={idx}>
                              <line 
                                x1={padLeft} 
                                y1={yPos} 
                                x2={chartWidth - padRight} 
                                y2={yPos} 
                                stroke="rgba(255,255,255,0.06)" 
                                strokeDasharray="3 3"
                              />
                              <text 
                                x={padLeft - 8} 
                                y={yPos + 4} 
                                fill="rgba(255,255,255,0.45)" 
                                fontSize="10" 
                                textAnchor="end"
                              >
                                {val}%
                              </text>
                            </g>
                          );
                        })}

                        {/* Area path */}
                        <path d={areaD} fill="url(#realChartGrad)" />

                        {/* Line path */}
                        <path 
                          d={pathD} 
                          fill="none" 
                          stroke="#1890ff" 
                          strokeWidth="3" 
                          strokeLinecap="round" 
                          strokeLinejoin="round" 
                        />

                        {/* Interactive Data Dots with Tooltip */}
                        {points.map((p, idx) => (
                          <g key={idx}>
                            <Tooltip
                              title={
                                <div>
                                  <div><strong>Время:</strong> {new Date(p.log.timestamp).toLocaleString('ru-RU')}</div>
                                  <div><strong>КПД (η):</strong> <span style={{ color: '#52c41a', fontWeight: 'bold' }}>{p.log.efficiencyValue.toFixed(2)}%</span></div>
                                </div>
                              }
                            >
                              <circle 
                                cx={p.x} 
                                cy={p.y} 
                                r="5" 
                                fill="#1890ff" 
                                stroke="#ffffff" 
                                strokeWidth="2" 
                                style={{ cursor: 'pointer' }}
                              />
                            </Tooltip>
                          </g>
                        ))}
                      </svg>

                      {/* X-axis time labels */}
                      <div className="iot-chart-labels" style={{ paddingLeft: padLeft, paddingRight: padRight }}>
                        {points.length > 0 && <span>{new Date(points[0].log.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span>}
                        {points.length > 2 && <span>{new Date(points[Math.floor(points.length / 2)].log.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span>}
                        {points.length > 1 && <span>{new Date(points[points.length - 1].log.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span>}
                      </div>
                    </div>
                  );
                })()}

                {/* History Table */}
                <div style={{ marginTop: 28 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                    <Title level={5} style={{ margin: 0 }}>Журнал расчётов оборудования</Title>
                    <ExportAllCalculationsButton
                      scope="iot"
                      data={monitoringLogs}
                      buttonText="Выгрузить расчёты IoT"
                      type="primary"
                      size="middle"
                      id="btn-export-iot-monitoring"
                    />
                  </div>
                  <Table
                    dataSource={monitoringLogs}
                    loading={monitoringLoading}
                    rowKey="id"
                    pagination={{
                      pageSize: 25,
                      showSizeChanger: true,
                      pageSizeOptions: ['10', '25', '50', '100'],
                      showTotal: (total, range) => `${range[0]}-${range[1]} из ${total} расчётов`,
                    }}
                    scroll={{ x: 'max-content' }}
                    columns={[
                      {
                        title: 'Время расчёта',
                        dataIndex: 'timestamp',
                        key: 'timestamp',
                        render: (t) => new Date(t).toLocaleString('ru-RU')
                      },
                      {
                        title: 'Объект',
                        key: 'targetName',
                        render: (_, record) => <Text strong>{record.targetName}</Text>
                      },
                      {
                        title: 'Статус',
                        dataIndex: 'status',
                        key: 'status',
                        width: 120,
                        render: (s) => getStatusTag(s)
                      },
                      {
                        title: 'Энергетический КПД (η)',
                        key: 'efficiency',
                        render: (_, record) => record.efficiencyValue !== null && record.efficiencyValue !== undefined ? (
                          <Tag color="green" style={{ fontSize: 13, padding: '2px 8px' }}>
                            <DashboardOutlined /> {record.efficiencyValue.toFixed(2)}%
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
                            onClick={() => setResultLog({
                              ...record,
                              calculationType: record.calculationType,
                              groupName: record.targetName
                            })}
                          >
                            Просмотреть баланс
                          </Button>
                        ) : null
                      }
                    ]}
                  />
                </div>
              </Card>
            )
          },
          {
            key: 'thermal-field',
            label: '🗺️ Тепловое поле (Live)',
            children: (
              <Card className="iot-card">
                {/* Header Toolbar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
                  <div>
                    <Title level={4} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>🗺️ Тепловое поле установки (Live SCADA)</span>
                      <Tag color="cyan">МНК &amp; Фурье</Tag>
                      {isLiveStreaming && (
                        <Badge status="processing" text={<span style={{ color: '#52c41a', fontWeight: 600 }}>Live поток</span>} />
                      )}
                    </Title>
                    <Text type="secondary">
                      Физическое размещение датчиков и пространственный температурный градиент для выбранного агрегата
                    </Text>
                  </div>

                  <Space wrap>
                    <Text strong>Агрегат:</Text>
                    <Select
                      style={{ minWidth: 320 }}
                      value={thermalTarget}
                      onChange={setThermalTarget}
                      options={[
                        ...(groups.length > 0 ? [{
                          label: 'Подключенные группы (Установки)',
                          options: groups.map(g => ({
                            label: `${g.name} (${getFurnaceLabel(g.calculationType)})`,
                            value: g.id,
                          }))
                        }] : []),
                        {
                          label: 'Технологические схемы (Демо)',
                          options: [
                            { label: '🏛️ Камерная печь периодического действия (Демо)', value: 'demo_2' },
                            { label: '⛓️ Конвейерная сушильная печь (Демо)', value: 'demo_1' },
                            { label: '⚡ Электрическая печь сопротивления (Демо)', value: 'demo_3' },
                            { label: '🔄 Промышленный сушильный барабан (Демо)', value: 'demo_4' },
                          ]
                        }
                      ]}
                    />

                    <Tooltip title={isLiveStreaming ? "Приостановить поступление микроколебаний телеметрии" : "Возобновить Live-поток телеметрии"}>
                      <Button
                        type={isLiveStreaming ? "default" : "primary"}
                        icon={isLiveStreaming ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                        onClick={() => setIsLiveStreaming(!isLiveStreaming)}
                      >
                        {isLiveStreaming ? "Пауза" : "Запустить поток"}
                      </Button>
                    </Tooltip>

                    <Tooltip title="Смоделировать мгновенное поступление новой порции телеметрии">
                      <Button
                        icon={<ReloadOutlined />}
                        onClick={handleSimulatePulse}
                      >
                        Импульс
                      </Button>
                    </Tooltip>

                    <Tooltip title="Смоделировать нештатный перегрев для проверки предупреждающей индикации">
                      <Button
                        danger
                        icon={<FireOutlined />}
                        onClick={handleSimulateAnomaly}
                      >
                        Аномалия
                      </Button>
                    </Tooltip>

                    {currentThermalGroup && (
                      <Tooltip title="Выполнить единый экспресс-расчёт теплового баланса установки по текущим показаниям датчиков">
                        <Button
                          type="primary"
                          icon={<ThunderboltOutlined />}
                          loading={calculatingGroupId === currentThermalGroup.id}
                          onClick={() => handleCalculateGroup(currentThermalGroup)}
                        >
                          Расчёт баланса
                        </Button>
                      </Tooltip>
                    )}
                  </Space>
                </div>

                {/* Sub-header with furnace layout info and statistics */}
                <div style={{
                  background: 'rgba(15, 23, 42, 0.45)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: 10,
                  padding: '12px 16px',
                  marginBottom: 20,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12
                }}>
                  <Space wrap size="middle">
                    <Text strong style={{ fontSize: 14 }}>
                      <span style={{ marginRight: 6 }}>{currentThermalLayout.icon}</span>
                      {currentThermalLayout.name}
                    </Text>
                    <Tag color="blue">{currentThermalLayout.sensors.length} контрольных точек</Tag>
                    <Tag color="geekblue">
                      {liveSensors.filter(s => s.device).length} приборов привязано
                    </Tag>
                    {liveSensors.some(s => s.status === 'alert') && (
                      <Tag color="red" icon={<ExclamationCircleOutlined />}>Есть зоны перегрева!</Tag>
                    )}
                    {liveSensors.some(s => s.status === 'warning') && !liveSensors.some(s => s.status === 'alert') && (
                      <Tag color="orange" icon={<WarningOutlined />}>Внимание к температурному режиму</Tag>
                    )}
                    {!liveSensors.some(s => s.status === 'alert' || s.status === 'warning') && (
                      <Tag color="green" icon={<CheckCircleOutlined />}>Все датчики в норме</Tag>
                    )}
                  </Space>

                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Кликните по любой контрольной точке на карте или в списке для просмотра параметров
                  </Text>
                </div>

                {/* Main ThermalMap Canvas */}
                <div style={{ marginBottom: 24 }}>
                  <ThermalMap
                    furnaceType={currentThermalLayout.furnaceType}
                    sensors={liveSensors}
                    activeSensorId={activeSensorId}
                    onSelectSensor={(sensor) => {
                      setActiveSensorId(sensor.id);
                      setSelectedSensorModal(sensor);
                      setTestSensorValue(sensor.value);
                    }}
                  />
                </div>

                {/* Sensor Placement Cards Grid */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <Title level={5} style={{ margin: 0 }}>
                      📋 Карта размещения контрольно-измерительных приборов ({currentThermalLayout.sensors.length} точек)
                    </Title>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Точки спроектированы в соответствии с теплотехнической архитектурой данного агрегата
                    </Text>
                  </div>

                  <Row gutter={[16, 16]}>
                    {liveSensors.map((sensor) => {
                      const isSelected = activeSensorId === sensor.id;
                      const statusColor = sensor.status === 'alert' ? '#ef4444' : sensor.status === 'warning' ? '#f59e0b' : '#10b981';

                      return (
                        <Col xs={24} sm={12} lg={8} key={sensor.id}>
                          <div
                            className={`iot-sensor-card ${isSelected ? 'active' : ''}`}
                            onClick={() => {
                              setActiveSensorId(sensor.id);
                              setSelectedSensorModal(sensor);
                              setTestSensorValue(sensor.value);
                            }}
                            style={{
                              border: isSelected ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.08)',
                              background: isSelected ? 'rgba(30, 41, 59, 0.85)' : 'rgba(15, 23, 42, 0.45)',
                              borderRadius: 10,
                              padding: '14px 16px',
                              cursor: 'pointer',
                              transition: 'all 0.25s ease',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              minHeight: 140,
                              boxShadow: isSelected ? '0 0 16px rgba(56, 189, 248, 0.2)' : 'none'
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                                <Space size={6}>
                                  <span style={{ fontSize: 18 }}>{sensor.icon}</span>
                                  <Text strong style={{ fontSize: 14 }}>{sensor.shortName}</Text>
                                </Space>
                                <Tag
                                  color={sensor.status === 'alert' ? 'error' : sensor.status === 'warning' ? 'warning' : 'success'}
                                  style={{ margin: 0, fontSize: 11 }}
                                >
                                  {sensor.status === 'alert' ? 'Авария' : sensor.status === 'warning' ? 'Внимание' : 'Норма'}
                                </Tag>
                              </div>

                              <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
                                📍 {sensor.zone}
                              </Text>

                              <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.3, marginBottom: 10 }}>
                                {sensor.role}
                              </div>
                            </div>

                            <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div>
                                <span style={{ fontSize: 18, fontWeight: 700, color: statusColor }}>
                                  {sensor.value} {sensor.unit}
                                </span>
                                <span style={{ fontSize: 10, color: '#64748b', marginLeft: 6 }}>
                                  (Норма: {sensor.minNormal}–{sensor.maxNormal})
                                </span>
                              </div>

                              {sensor.device ? (
                                <Tooltip title={`Привязан прибор "${sensor.device.name}"`}>
                                  <Tag color="cyan" style={{ margin: 0, fontSize: 10 }}>
                                    <ApiOutlined /> {sensor.device.name.slice(0, 14)}
                                  </Tag>
                                </Tooltip>
                              ) : (
                                <Tag color="default" style={{ margin: 0, fontSize: 10, color: '#94a3b8' }}>
                                  ◌ Эмуляция
                                </Tag>
                              )}
                            </div>
                          </div>
                        </Col>
                      );
                    })}
                  </Row>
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
            pagination={{
              pageSize: 25,
              showSizeChanger: true,
              pageSizeOptions: ['10', '25', '50', '100'],
              showTotal: (total, range) => `${range[0]}-${range[1]} из ${total} расчётов`,
            }}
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
                    <DashboardOutlined /> {(record.efficiency <= 1.0 ? record.efficiency * 100 : record.efficiency).toFixed(2)}%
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

      {/* Edit Device Modal */}
      <Modal
        title={<span><EditOutlined /> Изменить устройство</span>}
        open={editDeviceModalOpen}
        onCancel={() => { setEditDeviceModalOpen(false); setEditingDevice(null); editDeviceForm.resetFields(); }}
        footer={null}
        destroyOnClose
      >
        <Form
          form={editDeviceForm}
          layout="vertical"
          onFinish={handleEditDevice}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="name"
            label="Имя устройства / Название датчика"
            rules={[{ required: true, message: 'Введите имя прибора!' }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="sensorType"
            label="Тип датчика"
            rules={[{ required: true, message: 'Выберите тип датчика!' }]}
          >
            <Select>
              {SENSOR_CATALOG.map(s => (
                <Select.Option key={s.id} value={s.id}>
                  {s.icon} {s.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="calculationType"
            label="Тип промышленной печи"
          >
            <Select disabled>
              <Select.Option value={1}>Конвейерная печь</Select.Option>
              <Select.Option value={2}>Камерная печь</Select.Option>
              <Select.Option value={3}>Электрическая печь</Select.Option>
              <Select.Option value={4}>Сушильный барабан</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="datasetId"
            label="Шаблон Dataset"
            rules={[{ required: true, message: 'Выберите шаблон!' }]}
          >
            <Select
              placeholder="Выберите вариант расчета..."
              notFoundContent="Нет шаблонов для этого типа печи."
            >
              {filteredEditDeviceDatasets.map(d => (
                <Select.Option key={d.id} value={d.id}>
                  {d.name} ({getFurnaceLabel(d.calculationType)})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: 24 }}>
            <Space>
              <Button onClick={() => { setEditDeviceModalOpen(false); setEditingDevice(null); editDeviceForm.resetFields(); }}>Отмена</Button>
              <Button type="primary" htmlType="submit" loading={isEditingDevice}>
                Сохранить
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Edit Group Modal */}
      <Modal
        title={<span><EditOutlined /> Изменить группу</span>}
        open={editGroupModalOpen}
        onCancel={() => { setEditGroupModalOpen(false); setEditingGroup(null); editGroupForm.resetFields(); }}
        footer={null}
        destroyOnClose
        width={650}
      >
        <Form
          form={editGroupForm}
          layout="vertical"
          onFinish={handleEditGroup}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="name"
            label="Название группы / установки"
            rules={[{ required: true, message: 'Введите название группы!' }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="calculationType"
            label="Тип промышленной печи"
          >
            <Select disabled>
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
          >
            <Select
              placeholder="Выберите базовый вариант расчета..."
              notFoundContent="Нет шаблонов для этого типа печи."
            >
              {filteredEditGroupDatasets.map(d => (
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
            tooltip="Отметьте датчики, показания которых будут объединяться при едином расчёте."
          >
            {availableEditGroupDevices.length === 0 ? (
              <Alert 
                type="warning" 
                message="Нет зарегистрированных датчиков для этого типа печи." 
                showIcon 
              />
            ) : (
              <Checkbox.Group style={{ width: '100%' }}>
                <Row gutter={[16, 12]}>
                  {availableEditGroupDevices.map(d => (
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
              <Button onClick={() => { setEditGroupModalOpen(false); setEditingGroup(null); editGroupForm.resetFields(); }}>Отмена</Button>
              <Button type="primary" htmlType="submit" loading={isEditingGroup}>
                Сохранить
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Sensor Detail & Test Value Modal */}
      <Modal
        title={
          selectedSensorModal && (
            <Space>
              <span style={{ fontSize: 20 }}>{selectedSensorModal.icon}</span>
              <span style={{ fontWeight: 600 }}>{selectedSensorModal.name}</span>
            </Space>
          )
        }
        open={!!selectedSensorModal}
        onCancel={() => setSelectedSensorModal(null)}
        footer={[
          <Button key="close" onClick={() => setSelectedSensorModal(null)}>
            Закрыть
          </Button>,
          <Button
            key="apply"
            type="primary"
            icon={<CheckOutlined />}
            onClick={() => {
              if (selectedSensorModal && testSensorValue !== null) {
                setLiveSensors(prev => prev.map(s => s.id === selectedSensorModal.id ? { ...s, value: testSensorValue } : s));
                message.success(`Показание для "${selectedSensorModal.shortName}" обновлено: ${testSensorValue} ${selectedSensorModal.unit}`);
                setSelectedSensorModal(null);
              }
            }}
          >
            Применить на карте
          </Button>
        ]}
      >
        {selectedSensorModal && (
          <div>
            <Descriptions bordered size="small" column={1} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Технологическая зона">
                📍 {selectedSensorModal.zone}
              </Descriptions.Item>
              <Descriptions.Item label="Назначение датчика">
                {selectedSensorModal.role}
              </Descriptions.Item>
              <Descriptions.Item label="Координаты размещения">
                <div>2D (продольный срез): <code>u = {selectedSensorModal.pos2D[0]}, v = {selectedSensorModal.pos2D[1]}</code></div>
                <div>3D агрегат (X, Y, Z): <code>[{selectedSensorModal.pos3D.join(', ')}]</code></div>
              </Descriptions.Item>
              <Descriptions.Item label="Рабочий диапазон (норма)">
                <Tag color="green">{selectedSensorModal.minNormal} — {selectedSensorModal.maxNormal} {selectedSensorModal.unit}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Привязанный прибор">
                {selectedSensorModal.device ? (
                  <Space>
                    <Tag color="blue">{selectedSensorModal.device.name}</Tag>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      ID: {selectedSensorModal.device.id.slice(0, 8)}...
                    </Text>
                  </Space>
                ) : (
                  <Tag color="orange">Виртуальный SCADA-датчик (эмуляция)</Tag>
                )}
              </Descriptions.Item>
            </Descriptions>

            <Divider style={{ margin: '12px 0' }}>Интерактивная подстройка значения</Divider>
            <div style={{ marginBottom: 12 }}>
              <Text strong>Текущее значение ({selectedSensorModal.unit}):</Text>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
                <Slider
                  min={Math.floor(selectedSensorModal.minNormal * 0.5)}
                  max={Math.ceil(selectedSensorModal.maxNormal * 1.5)}
                  step={selectedSensorModal.unit === '%' || selectedSensorModal.unit === 'α' ? 0.1 : 1}
                  value={typeof testSensorValue === 'number' ? testSensorValue : selectedSensorModal.value}
                  onChange={setTestSensorValue}
                  style={{ flex: 1 }}
                />
                <InputNumber
                  value={typeof testSensorValue === 'number' ? testSensorValue : selectedSensorModal.value}
                  onChange={setTestSensorValue}
                  step={selectedSensorModal.unit === '%' || selectedSensorModal.unit === 'α' ? 0.1 : 1}
                  style={{ width: 90 }}
                />
                <Text type="secondary">{selectedSensorModal.unit}</Text>
              </div>
            </div>
            <Alert
              message="Мгновенный отклик теплового поля"
              description="При изменении значения температура в соответствующей зоне печи и изотермические линии Canvas-модели будут пересчитаны в реальном времени."
              type="info"
              showIcon
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
