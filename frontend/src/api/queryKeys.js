/**
 * Centralized, hierarchical query keys for TanStack Query v5.
 * Used across the application for structured caching, invalidation, and deduplication.
 */
export const QUERY_KEYS = {
  datasets: {
    all: ['datasets'],
    list: (filters) => ['datasets', 'list', filters],
    detail: (id) => ['datasets', 'detail', id],
  },
  calculation: {
    all: ['calculation'],
    defaults: (type) => ['calculation', 'defaults', type],
    history: (type) => ['calculation', 'history', type],
    detail: (id) => ['calculation', 'detail', id],
  },
  analytics: {
    all: ['analytics'],
    summary: (params) => ['analytics', 'summary', params],
    trend: (params) => ['analytics', 'trend', params],
    anomalies: (params) => ['analytics', 'anomalies', params],
    degradation: (params) => ['analytics', 'degradation', params],
    recommendations: (params) => ['analytics', 'recommendations', params],
  },
  iot: {
    all: ['iot'],
    devices: ['iot', 'devices'],
    groups: ['iot', 'groups'],
    telemetry: (params) => ['iot', 'telemetry', params],
    groupHistory: (groupId) => ['iot', 'groupHistory', groupId],
  },
  user: {
    profile: ['user', 'profile'],
    devices: ['user', 'devices'],
    systemHealth: ['system', 'health'],
  },
  admin: {
    all: ['admin'],
    users: ['admin', 'users'],
    systemHealth: ['admin', 'systemHealth'],
    datasets: ['admin', 'datasets'],
    expertKb: ['admin', 'expertKb'],
  },
  expert: {
    all: ['expert'],
    metadata: ['expert', 'metadata'],
    consultations: (all = false) => ['expert', 'consultations', { all }],
  },
};

export default QUERY_KEYS;
