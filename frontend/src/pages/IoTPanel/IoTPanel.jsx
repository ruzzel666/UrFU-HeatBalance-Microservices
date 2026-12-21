import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Typography,
  Tabs,
  Button,
  Space,
  Form,
  message,
} from 'antd';
import {
  ReloadOutlined,
  PlusOutlined,
  ClusterOutlined,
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
  getGroupHistory,
} from '../../api/iotApi';
import { getDatasets } from '../../api/datasetApi';
import {
  getFurnaceSensorLayout,
  mapDevicesToSensors,
  generatePerturbedSensors,
} from './furnaceSensorLayouts';
import { SENSOR_CATALOG } from './components/iotConstants';
import DeviceManagerTab from './components/DeviceManagerTab';
import DeviceGroupsTab from './components/DeviceGroupsTab';
import TelemetryHistoryTab from './components/TelemetryHistoryTab';
import EfficiencyMonitoringTab from './components/EfficiencyMonitoringTab';
import ThermalFieldLiveTab from './components/ThermalFieldLiveTab';
import DeviceModal from './components/DeviceModal';
import GroupModal from './components/GroupModal';
import GroupHistoryModal from './components/GroupHistoryModal';
import SendTelemetryModal from './components/SendTelemetryModal';
import DetailedLogModal from './components/DetailedLogModal';
import CalculationResultView from './components/CalculationResultView';
import SensorInspectionModal from './components/SensorInspectionModal';
import './IoTPanel.css';

const { Title, Paragraph } = Typography;

