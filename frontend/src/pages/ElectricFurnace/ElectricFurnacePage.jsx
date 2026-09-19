import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { calculateElectric } from '../../api/electricApi';
import { createDataset, updateDataset } from '../../api/datasetApi';
import ElectricResultsView from './ElectricResultsView';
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
  ThunderboltOutlined,
  ExperimentOutlined,
  SendOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  SlidersOutlined,
} from '@ant-design/icons';
import './ElectricFurnacePage.css';

const { Title, Text } = Typography;

/* ===== Default values corresponding to standard test case ===== */
const defaultValues = {
  // Material
  dryMass: 1000,
  initialMoisture: 10,
  finalMoisture: 2,
  initialTemp: 15,
  finalTemp: 90,
  heatCapacity: 1.2,

  // Electrical
  electricPower: 100,
  efficiencyHEAT: 0.96,

  // Ventilation
  airFlowRate: 500,
  inletAirTemp: 20,
  outletAirTemp: 130,
  airHeatCapacity: 1.32,

  // Geometry
  wallsArea: 20,
  wallsHtc: 8.5,
  wallsTempDiff: 40,

  vaultArea: 15,
  vaultHtc: 9.0,
  vaultTempDiff: 35,

  doorsArea: 5,
  doorsHtc: 10.0,
  doorsTempDiff: 45
};

/* ===== Field definitions per tab ===== */
const materialFields = [
  { name: 'dryMass', label: 'Масса сухого материала', unit: 'кг/ч', symbol: 'Gс.м', min: 0.0001, max: 1000000 },
  { name: 'initialMoisture', label: 'Начальная влажность материала', unit: '%', symbol: 'W₁', min: 0, max: 99.99, step: 0.1 },
  { name: 'finalMoisture', label: 'Конечная влажность материала', unit: '%', symbol: 'W₂', min: 0, max: 99.99, step: 0.1 },
  { name: 'initialTemp', label: 'Начальная температура материала', unit: '°С', symbol: 't₁', min: -50, max: 1000 },
  { name: 'finalTemp', label: 'Конечная температура материала', unit: '°С', symbol: 't₂', min: -50, max: 1000 },
  { name: 'heatCapacity', label: 'Теплоемкость сухого материала', unit: 'кДж/(кг·°С)', symbol: 'cм', min: 0.0001, max: 100, step: 0.01 },
];

const electricalFields = [
  { name: 'electricPower', label: 'Электрическая мощность ТЭНов', unit: 'кВт', symbol: 'Pэл', min: 0.0001, max: 1000000 },
  { name: 'efficiencyHEAT', label: 'Тепловой КПД ТЭНов', unit: 'доля', symbol: 'ηтэн', min: 0.0001, max: 1.0, step: 0.01 },
];

const ventilationFields = [
  { name: 'airFlowRate', label: 'Расход вентиляционного воздуха', unit: 'м³/ч', symbol: 'Lв', min: 0, max: 1000000 },
  { name: 'inletAirTemp', label: 'Температура входящего воздуха', unit: '°С', symbol: 'tв.вх', min: -50, max: 1000 },
  { name: 'outletAirTemp', label: 'Температура уходящего воздуха', unit: '°С', symbol: 'tух', min: -50, max: 1000 },
  { name: 'airHeatCapacity', label: 'Удельная теплоемкость воздуха', unit: 'кДж/(м³·°С)', symbol: 'cв', min: 0.0001, max: 100, step: 0.01 },
];

const wallsFields = [
  { name: 'wallsArea', label: 'Площадь стен печи', unit: 'м²', symbol: 'Fст', min: 0.0001, max: 100000 },
  { name: 'wallsHtc', label: 'Коэффициент теплоотдачи стен', unit: 'Вт/(м²·°С)', symbol: 'αст', min: 0, max: 1000, step: 0.1 },
  { name: 'wallsTempDiff', label: 'Перепад температур на стенах', unit: '°С', symbol: 'Δtст', min: 0, max: 1000 },
];

const vaultFields = [
  { name: 'vaultArea', label: 'Площадь свода печи', unit: 'м²', symbol: 'Fсв', min: 0.0001, max: 100000 },
  { name: 'vaultHtc', label: 'Коэффициент теплоотдачи свода', unit: 'Вт/(м²·°С)', symbol: 'αсв', min: 0, max: 1000, step: 0.1 },
  { name: 'vaultTempDiff', label: 'Перепад температур на своде', unit: '°С', symbol: 'Δtсв', min: 0, max: 1000 },
];

