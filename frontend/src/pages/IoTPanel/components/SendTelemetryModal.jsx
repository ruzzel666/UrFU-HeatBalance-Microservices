import React from 'react';
import { Modal, Form, Row, Col, InputNumber, Alert, Typography } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import { SENSOR_CATALOG } from './iotConstants';

const { Text } = Typography;

export default function SendTelemetryModal({
  device,
  open,
  form,
  loading,
  onCancel,
  onSend,
}) {
  const getSensorFields = (dev) => {
    if (!dev) return [];
    const sensor = SENSOR_CATALOG.find((s) => Number(s.id) === Number(dev.sensorType));
    return sensor ? sensor.fields : [];
  };

  const fields = getSensorFields(device);

  return (
    <Modal
      title={
        <span>
          <PlayCircleOutlined /> Отправка показаний — {device?.name}
        </span>
      }
      open={open}
      onCancel={onCancel}
      onOk={onSend}
      okText="Отправить показания"
      cancelText="Отмена"
      confirmLoading={loading}
      width={650}
      destroyOnClose
    >
      <div style={{ marginTop: 16 }}>
        <Alert
          message="Ввод показаний датчиков"
          description="Измените параметры и нажмите 'Отправить показания'. Данные будут наложены на шаблон устройства и запустят автоматический расчёт теплового баланса."
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />
        <Form form={form} layout="vertical">
          <Row gutter={[16, 0]}>
            {fields.map((field) => (
              <Col xs={24} md={12} key={field.key}>
                <Form.Item
                  name={field.key}
                  label={
                    <span>
                      {field.label}{' '}
                      {field.unit && <Text type="secondary">({field.unit})</Text>}
                    </span>
                  }
                  rules={[{ required: true, message: 'Обязательное поле' }]}
                >
                  <InputNumber
                    style={{ width: '100%' }}
                    step={field.step || 1}
                    precision={field.step && field.step < 1 ? 2 : 0}
                  />
                </Form.Item>
              </Col>
            ))}
          </Row>
        </Form>
      </div>
    </Modal>
  );
}
