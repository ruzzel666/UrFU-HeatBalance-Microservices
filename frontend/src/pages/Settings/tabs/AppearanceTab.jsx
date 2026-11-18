import { useState } from 'react';
import {
  Card,
  Typography,
  Row,
  Col,
  Space,
  Tag,
  Divider,
  Switch,
  Radio,
  message,
} from 'antd';
import {
  BgColorsOutlined,
  DesktopOutlined,
  ExperimentOutlined,
} from '@ant-design/icons';
import { useTheme } from '../../../App';

const { Text, Paragraph } = Typography;

export const THEMES_LIST = [
  {
    key: 'light',
    title: 'Светлая классика',
    desc: 'Теплая оранжевая палитра УрФУ',
    primary: '#e8590c',
    bg: '#f7f5f2',
    dark: false,
  },
  {
    key: 'dark',
    title: 'Сланцевая сталь',
    desc: 'Глубокая контрастная тёмная тема',
    primary: '#ff7a45',
    bg: '#0f172a',
    dark: true,
  },
  {
    key: 'emerald',
    title: 'Зелёная металлургия',
    desc: 'Экологический индустриальный изумруд',
    primary: '#10b981',
    bg: '#022c22',
    dark: true,
  },
  {
    key: 'ocean',
    title: 'Океанский индиго',
    desc: 'Высококонтрастный инженерный синий',
    primary: '#0ea5e9',
    bg: '#083344',
    dark: true,
  },
];

export default function AppearanceTab() {
  const { themeName, setThemeName } = useTheme();

  const [compactTables, setCompactTables] = useState(() => {
    return localStorage.getItem('hb_compact_tables') === 'true';
  });

  const [enableAnimations, setEnableAnimations] = useState(() => {
    return localStorage.getItem('hb_enable_animations') !== 'false';
  });

  const [numberPrecision, setNumberPrecision] = useState(() => {
    const saved = localStorage.getItem('hb_number_precision');
    return saved ? parseInt(saved, 10) : 2;
  });

  const handleCompactTablesToggle = (checked) => {
    setCompactTables(checked);
    localStorage.setItem('hb_compact_tables', checked ? 'true' : 'false');
    message.success(checked ? 'Включен компактный режим таблиц' : 'Компактный режим таблиц отключен');
  };

  const handleAnimationsToggle = (checked) => {
    setEnableAnimations(checked);
    localStorage.setItem('hb_enable_animations', checked ? 'true' : 'false');
    message.success(checked ? 'Анимации интерфейса включены' : 'Анимации интерфейса отключены');
  };

  const handlePrecisionChange = (value) => {
    setNumberPrecision(value);
    localStorage.setItem('hb_number_precision', String(value));
    message.success(`Точность отображения изменена: ${value} знака`);
  };

  return (
    <div className="appearance-tab-pane">
      <Row gutter={[24, 24]}>
        <Col xs={24}>
          <Card
            title={
              <Space>
                <BgColorsOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Цветовая тема оформления</span>
              </Space>
            }
            className="settings-card"
          >
            <Paragraph type="secondary" style={{ marginBottom: 20 }}>
              Выберите визуальную палитру рабочей области. Переключение стилей происходит мгновенно без перезагрузки страниц.
            </Paragraph>
            <Row gutter={[16, 16]}>
              {THEMES_LIST.map((theme) => {
                const isSelected = themeName === theme.key;
                return (
                  <Col xs={24} sm={12} md={6} key={theme.key} className="theme-col">
                    <div
                      className={`theme-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setThemeName(theme.key)}
                      style={{
                        background: theme.bg,
                        color: theme.dark ? 'var(--text-light)' : 'var(--text-primary)',
                        border: isSelected
                          ? `2px solid ${theme.primary}`
                          : '2px solid rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      <div className="theme-card-color-dot" style={{ backgroundColor: theme.primary }} />
                      <div className="theme-card-content">
                        <Text className="theme-card-title" style={{ color: theme.dark ? 'var(--text-light)' : 'var(--text-primary)' }}>
                          {theme.title}
                        </Text>
                        <span className="theme-card-desc">{theme.desc}</span>
                      </div>
                      {isSelected && (
                        <div className="theme-card-selected-badge" style={{ backgroundColor: theme.primary }}>
                          Активна
                        </div>
                      )}
                    </div>
                  </Col>
                );
              })}
            </Row>
          </Card>
        </Col>

        <Col xs={24} lg={12} className="settings-equal-col">
          <Card
            title={
              <Space>
                <DesktopOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Плотность и поведение таблиц</span>
              </Space>
            }
            className="settings-card settings-equal-card"
          >
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <Row align="middle" justify="space-between">
                <Col xs={18}>
                  <Text strong style={{ color: 'var(--text-primary)' }}>Компактный режим таблиц</Text>
                  <br />
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    Уменьшает отступы в строках балансовых таблиц для отображения большего объёма данных без прокрутки.
                  </Text>
                </Col>
                <Col xs={6} style={{ textAlign: 'right' }}>
                  <Switch
                    checked={compactTables}
                    onChange={handleCompactTablesToggle}
                  />
                </Col>
              </Row>

              <Divider style={{ margin: '12px 0' }} />

              <Row align="middle" justify="space-between">
                <Col xs={18}>
                  <Text strong style={{ color: 'var(--text-primary)' }}>Микроанимации интерфейса</Text>
                  <br />
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    Плавные переходы и всплывающие подсказки. Отключите для экономии ресурсов на цеховых компьютерах.
                  </Text>
                </Col>
                <Col xs={6} style={{ textAlign: 'right' }}>
                  <Switch
                    checked={enableAnimations}
                    onChange={handleAnimationsToggle}
                  />
                </Col>
              </Row>
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={12} className="settings-equal-col">
          <Card
            title={
              <Space>
                <ExperimentOutlined style={{ color: 'var(--color-primary)' }} />
                <span>Числовая точность и язык</span>
              </Space>
            }
            className="settings-card settings-equal-card"
          >
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <div>
                <Text strong style={{ color: 'var(--text-primary)' }}>Точность отображения физических величин</Text>
                <br />
                <Text type="secondary" style={{ fontSize: 13, marginBottom: 8, display: 'inline-block' }}>
                  Число знаков после запятой при отображении расходов, тепловых потоков и энтальпий:
                </Text>
                <Radio.Group
                  value={numberPrecision}
                  onChange={(e) => handlePrecisionChange(e.target.value)}
                  buttonStyle="solid"
                  style={{ display: 'block', marginTop: 6 }}
                >
                  <Radio.Button value={2}>2 знака (0.01)</Radio.Button>
                  <Radio.Button value={3}>3 знака (0.001)</Radio.Button>
                  <Radio.Button value={4}>4 знака (0.0001)</Radio.Button>
                </Radio.Group>
              </div>

              <Divider style={{ margin: '12px 0' }} />

              <div>
                <Text strong style={{ color: 'var(--text-primary)' }}>Язык пользовательского интерфейса</Text>
                <br />
                <Space style={{ marginTop: 8 }}>
                  <Tag color="green" style={{ padding: '4px 12px', fontSize: 14 }}>
                    Русский (ru-RU): активен
                  </Tag>
                  <Tag style={{ padding: '4px 12px', fontSize: 14 }}>
                    English (en-US): в разработке
                  </Tag>
                </Space>
              </div>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
