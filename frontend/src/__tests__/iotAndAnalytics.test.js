import { describe, it, expect, vi, beforeEach } from 'vitest';
import axiosInstance from '../api/axiosInstance';
import { getAnalyticsSummary, getEfficiencyTrend } from '../api/analyticsApi';
import { copyToClipboard } from '../pages/IoTPanel/components/iotConstants';

vi.mock('../api/axiosInstance', () => ({
  default: {
    get: vi.fn(),
  },
  getUseMocks: () => false,
}));

describe('IoT & Analytics frontend fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rethrows API errors in analyticsApi instead of returning empty data', async () => {
    axiosInstance.get.mockRejectedValueOnce(new Error('503 Service Unavailable'));
    await expect(getAnalyticsSummary({ scope: 'all' })).rejects.toThrow('503 Service Unavailable');

    axiosInstance.get.mockRejectedValueOnce(new Error('403 Forbidden'));
    await expect(getEfficiencyTrend({ scope: 'all', refresh: true })).rejects.toThrow('403 Forbidden');
  });

  it('handles missing or denied navigator.clipboard gracefully without throwing', async () => {
    const origClipboard = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')) },
      configurable: true,
    });

    const result = await copyToClipboard('secret-token', 'Токен');
    expect(result).toBe(false);

    Object.defineProperty(navigator, 'clipboard', {
      value: origClipboard,
      configurable: true,
    });
  });
});
