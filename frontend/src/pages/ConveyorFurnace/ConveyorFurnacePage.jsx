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
  ColumnWidthOutlined,
  DashboardOutlined,
} from '@ant-design/icons';
import './ConveyorFurnacePage.css';

const { Title, Text } = Typography;

/* ===== Default values for detailed conveyor dryer calculations ===== */
const defaultValues = {
  // Материал
  dryMass: 1200,
  initialMoisture: 10,
  finalMoisture: 2,
  initialTemp: 15,
  finalTemp: 85,
  heatCapacity: 1.3,

  // Транспорт конвейера
  transportMass: 600,
  transportHeatCapacity: 0.50,
  transportInitialTemp: 20,
  transportFinalTemp: 70,

  // Параметры горения
  lowerHeatValue: 37200,
  airExcessRatio: 1.25,
  airTemp: 20,
  exhaustGasTemp: 130,

  // Геометрия свода
  vaultArea: 20,
  vaultHtc: 8.5,
  vaultTempDiff: 40,

  // Геометрия стен
  wallsArea: 35,
  wallsHtc: 9.0,
  wallsTempDiff: 35,

  // Геометрия пода
  bottomArea: 20,
  bottomHtc: 5.0,
  bottomTempDiff: 20,
};

/* ===== Field definitions per tab ===== */
const materialFields = [
  { name: 'dryMass', label: 'Масса сухого материала', unit: 'кг/ч', symbol: 'Gс.м', min: 0.1, max: 1000000 },
  { name: 'initialMoisture', label: 'Начальная влажность материала', unit: '%', symbol: 'W₁нач', min: 0, max: 99.9, step: 0.1 },
  { name: 'finalMoisture', label: 'Конечная влажность материала', unit: '%', symbol: 'W₂кон', min: 0, max: 99.9, step: 0.1 },
  { name: 'initialTemp', label: 'Температура на входе', unit: '°С', symbol: 't₁', min: -50, max: 1000 },
  { name: 'finalTemp', label: 'Температура на выходе', unit: '°С', symbol: 't₂', min: -50, max: 1000 },
  { name: 'heatCapacity', label: 'Удельная теплоемкость сухого материала', unit: 'кДж/(кг·°С)', symbol: 'cм', min: 0.01, max: 50, step: 0.01 },
];

const transportFields = [
  { name: 'transportMass', label: 'Масса транспортера/тележек', unit: 'кг/ч', symbol: 'Gтр', min: 0, max: 1000000 },
  { name: 'transportHeatCapacity', label: 'Теплоемкость материала конвейера', unit: 'кДж/(кг·°С)', symbol: 'cст', min: 0.01, max: 50, step: 0.01 },
  { name: 'transportInitialTemp', label: 'Температура на входе в печь', unit: '°С', symbol: 'tвх.тр', min: -50, max: 1000 },
  { name: 'transportFinalTemp', label: 'Температура на выходе из печи', unit: '°С', symbol: 'tвых.тр', min: -50, max: 1000 },
];

const fuelFields = [
  { name: 'lowerHeatValue', label: 'Низшая теплота сгорания топлива', unit: 'кДж/м³', symbol: 'Qнр', min: 0.1, max: 1000000 },
  { name: 'airExcessRatio', label: 'Коэффициент избытка воздуха', unit: '', symbol: 'α', min: 0.1, max: 10, step: 0.01 },
  { name: 'airTemp', label: 'Температура дутьевого воздуха', unit: '°С', symbol: 'tв', min: -50, max: 1000 },
  { name: 'exhaustGasTemp', label: 'Температура уходящих газов', unit: '°С', symbol: 'tух', min: 0, max: 2000 },
];

const geometryVaultFields = [
  { name: 'vaultArea', label: 'Площадь свода', unit: 'м²', symbol: 'Fсвод', min: 0.1, max: 1000 },
  { name: 'vaultHtc', label: 'Коэф. теплоотдачи свода', unit: 'Вт/(м²·°С)', symbol: 'αсвод', min: 0.1, max: 100, step: 0.1 },
  { name: 'vaultTempDiff', label: 'Разность температур свода', unit: '°С', symbol: 'Δtсвод', min: 0.1, max: 1000, step: 0.1 },
];

