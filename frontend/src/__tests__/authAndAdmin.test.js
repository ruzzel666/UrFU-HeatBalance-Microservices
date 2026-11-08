import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AdminRoute, {
  decodeJwtPayload,
  isTokenExpired,
  hasAdminRole,
} from '../components/AdminRoute';
import { safeRedirectToLogin } from '../api/axiosInstance';
import queryClient from '../queryClient';
import { QUERY_KEYS } from '../api/queryKeys';

const h = React.createElement;

// Helper to construct genuine JWT strings with base64url encoding and UTF-8 support
function createTestJwt(payload) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const toBase64Url = (obj) => {
    const jsonStr = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(jsonStr);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  return `${toBase64Url(header)}.${toBase64Url(payload)}.mockSignature123`;
}

describe('Auth & Admin Security - JWT Payload Decoder', () => {
  it('returns null for null, undefined, non-strings, or malformed tokens', () => {
    expect(decodeJwtPayload(null)).toBeNull();
    expect(decodeJwtPayload(undefined)).toBeNull();
    expect(decodeJwtPayload('')).toBeNull();
    expect(decodeJwtPayload(12345)).toBeNull();
    expect(decodeJwtPayload('only-one-part')).toBeNull();
    expect(decodeJwtPayload('header.invalid-base64-???@@@.signature')).toBeNull();
  });

  it('correctly decodes standard JWT payload', () => {
    const payload = { sub: 'usr-1', name: 'Alexander', role: 'Admin', exp: 1900000000 };
    const token = createTestJwt(payload);
    const decoded = decodeJwtPayload(token);

    expect(decoded).toEqual(payload);
    expect(decoded.role).toBe('Admin');
  });

  it('correctly decodes UTF-8 Cyrillic strings in payload', () => {
    const payload = { sub: 'usr-2', name: 'Иван Иванов', department: 'Металлургия' };
    const token = createTestJwt(payload);
    const decoded = decodeJwtPayload(token);

    expect(decoded.name).toBe('Иван Иванов');
    expect(decoded.department).toBe('Металлургия');
  });
});

describe('Auth & Admin Security - Token Expiration Check', () => {
  it('returns true if payload is null or exp claim is missing or non-numeric', () => {
    expect(isTokenExpired(null)).toBe(true);
    expect(isTokenExpired({})).toBe(true);
    expect(isTokenExpired({ exp: 'invalid' })).toBe(true);
  });

  it('returns false for tokens expiring in the future', () => {
    const futureSec = Math.floor(Date.now() / 1000) + 3600; // +1 hour
    expect(isTokenExpired({ exp: futureSec })).toBe(false);
  });

  it('returns true for expired tokens', () => {
    const pastSec = Math.floor(Date.now() / 1000) - 60; // -1 minute
    expect(isTokenExpired({ exp: pastSec })).toBe(true);
  });
});

describe('Auth & Admin Security - Admin Role Check', () => {
  it('returns false when payload has no role or roles claim', () => {
    expect(hasAdminRole(null)).toBe(false);
    expect(hasAdminRole({})).toBe(false);
    expect(hasAdminRole({ username: 'operator1' })).toBe(false);
  });

  it('returns true when role is a single string "Admin"', () => {
    expect(hasAdminRole({ role: 'Admin' })).toBe(true);
  });

  it('returns false when role is "User" or other non-admin role', () => {
    expect(hasAdminRole({ role: 'User' })).toBe(false);
    expect(hasAdminRole({ role: 'admin' })).toBe(false); // strictly case-sensitive
  });

  it('returns true when roles array contains "Admin"', () => {
    expect(hasAdminRole({ roles: ['User', 'Admin', 'Operator'] })).toBe(true);
  });

  it('returns false when roles array does not contain "Admin"', () => {
    expect(hasAdminRole({ roles: ['User', 'Operator'] })).toBe(false);
  });
});

