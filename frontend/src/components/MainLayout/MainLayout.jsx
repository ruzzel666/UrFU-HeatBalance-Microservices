import { useState, useEffect } from 'react';
import { Layout, Menu, Typography, Button, Drawer, Tag, message } from 'antd';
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
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useTheme } from '../../App';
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

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        const payload = JSON.parse(jsonPayload);
        const roles = payload.role || payload.roles;
        setIsAdmin(Array.isArray(roles) ? roles.includes('Admin') : roles === 'Admin');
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
      case 'light': return <span>☀️</span>;
      case 'dark': return <span>🌙</span>;
      case 'emerald': return <span>🌿</span>;
      case 'ocean': return <span>🌊</span>;
      default: return <span>☀️</span>;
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

  const getBottomMenuItems = (isDesktopExpanded) => [
    {
      key: '/settings',
      icon: <SettingOutlined />,
      label: 'Настройки',
    },
    {
      key: 'docs',
      icon: isDesktopExpanded ? null : <BookOutlined />,
      title: 'Документация',
      className: `docs-menu-item ${isDesktopExpanded ? 'docs-no-icon' : ''}`,
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingRight: 4 }}>
          <span>Документация</span>
          <ExportOutlined className="docs-external-icon" style={{ fontSize: 12, opacity: 0.7, marginLeft: 6 }} />
        </span>
      ),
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
        items={getBottomMenuItems(false)}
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
            items={getBottomMenuItems(!collapsed)}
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
            <div className="header-badge">
              <span className="badge-dot" />
              <Text className="badge-text">Система расчётов</Text>
            </div>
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
          <Outlet />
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
