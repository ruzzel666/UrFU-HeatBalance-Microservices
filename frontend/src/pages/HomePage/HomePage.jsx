import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Typography, Card, Row, Col, Tag, Space, Table, Button, message, Tooltip, Input, Select, Modal } from 'antd';
import {
  FireOutlined,
  ExperimentOutlined,
  SlidersOutlined,
  ArrowRightOutlined,
  ThunderboltOutlined,
  FolderOpenOutlined,
  DeleteOutlined,
  EditOutlined,
  BookOutlined,
  ExportOutlined,
  ReloadOutlined,
  ColumnWidthOutlined,
  SearchOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useDatasetsQuery, useDeleteDatasetMutation } from '../../hooks/useDatasetsQuery';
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
      'Расчёт теплового баланса конвейерной печи: непрерывный нагрев и охлаждение транспортного механизма, горение газа и теплопотери через футеровку.',
    icon: <SlidersOutlined />,
    path: '/conveyor-furnace',
    tag: 'Доступен',
    tagColor: 'success',
    params: '23 параметра',
  },
  {
    key: 'chamber',
    title: 'Камерная сушильная печь',
    description:
      'Расчёт теплового баланса камерной печи: ввод технологических параметров, анализ горения топлива, расходные и приходные статьи тепла, КПД.',
    icon: <FireOutlined />,
    path: '/chamber-furnace',
    tag: 'Доступен',
    tagColor: 'success',
    params: '25+ параметров',
  },
  {
    key: 'electric',
    title: 'Электрическая сушильная печь',
    description:
      'Расчёт теплового баланса электрической печи: нагрев материала, испарение технологической влаги, вентиляционные и кондуктивные теплопотери.',
    icon: <ThunderboltOutlined />,
    path: '/electric-furnace',
    tag: 'Доступен',
    tagColor: 'success',
    params: '21 параметр',
  },
  {
    key: 'drum',
    title: 'Сушильный барабан',
    description:
      'Расчёт теплотехнических параметров сушильного барабана: рабочий объём, производительность, тепловой баланс процесса сушки сыпучих материалов.',
    icon: <ExperimentOutlined />,
    path: '/drum-dryer',
    tag: 'Доступен',
    tagColor: 'success',
    params: '21 параметр',
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [changelogOpen, setChangelogOpen] = useState(false);
  const {
    data: variants = [],
    isLoading: loading,
    refetch: fetchVariants,
  } = useDatasetsQuery();
  const deleteMutation = useDeleteDatasetMutation();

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

  const handleDelete = useCallback(async (id) => {
    try {
      await deleteMutation.mutateAsync(id);
      message.success('Вариант расчёта удалён.');
    } catch (error) {
      console.error('Failed to delete variant:', error);
      message.error('Не удалось удалить вариант расчёта.');
    }
  }, [deleteMutation]);

  const handleOpen = useCallback((record) => {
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
  }, [navigate]);

  const handleEdit = useCallback((record) => {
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
  }, [navigate]);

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
            color = 'green';
            label = 'Конвейерная печь';
          } else if (type === 2) {
            color = 'orange';
            label = 'Камерная печь';
          } else if (type === 3) {
            color = 'purple';
            label = 'Электрическая печь';
          }
          return (
            <Tag color={color} className="calculation-type-tag">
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
        render: (text) => <Text strong className="variant-name-cell">{text}</Text>,
      },
      {
        title: 'Описание / Комментарий',
        dataIndex: 'comment',
        key: 'comment',
        width: colWidths.comment,
        minWidth: 160,
        sorter: (a, b) => (a.comment || '').localeCompare(b.comment || ''),
        render: (text) => text ? (
          <div className="variant-comment-wrapper">
            <Text type="secondary">{text}</Text>
          </div>
        ) : (
          <Text type="secondary" className="variant-comment-empty">нет комментария</Text>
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
          <Text type="secondary" className="variant-date-cell">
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
                className="variant-action-btn variant-btn-edit"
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
  }, [colWidths, handleColumnResize, handleDelete, handleEdit, handleOpen]);

  return (
    <div className="home-page home-page-app">
      {/* Workspace Header Toolbar */}
      <header className="workspace-header">
        <div className="workspace-header-info">
          <div className="workspace-kicker">
            <span>Инженерный комплекс · Тепловой баланс</span>
            <button
              type="button"
              className="workspace-version-badge"
              onClick={() => setChangelogOpen(true)}
              title="Посмотреть список изменений релиза v. 1.6.8"
            >
              v. 1.6.8
            </button>
          </div>
          <Title level={1} className="workspace-title">
            Расчёт теплотехнических параметров печей
          </Title>
          <Paragraph className="workspace-description">
            Выберите тип промышленного агрегата для проведения технологического расчёта или продолжите работу с сохранёнными вариантами.
          </Paragraph>
        </div>
        <div className="workspace-header-actions">
          <Button
            type="default"
            href={import.meta.env.VITE_DOCS_URL || 'https://heatbalance.online'}
            target="_blank"
            rel="noopener noreferrer"
            className="workspace-docs-btn"
          >
            <BookOutlined aria-hidden="true" />
            <span>Справочная документация</span>
            <ExportOutlined className="workspace-docs-external-icon" aria-hidden="true" />
          </Button>
        </div>
      </header>

      {/* Furnace Launch Grid */}
      <section className="furnace-launch-section">
        <div className="section-head-bar">
          <Text strong className="section-head-title">
            Промышленные агрегаты
          </Text>
          <Text type="secondary" className="section-head-count">
            4 типа оборудования
          </Text>
        </div>
        <Row gutter={[16, 16]}>
          {furnaceTypes.map((furnace) => {
            const isDisabled = furnace.inDevelopment;
            return (
              <Col xs={24} md={12} lg={12} key={furnace.key}>
                <Card
                  className={`furnace-launch-card ${isDisabled ? 'furnace-card-disabled' : ''}`}
                  hoverable={!isDisabled}
                  onClick={() => !isDisabled && navigate(furnace.path)}
                  id={`card-${furnace.key}`}
                >
                  <div className="furnace-launch-inner">
                    <div className="furnace-launch-icon-box">
                      {furnace.icon}
                    </div>
                    <div className="furnace-launch-body">
                      <div className="furnace-launch-top">
                        <Text strong className="furnace-launch-name">
                          {furnace.title}
                        </Text>
                        <Tag color={furnace.tagColor} className="furnace-status-tag">
                          {furnace.tag}
                        </Tag>
                      </div>
                      <Paragraph className="furnace-launch-desc" type="secondary">
                        {furnace.description}
                      </Paragraph>
                      <div className="furnace-launch-bottom">
                        <Tag className="param-count-tag">{furnace.params}</Tag>
                        {isDisabled ? (
                          <span className="furnace-launch-action furnace-card-in-dev">
                            В разработке
                          </span>
                        ) : (
                          <span className="furnace-launch-action">
                            <span>Начать расчёт</span>
                            <ArrowRightOutlined aria-hidden="true" />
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

      {/* Saved Variants History Console */}
      <section className="variants-section">
        <Card 
          className="variants-card" 
          title={
            <div className="variants-header-title">
              <span className="variants-title-text">Сохранённые расчёты</span>
              <Tooltip title="Вы можете перетаскивать правую границу любого столбца мышью, чтобы настроить удобную ширину">
                <Tag className="resizable-columns-hint-tag" icon={<ColumnWidthOutlined />}>
                  Регулируемая ширина столбцов
                </Tag>
              </Tooltip>
            </div>
          }
          extra={
            <Space wrap align="center" size="small">
              <ExportAllCalculationsButton
                scope="main"
                data={filteredVariants}
                buttonText={isFiltered ? `Экспорт найденных (${filteredVariants.length})` : "Экспорт всех расчётов"}
                type="primary"
                size="middle"
                id="btn-export-main-calculations"
              />
              <Tooltip title="Сбросить размеры столбцов до исходных">
                <Button
                  size="middle"
                  type="default"
                  icon={<ReloadOutlined />}
                  onClick={resetColumnWidths}
                  className="reset-widths-btn"
                >
                  Сбросить ширину
                </Button>
              </Tooltip>
            </Space>
          }
          bordered={false}
          styles={{ body: { padding: '16px 20px 20px 20px' } }}
        >
          {/* Панель поиска и фильтрации */}
          <div className="variants-filter-toolbar">
            <Space wrap size="middle" className="filter-controls-group">
              <Input
                placeholder="Поиск по названию или комментарию..."
                prefix={<SearchOutlined className="search-input-prefix" />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                allowClear
                className="search-input-box"
              />
              <Select
                value={typeFilter}
                onChange={setTypeFilter}
                className="type-filter-select"
                options={[
                  { value: 'all', label: 'Все типы агрегатов' },
                  { value: 1, label: 'Конвейерная печь' },
                  { value: 2, label: 'Камерная печь' },
                  { value: 3, label: 'Электрическая печь' },
                  { value: 4, label: 'Сушильный барабан' },
                ]}
              />
              {isFiltered && (
                <Button
                  icon={<CloseCircleOutlined />}
                  onClick={handleResetFilters}
                  type="dashed"
                  className="reset-filters-btn"
                >
                  Сбросить фильтры
                </Button>
              )}
            </Space>

            <div className="filter-stats-badge">
              {isFiltered ? (
                <Tag color="orange" className="filtered-count-tag">
                  Найдено: <b>{filteredVariants.length}</b> из {variants.length}
                </Tag>
              ) : (
                <Text type="secondary" className="total-count-text">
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
              showTotal: (total, range) => `${range[0]}-${range[1]} из ${total} записей`,
            }}
            scroll={{ x: totalScrollX }}
            className="variants-table"
            locale={{ emptyText: isFiltered ? 'По вашему запросу ничего не найдено' : 'У вас пока нет сохранённых расчётов' }}
          />
        </Card>
      </section>

      {/* Модальное окно чейнджлога обновления v. 1.6.8 */}
      <Modal
        title={
          <div className="changelog-modal-header">
            <Space align="center" size="small">
              <span className="changelog-version-tag">v. 1.6.8</span>
              <span className="changelog-modal-title">Что нового в обновлении</span>
            </Space>
            <div className="changelog-meta-sub">
              <span>Релиз от Ноября 2026</span> · <span className="changelog-status-active">Актуальная версия</span>
            </div>
          </div>
        }
        open={changelogOpen}
        onCancel={() => setChangelogOpen(false)}
        width={760}
        footer={[
          <Button
            key="docs"
            type="link"
            href={`${import.meta.env.VITE_DOCS_URL || 'https://heatbalance.online'}/changelog`}
            target="_blank"
            rel="noopener noreferrer"
            icon={<BookOutlined />}
            className="changelog-history-link"
          >
            История изменений (Changelog) →
          </Button>,
          <Button key="close" type="primary" onClick={() => setChangelogOpen(false)}>
            Понятно, закрыть
          </Button>,
        ]}
        className="changelog-modal"
      >
        <div className="changelog-modal-content">
          <div className="changelog-section-card">
            <Title level={5} className="changelog-section-head">
              Отказоустойчивость, изоляция данных и инженерная страница системных сбоев
            </Title>
            <Paragraph type="secondary" className="changelog-intro-text">
              В версии <b>1.6.8</b> реализована специализированная страница 404 и сетевых сбоев в стиле системы, усилена изоляция промышленных телеметрических потоков, внедрена мгновенная инвалидация отозванных сессий, а также гарантирована персистентность криптографических сертификатов.
            </Paragraph>
            <ul className="changelog-details-list">
              <li>
                <b>Инженерная страница системных сбоев и 404 (<code>NotFoundPage</code>)</b>: разработана универсальная страница в индустриальном стиле Hallmark, закрывающая 4 типа инцидентов (<code>404 Маршрут не найден</code>, <code>Офлайн / Обрыв связи</code>, <code>503 Сбой серверного шлюза</code>, <code>Сбой рендеринга ErrorBoundary</code>). Включает динамическую векторную SVG-мнемосхему печи, панель телеметрии, live-тест доступности API с замером пинга и быстрый переход к технологическим агрегатам.
              </li>
              <li>
                <b>Изоляция данных в IIoT-сервисе (<code>IoTService</code>)</b>: устранена возможность несанкционированной привязки физических датчиков к чужим наборам данных (<code>datasetId</code>). Внедрена строгая валидация владения датасетом через <code>DatasetApiClient</code> и сквозная передача JWT-токена авторизации в межсервисных вызовах.
              </li>
              <li>
                <b>Мгновенная инвалидация отозванных сессий (<code>HeatBalance.Auth</code>)</b>: при отзыве устройств или сессий теперь выполняется немедленная ротация <code>SecurityStamp</code> и массовая инвалидация активных refresh-токенов OpenIddict. Исключена возможность продолжения работы со старых или отозванных устройств («зомби-сессии»).
              </li>
              <li>
                <b>Защита от перебора одноразовых кодов (OTP Protection)</b>: внедрён строгий лимит попыток ввода кодов подтверждения (максимум 5 попыток) для верификации email, включения двухфакторной аутентификации (2FA) и операций с доверенными устройствами.
              </li>
              <li>
                <b>Разграничение прав и защита от случайного удаления расчётов (<code>RunService</code>)</b>: эндпоинт удаления расчётных сценариев переведён на выделенную гранулированную политику наименьших привилегий <code>runs:delete</code> вместо избыточной <code>runs:read</code>.
              </li>
              <li>
                <b>Надёжная персистентность криптографических сертификатов OpenIddict</b>: выполнена миграция на API .NET 9 (<code>X509CertificateLoader</code>), реализована автоматическая генерация постоянного самоподписанного сертификата при первом старте и добавлен постоянный Docker-том <code>auth_certs</code> для сохранения сессий пользователей между перезапусками контейнеров.
              </li>
            </ul>
          </div>
        </div>
      </Modal>
    </div>
  );
}