describe('AdminRoute Component Guard', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('redirects to /login when auth_token is not present in localStorage', () => {
    render(
      h(MemoryRouter, { initialEntries: ['/admin'] },
        h(Routes, null,
          h(Route, { path: '/login', element: h('div', { 'data-testid': 'login-page' }, 'Login Page') }),
          h(Route, {
            path: '/admin',
            element: h(AdminRoute, null, h('div', { 'data-testid': 'admin-panel' }, 'Admin Panel Content')),
          })
        )
      )
    );

    expect(screen.queryByTestId('admin-panel')).toBeNull();
    expect(screen.getByTestId('login-page')).toBeTruthy();
  });

  it('redirects to /login when token has expired', () => {
    const expiredToken = createTestJwt({
      sub: 'admin-id',
      role: 'Admin',
      exp: Math.floor(Date.now() / 1000) - 300, // 5 min ago
    });
    localStorage.setItem('auth_token', expiredToken);

    render(
      h(MemoryRouter, { initialEntries: ['/admin'] },
        h(Routes, null,
          h(Route, { path: '/login', element: h('div', { 'data-testid': 'login-page' }, 'Login Page') }),
          h(Route, {
            path: '/admin',
            element: h(AdminRoute, null, h('div', { 'data-testid': 'admin-panel' }, 'Admin Panel Content')),
          })
        )
      )
    );

    expect(screen.queryByTestId('admin-panel')).toBeNull();
    expect(screen.getByTestId('login-page')).toBeTruthy();
  });

  it('renders Ant Design 403 screen when authenticated user is NOT an Admin', () => {
    const userToken = createTestJwt({
      sub: 'user-id',
      role: 'User',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    localStorage.setItem('auth_token', userToken);

    render(
      h(MemoryRouter, { initialEntries: ['/admin'] },
        h(Routes, null,
          h(Route, { path: '/', element: h('div', { 'data-testid': 'home-page' }, 'Home Page') }),
          h(Route, {
            path: '/admin',
            element: h(AdminRoute, null, h('div', { 'data-testid': 'admin-panel' }, 'Admin Panel Content')),
          })
        )
      )
    );

    expect(screen.queryByTestId('admin-panel')).toBeNull();
    expect(screen.getByText('403')).toBeTruthy();
    expect(
      screen.getByText('Доступ к панели администрирования ограничен ролью Администратора')
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'На главную' })).toBeTruthy();
  });

  it('renders protected admin children when authenticated user has "Admin" role', () => {
    const adminToken = createTestJwt({
      sub: 'admin-id',
      role: 'Admin',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    localStorage.setItem('auth_token', adminToken);

    render(
      h(MemoryRouter, { initialEntries: ['/admin'] },
        h(Routes, null,
          h(Route, {
            path: '/admin',
            element: h(AdminRoute, null, h('div', { 'data-testid': 'admin-panel' }, 'Admin Panel Content')),
          })
        )
      )
    );

    expect(screen.getByTestId('admin-panel')).toBeTruthy();
    expect(screen.getByText('Admin Panel Content')).toBeTruthy();
  });
});

describe('Auth Hygiene - 401 & Return URL Handling', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('safeRedirectToLogin saves current URL in sessionStorage.redirect_after_login', () => {
    safeRedirectToLogin();
    const stored = sessionStorage.getItem('redirect_after_login');
    expect(stored).toBeDefined();
    expect(typeof stored).toBe('string');
  });
});

describe('TanStack Query Client & Key Hierarchy Configuration', () => {
  it('configures queryClient with production default options', () => {
    const defaultOptions = queryClient.getDefaultOptions();
    expect(defaultOptions.queries.staleTime).toBe(5 * 60 * 1000);
    expect(defaultOptions.queries.gcTime).toBe(30 * 60 * 1000);
    expect(defaultOptions.queries.refetchOnWindowFocus).toBe(true);
    expect(defaultOptions.queries.refetchOnReconnect).toBe(true);

    // Test retry predicate: should not retry 401, 403, 404, 422
    const retryFn = defaultOptions.queries.retry;
    expect(retryFn(0, { response: { status: 401 } })).toBe(false);
    expect(retryFn(0, { response: { status: 403 } })).toBe(false);
    expect(retryFn(0, { response: { status: 404 } })).toBe(false);
    expect(retryFn(0, { response: { status: 422 } })).toBe(false);
    expect(retryFn(0, { response: { status: 500 } })).toBe(true);
    expect(retryFn(2, { response: { status: 500 } })).toBe(false);
  });

  it('defines structured hierarchical query keys for all application domains', () => {
    expect(QUERY_KEYS.datasets.all).toEqual(['datasets']);
    expect(QUERY_KEYS.datasets.list({ all: true })).toEqual(['datasets', 'list', { all: true }]);
    expect(QUERY_KEYS.datasets.detail(42)).toEqual(['datasets', 'detail', 42]);

    expect(QUERY_KEYS.calculation.defaults(1)).toEqual(['calculation', 'defaults', 1]);
    expect(QUERY_KEYS.calculation.history(2)).toEqual(['calculation', 'history', 2]);

    expect(QUERY_KEYS.analytics.summary({ period: '7d' })).toEqual([
      'analytics',
      'summary',
      { period: '7d' },
    ]);
    expect(QUERY_KEYS.iot.devices).toEqual(['iot', 'devices']);
    expect(QUERY_KEYS.user.profile).toEqual(['user', 'profile']);
    expect(QUERY_KEYS.admin.users).toEqual(['admin', 'users']);
  });
});
