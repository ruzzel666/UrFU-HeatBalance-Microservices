import { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Typography,
  Row,
  Col,
  Space,
  Tag,
  Divider,
  Alert,
  Modal,
  Radio,
  QRCode,
  message,
} from 'antd';
import {
  LockOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SafetyOutlined,
  CheckCircleOutlined,
  MailOutlined,
  MobileOutlined,
  QrcodeOutlined,
  DeleteOutlined,
  KeyOutlined,
} from '@ant-design/icons';
import {
  changePassword,
  setup2FaAuthenticator,
  enable2FaAuthenticator,
  send2FaEmailCode,
  enable2FaEmail,
  setPreferred2FaMethod,
  disable2Fa,
} from '../../../api/profileApi';

const { Title, Text, Paragraph } = Typography;

export default function SecurityTab({ profile, onProfileUpdated }) {
  const [passwordForm] = Form.useForm();
  const [loadingPassword, setLoadingPassword] = useState(false);

  // Authenticator Modal state
  const [authSetupModalVisible, setAuthSetupModalVisible] = useState(false);
  const [authSetupData, setAuthSetupData] = useState(null);
  const [authCodeInput, setAuthCodeInput] = useState('');
  const [loadingAuthSetup, setLoadingAuthSetup] = useState(false);
  const [enablingAuth, setEnablingAuth] = useState(false);

  // Email 2FA state
  const [email2FaVisible, setEmail2FaVisible] = useState(false);
  const [email2FaCodeInput, setEmail2FaCodeInput] = useState('');
  const [sendingEmail2FaCode, setSendingEmail2FaCode] = useState(false);
  const [enablingEmail2Fa, setEnablingEmail2Fa] = useState(false);
  const [email2FaCountdown, setEmail2FaCountdown] = useState(0);

  // Disable 2FA state
  const [disable2FaModalVisible, setDisable2FaModalVisible] = useState(false);
  const [disablePasswordInput, setDisablePasswordInput] = useState('');
  const [disabling2Fa, setDisabling2Fa] = useState(false);
  const [updatingMethod, setUpdatingMethod] = useState(false);

  useEffect(() => {
    if (email2FaCountdown > 0) {
      const timer = setTimeout(() => setEmail2FaCountdown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [email2FaCountdown]);

  const handleChangePassword = async (values) => {
    setLoadingPassword(true);
    try {
      await changePassword({
        oldPassword: values.oldPassword,
        newPassword: values.newPassword,
      });
      message.success('Пароль успешно обновлён!');
      passwordForm.resetFields();
    } catch (err) {
      console.error('Change password error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Не удалось обновить пароль');
    } finally {
      setLoadingPassword(false);
    }
  };

  const handleOpenAuthenticatorSetup = async () => {
    setLoadingAuthSetup(true);
    try {
      const data = await setup2FaAuthenticator();
      setAuthSetupData(data);
      setAuthCodeInput('');
      setAuthSetupModalVisible(true);
    } catch (err) {
      console.error('Setup 2FA Authenticator error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Не удалось получить данные для настройки');
    } finally {
      setLoadingAuthSetup(false);
    }
  };

  const handleEnableAuthenticator = async () => {
    if (authCodeInput.trim().length !== 6) {
      message.warning('Введите 6-значный код');
      return;
    }
    setEnablingAuth(true);
    try {
      await enable2FaAuthenticator(authCodeInput.trim());
      message.success('Приложение-аутентификатор успешно подключено!');
      setAuthSetupModalVisible(false);
      setAuthCodeInput('');
      if (onProfileUpdated) onProfileUpdated();
    } catch (err) {
      console.error('Enable Authenticator error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Неверный код подтверждения');
    } finally {
      setEnablingAuth(false);
    }
  };

  const handleSendEmail2FaCode = async () => {
    setSendingEmail2FaCode(true);
    try {
      await send2FaEmailCode();
      message.success('Одноразовый код отправлен на ваш Email!');
      setEmail2FaVisible(true);
      setEmail2FaCountdown(60);
    } catch (err) {
      console.error('Send 2FA Email code error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Не удалось отправить код');
    } finally {
      setSendingEmail2FaCode(false);
    }
  };

  const handleEnableEmail2Fa = async () => {
    if (email2FaCodeInput.trim().length !== 6) {
      message.warning('Введите 6-значный код');
      return;
    }
    setEnablingEmail2Fa(true);
    try {
      await enable2FaEmail(email2FaCodeInput.trim());
      message.success('Двухфакторная защита через Email успешно включена!');
      setEmail2FaVisible(false);
      setEmail2FaCodeInput('');
      if (onProfileUpdated) onProfileUpdated();
    } catch (err) {
      console.error('Enable Email 2FA error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Неверный код подтверждения');
    } finally {
      setEnablingEmail2Fa(false);
    }
  };

  const handleSetPreferredMethod = async (method) => {
    setUpdatingMethod(true);
    try {
      await setPreferred2FaMethod(method);
      message.success(`Приоритетный метод изменён на ${method === 'Authenticator' ? 'Приложение' : 'Email'}`);
      if (onProfileUpdated) onProfileUpdated();
    } catch (err) {
      console.error('Set preferred method error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Не удалось изменить приоритетный метод');
    } finally {
      setUpdatingMethod(false);
    }
  };

  const handleDisable2Fa = async () => {
    if (!disablePasswordInput) {
      message.warning('Введите пароль для подтверждения');
      return;
    }
    setDisabling2Fa(true);
    try {
      await disable2Fa(disablePasswordInput);
      message.success('Двухфакторная аутентификация отключена');
      setDisable2FaModalVisible(false);
      setDisablePasswordInput('');
      if (onProfileUpdated) onProfileUpdated();
    } catch (err) {
      console.error('Disable 2FA error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Не удалось отключить 2FA');
    } finally {
      setDisabling2Fa(false);
    }
  };

  return (
    <div className="security-tab-pane">
      <Row gutter={[24, 24]}>
        {/* Карточка: Пароль */}
        <Col xs={24}>
          <Card
            title={
              <Space>
                <LockOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Безопасность и пароль</span>
              </Space>
            }
            className="settings-card"
          >
            <div className="card-main-content">
              <Form
                form={passwordForm}
                layout="vertical"
                onFinish={handleChangePassword}
              >
                <Row gutter={[20, 0]}>
                  <Col xs={24} md={8}>
                    <Form.Item
                      name="oldPassword"
                      label="Текущий пароль"
                      rules={[{ required: true, message: 'Введите текущий пароль' }]}
                    >
                      <Input.Password prefix={<LockOutlined />} placeholder="Текущий пароль" size="large" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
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
                  </Col>
                  <Col xs={24} md={8}>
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
                  </Col>
                </Row>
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
                    <SafetyCertificateOutlined style={{ marginRight: 6, color: 'var(--color-success)' }} />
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

        {/* Карточка: 2FA */}
        <Col xs={24}>
          <Card
            title={
              <Space>
                <SafetyOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Двухфакторная аутентификация (2FA)</span>
              </Space>
            }
            className="settings-card"
            extra={
              profile?.twoFactorEnabled ? (
                <Tag color="success" icon={<CheckCircleOutlined />} style={{ padding: '2px 10px', fontSize: 13 }}>
                  2FA Включена
                </Tag>
              ) : (
                <Tag color="default" icon={<SafetyCertificateOutlined />} style={{ padding: '2px 10px', fontSize: 13 }}>
                  2FA Отключена
                </Tag>
              )
            }
          >
            {profile?.twoFactorEnabled ? (
              <div className="two-factor-active-panel">
                <Alert
                  type="success"
                  showIcon
                  icon={<SafetyCertificateOutlined style={{ fontSize: 20 }} />}
                  message="Ваш профиль надёжно защищён (2FA)"
                  description="При входе в систему с нового устройства потребуется подтверждение кодом. На доверенных устройствах повторный ввод кода не требуется."
                  style={{ marginBottom: 24, borderRadius: 10 }}
                />

                <Row gutter={[24, 24]}>
                  <Col xs={24} md={14}>
                    <Title level={5} style={{ color: 'var(--text-primary)', marginBottom: 12 }}>
                      Приоритетный способ получения кода:
                    </Title>
                    <Radio.Group
                      value={profile.preferredTwoFactorMethod || 'Email'}
                      onChange={(e) => handleSetPreferredMethod(e.target.value)}
                      disabled={updatingMethod}
                      style={{ width: '100%' }}
                    >
                      <Space direction="vertical" style={{ width: '100%' }} size="middle">
                        <div
                          style={{
                            border: '1px solid var(--border-color)',
                            borderRadius: 10,
                            padding: '14px 16px',
                            background: (profile.preferredTwoFactorMethod || 'Email') === 'Email' ? 'rgba(232, 89, 12, 0.08)' : 'transparent',
                          }}
                        >
                          <Radio value="Email">
                            <Space direction="vertical" size={2}>
                              <Text strong style={{ color: 'var(--text-primary)' }}>
                                <MailOutlined style={{ marginRight: 6, color: 'var(--color-primary)' }} />
                                Код на Email ({profile.email})
                              </Text>
                              <Text type="secondary" style={{ fontSize: 13 }}>
                                Одноразовый цифровой код высылается через защищённый SMTP-шлюз УрФУ.
                              </Text>
                            </Space>
                          </Radio>
                        </div>

                        <div
                          style={{
                            border: '1px solid var(--border-color)',
                            borderRadius: 10,
                            padding: '14px 16px',
                            background: profile.preferredTwoFactorMethod === 'Authenticator' ? 'rgba(16, 185, 129, 0.08)' : 'transparent',
                          }}
                        >
                          <Radio value="Authenticator" disabled={!profile.hasAuthenticator}>
                            <Space direction="vertical" size={2}>
                              <Text strong style={{ color: 'var(--text-primary)' }}>
                                <MobileOutlined style={{ marginRight: 6, color: 'var(--color-success)' }} />
                                Приложение-аутентификатор (Google Authenticator, Яндекс Ключ)
                              </Text>
                              <Text type="secondary" style={{ fontSize: 13 }}>
                                Генерация TOTP-кодов на мобильном телефоне, работает офлайн без интернета.
                              </Text>
                            </Space>
                          </Radio>
                        </div>
                      </Space>
                    </Radio.Group>
                  </Col>

                  <Col xs={24} md={10}>
                    <Title level={5} style={{ color: 'var(--text-primary)', marginBottom: 12 }}>
                      Управление аутентификаторами:
                    </Title>
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                      <Button
                        icon={<QrcodeOutlined />}
                        onClick={handleOpenAuthenticatorSetup}
                        loading={loadingAuthSetup}
                        block
                        size="large"
                        className="btn-responsive-text"
                        style={{ textAlign: 'left' }}
                      >
                        {profile.hasAuthenticator ? 'Показать QR-код приложения' : 'Подключить Google Authenticator'}
                      </Button>

                      <Divider style={{ margin: '8px 0' }} />

                      <Button
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => {
                          setDisablePasswordInput('');
                          setDisable2FaModalVisible(true);
                        }}
                        block
                        size="large"
                        className="btn-responsive-text"
                      >
                        Отключить двухфакторную аутентификацию
                      </Button>
                    </Space>
                  </Col>
                </Row>
              </div>
            ) : (
              <div className="two-factor-setup-panel">
                <Paragraph type="secondary" style={{ marginBottom: 20 }}>
                  Включите двухфакторную аутентификацию, чтобы защитить вашу учетную запись от несанкционированного доступа. Выберите предпочтительный способ подтверждения:
                </Paragraph>

                <Row gutter={[20, 20]}>
                  {/* Метод 1: Email */}
                  <Col xs={24} md={12}>
                    <div
                      style={{
                        border: '1px solid var(--border-color)',
                        borderRadius: 12,
                        padding: 20,
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        background: 'rgba(232, 89, 12, 0.03)',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
                          <div
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 10,
                              background: 'rgba(232, 89, 12, 0.15)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: 'var(--color-primary)',
                              fontSize: 22,
                              marginRight: 14,
                            }}
                          >
                            <MailOutlined />
                          </div>
                          <div>
                            <Text strong style={{ fontSize: 16, color: 'var(--text-primary)' }}>
                              Подтверждение через Email
                            </Text>
                            <br />
                            <Text type="secondary" style={{ fontSize: 13 }}>
                              Одноразовые коды на почту {profile?.email}
                            </Text>
                          </div>
                        </div>
                        <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 16 }}>
                          Самый простой способ защиты. При каждом входе с нового устройства на ваш рабочий email высылается 6-значный код безопасности.
                        </Paragraph>
                      </div>

                      {email2FaVisible ? (
                        <div style={{ background: 'var(--bg-card)', padding: 16, borderRadius: 8, border: '1px solid var(--border-color)' }}>
                          <Text style={{ display: 'block', fontSize: 13, marginBottom: 8, color: 'var(--text-secondary)' }}>
                            Введите 6-значный код, отправленный на email:
                          </Text>
                          <Space wrap style={{ width: '100%' }}>
                            <Input
                              value={email2FaCodeInput}
                              onChange={(e) => setEmail2FaCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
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
                              onPressEnter={handleEnableEmail2Fa}
                            />
                            <Button
                              type="primary"
                              size="large"
                              loading={enablingEmail2Fa}
                              disabled={email2FaCodeInput.length !== 6}
                              onClick={handleEnableEmail2Fa}
                              style={{ fontWeight: 500 }}
                            >
                              Включить 2FA
                            </Button>
                            <Button
                              type="text"
                              size="large"
                              disabled={email2FaCountdown > 0 || sendingEmail2FaCode}
                              loading={sendingEmail2FaCode}
                              onClick={handleSendEmail2FaCode}
                            >
                              {email2FaCountdown > 0 ? `Повтор через ${email2FaCountdown} с` : 'Отправить повторно'}
                            </Button>
                            <Button
                              type="text"
                              size="large"
                              onClick={() => { setEmail2FaVisible(false); setEmail2FaCodeInput(''); }}
                            >
                              Отмена
                            </Button>
                          </Space>
                        </div>
                      ) : (
                        <Button
                          type="primary"
                          icon={<MailOutlined />}
                          size="large"
                          loading={sendingEmail2FaCode}
                          onClick={handleSendEmail2FaCode}
                          style={{
                            background: 'var(--color-primary)',
                            border: 'none',
                            fontWeight: 500,
                          }}
                        >
                          Подключить 2FA по Email
                        </Button>
                      )}
                    </div>
                  </Col>

                  {/* Метод 2: Authenticator App */}
                  <Col xs={24} md={12}>
                    <div
                      style={{
                        border: '1px solid var(--border-color)',
                        borderRadius: 12,
                        padding: 20,
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        background: 'rgba(16, 185, 129, 0.03)',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
                          <div
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 10,
                              background: 'rgba(16, 185, 129, 0.15)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: 'var(--color-success)',
                              fontSize: 22,
                              marginRight: 14,
                            }}
                          >
                            <MobileOutlined />
                          </div>
                          <div>
                            <Text strong style={{ fontSize: 16, color: 'var(--text-primary)' }}>
                              Приложение-аутентификатор (TOTP)
                            </Text>
                            <br />
                            <Text type="secondary" style={{ fontSize: 13 }}>
                              Google Authenticator, Яндекс Ключ, 2FAS
                            </Text>
                          </div>
                        </div>
                        <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 16 }}>
                          Максимальный уровень безопасности. Генерация одноразовых кодов прямо на вашем смартфоне каждые 30 секунд. Работает полностью автономно.
                        </Paragraph>
                      </div>

                      <Button
                        type="primary"
                        icon={<QrcodeOutlined />}
                        size="large"
                        loading={loadingAuthSetup}
                        onClick={handleOpenAuthenticatorSetup}
                        style={{
                          background: 'var(--color-success)',
                          border: 'none',
                          fontWeight: 500,
                        }}
                      >
                        Настроить Authenticator
                      </Button>
                    </div>
                  </Col>
                </Row>
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* Модальное окно: Настройка Authenticator */}
      <Modal
        title={
          <Space>
            <MobileOutlined style={{ color: 'var(--color-primary)' }} />
            <span>Настройка приложения-аутентификатора</span>
          </Space>
        }
        open={authSetupModalVisible}
        onCancel={() => {
          setAuthSetupModalVisible(false);
          setAuthCodeInput('');
        }}
        footer={[
          <Button
            key="cancel"
            size="large"
            onClick={() => {
              setAuthSetupModalVisible(false);
              setAuthCodeInput('');
            }}
          >
            Отмена
          </Button>,
          <Button
            key="submit"
            type="primary"
            size="large"
            icon={<CheckCircleOutlined />}
            loading={enablingAuth}
            disabled={authCodeInput.trim().length !== 6}
            onClick={handleEnableAuthenticator}
            style={{
              background: 'var(--color-success)',
              border: 'none',
              fontWeight: 500,
            }}
          >
            Подтвердить и включить
          </Button>,
        ]}
        width={520}
        destroyOnClose
      >
        <div style={{ paddingTop: 12 }}>
          <Paragraph type="secondary" style={{ marginBottom: 16 }}>
            Отсканируйте QR-код в мобильном приложении (Google Authenticator, Яндекс Ключ, 2FAS или Microsoft Authenticator):
          </Paragraph>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              background: 'var(--bg-card)',
              borderRadius: 12,
              marginBottom: 16,
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
              width: 'fit-content',
              margin: '0 auto 16px auto',
            }}
          >
            {authSetupData?.authenticatorUri ? (
              <QRCode
                value={authSetupData.authenticatorUri}
                size={180}
                bordered={false}
              />
            ) : (
              <div style={{ width: 180, height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Text type="secondary">Загрузка…</Text>
              </div>
            )}
          </div>

          <div
            style={{
              background: 'var(--bg-card)',
              padding: '12px 16px',
              borderRadius: 8,
              border: '1px solid var(--border-color)',
              marginBottom: 18,
            }}
          >
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
              Не удается отсканировать? Введите секретный ключ вручную:
            </Text>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text
                code
                copyable={{
                  text: authSetupData?.sharedKey || '',
                  onCopy: () => message.success('Секретный ключ скопирован!'),
                }}
                style={{
                  fontSize: 14,
                  letterSpacing: 2,
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  wordBreak: 'break-all',
                }}
              >
                {authSetupData?.formattedKey || authSetupData?.sharedKey || '•••• •••• •••• ••••'}
              </Text>
            </div>
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 8, color: 'var(--text-primary)' }}>
              Введите 6-значный код из приложения для подтверждения:
            </Text>
            <Input
              value={authCodeInput}
              onChange={(e) => setAuthCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              maxLength={6}
              size="large"
              autoFocus
              onPressEnter={handleEnableAuthenticator}
              style={{
                fontFamily: 'Consolas, monospace',
                fontSize: 24,
                letterSpacing: 8,
                textAlign: 'center',
                fontWeight: 600,
              }}
            />
          </div>
        </div>
      </Modal>

      {/* Модальное окно: Отключение 2FA */}
      <Modal
        title={
          <Space>
            <SafetyOutlined style={{ color: 'var(--color-error)' }} />
            <span>Отключение двухфакторной аутентификации</span>
          </Space>
        }
        open={disable2FaModalVisible}
        onCancel={() => {
          setDisable2FaModalVisible(false);
          setDisablePasswordInput('');
        }}
        footer={[
          <Button
            key="cancel"
            size="large"
            onClick={() => {
              setDisable2FaModalVisible(false);
              setDisablePasswordInput('');
            }}
          >
            Отмена
          </Button>,
          <Button
            key="disable"
            danger
            type="primary"
            size="large"
            icon={<DeleteOutlined />}
            loading={disabling2Fa}
            disabled={!disablePasswordInput}
            onClick={handleDisable2Fa}
          >
            Подтвердить и отключить
          </Button>,
        ]}
        width={460}
        destroyOnClose
      >
        <div style={{ paddingTop: 12 }}>
          <Alert
            type="warning"
            showIcon
            message="Внимание: снижение безопасности"
            description="После отключения двухфакторной аутентификации для входа в систему будет требоваться только пароль."
            style={{ marginBottom: 18 }}
          />

          <Text strong style={{ display: 'block', marginBottom: 8, color: 'var(--text-primary)' }}>
            Для подтверждения введите текущий пароль от учетной записи:
          </Text>
          <Input.Password
            value={disablePasswordInput}
            onChange={(e) => setDisablePasswordInput(e.target.value)}
            placeholder="Ваш текущий пароль"
            size="large"
            autoFocus
            onPressEnter={handleDisable2Fa}
          />
        </div>
      </Modal>
    </div>
  );
}
