import { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  Space,
  Tag,
  Divider,
  Row,
  Col,
  Segmented,
  message,
} from 'antd';
import {
  SendOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  FireOutlined,
  ExperimentOutlined,
  SlidersOutlined,
  ThunderboltOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import CalculatorFormRenderer from './CalculatorFormRenderer';
import SplitPaneCalculator from '../SplitPane/SplitPaneCalculator';
import { createDataset, updateDataset } from '../../api/datasetApi';

const { Title, Text } = Typography;

const ICON_MAP = {
  FireOutlined: <FireOutlined />,
  ExperimentOutlined: <ExperimentOutlined />,
  SlidersOutlined: <SlidersOutlined />,
  ThunderboltOutlined: <ThunderboltOutlined />,
  SettingOutlined: <SettingOutlined />,
};

function getHeaderIcon(iconName) {
  if (!iconName) return <FireOutlined />;
  return ICON_MAP[iconName] || <FireOutlined />;
}

/**
 * GenericCalculatorPage
 *
 * Unified container for all 4 furnace calculators driven by declarative JSON schemas.
 * Features live Web Worker split-pane heat balance calculations as user inputs data,
 * with preserved authoritative server execution and database saving.
 *
 * @param {object} props
 * @param {object} props.schema - Declarative calculator schema
 * @param {React.ComponentType} props.ResultsComponent - Component to render calculation results
 */
export default function GenericCalculatorPage({ schema, ResultsComponent }) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [lastInput, setLastInput] = useState(null);
  const [layoutMode, setLayoutMode] = useState('split'); // 'split' | 'classic'
  const [messageApi, contextHolder] = message.useMessage();

  const location = useLocation();
  const navigate = useNavigate();

  // Immutable calculation type bound from schema
  const calculationType = useMemo(() => schema.calculationType, [schema.calculationType]);

  // Transform initial values from location.state if passed from dataset history / drafts
  const unpackInitialValues = useCallback((rawValues) => {
    if (!rawValues) return { ...schema.defaultValues };
    if (typeof schema.transformFromApi === 'function') {
      return {
        ...schema.defaultValues,
        ...schema.transformFromApi(rawValues),
      };
    }
    return {
      ...schema.defaultValues,
      ...rawValues,
    };
  }, [schema]);

  useEffect(() => {
    if (location.state?.initialValues) {
      const unpacked = unpackInitialValues(location.state.initialValues);
      form.setFieldsValue({
        ...unpacked,
        variantName: location.state.name || '',
        variantComment: location.state.comment || '',
      });

      if (location.state.autoCalculate) {
        // Clear flag immediately to prevent recursive execution
        navigate(location.pathname, {
          replace: true,
          state: {
            ...location.state,
            autoCalculate: false,
          },
        });

        const executeAutoCalculate = async () => {
          setLoading(true);
          try {
            const mergedInput = {
              ...schema.defaultValues,
              ...unpacked,
            };
            const calculationInput = typeof schema.transformToApi === 'function'
              ? schema.transformToApi(mergedInput)
              : mergedInput;

            const data = await schema.calculateApi(calculationInput);
            setLastInput(calculationInput);
            setResults(data);
          } catch (err) {
            console.error('Failed auto-calculate:', err);
            messageApi.error('Ошибка при автоматическом расчёте.');
          } finally {
            setLoading(false);
          }
        };

        executeAutoCalculate();
      }
    }
  }, [location.state, location.pathname, form, navigate, messageApi, schema, unpackInitialValues]);

  const handleSubmit = async (values) => {
    setLoading(true);
    try {
      const allFormValues = {
        ...schema.defaultValues,
        ...form.getFieldsValue(true),
        ...values,
      };

      const variantName = allFormValues.variantName || 'Без названия';
      const variantComment = allFormValues.variantComment || '';

      const calculationInput = typeof schema.transformToApi === 'function'
        ? schema.transformToApi(allFormValues)
        : allFormValues;

      messageApi.success('Данные отправлены на расчёт!');

      // Save or update dataset using the immutable calculationType constant
      try {
        if (location.state?.datasetId) {
          await updateDataset(location.state.datasetId, {
            name: variantName,
            comment: variantComment,
            inputJson: JSON.stringify(calculationInput),
          });
          messageApi.success('Вариант расчёта успешно обновлён!');
        } else {
          await createDataset({
            name: variantName,
            calculationType, // Immutable schema constant (1, 2, 3, or 4)
            comment: variantComment,
            inputJson: JSON.stringify(calculationInput),
          });
          messageApi.success('Вариант расчёта успешно сохранён!');
        }
      } catch (dbErr) {
        console.error('Error saving/updating dataset:', dbErr);
        messageApi.warning('Расчет выполнен, но не удалось сохранить изменения в базу данных.');
      }

      const data = await schema.calculateApi(calculationInput);
      setLastInput(calculationInput);
      setResults(data);
    } catch (err) {
      console.error('Calculation submit error:', err);
      messageApi.error('Ошибка при отправке данных на расчет');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    form.setFieldsValue(schema.defaultValues);
    messageApi.info('Значения сброшены до стандартных');
  };

  /* When results are available, render ResultsComponent */
  if (results && ResultsComponent) {
    return (
      <div className={`${schema.id}-page calculator-page-container`}>
        {contextHolder}

        <div className="page-header animate-fade-in-up">
          <div className="page-header-icon">
            {getHeaderIcon(schema.icon)}
          </div>
          <div>
            <Title level={3} style={{ margin: 0 }}>
              {schema.title}
            </Title>
            <Text type="secondary">Расчёт теплового баланса · Результаты</Text>
          </div>
          <Tag color="volcano" className="page-header-tag">
            Расчёт выполнен
          </Tag>
        </div>

        <ResultsComponent
          data={results}
          inputData={lastInput}
          onBack={() => setResults(null)}
        />
      </div>
    );
  }

  return (
    <div className={`${schema.id}-page calculator-page-container`}>
      {contextHolder}

      {/* Page Header */}
      <div
        className="page-header animate-fade-in-up"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div className="page-header-icon">
            {getHeaderIcon(schema.icon)}
          </div>
          <div>
            <Title level={3} style={{ margin: 0 }}>
              {schema.title}
            </Title>
            <Text type="secondary">{schema.subtitle}</Text>
          </div>
          {schema.badgeTag && (
            <Tag color="success" className="page-header-tag">
              {schema.badgeTag}
            </Tag>
          )}
        </div>

        <Segmented
          options={[
            { label: '⚡ Разделённый экран (живой баланс)', value: 'split' },
            { label: '📄 Классическая форма', value: 'classic' },
          ]}
          value={layoutMode}
          onChange={setLayoutMode}
          id="calculator-layout-toggle"
        />
      </div>

      {/* Main Calculation Content */}
      {layoutMode === 'split' ? (
        <SplitPaneCalculator
          unitType={calculationType}
          title={schema.title}
          form={form}
          initialValues={schema.defaultValues}
          onSaveAndCalculateServer={() => form.submit()}
          serverLoading={loading}
          serverResult={results}
        >
          {({ onValuesChange }) => (
            <Form
              form={form}
              layout="vertical"
              initialValues={schema.defaultValues}
              preserve={true}
              onFinish={handleSubmit}
              onValuesChange={onValuesChange}
              scrollToFirstError
              requiredMark="optional"
              id={`${schema.id}-form`}
            >
              {/* Metadata Section */}
              <Row gutter={[16, 0]}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="variantName"
                    label={<span className="field-label" style={{ fontWeight: 600 }}>Название варианта расчёта</span>}
                    rules={[{ required: true, message: 'Пожалуйста, введите название варианта' }]}
                  >
                    <Input placeholder="Например: Тестовый запуск 1" size="middle" id="input-variant-name" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="variantComment"
                    label={<span className="field-label" style={{ fontWeight: 600 }}>Комментарий / Пояснение</span>}
                  >
                    <Input placeholder="Любое дополнительное описание" size="middle" id="input-variant-comment" />
                  </Form.Item>
                </Col>
              </Row>

              <Divider style={{ marginTop: 4, marginBottom: 16 }} />

              {/* Declarative Tabs and Input Fields */}
              <CalculatorFormRenderer schema={schema} form={form} />
            </Form>
          )}
        </SplitPaneCalculator>
      ) : (
        /* Full-Width Classic Layout */
        <Card className="form-card animate-fade-in-up delay-1">
          <Form
            form={form}
            layout="vertical"
            initialValues={schema.defaultValues}
            preserve={true}
            onFinish={handleSubmit}
            scrollToFirstError
            requiredMark="optional"
            id={`${schema.id}-form`}
          >
            {/* Metadata Section */}
            <Row gutter={[20, 0]}>
              <Col xs={24} md={12}>
                <Form.Item
                  name="variantName"
                  label={<span className="field-label" style={{ fontWeight: 600 }}>Название варианта расчёта</span>}
                  rules={[{ required: true, message: 'Пожалуйста, введите название варианта' }]}
                >
                  <Input placeholder="Например: Тестовый запуск 1" size="large" id="input-variant-name" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="variantComment"
                  label={<span className="field-label" style={{ fontWeight: 600 }}>Комментарий / Пояснение</span>}
                >
                  <Input placeholder="Любое дополнительное описание" size="large" id="input-variant-comment" />
                </Form.Item>
              </Col>
            </Row>

            <Divider style={{ marginTop: 8, marginBottom: 24 }} />

            {/* Declarative Tabs and Input Fields */}
            <CalculatorFormRenderer schema={schema} form={form} />

            <Divider />

            {/* Action Buttons */}
            <div className="form-actions">
              <Space size="middle">
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={loading}
                  icon={<SendOutlined />}
                  size="large"
                  className="submit-btn"
                  id="btn-calculate"
                >
                  Рассчитать тепловой баланс
                </Button>
                <Button
                  onClick={handleReset}
                  icon={<ReloadOutlined />}
                  size="large"
                  id="btn-reset"
                >
                  Сбросить
                </Button>
              </Space>
              <Text type="secondary" className="form-hint">
                <InfoCircleOutlined /> Все поля обязательны для заполнения
              </Text>
            </div>
          </Form>
        </Card>
      )}
    </div>
  );
}
