import axiosInstance, { getUseMocks } from './axiosInstance';

// Mock data for IoT panel when VITE_USE_MOCKS is enabled or offline
const MOCK_DEVICES = [
  {
    id: 'd1e2f3a4-b5c6-7d8e-9f0a-1b2c3d4e5f6a',
    name: 'Электропечь №1 (Главный цех)',
    calculationType: 2, // Electric
    datasetId: '9d8c7b6a-5e4d-3c2b-1a0f-9e8d7c6b5a4a',
    accessToken: 'mock_token_electric_furnace_001_xyz',
    createdAt: '2026-07-10T12:00:00Z',
    lastSeenAt: '2026-07-12T11:45:00Z'
  },
  {
    id: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
    name: 'Камерная печь №2 (Закалка)',
    calculationType: 1, // Chamber
    datasetId: '8c7b6a5e-4d3c-2b1a-0f9e-8d7c6b5a4a3b',
    accessToken: 'mock_token_chamber_furnace_002_abc',
    createdAt: '2026-07-11T09:00:00Z',
    lastSeenAt: '2026-07-12T11:43:00Z'
  }
];

const MOCK_TELEMETRY = [
  {
    id: 't1a2b3c4-d5e6-7f8a-9b0c-1d2e3f4a5b6c',
    deviceId: 'd1e2f3a4-b5c6-7d8e-9f0a-1b2c3d4e5f6a',
    timestamp: '2026-07-12T11:45:00Z',
    payloadJson: '{\n  "heatingElementPowerKW": 120,\n  "furnaceVolumeM3": 2.5,\n  "efficiencyHEAT": 0.94,\n  "airExcessRatio": 1.1\n}',
    status: 1, // Success
    calculationRunId: 'r1a2b3c4-d5e6-7f8a-9b0c-1d2e3f4a5b6c'
  },
  {
    id: 't2a2b3c4-d5e6-7f8a-9b0c-1d2e3f4a5b6d',
    deviceId: 'd1e2f3a4-b5c6-7d8e-9f0a-1b2c3d4e5f6a',
    timestamp: '2026-07-12T11:40:00Z',
    payloadJson: '{\n  "heatingElementPowerKW": -15,\n  "furnaceVolumeM3": 2.5\n}',
    status: 3, // CalculationError
    errorMessage: 'Некорректная мощность нагревательного элемента. Значение должно быть положительным.'
  }
];

export async function getDevices() {
  if (getUseMocks()) {
    return Promise.resolve(MOCK_DEVICES);
  }
  const response = await axiosInstance.get('/iot/devices');
  return response.data;
}

export async function createDevice(deviceData) {
  if (getUseMocks()) {
    const newDevice = {
      id: Math.random().toString(36).substr(2, 9),
      name: deviceData.name,
      calculationType: deviceData.calculationType,
      datasetId: deviceData.datasetId,
      accessToken: 'token_' + Math.random().toString(36).substring(2, 15),
      createdAt: new Date().toISOString(),
      lastSeenAt: null
    };
    MOCK_DEVICES.push(newDevice);
    return Promise.resolve(newDevice);
  }
  const response = await axiosInstance.post('/iot/devices', deviceData);
  return response.data;
}

export async function getTelemetryLogs(deviceId) {
  if (getUseMocks()) {
    return Promise.resolve(MOCK_TELEMETRY.filter(t => t.deviceId === deviceId));
  }
  const response = await axiosInstance.get(`/iot/telemetry/device/${deviceId}`);
  return response.data;
}

export async function sendTelemetry(accessToken, payloadJson) {
  if (getUseMocks()) {
    return Promise.resolve({ logId: 'mock-' + Date.now(), status: 'Pending' });
  }
  // Telemetry ingestion uses X-Device-Token, not Bearer JWT
  // Send directly via axios (not axiosInstance) to avoid Bearer header
  const { default: axios } = await import('axios');
  const baseUrl = axiosInstance.defaults.baseURL;
  const response = await axios.post(`${baseUrl}/iot/telemetry`, payloadJson, {
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Token': accessToken
    }
  });
  return response.data;
}

export async function updateDevice(deviceId, data) {
  if (getUseMocks()) {
    const device = MOCK_DEVICES.find(d => d.id === deviceId);
    if (device) Object.assign(device, data);
    return Promise.resolve(device);
  }
  const response = await axiosInstance.put(`/iot/devices/${deviceId}`, data);
  return response.data;
}

export async function deleteDevice(deviceId) {
  if (getUseMocks()) {
    const idx = MOCK_DEVICES.findIndex(d => d.id === deviceId);
    if (idx !== -1) MOCK_DEVICES.splice(idx, 1);
    return Promise.resolve(true);
  }
  const response = await axiosInstance.delete(`/iot/devices/${deviceId}`);
  return response.data;
}

// Device Group APIs
const MOCK_GROUPS = [];

export async function getDeviceGroups() {
  if (getUseMocks()) {
    return Promise.resolve(MOCK_GROUPS);
  }
  const response = await axiosInstance.get('/iot/groups');
  return response.data;
}

export async function createDeviceGroup(groupData) {
  if (getUseMocks()) {
    const newGroup = {
      id: Math.random().toString(36).substr(2, 9),
      ...groupData,
      createdAt: new Date().toISOString()
    };
    MOCK_GROUPS.push(newGroup);
    return Promise.resolve(newGroup);
  }
  const response = await axiosInstance.post('/iot/groups', groupData);
  return response.data;
}

export async function deleteDeviceGroup(groupId) {
  if (getUseMocks()) {
    const idx = MOCK_GROUPS.findIndex(g => g.id === groupId);
    if (idx !== -1) MOCK_GROUPS.splice(idx, 1);
    return Promise.resolve(true);
  }
  const response = await axiosInstance.delete(`/iot/groups/${groupId}`);
  return response.data;
}

export async function updateDeviceGroup(groupId, data) {
  if (getUseMocks()) {
    const group = MOCK_GROUPS.find(g => g.id === groupId);
    if (group) Object.assign(group, data);
    return Promise.resolve(group);
  }
  const response = await axiosInstance.put(`/iot/groups/${groupId}`, data);
  return response.data;
}

export async function calculateGroupTelemetry(groupId) {
  if (getUseMocks()) {
    return Promise.resolve({
      id: 'mock-group-run-' + Date.now(),
      groupId,
      timestamp: new Date().toISOString(),
      status: 'Success',
      efficiency: 86.4
    });
  }
  const response = await axiosInstance.post(`/iot/groups/${groupId}/calculate`);
  return response.data;
}

export async function getGroupHistory(groupId) {
  if (getUseMocks()) {
    return Promise.resolve([]);
  }
  const response = await axiosInstance.get(`/iot/groups/${groupId}/history`);
  return response.data;
}

