import { useState, useEffect, useCallback } from 'react';
import { Layout, Menu, Typography, Button, Drawer, Tag, message, Tooltip } from 'antd';
import {
  HomeOutlined,
  FireOutlined,
  ExperimentOutlined,
  SlidersOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  CloseOutlined,
  LogoutOutlined,
  SettingOutlined,
  ThunderboltOutlined,
  ApiOutlined,
  FundOutlined,
  BookOutlined,
  ExportOutlined,
  LockOutlined,
  WarningOutlined,
  DisconnectOutlined,
  SyncOutlined,
  DiffOutlined,
  SunOutlined,
  MoonOutlined,
  CompassOutlined,
  BgColorsOutlined,
  DeploymentUnitOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useTheme } from '../../App';
import { getProfile } from '../../api/profileApi';
import ErrorBoundary from '../ErrorBoundary';
import { decodeJwtPayload, hasAdminRole } from '../AdminRoute';
import './MainLayout.css';

const { Header, Sider, Content, Footer } = Layout;
const { Text } = Typography;

const MOBILE_BREAKPOINT = 768;

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const { themeName, setThemeName } = useTheme();

  // Статус профиля и здоровья сетевого соединения/микросервисов
  const [profileStatus, setProfileStatus] = useState({
    loading: true,
    emailConfirmed: localStorage.getItem('email_confirmed') === 'true',
    twoFactorEnabled: localStorage.getItem('two_factor_enabled') === 'true',
  });

  const [networkHealth, setNetworkHealth] = useState({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    serviceStatus: 'healthy', // 'healthy' | 'degraded' | 'error'
    latency: null,
    lastChecked: null,
  });

  const checkHealthAndProfile = useCallback(async (manual = false) => {
    if (!navigator.onLine) {
      setNetworkHealth((prev) => ({ ...prev, isOnline: false }));
      if (manual) message.warning('Нет подключения к интернету');
      return;
    }

    const token = localStorage.getItem('auth_token');
    const startTime = Date.now();

    try {
      if (token) {
        const data = await getProfile();
        const latency = Date.now() - startTime;
        const confirmed = !!data.emailConfirmed;
        const twoFa = !!data.twoFactorEnabled;

        setProfileStatus({
          loading: false,
          emailConfirmed: confirmed,
          twoFactorEnabled: twoFa,
        });
        localStorage.setItem('email_confirmed', confirmed ? 'true' : 'false');
        localStorage.setItem('two_factor_enabled', twoFa ? 'true' : 'false');

        setNetworkHealth({
          isOnline: true,
          serviceStatus: latency > 3000 ? 'degraded' : 'healthy',
          latency,
          lastChecked: new Date(),
        });
        if (manual) message.success(`Микросервисы работают штатно (${latency} мс)`);
      } else {
        setNetworkHealth({
          isOnline: true,
          serviceStatus: 'healthy',
          latency: null,
          lastChecked: new Date(),
        });
      }
    } catch (err) {
      const isNetError = !err.response || err.code === 'ERR_NETWORK' || err.message?.includes('Network Error');
      setNetworkHealth({
        isOnline: !isNetError,
        serviceStatus: 'error',
        latency: null,
        lastChecked: new Date(),
      });
      if (manual) message.error('Сервер расчётов недоступен. Проверьте соединение.');
    }
  }, []);

  useEffect(() => {
    checkHealthAndProfile();

    let intervalTimer = null;

    const startTimer = () => {
      if (!intervalTimer && !document.hidden) {
        intervalTimer = setInterval(() => {
          if (!document.hidden) {
            checkHealthAndProfile();
          }
        }, 45000);
      }
    };

    const stopTimer = () => {
      if (intervalTimer) {
        clearInterval(intervalTimer);
        intervalTimer = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopTimer();
      } else {
        // Trigger immediate check when returning to visible
        checkHealthAndProfile();
        startTimer();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    startTimer();

    const handleProfileUpdate = () => checkHealthAndProfile();
    const handleOnline = () => {
      setNetworkHealth((prev) => ({ ...prev, isOnline: true }));
      checkHealthAndProfile();
    };
    const handleOffline = () => setNetworkHealth((prev) => ({ ...prev, isOnline: false }));
    const handleApiHealthChanged = (e) => {
      if (e.detail?.status === 'healthy') {
        setNetworkHealth((prev) => ({ ...prev, isOnline: true, serviceStatus: 'healthy' }));
      } else if (e.detail?.status === 'error') {
        setNetworkHealth((prev) => ({ ...prev, serviceStatus: 'error' }));
      }
    };

    window.addEventListener('profile_updated', handleProfileUpdate);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('api_health_changed', handleApiHealthChanged);
    window.addEventListener('focus', checkHealthAndProfile);

    return () => {
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('profile_updated', handleProfileUpdate);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('api_health_changed', handleApiHealthChanged);
      window.removeEventListener('focus', checkHealthAndProfile);
    };
  }, [checkHealthAndProfile]);

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        const payload = decodeJwtPayload(token);
        setIsAdmin(hasAdminRole(payload));







      } catch (e) {
        console.error('Error parsing token:', e);
      }
    }
  }, []);

  const activeMenuItems = [
    {
      key: '/',
      icon: <HomeOutlined />,
      label: 'Главная',
    },
    {
      key: '/conveyor-furnace',
      icon: <SlidersOutlined />,
      label: 'Конвейерная печь',
    },
    {
      key: '/chamber-furnace',
      icon: <FireOutlined />,
      label: 'Камерная печь',
    },
    {
      key: '/electric-furnace',
      icon: <ThunderboltOutlined />,
      label: 'Электрическая печь',
    },
    {
      key: '/drum-dryer',
      icon: <ExperimentOutlined />,
      label: 'Сушильный барабан',
    },
    {
      key: '/iot',
      icon: <ApiOutlined />,
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingRight: 4 }}>
          <span>IoT Панель</span>
          <Tag color="gold" style={{ fontSize: 10, lineHeight: '16px', padding: '0 5px', borderRadius: 4, margin: 0, fontWeight: 600, border: 'none' }}>
            бета
          </Tag>
        </span>
      ),
    },
    {
      key: '/analytics',
      icon: <FundOutlined />,
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingRight: 4 }}>
          <span>Аналитика</span>
          <Tag color="gold" style={{ fontSize: 10, lineHeight: '16px', padding: '0 5px', borderRadius: 4, margin: 0, fontWeight: 600, border: 'none' }}>
            бета
          </Tag>
        </span>
      ),
    },
  ];

  activeMenuItems.push({
    key: '/scenario-compare',
    icon: <DiffOutlined />,
    label: 'Сравнение A/B',
  });

  activeMenuItems.push({
    key: '/expert-system',
    icon: <DeploymentUnitOutlined />,
    label: 'Экспертная система',
  });

  if (isAdmin) {
    activeMenuItems.push({
      key: '/admin',
      icon: <SettingOutlined />,
      label: 'Администрирование',
    });
  }

  const themes = ['light', 'dark', 'emerald', 'ocean'];

  const toggleTheme = () => {
    const currentIndex = themes.indexOf(themeName);
    const nextIndex = (currentIndex + 1) % themes.length;
    setThemeName(themes[nextIndex]);
  };

  const getThemeIcon = (name) => {
    switch (name) {
      case 'light': return <SunOutlined aria-hidden="true" />;
      case 'dark': return <MoonOutlined aria-hidden="true" />;
      case 'emerald': return <CompassOutlined aria-hidden="true" />;
      case 'ocean': return <BgColorsOutlined aria-hidden="true" />;
      default: return <SunOutlined aria-hidden="true" />;
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('username');
    message.success('Вы вышли из системы.');
    navigate('/login');
  };

  /* Detect mobile */
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (mobile) {
        setCollapsed(true);
        setDrawerOpen(false);
      }
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  /* Close drawer on route change */
  useEffect(() => {
    if (isMobile) setDrawerOpen(false);
  }, [location.pathname, isMobile]);

  const currentKey = '/' + location.pathname.split('/').filter(Boolean).slice(0, 1).join('/');

  const getDocsUrl = () => {
    return import.meta.env.VITE_DOCS_URL || 'https://heatbalance.online';
  };

  const getBottomMenuItems = () => [
    {
      key: '/settings',
      icon: <SettingOutlined />,
      label: 'Настройки',
    },
    {
      key: 'docs',
      icon: <BookOutlined />,
      title: 'Документация',
      className: 'docs-menu-item',
      label: 'Документация',
    },
  ];

  const handleMenuClick = ({ key }) => {
    if (key === 'docs') {
      window.open(getDocsUrl(), '_blank', 'noopener,noreferrer');
      if (isMobile) setDrawerOpen(false);
      return;
    }
    navigate(key);
    if (isMobile) setDrawerOpen(false);
  };

  const toggleSidebar = () => {
    if (isMobile) {
      setDrawerOpen(!drawerOpen);
    } else {
      setCollapsed(!collapsed);
    }
  };

  /* Sidebar content — shared between Sider and Drawer */
  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="sider-logo" onClick={() => { navigate('/'); if (isMobile) setDrawerOpen(false); }}>
        <div className="logo-icon">
          <FireOutlined />
        </div>
        <div className="logo-text">
          <span className="logo-title">Тепловой баланс</span>
          <span className="logo-subtitle">Расчёт параметров</span>
        </div>
      </div>

      {/* Divider */}
      <div className="sider-divider" />

      {/* Navigation */}
      <Menu
        mode="inline"
        selectedKeys={[currentKey]}
        items={activeMenuItems}
        onClick={handleMenuClick}
        className="sider-menu"
      />

      {/* Bottom Menu Items: Settings & Documentation */}
      <div className="sider-settings-divider" style={{ height: '1px', margin: '4px 20px 8px', background: 'rgba(255, 255, 255, 0.08)' }} />
      <Menu
        mode="inline"
        selectedKeys={[currentKey]}
        items={getBottomMenuItems()}
        onClick={handleMenuClick}
        className="sider-settings-menu"
        style={{ background: 'transparent', borderInlineEnd: 'none', padding: '0 8px', marginBottom: '8px' }}
      />

      {/* Bottom info */}
      <div className="sider-footer">
        <Text className="sider-footer-text">
          УрФУ · 2026
        </Text>
      </div>
    </>
  );

  return (
    <Layout className="main-layout">
      {/* Desktop Sider */}
      {!isMobile && (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          width={260}
          collapsedWidth={72}
          trigger={null}
          className="main-sider"
        >
          {/* Logo — collapsed version */}
          <div className="sider-logo" onClick={() => navigate('/')}>
            <div className="logo-icon">
              <FireOutlined />
            </div>
            {!collapsed && (
              <div className="logo-text">
                <span className="logo-title">Тепловой баланс</span>
                <span className="logo-subtitle">Расчёт параметров</span>
              </div>
            )}
          </div>
          <div className="sider-divider" />
          <Menu
            mode="inline"
            selectedKeys={[currentKey]}
            items={activeMenuItems}
            onClick={handleMenuClick}
            className="sider-menu"
          />
          <div className="sider-settings-divider" style={{ height: '1px', margin: '4px 20px 8px', background: 'rgba(255, 255, 255, 0.08)' }} />
          <Menu
            mode="inline"
            selectedKeys={[currentKey]}
            items={getBottomMenuItems()}
            onClick={handleMenuClick}
            className="sider-settings-menu"
            style={{ background: 'transparent', borderInlineEnd: 'none', padding: '0 8px', marginBottom: '8px' }}
          />
          {!collapsed && (
            <div className="sider-footer">
              <Text className="sider-footer-text">
                УрФУ · 2026
              </Text>
            </div>
          )}
        </Sider>
      )}

      {/* Mobile Drawer */}
      {isMobile && (
        <Drawer
          placement="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          width={280}
          className="mobile-drawer"
          closable={false}
          styles={{ body: { padding: 0 } }}
          extra={
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={() => setDrawerOpen(false)}
              className="drawer-close-btn"
            />
          }
        >
          {sidebarContent}
        </Drawer>
      )}

      <Layout className={`main-content-layout ${isMobile ? 'mobile' : ''} ${!isMobile && collapsed ? 'collapsed' : ''} ${!isMobile && !collapsed ? 'expanded' : ''}`}>
        {/* Header */}
        <Header className="main-header">
          <Button
            type="text"
            icon={isMobile ? <MenuUnfoldOutlined /> : (collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />)}
            onClick={toggleSidebar}
            className="collapse-btn"
            id="sidebar-toggle"
          />
          <div className="header-right">
            {localStorage.getItem('username') && (
              <Text style={{ marginRight: 16, color: '#94a3b8' }} className="header-user-welcome">
                Привет, <strong>{localStorage.getItem('username')}</strong>
              </Text>
            )}
            {/* Комплексный индикатор: Здоровье микросервисов + Статус защиты аккаунта */}
            {(() => {
              let badgeClass = 'status-verified';
              let badgeTitle = 'Все микросервисы онлайн · Email подтверждён';
              let badgeText = 'Система расчётов';
              let badgeIcon = null;
              let handleClick = () => navigate('/settings');

              // 1. Приоритет: Проблемы сетевого соединения (Офлайн)
              if (!networkHealth.isOnline) {
                badgeClass = 'status-offline';
                badgeTitle = 'Нет подключения к интернету. Нажмите для повторной проверки.';
                badgeText = 'Офлайн';
                badgeIcon = <DisconnectOutlined style={{ fontSize: 13, color: '#ff4d4f' }} />;
                handleClick = () => checkHealthAndProfile(true);
              } 
              // 2. Приоритет: Сбой микросервисов расчёта
              else if (networkHealth.serviceStatus === 'error') {
                badgeClass = 'status-error';
                badgeTitle = 'Внимание: Сервер расчётов временно недоступен. Нажмите для повторного подключения.';
                badgeText = 'Сбой микросервисов';
                badgeIcon = <ApiOutlined style={{ fontSize: 13, color: '#ff4d4f' }} />;
                handleClick = () => checkHealthAndProfile(true);
              } 
              // 3. Приоритет: Повышенная задержка ответа микросервисов
              else if (networkHealth.serviceStatus === 'degraded') {
                badgeClass = 'status-degraded';
                badgeTitle = `Повышенная задержка микросервисов (${networkHealth.latency} мс). Расчёты могут выполняться дольше.`;
                badgeText = 'Задержка API';
                badgeIcon = <WarningOutlined style={{ fontSize: 13, color: '#fa8c16' }} />;
                handleClick = () => checkHealthAndProfile(true);
              } 
              // 4. Всё в порядке! Отображаем статус аккаунта и уровень безопасности
              else if (!profileStatus.emailConfirmed) {
                badgeClass = 'status-warning';
                badgeTitle = 'Микросервисы онлайн · Внимание: Email не подтверждён! Нажмите для перехода в настройки';
                badgeText = 'Подтвердите Email';
                badgeIcon = <WarningOutlined style={{ fontSize: 13, color: '#faad14' }} />;
                handleClick = () => navigate('/settings');
              } else if (profileStatus.twoFactorEnabled) {
                const pingText = networkHealth.latency ? `(${networkHealth.latency} мс)` : 'онлайн';
                badgeClass = 'status-protected';
                badgeTitle = `Микросервисы ${pingText} · Максимальная защита (2FA активна)`;
                badgeText = 'Максимальная защита';
                badgeIcon = <LockOutlined style={{ fontSize: 13, color: '#1890ff' }} />;
                handleClick = () => navigate('/settings');
              } else {
                const pingText = networkHealth.latency ? `(${networkHealth.latency} мс)` : 'онлайн';
                badgeTitle = `Все микросервисы ${pingText} · Email подтверждён (Рекомендуется включить 2FA)`;
                handleClick = () => navigate('/settings');
              }

              return (
                <Tooltip title={badgeTitle} placement="bottom">
                  <div 
                    className={`header-badge ${badgeClass}`} 
                    onClick={handleClick}
                    role="button"
                    tabIndex={0}
                    style={{ cursor: 'pointer' }}
                  >
                    <span className="badge-dot" />
                    {badgeIcon}
                    <Text className="badge-text">{badgeText}</Text>
                  </div>
                </Tooltip>
              );
            })()}
            <Button
              type="text"
              danger
              icon={<LogoutOutlined />}
              onClick={handleLogout}
              className="logout-btn"
              style={{ marginLeft: 8, display: 'flex', alignItems: 'center' }}
            >
              {!isMobile && 'Выйти'}
            </Button>
          </div>
        </Header>

        {/* Content */}
        <Content className="main-content">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </Content>

        {/* Footer */}
        <Footer className="main-footer">
          <Text type="secondary">
            © {new Date().getFullYear()} Разработка микросервисов расчёта теплотехнических параметров сушильных печей · УрФУ
          </Text>
        </Footer>
      </Layout>
    </Layout>
  );
}
