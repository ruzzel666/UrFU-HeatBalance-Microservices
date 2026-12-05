import { useState, useEffect } from 'react';
import {
  Typography,
  Card,
  Tabs,
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Input,
  Row,
  Col,
  Statistic,
  Progress,
  Badge,
  message,
  Alert,
} from 'antd';
import {
  TeamOutlined,
  HistoryOutlined,
  DashboardOutlined,
  ApiOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  EditOutlined,
  ReloadOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  InfoCircleOutlined,
  DeploymentUnitOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { getUsers, deleteUser, getSystemHealth } from '../../api/usersApi';
import { getDatasets, deleteDataset } from '../../api/datasetApi';
import ExpertKnowledgeTab from './ExpertKnowledgeTab';
import './AdminPanel.css';

const { Title, Paragraph, Text } = Typography;

export default function AdminPanel() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('users');
  const [loading, setLoading] = useState(false);

  // States
  const [users, setUsers] = useState([]);
  const [calculations, setCalculations] = useState([]);
  const [systemHealth, setSystemHealth] = useState([]);
  const [healthLoading, setHealthLoading] = useState(false);

  // Double confirmation modals
  const [deleteUserModalOpen, setDeleteUserModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [confirmUsernameInput, setConfirmUsernameInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  // Loaders
  const loadUsersData = async () => {
    setLoading(true);
    try {
      const u = await getUsers();
      setUsers(u || []);
    } catch (e) {
      console.error('Failed to load users:', e);
      message.error('Не удалось загрузить список пользователей.');
    } finally {
      setLoading(false);
    }
  };

  const loadCalculationsData = async () => {
    setLoading(true);
    try {
      const c = await getDatasets(true);
      setCalculations(c || []);
    } catch (e) {
      console.error('Failed to load calculations:', e);
      message.error('Не удалось загрузить список расчетов.');
    } finally {
      setLoading(false);
    }
  };

  const loadHealthData = async () => {
    setHealthLoading(true);
    try {
      const h = await getSystemHealth();
      setSystemHealth(h || []);
    } catch (e) {
      console.error('Failed to load health info:', e);
      message.error('Не удалось загрузить состояние микросервисов.');
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'users') {
      loadUsersData();
    } else if (activeTab === 'runs') {
      // We load calculations and users together to map ownerIds
      loadUsersData();
      loadCalculationsData();
    } else if (activeTab === 'dashboard') {
      loadUsersData();
      loadCalculationsData();
    } else if (activeTab === 'health') {
      loadHealthData();
    }
  }, [activeTab]);

  // Actions
  const handleOpenCalc = (record) => {
    const targetPath =
      record.calculationType === 1
        ? '/conveyor-furnace'
        : record.calculationType === 2
        ? '/chamber-furnace'
        : record.calculationType === 3
        ? '/electric-furnace'
        : '/drum-dryer';
    try {
      const inputData = JSON.parse(record.inputJson);
      navigate(targetPath, {
        state: {
          initialValues: inputData,
          name: record.name,
          comment: record.comment,
          datasetId: record.id,
          autoCalculate: true,
        },
      });
    } catch (e) {
      console.error('Failed to parse input json:', e);
      message.error('Ошибка при чтении сохранённых параметров расчёта.');
    }
  };

  const handleEditCalc = (record) => {
    const targetPath =
      record.calculationType === 1
        ? '/conveyor-furnace'
        : record.calculationType === 2
        ? '/chamber-furnace'
        : record.calculationType === 3
        ? '/electric-furnace'
        : '/drum-dryer';
    try {
      const inputData = JSON.parse(record.inputJson);
      navigate(targetPath, {
        state: {
          initialValues: inputData,
          name: record.name,
          comment: record.comment,
          datasetId: record.id,
          autoCalculate: false,
        },
      });
    } catch (e) {
      console.error('Failed to parse input json:', e);
      message.error('Ошибка при чтении сохранённых параметров расчёта.');
    }
  };

  const handleDeleteCalc = async (id) => {
    Modal.confirm({
      title: 'Удалить расчет?',
      content: 'Вы действительно хотите удалить этот вариант расчета? Данное действие необратимо.',
      okText: 'Да, удалить',
      okType: 'danger',
      cancelText: 'Отмена',
      onOk: async () => {
        try {
          await deleteDataset(id);
          message.success('Расчет удален.');
          loadCalculationsData();
        } catch (e) {
          console.error(e);
          message.error('Ошибка при удалении расчета.');
        }
      },
    });
  };

  const showDeleteUserModal = (user) => {
    setUserToDelete(user);
    setConfirmUsernameInput('');
    setDeleteUserModalOpen(true);
  };

  const handleDeleteUserConfirm = async () => {
    if (!userToDelete) return;

    if (confirmUsernameInput !== userToDelete.userName) {
      message.error('Введенное имя пользователя не совпадает.');
      return;
    }

    setIsDeleting(true);
    try {
      await deleteUser(userToDelete.id);
      message.success(`Пользователь ${userToDelete.userName} и все его расчеты успешно удалены.`);
      setDeleteUserModalOpen(false);
      setUserToDelete(null);
      loadUsersData();
    } catch (e) {
      console.error(e);
      message.error('Ошибка при удалении пользователя.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Maps
  const getUserName = (ownerId) => {
    const user = users.find((u) => u.id === ownerId);
    if (user) {
      return `${user.displayName || user.userName} (${user.email})`;
    }
    return `ID: ${ownerId.substring(0, 8)}...`;
  };

  // Columns definition
  const userColumns = [
    {
      title: 'Имя пользователя',
      dataIndex: 'userName',
      key: 'userName',
      render: (text) => <Text strong className="admin-table-text">{text}</Text>,
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      render: (text) => <Text className="admin-table-text">{text}</Text>,
    },
    {
      title: 'Отображаемое имя',
      dataIndex: 'displayName',
      key: 'displayName',
      render: (text) => <Text className="admin-table-text">{text || '—'}</Text>,
    },
    {
      title: 'Роли',
      dataIndex: 'roles',
      key: 'roles',
      render: (roles) => (
        <Space size="small">
          {roles && roles.length > 0 ? (
            roles.map((role) => (
              <Tag color={role === 'Admin' ? 'red' : 'blue'} key={role}>
                {role}
              </Tag>
            ))
          ) : (
            <Tag color="cyan">User</Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 150,
      render: (_, record) => {
        const isCurrentAdmin = record.userName === localStorage.getItem('username');
        return (
          <Button
            type="primary"
            danger
            ghost
            icon={<DeleteOutlined />}
            onClick={() => showDeleteUserModal(record)}
            disabled={isCurrentAdmin}
            title={isCurrentAdmin ? 'Вы не можете удалить самого себя' : 'Удалить пользователя'}
          >
            Удалить
          </Button>
        );
      },
    },
  ];

  const calcColumns = [
    {
      title: 'Автор',
      dataIndex: 'ownerId',
      key: 'ownerId',
      render: (ownerId) => <Text strong className="admin-table-text">{getUserName(ownerId)}</Text>,
    },
    {
      title: 'Тип расчёта',
      dataIndex: 'calculationType',
      key: 'calculationType',
      width: 180,
      render: (type) => {
        let color = 'blue';
        let label = 'Сушильный барабан';
        if (type === 1) {
          color = 'emerald';
          label = 'Конвейерная печь';
        } else if (type === 2) {
          color = 'orange';
          label = 'Камерная печь';
        } else if (type === 3) {
          color = 'purple';
          label = 'Электрическая печь';
        }
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: 'Название варианта',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <Text strong className="admin-table-text">{text}</Text>,
    },
    {
      title: 'Дата создания',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date) => (
        <Text type="secondary">
          {new Date(date).toLocaleString('ru-RU')}
        </Text>
      ),
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 320,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="primary"
            ghost
            icon={<FolderOpenOutlined />}
            onClick={() => handleOpenCalc(record)}
          >
            Открыть
          </Button>
          <Button
            type="primary"
            ghost
            icon={<EditOutlined />}
            onClick={() => handleEditCalc(record)}
            style={{ borderColor: 'var(--color-success)', color: 'var(--color-success)' }}
          >
            Изменить
          </Button>
          <Button
            type="primary"
            danger
            ghost
            icon={<DeleteOutlined />}
            onClick={() => handleDeleteCalc(record.id)}
          >
            Удалить
          </Button>
        </Space>
      ),
    },
  ];

  // Stats derivation
  const totalUsersCount = users.length;
  const totalCalculationsCount = calculations.length;
  const conveyorCount = calculations.filter((c) => c.calculationType === 1).length;
  const chamberCount = calculations.filter((c) => c.calculationType === 2).length;
  const electricCount = calculations.filter((c) => c.calculationType === 3).length;
  const drumCount = calculations.filter((c) => c.calculationType === 4).length;

  const conveyorPercentage = totalCalculationsCount > 0 ? Math.round((conveyorCount / totalCalculationsCount) * 100) : 0;
  const chamberPercentage = totalCalculationsCount > 0 ? Math.round((chamberCount / totalCalculationsCount) * 100) : 0;
  const electricPercentage = totalCalculationsCount > 0 ? Math.round((electricCount / totalCalculationsCount) * 100) : 0;
  const drumPercentage = totalCalculationsCount > 0 ? Math.round((drumCount / totalCalculationsCount) * 100) : 0;

  const calcCounts = [
    { label: 'Конвейерная печь', count: conveyorCount, color: 'emerald' },
    { label: 'Камерная печь', count: chamberCount, color: 'orange' },
    { label: 'Электрическая печь', count: electricCount, color: 'purple' },
    { label: 'Сушильный барабан', count: drumCount, color: 'blue' }
  ];
  const popularCalc = calcCounts.reduce((max, c) => c.count > max.count ? c : max, calcCounts[0]);

  return (
    <div className="admin-panel-container">
      {/* Title */}
      <div className="admin-header-section">
        <div>
          <Title level={2} className="admin-title">Панель управления администратора</Title>
          <Paragraph className="admin-subtitle">
            Мониторинг расчетов, управление пользователями и контроль микросервисов системы
          </Paragraph>
        </div>
        <div>
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            onClick={() => {
              if (activeTab === 'users') loadUsersData();
              if (activeTab === 'runs') { loadUsersData(); loadCalculationsData(); }
              if (activeTab === 'dashboard') { loadUsersData(); loadCalculationsData(); }
              if (activeTab === 'health') loadHealthData();
            }}
          >
            Обновить данные
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        className="admin-tabs"
        items={[
          {
            key: 'users',
            label: (
              <span>
                <TeamOutlined />
                Пользователи
              </span>
            ),
            children: (
              <Card className="admin-tab-card" bordered={false}>
                <Table
                  columns={userColumns}
                  dataSource={users}
                  rowKey="id"
                  loading={loading}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 800 }}
                  className="admin-table"
                />
              </Card>
            ),
          },
          {
            key: 'runs',
            label: (
              <span>
                <HistoryOutlined />
                Все расчеты
              </span>
            ),
            children: (
              <Card className="admin-tab-card" bordered={false}>
                <Table
                  columns={calcColumns}
                  dataSource={calculations}
                  rowKey="id"
                  loading={loading}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 900 }}
                  className="admin-table"
                  locale={{ emptyText: 'Нет сохранённых расчётов в системе' }}
                />
              </Card>
            ),
          },
          {
            key: 'dashboard',
            label: (
              <span>
                <DashboardOutlined />
                Статистика
              </span>
            ),
            children: (
              <div className="admin-dashboard-container">
                <Row gutter={[24, 24]}>
                  <Col xs={24} sm={12} md={8}>
                    <Card className="stat-card" bordered={false}>
                      <Statistic
                        title="Зарегистрировано пользователей"
                        value={totalUsersCount}
                        prefix={<TeamOutlined style={{ color: 'var(--color-warning)' }} />}
                        valueStyle={{ color: 'var(--text-primary)', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} sm={12} md={8}>
                    <Card className="stat-card" bordered={false}>
                      <Statistic
                        title="Всего сохранено расчетов"
                        value={totalCalculationsCount}
                        prefix={<HistoryOutlined style={{ color: 'var(--color-success)' }} />}
                        valueStyle={{ color: 'var(--text-primary)', fontWeight: 700 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} sm={24} md={8}>
                    <Card className="stat-card" bordered={false}>
                      <Text type="secondary" style={{ fontSize: 14 }}>
                        Самый популярный тип расчета
                      </Text>
                      <div style={{ marginTop: 12 }}>
                        {totalCalculationsCount > 0 ? (() => {
                          const maxVal = Math.max(conveyorCount, chamberCount, drumCount);
                          if (maxVal === conveyorCount) {
                            return (
                              <Tag color="emerald" style={{ padding: '6px 12px', fontSize: 14 }}>
                                Конвейерная печь ({conveyorCount} расч.)
                              </Tag>
                            );
                          }
                          if (maxVal === chamberCount) {
                            return (
                              <Tag color="orange" style={{ padding: '6px 12px', fontSize: 14 }}>
                                Камерная печь ({chamberCount} расч.)
                              </Tag>
                            );
                          }
                          return (
                            <Tag color="blue" style={{ padding: '6px 12px', fontSize: 14 }}>
                              Сушильный барабан ({drumCount} расч.)
                            </Tag>
                          );
                        })() : (
                          <Tag color="default" style={{ padding: '6px 12px', fontSize: 14 }}>
                            Нет данных
                          </Tag>
                        )}
                      </div>
                    </Card>
                  </Col>
                </Row>

                <Card title="Популярность типов печей" className="popularity-card" bordered={false} style={{ marginTop: 24 }}>
                  <Row gutter={[32, 32]} align="middle">
                    <Col xs={24} md={12}>
                      <div className="popularity-item">
                        <div className="popularity-header">
                          <Text strong style={{ color: 'var(--text-primary)' }}>Конвейерная сушильная печь</Text>
                          <Text style={{ color: 'var(--color-success)' }}>{conveyorCount} расчетов ({conveyorPercentage}%)</Text>
                        </div>
                        <Progress percent={conveyorPercentage} strokeColor="var(--color-success)" trailColor="var(--border-color)" showInfo={false} />
                      </div>
                      <div className="popularity-item" style={{ marginTop: 20 }}>
                        <div className="popularity-header">
                          <Text strong style={{ color: 'var(--text-primary)' }}>Камерная сушильная печь</Text>
                          <Text style={{ color: 'var(--color-warning)' }}>{chamberCount} расчетов ({chamberPercentage}%)</Text>
                        </div>
                        <Progress percent={chamberPercentage} strokeColor="var(--color-warning)" trailColor="var(--border-color)" showInfo={false} />
                      </div>
                      <div className="popularity-item" style={{ marginTop: 16 }}>
                        <div className="popularity-header">
                          <Text strong style={{ color: 'var(--text-primary)' }}>Электрическая сушильная печь</Text>
                          <Text style={{ color: 'var(--color-primary)' }}>{electricCount} расчетов ({electricPercentage}%)</Text>
                        </div>
                        <Progress percent={electricPercentage} strokeColor="var(--color-primary)" trailColor="var(--border-color)" showInfo={false} />
                      </div>
                      <div className="popularity-item" style={{ marginTop: 16 }}>
                        <div className="popularity-header">
                          <Text strong style={{ color: 'var(--text-primary)' }}>Конвейерная сушильная печь</Text>
                          <Text style={{ color: 'var(--color-success)' }}>{conveyorCount} расчетов ({conveyorPercentage}%)</Text>
                        </div>
                        <Progress percent={conveyorPercentage} strokeColor="var(--color-success)" trailColor="var(--border-color)" showInfo={false} />
                      </div>
                      <div className="popularity-item" style={{ marginTop: 16 }}>
                        <div className="popularity-header">
                          <Text strong style={{ color: 'var(--text-primary)' }}>Сушильный барабан</Text>
                          <Text style={{ color: 'var(--color-primary)' }}>{drumCount} расчетов ({drumPercentage}%)</Text>
                        </div>
                        <Progress percent={drumPercentage} strokeColor="var(--color-primary)" trailColor="var(--border-color)" showInfo={false} />
                      </div>
                    </Col>
                    <Col xs={24} md={12} style={{ display: 'flex', justifyContent: 'center' }}>
                      <div className="popularity-ring-container">
                        <Progress
                          type="circle"
                          percent={conveyorPercentage}
                          strokeColor="var(--color-success)"
                          width={140}
                          format={() => `${conveyorPercentage}% / ${chamberPercentage}% / ${drumPercentage}%`}
                        />
                        <div style={{ marginTop: 12, textAlign: 'center' }}>
                          <Badge color="var(--color-success)" text="Конвейер" style={{ marginRight: 12, color: 'var(--text-secondary)' }} />
                          <Badge color="var(--color-warning)" text="Камерная" style={{ marginRight: 12, color: 'var(--text-secondary)' }} />
                          <Badge color="var(--color-primary)" text="Барабан" style={{ color: 'var(--text-secondary)' }} />
                        </div>
                      </div>
                    </Col>
                  </Row>
                </Card>
              </div>
            ),
          },
          {
            key: 'health',
            label: (
              <span>
                <ApiOutlined />
                Состояние систем
              </span>
            ),
            children: (
              <div className="admin-health-container">
                <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text type="secondary">Статус запущенных микросервисов системы</Text>
                  <Button type="primary" size="small" icon={<ReloadOutlined />} loading={healthLoading} onClick={loadHealthData}>
                    Опросить сервисы
                  </Button>
                </div>
                <Row gutter={[16, 16]}>
                  {systemHealth.map((svc) => {
                    const isHealthy = svc.status === 'Healthy';
                    const isOffline = svc.status === 'Offline';
                    return (
                      <Col xs={24} sm={12} md={8} key={svc.name}>
                        <Card className={`health-card ${svc.status.toLowerCase()}`} bordered={false}>
                          <div className="health-card-inner">
                            <div className="health-card-header">
                              <Text strong style={{ color: 'var(--text-primary)' }}>{svc.name}</Text>
                              <Tag color={isHealthy ? 'success' : isOffline ? 'default' : 'error'}>
                                {svc.status}
                              </Tag>
                            </div>
                            <div className="health-card-body" style={{ marginTop: 12 }}>
                              <div>
                                <Text type="secondary" style={{ fontSize: 12 }}>Адрес:</Text>
                                <br />
                                <Text code style={{ fontSize: 11, background: 'var(--bg-body)', color: 'var(--color-primary)' }}>{svc.url}</Text>
                              </div>
                              {svc.details && (
                                <div style={{ marginTop: 8 }}>
                                  <Text type="danger" style={{ fontSize: 11 }}>{svc.details}</Text>
                                </div>
                              )}
                            </div>
                          </div>
                        </Card>
                      </Col>
                    );
                  })}
                </Row>
              </div>
            ),
          },
          {
            key: 'expert-kb',
            label: (
              <span>
                <DeploymentUnitOutlined />
                База знаний ЭС
              </span>
            ),
            children: <ExpertKnowledgeTab />,
          },
        ]}
      />

      {/* Double confirmation delete user modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', color: 'var(--color-error)' }}>
            <WarningOutlined style={{ fontSize: 22, marginRight: 8 }} />
            <span>Внимание: Опасная операция!</span>
          </div>
        }
        open={deleteUserModalOpen}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteUserModalOpen(false);
            setUserToDelete(null);
          }
        }}
        footer={[
          <Button key="cancel" disabled={isDeleting} onClick={() => { setDeleteUserModalOpen(false); setUserToDelete(null); }}>
            Отмена
          </Button>,
          <Button
            key="delete"
            type="primary"
            danger
            loading={isDeleting}
            disabled={!userToDelete || confirmUsernameInput !== userToDelete.userName}
            onClick={handleDeleteUserConfirm}
          >
            Подтвердить и удалить
          </Button>,
        ]}
        width={500}
      >
        {userToDelete && (
          <div>
            <Alert
              message="Внимание: Безвозвратное удаление"
              description="Вы собираетесь удалить пользователя и все его сохраненные расчеты, отчеты и историю параметров. Это действие нельзя будет отменить."
              type="error"
              showIcon
              style={{ marginBottom: 16 }}
            />
            <Paragraph style={{ color: 'var(--text-secondary)' }}>
              Вы действительно хотите удалить пользователя{' '}
              <Text strong style={{ color: 'var(--text-primary)' }}>
                {userToDelete.userName}
              </Text>{' '}
              и все его связанные расчеты?
            </Paragraph>
            <Paragraph style={{ color: 'var(--text-secondary)' }}>
              Для подтверждения введите{' '}
              <Text strong style={{ color: 'var(--color-error)' }}>
                {userToDelete.userName}
              </Text>{' '}
              в поле ниже:
            </Paragraph>
            <Input
              placeholder="Введите логин пользователя"
              value={confirmUsernameInput}
              onChange={(e) => setConfirmUsernameInput(e.target.value)}
              status={confirmUsernameInput && confirmUsernameInput !== userToDelete.userName ? 'error' : ''}
              disabled={isDeleting}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
