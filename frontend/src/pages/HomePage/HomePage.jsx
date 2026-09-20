import { useState, useEffect } from 'react';
import { Typography, Card, Row, Col, Tag, Space, Table, Button, message } from 'antd';
import {
  FireOutlined,
  ExperimentOutlined,
  SlidersOutlined,
  ArrowRightOutlined,
  ThunderboltOutlined,
  CalculatorOutlined,
  SafetyCertificateOutlined,
  FolderOpenOutlined,
  DeleteOutlined,
  EditOutlined,
  BookOutlined,
  ExportOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { getDatasets, deleteDataset } from '../../api/datasetApi';
import './HomePage.css';

const { Title, Paragraph, Text } = Typography;

const furnaceTypes = [
  {
    key: 'conveyor',
    title: 'Конвейерная сушильная печь',
    description:
      'Расчёт теплового баланса конвейерной печи: учет непрерывного нагрева и охлаждения транспортного механизма (стальной ленты/тележек), горения газа и теплопотерь через свод, под и стены.',
    icon: <SlidersOutlined />,
    path: '/conveyor-furnace',
    gradient: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
    tag: 'Доступен',
    tagColor: 'success',
    params: '23 параметра',
  },
  {
    key: 'chamber',
    title: 'Камерная сушильная печь',
    description:
      'Расчёт теплового баланса камерной печи: ввод ~25 технологических параметров, анализ горения топлива, статьи прихода и расхода тепла, КПД.',
    icon: <FireOutlined />,
    path: '/chamber-furnace',
    gradient: 'linear-gradient(135deg, #e8590c 0%, #fa8c16 100%)',
    tag: 'Доступен',
    tagColor: 'success',
    params: '25+ параметров',
  },
  {
    key: 'electric',
    title: 'Электрическая сушильная печь',
    description:
      'Расчёт теплового баланса электрической печи: нагрев материала, испарение влаги, потери с вентиляцией и теплопотери через внешние стенки.',
    icon: <ThunderboltOutlined />,
    path: '/electric-furnace',
    gradient: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
    tag: 'Доступен',
    tagColor: 'success',
    params: '21 параметр',
  },
  {
    key: 'drum',
    title: 'Сушильный барабан',
    description:
      'Расчёт теплотехнических параметров сушильного барабана: объём, производительность, тепловой баланс процесса сушки.',
    icon: <ExperimentOutlined />,
    path: '/drum-dryer',
    gradient: 'linear-gradient(135deg, #1890ff 0%, #36cfc9 100%)',
    tag: 'Доступен',
    tagColor: 'success',
    params: '21 параметр',
  },
];

const features = [
  {
    icon: <CalculatorOutlined />,
    title: 'Точный расчёт',
    text: 'Более 30 параметров теплового баланса с точностью до 2 знаков',
  },
  {
    icon: <ThunderboltOutlined />,
    title: 'Мгновенный результат',
    text: 'Результаты расчёта доступны за считанные секунды',
  },
  {
    icon: <SafetyCertificateOutlined />,
    title: 'Валидация данных',
    text: 'Строгая проверка введённых значений перед отправкой',
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchVariants = async () => {
    setLoading(true);
    try {
      const data = await getDatasets();
      setVariants(data || []);
    } catch (error) {
      console.error('Failed to fetch variants:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVariants();
  }, []);

  const handleDelete = async (id) => {
    try {
      await deleteDataset(id);
      message.success('Вариант расчёта удалён.');
      fetchVariants();
    } catch (error) {
      console.error('Failed to delete variant:', error);
      message.error('Не удалось удалить вариант расчёта.');
    }
  };

  const handleOpen = (record) => {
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

  const handleEdit = (record) => {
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

  const columns = [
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
        return (
          <Tag color={color} style={{ padding: '4px 10px', fontSize: '13px' }}>
            {label}
          </Tag>
        );
      },
    },
    {
      title: 'Название',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (text) => <Text strong style={{ whiteSpace: 'nowrap' }}>{text}</Text>,
    },
    {
      title: 'Описание / Комментарий',
      dataIndex: 'comment',
      key: 'comment',
      render: (text) => text ? <Text type="secondary">{text}</Text> : <Text type="secondary" style={{ fontStyle: 'italic' }}>нет комментария</Text>,
    },
    {
      title: 'Дата сохранения',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date) => (
        <Text type="secondary">
          {new Date(date).toLocaleString('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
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
            onClick={() => handleOpen(record)}
            className="variant-action-btn"
          >
            Открыть
          </Button>
          <Button
            type="primary"
            ghost
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
            className="variant-action-btn"
            style={{ borderColor: '#52c41a', color: '#52c41a' }}
          >
            Изменить
          </Button>
          <Button
            type="primary"
            danger
            ghost
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
            className="variant-action-btn"
          >
            Удалить
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero-section animate-fade-in-up">
        <div className="hero-glow" />
        <div className="hero-content">
          <Tag color="volcano" className="hero-tag">
            v1.5 · Микросервисная архитектура
          </Tag>
          <Title level={1} className="hero-title">
            Расчёт теплотехнических
            <br />
            <span className="hero-highlight">параметров сушильных печей</span>
          </Title>
          <Paragraph className="hero-description">
            Веб-интерфейс для расчёта теплового баланса различных типов
            промышленных сушильных печей. Вводите исходные данные —
            получайте полный расчёт с визуализацией результатов.
          </Paragraph>
          <div style={{ marginTop: 20 }}>
            <Button
              type="default"
              href={import.meta.env.VITE_DOCS_URL || 'https://heatbalance.online'}
              target="_blank"
              rel="noopener noreferrer"
              className="hero-docs-btn"
            >
              <BookOutlined className="hero-docs-icon-mobile" />
              <span>Документация платформы</span>
              <ExportOutlined className="hero-docs-external-icon" />
            </Button>
          </div>
        </div>
      </section>

      {/* Furnace Cards */}
      <section className="furnace-cards-section">
        <Title level={3} className="section-title animate-fade-in-up delay-1">
          Выберите тип печи
        </Title>
        <Row gutter={[24, 24]}>
          {furnaceTypes.map((furnace, index) => {
            const isDisabled = furnace.inDevelopment;
            return (
              <Col xs={24} lg={12} key={furnace.key}>
                <Card
                  className={`furnace-card animate-fade-in-up delay-${index + 2} ${isDisabled ? 'furnace-card-disabled' : ''}`}
                  hoverable={!isDisabled}
                  onClick={() => !isDisabled && navigate(furnace.path)}
                  id={`card-${furnace.key}`}
                  style={isDisabled ? { opacity: 0.5, cursor: 'not-allowed', filter: 'grayscale(60%)' } : {}}
                >
                  <div className="furnace-card-inner">
                    <div
                      className="furnace-card-icon"
                      style={{ background: furnace.gradient }}
                    >
                      {furnace.icon}
                    </div>
                    <div className="furnace-card-content">
                      <div className="furnace-card-header">
                        <Text strong className="furnace-card-title">
                          {furnace.title}
                        </Text>
                        <Tag color={furnace.tagColor}>{furnace.tag}</Tag>
                      </div>
                      <Paragraph
                        className="furnace-card-desc"
                        type="secondary"
                      >
                        {furnace.description}
                      </Paragraph>
                      <div className="furnace-card-footer">
                        <Tag className="param-tag">{furnace.params}</Tag>
                        {isDisabled ? (
                          <span className="furnace-card-link" style={{ color: '#faad14', fontWeight: 'bold' }}>
                            В разработке
                          </span>
                        ) : (
                          <span className="furnace-card-link">
                            Перейти <ArrowRightOutlined />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      </section>

      {/* Saved Variants Section */}
      <section className="variants-section animate-fade-in-up delay-3" style={{ marginTop: 40, marginBottom: 40 }}>
        <Card 
          className="variants-card" 
          title={<span style={{ color: '#f8fafc', fontSize: '18px', fontWeight: 600 }}>Варианты расчётов (История)</span>}
          bordered={false}
          styles={{ body: { padding: '12px 24px 24px 24px' } }}
        >
          <Table
            columns={columns}
            dataSource={variants}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10 }}
            scroll={{ x: 1000 }}
            className="variants-table"
            locale={{ emptyText: 'У вас пока нет сохранённых расчётов' }}
          />
        </Card>
      </section>

      {/* Features */}
      <section className="features-section">
        <Row gutter={[24, 24]}>
          {features.map((feature, index) => (
            <Col xs={24} md={8} key={index}>
              <div className={`feature-item animate-fade-in-up delay-${index + 4}`}>
                <div className="feature-icon">{feature.icon}</div>
                <Text strong className="feature-title">
                  {feature.title}
                </Text>
                <Text type="secondary" className="feature-text">
                  {feature.text}
                </Text>
              </div>
            </Col>
          ))}
        </Row>
      </section>
    </div>
  );
}

