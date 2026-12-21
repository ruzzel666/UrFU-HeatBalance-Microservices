import { useState, useMemo, useCallback } from 'react';
import {
  Typography,
  Card,
  Steps,
  Button,
  Space,
  Tag,
  Input,
  InputNumber,
  Radio,
  Row,
  Col,
  Alert,
  Tabs,
  Table,
  Descriptions,
  Popconfirm,
  Spin,
  Result,
  message,
  Divider,
} from 'antd';
import {
  DeploymentUnitOutlined,
  FireOutlined,
  SlidersOutlined,
  ThunderboltOutlined,
  ExperimentOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined,
  RocketOutlined,
  HistoryOutlined,
  FileExcelOutlined,
  PrinterOutlined,
  ReloadOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  CalculatorOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getExpertMetadata,
  getExpertExample,
  createConsultation,
  evaluateExpert,
  getConsultations,
  getConsultationById,
  deleteConsultation,
} from '../../api/expertApi';
import QUERY_KEYS from '../../api/queryKeys';
import ExpertGoalTreeGraph from './components/ExpertGoalTreeGraph';
import { exportExpertConsultationToExcel } from './utils/expertReportExport';
import './ExpertSystemPage.css';

const { Title, Text, Paragraph } = Typography;

const DEFAULT_INPUTS = {
  unitName: 'Камерная сушильная печь СБК-Рециркул',
  furnaceKey: 'chamber',
  energyCarrier: 'Природный газ',
  level2Answer: 'Да',
  level3Answer: 'Да',
  tareAndLining: 'Тяжёлая тара/тележка + кирпичная кладка',
  feedstockState: 'Цеховая температура (0..25 °C)',
  w1Start: 8.0,
  w2End: 2.0,
  t2Exhaust: 230.0,
  alpha: 1.15,
  deltaAlpha: 0.3,
  materialTempStart: 15.0,
};

const FURNACE_ICON = {
  chamber: <FireOutlined style={{ fontSize: 22 }} />,
  conveyor: <SlidersOutlined style={{ fontSize: 22 }} />,
  electric: <ThunderboltOutlined style={{ fontSize: 22 }} />,
  drum: <ExperimentOutlined style={{ fontSize: 22 }} />,
};

function computeNode2Code(furnaceKey, energyCarrier) {
  const isIndirect = energyCarrier === 'Электрообогрев' || energyCarrier === 'Парокалориферный нагрев';
  const isHotGas = energyCarrier === 'Горячие отходящие газы';

  if (furnaceKey === 'chamber') return isIndirect ? '12' : '11';
  if (furnaceKey === 'conveyor') return (isHotGas || energyCarrier === 'Парокалориферный нагрев') ? '22' : '21';
  if (furnaceKey === 'electric') return isHotGas ? '32' : '31';
  if (furnaceKey === 'drum') return isHotGas ? '42' : '41';
  return '11';
}

