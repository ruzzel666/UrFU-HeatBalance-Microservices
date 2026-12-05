import { useState, useEffect, useCallback } from 'react';
import {
  Tabs,
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Popconfirm,
  Alert,
  Typography,
  message,
} from 'antd';
import {
  EditOutlined,
  PlusOutlined,
  DeleteOutlined,
  ReloadOutlined,
  DatabaseOutlined,
} from '@ant-design/icons';
import {
  getAdminKnowledgeBase,
  updateAdminProfile,
  createAdminRule,
  updateAdminRule,
  deleteAdminRule,
  updateAdminQuestion,
  updateAdminEdge,
  updateAdminArticle,
  createAdminCatalogUnit,
  updateAdminCatalogUnit,
  deleteAdminCatalogUnit,
  resetAdminKnowledgeBase,
} from '../../api/expertApi';

const { Text } = Typography;
const { TextArea } = Input;

const FURNACE_OPTIONS = [
  { label: 'Камерная печь', value: 'chamber' },
  { label: 'Конвейерная печь', value: 'conveyor' },
  { label: 'Электрическая печь', value: 'electric' },
  { label: 'Сушильный барабан', value: 'drum' },
];

export default function ExpertKnowledgeTab() {
  const [kb, setKb] = useState(null);
  const [loading, setLoading] = useState(false);

  const [editModal, setEditModal] = useState({ type: null, mode: 'edit', record: null });
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const loadKb = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAdminKnowledgeBase();
      setKb(data);
    } catch (err) {
      console.error('Failed to load expert KB:', err);
      message.error('Не удалось загрузить базу знаний ЭС.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKb();
  }, [loadKb]);

  const openModal = (type, record = null, mode = 'edit') => {
    setEditModal({ type, mode, record });
    form.resetFields();
    if (record) {
      form.setFieldsValue({
        ...record,
        optionsText: Array.isArray(record.options) ? record.options.join('\n') : '',
      });
    } else if (type === 'rule') {
      form.setFieldsValue({ isEnabled: true, ruleKind: 'Verification', severity: 'warning' });
    } else if (type === 'catalog') {
      form.setFieldsValue({ furnaceKey: 'chamber', furnaceTypeName: 'Камерная печь', capacityTph: 1.5, workingTempC: 250, hasRecirculation: false });
    }
  };

  const closeModal = () => {
    setEditModal({ type: null, mode: 'edit', record: null });
  };

  const handleSaveModal = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const { type, mode, record } = editModal;

      if (type === 'profile') {
        await updateAdminProfile(record.code, { ...record, ...values });
      } else if (type === 'rule') {
        if (mode === 'create') {
          await createAdminRule(values);
        } else {
          await updateAdminRule(record.ruleCode, { ...record, ...values });
        }
      } else if (type === 'catalog') {
        const typeNameMap = {
          chamber: 'Камерная печь',
          conveyor: 'Конвейерная печь',
          electric: 'Электрическая печь',
          drum: 'Сушильный барабан',
        };
        const payload = {
          ...record,
          ...values,
          furnaceTypeName: typeNameMap[values.furnaceKey] || values.furnaceTypeName,
        };
        if (mode === 'create') {
          await createAdminCatalogUnit(payload);
        } else {
          await updateAdminCatalogUnit(record.code, payload);
        }
      } else if (type === 'question') {
        const options = (values.optionsText || '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        await updateAdminQuestion(record.id, { ...record, ...values, options });
      } else if (type === 'edge') {
        await updateAdminEdge(record.edgeCode, { ...record, ...values });
      } else if (type === 'article') {
        await updateAdminArticle(record.code, { ...record, ...values });
      }

      message.success('База знаний ЭС обновлена');
      closeModal();
      await loadKb();
    } catch (err) {
      if (err?.errorFields) return;
      console.error('Save KB error:', err);
      message.error('Не удалось сохранить изменения в БЗ.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetSeed = async () => {
    setLoading(true);
    try {
      await resetAdminKnowledgeBase();
      message.success('База знаний ЭС восстановлена к эталону из Excel');
      await loadKb();
    } catch {
      message.error('Не удалось выполнить сброс БЗ.');
    } finally {
      setLoading(false);
    }
  };

  const articleOptions = (kb?.articles || []).map((a) => ({
    label: `${a.indexLabel}`,
    value: a.code,
  }));

  const profileColumns = [
    { title: 'Код', dataIndex: 'code', width: 70 },
    { title: 'Тип печи', dataIndex: 'furnaceTypeName', width: 145 },
    { title: 'Наименование профиля', dataIndex: 'name', width: 280, render: (v) => <Text strong>{v}</Text> },
    { title: 'Уравнение Qприх', dataIndex: 'incomingEquation', ellipsis: true },
    { title: 'Уравнение Qрасх', dataIndex: 'outgoingEquation', ellipsis: true },
    {
      title: 'Активных статей',
      dataIndex: 'activeArticleCodes',
      width: 135,
      render: (arr) => <Tag color="blue">{arr?.length || 0} статей</Tag>,
    },
    {
      title: 'Действия',
      key: 'act',
      width: 90,
      render: (_, rec) => (
        <Button size="small" icon={<EditOutlined />} onClick={() => openModal('profile', rec)} />
      ),
    },
  ];

  const ruleColumns = [
    { title: 'Код', dataIndex: 'ruleCode', width: 75, render: (v) => <Tag color="orange">{v}</Tag> },
    { title: 'Категория', dataIndex: 'category', width: 160 },
    { title: 'Условие (ЕСЛИ)', dataIndex: 'conditionText', width: 250 },
    { title: 'Следствие (ТО)', dataIndex: 'consequentText', width: 240 },
    {
      title: 'Порог',
      dataIndex: 'thresholdValue',
      width: 90,
      render: (v) => (v !== null && v !== undefined ? <Tag color="cyan">{v}</Tag> : '—'),
    },
    {
      title: 'Активно',
      dataIndex: 'isEnabled',
      width: 85,
      render: (v) => <Tag color={v ? 'green' : 'default'}>{v ? 'Да' : 'Выкл.'}</Tag>,
    },
    {
      title: 'Действия',
      key: 'act',
      width: 110,
      render: (_, rec) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal('rule', rec)} />
          <Popconfirm title={`Удалить правило ${rec.ruleCode}?`} onConfirm={async () => { await deleteAdminRule(rec.ruleCode); await loadKb(); }}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const catalogColumns = [
    { title: 'Код', dataIndex: 'code', width: 70 },
    { title: 'Марка агрегата', dataIndex: 'brandName', width: 220, render: (v) => <Text strong>{v}</Text> },
    { title: 'Класс', dataIndex: 'furnaceTypeName', width: 150 },
    { title: 'Произв., т/ч', dataIndex: 'capacityTph', width: 105 },
    { title: 'Раб. t, °C', dataIndex: 'workingTempC', width: 95 },
    { title: 'Профили', dataIndex: 'profileCodesCsv', width: 115 },
    { title: 'Примечание', dataIndex: 'featureNote', ellipsis: true },
    {
      title: 'Действия',
      key: 'act',
      width: 110,
      render: (_, rec) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal('catalog', rec)} />
          <Popconfirm title={`Удалить марку ${rec.brandName}?`} onConfirm={async () => { await deleteAdminCatalogUnit(rec.code); await loadKb(); }}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const questionColumns = [
    { title: 'Узел', dataIndex: 'nodeCode', width: 90, render: (v) => <Tag>{v}</Tag> },
    { title: 'Уровень', dataIndex: 'level', width: 85 },
    { title: 'Формулировка вопроса', dataIndex: 'questionText' },
    { title: 'Действия', key: 'act', width: 80, render: (_, rec) => <Button size="small" icon={<EditOutlined />} onClick={() => openModal('question', rec)} /> },
  ];

  const edgeColumns = [
    { title: 'Дуга', dataIndex: 'edgeCode', width: 75, render: (v) => <Tag color="orange">{v}</Tag> },
    { title: 'Переход', key: 'tr', width: 110, render: (_, r) => `${r.fromNode} → ${r.toNode}` },
    { title: 'Условие', dataIndex: 'conditionLabel', width: 220 },
    { title: 'Факт БЗ', dataIndex: 'factDescription' },
    { title: 'Правило', dataIndex: 'ruleCode', width: 100 },
    { title: 'Действия', key: 'act', width: 80, render: (_, rec) => <Button size="small" icon={<EditOutlined />} onClick={() => openModal('edge', rec)} /> },
  ];

  const articleColumns = [
    { title: '№', dataIndex: 'sortOrder', width: 55 },
    { title: 'Индекс', dataIndex: 'indexLabel', width: 200, render: (v) => <Text strong>{v}</Text> },
    { title: 'Категория', dataIndex: 'category', width: 150 },
    { title: 'Физический смысл', dataIndex: 'nameAndPhysics' },
    { title: 'Действия', key: 'act', width: 80, render: (_, rec) => <Button size="small" icon={<EditOutlined />} onClick={() => openModal('article', rec)} /> },
  ];

  return (
    <div>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Управление базой знаний Экспертной системы (PostgreSQL)"
        description="Любые изменения профилей, активных статей, порогов правил (D01–D05) или каталога печей сразу применяются механизмом логического вывода."
        action={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadKb} loading={loading}>
              Обновить
            </Button>
            <Popconfirm
              title="Восстановить всю БЗ к эталону из Excel?"
              description="Текущие изменения профилей, правил и каталога будут сброшены (история консультаций сохранится)."
              onConfirm={handleResetSeed}
              okText="Сбросить"
              cancelText="Отмена"
            >
              <Button danger icon={<DatabaseOutlined />}>
                Сбросить к эталону
              </Button>
            </Popconfirm>
          </Space>
        }
      />

      <Tabs
        size="small"
        items={[
          {
            key: 'profiles',
            label: `Профили (${kb?.profiles?.length || 0})`,
            children: (
              <Table
                rowKey="code"
                size="small"
                loading={loading}
                pagination={{ pageSize: 12 }}
                scroll={{ x: 960 }}
                columns={profileColumns}
                dataSource={kb?.profiles || []}
              />
            ),
          },
          {
            key: 'rules',
            label: `Правила БЗ (${kb?.rules?.length || 0})`,
            children: (
              <div>
                <div style={{ marginBottom: 12 }}>
                  <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => openModal('rule', null, 'create')}>
                    Добавить правило
                  </Button>
                </div>
                <Table
                  rowKey="ruleCode"
                  size="small"
                  loading={loading}
                  pagination={{ pageSize: 12 }}
                  scroll={{ x: 960 }}
                  columns={ruleColumns}
                  dataSource={kb?.rules || []}
                />
              </div>
            ),
          },
          {
            key: 'catalog',
            label: `Каталог печей (${kb?.catalog?.length || 0})`,
            children: (
              <div>
                <div style={{ marginBottom: 12 }}>
                  <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => openModal('catalog', null, 'create')}>
                    Добавить агрегат
                  </Button>
                </div>
                <Table
                  rowKey="code"
                  size="small"
                  loading={loading}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 960 }}
                  columns={catalogColumns}
                  dataSource={kb?.catalog || []}
                />
              </div>
            ),
          },
          {
            key: 'questions',
            label: `Вопросы (${kb?.questions?.length || 0})`,
            children: (
              <Table
                rowKey="id"
                size="small"
                loading={loading}
                pagination={{ pageSize: 12 }}
                columns={questionColumns}
                dataSource={kb?.questions || []}
              />
            ),
          },
          {
            key: 'edges',
            label: `Дуги графа (${kb?.edges?.length || 0})`,
            children: (
              <Table
                rowKey="edgeCode"
                size="small"
                loading={loading}
                pagination={{ pageSize: 12 }}
                columns={edgeColumns}
                dataSource={kb?.edges || []}
              />
            ),
          },
          {
            key: 'articles',
            label: `Статьи баланса (${kb?.articles?.length || 0})`,
            children: (
              <Table
                rowKey="code"
                size="small"
                loading={loading}
                pagination={false}
                columns={articleColumns}
                dataSource={kb?.articles || []}
              />
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(editModal.type)}
        title={editModal.mode === 'create' ? 'Создание записи БЗ' : 'Редактирование записи БЗ'}
        onCancel={closeModal}
        onOk={handleSaveModal}
        confirmLoading={saving}
        okText="Сохранить"
        cancelText="Отмена"
        width={680}
      >
        <Form form={form} layout="vertical">
          {editModal.type === 'profile' && (
            <>
              <Form.Item name="name" label="Наименование профиля" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="incomingEquation" label="Уравнение прихода Qприх" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="outgoingEquation" label="Уравнение расхода Qрасх" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="efficiencyFormula" label="Формула КПД η">
                <Input />
              </Form.Item>
              <Form.Item name="activeArticleCodes" label="Активные базовые статьи матрицы 15 статей">
                <Select mode="multiple" options={articleOptions} placeholder="Выберите статьи" />
              </Form.Item>
              <Form.Item name="physicalJustification" label="Физическое обоснование">
                <TextArea rows={3} />
              </Form.Item>
            </>
          )}

          {editModal.type === 'rule' && (
            <>
              {editModal.mode === 'create' && (
                <Form.Item name="ruleCode" label="Код правила (например P31)" rules={[{ required: true }]}>
                  <Input />
                </Form.Item>
              )}
              <Form.Item name="category" label="Категория" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="conditionText" label="Условие антецедента (ЕСЛИ)" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="consequentText" label="Следствие консеквента (ТО)" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="balanceImpactText" label="Влияние на уравнения баланса" rules={[{ required: true }]}>
                <TextArea rows={2} />
              </Form.Item>
              <Form.Item name="thresholdValue" label="Числовой порог проверки (для D02, D03, D04, P29)">
                <InputNumber style={{ width: '100%' }} step={0.05} />
              </Form.Item>
              <Form.Item name="severity" label="Критичность">
                <Select
                  options={[
                    { label: 'info', value: 'info' },
                    { label: 'warning', value: 'warning' },
                    { label: 'error', value: 'error' },
                  ]}
                />
              </Form.Item>
              <Form.Item name="isEnabled" label="Правило активно" valuePropName="checked">
                <Switch />
              </Form.Item>
            </>
          )}

          {editModal.type === 'catalog' && (
            <>
              {editModal.mode === 'create' && (
                <Form.Item name="code" label="Код (например A17)" rules={[{ required: true }]}>
                  <Input />
                </Form.Item>
              )}
              <Form.Item name="brandName" label="Марка сушильного агрегата" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="furnaceKey" label="Класс печи" rules={[{ required: true }]}>
                <Select options={FURNACE_OPTIONS} />
              </Form.Item>
              <Form.Item name="energyCarrier" label="Энергоноситель" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="profileCodesCsv" label="Совместимые профили (формат |101|104|)" rules={[{ required: true }]}>
                <Input placeholder="|101|104|" />
              </Form.Item>
              <Form.Item name="capacityTph" label="Производительность, т/ч">
                <InputNumber style={{ width: '100%' }} step={0.5} />
              </Form.Item>
              <Form.Item name="workingTempC" label="Рабочая температура, °C">
                <InputNumber style={{ width: '100%' }} step={10} />
              </Form.Item>
              <Form.Item name="hasRecirculation" label="Рециркуляция" valuePropName="checked">
                <Switch />
              </Form.Item>
              <Form.Item name="featureNote" label="Описание конструктивных особенностей" rules={[{ required: true }]}>
                <TextArea rows={2} />
              </Form.Item>
            </>
          )}

          {editModal.type === 'question' && (
            <>
              <Form.Item name="questionText" label="Формулировка вопроса" rules={[{ required: true }]}>
                <TextArea rows={2} />
              </Form.Item>
              <Form.Item name="optionsText" label="Варианты ответов (по одному на строке)">
                <TextArea rows={4} />
              </Form.Item>
              <Form.Item name="helperText" label="Подсказка">
                <Input />
              </Form.Item>
            </>
          )}

          {editModal.type === 'edge' && (
            <>
              <Form.Item name="conditionLabel" label="Условие перехода" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="factDescription" label="Описание установленного факта" rules={[{ required: true }]}>
                <TextArea rows={2} />
              </Form.Item>
              <Form.Item name="ruleCode" label="Код правила БЗ" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </>
          )}

          {editModal.type === 'article' && (
            <>
              <Form.Item name="indexLabel" label="Индекс статьи (ТИМ / ЭС)" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="category" label="Категория" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="nameAndPhysics" label="Наименование и физический смысл" rules={[{ required: true }]}>
                <TextArea rows={3} />
              </Form.Item>
              <Form.Item name="defaultRuleRef" label="Правила БЗ">
                <Input />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
}
