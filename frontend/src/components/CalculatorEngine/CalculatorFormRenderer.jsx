import React from 'react';
import {
  Tabs,
  Row,
  Col,
  Form,
  InputNumber,
  Typography,
  Tooltip,
  Table,
  Tag,
} from 'antd';
import {
  FireOutlined,
  ExperimentOutlined,
  ColumnWidthOutlined,
  ClockCircleOutlined,
  DashboardOutlined,
  SlidersOutlined,
  RadiusSettingOutlined,
  ThunderboltOutlined,
  SettingOutlined,
} from '@ant-design/icons';

import UnitAwareInput from '../UnitAwareInput/UnitAwareInput';
import { DIMENSIONS } from '../../utils/unitRegistry';

const { Text, Paragraph } = Typography;

const ICON_MAP = {
  FireOutlined: <FireOutlined />,
  ExperimentOutlined: <ExperimentOutlined />,
  ColumnWidthOutlined: <ColumnWidthOutlined />,
  ClockCircleOutlined: <ClockCircleOutlined />,
  DashboardOutlined: <DashboardOutlined />,
  SlidersOutlined: <SlidersOutlined />,
  RadiusSettingOutlined: <RadiusSettingOutlined />,
  ThunderboltOutlined: <ThunderboltOutlined />,
  SettingOutlined: <SettingOutlined />,
};

function renderTabIcon(icon) {
  if (!icon) return null;
  if (React.isValidElement(icon)) return icon;
  return ICON_MAP[icon] || <SettingOutlined />;
}

/**
 * Temperature schedule tabular editor for Chamber furnace
 */
function TempScheduleTable({ form, defaultSchedule, description }) {
  const columns = [
    {
      title: 'Период',
      dataIndex: 'period',
      key: 'period',
      width: 80,
      render: (val) => <Tag color="volcano">{val}</Tag>,
    },
    {
      title: 'tнач, °С',
      dataIndex: 'tStart',
      key: 'tStart',
      render: (_, record, index) => (
        <Form.Item
          name={['tempSchedule', index, 'tStart']}
          rules={[{ required: true, message: 'Обязательно' }]}
          style={{ margin: 0 }}
        >
          <InputNumber style={{ width: '100%' }} min={0} max={2000} id={`input-tempSchedule-${index}-tStart`} />
        </Form.Item>
      ),
    },
    {
      title: 't, °С',
      dataIndex: 'tMid',
      key: 'tMid',
      render: (_, record, index) => (
        <Form.Item
          name={['tempSchedule', index, 'tMid']}
          rules={[{ required: true, message: 'Обязательно' }]}
          style={{ margin: 0 }}
        >
          <InputNumber style={{ width: '100%' }} min={0} max={2000} id={`input-tempSchedule-${index}-tMid`} />
        </Form.Item>
      ),
    },
    {
      title: 'tкон, °С',
      dataIndex: 'tEnd',
      key: 'tEnd',
      render: (_, record, index) => (
        <Form.Item
          name={['tempSchedule', index, 'tEnd']}
          rules={[{ required: true, message: 'Обязательно' }]}
          style={{ margin: 0 }}
        >
          <InputNumber style={{ width: '100%' }} min={0} max={2000} id={`input-tempSchedule-${index}-tEnd`} />
        </Form.Item>
      ),
    },
  ];

  const scheduleData = (form?.getFieldValue('tempSchedule') || defaultSchedule || []).map(
    (row, i) => ({ ...row, key: i })
  );

  return (
    <div>
      {description && (
        <Paragraph type="secondary" style={{ marginBottom: 16 }}>
          {description}
        </Paragraph>
      )}
      <Table
        columns={columns}
        dataSource={scheduleData}
        pagination={false}
        bordered
        size="middle"
        className="temp-schedule-table"
      />
    </div>
  );
}

/**
 * Renders a grid of fields declaratively based on field definitions.
 */
function renderFieldsGrid(fields, form) {
  return (
    <Row gutter={[20, 0]}>
      {fields.map((field) => {
        const rules = [];

        if (field.required !== false) {
          rules.push({ required: true, message: `Пожалуйста, введите значение` });
        }
        if (field.min !== undefined) {
          rules.push({ type: 'number', min: field.min, message: `Минимум: ${field.min}` });
        }
        if (field.max !== undefined) {
          rules.push({ type: 'number', max: field.max, message: `Максимум: ${field.max}` });
        }
        if (typeof field.validate === 'function') {
          rules.push(({ getFieldValue }) => ({
            validator(_, value) {
              const errorMsg = field.validate(value, getFieldValue, form);
              if (errorMsg) {
                return Promise.reject(new Error(errorMsg));
              }
              return Promise.resolve();
            },
          }));
        }

        const precision = field.precision !== undefined
          ? field.precision
          : (field.step && field.step < 1 ? String(field.step).split('.')[1]?.length || 2 : undefined);

        return (
          <Col xs={24} md={12} key={field.name}>
            <Form.Item
              name={field.name}
              label={
                <span className="field-label">
                  {field.label}
                  {field.symbol && (
                    <Tooltip title={`Обозначение: ${field.symbol}`}>
                      <Text type="secondary" className="field-symbol">
                        ({field.symbol})
                      </Text>
                    </Tooltip>
                  )}
                </span>
              }
              rules={rules}
            >
              {field.dimension && DIMENSIONS[field.dimension] ? (
                <UnitAwareInput
                  dimension={field.dimension}
                  step={field.step || 1}
                  precision={precision}
                  placeholder={field.placeholder || `${field.min ?? 0} — ${field.max ?? ''}`}
                  id={`input-${field.name}`}
                  style={{ width: '100%' }}
                />
              ) : (
                <InputNumber
                  style={{ width: '100%' }}
                  addonAfter={field.unit || undefined}
                  step={field.step || 1}
                  precision={precision}
                  placeholder={field.placeholder || `${field.min ?? 0} — ${field.max ?? ''}`}
                  id={`input-${field.name}`}
                />
              )}
            </Form.Item>
          </Col>
        );
      })}
    </Row>
  );
}

/**
 * Declarative Form Tabs Renderer for Calculator Schemas
 */
export default function CalculatorFormRenderer({ schema, form, activeTabKey, onTabChange }) {
  if (!schema || !schema.tabs) {
    return null;
  }

  const tabItems = schema.tabs.map((tab) => ({
    key: tab.key,
    forceRender: true,
    label: (
      <span>
        {renderTabIcon(tab.icon)} {tab.label}
      </span>
    ),
    children: (
      <div className="tab-content">
        {tab.customComponent === 'TempScheduleTable' ? (
          <TempScheduleTable
            form={form}
            defaultSchedule={schema.defaultValues?.tempSchedule}
            description={tab.description}
          />
        ) : (
          <>
            {tab.description && (
              <Text type="secondary" className="tab-description" style={{ display: 'block', marginBottom: 16 }}>
                {tab.description}
              </Text>
            )}
            {tab.fields && renderFieldsGrid(tab.fields, form)}
          </>
        )}
      </div>
    ),
  }));

  return (
    <Tabs
      items={tabItems}
      activeKey={activeTabKey}
      onChange={onTabChange}
      type="line"
      className="form-tabs"
      size="middle"
      tabBarGutter={12}
    />
  );
}
