import { Routes, Route } from 'react-router-dom';
import { ConfigProvider, theme } from 'antd';
import ruRU from 'antd/locale/ru_RU';
import { useState, useEffect, Suspense } from 'react';
import { Spin } from 'antd';
import MainLayout from './components/MainLayout/MainLayout';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import { UnitsProvider } from './context/UnitsContext';
import { ThemeContext, useTheme } from './context/ThemeContext';
import { lazyWithRetry } from './utils/lazyWithRetry';
import ErrorBoundary from './components/ErrorBoundary';
import NotFoundPage from './pages/NotFound/NotFoundPage';
import { QueryClientProvider } from '@tanstack/react-query';
import queryClient from './queryClient';

// Re-export for any existing components importing from App.jsx
export { ThemeContext, useTheme };

// Dynamic code-splitting with resilient lazyWithRetry
const HomePage = lazyWithRetry(() => import('./pages/HomePage/HomePage'));
const ChamberFurnacePage = lazyWithRetry(() => import('./pages/ChamberFurnace/ChamberFurnacePage'));
const ConveyorFurnacePage = lazyWithRetry(() => import('./pages/ConveyorFurnace/ConveyorFurnacePage'));
const DrumDryerPage = lazyWithRetry(() => import('./pages/DrumDryer/DrumDryerPage'));
const ElectricFurnacePage = lazyWithRetry(() => import('./pages/ElectricFurnace/ElectricFurnacePage'));
const LoginPage = lazyWithRetry(() => import('./pages/Login/LoginPage'));
const RegisterPage = lazyWithRetry(() => import('./pages/Register/RegisterPage'));
const AdminPanel = lazyWithRetry(() => import('./pages/AdminPanel/AdminPanel'));
const SettingsPage = lazyWithRetry(() => import('./pages/Settings/SettingsPage'));
const IoTPanel = lazyWithRetry(() => import('./pages/IoTPanel/IoTPanel'));
const AnalyticsPage = lazyWithRetry(() => import('./pages/AnalyticsPage/AnalyticsPage'));
const ScenarioCompareView = lazyWithRetry(() => import('./pages/ScenarioCompare/ScenarioCompareView'));
const ExpertSystemPage = lazyWithRetry(() => import('./pages/ExpertSystem/ExpertSystemPage'));

const PageLoader = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
    <Spin size="large" tip="Загрузка модуля..." />
  </div>
);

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
    <QueryClientProvider client={queryClient}>
      <ThemeContext.Provider value={{ themeName, setThemeName: handleThemeChange }}>
        <UnitsProvider>
          <ConfigProvider theme={getAppTheme(themeName)} locale={ruRU}>
            <ErrorBoundary>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  {/* Public Authentication Routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

                  {/* Dedicated Error / Standalone Diagnostic Routes */}
                  <Route path="/404" element={<NotFoundPage standalone />} />
                  <Route path="/error" element={<NotFoundPage standalone />} />
                  
                  {/* Protected Workspace Layout Routes */}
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
                    <Route path="admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />
                    <Route path="iot" element={<IoTPanel />} />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="scenario-compare" element={<ScenarioCompareView />} />
                    <Route path="compare" element={<ScenarioCompareView />} />
                    <Route path="expert-system" element={<ExpertSystemPage />} />
                    
                    {/* Catch-all inside workspace for authenticated users */}
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>

                  {/* Fallback route outside workspace for unauthenticated users */}
                  <Route path="*" element={<NotFoundPage standalone />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </ConfigProvider>
        </UnitsProvider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}