export default function ExpertSystemPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [messageApi, contextHolder] = message.useMessage();

  const [activeMainTab, setActiveMainTab] = useState('wizard');
  const [currentStep, setCurrentStep] = useState(0); // 0..6 (Шаги 1..7)
  const [inputs, setInputs] = useState(DEFAULT_INPUTS);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: metadata, isLoading: metaLoading } = useQuery({
    queryKey: QUERY_KEYS.expert.metadata,
    queryFn: getExpertMetadata,
    staleTime: 5 * 60 * 1000,
  });

  const { data: history = [], isLoading: historyLoading } = useQuery({
    queryKey: QUERY_KEYS.expert.consultations(false),
    queryFn: () => getConsultations(false),
    enabled: activeMainTab === 'history',
  });

  const deleteMutation = useMutation({
    mutationFn: deleteConsultation,
    onSuccess: () => {
      messageApi.success('Запись консультации удалена');
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.expert.consultations(false) });
    },
    onError: () => messageApi.error('Не удалось удалить консультацию'),
  });

  const selectedFurnaceOption = useMemo(() => {
    const list = metadata?.furnaceTypes || [];
    return list.find((f) => f.furnaceKey === inputs.furnaceKey) || list[0] || null;
  }, [metadata, inputs.furnaceKey]);

  const currentNode2Code = useMemo(
    () => computeNode2Code(inputs.furnaceKey, inputs.energyCarrier),
    [inputs.furnaceKey, inputs.energyCarrier]
  );

  const level2Question = useMemo(() => {
    const qs = metadata?.questions || [];
    return qs.find((q) => q.level === 2 && q.node2Filter === currentNode2Code) || null;
  }, [metadata, currentNode2Code]);

  const level3Question = useMemo(() => {
    const qs = metadata?.questions || [];
    return (
      qs.find((q) => q.level === 3 && q.furnaceKey === inputs.furnaceKey && q.node2Filter === currentNode2Code) ||
      qs.find((q) => q.level === 3 && q.furnaceKey === inputs.furnaceKey && !q.node2Filter) ||
      null
    );
  }, [metadata, inputs.furnaceKey, currentNode2Code]);

  const handleFurnaceChange = useCallback(
    (furnaceKey) => {
      const opt = metadata?.furnaceTypes?.find((f) => f.furnaceKey === furnaceKey);
      const validCarriers = opt?.energyCarriers || ['Природный газ'];
      setInputs((prev) => ({
        ...prev,
        furnaceKey,
        energyCarrier: validCarriers.includes(prev.energyCarrier) ? prev.energyCarrier : validCarriers[0],
      }));
    },
    [metadata]
  );

  const handleLoadBenchmarkExample = async () => {
    setSubmitting(true);
    try {
      const data = await getExpertExample();
      if (data?.inputs && data?.result) {
        setInputs(data.inputs);
        setResult(data.result);
        setActiveMainTab('wizard');
        setCurrentStep(6);
        messageApi.success('Загружен эталонный пример ТИМ УрФУ (Профиль 101)');
      }
    } catch {
      messageApi.error('Не удалось загрузить эталонный пример.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetWizard = () => {
    setInputs(DEFAULT_INPUTS);
    setResult(null);
    setCurrentStep(0);
    setActiveMainTab('wizard');
  };

  const handleSynthesizeAndSave = async () => {
    setSubmitting(true);
    try {
      const saved = await createConsultation(inputs);
      setResult(saved.result);
      setCurrentStep(6);
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.expert.consultations(false) });
      messageApi.success(`Синтезирован ${saved.result.resolvedProfileName} и сохранён в историю`);
    } catch (err) {
      console.error('Consultation save failed, trying stateless evaluate fallback:', err);
      try {
        const evaluated = await evaluateExpert(inputs);
        setResult(evaluated);
        setCurrentStep(6);
        messageApi.warning('Вывод выполнен, но не удалось сохранить в историю.');
      } catch {
        messageApi.error('Ошибка обращения к сервису экспертной системы.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenSavedConsultation = async (id) => {
    setSubmitting(true);
    try {
      const detail = await getConsultationById(id);
      if (detail?.inputs && detail?.result) {
        setInputs(detail.inputs);
        setResult(detail.result);
        setActiveMainTab('wizard');
        setCurrentStep(6);
      }
    } catch {
      messageApi.error('Не удалось загрузить детали консультации.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNavigateToCalculator = (overrideResult = null) => {
    const target = overrideResult || result;
    if (!target?.calculatorPrefill) return;
    const prefill = target.calculatorPrefill;

    navigate(prefill.route || target.calculatorRoute, {
      state: {
        name: prefill.name,
        comment: prefill.comment,
        initialValues: prefill.initialValues,
        expertProfile: {
          code: target.resolvedProfileCode,
          name: target.resolvedProfileName,
          incomingEquation: target.synthesizedIncomingEquation,
          outgoingEquation: target.synthesizedOutgoingEquation,
          efficiencyFormula: target.efficiencyFormula,
          verificationStatus: target.verificationStatus,
          activeArticles: (target.articleMatrix || [])
            .filter((a) => a.isIncluded)
            .map((a) => a.indexLabel),
        },
      },
    });
  };

  const step6Warnings = useMemo(() => {
    const list = [];
    if (inputs.w1Start <= inputs.w2End) {
      list.push({ type: 'error', text: 'D01 (Узел 900): Начальная влажность W1нач должна быть строго больше конечной W2кон.' });
    }
    if (inputs.t2Exhaust <= 100) {
      list.push({ type: 'warning', text: 'D02 (Узел 901): Температура уходящих газов t2 <= 100 °C — риск конденсации влаги в газоходах.' });
    }
    if (inputs.energyCarrier !== 'Электрообогрев' && inputs.energyCarrier !== 'Парокалориферный нагрев' && inputs.alpha < 1.05) {
      list.push({ type: 'warning', text: 'D03 (Узел 902): Коэффициент расхода воздуха α < 1.05 — риск химического недожога Q3.' });
    }
    if (inputs.energyCarrier !== 'Электрообогрев' && inputs.energyCarrier !== 'Парокалориферный нагрев' && inputs.deltaAlpha >= 0.85) {
      list.push({ type: 'error', text: 'D04 (Узел 903): Доля рециркуляции Δα >= 0.85 — возможен срыв факела в топке.' });
    }
    const isFrozen = (inputs.feedstockState || '').startsWith('Мёрзлое');
    if (isFrozen && inputs.materialTempStart >= 0) {
      list.push({ type: 'warning', text: 'D05 (Узел 904): Выбрано мёрзлое сырьё, но задана tм.нач >= 0 °C.' });
    } else if (!isFrozen && inputs.materialTempStart < 0) {
      list.push({ type: 'warning', text: 'D05 (Узел 904): При tм.нач < 0 °C рекомендуется режим «Мёрзлое сырьё (+Q_лед)» на Шаге 5.' });
    }
    return list;
  }, [inputs]);

  const stepItems = [
    { title: 'Класс печи', content: 'Ур. 0 (Узел 0)' },
    { title: 'Энергоноситель', content: 'Ур. 1 (10–40)' },
    { title: 'Аэродинамика', content: 'Ур. 2 (11–42)' },
    { title: 'Топка / Рекуп.', content: 'Ур. 3 (51–84)' },
    { title: 'Тара и сырьё', content: 'Ур. 4–5' },
    { title: 'Параметры', content: 'Ур. 6 (900–904)' },
    { title: 'Отчёт ЭС', content: 'Узел 999' },
  ];

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <div>
            <Title level={4}>Шаг 1 (Уровень 0): Идентификация и класс сушильного агрегата</Title>
            <Paragraph type="secondary">
              Укажите наименование проектируемой или диагностируемой установки и выберите один из четырёх классов сушильных печей.
            </Paragraph>

            <div style={{ maxWidth: 540, marginBottom: 20 }}>
              <Text strong>Наименование печи / установки:</Text>
              <Input
                size="large"
                maxLength={256}
                style={{ marginTop: 6 }}
                value={inputs.unitName}
                onChange={(e) => setInputs((p) => ({ ...p, unitName: e.target.value }))}
                placeholder="Например: Камерная сушильная печь СБК-Рециркул"
              />
            </div>

            <Text strong>Класс сушильного агрегата (Узел 0):</Text>
            <div className="expert-furnace-grid">
              {(metadata?.furnaceTypes || []).map((f) => {
                const isSelected = inputs.furnaceKey === f.furnaceKey;
                return (
                  <Card
                    key={f.furnaceKey}
                    className={`expert-choice-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleFurnaceChange(f.furnaceKey)}
                    size="small"
                  >
                    <Space orientation="vertical" size={6} style={{ width: '100%' }}>
                      <Space align="center">
                        {FURNACE_ICON[f.furnaceKey]}
                        <Text strong style={{ fontSize: 15 }}>{f.title}</Text>
                      </Space>
                      <Text type="secondary" style={{ fontSize: 12.5 }}>{f.subtitle}</Text>
                      {isSelected && <Tag color="orange">Выбран</Tag>}
                    </Space>
                  </Card>
                );
              })}
            </div>
          </div>
        );

      case 1: {
        const carriers = selectedFurnaceOption?.energyCarriers || ['Природный газ'];
        return (
          <div>
            <Title level={4}>Шаг 2 (Уровень 1): Первичный энергоноситель и схема подвода тепла</Title>
            <Paragraph type="secondary">
              Выбран класс: <Tag color="blue">{selectedFurnaceOption?.title}</Tag>. От энергоносителя зависит переход в узел аэродинамики и состав приходных статей (Q_х.т или Q_эл / Q_кал).
            </Paragraph>
            <Radio.Group
              value={inputs.energyCarrier}
              onChange={(e) => setInputs((p) => ({ ...p, energyCarrier: e.target.value }))}
              style={{ width: '100%' }}
            >
              <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                {carriers.map((c) => (
                  <Card
                    key={c}
                    size="small"
                    className={`expert-choice-card ${inputs.energyCarrier === c ? 'selected' : ''}`}
                    onClick={() => setInputs((p) => ({ ...p, energyCarrier: c }))}
                  >
                    <Radio value={c}>
                      <Text strong>{c}</Text>
                    </Radio>
                  </Card>
                ))}
              </Space>
            </Radio.Group>
          </div>
        );
      }

      case 2:
        return (
          <div>
            <Title level={4}>Шаг 3 (Уровень 2, Узел {currentNode2Code}): Аэродинамика и конструктивная схема</Title>
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message={level2Question?.questionText || 'Применяется ли рециркуляция / специфическая конструктивная схема?'}
              description={level2Question?.helperText || 'Ответ определяет ветку графа на Уровне 2 и активацию статей Q_рец, Q_изл, Q_охл или Q_пыл.'}
            />
            <Radio.Group
              value={inputs.level2Answer}
              onChange={(e) => setInputs((p) => ({ ...p, level2Answer: e.target.value }))}
              size="large"
            >
              <Space orientation="vertical" size={12}>
                <Radio value="Да">
                  <Text strong>Да</Text> — особенность присутствует в конструкции печи
                </Radio>
                <Radio value="Нет">
                  <Text strong>Нет</Text> — отсутствует / не применяется
                </Radio>
              </Space>
            </Radio.Group>
          </div>
        );

      case 3:
        return (
          <div>
            <Title level={4}>Шаг 4 (Уровень 3): Топочное устройство и утилизация тепла</Title>
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message={level3Question?.questionText || 'Имеется ли выносная топка смешения или рекуператор воздуха?'}
              description="Этот ответ синтезирует конкретный базовый Профиль теплового баланса из 24 моделей (коды 100–123)."
            />
            <Radio.Group
              value={inputs.level3Answer}
              onChange={(e) => setInputs((p) => ({ ...p, level3Answer: e.target.value }))}
              size="large"
            >
              <Space orientation="vertical" size={12}>
                <Radio value="Да">
                  <Text strong>Да</Text> — установлена выносная топка / рекуператор / тепловой насос
                </Radio>
                <Radio value="Нет">
                  <Text strong>Нет</Text> — встроенные горелки / ТЭНы без рекуперации
                </Radio>
              </Space>
            </Radio.Group>
          </div>
        );

      case 4: {
        const tareOpts = metadata?.tareAndLiningOptions || [
          'Тяжёлая тара/тележка + кирпичная кладка',
          'Лёгкая лента / сетка',
          'Бестарная сушка (насыпью/на поду)',
        ];
        const feedOpts = metadata?.feedstockStateOptions || [
          'Цеховая температура (0..25 °C)',
          'Горячий полуфабрикат (+Q_м.вх)',
          'Мёрзлое сырьё (< 0 °C, +Q_лед)',
        ];
        return (
          <div>
            <Title level={4}>Шаг 5 (Уровни 4–5): Транспортная тара, футеровка и состояние сырья</Title>
            <Row gutter={[20, 20]}>
              <Col xs={24} md={12}>
                <Card size="small" title="Уровень 4: Внутрикамерный транспорт (Q5п.р) и кладка (Q6)">
                  <Radio.Group
                    value={inputs.tareAndLining}
                    onChange={(e) => setInputs((p) => ({ ...p, tareAndLining: e.target.value }))}
                  >
                    <Space orientation="vertical" size={10}>
                      {tareOpts.map((opt) => (
                        <Radio key={opt} value={opt}>{opt}</Radio>
                      ))}
                    </Space>
                  </Radio.Group>
                </Card>
              </Col>
              <Col xs={24} md={12}>
                <Card size="small" title="Уровень 5: Термическое состояние влажного сырья на входе">
                  <Radio.Group
                    value={inputs.feedstockState}
                    onChange={(e) => setInputs((p) => ({ ...p, feedstockState: e.target.value }))}
                  >
                    <Space orientation="vertical" size={10}>
                      {feedOpts.map((opt) => (
                        <Radio key={opt} value={opt}>{opt}</Radio>
                      ))}
                    </Space>
                  </Radio.Group>
                </Card>
              </Col>
            </Row>
          </div>
        );
      }

      case 5:
        return (
          <div>
            <Title level={4}>Шаг 6 (Уровень 6, Узлы 900–904): Технологические параметры и верификация</Title>
            <Paragraph type="secondary">
              Введите параметры процесса сушки. Правила контроля `D01–D05` проверят термодинамическую допустимость и передадут параметры в калькулятор.
            </Paragraph>

            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12} md={8}>
                <Text strong>Начальная влажность W1нач, %</Text>
                <InputNumber
                  style={{ width: '100%', marginTop: 6 }}
                  min={0.1}
                  max={99.9}
                  step={0.5}
                  value={inputs.w1Start}
                  onChange={(v) => setInputs((p) => ({ ...p, w1Start: Number(v ?? 0) }))}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Text strong>Конечная влажность W2кон, %</Text>
                <InputNumber
                  style={{ width: '100%', marginTop: 6 }}
                  min={0}
                  max={99.5}
                  step={0.5}
                  value={inputs.w2End}
                  onChange={(v) => setInputs((p) => ({ ...p, w2End: Number(v ?? 0) }))}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Text strong>Температура уходящих газов t2, °C</Text>
                <InputNumber
                  style={{ width: '100%', marginTop: 6 }}
                  min={0}
                  max={1200}
                  step={5}
                  value={inputs.t2Exhaust}
                  onChange={(v) => setInputs((p) => ({ ...p, t2Exhaust: Number(v ?? 0) }))}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Text strong>Коэффициент расхода воздуха α</Text>
                <InputNumber
                  style={{ width: '100%', marginTop: 6 }}
                  min={0.5}
                  max={5}
                  step={0.05}
                  value={inputs.alpha}
                  onChange={(v) => setInputs((p) => ({ ...p, alpha: Number(v ?? 1) }))}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Text strong>Доля рециркуляции Δα</Text>
                <InputNumber
                  style={{ width: '100%', marginTop: 6 }}
                  min={0}
                  max={1}
                  step={0.05}
                  value={inputs.deltaAlpha}
                  onChange={(v) => setInputs((p) => ({ ...p, deltaAlpha: Number(v ?? 0) }))}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Text strong>Начальная температура сырья tм.нач, °C</Text>
                <InputNumber
                  style={{ width: '100%', marginTop: 6 }}
                  min={-50}
                  max={500}
                  step={1}
                  value={inputs.materialTempStart}
                  onChange={(v) => setInputs((p) => ({ ...p, materialTempStart: Number(v ?? 15) }))}
                />
              </Col>
            </Row>

            {step6Warnings.length > 0 && (
              <Space orientation="vertical" style={{ width: '100%', marginTop: 16 }}>
                {step6Warnings.map((w, idx) => (
                  <Alert key={idx} type={w.type} showIcon message={w.text} />
                ))}
              </Space>
            )}
          </div>
        );

      case 6:
        return renderFinalReport();

      default:
        return null;
    }
  };

  const renderFinalReport = () => {
    if (!result) {
      return (
        <Result
          status="info"
          title="Заключение ещё не сформировано"
          subTitle="Пройдите Шаги 1–6 или загрузите эталонный пример Профиля 101."
          extra={
            <Space>
              <Button onClick={() => setCurrentStep(0)}>К Шагу 1</Button>
              <Button type="primary" onClick={handleLoadBenchmarkExample}>Загрузить пример (Профиль 101)</Button>
            </Space>
          }
        />
      );
    }

    const verStatusColor = result.verificationStatus === 'ERROR' ? 'error' : result.verificationStatus === 'WARNING' ? 'warning' : 'success';
    const verIcon = result.verificationStatus === 'ERROR' ? <CloseCircleOutlined /> : result.verificationStatus === 'WARNING' ? <WarningOutlined /> : <CheckCircleOutlined />;

    const articleColumns = [
      { title: '№', dataIndex: 'sortOrder', width: 52, align: 'center' },
      { title: 'Индекс ТИМ / ЭС', dataIndex: 'indexLabel', width: 200, render: (v) => <Text strong>{v}</Text> },
      { title: 'Категория', dataIndex: 'category', width: 150, render: (v) => <Tag>{v}</Tag> },
      { title: 'Статья теплового баланса', dataIndex: 'nameAndPhysics' },
      {
        title: 'Статус',
        dataIndex: 'statusLabel',
        width: 210,
        render: (v, rec) => (
          <Tag color={rec.isIncluded ? 'green' : 'default'} icon={rec.isIncluded ? <CheckCircleOutlined /> : undefined}>
            {v}
          </Tag>
        ),
      },
      { title: 'Основание (Правило БЗ)', dataIndex: 'ruleReason', width: 280 },
    ];

    const catalogColumns = [
      { title: 'Код', dataIndex: 'code', width: 70 },
      { title: 'Марка агрегата', dataIndex: 'brandName', width: 230, render: (v) => <Text strong>{v}</Text> },
      { title: 'Класс', dataIndex: 'furnaceTypeName', width: 150 },
      { title: 'Произв., т/ч', dataIndex: 'capacityTph', width: 105, align: 'right' },
      { title: 'Раб. t, °C', dataIndex: 'workingTempC', width: 95, align: 'right' },
      { title: 'Профили', dataIndex: 'profileCodesCsv', width: 110 },
      {
        title: 'Совместимость',
        dataIndex: 'matchStatusLabel',
        width: 210,
        render: (v, rec) => (
          <Tag color={rec.matchStatus === 'RECOMMENDED' ? 'green' : rec.matchStatus === 'COMPATIBLE_CLASS' ? 'blue' : 'default'}>
            {v}
          </Tag>
        ),
      },
      { title: 'Экспертное заключение', dataIndex: 'expertVerdict' },
    ];

    const traceColumns = [
      { title: 'Шаг', dataIndex: 'step', width: 60, align: 'center' },
      { title: 'Переход', key: 'edge', width: 130, render: (_, r) => <Tag color="orange">{r.fromNode} → {r.toNode}</Tag> },
      { title: 'Уровень / проверка', dataIndex: 'title', width: 300 },
      { title: 'Ответ / параметр', dataIndex: 'answerValue', width: 200, render: (v) => <Text strong>{v}</Text> },
      { title: 'Правило БЗ', dataIndex: 'ruleCode', width: 130 },
      { title: 'Обоснование', dataIndex: 'justification' },
    ];

    return (
      <div>
        <Alert
          type={verStatusColor}
          icon={verIcon}
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <Space wrap>
              <Text strong style={{ fontSize: 16 }}>{result.resolvedProfileName}</Text>
              <Tag color={verStatusColor}>{result.verificationSummary}</Tag>
            </Space>
          }
          description={`Маршрут: ${result.graphRouteText}`}
          action={
            <div className="expert-report-actions expert-no-print">
              <Button
                type="primary"
                icon={<CalculatorOutlined />}
                size="large"
                onClick={() => handleNavigateToCalculator()}
              >
                Перейти к расчёту
              </Button>
            </div>
          }
        />

        <div className="expert-report-actions expert-no-print" style={{ marginBottom: 16 }}>
          <Button icon={<FileExcelOutlined />} onClick={() => exportExpertConsultationToExcel(result, inputs)}>
            Экспорт в Excel (.xlsx)
          </Button>
          <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
            Печать отчёта
          </Button>
          <Button icon={<ArrowLeftOutlined />} onClick={() => setCurrentStep(5)}>
            Изменить параметры
          </Button>
        </div>

        <Tabs
          defaultActiveKey="summary"
          items={[
            {
              key: 'summary',
              label: 'Сводка и уравнения',
              children: (
                <Space orientation="vertical" size={16} style={{ width: '100%' }}>
                  <Row gutter={[16, 16]}>
                    <Col xs={24} lg={12}>
                      <Card size="small" title="Синтезированное уравнение прихода тепла (Qприх)">
                        <div className="expert-equation-box">{result.synthesizedIncomingEquation}</div>
                      </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                      <Card size="small" title="Синтезированное уравнение расхода тепла (Qрасх)">
                        <div className="expert-equation-box">{result.synthesizedOutgoingEquation}</div>
                      </Card>
                    </Col>
                  </Row>

                  <Card size="small" title="Формула термического КПД и удельного расхода">
                    <div className="expert-equation-box">{result.efficiencyFormula}</div>
                    <Paragraph style={{ marginTop: 12, marginBottom: 0 }}>
                      <Text strong>Физическое обоснование: </Text>
                      {result.physicalJustification}
                    </Paragraph>
                  </Card>

                  <Card size="small" title="Верификация технологических норм (Узлы 900–904)">
                    <Space orientation="vertical" style={{ width: '100%' }} size={8}>
                      {(result.verificationChecks || []).map((c) => (
                        <Alert
                          key={c.ruleCode}
                          type={c.status === 'ERROR' ? 'error' : c.status === 'WARNING' ? 'warning' : 'success'}
                          showIcon
                          message={
                            <Space wrap>
                              <Tag>{c.ruleCode} · Узел {c.nodeCode}</Tag>
                              <Text strong>{c.observedValue}</Text>
                              <span>{c.message}</span>
                            </Space>
                          }
                        />
                      ))}
                    </Space>
                  </Card>
                </Space>
              ),
            },
            {
              key: 'matrix',
              label: `Матрица 15 статей (${(result.articleMatrix || []).filter((a) => a.isIncluded).length} активных)`,
              children: (
                <Table
                  rowKey="code"
                  size="small"
                  pagination={false}
                  scroll={{ x: 960 }}
                  columns={articleColumns}
                  dataSource={result.articleMatrix || []}
                />
              ),
            },
            {
              key: 'catalog',
              label: `Каталог печей (${(result.catalogMatches || []).filter((c) => c.matchStatus === 'RECOMMENDED').length} рек.)`,
              children: (
                <Table
                  rowKey="code"
                  size="small"
                  pagination={{ pageSize: 8 }}
                  scroll={{ x: 980 }}
                  columns={catalogColumns}
                  dataSource={result.catalogMatches || []}
                />
              ),
            },
            {
              key: 'graph',
              label: 'Дерево целей (SVG)',
              children: <ExpertGoalTreeGraph result={result} />,
            },
            {
              key: 'trace',
              label: 'Журнал вывода и объяснение',
              children: (
                <Space orientation="vertical" size={16} style={{ width: '100%' }}>
                  <Card size="small" title="1. Подсистема объяснений выбора и исключения статей">
                    <Descriptions column={1} bordered size="small">
                      <Descriptions.Item label="Полезный расход Q1 и Q_лед">{result.explanation?.whyIncludedUseful}</Descriptions.Item>
                      <Descriptions.Item label="Приходная часть">{result.explanation?.whyIncludedIncoming}</Descriptions.Item>
                      <Descriptions.Item label="Уходящие газы Q2 / вентиляция Q2вент">{result.explanation?.whyExhaustOrVent}</Descriptions.Item>
                      <Descriptions.Item label="Выносная топка и ограждения">{result.explanation?.whyFireboxAndWalls}</Descriptions.Item>
                      <Descriptions.Item label="Транспорт, аккумуляция Q6 и спец. статьи">{result.explanation?.whyTransportAndSpecial}</Descriptions.Item>
                      <Descriptions.Item label="Исключённые (Q6, Q5топ)">{result.explanation?.whyExcludedAccumulationAndFirebox}</Descriptions.Item>
                      <Descriptions.Item label="Исключённые (Q_рец, Q_в.рек)">{result.explanation?.whyExcludedRecircAndRecup}</Descriptions.Item>
                      <Descriptions.Item label="Исключённые спец. статьи">{result.explanation?.whyExcludedSpecial}</Descriptions.Item>
                    </Descriptions>
                  </Card>

                  <Card size="small" title="2. Трассировка логического вывода (10 шагов)">
                    <Table
                      rowKey="step"
                      size="small"
                      pagination={false}
                      scroll={{ x: 980 }}
                      columns={traceColumns}
                      dataSource={result.inferenceTrace || []}
                    />
                  </Card>
                </Space>
              ),
            },
          ]}
        />
      </div>
    );
  };

  const historyColumns = [
    {
      title: 'Дата',
      dataIndex: 'createdAt',
      width: 170,
      render: (v) => new Date(v).toLocaleString('ru-RU'),
    },
    { title: 'Установка', dataIndex: 'unitName', render: (v) => <Text strong>{v}</Text> },
    {
      title: 'Профиль ЭС',
      dataIndex: 'resolvedProfileName',
      render: (v) => <Tag color="blue">{v}</Tag>,
    },
    {
      title: 'Статус',
      dataIndex: 'verificationStatus',
      width: 130,
      render: (v) => (
        <Tag color={v === 'ERROR' ? 'error' : v === 'WARNING' ? 'warning' : 'success'}>
          {v}
        </Tag>
      ),
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 220,
      render: (_, rec) => (
        <Space>
          <Button size="small" icon={<FolderOpenOutlined />} onClick={() => handleOpenSavedConsultation(rec.id)}>
            Открыть
          </Button>
          <Popconfirm
            title="Удалить консультацию?"
            onConfirm={() => deleteMutation.mutate(rec.id)}
            okText="Да"
            cancelText="Нет"
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="expert-system-page">
      {contextHolder}
      <Card className="expert-header-card">
        <div className="expert-header-row">
          <div>
            <Space align="center" size={10}>
              <DeploymentUnitOutlined style={{ fontSize: 28, color: '#e8590c' }} />
              <div>
                <Title level={3} style={{ margin: 0 }}>
                  Экспертная система выбора статей теплового баланса
                </Title>
                <Text type="secondary">
                  24 профиля (100–123) · 6 уровней графа · 15 статей баланса · каталог 16 агрегатов ТИМ УрФУ
                </Text>
              </div>
            </Space>
          </div>
          <Space wrap className="expert-no-print">
            <Button
              icon={<RocketOutlined />}
              onClick={handleLoadBenchmarkExample}
              loading={submitting}
            >
              Загрузить пример (Профиль 101)
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleResetWizard}>
              Сбросить
            </Button>
          </Space>
        </div>

        <Divider style={{ margin: '14px 0 6px' }} />

        <Tabs
          activeKey={activeMainTab}
          onChange={setActiveMainTab}
          items={[
            {
              key: 'wizard',
              label: (
                <span>
                  <DeploymentUnitOutlined /> Пошаговый мастер (Шаги 1–7)
                </span>
              ),
            },
            {
              key: 'history',
              label: (
                <span>
                  <HistoryOutlined /> История консультаций
                </span>
              ),
            },
          ]}
        />
      </Card>

      {activeMainTab === 'wizard' ? (
        <Card>
          {metaLoading ? (
            <div style={{ textAlign: 'center', padding: 48 }}>
              <Spin size="large" />
              <div style={{ marginTop: 12 }}>
                <Text type="secondary">Загрузка базы знаний экспертной системы...</Text>
              </div>
            </div>
          ) : (
            <>
              <Steps
                className="expert-wizard-steps"
                current={currentStep}
                onChange={(step) => {
                  if (step < 6 || result) setCurrentStep(step);
                }}
                size="small"
                items={stepItems}
              />

              <div className="expert-step-body">{renderStepContent()}</div>

              {currentStep < 6 && (
                <div className="expert-step-footer expert-no-print">
                  <Button
                    icon={<ArrowLeftOutlined />}
                    disabled={currentStep === 0}
                    onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
                  >
                    Назад
                  </Button>
                  {currentStep < 5 ? (
                    <Button
                      type="primary"
                      icon={<ArrowRightOutlined />}
                      onClick={() => setCurrentStep((s) => Math.min(5, s + 1))}
                    >
                      Далее (Шаг {currentStep + 2})
                    </Button>
                  ) : (
                    <Button
                      type="primary"
                      icon={<CheckCircleOutlined />}
                      loading={submitting}
                      onClick={handleSynthesizeAndSave}
                    >
                      Синтезировать модель и сохранить отчёт
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </Card>
      ) : (
        <Card title="Сохранённые консультации">
          <Table
            rowKey="id"
            loading={historyLoading}
            columns={historyColumns}
            dataSource={history}
            pagination={{ pageSize: 10 }}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      )}
    </div>
  );
}
