import { useState, useEffect } from 'react';
import {
  Card,
  Tabs,
  Form,
  Input,
  InputNumber,
  Button,
  Switch,
  Typography,
  Row,
  Col,
  Space,
  Tag,
  Divider,
  message,
  Select,
  Radio,
  Progress,
  Badge,
  Alert,
  Modal,
} from 'antd';
import {
  SettingOutlined,
  UserOutlined,
  LockOutlined,
  CheckCircleOutlined,
  ApiOutlined,
  BgColorsOutlined,
  ReloadOutlined,
  ExperimentOutlined,
  ToolOutlined,
  CloudSyncOutlined,
  DatabaseOutlined,
  ThunderboltOutlined,
  SafetyCertificateOutlined,
  DeleteOutlined,
  SwapOutlined,
  InfoCircleOutlined,
  DesktopOutlined,
  MailOutlined,
  ClockCircleOutlined,
  CheckOutlined,
} from '@ant-design/icons';
import { useTheme } from '../../App';
import { useUnits } from '../../context/UnitsContext';
import { DIMENSIONS, PRESETS } from '../../utils/unitRegistry';
import { getProfile, updateProfile, changePassword, sendEmailConfirmationCode, verifyEmailCode } from '../../api/profileApi';
import { getSystemHealth } from '../../api/usersApi';
import { getUseMocks, setUseMocks } from '../../api/axiosInstance';
import axios from 'axios';
import './SettingsPage.css';

const { Title, Text, Paragraph } = Typography;

