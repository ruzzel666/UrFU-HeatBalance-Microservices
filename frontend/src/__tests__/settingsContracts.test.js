import { describe, it, expect, vi, beforeEach } from 'vitest';
import axiosInstance from '../api/axiosInstance';
import {
  changePassword,
  enable2FaAuthenticator,
  enable2FaEmail,
  setPreferred2FaMethod,
  disable2Fa,
  revokeOtherDevices,
} from '../api/profileApi';

vi.mock('../api/axiosInstance', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Settings profileApi payload contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosInstance.post.mockResolvedValue({ data: { message: 'ok' } });
  });

  it('sends oldPassword and newPassword for changePassword', async () => {
    await changePassword({ oldPassword: 'old', newPassword: 'new' });
    expect(axiosInstance.post).toHaveBeenCalledWith('/auth/profile/change-password', {
      oldPassword: 'old',
      newPassword: 'new',
    });
  });

  it('does not double-wrap 2FA payloads when primitives are passed', async () => {
    await enable2FaAuthenticator('123456');
    expect(axiosInstance.post).toHaveBeenCalledWith('/auth/profile/2fa/authenticator/enable', { code: '123456' });

    await enable2FaEmail('654321');
    expect(axiosInstance.post).toHaveBeenCalledWith('/auth/profile/2fa/email/enable', { code: '654321' });

    await setPreferred2FaMethod('Authenticator');
    expect(axiosInstance.post).toHaveBeenCalledWith('/auth/profile/2fa/set-preferred-method', { method: 'Authenticator' });

    await disable2Fa('secret');
    expect(axiosInstance.post).toHaveBeenCalledWith('/auth/profile/2fa/disable', { password: 'secret' });
  });

  it('sends code, method, and currentDeviceId for revokeOtherDevices', async () => {
    await revokeOtherDevices({ currentDeviceId: 'dev-1', code: '111222', method: 'Authenticator' });
    expect(axiosInstance.post).toHaveBeenCalledWith('/auth/profile/devices/revoke-others', {
      currentDeviceId: 'dev-1',
      code: '111222',
      method: 'Authenticator',
    });
  });
});