const geometryWallsFields = [
  { name: 'wallsArea', label: 'Площадь стен', unit: 'м²', symbol: 'Fст', min: 0.1, max: 1000 },
  { name: 'wallsHtc', label: 'Коэф. теплоотдачи стен', unit: 'Вт/(м²·°С)', symbol: 'αст', min: 0.1, max: 100, step: 0.1 },
  { name: 'wallsTempDiff', label: 'Разность температур стен', unit: '°С', symbol: 'Δtст', min: 0.1, max: 1000, step: 0.1 },
];

const geometryBottomFields = [
  { name: 'bottomArea', label: 'Площадь пода', unit: 'м²', symbol: 'Fпод', min: 0.1, max: 1000 },
  { name: 'bottomHtc', label: 'Коэф. теплоотдачи пода', unit: 'Вт/(м²·°С)', symbol: 'αпод', min: 0.1, max: 100, step: 0.1 },
  { name: 'bottomTempDiff', label: 'Разность температур пода', unit: '°С', symbol: 'Δtпод', min: 0.1, max: 1000, step: 0.1 },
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
export default function ConveyorFurnacePage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [lastInput, setLastInput] = useState(null);
  const [messageApi, contextHolder] = message.useMessage();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.state?.initialValues) {
      const initVals = location.state.initialValues;
      let valuesToSet = { ...defaultValues };

      if (initVals.materialParameters || initVals.MaterialParameters) {
        // Detailed mode
        const mat = initVals.materialParameters || initVals.MaterialParameters;
        const tr = initVals.transportParameters || initVals.TransportParameters;
        const comb = initVals.combustionParameters || initVals.CombustionParameters;
        const geom = initVals.geometryParameters || initVals.GeometryParameters;

        const vault = geom.surfaces?.find(s => s.name === 'Свод' || s.Name === 'Свод') || geom.Surfaces?.find(s => s.name === 'Свод' || s.Name === 'Свод');
        const walls = geom.surfaces?.find(s => s.name === 'Стены' || s.Name === 'Стены') || geom.Surfaces?.find(s => s.name === 'Стены' || s.Name === 'Стены');
        const bottom = geom.surfaces?.find(s => s.name === 'Под' || s.Name === 'Под') || geom.Surfaces?.find(s => s.name === 'Под' || s.Name === 'Под');

        valuesToSet = {
          dryMass: mat.dryMass !== undefined ? mat.dryMass : mat.DryMass,
          initialMoisture: mat.initialMoisture !== undefined ? mat.initialMoisture : mat.InitialMoisture,
          finalMoisture: mat.finalMoisture !== undefined ? mat.finalMoisture : mat.FinalMoisture,
          initialTemp: mat.initialTemp !== undefined ? mat.initialTemp : mat.InitialTemp,
          finalTemp: mat.finalTemp !== undefined ? mat.finalTemp : mat.FinalTemp,
          heatCapacity: mat.heatCapacity !== undefined ? mat.heatCapacity : mat.HeatCapacity,

          transportMass: tr.transportMass !== undefined ? tr.transportMass : tr.TransportMass,
          transportHeatCapacity: tr.transportHeatCapacity !== undefined ? tr.transportHeatCapacity : tr.TransportHeatCapacity,
          transportInitialTemp: tr.transportInitialTemp !== undefined ? tr.transportInitialTemp : tr.TransportInitialTemp,
          transportFinalTemp: tr.transportFinalTemp !== undefined ? tr.transportFinalTemp : tr.TransportFinalTemp,

          lowerHeatValue: comb.lowerHeatValue !== undefined ? comb.lowerHeatValue : comb.LowerHeatValue,
          airExcessRatio: comb.airExcessRatio !== undefined ? comb.airExcessRatio : comb.AirExcessRatio,
          airTemp: comb.airTemp !== undefined ? comb.airTemp : comb.AirTemp,
          exhaustGasTemp: comb.exhaustGasTemp !== undefined ? comb.exhaustGasTemp : comb.ExhaustGasTemp,

          vaultArea: vault ? (vault.area !== undefined ? vault.area : vault.Area) : 20,
          vaultHtc: vault ? (vault.heatTransferCoefficient !== undefined ? vault.heatTransferCoefficient : vault.HeatTransferCoefficient) : 8.5,
          vaultTempDiff: vault ? (vault.tempDifference !== undefined ? vault.tempDifference : vault.TempDifference) : 40,

          wallsArea: walls ? (walls.area !== undefined ? walls.area : walls.Area) : 35,
          wallsHtc: walls ? (walls.heatTransferCoefficient !== undefined ? walls.heatTransferCoefficient : walls.HeatTransferCoefficient) : 9.0,
          wallsTempDiff: walls ? (walls.tempDifference !== undefined ? walls.tempDifference : walls.TempDifference) : 35,

          bottomArea: bottom ? (bottom.area !== undefined ? bottom.area : bottom.Area) : 20,
          bottomHtc: bottom ? (bottom.heatTransferCoefficient !== undefined ? bottom.heatTransferCoefficient : bottom.HeatTransferCoefficient) : 5.0,
          bottomTempDiff: bottom ? (bottom.tempDifference !== undefined ? bottom.tempDifference : bottom.TempDifference) : 20,
        };
      } else {
        // Convert from legacy properties
        const wetFlow = initVals.wetMaterialMassFlowKgPerHour !== undefined ? initVals.wetMaterialMassFlowKgPerHour : initVals.WetMaterialMassFlowKgPerHour;
        const moistureIn = initVals.moistureInMassFraction !== undefined ? initVals.moistureInMassFraction : initVals.MoistureInMassFraction;
        const moistureOut = initVals.moistureOutMassFraction !== undefined ? initVals.moistureOutMassFraction : initVals.MoistureOutMassFraction;

        const wIn = moistureIn > 1 ? moistureIn / 100 : moistureIn || 0.1;
        const wOut = moistureOut > 1 ? moistureOut / 100 : moistureOut || 0.02;
        const dryMass = (wetFlow || 1000) * (1 - wIn);

        valuesToSet = {
          ...defaultValues,
          dryMass: Math.round(dryMass),
          initialMoisture: wIn * 100,
          finalMoisture: wOut * 100,
          initialTemp: initVals.materialTempInC !== undefined ? initVals.materialTempInC : (initVals.MaterialTempInC || 15),
          finalTemp: initVals.materialTempOutC !== undefined ? initVals.materialTempOutC : (initVals.MaterialTempOutC || 85),
          lowerHeatValue: initVals.fuelLowerHeatingValueKJPerKg !== undefined ? initVals.fuelLowerHeatingValueKJPerKg : (initVals.FuelLowerHeatingValueKJPerKg || 37200),
        };
      }

      form.setFieldsValue({
        ...valuesToSet,
        variantName: location.state.name,
        variantComment: location.state.comment
      });

      if (location.state.autoCalculate) {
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
            const calculationInput = {
              materialParameters: {
                dryMass: valuesToSet.dryMass,
                initialMoisture: valuesToSet.initialMoisture,
                finalMoisture: valuesToSet.finalMoisture,
                initialTemp: valuesToSet.initialTemp,
                finalTemp: valuesToSet.finalTemp,
                heatCapacity: valuesToSet.heatCapacity,
              },
              transportParameters: {
                transportMass: valuesToSet.transportMass,
                transportHeatCapacity: valuesToSet.transportHeatCapacity,
                transportInitialTemp: valuesToSet.transportInitialTemp,
                transportFinalTemp: valuesToSet.transportFinalTemp,
              },
              combustionParameters: {
                lowerHeatValue: valuesToSet.lowerHeatValue,
                airExcessRatio: valuesToSet.airExcessRatio,
                airTemp: valuesToSet.airTemp,
                exhaustGasTemp: valuesToSet.exhaustGasTemp,
              },
              geometryParameters: {
                surfaces: [
                  { name: 'Свод', area: valuesToSet.vaultArea, heatTransferCoefficient: valuesToSet.vaultHtc, tempDifference: valuesToSet.vaultTempDiff },
                  { name: 'Стены', area: valuesToSet.wallsArea, heatTransferCoefficient: valuesToSet.wallsHtc, tempDifference: valuesToSet.wallsTempDiff },
                  { name: 'Под', area: valuesToSet.bottomArea, heatTransferCoefficient: valuesToSet.bottomHtc, tempDifference: valuesToSet.bottomTempDiff },
                ]
              }
            };
            const data = await calculateConveyor(calculationInput);
            setLastInput(calculationInput);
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
  }, [location.state, location.pathname, form, navigate, messageApi]);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const allFormValues = {
        ...defaultValues,
        ...form.getFieldsValue(true)
      };

      const { variantName, variantComment } = allFormValues;

      const calculationInput = {
        materialParameters: {
          dryMass: allFormValues.dryMass,
          initialMoisture: allFormValues.initialMoisture,
          finalMoisture: allFormValues.finalMoisture,
          initialTemp: allFormValues.initialTemp,
          finalTemp: allFormValues.finalTemp,
          heatCapacity: allFormValues.heatCapacity,
        },
        transportParameters: {
          transportMass: allFormValues.transportMass,
          transportHeatCapacity: allFormValues.transportHeatCapacity,
          transportInitialTemp: allFormValues.transportInitialTemp,
          transportFinalTemp: allFormValues.transportFinalTemp,
        },
        combustionParameters: {
          lowerHeatValue: allFormValues.lowerHeatValue,
          airExcessRatio: allFormValues.airExcessRatio,
          airTemp: allFormValues.airTemp,
          exhaustGasTemp: allFormValues.exhaustGasTemp,
        },
        geometryParameters: {
          surfaces: [
            { name: 'Свод', area: allFormValues.vaultArea, heatTransferCoefficient: allFormValues.vaultHtc, tempDifference: allFormValues.vaultTempDiff },
            { name: 'Стены', area: allFormValues.wallsArea, heatTransferCoefficient: allFormValues.wallsHtc, tempDifference: allFormValues.wallsTempDiff },
            { name: 'Под', area: allFormValues.bottomArea, heatTransferCoefficient: allFormValues.bottomHtc, tempDifference: allFormValues.bottomTempDiff },
          ]
        }
      };

      messageApi.success('Данные отправлены на расчёт!');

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
      setLastInput(calculationInput);
      setResults(data);
    } catch (err) {
      console.error('Error sending conveyor calculation:', err);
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
      forceRender: true,
      label: (
        <span>
          <ExperimentOutlined /> Материал
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Характеристики высушиваемого материала: производительность по сухому, влажность на входе/выходе, температуры и теплоемкость.
          </Text>
          {renderFieldsGrid(materialFields, form)}
        </div>
      ),
    },
    {
      key: 'transport',
      forceRender: true,
      label: (
        <span>
          <DashboardOutlined /> Транспорт конвейера
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Параметры элементов транспортного механизма конвейерной ленты/тележек, нагреваемых и остывающих при циркуляции.
          </Text>
          {renderFieldsGrid(transportFields, form)}
        </div>
      ),
    },
    {
      key: 'combustion',
      forceRender: true,
      label: (
        <span>
          <FireOutlined /> Топливо и горение
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Параметры рабочего топлива (природного газа), коэффициенты избытка воздуха и температурные характеристики.
          </Text>
          {renderFieldsGrid(fuelFields, form)}
        </div>
      ),
    },
    {
      key: 'geometry',
      forceRender: true,
      label: (
        <span>
          <ColumnWidthOutlined /> Геометрия и теплопотери
        </span>
      ),
      children: (
        <div className="tab-content">
          <Text type="secondary" className="tab-description">
            Конструкционные геометрические размеры теплоотдающих поверхностей футеровки печи (свод, стены, под).
          </Text>
          <Title level={5} style={{ marginTop: 10, marginBottom: 15 }}>Свод печи</Title>
          {renderFieldsGrid(geometryVaultFields, form)}
          <Divider style={{ margin: '15px 0' }} />
          <Title level={5} style={{ marginBottom: 15 }}>Стены печи</Title>
          {renderFieldsGrid(geometryWallsFields, form)}
          <Divider style={{ margin: '15px 0' }} />
          <Title level={5} style={{ marginBottom: 15 }}>Под печи (нижняя часть)</Title>
          {renderFieldsGrid(geometryBottomFields, form)}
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

        <ConveyorResultsView data={results} inputData={lastInput} onBack={() => setResults(null)} />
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
        <Tag color="success" className="page-header-tag">23 параметра</Tag>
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
