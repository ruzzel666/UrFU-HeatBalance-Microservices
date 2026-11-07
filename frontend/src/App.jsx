import { Routes, Route } from 'react-router-dom';
import { ConfigProvider, theme } from 'antd';
import ruRU from 'antd/locale/ru_RU';
import { createContext, useContext, useState, useEffect } from 'react';
import MainLayout from './components/MainLayout/MainLayout';
import { lazy, Suspense } from 'react';
import { Spin } from 'antd';
import ProtectedRoute from './components/ProtectedRoute';
import { UnitsProvider } from './context/UnitsContext';

// Dynamic code-splitting with React.lazy
const HomePage = lazy(() => import('./pages/HomePage/HomePage'));
const ChamberFurnacePage = lazy(() => import('./pages/ChamberFurnace/ChamberFurnacePage'));
const ConveyorFurnacePage = lazy(() => import('./pages/ConveyorFurnace/ConveyorFurnacePage'));
const DrumDryerPage = lazy(() => import('./pages/DrumDryer/DrumDryerPage'));
const ElectricFurnacePage = lazy(() => import('./pages/ElectricFurnace/ElectricFurnacePage'));
const LoginPage = lazy(() => import('./pages/Login/LoginPage'));
const RegisterPage = lazy(() => import('./pages/Register/RegisterPage'));
const AdminPanel = lazy(() => import('./pages/AdminPanel/AdminPanel'));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage'));
const IoTPanel = lazy(() => import('./pages/IoTPanel/IoTPanel'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage/AnalyticsPage'));

const PageLoader = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
    <Spin size="large" tip="Загрузка модуля..." />
  </div>
);

export const ThemeContext = createContext({
  themeName: 'light',
  setThemeName: () => {},
});

export const useTheme = () => useContext(ThemeContext);

const getAppTheme = (themeName) => {
  const isDark = themeName !== 'light';
  
  // Base primary colors for each theme
  let primaryColor = '#e8590c'; // default warm orange
  let layoutBgColor = '#f7f5f2'; // default light warm grey
  let containerBgColor = '#ffffff';

  if (themeName === 'dark') {
    primaryColor = '#ff7a45'; // brighter orange for dark mode
    layoutBgColor = '#0f172a'; // slate 900
    containerBgColor = '#1e293b'; // slate 800
  } else if (themeName === 'emerald') {
    primaryColor = '#10b981'; // emerald 500
    layoutBgColor = '#022c22'; // dark green
    containerBgColor = '#064e3b'; // emerald 800
  } else if (themeName === 'ocean') {
    primaryColor = '#0ea5e9'; // sky 500
    layoutBgColor = '#083344'; // dark blue
    containerBgColor = '#0c4a6e'; // ocean 800
  }

  return {
    algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: primaryColor,
      colorInfo: primaryColor,
      colorSuccess: '#52c41a',
      colorWarning: '#faad14',
      colorError: '#f5222d',
      borderRadius: 8,
      fontFamily:
        "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      fontSize: 14,
      colorBgLayout: layoutBgColor,
      colorBgContainer: containerBgColor,
      controlHeight: 38,
    },
    components: {
      Button: {
        primaryShadow: `0 4px 12px ${primaryColor}4d`,
        borderRadius: 8,
        controlHeight: 40,
      },
      Card: {
        borderRadiusLG: 12,
      },
      Input: {
        borderRadius: 8,
      },
      InputNumber: {
        borderRadius: 8,
      },
      Select: {
        borderRadius: 8,
      },
      Table: {
        borderRadius: 10,
        headerBg: isDark ? 'rgba(255, 255, 255, 0.04)' : `${primaryColor}0a`,
      },
      Menu: {
        darkItemBg: 'transparent',
        darkSubMenuItemBg: 'transparent',
      },
      Tabs: {
        inkBarColor: primaryColor,
        itemActiveColor: primaryColor,
        itemSelectedColor: primaryColor,
        itemHoverColor: isDark ? '#ff9c6e' : '#fa8c16',
      },
    },
  };
};



export default function App() {
  const [themeName, setThemeName] = useState(() => {
    return localStorage.getItem('theme') || 'light';
  });

  const handleThemeChange = (newTheme) => {
    setThemeName(newTheme);
    localStorage.setItem('theme', newTheme);
  };

  useEffect(() => {
    // Sync class on document.body
    document.body.className = '';
    document.body.classList.add(`theme-${themeName}`);
  }, [themeName]);

  return (
    <ThemeContext.Provider value={{ themeName, setThemeName: handleThemeChange }}>
      <UnitsProvider>
        <ConfigProvider theme={getAppTheme(themeName)} locale={ruRU}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              
              <Route element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }>
                <Route index element={<HomePage />} />
                <Route path="chamber-furnace" element={<ChamberFurnacePage />} />
                <Route path="conveyor-furnace" element={<ConveyorFurnacePage />} />
                <Route path="electric-furnace" element={<ElectricFurnacePage />} />
                <Route path="drum-dryer" element={<DrumDryerPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="admin" element={<AdminPanel />} />
                <Route path="iot" element={<IoTPanel />} />
                <Route path="analytics" element={<AnalyticsPage />} />
              </Route>
            </Routes>
          </Suspense>
        </ConfigProvider>
      </UnitsProvider>
    </ThemeContext.Provider>
  );
}