const doorsFields = [
  { name: 'doorsArea', label: 'Площадь дверец печи', unit: 'м²', symbol: 'Fдв', min: 0.0001, max: 100000 },
  { name: 'doorsHtc', label: 'Коэффициент теплоотдачи дверец', unit: 'Вт/(м²·°С)', symbol: 'αдв', min: 0, max: 1000, step: 0.1 },
  { name: 'doorsTempDiff', label: 'Перепад температур на дверцах', unit: '°С', symbol: 'Δtдв', min: 0, max: 1000 },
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
        if (field.name === 'finalMoisture' && formInstance) {
          rules.push(({ getFieldValue }) => ({
            validator(_, value) {
              const initial = getFieldValue('initialMoisture');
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
export default function ElectricFurnacePage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [lastInput, setLastInput] = useState(null);
  const [messageApi, contextHolder] = message.useMessage();
  const location = useLocation();
  const navigate = useNavigate();

  // Вспомогательная функция для маппинга плоских значений формы в структуру API
  const mapFormToApi = (formValues) => {
    return {
      materialParameters: {
        dryMass: formValues.dryMass,
        initialMoisture: formValues.initialMoisture,
        finalMoisture: formValues.finalMoisture,
        initialTemp: formValues.initialTemp,
        finalTemp: formValues.finalTemp,
        heatCapacity: formValues.heatCapacity
      },
      electricalParameters: {
        electricPower: formValues.electricPower,
        efficiencyHEAT: formValues.efficiencyHEAT
      },
      ventilationParameters: {
        airFlowRate: formValues.airFlowRate,
        inletAirTemp: formValues.inletAirTemp,
        outletAirTemp: formValues.outletAirTemp,
        airHeatCapacity: formValues.airHeatCapacity
      },
      geometryParameters: {
        surfaces: [
          {
            name: 'Стены',
            area: formValues.wallsArea,
            heatTransferCoefficient: formValues.wallsHtc,
            tempDifference: formValues.wallsTempDiff
          },
          {
            name: 'Свод',
            area: formValues.vaultArea,
            heatTransferCoefficient: formValues.vaultHtc,
            tempDifference: formValues.vaultTempDiff
          },
          {
            name: 'Дверцы',
            area: formValues.doorsArea,
            heatTransferCoefficient: formValues.doorsHtc,
            tempDifference: formValues.doorsTempDiff
          }
        ]
      }
    };
  };

  useEffect(() => {
    if (location.state?.initialValues) {
      const initVals = location.state.initialValues;
      let valuesToSet = { ...defaultValues };

      if (initVals.materialParameters || initVals.MaterialParameters) {
        // Детальный режим
        const mat = initVals.materialParameters || initVals.MaterialParameters;
        const el = initVals.electricalParameters || initVals.ElectricalParameters;
        const vent = initVals.ventilationParameters || initVals.VentilationParameters;
        const geom = initVals.geometryParameters || initVals.GeometryParameters;

        const walls = geom?.surfaces?.find(s => s.name === 'Стены' || s.Name === 'Стены') || geom?.Surfaces?.find(s => s.name === 'Стены' || s.Name === 'Стены');
        const vault = geom?.surfaces?.find(s => s.name === 'Свод' || s.Name === 'Свод') || geom?.Surfaces?.find(s => s.name === 'Свод' || s.Name === 'Свод');
        const doors = geom?.surfaces?.find(s => s.name === 'Дверцы' || s.Name === 'Дверцы') || geom?.Surfaces?.find(s => s.name === 'Дверцы' || s.Name === 'Дверцы');

        valuesToSet = {
          dryMass: mat.dryMass !== undefined ? mat.dryMass : mat.DryMass,
          initialMoisture: mat.initialMoisture !== undefined ? mat.initialMoisture : mat.InitialMoisture,
          finalMoisture: mat.finalMoisture !== undefined ? mat.finalMoisture : mat.FinalMoisture,
          initialTemp: mat.initialTemp !== undefined ? mat.initialTemp : mat.InitialTemp,
          finalTemp: mat.finalTemp !== undefined ? mat.finalTemp : mat.FinalTemp,
          heatCapacity: mat.heatCapacity !== undefined ? mat.heatCapacity : mat.HeatCapacity,

          electricPower: el.electricPower !== undefined ? el.electricPower : el.ElectricPower,
          efficiencyHEAT: el.efficiencyHEAT !== undefined ? el.efficiencyHEAT : el.EfficiencyHEAT,

          airFlowRate: vent.airFlowRate !== undefined ? vent.airFlowRate : vent.AirFlowRate,
          inletAirTemp: vent.inletAirTemp !== undefined ? vent.inletAirTemp : vent.InletAirTemp,
          outletAirTemp: vent.outletAirTemp !== undefined ? vent.outletAirTemp : vent.OutletAirTemp,
          airHeatCapacity: vent.airHeatCapacity !== undefined ? vent.airHeatCapacity : vent.AirHeatCapacity,

          wallsArea: walls ? (walls.area !== undefined ? walls.area : walls.Area) : 20,
          wallsHtc: walls ? (walls.heatTransferCoefficient !== undefined ? walls.heatTransferCoefficient : walls.HeatTransferCoefficient) : 8.5,
          wallsTempDiff: walls ? (walls.tempDifference !== undefined ? walls.tempDifference : walls.TempDifference) : 40,

          vaultArea: vault ? (vault.area !== undefined ? vault.area : vault.Area) : 15,
          vaultHtc: vault ? (vault.heatTransferCoefficient !== undefined ? vault.heatTransferCoefficient : vault.HeatTransferCoefficient) : 9.0,
          vaultTempDiff: vault ? (vault.tempDifference !== undefined ? vault.tempDifference : vault.TempDifference) : 35,

          doorsArea: doors ? (doors.area !== undefined ? doors.area : doors.Area) : 5,
          doorsHtc: doors ? (doors.heatTransferCoefficient !== undefined ? doors.heatTransferCoefficient : doors.HeatTransferCoefficient) : 10.0,
          doorsTempDiff: doors ? (doors.tempDifference !== undefined ? doors.tempDifference : doors.TempDifference) : 45,
        };
      } else {
        // Конвертация из устаревших свойств
        const wetFlow = initVals.wetMaterialMassFlowKgPerHour !== undefined ? initVals.wetMaterialMassFlowKgPerHour : initVals.WetMaterialMassFlowKgPerHour;
        const moistureIn = initVals.moistureInMassFraction !== undefined ? initVals.moistureInMassFraction : initVals.MoistureInMassFraction;
        const moistureOut = initVals.moistureOutMassFraction !== undefined ? initVals.moistureOutMassFraction : initVals.MoistureOutMassFraction;
        const heatLoss = initVals.heatLossFraction !== undefined ? initVals.heatLossFraction : initVals.HeatLossFraction;
        const elPower = initVals.electricPowerKw !== undefined ? initVals.electricPowerKw : initVals.ElectricPowerKw;

        const wIn = moistureIn > 1 ? moistureIn / 100 : moistureIn || 0.1;
        const wOut = moistureOut > 1 ? moistureOut / 100 : moistureOut || 0.02;
        const dryMass = (wetFlow || 1000) * (1 - wIn);

        valuesToSet = {
          ...defaultValues,
          dryMass: Math.round(dryMass),
          initialMoisture: wIn * 100,
          finalMoisture: wOut * 100,
          initialTemp: initVals.materialTempInC !== undefined ? initVals.materialTempInC : (initVals.MaterialTempInC || 15),
          finalTemp: initVals.materialTempOutC !== undefined ? initVals.materialTempOutC : (initVals.MaterialTempOutC || 90),
          electricPower: elPower || 100,
          efficiencyHEAT: 1 - (heatLoss > 1 ? heatLoss / 100 : heatLoss || 0.10)
        };
      }

      form.setFieldsValue({
        ...valuesToSet,
        variantName: location.state.name,
        variantComment: location.state.comment
      });

      if (location.state.autoCalculate) {
        // Очищаем авто-расчет из стейта во избежание бесконечных циклов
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
            const inputDataForApi = mapFormToApi(valuesToSet);
            const data = await calculateElectric(inputDataForApi);
            setLastInput(inputDataForApi);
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

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const allFormValues = {
        ...defaultValues,
        ...form.getFieldsValue(true)
      };

      console.log('Submitted values (all):', allFormValues);
      messageApi.success('Данные отправлены на расчёт!');

      const { variantName, variantComment } = allFormValues;
      const calculationInput = mapFormToApi(allFormValues);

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
            calculationType: 3, // 3 = ElectricKiln
            comment: variantComment || '',
            inputJson: JSON.stringify(calculationInput)
          });
          messageApi.success('Вариант расчёта успешно сохранён!');
        }
      } catch (dbErr) {
        console.error('Error saving/updating dataset:', dbErr);
        messageApi.warning('Расчет выполнен, но не удалось сохранить изменения в базу данных.');
      }

      const data = await calculateElectric(calculationInput);
      setLastInput(calculationInput);
      setResults(data);
    } catch (err) {
      console.error('Calculation error:', err);
      messageApi.error('Ошибка при отправке данных на расчёт.');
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
      forceRender: true,
      label: (
        <span>
          <ExperimentOutlined /> Материал
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Характеристики высушиваемого материала: массы сухого вещества, влажность, температура и теплоемкость.
          </Text>
          {renderFieldsGrid(materialFields, form)}
        </div>
      ),
    },
    {
      key: 'electric',
      forceRender: true,
      label: (
        <span>
          <ThunderboltOutlined /> Электроэнергия
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Параметры электропотребления: мощность ТЭНов и тепловой КПД нагревателей.
          </Text>
          {renderFieldsGrid(electricalFields, form)}
        </div>
      ),
    },
    {
      key: 'ventilation',
      forceRender: true,
      label: (
        <span>
          <SendOutlined /> Вентиляция
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Режимы вентиляции рабочего пространства для удаления испаряющейся влаги.
          </Text>
          {renderFieldsGrid(ventilationFields, form)}
        </div>
      ),
    },
    {
      key: 'geometry',
      forceRender: true,
      label: (
        <span>
          <SlidersOutlined /> Геометрия и теплопотери
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Площади поверхностей печи, перепады температур и теплопроводность для расчета потерь в среду.
          </Text>
          <Title level={5} style={{ marginTop: 0, marginBottom: 12 }}>Теплопотери через стены</Title>
          {renderFieldsGrid(wallsFields, form)}
          <Divider style={{ margin: '16px 0' }} />
          <Title level={5} style={{ marginTop: 0, marginBottom: 12 }}>Теплопотери через свод</Title>
          {renderFieldsGrid(vaultFields, form)}
          <Divider style={{ margin: '16px 0' }} />
          <Title level={5} style={{ marginTop: 0, marginBottom: 12 }}>Теплопотери через дверцы</Title>
          {renderFieldsGrid(doorsFields, form)}
        </div>
      ),
    },
  ];

  /* If results are loaded, show ElectricResultsView */
  if (results) {
    return (
      <div className="electric-furnace-page">
        {contextHolder}

        {/* Page Header */}
        <div className="page-header animate-fade-in-up">
          <div className="page-header-icon electric-icon">
            <ThunderboltOutlined />
          </div>
          <div>
            <Title level={3} style={{ margin: 0 }}>
              Электрическая сушильная печь
            </Title>
            <Text type="secondary">Расчёт теплового баланса · Результаты</Text>
          </div>
          <Tag color="volcano" className="page-header-tag">Расчёт выполнен</Tag>
        </div>

        <ElectricResultsView data={results} inputData={lastInput} onBack={() => setResults(null)} />
      </div>
    );
  }

  return (
    <div className="electric-furnace-page">
      {contextHolder}

      {/* Page Header */}
      <div className="page-header animate-fade-in-up">
        <div className="page-header-icon">
          <SlidersOutlined />
        </div>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            Электрическая сушильная печь
          </Title>
          <Text type="secondary">Расчёт теплового баланса · Ввод исходных данных</Text>
        </div>
        <Tag color="success" className="page-header-tag">21 параметр</Tag>
      </div>

      {/* Form */}
      <Card className="form-card animate-fade-in-up delay-1">
        <Form
          form={form}
          layout="vertical"
          initialValues={defaultValues}
          preserve={true}
          onFinish={handleSubmit}
          scrollToFirstError
          requiredMark="optional"
          id="electric-furnace-form"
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
