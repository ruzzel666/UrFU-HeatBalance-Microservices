import React, { useEffect } from 'react';
import { Modal, Form, Input, Select, Button, Space, Typography } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { SENSOR_CATALOG, getFurnaceLabel } from './iotConstants';

const { Text } = Typography;

export default function DeviceModal({
  open,
  isEdit = false,
  device = null,
  form,
  datasets = [],
  onCancel,
  onFinish,
  loading = false,
}) {
  const selectedFurnaceType = Form.useWatch('calculationType', form);

  const filteredDatasets =
    selectedFurnaceType !== undefined && selectedFurnaceType !== null
      ? datasets.filter((d) => Number(d.calculationType) === Number(selectedFurnaceType))
      : datasets;

  useEffect(() => {
    if (open) {
      if (isEdit && device) {
        form.setFieldsValue({
          name: device.name,
          sensorType: device.sensorType,
          calculationType: device.calculationType,
          datasetId: device.datasetId,
        });
      } else if (!isEdit) {
        form.resetFields();
      }
    }
  }, [open, isEdit, device, form]);

  return (
    <Modal
      title={
        isEdit ? (
          <span>
            <EditOutlined /> Изменить устройство
          </span>
        ) : (
          <span>
            <PlusOutlined /> Регистрация нового IoT-устройства
          </span>
        )
      }
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        style={{ marginTop: 16 }}
      >
        <Form.Item
          name="name"
          label="Имя устройства / Название датчика"
          rules={[{ required: true, message: 'Введите имя прибора!' }]}
        >
          <Input maxLength={200} placeholder="Например, Расходомер сушильного барабана №1" />
        </Form.Item>

        <Form.Item
          name="sensorType"
          label="Тип датчика"
          rules={[{ required: true, message: 'Выберите тип датчика!' }]}
          tooltip="Каждый тип определяет, какие параметры устройство будет передавать"
        >
          <Select placeholder="Выберите тип датчика...">
            {SENSOR_CATALOG.map((s) => (
              <Select.Option key={s.id} value={s.id}>
                {s.icon} {s.name} {!isEdit && (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    ({s.description})
                  </Text>
                )}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="calculationType"
          label="Тип промышленной печи"
          rules={[{ required: true, message: 'Выберите тип печи!' }]}
        >
          <Select
            placeholder="Выберите установку..."
            disabled={isEdit}
            onChange={() => form.setFieldsValue({ datasetId: undefined })}
          >
            <Select.Option value={1}>Конвейерная печь</Select.Option>
            <Select.Option value={2}>Камерная печь</Select.Option>
            <Select.Option value={3}>Электрическая печь</Select.Option>
            <Select.Option value={4}>Сушильный барабан</Select.Option>
          </Select>
        </Form.Item>

        <Form.Item
          name="datasetId"
          label="Шаблон Dataset (Исходные настройки печи)"
          rules={[{ required: true, message: 'Выберите шаблон!' }]}
          tooltip="Данный датасет будет использоваться в качестве основы. Показания датчиков будут перезаписывать соответствующие параметры в нем при расчете."
        >
          <Select
            placeholder="Выберите сохраненный вариант расчета..."
            notFoundContent={
              selectedFurnaceType !== undefined && selectedFurnaceType !== null
                ? `У вас нет сохраненных шаблонов расчёта для установки "${getFurnaceLabel(
                    selectedFurnaceType
                  )}".`
                : 'Сначала выберите тип печи выше.'
            }
          >
            {filteredDatasets.map((d) => (
              <Select.Option key={d.id} value={d.id}>
                {d.name} ({getFurnaceLabel(d.calculationType)})
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: 24 }}
        >
          <Space>
            <Button onClick={onCancel}>Отмена</Button>
            <Button type="primary" htmlType="submit" loading={loading}>
              {isEdit ? 'Сохранить изменения' : 'Зарегистрировать'}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
