import { Navigate, useNavigate, Outlet } from 'react-router-dom';
import { Result, Button } from 'antd';

/**
 * Safely decodes the JWT payload handling base64url and UTF-8 encoding.
 * Returns null if token is missing, invalid, or malformed.
 */
export function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const pad = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(pad);
    const binaryStr = atob(padded);

    if (typeof TextDecoder !== 'undefined') {
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const decodedText = new TextDecoder('utf-8').decode(bytes);
      return JSON.parse(decodedText);
    }

    // Fallback for environments without TextDecoder
    const jsonPayload = decodeURIComponent(
      binaryStr
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

/**
 * Checks whether the JWT token payload has expired.
 * Compares payload.exp (in seconds) against current Date.now() (in milliseconds).
 */
export function isTokenExpired(payload) {
  if (!payload || typeof payload.exp !== 'number') {
    return true;
  }
  return payload.exp * 1000 <= Date.now();
}

/**
 * Checks whether user has the 'Admin' role claim.
 * Handles both single string ('Admin') and array of roles (['Admin', 'User']).
 */
export function hasAdminRole(payload) {
  if (!payload) {
    return false;
  }
  const roleClaim = payload.role || payload.roles;
  if (!roleClaim) {
    return false;
  }
  if (Array.isArray(roleClaim)) {
    return roleClaim.includes('Admin');
  }
  return roleClaim === 'Admin';
}

/**
 * AdminRoute access guard:
 * 1. Checks presence of 'auth_token' in localStorage.
 * 2. Checks token expiration (exp * 1000 > Date.now()). If expired, redirects to /login.
 * 3. Checks for 'Admin' role. If absent, renders Ant Design 403 Result screen.
 * 4. If authorized, renders children or <Outlet />.
 */
export default function AdminRoute({ children }) {
  const navigate = useNavigate();
  const token = localStorage.getItem('auth_token');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  const payload = decodeJwtPayload(token);

  if (!payload || isTokenExpired(payload)) {
    return <Navigate to="/login" replace />;
  }

  if (!hasAdminRole(payload)) {
    return (
      <div style={{ padding: '40px 20px', display: 'flex', justifyContent: 'center' }}>
        <Result
          status="403"
          title="403"
          subTitle="Доступ к панели администрирования ограничен ролью Администратора"
          extra={
            <Button type="primary" onClick={() => navigate('/')}>
              На главную
            </Button>
          }
        />
      </div>
    );
  }

  return children ? children : <Outlet />;
}
