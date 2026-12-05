import { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Typography, message, Space } from 'antd';
import {
  UserOutlined,
  LockOutlined,
  FireOutlined,
  SafetyCertificateOutlined,
  MailOutlined,
  MobileOutlined,
  ArrowLeftOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { getOrCreateDeviceId, getDeviceName } from '../../utils/deviceInfo';
import './LoginPage.css';

const { Title, Text, Paragraph } = Typography;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState('credentials'); // 'credentials' | '2fa'
  const [credentials, setCredentials] = useState({ username: '', password: '' });
  const [twoFactorData, setTwoFactorData] = useState({
    token: '',
    method: 'Email',
    maskedEmail: '',
  });
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);
  const [resendingCode, setResendingCode] = useState(false);

  const navigate = useNavigate();

  const getApiBaseUrl = () => {
    if (import.meta.env.VITE_API_BASE_URL) {
      return import.meta.env.VITE_API_BASE_URL;
    }
    return `http://${window.location.hostname}:5000/api`;
  };

  // Countdown timer for 2FA resend
  useEffect(() => {
    if (resendCountdown <= 0) return;
    const timer = setInterval(() => {
      setResendCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const handleSuccessfulAuth = (authData, username) => {
    localStorage.setItem('auth_token', authData.access_token);
    if (authData.refresh_token) {
      localStorage.setItem('refresh_token', authData.refresh_token);
    }
    localStorage.setItem('username', username);

    const urlParams = new URLSearchParams(window.location.search);
    const redirectParam = urlParams.get('redirect');
    const storedRedirect = sessionStorage.getItem('redirect_after_login');
    const targetUrl = redirectParam || storedRedirect || '/';

    try {
      sessionStorage.removeItem('redirect_after_login');
    } catch {
      // Ignore if storage unavailable
    }

    navigate(targetUrl, { replace: true });
  };

  const onFinishCredentials = async (values) => {
    setLoading(true);
    try {
      const apiBaseUrl = getApiBaseUrl();
      const tokenUrl = apiBaseUrl.replace('/api', '/connect/token');

      const params = new URLSearchParams();
      params.append('grant_type', 'password');
      params.append('username', values.username);
      params.append('password', values.password);
      params.append('client_id', 'heatbalance-web');
      params.append('scope', 'openid profile email roles offline_access datasets:read datasets:write datasets:delete runs:read runs:execute reports:generate admin conveyor:calculate chamber:calculate electric:calculate drum:calculate expert:read expert:write');
      params.append('device_id', getOrCreateDeviceId());
      params.append('device_name', getDeviceName());

      const response = await axios.post(tokenUrl, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      if (response.data?.access_token) {
        message.success('Вход выполнен успешно!');
        handleSuccessfulAuth(response.data, values.username);
      } else {
        message.error('Не удалось получить токен авторизации.');
      }
    } catch (error) {
      console.error('Login error:', error);
      const data = error.response?.data;

      // Handle Two-Factor Challenge requirement
      if (data?.error === 'requires_two_factor') {
        setCredentials({ username: values.username, password: values.password });
        setTwoFactorData({
          token: data.two_factor_token,
          method: data.two_factor_method || 'Email',
          maskedEmail: data.masked_email || '',
        });
        setTwoFactorCode('');
        setResendCountdown(60);
        setStep('2fa');
        message.info('Вход с нового устройства: требуется подтверждение кодом безопасности.');
        return;
      }

      const errorDescription = data?.error_description || 'Неверное имя пользователя или пароль';
      message.error(`Ошибка входа: ${errorDescription}`);
    } finally {
      setLoading(false);
    }
  };

  const onFinishTwoFactor = async (e) => {
    if (e) e.preventDefault();
    if (!twoFactorCode || twoFactorCode.trim().length !== 6) {
      message.warning('Пожалуйста, введите полный 6-значный цифровой код.');
      return;
    }

    setLoading(true);
    try {
      const apiBaseUrl = getApiBaseUrl();
      const tokenUrl = apiBaseUrl.replace('/api', '/connect/token');

      const params = new URLSearchParams();
      params.append('grant_type', 'password');
      params.append('username', credentials.username);
      params.append('password', credentials.password);
      params.append('client_id', 'heatbalance-web');
      params.append('scope', 'openid profile email roles offline_access datasets:read datasets:write datasets:delete runs:read runs:execute reports:generate admin conveyor:calculate chamber:calculate electric:calculate drum:calculate expert:read expert:write');
      params.append('two_factor_code', twoFactorCode.trim());
      params.append('two_factor_token', twoFactorData.token);
      params.append('two_factor_method', twoFactorData.method);
      params.append('device_id', getOrCreateDeviceId());
      params.append('device_name', getDeviceName());

      const response = await axios.post(tokenUrl, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      if (response.data?.access_token) {
        message.success('Двухфакторная проверка пройдена! Добро пожаловать.');
        handleSuccessfulAuth(response.data, credentials.username);
      } else {
        message.error('Не удалось получить токен авторизации.');
      }
    } catch (error) {
      console.error('2FA Verification error:', error);
      const desc = error.response?.data?.error_description || 'Неверный или просроченный код двухфакторной аутентификации.';
      message.error(desc);
    } finally {
      setLoading(false);
    }
  };

  const handleResendEmailCode = async () => {
    if (resendCountdown > 0 || resendingCode) return;
    setResendingCode(true);
    try {
      const apiBaseUrl = getApiBaseUrl();
      const res = await axios.post(`${apiBaseUrl}/auth/two-factor/send-email-code`, {
        twoFactorToken: twoFactorData.token,
      });
      message.success(res.data?.message || 'Новый проверочный код отправлен на вашу почту!');
      setResendCountdown(60);
    } catch (err) {
      console.error('Failed to resend code:', err);
      const msg = err.response?.data?.error || 'Не удалось отправить код повторно.';
      message.error(msg);
    } finally {
      setResendingCode(false);
    }
  };



  return (
    <div className="login-container">
      <div className="login-background" />
      <Card className="login-card" bordered={false}>
        {step === 'credentials' ? (
          <>
            <div className="login-header">
              <div className="login-logo">
                <FireOutlined />
              </div>
              <Title level={2} className="login-title">Вход в систему</Title>
              <Text type="secondary" className="login-subtitle">
                Вход в систему расчёта тепловых балансов
              </Text>
            </div>

            <Form
              name="login"
              initialValues={{ remember: true }}
              onFinish={onFinishCredentials}
              layout="vertical"
              size="large"
            >
              <Form.Item
                name="username"
                rules={[{ required: true, message: 'Пожалуйста, введите имя пользователя!' }]}
              >
                <Input 
                  prefix={<UserOutlined className="site-form-item-icon" />} 
                  placeholder="Имя пользователя или Email" 
                />
              </Form.Item>

              <Form.Item
                name="password"
                rules={[{ required: true, message: 'Пожалуйста, введите пароль!' }]}
              >
                <Input.Password
                  prefix={<LockOutlined className="site-form-item-icon" />}
                  placeholder="Пароль"
                />
              </Form.Item>

              <Form.Item>
                <Button type="primary" htmlType="submit" className="login-form-button" loading={loading} block>
                  Войти
                </Button>
              </Form.Item>

              <div className="login-footer">
                <Text type="secondary">Нет аккаунта? </Text>
                <Link to="/register" className="login-link">Зарегистрироваться</Link>
              </div>
            </Form>
          </>
        ) : (
          <div className="two-factor-login-step animate-fade-in">
            <div className="login-header">
              <div className="login-logo two-factor-logo">
                <SafetyCertificateOutlined />
              </div>
              <Title level={2} className="login-title">Двухфакторная защита</Title>
              <Paragraph type="secondary" className="login-subtitle">
                {twoFactorData.method === 'Email' ? (
                  <>
                    <MailOutlined className="two-factor-email-icon" />
                    Код безопасности отправлен на почту{' '}
                    <strong className="two-factor-email-target">{twoFactorData.maskedEmail}</strong>
                  </>
                ) : (
                  <>
                    <MobileOutlined className="two-factor-mobile-icon" />
                    Введите 6-значный код из приложения <strong>Google Authenticator</strong> или <strong>Яндекс Ключ</strong>
                  </>
                )}
              </Paragraph>
            </div>

            <form onSubmit={onFinishTwoFactor} className="two-factor-form">
              <div className="two-factor-code-wrapper">
                <Input
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  maxLength={6}
                  autoFocus
                  size="large"
                  className="two-factor-input"
                />
              </div>

              <Button
                type="primary"
                htmlType="submit"
                className="login-form-button"
                loading={loading}
                disabled={twoFactorCode.length !== 6}
                block
                style={{ marginTop: 20 }}
              >
                Подтвердить и войти
              </Button>

              <div className="two-factor-actions" style={{ marginTop: 18, textAlign: 'center' }}>
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  {twoFactorData.method === 'Email' && (
                    <Button
                      type="text"
                      disabled={resendCountdown > 0 || resendingCode}
                      loading={resendingCode}
                      onClick={handleResendEmailCode}
                      icon={<ReloadOutlined />}
                      className={`two-factor-resend-btn ${resendCountdown > 0 ? 'is-disabled' : ''}`}
                    >
                      {resendCountdown > 0 ? `Повторная отправка через ${resendCountdown} с` : 'Отправить код повторно'}
                    </Button>
                  )}

                  <Button
                    type="link"
                    icon={<ArrowLeftOutlined />}
                    onClick={() => {
                      setStep('credentials');
                      setTwoFactorCode('');
                    }}
                    className="two-factor-back-btn"
                  >
                    Вернуться к вводу логина
                  </Button>
                </Space>
              </div>
            </form>
          </div>
        )}
      </Card>
    </div>
  );
}

