import { useState, useEffect } from 'react';
import {
  Card,
  Tabs,
  Form,
  Input,
  Button,
  Switch,
  Typography,
  Row,
  Col,
  Space,
  Tag,
  Divider,
  message,
  Tooltip
} from 'antd';
import {
  SettingOutlined,
  UserOutlined,
  LockOutlined,
  CheckCircleOutlined,
  ApiOutlined,
  BgColorsOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import { useTheme } from '../../App';
import { getProfile, updateProfile, changePassword } from '../../api/profileApi';
import { getUseMocks, setUseMocks } from '../../api/axiosInstance';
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

  // Mock mode state
  const [useMocks, setUseMocksState] = useState(getUseMocks());

  const loadProfile = async () => {
    setLoadingData(true);
    try {
      const data = await getProfile();
      setProfile(data);
      profileForm.setFieldsValue({
        displayName: data.displayName || ''
      });
    } catch (e) {
      console.error('Failed to load profile:', e);
      message.error('Не удалось загрузить данные профиля.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleUpdateProfile = async (values) => {
    setLoadingProfile(true);
    try {
      const result = await updateProfile(values);
      message.success('Имя профиля успешно обновлено!');
      setProfile(prev => ({ ...prev, displayName: result.displayName }));
      // Update localStorage cached name if needed
      localStorage.setItem('username', values.displayName || profile.userName);
      window.location.reload(); // Reload to update MainLayout welcome message
    } catch (e) {
      console.error(e);
      message.error('Ошибка при обновлении профиля.');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleChangePassword = async (values) => {
    setLoadingPassword(true);
    try {
      await changePassword({
        oldPassword: values.oldPassword,
        newPassword: values.newPassword
      });
      message.success('Пароль успешно изменен!');
      passwordForm.resetFields();
    } catch (e) {
      console.error(e);
      // axiosInstance already shows standard validation errors, but we add a fallback
      if (e.response?.data?.error) {
        message.error(e.response.data.error);
      } else {
        message.error('Не удалось изменить пароль. Проверьте старый пароль.');
      }
    } finally {
      setLoadingPassword(false);
    }
  };

  const handleMockToggle = (checked) => {
    setUseMocks(checked);
    setUseMocksState(checked);
    if (checked) {
      message.info('Включен демонстрационный режим. Данные расчетов будут имитироваться локально.');
    } else {
      message.success('Включен рабочий режим. Запросы расчетов будут отправляться на бэкенд.');
    }
  };

  const themesList = [
    {
      key: 'light',
      title: 'Светлая',
      desc: 'Теплая оранжевая палитра',
      primary: '#e8590c',
      bg: '#f7f5f2',
      dark: false
    },
    {
      key: 'dark',
      title: 'Тёмная',
      desc: 'Сланцево-серая палитра',
      primary: '#ff7a45',
      bg: '#0f172a',
      dark: true
    },
    {
      key: 'emerald',
      title: 'Изумрудная',
      desc: 'Насыщенный темно-зеленый',
      primary: '#10b981',
      bg: '#022c22',
      dark: true
    },
    {
      key: 'ocean',
      title: 'Океанская',
      desc: 'Глубокий синий индиго',
      primary: '#0ea5e9',
      bg: '#083344',
      dark: true
    }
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
            Управление личным аккаунтом, переключение тем и демонстрационного режима расчетов
          </Paragraph>
        </div>
      </div>

      <Tabs
        defaultActiveKey="profile"
        className="settings-tabs animate-fade-in-up delay-1"
        items={[
          {
            key: 'profile',
            label: (
              <span>
                <UserOutlined />
                Профиль пользователя
              </span>
            ),
            children: (
              <Row gutter={[24, 24]}>
                <Col xs={24} lg={12}>
                  <Card title="Личная информация" className="settings-card" loading={loadingData}>
                    {profile && (
                      <div className="profile-info-summary">
                        <Space direction="vertical" size="small" style={{ width: '100%', marginBottom: 20 }}>
                          <div>
                            <Text type="secondary">Логин / Email:</Text>
                            <br />
                            <Text strong style={{ color: 'var(--text-primary)' }}>{profile.email}</Text>
                          </div>
                          <div>
                            <Text type="secondary">Роли в системе:</Text>
                            <br />
                            <Space size="small" style={{ marginTop: 4 }}>
                              {profile.roles && profile.roles.length > 0 ? (
                                profile.roles.map(r => <Tag color="volcano" key={r}>{r}</Tag>)
                              ) : (
                                <Tag color="blue">Пользователь</Tag>
                              )}
                            </Space>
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
                        label="Отображаемое имя"
                        rules={[{ required: true, message: 'Пожалуйста, введите имя!' }]}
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
                  <Card title="Безопасность и пароль" className="settings-card">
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
                          { min: 6, message: 'Пароль должен быть не менее 6 символов' }
                        ]}
                      >
                        <Input.Password prefix={<LockOutlined />} placeholder="Новый пароль" size="large" />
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
                              return Promise.reject(new Error('Пароли не совпадают!'));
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
                        Изменить пароль
                      </Button>
                    </Form>
                  </Card>
                </Col>
              </Row>
            )
          },
          {
            key: 'appearance',
            label: (
              <span>
                <BgColorsOutlined />
                Оформление и режим
              </span>
            ),
            children: (
              <Row gutter={[24, 24]}>
                <Col xs={24}>
                  <Card title="Цветовая тема оформления" className="settings-card">
                    <Paragraph type="secondary" style={{ marginBottom: 20 }}>
                      Выберите тему оформления для интерфейса приложения. Изменения применяются мгновенно.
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
                                border: isSelected ? `2px solid ${theme.primary}` : '2px solid rgba(255, 255, 255, 0.08)'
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
                
                <Col xs={24}>
                  <Card title="Параметры API и отладки" className="settings-card">
                    <Row align="middle" justify="space-between">
                      <Col xs={24} md={16}>
                        <Space align="start" size="middle">
                          <ApiOutlined style={{ fontSize: 24, color: 'var(--color-primary)', marginTop: 4 }} />
                          <div>
                            <Text strong style={{ fontSize: 16, color: 'var(--text-primary)' }}>
                              Демонстрационный режим расчётов (Mock Mode)
                            </Text>
                            <br />
                            <Text type="secondary">
                              При включении расчёты будут выполняться мгновенно на клиенте с использованием встроенной математической модели.
                              Режим позволяет тестировать UI без запущенных докер-контейнеров бэкенда.
                            </Text>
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
              </Row>
            )
          }
        ]}
      />
    </div>
  );
}
