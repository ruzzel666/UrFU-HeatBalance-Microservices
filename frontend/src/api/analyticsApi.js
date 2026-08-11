import axiosInstance, { getUseMocks } from './axiosInstance';

// Mock data when VITE_USE_MOCKS is active (development only)
const MOCK_SUMMARY = {
  averageEfficiency: 84.6,
  minEfficiency: 68.2,
  maxEfficiency: 93.8,
  trend: 'up',
  totalCalculations: 38,
  anomalyCount: 2,
  topRecommendations: [
    {
      parameterName: 'inletAirTemp',
      parameterLabel: 'Температура входящего воздуха',
      currentValue: 20,
      optimalValue: 35,
      deltaPercent: 75.0,
      action: 'increase',
      impact: 'high'
    },
    {
      parameterName: 'airFlowCoefficient',
      parameterLabel: 'Коэффициент расхода воздуха (α)',
      currentValue: 1.25,
      optimalValue: 1.15,
      deltaPercent: 8.0,
      action: 'decrease',
      impact: 'medium'
    },
    {
      parameterName: 'wallsHtc',
      parameterLabel: 'Коэффициент теплоотдачи стенок',
      currentValue: 9.5,
      optimalValue: 8.5,
      deltaPercent: 10.5,
      action: 'decrease',
      impact: 'high'
    }
  ]
};

const MOCK_TREND = {
  trend: 'up',
  slope: 0.18,
  averageEfficiency: 84.6,
  points: [
    { timestamp: '2026-08-01T10:00:00Z', efficiency: 78.4, smoothedEfficiency: 78.4, label: 'Камерная печь' },
    { timestamp: '2026-08-02T12:00:00Z', efficiency: 80.1, smoothedEfficiency: 79.25, label: 'Конвейерная печь' },
    { timestamp: '2026-08-03T09:00:00Z', efficiency: 82.5, smoothedEfficiency: 80.33, label: 'Электрическая печь' },
    { timestamp: '2026-08-04T14:00:00Z', efficiency: 81.0, smoothedEfficiency: 80.5, label: 'Сушильный барабан' },
    { timestamp: '2026-08-05T11:00:00Z', efficiency: 86.2, smoothedEfficiency: 81.64, label: 'IoT Группа: Закалочный цех' },
    { timestamp: '2026-08-06T15:00:00Z', efficiency: 88.4, smoothedEfficiency: 83.64, label: 'Электрическая печь' },
    { timestamp: '2026-08-07T18:00:00Z', efficiency: 91.0, smoothedEfficiency: 85.82, label: 'IoT Группа: Главный корпус' }
  ]
};

const MOCK_ANOMALIES = [
  {
    logId: 'anom-1',
    timestamp: '2026-08-06T15:30:00Z',
    entityName: 'Конвейерная печь №1',
    fieldName: 'Температура рециркулята',
    value: 450,
    expectedMean: 230,
    zScore: 2.85,
    severity: 'warning'
  },
  {
    logId: 'anom-2',
    timestamp: '2026-08-07T11:20:00Z',
    entityName: 'IoT Датчик: Расходомер газа #4',
    fieldName: 'Давление газа',
    value: 185.0,
    expectedMean: 101.3,
    zScore: 3.42,
    severity: 'critical'
  }
];

const MOCK_DEGRADATION = {
  currentSlope: 0.12,
  currentAvgEfficiency: 84.6,
  estimatedThresholdDate: '2026-11-15T00:00:00Z',
  thresholdEfficiency: 15.0,
  riskLevel: 'low'
};

// Empty-state defaults returned when the real API responds with an error.
// These show "no data" instead of fake numbers, so the UI is honest.
const EMPTY_SUMMARY = {
  averageEfficiency: 0,
  minEfficiency: 0,
  maxEfficiency: 0,
  trend: 'stable',
  totalCalculations: 0,
  anomalyCount: 0,
  topRecommendations: []
};

const EMPTY_TREND = {
  trend: 'stable',
  slope: 0,
  averageEfficiency: 0,
  points: []
};

const EMPTY_DEGRADATION = {
  currentSlope: 0,
  currentAvgEfficiency: 0,
  estimatedThresholdDate: null,
  thresholdEfficiency: 15.0,
  riskLevel: 'low'
};

export async function getAnalyticsSummary(params = {}) {
  if (getUseMocks()) return Promise.resolve(MOCK_SUMMARY);
  try {
    const response = await axiosInstance.get('/analytics/summary', { params });
    return response.data;
  } catch (e) {
    console.warn('Analytics summary API error:', e);
    return EMPTY_SUMMARY;
  }
}

export async function getEfficiencyTrend(params = {}) {
  if (getUseMocks()) return Promise.resolve(MOCK_TREND);
  try {
    const response = await axiosInstance.get('/analytics/efficiency-trend', { params });
    return response.data;
  } catch (e) {
    console.warn('Analytics efficiency-trend API error:', e);
    return EMPTY_TREND;
  }
}

export async function getAnomalies(params = {}) {
  if (getUseMocks()) return Promise.resolve(MOCK_ANOMALIES);
  try {
    const response = await axiosInstance.get('/analytics/anomalies', { params });
    return response.data;
  } catch (e) {
    console.warn('Analytics anomalies API error:', e);
    return [];
  }
}

export async function getDegradationForecast(params = {}) {
  if (getUseMocks()) return Promise.resolve(MOCK_DEGRADATION);
  try {
    const response = await axiosInstance.get('/analytics/degradation', { params });
    return response.data;
  } catch (e) {
    console.warn('Analytics degradation API error:', e);
    return EMPTY_DEGRADATION;
  }
}

export async function getRecommendations(params = {}) {
  if (getUseMocks()) return Promise.resolve(MOCK_SUMMARY.topRecommendations);
  try {
    const response = await axiosInstance.get('/analytics/recommendations', { params });
    return response.data;
  } catch (e) {
    console.warn('Analytics recommendations API error:', e);
    return [];
  }
}
