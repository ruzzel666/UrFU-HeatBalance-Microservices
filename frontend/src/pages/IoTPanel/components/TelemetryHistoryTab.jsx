import React from 'react';
import { Card, Table, Select, Button, Typography, Empty } from 'antd';
import { getStatusTag } from './iotConstants';

const { Text } = Typography;

export default function TelemetryHistoryTab({
  devices,
  expandedDeviceLogs,
  onSelectDevice,
  telemetryLogs,
  telemetryLoading,
  onViewDetails,
}) {
  const currentLogs = expandedDeviceLogs ? telemetryLogs[expandedDeviceLogs] || [] : [];

  return (
    <Card className="iot-card">
      <div style={{ marginBottom: 16 }}>
        <Text>Выберите устройство для просмотра логов: </Text>
        <Select
          style={{ width: 300, marginLeft: 8 }}
          placeholder="Выберите прибор..."
          value={expandedDeviceLogs}
          onChange={onSelectDevice}
          options={(devices || []).map((d) => ({ label: d.name, value: d.id }))}
        />
      </div>

      {expandedDeviceLogs ? (
        <Table
          dataSource={currentLogs}
          loading={telemetryLoading}
          rowKey="id"
          scroll={{ x: 'max-content' }}
          columns={[
            {
              title: 'Время приема',
              dataIndex: 'timestamp',
              key: 'timestamp',
              render: (t) => new Date(t).toLocaleString('ru-RU'),
            },
            {
              title: 'Статус',
              dataIndex: 'status',
              key: 'status',
              width: 120,
              render: (status) => getStatusTag(status),
            },
            {
              title: 'Действия',
              key: 'actions',
              render: (_, record) => (
                <Button
                  size="small"
                  type="primary"
                  ghost
                  onClick={() => onViewDetails(record)}
                >
                  Показания
                </Button>
              ),
            },
          ]}
        />
      ) : (
        <Empty description="Выберите прибор, чтобы просмотреть его логи телеметрии." />
      )}
    </Card>
  );
}
