import React from 'react';
import { Modal, Button, Alert, Typography } from 'antd';

const { Text } = Typography;

export default function DetailedLogModal({ log, open, onClose }) {
  return (
    <Modal
      title="Сырые показания датчиков (JSON)"
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" type="primary" onClick={onClose}>
          Закрыть
        </Button>,
      ]}
      width={600}
    >
      {log && (
        <div style={{ marginTop: 16 }}>
          <div style={{ marginBottom: 12 }}>
            <Text type="secondary">Время приема: </Text>
            <Text strong>{new Date(log.timestamp).toLocaleString('ru-RU')}</Text>
          </div>
          {log.errorMessage && (
            <Alert
              message="Ошибка при автоматическом расчете"
              description={log.errorMessage}
              type="error"
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}
          <pre className="iot-payload-code">{log.payloadJson}</pre>
        </div>
      )}
    </Modal>
  );
}
