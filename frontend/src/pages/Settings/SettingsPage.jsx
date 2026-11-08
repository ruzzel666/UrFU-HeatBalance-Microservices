import { useState, useEffect, useCallback } from 'react';
import { Tabs, Typography, message } from 'antd';
import {
  SettingOutlined,
  UserOutlined,
  LockOutlined,
  DesktopOutlined,
  BgColorsOutlined,
  ExperimentOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import { getProfile } from '../../api/profileApi';
import {
  ProfileTab,
  SecurityTab,
  DevicesTab,
  AppearanceTab,
  UnitsConfigTab,
  SystemConfigTab,
} from './tabs';
import './SettingsPage.css';

const { Title, Paragraph } = Typography;

export default function SettingsPage() {
  const [profile, setProfile] = useState(null);
  const [loadingData, setLoadingData] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoadingData(true);
    try {
      const data = await getProfile();
      setProfile(data);
    } catch (err) {
      console.error('Failed to load profile:', err);
      message.error('Не удалось загрузить данные профиля');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const tabItems = [
    {
      key: 'profile',
      label: (
        <span>
          <UserOutlined />
          Профиль
        </span>
      ),
      children: (
        <ProfileTab
          profile={profile}
          loadingData={loadingData}
          onProfileUpdated={loadProfile}
        />
      ),
    },
    {
      key: 'security',
      label: (
        <span>
          <LockOutlined />
          Безопасность и 2FA
        </span>
      ),
      children: (
        <SecurityTab
          profile={profile}
          onProfileUpdated={loadProfile}
        />
      ),
    },
    {
      key: 'devices',
      label: (
        <span>
          <DesktopOutlined />
          Устройства и сессии
        </span>
      ),
      children: (
        <DevicesTab
          profile={profile}
        />
      ),
    },
    {
      key: 'appearance',
      label: (
        <span>
          <BgColorsOutlined />
          Интерфейс и темы
        </span>
      ),
      children: (
        <AppearanceTab />
      ),
    },
    {
      key: 'units',
      label: (
        <span>
          <ExperimentOutlined />
          Инженерные единицы
        </span>
      ),
      children: (
        <UnitsConfigTab />
      ),
    },
    {
      key: 'system',
      label: (
        <span>
          <ToolOutlined />
          Диагностика и система
        </span>
      ),
      children: (
        <SystemConfigTab />
      ),
    },
  ];

  return (
    <div className="settings-page-container">
      {/* Page Header */}
      <div className="settings-header animate-fade-in-up">
        <div className="settings-header-icon">
          <SettingOutlined />
        </div>
        <div>
          <Title level={2} className="settings-title">Настройки системы</Title>
          <Paragraph className="settings-subtitle">
            Управление параметрами аккаунта, безопасностью, оформлением, физическими единицами расчёта и кластером платформы
          </Paragraph>
        </div>
      </div>

      {/* Modular Settings Tabs */}
      <Tabs
        defaultActiveKey="profile"
        className="settings-tabs animate-fade-in-up delay-1"
        items={tabItems}
      />
    </div>
  );
}
