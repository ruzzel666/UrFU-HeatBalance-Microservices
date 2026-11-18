import React from 'react';
import {
  Modal,
  Button,
  Space,
  Descriptions,
  Divider,
  Slider,
  InputNumber,
  Alert,
  Tag,
  Typography,
} from 'antd';
import { CheckOutlined, EnvironmentOutlined } from '@ant-design/icons';

const { Text } = Typography;

export default function SensorInspectionModal({
  sensor,
  open,
  testValue,
  setTestValue,
  onClose,
  onApply,
}) {
  if (!sensor) return null;

  return (
    <Modal
      title={
        <Space>
          <span style={{ fontSize: 20 }}>{sensor.icon}</span>
          <span style={{ fontWeight: 600 }}>{sensor.name}</span>
        </Space>
      }
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" onClick={onClose}>
          Закрыть
        </Button>,
        <Button
          key="apply"
          type="primary"
          icon={<CheckOutlined />}
          onClick={onApply}
        >
          Применить на карте
        </Button>,
      ]}
    >
      <div>
        <Descriptions bordered size="small" column={1} style={{ marginBottom: 16 }}>
          <Descriptions.Item label="Технологическая зона">
            <Space>
              <EnvironmentOutlined aria-hidden="true" />
              <span>{sensor.zone}</span>
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label="Назначение датчика">
            {sensor.role}
          </Descriptions.Item>
          <Descriptions.Item label="Координаты размещения">
            <div>
              2D (продольный срез): <code>u = {sensor.pos2D[0]}, v = {sensor.pos2D[1]}</code>
            </div>
            <div>
              3D агрегат (X, Y, Z): <code>[{sensor.pos3D.join(', ')}]</code>
            </div>
          </Descriptions.Item>
          <Descriptions.Item label="Рабочий диапазон (норма)">
            <Tag color="green">
              от {sensor.minNormal} до {sensor.maxNormal} {sensor.unit}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Привязанный прибор">
            {sensor.device ? (
              <Space>
                <Tag color="blue">{sensor.device.name}</Tag>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  ID: {sensor.device.id.slice(0, 8)}…
                </Text>
              </Space>
            ) : (
              <Tag color="orange">Виртуальный SCADA-датчик (эмуляция)</Tag>
            )}
          </Descriptions.Item>
        </Descriptions>

        <Divider style={{ margin: '12px 0' }}>Интерактивная подстройка значения</Divider>
        <div style={{ marginBottom: 12 }}>
          <Text strong>Текущее значение ({sensor.unit}):</Text>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
            <Slider
              min={Math.floor(sensor.minNormal * 0.5)}
              max={Math.ceil(sensor.maxNormal * 1.5)}
              step={sensor.unit === '%' || sensor.unit === 'α' ? 0.1 : 1}
              value={typeof testValue === 'number' ? testValue : sensor.value}
              onChange={setTestValue}
              style={{ flex: 1 }}
            />
            <InputNumber
              value={typeof testValue === 'number' ? testValue : sensor.value}
              onChange={setTestValue}
              step={sensor.unit === '%' || sensor.unit === 'α' ? 0.1 : 1}
              style={{ width: 90 }}
            />
            <Text type="secondary">{sensor.unit}</Text>
          </div>
        </div>
        <Alert
          message="Мгновенный отклик теплового поля"
          description="При изменении значения температура в соответствующей зоне печи и изотермические линии Canvas-модели будут пересчитаны в реальном времени."
          type="info"
          showIcon
        />
      </div>
    </Modal>
  );
}
