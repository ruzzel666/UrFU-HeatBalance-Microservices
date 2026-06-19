import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { calculateConveyor } from '../../api/conveyorApi';
import { createDataset, updateDataset } from '../../api/datasetApi';
import ConveyorResultsView from './ConveyorResultsView';
import {
  Form,
  InputNumber,
  Input,
  Button,
  Tabs,
  Card,
  Typography,
  Space,
  Tag,
  Divider,
  Row,
  Col,
  message,
  Tooltip,
} from 'antd';
import {
  FireOutlined,
  ExperimentOutlined,
  SendOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  SlidersOutlined,
} from '@ant-design/icons';
import './ConveyorFurnacePage.css';

const { Title, Text } = Typography;

/* ===== Default values corresponding to unit tests (in %) ===== */
const defaultValues = {
  wetMaterialMassFlowKgPerHour: 1000,
  moistureInMassFraction: 30, // 30%
  moistureOutMassFraction: 10, // 10%
  materialTempInC: 20,
  materialTempOutC: 80,
  fuelLowerHeatingValueKJPerKg: 42000,
  fuelMassFlowKgPerHour: 20,
  heatLossFraction: 15, // 15%
};

/* ===== Field definitions per tab ===== */
const materialFields = [
  { name: 'wetMaterialMassFlowKgPerHour', label: 'Расход влажного материала', unit: 'кг/ч', symbol: 'Gвл', min: 0.0001, max: 1000000 },
  { name: 'moistureInMassFraction', label: 'Начальная влажность материала', unit: '%', symbol: 'W₁нач', min: 0, max: 99.99, step: 0.1 },
  { name: 'moistureOutMassFraction', label: 'Конечная влажность материала', unit: '%', symbol: 'W₂кон', min: 0, max: 99.99, step: 0.1 },
  { name: 'materialTempInC', label: 'Температура на входе', unit: '°С', symbol: 'tм.нач', min: -50, max: 1000 },
  { name: 'materialTempOutC', label: 'Температура на выходе', unit: '°С', symbol: 'tм.кон', min: -50, max: 1000 },
];

const fuelFields = [
  { name: 'fuelLowerHeatingValueKJPerKg', label: 'Низшая теплота сгорания топлива', unit: 'кДж/кг', symbol: 'Qₙ', min: 0.0001, max: 1000000 },
  { name: 'fuelMassFlowKgPerHour', label: 'Расход топлива', unit: 'кг/ч', symbol: 'B', min: 0, max: 100000 },
  { name: 'heatLossFraction', label: 'Доля теплопотерь', unit: '%', symbol: 'qпот', min: 0, max: 100, step: 0.1 },
];

/* ===== Helper: render fields as a grid ===== */
function renderFieldsGrid(fields, formInstance = null) {
  return (
    <Row gutter={[20, 0]}>
      {fields.map((field) => {
        const rules = [
          { required: true, message: `Введите значение` },
          {
            type: 'number',
            min: field.min,
            message: `Минимум: ${field.min}`,
          },
          {
            type: 'number',
            max: field.max,
            message: `Максимум: ${field.max}`,
          },
        ];

        // Дополнительное правило проверки для конечной влажности
        if (field.name === 'moistureOutMassFraction' && formInstance) {
          rules.push(({ getFieldValue }) => ({
            validator(_, value) {
              const initial = getFieldValue('moistureInMassFraction');
              if (value !== undefined && initial !== undefined && value > initial) {
                return Promise.reject(new Error('Конечная влажность не может быть больше начальной'));
              }
              return Promise.resolve();
            },
          }));
        }

        return (
          <Col xs={24} md={12} key={field.name}>
            <Form.Item
              name={field.name}
              label={
                <span className="field-label">
                  {field.label}
                  <Tooltip title={`Обозначение: ${field.symbol}`}>
                    <Text type="secondary" className="field-symbol">
                      ({field.symbol})
                    </Text>
                  </Tooltip>
                </span>
              }
              rules={rules}
            >
              <InputNumber
                style={{ width: '100%' }}
                addonAfter={field.unit || undefined}
                step={field.step || 1}
                precision={field.step && field.step < 1 ? String(field.step).split('.')[1]?.length || 2 : undefined}
                placeholder={`${field.min} — ${field.max}`}
                id={`input-${field.name}`}
              />
            </Form.Item>
          </Col>
        );
      })}
    </Row>
  );
}

