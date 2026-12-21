import React, { useEffect } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Button,
  Space,
  Alert,
  Checkbox,
  Row,
  Col,
  Tag,
} from 'antd';
import { ClusterOutlined, EditOutlined } from '@ant-design/icons';
import { getFurnaceLabel, getSensorLabel } from './iotConstants';

export default function GroupModal({
  open,
  isEdit = false,
  group = null,
  form,
  datasets = [],
  devices = [],
  onCancel,
  onFinish,
  loading = false,
}) {
  const selectedFurnaceType = Form.useWatch('calculationType', form);

  const filteredDatasets =
    selectedFurnaceType !== undefined && selectedFurnaceType !== null
      ? datasets.filter((d) => Number(d.calculationType) === Number(selectedFurnaceType))
      : datasets;

  const availableDevices =
    selectedFurnaceType !== undefined && selectedFurnaceType !== null
      ? devices.filter((d) => Number(d.calculationType) === Number(selectedFurnaceType))
      : [];

  useEffect(() => {
    if (open) {
      if (isEdit && group) {
        form.setFieldsValue({
          name: group.name,
          calculationType: group.calculationType,
          datasetId: group.datasetId,
          deviceIds: group.deviceIds || [],
        });
      } else if (!isEdit) {
        form.resetFields();
      }
    }
  }, [open, isEdit, group, form]);

  return (
    <Modal
      title={
        isEdit ? (
          <span>
            <EditOutlined /> Изменить группу устройств (Установку)
          </span>
        ) : (
          <span>
            <ClusterOutlined /> Создание группы устройств (Установки)
          </span>
        )
      }
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnClose
      width={650}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        style={{ marginTop: 16 }}
      >
        <Form.Item
          name="name"
          label="Название группы / установки"
          rules={[{ required: true, message: 'Введите название группы!' }]}
        >
          <Input maxLength={200} placeholder="Например, Комплекс сушки и обжига печи №1" />
        </Form.Item>

        <Form.Item
          name="calculationType"
          label="Тип промышленной печи"
          rules={[{ required: true, message: 'Выберите тип печи!' }]}
        >
          <Select
            placeholder="Выберите тип печи..."
            disabled={isEdit}
            onChange={() => form.setFieldsValue({ datasetId: undefined, deviceIds: [] })}
          >
            <Select.Option value={1}>Конвейерная печь</Select.Option>
            <Select.Option value={2}>Камерная печь</Select.Option>
            <Select.Option value={3}>Электрическая печь</Select.Option>
            <Select.Option value={4}>Сушильный барабан</Select.Option>
          </Select>
        </Form.Item>

        <Form.Item
          name="datasetId"
          label="Базовый шаблон Dataset"
          rules={[{ required: true, message: 'Выберите шаблон!' }]}
          tooltip="На этот шаблон будут накладываться совместные показания всех привязанных датчиков при выполнении расчёта группы."
        >
          <Select
            placeholder="Выберите базовый вариант расчета..."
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
          name="deviceIds"
          label="Привязанные датчики"
          rules={[{ required: true, message: 'Выберите хотя бы один датчик!' }]}
          tooltip="Отметьте датчики, принадлежащие выбранному типу печи, показания которых будут объединяться при едином расчёте."
        >
          {selectedFurnaceType === undefined || selectedFurnaceType === null ? (
            <Alert
              type="info"
              message="Сначала выберите тип промышленной печи выше, чтобы отобразить датчики этой печи."
              showIcon
            />
          ) : availableDevices.length === 0 ? (
            <Alert
              type="warning"
              message={`У вас пока нет зарегистрированных датчиков для установки "${getFurnaceLabel(
                selectedFurnaceType
              )}". Сначала зарегистрируйте датчик для этой печи.`}
              showIcon
            />
          ) : (
            <Checkbox.Group style={{ width: '100%' }}>
              <Row gutter={[16, 12]}>
                {availableDevices.map((d) => (
                  <Col span={12} key={d.id}>
                    <Checkbox value={d.id}>
                      <Space>
                        <Tag color="purple">{getSensorLabel(d.sensorType)}</Tag>
                        <span>{d.name}</span>
                      </Space>
                    </Checkbox>
                  </Col>
                ))}
              </Row>
            </Checkbox.Group>
          )}
        </Form.Item>

        <Form.Item
          style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: 24 }}
        >
          <Space>
            <Button onClick={onCancel}>Отмена</Button>
            <Button type="primary" htmlType="submit" loading={loading}>
              {isEdit ? 'Сохранить изменения' : 'Создать группу'}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