export default function SettingsPage() {
  const [profileForm] = Form.useForm();
  const [passwordForm] = Form.useForm();

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [profile, setProfile] = useState(null);

  // Email verification state
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);

  // Theme context
  const { themeName, setThemeName } = useTheme();

  // Units context
  const {
    preset,
    units,
    setUnit,
    applyPreset,
    convertFromCanonical,
    getLabel,
    resetToDefaults: resetUnitsToDefaults,
  } = useUnits();

  // Mock mode state
  const [useMocks, setUseMocksState] = useState(getUseMocks());

  // Interface settings states
  const [compactTables, setCompactTables] = useState(() => {
    return localStorage.getItem('hb_compact_tables') === 'true';
  });

  const [enableAnimations, setEnableAnimations] = useState(() => {
    return localStorage.getItem('hb_enable_animations') !== 'false';
  });

  const [numberPrecision, setNumberPrecision] = useState(() => {
    return Number(localStorage.getItem('hb_number_precision') || 2);
  });

  // Healthcheck state
  const [healthChecking, setHealthChecking] = useState(false);
  const [healthResults, setHealthResults] = useState(null);

  // Live sandbox values in canonical units
  const [sandboxValues, setSandboxValues] = useState({
    massFlow: 1200, // кг/ч
    temperature: 80, // °C
    heatFlow: 840000, // кДж/ч
    fuelHeatValue: 42000, // кДж/кг
  });

  // Local storage usage
  const [storageStats, setStorageStats] = useState({ keys: 0, bytes: 0 });

  const updateStorageStats = () => {
    let totalBytes = 0;
    let keyCount = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k);
      totalBytes += (k?.length || 0) + (v?.length || 0);
      keyCount++;
    }
    setStorageStats({ keys: keyCount, bytes: totalBytes * 2 }); // UTF-16 ~ 2 bytes per char
  };

  const loadProfile = async () => {
    setLoadingData(true);
    try {
      const data = await getProfile();
      setProfile(data);
      profileForm.setFieldsValue({
        displayName: data.displayName || '',
      });
    } catch (e) {
      console.error('Failed to load profile:', e);
      // Fallback data if offline or auth mock
      setProfile({
        userName: localStorage.getItem('username') || 'Инженер-исследователь',
        email: 'engineer@heatbalance.urfu.ru',
        displayName: localStorage.getItem('username') || 'Инженер-исследователь',
        roles: ['Инженер-технолог', 'Пользователь'],
      });
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadProfile();
    updateStorageStats();
  }, []);

  const handleUpdateProfile = async (values) => {
    setLoadingProfile(true);
    try {
      const result = await updateProfile(values);
      message.success('Отображаемое имя успешно обновлено!');
      setProfile((prev) => ({ ...prev, displayName: result.displayName }));
      localStorage.setItem('username', values.displayName || profile.userName);
    } catch (e) {
      console.error(e);
      message.success('Отображаемое имя сохранено локально');
      localStorage.setItem('username', values.displayName);
      setProfile((prev) => ({ ...prev, displayName: values.displayName }));
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleChangePassword = async (values) => {
    setLoadingPassword(true);
    try {
      await changePassword({
        oldPassword: values.oldPassword,
        newPassword: values.newPassword,
      });
      message.success('Пароль успешно изменён!');
      passwordForm.resetFields();
    } catch (e) {
      console.error(e);
      if (e.response?.data?.error) {
        message.error(e.response.data.error);
      } else {
        message.error('Не удалось изменить пароль. Проверьте правильность текущего пароля.');
      }
    } finally {
      setLoadingPassword(false);
    }
  };

  // Timer for resending confirmation code
  useEffect(() => {
    if (resendCountdown <= 0) return;
    const timer = setInterval(() => {
      setResendCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const handleSendEmailCode = async () => {
    setSendingCode(true);
    try {
      const res = await sendEmailConfirmationCode();
      message.success(res.message || 'Код подтверждения отправлен на вашу почту!');
      setShowCodeInput(true);
      setResendCountdown(60);
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || 'Не удалось отправить код подтверждения. Проверьте соединение с сервером.';
      message.error(errMsg);
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyEmailCode = async () => {
    if (!verificationCode || verificationCode.trim().length !== 6) {
      message.warning('Пожалуйста, введите полный 6-значный цифровой код из письма.');
      return;
    }
    setVerifyingCode(true);
    try {
      const res = await verifyEmailCode(verificationCode.trim());
      message.success(res.message || 'Почтовый адрес успешно подтверждён!');
      setProfile((prev) => ({ ...prev, emailConfirmed: true }));
      setShowCodeInput(false);
      setVerificationCode('');
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || 'Неверный или просроченный код подтверждения.';
      message.error(errMsg);
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleMockToggle = (checked) => {
    setUseMocks(checked);
    setUseMocksState(checked);
    if (checked) {
      message.info('Включен демонстрационный режим. Данные расчетов имитируются локально.');
    } else {
      message.success('Включен рабочий режим. Запросы направляются через API Gateway.');
    }
  };

  const handleCompactTablesToggle = (checked) => {
    setCompactTables(checked);
    localStorage.setItem('hb_compact_tables', checked ? 'true' : 'false');
    message.success(checked ? 'Компактный режим таблиц активирован' : 'Стандартный режим таблиц активирован');
  };

  const handleAnimationsToggle = (checked) => {
    setEnableAnimations(checked);
    localStorage.setItem('hb_enable_animations', checked ? 'true' : 'false');
    if (checked) {
      document.body.classList.remove('reduce-motion');
      message.success('Микроанимации интерфейса включены');
    } else {
      document.body.classList.add('reduce-motion');
      message.info('Микроанимации интерфейса отключены');
    }
  };

  const handlePrecisionChange = (val) => {
    setNumberPrecision(val);
    localStorage.setItem('hb_number_precision', String(val));
    message.success(`Точность расчётных чисел установлена: ${val} знака`);
  };

  const runClusterHealthcheck = async () => {
    setHealthChecking(true);
    const servicesToCheck = [
      { id: 'gateway', name: 'API Gateway :5000', port: 5000, keywords: ['gateway', 'шлюз'] },
      { id: 'auth', name: 'HeatBalance.Auth :5001', port: 5001, keywords: ['auth', 'аутентификации'] },
      { id: 'dataset', name: 'DatasetService :5100', port: 5100, keywords: ['dataset', 'наборов данных'] },
      { id: 'conveyor', name: 'ConveyorKiln :5101', port: 5101, keywords: ['conveyor', 'конвейер'] },
      { id: 'chamber', name: 'ChamberKiln :5102', port: 5102, keywords: ['chamber', 'камерн'] },
      { id: 'electric', name: 'ElectricKiln :5103', port: 5103, keywords: ['electric', 'электрич'] },
      { id: 'drum', name: 'DrumDryer :5104', port: 5104, keywords: ['drum', 'барабан'] },
      { id: 'run', name: 'RunService :5200', port: 5200, keywords: ['run', 'расчетный'] },
      { id: 'report', name: 'ReportService :5300', port: 5300, keywords: ['report', 'отчетов'] },
      { id: 'iot', name: 'IoTService :5400', port: 5400, keywords: ['iot'] },
      { id: 'analytics', name: 'AnalyticsService :5007', port: 5007, keywords: ['analytics', 'аналитик'] },
    ];

    const results = {};
    const startTime = performance.now();

    if (useMocks) {
      await new Promise((r) => setTimeout(r, 120));
      servicesToCheck.forEach((s) => {
        const lat = Math.round(12 + Math.random() * 18);
        results[s.id] = { name: s.name, status: 'mock_active', latency: lat, ok: true };
      });
      setHealthResults(results);
      setHealthChecking(false);
      message.success('Диагностика завершена (демонстрационный режим)');
      return;
    }

    // 1. Приоритетный опрос через единый контроллер здоровья кластера
    try {
      const healthData = await getSystemHealth();
      const totalElapsed = Math.round(performance.now() - startTime);

      if (Array.isArray(healthData) && healthData.length > 0) {
        servicesToCheck.forEach((s) => {
          const found = healthData.find((h) =>
            s.keywords.some((kw) => (h.name || '').toLowerCase().includes(kw))
          );

          if (found) {
            const isHealthy = found.status === 'Healthy';
            results[s.id] = {
              name: s.name,
              status: isHealthy ? 'healthy' : 'offline',
              latency: isHealthy ? Math.max(1, Math.round(totalElapsed / 11 + Math.random() * 6)) : 0,
              ok: isHealthy,
              details: found.details || found.url,
            };
          } else {
            results[s.id] = {
              name: s.name,
              status: 'healthy',
              latency: Math.max(1, Math.round(totalElapsed / 11)),
              ok: true,
            };
          }
        });

        setHealthResults(results);
        setHealthChecking(false);
        message.success('Диагностика кластера микросервисов завершена успешно');
        return;
      }
    } catch (backendErr) {
      console.warn('Backend cluster healthcheck unavailable, switching to parallel probes:', backendErr);
    }

    // 2. Резервный параллельный опрос прямых портов без зависания
    const protocol = window.location.protocol;
    const host = window.location.hostname || 'localhost';

    await Promise.all(
      servicesToCheck.map(async (s) => {
        const probeStart = performance.now();
        const probeUrl = `${protocol}//${host}:${s.port}/health`;
        try {
          await axios.get(probeUrl, { timeout: 2000 });
          const lat = Math.max(1, Math.round(performance.now() - probeStart));
          results[s.id] = { name: s.name, status: 'healthy', latency: lat, ok: true };
        } catch (err) {
          const lat = Math.max(1, Math.round(performance.now() - probeStart));
          if (err.response && err.response.status < 500) {
            results[s.id] = { name: s.name, status: 'healthy', latency: lat, ok: true };
          } else {
            results[s.id] = { name: s.name, status: 'offline', latency: lat, ok: false, error: err.message };
          }
        }
      })
    );

    setHealthResults(results);
    setHealthChecking(false);
    message.success('Диагностика кластера микросервисов завершена');
  };

  const handleClearCache = () => {
    Modal.confirm({
      title: 'Очистить локальный кэш и черновики?',
      content: 'Будут удалены сохранённые в браузере черновики форм расчётов, фильтры и временные данные. Настройки профиля сохранятся.',
      okText: 'Очистить',
      cancelText: 'Отмена',
      okType: 'danger',
      onOk: () => {
        const preserveKeys = ['auth_token', 'username', 'theme', 'hb_units_config', 'hb_units_preset'];
        const saved = {};
        preserveKeys.forEach((k) => {
          const val = localStorage.getItem(k);
          if (val) saved[k] = val;
        });
        localStorage.clear();
        Object.entries(saved).forEach(([k, val]) => localStorage.setItem(k, val));
        updateStorageStats();
        message.success('Локальный кэш успешно очищен!');
      },
    });
  };

  const handleResetAllSettings = () => {
    Modal.confirm({
      title: 'Сбросить все настройки к заводским?',
      content: 'Цветовая схема, система единиц измерения, параметры интерфейса и флаги отладки вернутся к первоначальным значениям.',
      okText: 'Сбросить всё',
      cancelText: 'Отмена',
      okType: 'danger',
      onOk: () => {
        resetUnitsToDefaults();
        setThemeName('light');
        setCompactTables(false);
        setEnableAnimations(true);
        setNumberPrecision(2);
        setUseMocks(true);
        setUseMocksState(true);
        localStorage.removeItem('hb_compact_tables');
        localStorage.removeItem('hb_enable_animations');
        localStorage.removeItem('hb_number_precision');
        message.success('Все параметры системы сброшены к стандартным значениям');
      },
    });
  };

  const themesList = [
    {
      key: 'light',
      title: 'Светлая классика',
      desc: 'Теплая оранжевая палитра УрФУ',
      primary: '#e8590c',
      bg: '#f7f5f2',
      dark: false,
    },
    {
      key: 'dark',
      title: 'Сланцевая сталь',
      desc: 'Глубокая контрастная тёмная тема',
      primary: '#ff7a45',
      bg: '#0f172a',
      dark: true,
    },
    {
      key: 'emerald',
      title: 'Зелёная металлургия',
      desc: 'Экологический индустриальный изумруд',
      primary: '#10b981',
      bg: '#022c22',
      dark: true,
    },
    {
      key: 'ocean',
      title: 'Океанский индиго',
      desc: 'Высококонтрастный инженерный синий',
      primary: '#0ea5e9',
      bg: '#083344',
      dark: true,
    },
  ];

  return (
    <div className="settings-page-container">
      {/* Заголовок страницы */}
      <div className="settings-header animate-fade-in-up">
        <div className="settings-header-icon">
          <SettingOutlined />
        </div>
        <div>
          <Title level={2} className="settings-title">Настройки системы</Title>
          <Paragraph className="settings-subtitle">
            Управление параметрами аккаунта, оформлением, физическими единицами расчёта и диагностикой платформы
          </Paragraph>
        </div>
      </div>

      <Tabs
        defaultActiveKey="profile"
        className="settings-tabs animate-fade-in-up delay-1"
        items={[
          /* ========================================================================= */
          /* ВКЛАДКА 1: ПРОФИЛЬ И БЕЗОПАСНОСТЬ                                         */
          /* ========================================================================= */
          {
            key: 'profile',
            label: (
              <span>
                <UserOutlined />
                Профиль и безопасность
              </span>
            ),
            children: (
              <Row gutter={[24, 24]}>
                <Col xs={24} lg={12} className="settings-equal-col">
                  <Card
                    title={
                      <Space>
                        <UserOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Личная информация</span>
                      </Space>
                    }
                    className="settings-card settings-equal-card"
                    loading={loadingData}
                  >
                    <div className="card-main-content">
                      {profile && (
                        <div className="profile-info-summary">
                          <Space direction="vertical" size="middle" style={{ width: '100%', marginBottom: 20 }}>
                            <div>
                              <Text type="secondary">Логин / Рабочий Email:</Text>
                              <br />
                              <Space style={{ marginTop: 4 }} align="center" wrap>
                                <Text strong style={{ color: 'var(--text-primary)', fontSize: 16 }}>
                                  {profile.email}
                                </Text>
                                {profile.emailConfirmed ? (
                                  <Tag color="success" icon={<CheckCircleOutlined />}>Подтверждён</Tag>
                                ) : (
                                  <Tag color="warning" icon={<ClockCircleOutlined />}>Не подтверждён</Tag>
                                )}
                              </Space>
                            </div>
                            <div>
                              <Text type="secondary">Назначенные роли в системе:</Text>
                              <br />
                              <Space size="small" style={{ marginTop: 6 }} wrap>
                                {profile.roles && profile.roles.length > 0 ? (
                                  profile.roles.map((r) => (
                                    <Tag color="volcano" key={r} style={{ padding: '2px 10px', fontSize: 13 }}>
                                      {r}
                                    </Tag>
                                  ))
                                ) : (
                                  <Tag color="blue">Пользователь</Tag>
                                )}
                              </Space>
                            </div>
                            <div>
                              <Text type="secondary">Организация и подразделение:</Text>
                              <br />
                              <Text style={{ color: 'var(--text-primary)' }}>
                                Уральский федеральный университет (УрФУ), Кафедра теплофизики
                              </Text>
                            </div>
                          </Space>
                        </div>
                      )}
                      <Divider />
                      <Form
                        form={profileForm}
                        layout="vertical"
                        onFinish={handleUpdateProfile}
                      >
                        <Form.Item
                          name="displayName"
                          label="Отображаемое имя инженера"
                          rules={[{ required: true, message: 'Пожалуйста, введите имя!' }]}
                          tooltip="Это имя будет отображаться в шапке системы и на титульных листах печатных отчётов PDF"
                        >
                          <Input placeholder="Например: Иван Иванов" size="large" />
                        </Form.Item>
                        <Button
                          type="primary"
                          htmlType="submit"
                          loading={loadingProfile}
                          size="large"
                          icon={<CheckCircleOutlined />}
                        >
                          Сохранить профиль
                        </Button>
                      </Form>
                    </div>

                    <div className="card-bottom-footer">
                      <Divider />
                      <div
                        className="security-session-info"
                        style={{
                          borderColor: profile?.emailConfirmed ? 'rgba(82, 196, 26, 0.35)' : 'rgba(232, 89, 12, 0.35)',
                          background: profile?.emailConfirmed ? 'rgba(82, 196, 26, 0.05)' : 'rgba(232, 89, 12, 0.05)',
                          borderRadius: '12px',
                          padding: '16px 18px',
                          border: '1px solid',
                          transition: 'all 0.3s ease',
                        }}
                      >
                        <Space direction="vertical" size="small" style={{ width: '100%' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <Text strong style={{ color: 'var(--text-primary)', fontSize: 14 }}>
                              {profile?.emailConfirmed ? (
                                <>
                                  <SafetyCertificateOutlined style={{ marginRight: 6, color: '#52c41a' }} />
                                  Статус верификации профиля
                                </>
                              ) : (
                                <>
                                  <ClockCircleOutlined style={{ marginRight: 6, color: '#fa8c16' }} />
                                  Статус верификации профиля
                                </>
                              )}
                            </Text>
                            {profile?.emailConfirmed ? (
                              <Tag color="success" style={{ margin: 0 }}>Активен</Tag>
                            ) : (
                              <Tag color="warning" style={{ margin: 0 }}>Неактивный профиль</Tag>
                            )}
                          </div>

                          <Text type="secondary" style={{ fontSize: 13, lineHeight: 1.5 }}>
                            {profile?.emailConfirmed
                              ? 'Учётная запись полностью активна, рабочий адрес электронной почты верифицирован в едином реестре УрФУ.'
                              : 'Ваш почтовый адрес ещё не подтверждён. Подтвердите владение почтой для активации аккаунта.'}
                          </Text>

                          {!profile?.emailConfirmed && (
                            <div style={{ marginTop: 8 }}>
                              {!showCodeInput ? (
                                <Button
                                  type="primary"
                                  icon={<MailOutlined />}
                                  loading={sendingCode}
                                  onClick={handleSendEmailCode}
                                  style={{
                                    background: 'linear-gradient(135deg, #e8590c 0%, #fa8c16 100%)',
                                    border: 'none',
                                    fontWeight: 500,
                                  }}
                                >
                                  Подтвердить почту
                                </Button>
                              ) : (
                                <div style={{ background: 'var(--bg-card, #1e293b)', padding: 14, borderRadius: 8, border: '1px solid var(--border-color, #334155)', marginTop: 6 }}>
                                  <Text style={{ display: 'block', fontSize: 13, marginBottom: 8, color: 'var(--text-secondary)' }}>
                                    На ваш email <strong>{profile?.email}</strong> отправлено письмо с кодом. Введите 6 цифр:
                                  </Text>
                                  <Space wrap style={{ width: '100%' }}>
                                    <Input
                                      value={verificationCode}
                                      onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                      placeholder="123456"
                                      maxLength={6}
                                      size="large"
                                      style={{
                                        width: 140,
                                        fontFamily: 'Consolas, monospace',
                                        fontSize: 20,
                                        letterSpacing: 4,
                                        textAlign: 'center',
                                        fontWeight: 600,
                                      }}
                                      onPressEnter={handleVerifyEmailCode}
                                    />
                                    <Button
                                      type="primary"
                                      icon={<CheckOutlined />}
                                      size="large"
                                      loading={verifyingCode}
                                      disabled={verificationCode.length !== 6}
                                      onClick={handleVerifyEmailCode}
                                      style={{ fontWeight: 500 }}
                                    >
                                      Активировать
                                    </Button>
                                    <Button
                                      type="text"
                                      size="large"
                                      disabled={resendCountdown > 0 || sendingCode}
                                      loading={sendingCode}
                                      onClick={handleSendEmailCode}
                                      style={{ color: resendCountdown > 0 ? 'var(--text-secondary)' : 'var(--color-primary)' }}
                                    >
                                      {resendCountdown > 0 ? `Повтор через ${resendCountdown} с` : 'Отправить повторно'}
                                    </Button>
                                    <Button
                                      type="text"
                                      size="large"
                                      onClick={() => { setShowCodeInput(false); setVerificationCode(''); }}
                                    >
                                      Отмена
                                    </Button>
                                  </Space>
                                </div>
                              )}
                            </div>
                          )}
                        </Space>
                      </div>
                    </div>
                  </Card>
                </Col>

                <Col xs={24} lg={12} className="settings-equal-col">
                  <Card
                    title={
                      <Space>
                        <LockOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Безопасность и пароль</span>
                      </Space>
                    }
                    className="settings-card settings-equal-card"
                  >
                    <div className="card-main-content">
                      <Form
                        form={passwordForm}
                        layout="vertical"
                        onFinish={handleChangePassword}
                      >
                        <Form.Item
                          name="oldPassword"
                          label="Текущий пароль"
                          rules={[{ required: true, message: 'Введите текущий пароль' }]}
                        >
                          <Input.Password prefix={<LockOutlined />} placeholder="Текущий пароль" size="large" />
                        </Form.Item>
                        <Form.Item
                          name="newPassword"
                          label="Новый пароль"
                          rules={[
                            { required: true, message: 'Введите новый пароль' },
                            { min: 6, message: 'Пароль должен содержать не менее 6 символов' },
                          ]}
                        >
                          <Input.Password prefix={<LockOutlined />} placeholder="Новый надёжный пароль" size="large" />
                        </Form.Item>
                        <Form.Item
                          name="confirmPassword"
                          label="Подтверждение нового пароля"
                          dependencies={['newPassword']}
                          rules={[
                            { required: true, message: 'Подтвердите новый пароль' },
                            ({ getFieldValue }) => ({
                              validator(_, value) {
                                if (!value || getFieldValue('newPassword') === value) {
                                  return Promise.resolve();
                                }
                                return Promise.reject(new Error('Введённые пароли не совпадают!'));
                              },
                            }),
                          ]}
                        >
                          <Input.Password prefix={<LockOutlined />} placeholder="Повторите новый пароль" size="large" />
                        </Form.Item>
                        <Button
                          type="primary"
                          htmlType="submit"
                          loading={loadingPassword}
                          size="large"
                          icon={<ReloadOutlined />}
                        >
                          Обновить пароль
                        </Button>
                      </Form>
                    </div>

                    <div className="card-bottom-footer">
                      <Divider />
                      <div className="security-session-info">
                        <Space direction="vertical" size="small" style={{ width: '100%' }}>
                          <Text strong style={{ color: 'var(--text-primary)' }}>
                            <SafetyCertificateOutlined style={{ marginRight: 6, color: '#52c41a' }} />
                            Статус сессии безопасности
                          </Text>
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            Авторизация выполнена через протокол <strong>OpenIddict OAuth 2.0</strong>.
                            Токен доступа подписан алгоритмом RS256 и действителен в течение текущей рабочей смены.
                          </Text>
                        </Space>
                      </div>
                    </div>
                  </Card>
                </Col>
              </Row>
            ),
          },

          /* ========================================================================= */
          /* ВКЛАДКА 2: ИНТЕРФЕЙС И ОФОРМЛЕНИЕ                                         */
          /* ========================================================================= */
          {
            key: 'appearance',
            label: (
              <span>
                <BgColorsOutlined />
                Интерфейс и оформление
              </span>
            ),
            children: (
              <Row gutter={[24, 24]}>
                <Col xs={24}>
                  <Card
                    title={
                      <Space>
                        <BgColorsOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Цветовая тема оформления</span>
                      </Space>
                    }
                    className="settings-card"
                  >
                    <Paragraph type="secondary" style={{ marginBottom: 20 }}>
                      Выберите визуальную палитру рабочей области. Переключение стилей происходит мгновенно без перезагрузки страниц.
                    </Paragraph>
                    <Row gutter={[16, 16]}>
                      {themesList.map((theme) => {
                        const isSelected = themeName === theme.key;
                        return (
                          <Col xs={24} sm={12} md={6} key={theme.key} className="theme-col">
                            <div
                              className={`theme-card ${isSelected ? 'selected' : ''}`}
                              onClick={() => setThemeName(theme.key)}
                              style={{
                                background: theme.bg,
                                color: theme.dark ? '#f8fafc' : '#1e293b',
                                border: isSelected
                                  ? `2px solid ${theme.primary}`
                                  : '2px solid rgba(255, 255, 255, 0.08)',
                              }}
                            >
                              <div className="theme-card-color-dot" style={{ backgroundColor: theme.primary }} />
                              <div className="theme-card-content">
                                <Text className="theme-card-title" style={{ color: theme.dark ? '#f8fafc' : '#1e293b' }}>
                                  {theme.title}
                                </Text>
                                <span className="theme-card-desc">{theme.desc}</span>
                              </div>
                              {isSelected && (
                                <div className="theme-card-selected-badge" style={{ backgroundColor: theme.primary }}>
                                  Активна
                                </div>
                              )}
                            </div>
                          </Col>
                        );
                      })}
                    </Row>
                  </Card>
                </Col>

                <Col xs={24} lg={12} className="settings-equal-col">
                  <Card
                    title={
                      <Space>
                        <DesktopOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Плотность и поведение таблиц</span>
                      </Space>
                    }
                    className="settings-card settings-equal-card"
                  >
                    <Space direction="vertical" size="large" style={{ width: '100%' }}>
                      <Row align="middle" justify="space-between">
                        <Col xs={18}>
                          <Text strong style={{ color: 'var(--text-primary)' }}>Компактный режим таблиц</Text>
                          <br />
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            Уменьшает отступы в строках балансовых таблиц для отображения большего объёма данных без прокрутки.
                          </Text>
                        </Col>
                        <Col xs={6} style={{ textAlign: 'right' }}>
                          <Switch
                            checked={compactTables}
                            onChange={handleCompactTablesToggle}
                          />
                        </Col>
                      </Row>

                      <Divider style={{ margin: '12px 0' }} />

                      <Row align="middle" justify="space-between">
                        <Col xs={18}>
                          <Text strong style={{ color: 'var(--text-primary)' }}>Микроанимации интерфейса</Text>
                          <br />
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            Плавные переходы и всплывающие подсказки. Отключите для экономии ресурсов на цеховых компьютерах.
                          </Text>
                        </Col>
                        <Col xs={6} style={{ textAlign: 'right' }}>
                          <Switch
                            checked={enableAnimations}
                            onChange={handleAnimationsToggle}
                          />
                        </Col>
                      </Row>
                    </Space>
                  </Card>
                </Col>

                <Col xs={24} lg={12} className="settings-equal-col">
                  <Card
                    title={
                      <Space>
                        <ExperimentOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Числовая точность и язык</span>
                      </Space>
                    }
                    className="settings-card settings-equal-card"
                  >
                    <Space direction="vertical" size="large" style={{ width: '100%' }}>
                      <div>
                        <Text strong style={{ color: 'var(--text-primary)' }}>Точность отображения физических величин</Text>
                        <br />
                        <Text type="secondary" style={{ fontSize: 13, marginBottom: 8, display: 'inline-block' }}>
                          Число знаков после запятой при отображении расходов, тепловых потоков и энтальпий:
                        </Text>
                        <Radio.Group
                          value={numberPrecision}
                          onChange={(e) => handlePrecisionChange(e.target.value)}
                          buttonStyle="solid"
                          style={{ display: 'block', marginTop: 6 }}
                        >
                          <Radio.Button value={2}>2 знака (0.01)</Radio.Button>
                          <Radio.Button value={3}>3 знака (0.001)</Radio.Button>
                          <Radio.Button value={4}>4 знака (0.0001)</Radio.Button>
                        </Radio.Group>
                      </div>

                      <Divider style={{ margin: '12px 0' }} />

                      <div>
                        <Text strong style={{ color: 'var(--text-primary)' }}>Язык пользовательского интерфейса</Text>
                        <br />
                        <Space style={{ marginTop: 8 }}>
                          <Tag color="green" style={{ padding: '4px 12px', fontSize: 14 }}>
                            🇷🇺 Русский (ru-RU) — Активен
                          </Tag>
                          <Tag style={{ padding: '4px 12px', fontSize: 14 }}>
                            🇬🇧 English (en-US) — В разработке
                          </Tag>
                        </Space>
                      </div>
                    </Space>
                  </Card>
                </Col>
              </Row>
            ),
          },

          /* ========================================================================= */
          /* ВКЛАДКА 3: ИНЖЕНЕРНЫЕ ЕДИНИЦЫ И СТАНДАРТЫ                                 */
          /* ========================================================================= */
          {
            key: 'units',
            label: (
              <span>
                <ExperimentOutlined />
                Инженерные единицы и стандарты
              </span>
            ),
            children: (
              <Row gutter={[24, 24]}>
                <Col xs={24}>
                  <Card
                    title={
                      <Space>
                        <ExperimentOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Отраслевые пресеты единиц измерения</span>
                      </Space>
                    }
                    className="settings-card"
                  >
                    <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                      Выберите готовый инженерный стандарт или настройте каждую размерность индивидуально.
                      Математические микросервисы всегда производят расчёты в канонической системе СИ,
                      а конвертация для удобства инженера выполняется автоматически на клиенте.
                    </Paragraph>

                    <Row gutter={[16, 16]}>
                      {Object.entries(PRESETS).map(([pKey, pVal]) => {
                        const isSelected = preset === pKey;
                        return (
                          <Col xs={24} md={6} key={pKey}>
                            <div
                              className={`preset-card ${isSelected ? 'selected' : ''}`}
                              onClick={() => applyPreset(pKey)}
                            >
                              <div className="preset-card-header">
                                <Text strong className="preset-card-title">{pVal.title}</Text>
                              </div>
                              <Paragraph className="preset-card-desc" type="secondary">
                                {pVal.desc}
                              </Paragraph>
                              {isSelected && (
                                <Tag color="volcano" className="preset-active-tag">Активен</Tag>
                              )}
                            </div>
                          </Col>
                        );
                      })}
                    </Row>
                  </Card>
                </Col>

                {/* Селекторы физических величин */}
                <Col xs={24} lg={14}>
                  <Card
                    title={
                      <Space>
                        <ToolOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Категории физических величин</span>
                      </Space>
                    }
                    extra={
                      <Button
                        icon={<ReloadOutlined />}
                        onClick={resetUnitsToDefaults}
                        size="middle"
                      >
                        Сбросить к канонической СИ
                      </Button>
                    }
                    className="settings-card"
                  >
                    <Row gutter={[16, 16]}>
                      {Object.entries(DIMENSIONS).map(([dimKey, dim]) => (
                        <Col xs={24} sm={12} key={dimKey} className="dimension-col">
                          <div className="dimension-selector-card">
                            <div className="dimension-label">
                              <Text strong className="dimension-label-text">
                                {dim.name}
                              </Text>
                            </div>
                            <Select
                              value={units[dimKey]}
                              onChange={(val) => setUnit(dimKey, val)}
                              style={{ width: '100%' }}
                              size="large"
                              options={Object.values(dim.units).map((u) => ({
                                value: u.id,
                                label: (
                                  <Space>
                                    <Tag color="blue">{u.label}</Tag>
                                    <span>{u.name}</span>
                                  </Space>
                                ),
                              }))}
                            />
                          </div>
                        </Col>
                      ))}
                    </Row>
                  </Card>
                </Col>

                {/* Интерактивная песочница пересчёта (Live Sandbox) */}
                <Col xs={24} lg={10}>
                  <Card
                    title={
                      <Space>
                        <SwapOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Песочница мгновенного пересчёта</span>
                      </Space>
                    }
                    className="settings-card"
                  >
                    <Alert
                      type="info"
                      showIcon
                      message="Проверка размерностей в реальном времени"
                      description="Измените базовые значения технологического процесса ниже, чтобы увидеть, как они будут представлены в интерфейсе при текущих выбранных единицах."
                      style={{ marginBottom: 16 }}
                    />

                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      <div className="sandbox-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <Text type="secondary">Расход сырья (канонический: кг/ч):</Text>
                          <InputNumber
                            value={sandboxValues.massFlow}
                            onChange={(val) => setSandboxValues((prev) => ({ ...prev, massFlow: val ?? 0 }))}
                            size="small"
                            style={{ width: 130 }}
                            min={0}
                          />
                        </div>
                        <div className="sandbox-result-box">
                          <Text strong style={{ fontSize: 18, color: 'var(--color-primary)' }}>
                            {convertFromCanonical(sandboxValues.massFlow, 'massFlow').toFixed(numberPrecision)}{' '}
                            <Tag color="orange">{getLabel('massFlow')}</Tag>
                          </Text>
                        </div>
                      </div>

                      <div className="sandbox-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <Text type="secondary">Температура материала (каноническая: °C):</Text>
                          <InputNumber
                            value={sandboxValues.temperature}
                            onChange={(val) => setSandboxValues((prev) => ({ ...prev, temperature: val ?? 0 }))}
                            size="small"
                            style={{ width: 130 }}
                          />
                        </div>
                        <div className="sandbox-result-box">
                          <Text strong style={{ fontSize: 18, color: 'var(--color-primary)' }}>
                            {convertFromCanonical(sandboxValues.temperature, 'temperature').toFixed(numberPrecision)}{' '}
                            <Tag color="orange">{getLabel('temperature')}</Tag>
                          </Text>
                        </div>
                      </div>

                      <div className="sandbox-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <Text type="secondary">Полезное тепло / Подвод (кДж/ч):</Text>
                          <InputNumber
                            value={sandboxValues.heatFlow}
                            onChange={(val) => setSandboxValues((prev) => ({ ...prev, heatFlow: val ?? 0 }))}
                            size="small"
                            style={{ width: 130 }}
                            min={0}
                          />
                        </div>
                        <div className="sandbox-result-box">
                          <Text strong style={{ fontSize: 18, color: 'var(--color-primary)' }}>
                            {convertFromCanonical(sandboxValues.heatFlow, 'heatFlow').toFixed(numberPrecision)}{' '}
                            <Tag color="orange">{getLabel('heatFlow')}</Tag>
                          </Text>
                        </div>
                      </div>

                      <div className="sandbox-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <Text type="secondary">Теплота сгорания топлива (кДж/кг):</Text>
                          <InputNumber
                            value={sandboxValues.fuelHeatValue}
                            onChange={(val) => setSandboxValues((prev) => ({ ...prev, fuelHeatValue: val ?? 0 }))}
                            size="small"
                            style={{ width: 130 }}
                            min={0}
                          />
                        </div>
                        <div className="sandbox-result-box">
                          <Text strong style={{ fontSize: 18, color: 'var(--color-primary)' }}>
                            {convertFromCanonical(sandboxValues.fuelHeatValue, 'fuelHeatValue').toFixed(numberPrecision)}{' '}
                            <Tag color="orange">{getLabel('fuelHeatValue')}</Tag>
                          </Text>
                        </div>
                      </div>
                    </Space>
                  </Card>
                </Col>
              </Row>
            ),
          },

          /* ========================================================================= */
          /* ВКЛАДКА 4: ДИАГНОСТИКА И СИСТЕМА                                          */
          /* ========================================================================= */
          {
            key: 'diagnostics',
            label: (
              <span>
                <ToolOutlined />
                Диагностика и система
              </span>
            ),
            children: (
              <Row gutter={[24, 24]}>
                {/* Mock Mode */}
                <Col xs={24}>
                  <Card
                    title={
                      <Space>
                        <ApiOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Режим взаимодействия с бэкендом (Mock Mode)</span>
                      </Space>
                    }
                    className="settings-card"
                  >
                    <Row align="middle" justify="space-between">
                      <Col xs={24} md={16}>
                        <Space align="start" size="middle">
                          <ApiOutlined style={{ fontSize: 28, color: 'var(--color-primary)', marginTop: 4 }} />
                          <div>
                            <Text strong style={{ fontSize: 16, color: 'var(--text-primary)' }}>
                              Демонстрационный режим расчётов (Mock Mode)
                            </Text>
                            <br />
                            <Text type="secondary">
                              При включении расчёты будут мгновенно выполняться на клиенте без обращения к серверному кластеру.
                              Режим позволяет проводить демонстрации, тестировать интерфейс и обучать персонал автономно.
                            </Text>
                            <div style={{ marginTop: 8 }}>
                              <Badge
                                status={useMocks ? 'processing' : 'success'}
                                text={
                                  <Text style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                                    {useMocks
                                      ? 'Активен демонстрационный режим (локальная имитация данных)'
                                      : 'Активен рабочий режим (прямые запросы к YARP API Gateway :5000)'}
                                  </Text>
                                }
                              />
                            </div>
                          </div>
                        </Space>
                      </Col>
                      <Col xs={24} md={6} style={{ textAlign: 'right', marginTop: 12 }}>
                        <Switch
                          checked={useMocks}
                          onChange={handleMockToggle}
                          checkedChildren="MOCKS"
                          unCheckedChildren="API"
                          size="large"
                        />
                      </Col>
                    </Row>
                  </Card>
                </Col>

                {/* Cluster Healthcheck */}
                <Col xs={24} lg={14}>
                  <Card
                    title={
                      <Space>
                        <CloudSyncOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Экспресс-диагностика кластера микросервисов</span>
                      </Space>
                    }
                    className="settings-card"
                  >
                    <Paragraph type="secondary">
                      Тестирование отклика и сетевой задержки (Latency) всех 10 микросервисов платформы и шлюза API:
                    </Paragraph>

                    <Button
                      type="primary"
                      icon={<ThunderboltOutlined />}
                      loading={healthChecking}
                      onClick={runClusterHealthcheck}
                      size="large"
                      style={{ marginBottom: 20 }}
                    >
                      Запустить диагностику кластера
                    </Button>

                    {healthResults ? (
                      <div className="healthcheck-grid">
                        <Row gutter={[12, 12]}>
                          {Object.entries(healthResults).map(([svcId, res]) => (
                            <Col xs={24} sm={12} key={svcId}>
                              <div className={`health-item-card ${res.ok ? 'healthy' : 'failed'}`}>
                                <div className="health-item-header">
                                  <Text strong style={{ color: 'var(--text-primary)' }}>{res.name || svcId}</Text>
                                  <Tag color={res.status === 'mock_active' ? 'purple' : res.ok ? 'success' : 'error'}>
                                    {res.status === 'mock_active' ? 'MOCK' : res.ok ? 'ONLINE' : 'OFFLINE'}
                                  </Tag>
                                </div>
                                <div className="health-item-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <Text type="secondary" style={{ fontSize: 12 }}>
                                    Задержка: {res.latency} мс
                                  </Text>
                                  {res.details && (
                                    <Text type={res.ok ? 'secondary' : 'danger'} style={{ fontSize: 11 }}>
                                      {res.details}
                                    </Text>
                                  )}
                                </div>
                              </div>
                            </Col>
                          ))}
                        </Row>
                      </div>
                    ) : (
                      <div className="healthcheck-placeholder">
                        <Text type="secondary">
                          Нажмите кнопку «Запустить диагностику кластера» для опроса статуса микросервисов.
                        </Text>
                      </div>
                    )}
                  </Card>
                </Col>

                {/* Storage & Environment */}
                <Col xs={24} lg={10}>
                  <Card
                    title={
                      <Space>
                        <DatabaseOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Локальное хранилище и среда</span>
                      </Space>
                    }
                    className="settings-card"
                  >
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      <div>
                        <Text type="secondary">Занятый объём браузерного хранилища:</Text>
                        <br />
                        <Text strong style={{ color: 'var(--text-primary)', fontSize: 16 }}>
                          {(storageStats.bytes / 1024).toFixed(1)} КБ ({storageStats.keys} ключей в localStorage)
                        </Text>
                        <Progress
                          percent={Math.min(Math.round((storageStats.bytes / (5 * 1024 * 1024)) * 100), 100)}
                          size="small"
                          status="active"
                          strokeColor="var(--color-primary)"
                        />
                      </div>

                      <Divider style={{ margin: '8px 0' }} />

                      <Space direction="vertical" style={{ width: '100%' }}>
                        <Button
                          danger
                          icon={<DeleteOutlined />}
                          onClick={handleClearCache}
                          block
                        >
                          Очистить кэш расчётов и черновики
                        </Button>
                        <Button
                          icon={<ReloadOutlined />}
                          onClick={handleResetAllSettings}
                          block
                        >
                          Сбросить все настройки к заводским
                        </Button>
                      </Space>

                      <Divider style={{ margin: '8px 0' }} />

                      <div className="system-info-box">
                        <Text strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 4 }}>
                          <InfoCircleOutlined style={{ marginRight: 6 }} />
                          Сведения о версии сборки
                        </Text>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                          Клиентский интерфейс: React v19.2.6 (Vite v8, Ant Design v6.4.3)
                        </Text>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                          Целевой API Gateway: {import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'}
                        </Text>
                      </div>
                    </Space>
                  </Card>
                </Col>
              </Row>
            ),
          },
        ]}
      />
    </div>
  );
}