/* ===== Main Page Component ===== */
export default function ConveyorFurnacePage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [messageApi, contextHolder] = message.useMessage();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.state?.initialValues) {
      // Исходные значения из БД хранят влажность и теплопотери как доли (0..1), 
      // конвертируем обратно в проценты (0..100) для отображения на форме.
      // Обрабатываем как PascalCase, так и camelCase (для обратной совместимости с сохраненными данными)
      const initVals = location.state.initialValues;
      const moistureIn = initVals.moistureInMassFraction !== undefined ? initVals.moistureInMassFraction : initVals.MoistureInMassFraction;
      const moistureOut = initVals.moistureOutMassFraction !== undefined ? initVals.moistureOutMassFraction : initVals.MoistureOutMassFraction;
      const heatLoss = initVals.heatLossFraction !== undefined ? initVals.heatLossFraction : initVals.HeatLossFraction;

      const valuesInPercent = {
        wetMaterialMassFlowKgPerHour: initVals.wetMaterialMassFlowKgPerHour !== undefined ? initVals.wetMaterialMassFlowKgPerHour : initVals.WetMaterialMassFlowKgPerHour,
        moistureInMassFraction: (moistureIn || 0) * 100,
        moistureOutMassFraction: (moistureOut || 0) * 100,
        materialTempInC: initVals.materialTempInC !== undefined ? initVals.materialTempInC : initVals.MaterialTempInC,
        materialTempOutC: initVals.materialTempOutC !== undefined ? initVals.materialTempOutC : initVals.MaterialTempOutC,
        fuelLowerHeatingValueKJPerKg: initVals.fuelLowerHeatingValueKJPerKg !== undefined ? initVals.fuelLowerHeatingValueKJPerKg : initVals.FuelLowerHeatingValueKJPerKg,
        fuelMassFlowKgPerHour: initVals.fuelMassFlowKgPerHour !== undefined ? initVals.fuelMassFlowKgPerHour : initVals.FuelMassFlowKgPerHour,
        heatLossFraction: (heatLoss || 0) * 100,
      };

      form.setFieldsValue({
        ...valuesInPercent,
        variantName: location.state.name,
        variantComment: location.state.comment
      });

      if (location.state.autoCalculate) {
        // Очищаем авто-расчет из стейта во избежание циклов
        navigate(location.pathname, {
          replace: true,
          state: {
            ...location.state,
            autoCalculate: false,
          },
        });

        const autoCalc = async () => {
          setLoading(true);
          try {
            // Вызываем расчет API с нормализованными camelCase значениями
            const inputDataForApi = {
              wetMaterialMassFlowKgPerHour: valuesInPercent.wetMaterialMassFlowKgPerHour,
              moistureInMassFraction: moistureIn,
              moistureOutMassFraction: moistureOut,
              materialTempInC: valuesInPercent.materialTempInC,
              materialTempOutC: valuesInPercent.materialTempOutC,
              fuelLowerHeatingValueKJPerKg: valuesInPercent.fuelLowerHeatingValueKJPerKg,
              fuelMassFlowKgPerHour: valuesInPercent.fuelMassFlowKgPerHour,
              heatLossFraction: heatLoss
            };
            const data = await calculateConveyor(inputDataForApi);
            setResults(data);
          } catch (err) {
            console.error('Failed auto-calculate:', err);
            messageApi.error('Ошибка при автоматическом расчёте.');
          } finally {
            setLoading(false);
          }
        };
        autoCalc();
      }
    }
  }, [location.state, form, navigate, messageApi]);

  const handleSubmit = async (values) => {
    setLoading(true);
    try {
      // Получаем абсолютно все значения из стора формы (включая неактивные/неотрендеренные вкладки)
      const allFormValues = {
        ...defaultValues,
        ...form.getFieldsValue(true)
      };

      console.log('Submitted values (all):', allFormValues);
      messageApi.success('Данные отправлены на расчёт!');

      const { variantName, variantComment, ...rawInput } = allFormValues;

      // Конвертируем проценты обратно в доли перед отправкой
      const calculationInput = {
        ...rawInput,
      };

      if (calculationInput.moistureInMassFraction !== undefined && calculationInput.moistureInMassFraction !== null) {
        calculationInput.moistureInMassFraction = calculationInput.moistureInMassFraction / 100;
      }
      if (calculationInput.moistureOutMassFraction !== undefined && calculationInput.moistureOutMassFraction !== null) {
        calculationInput.moistureOutMassFraction = calculationInput.moistureOutMassFraction / 100;
      }
      if (calculationInput.heatLossFraction !== undefined && calculationInput.heatLossFraction !== null) {
        calculationInput.heatLossFraction = calculationInput.heatLossFraction / 100;
      }

      // Сохраняем/обновляем вариант в бд
      try {
        if (location.state?.datasetId) {
          await updateDataset(location.state.datasetId, {
            name: variantName,
            comment: variantComment || '',
            inputJson: JSON.stringify(calculationInput)
          });
          messageApi.success('Вариант расчёта успешно обновлён!');
        } else {
          await createDataset({
            name: variantName,
            calculationType: 1, // 1 = ConveyorKiln
            comment: variantComment || '',
            inputJson: JSON.stringify(calculationInput)
          });
          messageApi.success('Вариант расчёта успешно сохранён!');
        }
      } catch (dbErr) {
        console.error('Error saving/updating dataset:', dbErr);
        messageApi.warning('Расчет выполнен, но не удалось сохранить изменения в базу данных.');
      }

      const data = await calculateConveyor(calculationInput);
      setResults(data);
    } catch {
      messageApi.error('Ошибка при отправке данных');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    form.setFieldsValue(defaultValues);
    messageApi.info('Значения сброшены до стандартных');
  };

  const tabItems = [
    {
      key: 'material',
      label: (
        <span>
          <ExperimentOutlined /> Материал
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Характеристики высушиваемого материала: расход, влажность на входе/выходе, температуры.
          </Text>
          {renderFieldsGrid(materialFields, form)}
        </div>
      ),
    },
    {
      key: 'fuel',
      label: (
        <span>
          <FireOutlined /> Топливо и теплопотери
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Параметры сжигания топлива и доля потерь тепла в окружающую среду.
          </Text>
          {renderFieldsGrid(fuelFields, form)}
        </div>
      ),
    },
  ];

  /* If results are loaded, show ConveyorResultsView */
  if (results) {
    return (
      <div className="conveyor-furnace-page">
        {contextHolder}

        {/* Page Header */}
        <div className="page-header animate-fade-in-up">
          <div className="page-header-icon">
            <SlidersOutlined />
          </div>
          <div>
            <Title level={3} style={{ margin: 0 }}>
              Конвейерная сушильная печь
            </Title>
            <Text type="secondary">Расчёт теплового баланса · Результаты</Text>
          </div>
          <Tag color="volcano" className="page-header-tag">Расчёт выполнен</Tag>
        </div>

        <ConveyorResultsView data={results} onBack={() => setResults(null)} />
      </div>
    );
  }

  return (
    <div className="conveyor-furnace-page">
      {contextHolder}

      {/* Page Header */}
      <div className="page-header animate-fade-in-up">
        <div className="page-header-icon">
          <SlidersOutlined />
        </div>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            Конвейерная сушильная печь
          </Title>
          <Text type="secondary">Расчёт теплового баланса · Ввод исходных данных</Text>
        </div>
        <Tag color="success" className="page-header-tag">8 параметров</Tag>
      </div>

      {/* Form */}
      <Card className="form-card animate-fade-in-up delay-1">
        <Form
          form={form}
          layout="vertical"
          initialValues={defaultValues}
          onFinish={handleSubmit}
          scrollToFirstError
          requiredMark="optional"
          id="conveyor-furnace-form"
        >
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

          <Tabs
            items={tabItems}
            type="line"
            className="form-tabs"
            size="large"
          />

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
    </div>
  );
}
