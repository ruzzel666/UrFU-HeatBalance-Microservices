import { Routes, Route } from 'react-router-dom';
import { ConfigProvider, theme } from 'antd';
import ruRU from 'antd/locale/ru_RU';
import { createContext, useContext, useState, useEffect } from 'react';
import MainLayout from './components/MainLayout/MainLayout';
import HomePage from './pages/HomePage/HomePage';
import ChamberFurnacePage from './pages/ChamberFurnace/ChamberFurnacePage';
import ConveyorFurnacePage from './pages/ConveyorFurnace/ConveyorFurnacePage';
import DrumDryerPage from './pages/DrumDryer/DrumDryerPage';
import ElectricFurnacePage from './pages/ElectricFurnace/ElectricFurnacePage';
import LoginPage from './pages/Login/LoginPage';
import RegisterPage from './pages/Register/RegisterPage';
import ProtectedRoute from './components/ProtectedRoute';
import AdminPanel from './pages/AdminPanel/AdminPanel';
import SettingsPage from './pages/Settings/SettingsPage';
import IoTPanel from './pages/IoTPanel/IoTPanel';
import { UnitsProvider } from './context/UnitsContext';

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

import AnalyticsPage from './pages/AnalyticsPage/AnalyticsPage';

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
        </ConfigProvider>
      </UnitsProvider>
    </ThemeContext.Provider>
  );
}


