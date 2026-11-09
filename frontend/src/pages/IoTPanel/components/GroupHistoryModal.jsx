import React from 'react';
import { Modal, Table, Button, Tag, Typography } from 'antd';
import { HistoryOutlined, DashboardOutlined, EyeOutlined } from '@ant-design/icons';
import { getStatusTag } from './iotConstants';

const { Text } = Typography;

export default function GroupHistoryModal({
  group,
  open,
  logs,
  loading,
  onClose,
  onViewResult,
}) {
  return (
    <Modal
      title={
        <span>
          <HistoryOutlined /> История расчётов группы — {group?.name}
        </span>
      }
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" type="primary" onClick={onClose}>
          Закрыть
        </Button>,
      ]}
      width={750}
    >
      <div style={{ marginTop: 16 }}>
        <Table
          dataSource={logs}
          loading={loading}
          rowKey="id"
          pagination={{
            pageSize: 25,
            showSizeChanger: true,
            pageSizeOptions: ['10', '25', '50', '100'],
            showTotal: (total, range) => `${range[0]}-${range[1]} из ${total} расчётов`,
          }}
          columns={[
            {
              title: 'Время расчёта',
              dataIndex: 'timestamp',
              key: 'timestamp',
              render: (t) => new Date(t).toLocaleString('ru-RU'),
            },
            {
              title: 'Статус',
              dataIndex: 'status',
              key: 'status',
              render: (status) => getStatusTag(status),
            },
            {
              title: 'КПД группы (η)',
              key: 'efficiency',
              render: (_, record) =>
                record.efficiency != null ? (
                  <Tag color="green" style={{ fontSize: 14, padding: '2px 10px' }}>
                    <DashboardOutlined />{' '}
                    {(record.efficiency <= 1.0 ? record.efficiency * 100 : record.efficiency).toFixed(2)}%
                  </Tag>
                ) : (
                  <Text type="secondary">—</Text>
                ),
            },
            {
              title: 'Действия',
              key: 'actions',
              render: (_, record) =>
                record.resultJson ? (
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    icon={<EyeOutlined />}
                    onClick={() => onViewResult(record, group)}
                  >
                    Результат
                  </Button>
                ) : null,
            },
          ]}
        />
      </div>
    </Modal>
  );
}
