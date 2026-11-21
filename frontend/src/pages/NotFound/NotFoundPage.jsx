import { useState, useEffect, useMemo, useCallback } from 'react';
import { Button, Tooltip, message, Dropdown } from 'antd';
import {
  HomeOutlined,
  ArrowLeftOutlined,
  ReloadOutlined,
  CopyOutlined,
  CompassOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FireOutlined,
  DownOutlined,
  UpOutlined,
  BgColorsOutlined,
  ApiOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation, useSearchParams, useInRouterContext } from 'react-router-dom';
import axios from 'axios';
import { useTheme } from '../../context/ThemeContext';
import './NotFoundPage.css';

/**
 * Technical SVG Schematic of an Industrial Furnace / Heat Balance circuit.
 * Visualizes the system state (Normal, Broken link, Sensor loss).
 */
function SchematicGraphic({ mode }) {
  const isBroken = mode === '404' || mode === 'offline' || mode === '503' || mode === 'error';
  const isOffline = mode === 'offline';
  const isServer = mode === '503' || mode === 'server-error';

  return (
    <div className="system-error-graphic-wrap">
      <svg
        className="system-error-svg"
        viewBox="0 0 240 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Background Grid Pattern */}
        <defs>
          <pattern id="diagGrid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--border-color)" strokeWidth="0.5" strokeOpacity="0.6" />
          </pattern>
        </defs>
        <rect width="240" height="180" fill="url(#diagGrid)" rx="6" />

        {/* Furnace Chamber Outline */}
        <rect x="25" y="45" width="60" height="90" rx="4" className="svg-node" />
        <text x="55" y="93" textAnchor="middle" className="svg-text" fontWeight="600">
          ПЕЧЬ
        </text>

        {/* Sensor Node T1 */}
        <circle cx="55" cy="62" r="5" className="svg-node" />
        <text x="55" y="52" textAnchor="middle" className="svg-text" fontSize="8">
          T₁
        </text>

        {/* Primary Heat Flow Line */}
        <line x1="85" y1="90" x2="115" y2="90" className="svg-pipe-active" />

        {/* Intermediate Controller / Heat Exchanger */}
        <rect x="115" y="65" width="45" height="50" rx="4" className="svg-node" />
        <text x="137" y="93" textAnchor="middle" className="svg-text" fontSize="9">
          ТО
        </text>

        {/* Connection to Gateway / Consumer Node */}
        {isBroken ? (
          <>
            {/* Broken / Disconnected Line */}
            <line x1="160" y1="90" x2="180" y2="90" className="svg-pipe" strokeDasharray="3 3" />
            {/* Disconnect indicator */}
            <path
              d="M178 84 L186 96 M186 84 L178 96"
              stroke={isOffline ? 'var(--color-gold)' : isServer ? '#f5222d' : 'var(--color-primary)'}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line x1="190" y1="90" x2="210" y2="90" className="svg-pipe" strokeDasharray="3 3" opacity="0.4" />
          </>
        ) : (
          <line x1="160" y1="90" x2="210" y2="90" className="svg-pipe-active" />
        )}

        {/* Target Node: Gateway / Client Interface */}
        <rect
          x="195"
          y="72"
          width="32"
          height="36"
          rx="3"
          className={isBroken ? 'svg-node-alert' : 'svg-node'}
          stroke={isOffline ? 'var(--color-gold)' : isServer ? '#f5222d' : 'var(--color-primary)'}
        />
        <text x="211" y="93" textAnchor="middle" className="svg-text" fontSize="8" fontWeight="bold">
          API
        </text>

        {/* Telemetry Sensor P2 */}
        <circle
          cx="137"
          cy="48"
          r="4"
          className={isBroken ? 'svg-node-alert' : 'svg-node'}
          stroke={isOffline ? 'var(--color-gold)' : 'var(--color-primary)'}
        />
        <line x1="137" y1="52" x2="137" y2="65" className="svg-pipe" strokeDasharray="2 2" />
        <text x="137" y="40" textAnchor="middle" className="svg-text" fontSize="8">
          P₂
        </text>
      </svg>
      <div className="system-error-graphic-caption">
        {mode === 'offline' && '[ СТАТУС: ОБРЫВ КАНАЛА СВЯЗИ ]'}
        {mode === '503' && '[ СТАТУС: ТАЙМАУТ ШЛЮЗА МИКРОСЕРВИСОВ ]'}
        {mode === 'error' && '[ СТАТУС: КРИТИЧЕСКИЙ СБОЙ ВЫЧИСЛИТЕЛЯ ]'}
        {mode === '404' && '[ СТАТУС: МАРШРУТ НЕ ОБНАРУЖЕН ]'}
      </div>
    </div>
  );
}

