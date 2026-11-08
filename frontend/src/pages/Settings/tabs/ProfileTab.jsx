import { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Typography,
  Space,
  Tag,
  Divider,
  message,
} from 'antd';
import {
  UserOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SafetyCertificateOutlined,
  MailOutlined,
  CheckOutlined,
} from '@ant-design/icons';
import {
  updateProfile,
  sendEmailConfirmationCode,
  verifyEmailCode,
} from '../../../api/profileApi';

const { Text } = Typography;

export default function ProfileTab({ profile, loadingData, onProfileUpdated }) {
  const [profileForm] = Form.useForm();
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Email verification state
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);

  useEffect(() => {
    if (profile) {
      profileForm.setFieldsValue({
        displayName: profile.displayName || '',
      });
    }
  }, [profile, profileForm]);

  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => setResendCountdown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  const handleUpdateProfile = async (values) => {
    setLoadingProfile(true);
    try {
      await updateProfile({ displayName: values.displayName });
      message.success('Профиль успешно обновлен!');
      if (onProfileUpdated) onProfileUpdated();
    } catch (err) {
      console.error('Update profile error:', err);
      message.error(err.response?.data?.message || 'Не удалось обновить профиль');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleSendEmailCode = async () => {
    setSendingCode(true);
    try {
      await sendEmailConfirmationCode();
      message.success('Код подтверждения отправлен на вашу почту!');
      setShowCodeInput(true);
      setResendCountdown(60);
    } catch (err) {
      console.error('Send email code error:', err);
      message.error(err.response?.data?.message || 'Не удалось отправить код');
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyEmailCode = async () => {
    if (verificationCode.length !== 6) {
      message.warning('Код подтверждения должен содержать 6 цифр');
      return;
    }
    setVerifyingCode(true);
    try {
      await verifyEmailCode(verificationCode);
      message.success('Email успешно подтвержден!');
      setShowCodeInput(false);
      setVerificationCode('');
      if (onProfileUpdated) onProfileUpdated();
    } catch (err) {
      console.error('Verify email code error:', err);
      message.error(err.response?.data?.message || 'Неверный или просроченный код');
    } finally {
      setVerifyingCode(false);
    }
  };

  return (
    <div className="profile-tab-pane">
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
    </div>
  );
}
