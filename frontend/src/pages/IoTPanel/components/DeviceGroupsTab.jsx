import React from 'react';
import { Card, Table, Button, Space, Tag, Tooltip, Popconfirm, Typography } from 'antd';
import {
  ThunderboltOutlined,
  HistoryOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { getFurnaceLabel, getSensorLabel } from './iotConstants';

const { Text } = Typography;

export default function DeviceGroupsTab({
  groups,
  devices,
  datasets,
  loading,
  calculatingGroupId,
  onCalculateGroup,
  onOpenGroupHistory,
  onOpenEditGroup,
  onDeleteGroup,
}) {
  const groupColumns = [
    {
      title: 'Название установки / группы',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (text) => <Text strong>{text}</Text>,
    },
    {
      title: 'Тип установки',
      dataIndex: 'calculationType',
      key: 'calculationType',
      width: 150,
      render: (type) => <Tag color="blue">{getFurnaceLabel(type)}</Tag>,
    },
    {
      title: 'Шаблон (Dataset)',
      dataIndex: 'datasetId',
      key: 'datasetId',
      width: 160,
      render: (id) => {
        const ds = (datasets || []).find((d) => d.id === id);
        return <Text>{ds ? ds.name : id ? id.substring(0, 8) + '...' : '—'}</Text>;
      },
    },
    {
      title: 'Входящие датчики',
      dataIndex: 'deviceIds',
      key: 'deviceIds',
      width: 320,
      render: (ids) => {
        if (!ids || ids.length === 0)
          return <Text type="secondary">Нет привязанных датчиков</Text>;
        return (
          <div style={{ maxWidth: 320, display: 'flex', flexWrap: 'wrap', gap: '4px 4px' }}>
            {ids.map((id) => {
              const d = (devices || []).find((dev) => dev.id === id);
              if (!d) return null;
              return (
                <Tag key={id} color="purple" style={{ margin: 0, fontSize: 12 }}>
                  {getSensorLabel(d.sensorType)} ({d.name})
                </Tag>
              );
            })}
          </div>
        );
      },
    },
    {
      title: 'Действия',
      key: 'actions',
      width: 130,
      render: (_, record) => (
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <Tooltip title="Выполнить единый расчёт КПД установки по актуальным показаниям всех привязанных датчиков">
            <Button
              type="primary"
              size="small"
              icon={<ThunderboltOutlined />}
              loading={calculatingGroupId === record.id}
              onClick={() => onCalculateGroup(record)}
              block
            >
              Расчёт
            </Button>
          </Tooltip>
          <Space size={4}>
            <Tooltip title="История расчётов группы">
              <Button
                size="small"
                icon={<HistoryOutlined />}
                onClick={() => onOpenGroupHistory(record)}
              />
            </Tooltip>
            <Tooltip title="Изменить группу">
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => onOpenEditGroup(record)}
              />
            </Tooltip>
            <Popconfirm
              title="Удалить группу?"
              description={`Вы действительно хотите удалить группу "${record.name}"?`}
              onConfirm={() => onDeleteGroup(record.id, record.name)}
              okText="Удалить"
              cancelText="Отмена"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Удалить группу">
                <Button
                  type="primary"
                  danger
                  size="small"
                  icon={<DeleteOutlined />}
                />
              </Tooltip>
            </Popconfirm>
          </Space>
        </Space>
      ),
    },
  ];

  return (
    <Card className="iot-card">
      <Table
        dataSource={groups}
        columns={groupColumns}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
        scroll={{ x: 'max-content' }}
      />
    </Card>
  );
}