export default function IoTPanel() {
  const [activeTab, setActiveTab] = useState('devices');
  const [loading, setLoading] = useState(false);
  const [devices, setDevices] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [telemetryLogs, setTelemetryLogs] = useState({});
  const [expandedDeviceLogs, setExpandedDeviceLogs] = useState(null);
  const [telemetryLoading, setTelemetryLoading] = useState(false);

  // Group State
  const [groups, setGroups] = useState([]);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [calculatingGroupId, setCalculatingGroupId] = useState(null);

  // Modals State
  const [createDeviceModalOpen, setCreateDeviceModalOpen] = useState(false);
  const [deviceForm] = Form.useForm();
  const [isSubmittingDevice, setIsSubmittingDevice] = useState(false);

  const [editDeviceModalOpen, setEditDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [editDeviceForm] = Form.useForm();
  const [isEditingDevice, setIsEditingDevice] = useState(false);

  const [createGroupModalOpen, setCreateGroupModalOpen] = useState(false);
  const [groupForm] = Form.useForm();
  const [isSubmittingGroup, setIsSubmittingGroup] = useState(false);

  const [editGroupModalOpen, setEditGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [editGroupForm] = Form.useForm();
  const [isEditingGroup, setIsEditingGroup] = useState(false);

  const [sendModalDevice, setSendModalDevice] = useState(null);
  const [sendForm] = Form.useForm();
  const [isSending, setIsSending] = useState(false);

  const [detailedLog, setDetailedLog] = useState(null);
  const [resultLog, setResultLog] = useState(null);

  const [groupHistoryModalGroup, setGroupHistoryModalGroup] = useState(null);
  const [groupHistoryLogs, setGroupHistoryLogs] = useState([]);
  const [groupHistoryLoading, setGroupHistoryLoading] = useState(false);

  // Efficiency Monitoring State
  const [monitoringType, setMonitoringType] = useState('group'); // 'group' | 'device'
  const [selectedMonitoringTargetId, setSelectedMonitoringTargetId] = useState(null);
  const [monitoringLogs, setMonitoringLogs] = useState([]);
  const [monitoringLoading, setMonitoringLoading] = useState(false);

  // Thermal Field (Live SCADA) State
  const [thermalTarget, setThermalTarget] = useState('demo_2');
  const [liveSensors, setLiveSensors] = useState([]);
  const [activeSensorId, setActiveSensorId] = useState(null);
  const [isLiveStreaming, setIsLiveStreaming] = useState(true);
  const [selectedSensorModal, setSelectedSensorModal] = useState(null);
  const [testSensorValue, setTestSensorValue] = useState(null);

  // Load Devices
  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDevices();
      setDevices(data || []);
    } catch (e) {
      console.error(e);
      message.error('Ошибка загрузки списка устройств');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load Groups
  const loadGroups = useCallback(async () => {
    setGroupsLoading(true);
    try {
      const data = await getDeviceGroups();
      setGroups(data || []);
    } catch (e) {
      console.error(e);
      message.error('Ошибка при загрузке групп устройств');
    } finally {
      setGroupsLoading(false);
    }
  }, []);

  // Load Datasets
  const loadDatasets = useCallback(async () => {
    try {
      const data = await getDatasets();
      setDatasets(data || []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  // Load Telemetry for specific device
  const loadTelemetry = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setTelemetryLoading(true);
    try {
      const logs = await getTelemetryLogs(deviceId);
      setTelemetryLogs((prev) => ({ ...prev, [deviceId]: logs || [] }));
    } catch (e) {
      console.error(e);
      message.error('Ошибка загрузки логов телеметрии');
    } finally {
      setTelemetryLoading(false);
    }
  }, []);

  // Initial Load
  useEffect(() => {
    loadDevices();
    loadGroups();
    loadDatasets();
  }, [loadDevices, loadGroups, loadDatasets]);

  // Monitoring target auto-selection
  useEffect(() => {
    if (activeTab === 'monitoring') {
      if (monitoringType === 'group' && groups.length > 0) {
        setSelectedMonitoringTargetId((prev) =>
          prev && groups.some((g) => g.id === prev) ? prev : groups[0].id
        );
      } else if (monitoringType === 'device' && devices.length > 0) {
        setSelectedMonitoringTargetId((prev) =>
          prev && devices.some((d) => d.id === prev) ? prev : devices[0].id
        );
      }
    }
  }, [activeTab, monitoringType, groups, devices]);

const extractErrorMessage = (e) => {
  const data = e?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
    if (typeof data.errorMessage === 'string' && data.errorMessage.trim()) return data.errorMessage;
    if (typeof data.message === 'string' && data.message.trim()) return data.message;
    if (typeof data.title === 'string' && data.title.trim()) return data.title;
    if (data.errors && typeof data.errors === 'object') {
      return Object.values(data.errors).flat().join('; ');
    }
  }
  return e?.message || 'Неизвестная ошибка';
};

  // Load Monitoring Data
  const fetchMonitoringData = useCallback(async (type, targetId) => {
    if (!targetId) {
      setMonitoringLogs([]);
      return;
    }
    setMonitoringLoading(true);
    try {
      if (type === 'group') {
        const history = await getGroupHistory(targetId);
        const targetGroup = groups.find((g) => g.id === targetId);
        const mapped = (history || []).map((h) => {
          const effPct =
            h.efficiency != null
              ? h.efficiency <= 1.0
                ? h.efficiency * 100
                : h.efficiency
              : null;
          return {
            id: h.id,
            timestamp: h.timestamp,
            targetName: h.groupName || targetGroup?.name || 'Группа устройств',
            status: h.status,
            efficiencyValue: effPct,
            resultJson: h.resultJson,
            inputJson: h.mergedPayloadJson || h.inputJson,
            calculationType: h.calculationType ?? targetGroup?.calculationType,
          };
        });
        setMonitoringLogs(mapped);
      } else {
        const logs = await getTelemetryLogs(targetId);
        const targetDevice = devices.find((d) => d.id === targetId);
        const mapped = (logs || []).map((l) => {
          let eff = null;
          if (l.efficiency != null) {
            eff = l.efficiency <= 1.0 ? l.efficiency * 100 : l.efficiency;
          }
          const rawResult = l.resultJson || l.resultSummaryJson;
          if (eff == null && rawResult) {
            try {
              const res = JSON.parse(rawResult);
              const parsedEff =
                res?.summary?.efficiency?.value ??
                res?.summary?.thermalEfficiency?.value ??
                res?.efficiency ??
                null;
              if (parsedEff != null) {
                eff = parsedEff <= 1.0 ? parsedEff * 100 : parsedEff;
              }
            } catch {
              // ignore
            }
          }
          return {
            id: l.id,
            timestamp: l.timestamp,
            targetName: l.deviceName || targetDevice?.name || 'Датчик',
            status: l.status,
            efficiencyValue: eff,
            resultJson: rawResult,
            inputJson: l.payloadJson,
            calculationType: l.calculationType ?? targetDevice?.calculationType,
          };
        });
        setMonitoringLogs(mapped);
      }
    } catch (e) {
      console.error(e);
      message.error('Ошибка загрузки данных мониторинга');
    } finally {
      setMonitoringLoading(false);
    }
  }, [devices, groups]);

  useEffect(() => {
    if (activeTab === 'monitoring' && selectedMonitoringTargetId) {
      fetchMonitoringData(monitoringType, selectedMonitoringTargetId);
    }
  }, [activeTab, monitoringType, selectedMonitoringTargetId, fetchMonitoringData]);

  // Identify current thermal layout & group
  const currentThermalGroup = useMemo(() => {
    if (typeof thermalTarget === 'string' && thermalTarget.startsWith('demo_')) return null;
    return groups.find((g) => g.id === thermalTarget) || null;
  }, [thermalTarget, groups]);

  const currentThermalCalcType = useMemo(() => {
    if (currentThermalGroup) return currentThermalGroup.calculationType;
    if (typeof thermalTarget === 'string' && thermalTarget.startsWith('demo_')) {
      return Number(thermalTarget.split('_')[1]) || 2;
    }
    return 2;
  }, [currentThermalGroup, thermalTarget]);

  const currentThermalLayout = useMemo(() => {
    return getFurnaceSensorLayout(currentThermalCalcType);
  }, [currentThermalCalcType]);

  // Initialize sensors when layout or group changes
  useEffect(() => {
    const boundDevices = currentThermalGroup
      ? devices.filter((d) => (currentThermalGroup.deviceIds || []).includes(d.id))
      : [];
    const sensors = mapDevicesToSensors(currentThermalCalcType, boundDevices);
    setLiveSensors(sensors);
    if (sensors.length > 0 && !activeSensorId) {
      setActiveSensorId(sensors[0].id);
    }
  }, [currentThermalCalcType, currentThermalGroup, devices, activeSensorId]);

  // Live Micro-fluctuation timer for SCADA stream
  useEffect(() => {
    if (!isLiveStreaming) return;
    const interval = setInterval(() => {
      setLiveSensors((prev) => generatePerturbedSensors(prev, false));
    }, 2500);
    return () => clearInterval(interval);
  }, [isLiveStreaming]);

  // Handlers for device CRUD
  const handleCreateDevice = async (values) => {
    setIsSubmittingDevice(true);
    try {
      await createDevice(values);
      message.success('IoT-устройство успешно зарегистрировано!');
      setCreateDeviceModalOpen(false);
      deviceForm.resetFields();
      loadDevices();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при регистрации устройства: ' + extractErrorMessage(e));
    } finally {
      setIsSubmittingDevice(false);
    }
  };

  const handleEditDevice = async (values) => {
    if (!editingDevice) return;
    setIsEditingDevice(true);
    try {
      await updateDevice(editingDevice.id, values);
      message.success('Устройство успешно обновлено!');
      setEditDeviceModalOpen(false);
      setEditingDevice(null);
      editDeviceForm.resetFields();
      loadDevices();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при обновлении устройства: ' + extractErrorMessage(e));
    } finally {
      setIsEditingDevice(false);
    }
  };

  const handleDeleteDevice = async (id, name) => {
    try {
      await deleteDevice(id);
      message.success(`Устройство "${name}" удалено!`);
      loadDevices();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при удалении устройства: ' + extractErrorMessage(e));
    }
  };

  // Handlers for group CRUD
  const handleCreateGroup = async (values) => {
    setIsSubmittingGroup(true);
    try {
      await createDeviceGroup(values);
      message.success('Группа устройств (Установка) успешно создана!');
      setCreateGroupModalOpen(false);
      groupForm.resetFields();
      loadGroups();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при создании группы: ' + extractErrorMessage(e));
    } finally {
      setIsSubmittingGroup(false);
    }
  };

  const handleEditGroup = async (values) => {
    if (!editingGroup) return;
    setIsEditingGroup(true);
    try {
      await updateDeviceGroup(editingGroup.id, values);
      message.success('Группа успешно обновлена!');
      setEditGroupModalOpen(false);
      setEditingGroup(null);
      editGroupForm.resetFields();
      loadGroups();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при обновлении группы: ' + extractErrorMessage(e));
    } finally {
      setIsEditingGroup(false);
    }
  };

  const handleDeleteGroup = async (id, name) => {
    try {
      await deleteDeviceGroup(id);
      message.success(`Группа "${name}" удалена!`);
      loadGroups();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при удалении группы: ' + extractErrorMessage(e));
    }
  };

  const handleCalculateGroup = async (group) => {
    setCalculatingGroupId(group.id);
    try {
      const res = await calculateGroupTelemetry(group.id);
      if (res.status === 'Success' || res.status === 1) {
        const effPct =
          (res.efficiency || 0) <= 1.0 ? (res.efficiency || 0) * 100 : res.efficiency || 0;
        message.success(`Расчёт группы "${group.name}" выполнен! КПД: ${effPct.toFixed(2)}%`);
        setResultLog({ ...res, calculationType: group.calculationType, groupName: group.name });
      } else {
        message.error(`Ошибка при расчёте группы: ${res.errorMessage || 'Неизвестная ошибка'}`);
      }
      loadGroups();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при выполнении расчёта группы: ' + extractErrorMessage(e));
    } finally {
      setCalculatingGroupId(null);
    }
  };

  const handleOpenGroupHistory = async (group) => {
    setGroupHistoryModalGroup(group);
    setGroupHistoryLoading(true);
    try {
      const logs = await getGroupHistory(group.id);
      setGroupHistoryLogs(logs || []);
    } catch (e) {
      console.error(e);
      message.error('Ошибка загрузки истории расчётов группы');
    } finally {
      setGroupHistoryLoading(false);
    }
  };

  // Handlers for sending telemetry
  const handleOpenSendModal = (device) => {
    setSendModalDevice(device);
    const sensor = SENSOR_CATALOG.find((s) => Number(s.id) === Number(device.sensorType));
    const defaults = {};
    if (sensor && sensor.fields) {
      sensor.fields.forEach((f) => {
        defaults[f.key] = f.defaultValue;
      });
    }
    sendForm.setFieldsValue(defaults);
  };

  const handleSendTelemetry = async () => {
    if (!sendModalDevice) return;
    try {
      const values = await sendForm.validateFields();
      setIsSending(true);
      const res = await sendTelemetry(sendModalDevice.accessToken, values);
      message.success('Телеметрия успешно отправлена!');
      setSendModalDevice(null);
      sendForm.resetFields();

      if (res.status === 1 || res.status === 'Success') {
        message.info('Тепловой баланс автоматически пересчитан сервером.');
      } else if (res.errorMessage) {
        message.warning(`Внимание при расчёте: ${res.errorMessage}`);
      }
      loadDevices();
      loadTelemetry(sendModalDevice.id);
    } catch (e) {
      if (!e.errorFields) {
        console.error(e);
        message.error('Ошибка при отправке телеметрии: ' + extractErrorMessage(e));
      }
    } finally {
      setIsSending(false);
    }
  };

  // Render Full Results View if requested
  if (resultLog) {
    return (
      <CalculationResultView
        resultLog={resultLog}
        onBack={() => setResultLog(null)}
      />
    );
  }

  return (
    <div className="iot-panel-container">
      {/* Page Header */}
      <div className="iot-header">
        <div>
          <Title level={2} className="iot-header-title">
            Интеграция с IoT и SCADA-системами
          </Title>
          <Paragraph className="iot-header-subtitle">
            Мониторинг приборов, цифровые двойники печей, автоматический расчёт КПД и пространственное тепловое поле
          </Paragraph>
        </div>
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              loadDevices();
              loadGroups();
              loadDatasets();
              if (activeTab === 'monitoring' && selectedMonitoringTargetId) {
                fetchMonitoringData(monitoringType, selectedMonitoringTargetId);
              }
            }}
            loading={loading || groupsLoading}
          >
            Обновить всё
          </Button>
          <Button
            type="primary"
            icon={<ClusterOutlined />}
            onClick={() => {
              groupForm.resetFields();
              setCreateGroupModalOpen(true);
            }}
          >
            Создать установку
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              deviceForm.resetFields();
              setCreateDeviceModalOpen(true);
            }}
          >
            Добавить прибор
          </Button>
        </Space>
      </div>

      {/* Main Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        className="iot-tabs"
        items={[
          {
            key: 'devices',
            label: 'Подключенные устройства',
            children: (
              <DeviceManagerTab
                devices={devices}
                datasets={datasets}
                loading={loading}
                onOpenSendModal={handleOpenSendModal}
                onOpenEditDevice={(dev) => {
                  setEditingDevice(dev);
                  setEditDeviceModalOpen(true);
                }}
                onDeleteDevice={handleDeleteDevice}
                onViewLogs={(id) => {
                  setExpandedDeviceLogs(id);
                  loadTelemetry(id);
                  setActiveTab('telemetry');
                }}
              />
            ),
          },
          {
            key: 'groups',
            label: 'Группы устройств (Установки)',
            children: (
              <DeviceGroupsTab
                groups={groups}
                devices={devices}
                datasets={datasets}
                loading={groupsLoading}
                calculatingGroupId={calculatingGroupId}
                onCalculateGroup={handleCalculateGroup}
                onOpenGroupHistory={handleOpenGroupHistory}
                onOpenEditGroup={(g) => {
                  setEditingGroup(g);
                  setEditGroupModalOpen(true);
                }}
                onDeleteGroup={handleDeleteGroup}
              />
            ),
          },
          {
            key: 'telemetry',
            label: 'История телеметрии',
            children: (
              <TelemetryHistoryTab
                devices={devices}
                expandedDeviceLogs={expandedDeviceLogs}
                onSelectDevice={(id) => {
                  setExpandedDeviceLogs(id);
                  loadTelemetry(id);
                }}
                telemetryLogs={telemetryLogs}
                telemetryLoading={telemetryLoading}
                onViewDetails={setDetailedLog}
              />
            ),
          },
          {
            key: 'monitoring',
            label: 'Мониторинг эффективности (КПД)',
            children: (
              <EfficiencyMonitoringTab
                groups={groups}
                devices={devices}
                monitoringType={monitoringType}
                setMonitoringType={setMonitoringType}
                selectedMonitoringTargetId={selectedMonitoringTargetId}
                setSelectedMonitoringTargetId={setSelectedMonitoringTargetId}
                monitoringLogs={monitoringLogs}
                monitoringLoading={monitoringLoading}
                onRefresh={fetchMonitoringData}
                onViewBalance={setResultLog}
              />
            ),
          },
          {
            key: 'thermal-field',
            label: '🗺️ Тепловое поле (Live)',
            children: (
              <ThermalFieldLiveTab
                thermalTarget={thermalTarget}
                setThermalTarget={setThermalTarget}
                groups={groups}
                currentThermalGroup={currentThermalGroup}
                currentThermalLayout={currentThermalLayout}
                liveSensors={liveSensors}
                isLiveStreaming={isLiveStreaming}
                setIsLiveStreaming={setIsLiveStreaming}
                activeSensorId={activeSensorId}
                setActiveSensorId={setActiveSensorId}
                onSimulatePulse={() => setLiveSensors((prev) => generatePerturbedSensors(prev, false))}
                onSimulateAnomaly={() => setLiveSensors((prev) => generatePerturbedSensors(prev, true))}
                onCalculateGroup={handleCalculateGroup}
                calculatingGroupId={calculatingGroupId}
                onSelectSensor={(sensor) => {
                  setActiveSensorId(sensor.id);
                  setSelectedSensorModal(sensor);
                  setTestSensorValue(sensor.value);
                }}
              />
            ),
          },
        ]}
      />

      {/* Register Device Modal */}
      <DeviceModal
        open={createDeviceModalOpen}
        isEdit={false}
        form={deviceForm}
        datasets={datasets}
        onCancel={() => setCreateDeviceModalOpen(false)}
        onFinish={handleCreateDevice}
        loading={isSubmittingDevice}
      />

      {/* Edit Device Modal */}
      <DeviceModal
        open={editDeviceModalOpen}
        isEdit={true}
        device={editingDevice}
        form={editDeviceForm}
        datasets={datasets}
        onCancel={() => {
          setEditDeviceModalOpen(false);
          setEditingDevice(null);
          editDeviceForm.resetFields();
        }}
        onFinish={handleEditDevice}
        loading={isEditingDevice}
      />

      {/* Create Group Modal */}
      <GroupModal
        open={createGroupModalOpen}
        isEdit={false}
        form={groupForm}
        datasets={datasets}
        devices={devices}
        onCancel={() => setCreateGroupModalOpen(false)}
        onFinish={handleCreateGroup}
        loading={isSubmittingGroup}
      />

      {/* Edit Group Modal */}
      <GroupModal
        open={editGroupModalOpen}
        isEdit={true}
        group={editingGroup}
        form={editGroupForm}
        datasets={datasets}
        devices={devices}
        onCancel={() => {
          setEditGroupModalOpen(false);
          setEditingGroup(null);
          editGroupForm.resetFields();
        }}
        onFinish={handleEditGroup}
        loading={isEditingGroup}
      />

      {/* Group History Modal */}
      <GroupHistoryModal
        group={groupHistoryModalGroup}
        open={!!groupHistoryModalGroup}
        logs={groupHistoryLogs}
        loading={groupHistoryLoading}
        onClose={() => setGroupHistoryModalGroup(null)}
        onViewResult={(record, g) => {
          setResultLog({
            ...record,
            calculationType: g.calculationType,
            groupName: g.name,
          });
          setGroupHistoryModalGroup(null);
        }}
      />

      {/* Send Telemetry Modal */}
      <SendTelemetryModal
        device={sendModalDevice}
        open={!!sendModalDevice}
        form={sendForm}
        loading={isSending}
        onCancel={() => {
          setSendModalDevice(null);
          sendForm.resetFields();
        }}
        onSend={handleSendTelemetry}
      />

      {/* Detailed Log Modal */}
      <DetailedLogModal
        log={detailedLog}
        open={!!detailedLog}
        onClose={() => setDetailedLog(null)}
      />

      {/* Sensor Detail & Test Value Modal */}
      <SensorInspectionModal
        sensor={selectedSensorModal}
        open={!!selectedSensorModal}
        testValue={testSensorValue}
        setTestValue={setTestSensorValue}
        onClose={() => setSelectedSensorModal(null)}
        onApply={() => {
          if (selectedSensorModal && testSensorValue !== null) {
            setLiveSensors((prev) =>
              prev.map((s) =>
                s.id === selectedSensorModal.id ? { ...s, value: testSensorValue } : s
              )
            );
            message.success(
              `Показание для "${selectedSensorModal.shortName}" обновлено: ${testSensorValue} ${selectedSensorModal.unit}`
            );
            setSelectedSensorModal(null);
          }
        }}
      />
    </div>
  );
}
