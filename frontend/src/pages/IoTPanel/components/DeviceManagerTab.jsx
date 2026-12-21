import React from 'react';
import { Card, Table, Button, Space, Tag, Tooltip, Popconfirm, Typography } from 'antd';
import {
  CopyOutlined,
  PlayCircleOutlined,
  DeleteOutlined,
  HistoryOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { getSensorLabel, getFurnaceLabel, copyToClipboard } from './iotConstants';

const { Text } = Typography;

export default function DeviceManagerTab({
  devices,
  datasets,
  loading,
  onOpenSendModal,
  onOpenEditDevice,
  onDeleteDevice,
  onViewLogs,
}) {
  const deviceColumns = [
    {
      title: 'Название устройства',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <Text strong>{text}</Text>,
    },
    {
      title: 'Тип датчика',
      dataIndex: 'sensorType',
      key: 'sensorType',
      render: (type) => <Tag color="purple">{getSensorLabel(type)}</Tag>,
    },
    {
      title: 'Тип установки',
      dataIndex: 'calculationType',
      key: 'calculationType',
      render: (type) => <Tag color="blue">{getFurnaceLabel(type)}</Tag>,
    },
    {
      title: 'Шаблон (Dataset)',
      dataIndex: 'datasetId',
      key: 'datasetId',
      render: (id) => {
        const ds = (datasets || []).find((d) => d.id === id);
        return <Text>{ds ? ds.name : id ? id.substring(0, 8) + '...' : '—'}</Text>;
      },
    },
    {
      title: 'Токен доступа (для датчика)',
      dataIndex: 'accessToken',
      key: 'accessToken',
      render: (token) => (
        <Space>
          <code className="iot-token-badge">{token}</code>
          <Button
            size="small"
            type="text"
            icon={<CopyOutlined />}
            onClick={() => copyToClipboard(token, 'Токен доступа')}
          />
        </Space>
      ),
    },
    {
      title: 'Активность',
      dataIndex: 'lastSeenAt',
      key: 'lastSeenAt',
      render: (date) =>
        date ? (
          <Tag color="cyan">В сети: {new Date(date).toLocaleString('ru-RU')}</Tag>
        ) : (
          <Tag color="default">Нет данных</Tag>
        ),
    },
    {
      title: 'Действия',
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="История телеметрии">
            <Button
              type="default"
              size="small"
              icon={<HistoryOutlined />}
              onClick={() => onViewLogs(record.id)}
            />
          </Tooltip>
          <Tooltip title="Отправить данные с датчика">
            <Button
              type="primary"
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => onOpenSendModal(record)}
            />
          </Tooltip>
          <Tooltip title="Изменить устройство">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => onOpenEditDevice(record)}
            />
          </Tooltip>
          <Popconfirm
            title="Удалить устройство?"
            description={`Вы действительно хотите удалить "${record.name}"?`}
            onConfirm={() => onDeleteDevice(record.id, record.name)}
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
          >
            <Button
              type="primary"
              danger
              size="small"
              icon={<DeleteOutlined />}
              title="Удалить устройство"
              aria-label="Удалить устройство"
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card className="iot-card">
      <Table
        dataSource={devices}
        columns={deviceColumns}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
        scroll={{ x: 'max-content' }}
      />
    </Card>
  );
}