/**
 * Core Presentation Component for System Error & Not Found views.
 */
function NotFoundCore({
  type: initialType,
  statusCode: initialCode,
  title: customTitle,
  subTitle: customSubTitle,
  error = null,
  errorInfo = null,
  onRetry = null,
  standalone: forceStandalone = false,
  navigate,
  location,
  searchParams,
}) {
  const { setThemeName } = useTheme();

  const handleThemeChange = (newTheme) => {
    if (setThemeName) {
      setThemeName(newTheme);
    } else {
      localStorage.setItem('theme', newTheme);
      document.body.className = '';
      document.body.classList.add(`theme-${newTheme}`);
    }
  };

  // Browser network status
  const [isOnline, setIsOnline] = useState(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      message.success('Сетевое соединение восстановлено');
    };
    const handleOffline = () => {
      setIsOnline(false);
      message.warning('Потеряно сетевое подключение');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Determine active display mode
  const queryType = searchParams.get('type') || searchParams.get('mode');
  const queryStatus = searchParams.get('status');

  const [activeMode, setActiveMode] = useState(() => {
    if (queryType) return queryType;
    if (initialType) return initialType;
    if (!isOnline) return 'offline';
    if (initialCode === 503 || queryStatus === '503') return '503';
    if (initialCode === 500 || queryStatus === '500') return '503';
    return '404';
  });

  // Keep activeMode synchronized when network drops
  useEffect(() => {
    if (!isOnline && activeMode !== 'offline') {
      setActiveMode('offline');
    }
  }, [isOnline, activeMode]);

  // Diagnostics panel state
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [pingState, setPingState] = useState({
    loading: false,
    latency: null,
    success: null,
    message: null,
  });

  // Base API URL from environment or fallback
  const apiBaseUrl = useMemo(() => {
    if (import.meta.env?.VITE_API_BASE_URL) return import.meta.env.VITE_API_BASE_URL;
    if (typeof window !== 'undefined') {
      return `http://${window.location.hostname}:5000/api`;
    }
    return 'http://localhost:5000/api';
  }, []);

  // Live Ping Test against API backend
  const handleTestConnection = useCallback(async () => {
    setPingState({ loading: true, latency: null, success: null, message: 'Опрос шлюза...' });
    const startTime = performance.now();

    try {
      const healthEndpoint = apiBaseUrl.replace(/\/api\/?$/, '') + '/health';
      await axios.get(healthEndpoint, { timeout: 4000 });
      const elapsed = Math.round(performance.now() - startTime);

      setPingState({
        loading: false,
        latency: elapsed,
        success: true,
        message: `Шлюз доступен (${elapsed} мс, 200 OK)`,
      });
      message.success(`Связь с микросервисами установлена: ${elapsed} мс`);
    } catch (err) {
      const elapsed = Math.round(performance.now() - startTime);
      const isTimeout = err.code === 'ECONNABORTED';
      const statusText = isTimeout
        ? 'Таймаут (сервер не ответил за 4 сек)'
        : err.response
        ? `Ответ сервера: HTTP ${err.response.status}`
        : 'Сбой соединения (ERR_CONNECTION_REFUSED)';

      setPingState({
        loading: false,
        latency: elapsed,
        success: false,
        message: statusText,
      });
      message.error(`Проверка шлюза: ${statusText}`);
    }
  }, [apiBaseUrl]);

  // Copy diagnostics report to clipboard
  const handleCopyDiagnostics = useCallback(() => {
    const report = {
      timestamp: new Date().toISOString(),
      mode: activeMode,
      url: typeof window !== 'undefined' ? window.location.href : '',
      pathname: location?.pathname || '/',
      search: location?.search || '',
      navigatorOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      apiGateway: apiBaseUrl,
      lastPing: pingState,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      deviceId: typeof localStorage !== 'undefined' ? localStorage.getItem('app_device_id') || 'unknown' : 'unknown',
      errorMessage: error?.message || null,
      errorStack: error?.stack || null,
    };

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(JSON.stringify(report, null, 2));
        message.success('Диагностический отчёт скопирован в буфер обмена');
      }
    } catch {
      message.info('Не удалось скопировать отчёт автоматически');
    }
  }, [activeMode, location, apiBaseUrl, pingState, error]);

  // Mode-specific configuration
  const modeConfig = useMemo(() => {
    switch (activeMode) {
      case 'offline':
        return {
          code: 'OFFLINE',
          badgeClass: 'status-offline',
          badgeText: '[NET_DISCONNECTED]',
          title: customTitle || 'Обрыв связи с промышленной сетью',
          description:
            customSubTitle ||
            'Потеряно сетевое соединение с брокером или локальной сетью предприятия. Проверьте кабельное/беспроводное подключение или статус сетевого шлюза.',
          actionText: 'Проверить связь',
        };
      case '503':
      case 'server-error':
        return {
          code: 'HTTP 503',
          badgeClass: 'status-server',
          badgeText: '[SRV_UNAVAILABLE]',
          title: customTitle || 'Серверный кластер временно недоступен',
          description:
            customSubTitle ||
            'Микросервисы теплового баланса или API-шлюз не отвечают на запросы. Возможно, ведутся регламентные работы, обновление или перезапуск контейнеров.',
          actionText: 'Повторить запрос',
        };
      case 'error':
        return {
          code: 'ERR_CRASH',
          badgeClass: 'status-server',
          badgeText: '[SYS_COMPONENT_FAULT]',
          title: customTitle || 'Сбой выполнения компонента интерфейса',
          description:
            customSubTitle ||
            'В процессе рендеринга данных возникло непредвиденное исключение. Вы можете перезагрузить модуль или вернуться на главную панель.',
          actionText: 'Перезагрузить модуль',
        };
      case '404':
      default:
        return {
          code: 'HTTP 404',
          badgeClass: 'status-404',
          badgeText: '[ERR_ROUTE_NOT_FOUND]',
          title: customTitle || 'Маршрут не существует или узел отключён',
          description:
            customSubTitle ||
            'Запрошенный технологический модуль, расчёт или страница не обнаружены в реестре системы. Проверьте корректность введённого URL или перейдите к доступным агрегатам.',
          actionText: 'На главную',
        };
    }
  }, [activeMode, customTitle, customSubTitle]);

  const isStandalone = forceStandalone || location?.pathname === '/404' || location?.pathname === '/error';

  // Navigation shortcuts
  const quickLinks = [
    { label: 'Главная (Сводка)', path: '/' },
    { label: 'Шахтная печь', path: '/chamber-furnace' },
    { label: 'Конвейерная печь', path: '/conveyor-furnace' },
    { label: 'Электропечь', path: '/electric-furnace' },
    { label: 'Барабанное сушило', path: '/drum-dryer' },
    { label: 'IoT-мониторинг', path: '/iot' },
    { label: 'Аналитика', path: '/analytics' },
  ];

  const themeMenuItems = [
    { key: 'light', label: 'Светлая тема (Classic Orange)' },
    { key: 'dark', label: 'Тёмная тема (Dark Slate)' },
    { key: 'emerald', label: 'Изумрудная (Emerald Eco)' },
    { key: 'ocean', label: 'Океан (Deep Ocean)' },
  ];

  return (
    <div className={`system-error-page-container ${isStandalone ? 'is-standalone' : ''}`}>
      {/* Standalone Navigation Bar */}
      {isStandalone && (
        <header className="system-error-standalone-nav">
          <div className="system-error-brand-wrap" onClick={() => navigate('/')}>
            <div className="system-error-brand-icon">
              <FireOutlined />
            </div>
            <span>ТеплоБаланс · Инженерный комплекс</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Dropdown
              menu={{
                items: themeMenuItems,
                onClick: ({ key }) => handleThemeChange(key),
              }}
              trigger={['click']}
            >
              <Button size="small" icon={<BgColorsOutlined />}>
                Тема
              </Button>
            </Dropdown>

            <Button
              type="primary"
              size="small"
              icon={<HomeOutlined />}
              onClick={() => navigate('/')}
            >
              На главную
            </Button>
          </div>
        </header>
      )}

      {/* Main Error Card */}
      <section className="system-error-card" aria-labelledby="system-error-title">
        {/* Card Header */}
        <header className="system-error-header">
          <div className="system-error-kicker-group">
            <span className="system-error-kicker">
              <CompassOutlined /> Инженерная диагностика · Маршрутизация и связь
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className={`system-error-status-badge ${modeConfig.badgeClass}`}>
                {modeConfig.code}
              </span>
              <span className="system-error-status-badge">
                {modeConfig.badgeText}
              </span>
            </div>
          </div>

          {/* Mode Switcher / QA Simulator */}
          <div className="system-error-mode-selector" title="Переключение режима для проверки отображения">
            <button
              type="button"
              className={`system-error-mode-btn ${activeMode === '404' ? 'is-active' : ''}`}
              onClick={() => setActiveMode('404')}
            >
              404
            </button>
            <button
              type="button"
              className={`system-error-mode-btn ${activeMode === 'offline' ? 'is-active' : ''}`}
              onClick={() => setActiveMode('offline')}
            >
              Офлайн
            </button>
            <button
              type="button"
              className={`system-error-mode-btn ${activeMode === '503' ? 'is-active' : ''}`}
              onClick={() => setActiveMode('503')}
            >
              503
            </button>
            <button
              type="button"
              className={`system-error-mode-btn ${activeMode === 'error' ? 'is-active' : ''}`}
              onClick={() => setActiveMode('error')}
            >
              Сбой
            </button>
          </div>
        </header>

        {/* Visual Graphic & Content Grid */}
        <div className="system-error-grid">
          {/* Schematic Diagram */}
          <SchematicGraphic mode={activeMode} />

          {/* Description & Main Actions */}
          <div className="system-error-content">
            <div className="system-error-code-badge">
              <span>УЗЕЛ: [ {location?.pathname || '/'} ]</span>
            </div>

            <h1 id="system-error-title" className="system-error-title">
              {modeConfig.title}
            </h1>

            <p className="system-error-description">
              {modeConfig.description}
            </p>

            {/* Action Buttons */}
            <div className="system-error-actions">
              <Button
                type="primary"
                icon={<HomeOutlined />}
                className="system-error-btn-primary"
                onClick={() => navigate('/')}
              >
                На главную панель
              </Button>

              <Button
                icon={<ArrowLeftOutlined />}
                className="system-error-btn-secondary"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.history?.length > 1) {
                    navigate(-1);
                  } else {
                    navigate('/');
                  }
                }}
              >
                Вернуться назад
              </Button>

              <Button
                icon={<ReloadOutlined spin={pingState.loading} />}
                className="system-error-btn-secondary"
                onClick={() => {
                  if (onRetry) {
                    onRetry();
                  } else {
                    handleTestConnection();
                  }
                }}
              >
                {modeConfig.actionText}
              </Button>
            </div>
          </div>
        </div>

        {/* Quick Navigation Shortcuts */}
        <div className="system-error-quicknav">
          <div className="system-error-quicknav-title">
            Доступные технологические модули и агрегаты:
          </div>
          <div className="system-error-quicknav-items">
            {quickLinks.map((item) => (
              <a
                key={item.path}
                className="system-error-quicklink"
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.path);
                }}
                href={item.path}
              >
                <FireOutlined style={{ fontSize: 11, color: 'var(--color-primary)' }} />
                <span>{item.label}</span>
              </a>
            ))}
          </div>
        </div>

        {/* Technical Diagnostics Accordion */}
        <div className="system-error-diagnostics-box">
          <div
            className="system-error-diagnostics-header"
            onClick={() => setDiagnosticsOpen(!diagnosticsOpen)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setDiagnosticsOpen(!diagnosticsOpen);
              }
            }}
          >
            <div className="system-error-diagnostics-title">
              <ApiOutlined />
              <span>Телеметрия и техническая диагностика узла</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {diagnosticsOpen ? 'Скрыть параметры' : 'Показать параметры'}
              </span>
              {diagnosticsOpen ? <UpOutlined style={{ fontSize: 10 }} /> : <DownOutlined style={{ fontSize: 10 }} />}
            </div>
          </div>

          {diagnosticsOpen && (
            <div className="system-error-diagnostics-body">
              <div className="system-error-diagnostics-grid">
                <div className="system-error-diag-item">
                  <span className="system-error-diag-label">Текущий маршрут (Path)</span>
                  <Tooltip title={location?.pathname || '/'}>
                    <span className="system-error-diag-val">{location?.pathname || '/'}</span>
                  </Tooltip>
                </div>

                <div className="system-error-diag-item">
                  <span className="system-error-diag-label">Шлюз микросервисов (API)</span>
                  <Tooltip title={apiBaseUrl}>
                    <span className="system-error-diag-val">{apiBaseUrl}</span>
                  </Tooltip>
                </div>

                <div className="system-error-diag-item">
                  <span className="system-error-diag-label">Сетевой статус (Browser Online)</span>
                  <span className={`system-error-diag-val ${isOnline ? 'status-online' : 'status-offline'}`}>
                    {isOnline ? '● Подключено (Online)' : '○ Отключено (Offline)'}
                  </span>
                </div>

                <div className="system-error-diag-item">
                  <span className="system-error-diag-label">Фиксация события (Timestamp)</span>
                  <span className="system-error-diag-val">
                    {new Date().toLocaleTimeString()}
                  </span>
                </div>
              </div>

              {/* Ping tool & Copy Report */}
              <div className="system-error-ping-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Button
                    size="small"
                    icon={<ReloadOutlined spin={pingState.loading} />}
                    onClick={handleTestConnection}
                    loading={pingState.loading}
                  >
                    Тест доступности API
                  </Button>

                  {pingState.message && (
                    <span className="system-error-ping-result">
                      {pingState.success ? (
                        <CheckCircleOutlined style={{ color: 'var(--color-success)' }} />
                      ) : (
                        <CloseCircleOutlined style={{ color: '#f5222d' }} />
                      )}
                      <span>{pingState.message}</span>
                    </span>
                  )}
                </div>

                <Button
                  size="small"
                  icon={<CopyOutlined />}
                  onClick={handleCopyDiagnostics}
                >
                  Скопировать диагностику
                </Button>
              </div>

              {/* Stack Trace / Error Details if passed from ErrorBoundary */}
              {error && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#f5222d', marginBottom: 6 }}>
                    Стек вызовов исключения:
                  </div>
                  <pre className="system-error-stack-trace">
                    {error.name}: {error.message}
                    {'\n'}
                    {error.stack}
                    {errorInfo?.componentStack && `\n\nComponent Stack:${errorInfo.componentStack}`}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Standalone Footer */}
      {isStandalone && (
        <footer className="system-error-footer">
          <span>Программный комплекс расчёта тепловых балансов металлургических печей и сушил · UrFU</span>
        </footer>
      )}
    </div>
  );
}

/**
 * Nested router wrapper when used inside BrowserRouter/MemoryRouter.
 */
function NotFoundWithRouter(props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  return (
    <NotFoundCore
      {...props}
      navigate={navigate}
      location={location}
      searchParams={searchParams}
    />
  );
}

/**
 * Fallback wrapper when used outside React Router (e.g. standalone ErrorBoundary or test).
 */
function NotFoundWithoutRouter(props) {
  const fallbackNavigate = (to) => {
    if (typeof window !== 'undefined') {
      if (typeof to === 'number') {
        window.history.go(to);
      } else {
        window.location.href = to;
      }
    }
  };

  const fallbackLocation = {
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
  };

  const fallbackSearchParams = new URLSearchParams(
    typeof window !== 'undefined' ? window.location.search : ''
  );

  return (
    <NotFoundCore
      {...props}
      navigate={fallbackNavigate}
      location={fallbackLocation}
      searchParams={fallbackSearchParams}
    />
  );
}

/**
 * Universal NotFound & System Error Component.
 * Automatically adapts whether rendered inside or outside React Router.
 */
export default function NotFoundPage(props) {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <NotFoundWithRouter {...props} />;
  }
  return <NotFoundWithoutRouter {...props} />;
}
