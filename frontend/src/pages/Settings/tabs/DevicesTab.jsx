import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Table,
  Button,
  Typography,
  Space,
  Tag,
  Modal,
  Input,
  Alert,
  Radio,
  message,
} from 'antd';
import {
  DesktopOutlined,
  MobileOutlined,
  ReloadOutlined,
  DisconnectOutlined,
  CrownOutlined,
  MailOutlined,
} from '@ant-design/icons';
import {
  getUserDevices,
  revokeDevice,
  revokeOtherDevices,
  sendRevokeDevicesEmailCode,
} from '../../../api/profileApi';
import { getOrCreateDeviceId } from '../../../utils/deviceInfo';

const { Text, Paragraph } = Typography;

export default function DevicesTab({ profile }) {
  const [devices, setDevices] = useState([]);
  const [loadingDevices, setLoadingDevices] = useState(false);

  // Revoke other devices modal state
  const [revokeModalVisible, setRevokeModalVisible] = useState(false);
  const [revokePasswordInput, setRevokePasswordInput] = useState('');
  const [revokeCodeInput, setRevokeCodeInput] = useState('');
  const [revokeMethod, setRevokeMethod] = useState('Email');
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [sendingRevokeEmailCode, setSendingRevokeEmailCode] = useState(false);
  const [revokeEmailCountdown, setRevokeEmailCountdown] = useState(0);

  const loadDevices = useCallback(async () => {
    setLoadingDevices(true);
    try {
      const data = await getUserDevices(getOrCreateDeviceId());
      setDevices(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load devices:', err);
      message.error('Не удалось загрузить список активных устройств');
    } finally {
      setLoadingDevices(false);
    }
  }, []);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  useEffect(() => {
    if (revokeEmailCountdown > 0) {
      const timer = setTimeout(() => setRevokeEmailCountdown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [revokeEmailCountdown]);

  const handleRevokeSingleDevice = async (deviceId) => {
    Modal.confirm({
      title: 'Отвязать устройство?',
      content: 'Сессия на выбранном устройстве будет мгновенно аннулирована.',
      okText: 'Отвязать',
      okType: 'danger',
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await revokeDevice(deviceId);
          message.success('Устройство успешно отвязано');
          loadDevices();
        } catch (err) {
          console.error('Revoke device error:', err);
          message.error(err.response?.data?.error || err.response?.data?.message || 'Не удалось отвязать устройство');
        }
      },
    });
  };

  const handleOpenRevokeModal = () => {
    setRevokePasswordInput('');
    setRevokeCodeInput('');
    setRevokeMethod(profile?.hasAuthenticator ? 'Authenticator' : 'Email');
    setRevokeModalVisible(true);
  };

  const handleSendRevokeEmailCode = async () => {
    setSendingRevokeEmailCode(true);
    try {
      await sendRevokeDevicesEmailCode();
      message.success('Код подтверждения отправлен на ваш Email!');
      setRevokeEmailCountdown(60);
    } catch (err) {
      console.error('Send revoke email code error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Не удалось отправить код');
    } finally {
      setSendingRevokeEmailCode(false);
    }
  };

  const handleConfirmRevokeOtherDevices = async () => {
    setRevokingOthers(true);
    try {
      const payload = {
        currentDeviceId: getOrCreateDeviceId(),
      };
      if (profile?.twoFactorEnabled) {
        payload.code = revokeCodeInput.trim();
        payload.method = revokeMethod;
      } else {
        payload.password = revokePasswordInput;
      }

      const res = await revokeOtherDevices(payload);
      message.success(res?.message || 'Все остальные сессии успешно завершены!');
      setRevokeModalVisible(false);
      setRevokeCodeInput('');
      setRevokePasswordInput('');
      loadDevices();
    } catch (err) {
      console.error('Revoke other devices error:', err);
      message.error(err.response?.data?.error || err.response?.data?.message || 'Не удалось завершить сессии');
    } finally {
      setRevokingOthers(false);
    }
  };

  return (
    <div className="devices-tab-pane">
      <Card
        title={
          <Space>
            <DesktopOutlined style={{ color: 'var(--color-primary)' }} />
            <span>Активные устройства и сессии</span>
            {devices.length > 0 && <Tag color="orange">{devices.length}</Tag>}
          </Space>
        }
        className="settings-card settings-card-responsive-head"
        extra={
          <Space wrap className="devices-extra-actions">
            <Button
              danger
              icon={<DisconnectOutlined />}
              loading={revokingOthers}
              disabled={devices.length <= 1}
              onClick={handleOpenRevokeModal}
              className="btn-responsive-text"
            >
              Завершить все другие сессии
            </Button>
            <Button
              icon={<ReloadOutlined />}
              loading={loadingDevices}
              onClick={loadDevices}
              title="Обновить список устройств"
              className="btn-responsive-text"
            >
              Обновить
            </Button>
          </Space>
        }
      >
        <Paragraph type="secondary" style={{ marginBottom: 18 }}>
          Список рабочих станций и мобильных устройств, с которых выполнен вход в вашу учётную запись. Устройство, с которого вход выполняется чаще всего, автоматически помечается как <strong style={{ color: 'var(--text-primary)' }}>Основное</strong> и надёжно защищено от отвязки сторонними сессиями.
        </Paragraph>

        {/* Desktop View: Table with horizontal scroll */}
        <div className="devices-desktop-view hidden-on-mobile">
          <Table
            dataSource={devices}
            rowKey="id"
            loading={loadingDevices}
            pagination={false}
            className="devices-table"
            scroll={{ x: 650 }}
            columns={[
              {
                title: 'Устройство / Браузер',
                dataIndex: 'deviceName',
                key: 'deviceName',
                render: (text, record) => {
                  const isMob = /phone|android|iphone|ios|ipad/i.test(record.deviceName || '');
                  return (
                    <Space align="center">
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 8,
                          background: record.isPrimary
                            ? 'rgba(250, 173, 20, 0.16)'
                            : record.isCurrent
                            ? 'rgba(82, 196, 26, 0.15)'
                            : 'rgba(232, 89, 12, 0.12)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: record.isPrimary ? 'var(--color-warning)' : record.isCurrent ? 'var(--color-success)' : 'var(--color-primary)',
                          fontSize: 18,
                        }}
                      >
                        {isMob ? <MobileOutlined /> : <DesktopOutlined />}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Text strong style={{ color: 'var(--text-primary)' }}>
                            {record.deviceName || 'Рабочая станция'}
                          </Text>
                          {record.isPrimary && (
                            <Tag color="gold" icon={<CrownOutlined />} style={{ margin: 0, padding: '0 6px' }}>
                              Основное
                            </Tag>
                          )}
                          {record.isCurrent && (
                            <Tag color="success" style={{ margin: 0, padding: '0 6px' }}>
                              Текущее
                            </Tag>
                          )}
                        </div>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {record.clientType || 'Браузерный клиент'}
                        </Text>
                      </div>
                    </Space>
                  );
                },
              },
              {
                title: 'IP-адрес',
                dataIndex: 'ipAddress',
                key: 'ipAddress',
                width: 140,
                render: (ip) => (
                  <Text code style={{ fontSize: 13 }}>
                    {ip || '127.0.0.1'}
                  </Text>
                ),
              },
              {
                title: 'Первый вход',
                dataIndex: 'createdAt',
                key: 'createdAt',
                width: 160,
                render: (date) => (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {date ? new Date(date).toLocaleString('ru-RU') : '—'}
                  </Text>
                ),
              },
              {
                title: 'Последняя активность',
                dataIndex: 'lastActiveAt',
                key: 'lastActiveAt',
                width: 170,
                render: (date) => (
                  <Text style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                    {date ? new Date(date).toLocaleString('ru-RU') : 'Только что'}
                  </Text>
                ),
              },
              {
                title: 'Действие',
                key: 'actions',
                width: 120,
                align: 'right',
                render: (_, record) => {
                  if (record.isCurrent) {
                    return <Tag color="blue">Ваш сеанс</Tag>;
                  }
                  return (
                    <Button
                      danger
                      type="link"
                      size="small"
                      onClick={() => handleRevokeSingleDevice(record.id)}
                    >
                      Отвязать
                    </Button>
                  );
                },
              },
            ]}
          />
        </div>

        {/* Mobile View: Cards */}
        <div className="devices-mobile-view visible-on-mobile">
          <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
            {devices.map((device) => {
              const isMob = /phone|android|iphone|ios|ipad/i.test(device.deviceName || '');
              return (
                <div
                  key={device.id}
                  style={{
                    border: '1px solid var(--border-color)',
                    borderRadius: 10,
                    padding: 16,
                    background: 'var(--bg-card)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Space>
                      {isMob ? <MobileOutlined /> : <DesktopOutlined />}
                      <Text strong style={{ color: 'var(--text-primary)' }}>
                        {device.deviceName || 'Рабочая станция'}
                      </Text>
                    </Space>
                    <div>
                      {device.isPrimary && <Tag color="gold">Основное</Tag>}
                      {device.isCurrent && <Tag color="success">Текущее</Tag>}
                    </div>
                  </div>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                    IP: {device.ipAddress || '127.0.0.1'} · Активность: {device.lastActiveAt ? new Date(device.lastActiveAt).toLocaleString('ru-RU') : 'Только что'}
                  </Text>
                  {!device.isCurrent && (
                    <div style={{ marginTop: 10, textAlign: 'right' }}>
                      <Button
                        danger
                        size="small"
                        onClick={() => handleRevokeSingleDevice(device.id)}
                      >
                        Отвязать устройство
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </Space>
        </div>
      </Card>

      {/* Revoke All Other Devices Modal */}
      <Modal
        title={
          <Space>
            <DisconnectOutlined style={{ color: 'var(--color-error)' }} />
            <span>Завершить все другие сессии</span>
          </Space>
        }
        open={revokeModalVisible}
        onCancel={() => {
          setRevokeModalVisible(false);
          setRevokeCodeInput('');
          setRevokePasswordInput('');
        }}
        footer={[
          <Button
            key="cancel"
            size="large"
            onClick={() => {
              setRevokeModalVisible(false);
              setRevokeCodeInput('');
              setRevokePasswordInput('');
            }}
          >
            Отмена
          </Button>,
          <Button
            key="revoke"
            danger
            type="primary"
            size="large"
            icon={<DisconnectOutlined />}
            loading={revokingOthers}
            disabled={profile?.twoFactorEnabled ? revokeCodeInput.length !== 6 : !revokePasswordInput}
            onClick={handleConfirmRevokeOtherDevices}
          >
            Подтвердить и отвязать
          </Button>,
        ]}
        width={480}
        destroyOnClose
      >
        <div style={{ paddingTop: 8 }}>
          <Alert
            type="warning"
            showIcon
            message="Отключение неактивных сессий"
            description="Все рабочие станции и мобильные устройства кроме текущего будут отключены. При следующем входе с любого из них потребуется подтверждение кодом 2FA."
            style={{ marginBottom: 18, borderRadius: 8 }}
          />

          {profile?.twoFactorEnabled ? (
            <div>
              <Text strong style={{ display: 'block', marginBottom: 10, color: 'var(--text-primary)' }}>
                Подтверждение личности (двухфакторная защита):
              </Text>

              {profile.hasAuthenticator && (
                <div style={{ marginBottom: 14 }}>
                  <Radio.Group
                    value={revokeMethod}
                    onChange={(e) => {
                      setRevokeMethod(e.target.value);
                      setRevokeCodeInput('');
                    }}
                    optionType="button"
                    buttonStyle="solid"
                    style={{ width: '100%', display: 'flex' }}
                  >
                    <Radio.Button value="Email" style={{ flex: 1, textAlign: 'center' }}>
                      <MailOutlined style={{ marginRight: 6 }} />
                      Email ({profile.email ? profile.email.slice(0, 3) + '***' : 'почта'})
                    </Radio.Button>
                    <Radio.Button value="Authenticator" style={{ flex: 1, textAlign: 'center' }}>
                      <MobileOutlined style={{ marginRight: 6 }} />
                      Приложение
                    </Radio.Button>
                  </Radio.Group>
                </div>
              )}

              {revokeMethod === 'Email' ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      Код высылается на <strong>{profile.email}</strong>:
                    </Text>
                    <Button
                      type="link"
                      size="small"
                      disabled={revokeEmailCountdown > 0 || sendingRevokeEmailCode}
                      loading={sendingRevokeEmailCode}
                      onClick={handleSendRevokeEmailCode}
                      style={{ padding: 0, height: 'auto', color: 'var(--color-primary)' }}
                    >
                      {revokeEmailCountdown > 0 ? `Повтор через ${revokeEmailCountdown} с` : 'Отправить код на Email'}
                    </Button>
                  </div>
                  <Input
                    value={revokeCodeInput}
                    onChange={(e) => setRevokeCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    maxLength={6}
                    size="large"
                    autoFocus
                    onPressEnter={handleConfirmRevokeOtherDevices}
                    style={{
                      fontFamily: 'Consolas, monospace',
                      fontSize: 22,
                      letterSpacing: 6,
                      textAlign: 'center',
                      fontWeight: 600,
                    }}
                  />
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 6 }}>
                    Нажмите «Отправить код на Email», проверьте входящие письма и введите 6 цифр.
                  </Text>
                </div>
              ) : (
                <div>
                  <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                    Введите 6-значный одноразовый код из приложения <strong>Google Authenticator</strong> или <strong>Яндекс Ключ</strong>:
                  </Text>
                  <Input
                    value={revokeCodeInput}
                    onChange={(e) => setRevokeCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    maxLength={6}
                    size="large"
                    autoFocus
                    onPressEnter={handleConfirmRevokeOtherDevices}
                    style={{
                      fontFamily: 'Consolas, monospace',
                      fontSize: 22,
                      letterSpacing: 6,
                      textAlign: 'center',
                      fontWeight: 600,
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div>
              <Text strong style={{ display: 'block', marginBottom: 8, color: 'var(--text-primary)' }}>
                Для подтверждения операции введите текущий пароль от аккаунта:
              </Text>
              <Input.Password
                value={revokePasswordInput}
                onChange={(e) => setRevokePasswordInput(e.target.value)}
                placeholder="Ваш текущий пароль"
                size="large"
                autoFocus
                onPressEnter={handleConfirmRevokeOtherDevices}
              />
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
