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
} from '@ant-design/icons';
import { useTheme } from '../../App';
import { useUnits } from '../../context/UnitsContext';
import { DIMENSIONS, PRESETS } from '../../utils/unitRegistry';
import { getProfile, updateProfile, changePassword } from '../../api/profileApi';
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
      { id: 'gateway', name: 'API Gateway', port: 5000, path: '/health' },
      { id: 'auth', name: 'HeatBalance.Auth', port: 5001, path: '/health' },
      { id: 'dataset', name: 'HeatBalance.DatasetService', port: 5100, path: '/health' },
      { id: 'conveyor', name: 'HeatBalance.ConveyorKilnService', port: 5101, path: '/health' },
      { id: 'chamber', name: 'HeatBalance.ChamberKilnService', port: 5102, path: '/health' },
      { id: 'electric', name: 'HeatBalance.ElectricKilnService', port: 5103, path: '/health' },
      { id: 'drum', name: 'HeatBalance.DrumDryerService', port: 5104, path: '/health' },
      { id: 'run', name: 'HeatBalance.RunService', port: 5200, path: '/health' },
      { id: 'report', name: 'HeatBalance.ReportService', port: 5300, path: '/health' },
      { id: 'iot', name: 'HeatBalance.IoTService', port: 5400, path: '/health' },
      { id: 'analytics', name: 'HeatBalance.AnalyticsService', port: 5007, path: '/health' },
    ];

    const results = {};
    const timeoutPromise = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), ms));

    for (const s of servicesToCheck) {
      const startTime = performance.now();
      try {
        if (useMocks) {
          // In mock mode, simulate latency
          await new Promise((r) => setTimeout(r, Math.random() * 40 + 15));
          const elapsed = Math.round(performance.now() - startTime);
          results[s.id] = { status: 'mock_active', latency: elapsed, ok: true };
        } else {
          const baseUrl = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:5000/api`;
          // Quick probe via gateway or direct
          const probeUrl = `${baseUrl.replace('/api', '')}:${s.port}${s.path}`;
          await Promise.race([
            axios.get(probeUrl, { timeout: 2500 }),
            timeoutPromise(2500),
          ]);
          const elapsed = Math.round(performance.now() - startTime);
          results[s.id] = { status: 'healthy', latency: elapsed, ok: true };
        }
      } catch (err) {
        const elapsed = Math.round(performance.now() - startTime);
        results[s.id] = { status: 'offline', latency: elapsed, ok: false, error: err.message };
      }
    }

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
                <Col xs={24} lg={12}>
                  <Card
                    title={
                      <Space>
                        <UserOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Личная информация</span>
                      </Space>
                    }
                    className="settings-card"
                    loading={loadingData}
                  >
                    {profile && (
                      <div className="profile-info-summary">
                        <Space direction="vertical" size="middle" style={{ width: '100%', marginBottom: 20 }}>
                          <div>
                            <Text type="secondary">Логин / Рабочий Email:</Text>
                            <br />
                            <Text strong style={{ color: 'var(--text-primary)', fontSize: 16 }}>
                              {profile.email}
                            </Text>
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
                  </Card>
                </Col>

                <Col xs={24} lg={12}>
                  <Card
                    title={
                      <Space>
                        <LockOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Безопасность и пароль</span>
                      </Space>
                    }
                    className="settings-card"
                  >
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
                          <Col xs={24} sm={12} md={6} key={theme.key}>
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

                <Col xs={24} lg={12}>
                  <Card
                    title={
                      <Space>
                        <DesktopOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Плотность и поведение таблиц</span>
                      </Space>
                    }
                    className="settings-card"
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

                <Col xs={24} lg={12}>
                  <Card
                    title={
                      <Space>
                        <ExperimentOutlined style={{ color: 'var(--color-primary)' }} />
                        <span>Числовая точность и язык</span>
                      </Space>
                    }
                    className="settings-card"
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
                    className="settings-card"
                  >
                    <Row gutter={[16, 16]}>
                      {Object.entries(DIMENSIONS).map(([dimKey, dim]) => (
                        <Col xs={24} sm={12} key={dimKey}>
                          <div className="dimension-selector-card">
                            <Text strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 4 }}>
                              {dim.name}
                            </Text>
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

                    <div style={{ marginTop: 20, textAlign: 'right' }}>
                      <Button
                        icon={<ReloadOutlined />}
                        onClick={resetUnitsToDefaults}
                      >
                        Сбросить к канонической СИ
                      </Button>
                    </div>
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
                                  <Text strong style={{ color: 'var(--text-primary)' }}>{svcId}</Text>
                                  <Tag color={res.status === 'mock_active' ? 'purple' : res.ok ? 'green' : 'red'}>
                                    {res.status === 'mock_active' ? 'MOCK' : res.ok ? 'OK 200' : 'OFFLINE'}
                                  </Tag>
                                </div>
                                <div className="health-item-meta">
                                  <Text type="secondary" style={{ fontSize: 12 }}>
                                    Задержка: {res.latency} мс
                                  </Text>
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
