import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Typography, Card, Row, Col, Tag, Space, Table, Button, message, Tooltip, Input, Select } from 'antd';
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
  ReloadOutlined,
  ColumnWidthOutlined,
  SearchOutlined,
  FilterOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { getDatasets, deleteDataset } from '../../api/datasetApi';
import ExportAllCalculationsButton from '../../components/ExportAllCalculationsButton';
import './HomePage.css';

const { Title, Paragraph, Text } = Typography;

/* =========================================================================
   КОМПОНЕНТ РЕГУЛИРУЕМОЙ ШИРИНЫ СТОЛБЦА (Resizable Header Cell)
   Чистая React-реализация перетаскивания (drag-to-resize) без внешних библиотек
   ========================================================================= */
function ResizableHeaderCell(props) {
  const { onResize, width, minWidth = 100, children, className, style, ...restProps } = props;

  const [resizing, setResizing] = useState(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  if (!width || !onResize) {
    return (
      <th className={className} style={style} {...restProps}>
        {children}
      </th>
    );
  }

  const handleMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();

    startXRef.current = e.clientX;
    startWidthRef.current = width;
    setResizing(true);

    const onMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startXRef.current;
      const nextWidth = Math.max(minWidth, Math.round(startWidthRef.current + deltaX));
      onResize(nextWidth);
    };

    const onMouseUp = () => {
      setResizing(false);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  return (
    <th
      className={`${className || ''} resizable-th ${resizing ? 'is-resizing' : ''}`}
      style={{
        ...style,
        position: 'relative',
        userSelect: resizing ? 'none' : undefined,
      }}
      {...restProps}
    >
      <div className="th-content-wrapper">
        {children}
      </div>
      <div
        className="table-col-resize-handle"
        onMouseDown={handleMouseDown}
        onClick={(e) => e.stopPropagation()}
        title="Потяните границу для изменения ширины столбца"
      />
    </th>
  );
}

const DEFAULT_COLUMN_WIDTHS = {
  calculationType: 180,
  name: 220,
  comment: 420,
  createdAt: 170,
  actions: 120,
};

const STORAGE_KEY = 'heatbalance_homepage_table_col_widths_v2';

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

  // Фильтрация и поиск
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const filteredVariants = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return variants.filter((item) => {
      // Фильтр по типу агрегата
      if (typeFilter !== 'all' && Number(typeFilter) !== item.calculationType) {
        return false;
      }

      // Полнотекстовый поиск по названию или комментарию
      if (query) {
        const nameMatch = (item.name || '').toLowerCase().includes(query);
        const commentMatch = (item.comment || '').toLowerCase().includes(query);

        let typeName = 'сушильный барабан';
        if (item.calculationType === 1) typeName = 'конвейерная печь';
        else if (item.calculationType === 2) typeName = 'камерная печь';
        else if (item.calculationType === 3) typeName = 'электрическая печь';
        const typeMatch = typeName.includes(query);

        const dateMatch = item.createdAt
          ? new Date(item.createdAt).toLocaleString('ru-RU').toLowerCase().includes(query)
          : false;

        if (!nameMatch && !commentMatch && !typeMatch && !dateMatch) {
          return false;
        }
      }

      return true;
    });
  }, [variants, searchText, typeFilter]);

  const isFiltered = searchText.trim() !== '' || typeFilter !== 'all';

  const handleResetFilters = () => {
    setSearchText('');
    setTypeFilter('all');
  };

  // Регулируемая ширина столбцов с сохранением в localStorage
  const [colWidths, setColWidths] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_COLUMN_WIDTHS, ...parsed };
      }
    } catch (e) {
      console.warn('Failed to load table column widths:', e);
    }
    return DEFAULT_COLUMN_WIDTHS;
  });

  const handleColumnResize = useCallback((columnKey, newWidth) => {
    setColWidths((prev) => {
      const next = { ...prev, [columnKey]: newWidth };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        // ignore
      }
      return next;
    });
  }, []);

  const resetColumnWidths = () => {
    setColWidths(DEFAULT_COLUMN_WIDTHS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      // ignore
    }
    message.success('Ширина столбцов сброшена по умолчанию.');
  };

  const totalScrollX = useMemo(() => {
    return Math.max(1000, Object.values(colWidths).reduce((sum, w) => sum + (Number(w) || 150), 0));
  }, [colWidths]);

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

  const columns = useMemo(() => {
    const baseCols = [
      {
        title: 'Тип расчёта',
        dataIndex: 'calculationType',
        key: 'calculationType',
        width: colWidths.calculationType,
        minWidth: 130,
        sorter: (a, b) => (a.calculationType || 0) - (b.calculationType || 0),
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
        width: colWidths.name,
        minWidth: 140,
        sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
        render: (text) => <Text strong style={{ whiteSpace: 'nowrap' }}>{text}</Text>,
      },
      {
        title: 'Описание / Комментарий',
        dataIndex: 'comment',
        key: 'comment',
        width: colWidths.comment,
        minWidth: 160,
        sorter: (a, b) => (a.comment || '').localeCompare(b.comment || ''),
        render: (text) => text ? (
          <div style={{ wordBreak: 'break-word', whiteSpace: 'normal', maxWidth: '100%', lineHeight: '1.45' }}>
            <Text type="secondary">{text}</Text>
          </div>
        ) : (
          <Text type="secondary" style={{ fontStyle: 'italic' }}>нет комментария</Text>
        ),
      },
      {
        title: 'Дата сохранения',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: colWidths.createdAt,
        minWidth: 130,
        sorter: (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0),
        defaultSortOrder: 'descend',
        render: (date) => (
          <Text type="secondary" style={{ whiteSpace: 'nowrap' }}>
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
        width: colWidths.actions,
        minWidth: 110,
        render: (_, record) => (
          <Space size="small">
            <Tooltip title="Открыть расчёт" placement="top">
              <Button
                type="primary"
                ghost
                icon={<FolderOpenOutlined />}
                onClick={() => handleOpen(record)}
                className="variant-action-btn"
                aria-label="Открыть расчёт"
              />
            </Tooltip>
            <Tooltip title="Изменить параметры" placement="top">
              <Button
                type="primary"
                ghost
                icon={<EditOutlined />}
                onClick={() => handleEdit(record)}
                className="variant-action-btn"
                style={{ borderColor: '#52c41a', color: '#52c41a' }}
                aria-label="Изменить параметры"
              />
            </Tooltip>
            <Tooltip title="Удалить расчёт" placement="top">
              <Button
                type="primary"
                danger
                ghost
                icon={<DeleteOutlined />}
                onClick={() => handleDelete(record.id)}
                className="variant-action-btn"
                aria-label="Удалить расчёт"
              />
            </Tooltip>
          </Space>
        ),
      },
    ];

    return baseCols.map((col) => ({
      ...col,
      onHeaderCell: (column) => ({
        width: column.width,
        minWidth: col.minWidth || 100,
        onResize: (newWidth) => handleColumnResize(col.key, newWidth),
      }),
    }));
  }, [colWidths, handleColumnResize]);

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero-section animate-fade-in-up">
        <div className="hero-glow" />
        <div className="hero-content">
          <Tag color="volcano" className="hero-tag">
            v1.6.5 · Микросервисная архитектура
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
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--text-primary)', fontSize: '18px', fontWeight: 600 }}>Варианты расчётов (История)</span>
              <Tooltip title="Вы можете перетаскивать правую границу любого столбца мышью, чтобы настроить удобную ширину">
                <Tag color="orange" icon={<ColumnWidthOutlined />} style={{ cursor: 'help', fontSize: 11, margin: 0, padding: '1px 8px' }}>
                  ↔ Регулируемая ширина
                </Tag>
              </Tooltip>
            </div>
          }
          extra={
            <Space wrap align="center">
              <ExportAllCalculationsButton
                scope="main"
                data={filteredVariants}
                buttonText={isFiltered ? `Выгрузить найденные (${filteredVariants.length})` : "Выгрузить все расчёты"}
                type="primary"
                size="middle"
                id="btn-export-main-calculations"
              />
              <Tooltip title="Сбросить размеры всех столбцов до значений по умолчанию">
                <Button
                  size="middle"
                  type="default"
                  icon={<ReloadOutlined />}
                  onClick={resetColumnWidths}
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Сбросить ширину
                </Button>
              </Tooltip>
            </Space>
          }
          bordered={false}
          styles={{ body: { padding: '12px 24px 24px 24px' } }}
        >
          {/* Панель поиска и фильтрации */}
          <div
            className="variants-filter-toolbar"
            style={{
              marginBottom: 16,
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Space wrap size="middle" style={{ flex: 1 }}>
              <Input
                placeholder="Поиск по названию или комментарию..."
                prefix={<SearchOutlined style={{ color: 'var(--text-secondary)' }} />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                allowClear
                style={{ width: 320, maxWidth: '100%' }}
              />
              <Select
                value={typeFilter}
                onChange={setTypeFilter}
                style={{ width: 220 }}
                options={[
                  { value: 'all', label: 'Все типы агрегатов' },
                  { value: 1, label: '🟢 Конвейерная печь' },
                  { value: 2, label: '🟠 Камерная печь' },
                  { value: 3, label: '🟣 Электрическая печь' },
                  { value: 4, label: '🔵 Сушильный барабан' },
                ]}
              />
              {isFiltered && (
                <Button
                  icon={<CloseCircleOutlined />}
                  onClick={handleResetFilters}
                  type="dashed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Сбросить фильтры
                </Button>
              )}
            </Space>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {isFiltered ? (
                <Tag
                  color="orange"
                  style={{ margin: 0, padding: '3px 10px', fontSize: 13, borderRadius: 6 }}
                >
                  Найдено: <b>{filteredVariants.length}</b> из {variants.length}
                </Tag>
              ) : (
                <Text type="secondary" style={{ fontSize: 13 }}>
                  Всего расчётов: <b>{variants.length}</b>
                </Text>
              )}
            </div>
          </div>

          <Table
            components={{
              header: {
                cell: ResizableHeaderCell,
              },
            }}
            columns={columns}
            dataSource={filteredVariants}
            rowKey="id"
            loading={loading}
            pagination={{
              pageSize: 25,
              showSizeChanger: true,
              pageSizeOptions: ['10', '25', '50', '100'],
              showTotal: (total, range) => `${range[0]}-${range[1]} из ${total} расчётов`,
            }}
            scroll={{ x: totalScrollX }}
            className="variants-table"
            locale={{ emptyText: isFiltered ? 'По вашему запросу ничего не найдено' : 'У вас пока нет сохранённых расчётов' }}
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

