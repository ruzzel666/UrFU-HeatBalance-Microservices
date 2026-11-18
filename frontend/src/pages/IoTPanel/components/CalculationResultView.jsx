import React from 'react';
import { Card, Row, Col, Space, Button, Typography, Tag, Alert } from 'antd';
import { ArrowLeftOutlined, DashboardOutlined, HistoryOutlined } from '@ant-design/icons';
import ResultsView from '../../ChamberFurnace/ResultsView';
import ConveyorResultsView from '../../ConveyorFurnace/ConveyorResultsView';
import ElectricResultsView from '../../ElectricFurnace/ElectricResultsView';
import DrumDryerResultsView from '../../DrumDryer/DrumDryerResultsView';
import { getFurnaceLabel } from './iotConstants';
import '../IoTPanel.css';

const { Title } = Typography;

export default function CalculationResultView({ resultLog, onBack }) {
  if (!resultLog) return null;

  let data = null;
  let inputData = null;

  try {
    data = resultLog.resultJson ? JSON.parse(resultLog.resultJson) : null;
  } catch (e) {
    console.error('Failed to parse resultJson:', e);
  }

  try {
    inputData = resultLog.inputJson ? JSON.parse(resultLog.inputJson) : null;
  } catch (e) {
    console.error('Failed to parse inputJson:', e);
  }

  const calcType = Number(resultLog.calculationType ?? 1);

  return (
    <div className="iot-panel-container" style={{ padding: '24px 32px' }}>
      <Card className="iot-card" style={{ marginBottom: 20, borderRadius: 12 }}>
        <Row align="middle" justify="space-between" wrap gutter={[16, 16]}>
          <Col>
            <Space size="middle" wrap>
              <Button
                icon={<ArrowLeftOutlined />}
                type="primary"
                onClick={onBack}
              >
                Назад к IoT панели
              </Button>
              <Title level={3} style={{ margin: 0 }}>
                <DashboardOutlined /> Результат расчёта установки: {resultLog.groupName || getFurnaceLabel(calcType)}
              </Title>
              <Tag color="blue" style={{ fontSize: 14, padding: '4px 12px', borderRadius: 6 }}>
                {getFurnaceLabel(calcType)}
              </Tag>
            </Space>
          </Col>
          <Col>
            <Tag icon={<HistoryOutlined />} color="default" style={{ fontSize: 13, padding: '4px 10px', borderRadius: 6 }}>
              Время расчёта: {resultLog.timestamp ? new Date(resultLog.timestamp).toLocaleString('ru-RU') : '-'}
            </Tag>
          </Col>
        </Row>
      </Card>

      {data ? (
        calcType === 1 ? (
          <ConveyorResultsView data={data} inputData={inputData} onBack={onBack} />
        ) : calcType === 2 ? (
          <ResultsView data={data} inputData={inputData} onBack={onBack} />
        ) : calcType === 3 ? (
          <ElectricResultsView data={data} inputData={inputData} onBack={onBack} />
        ) : calcType === 4 ? (
          <DrumDryerResultsView data={data} inputData={inputData} onBack={onBack} />
        ) : (
          <ResultsView data={data} inputData={inputData} onBack={onBack} />
        )
      ) : (
        <Alert
          message="Ошибка формата данных"
          description="Не удалось распарсить результаты расчёта установки."
          type="error"
          showIcon
        />
      )}
    </div>
  );
}
