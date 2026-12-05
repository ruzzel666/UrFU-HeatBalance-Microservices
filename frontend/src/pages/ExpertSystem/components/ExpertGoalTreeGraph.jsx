import { useMemo } from 'react';
import { Card, Tag, Typography, Tooltip, theme } from 'antd';
import { CheckCircleOutlined, BranchesOutlined } from '@ant-design/icons';

const { Text } = Typography;

const SVG_WIDTH = 1040;
const SVG_HEIGHT = 620;

const NODES = [
  // Уровень 0: Корень
  { id: '0', x: 520, y: 40, w: 230, h: 40, label: 'Узел 0: Класс печи', tier: 0 },

  // Уровень 1: Энергоноситель (Узлы 10, 20, 30, 40)
  { id: '10', x: 140, y: 125, w: 170, h: 42, label: 'Узел 10: Камерная', tier: 1 },
  { id: '20', x: 390, y: 125, w: 170, h: 42, label: 'Узел 20: Конвейерная', tier: 1 },
  { id: '30', x: 650, y: 125, w: 170, h: 42, label: 'Узел 30: Электрическая', tier: 1 },
  { id: '40', x: 900, y: 125, w: 170, h: 42, label: 'Узел 40: Барабан', tier: 1 },

  // Уровень 2: Аэродинамика (11,12, 21,22, 31,32, 41,42)
  { id: '11', x: 80, y: 220, w: 112, h: 40, label: '11: Рецирк.', tier: 2 },
  { id: '12', x: 205, y: 220, w: 112, h: 40, label: '12: Вытяжка', tier: 2 },
  { id: '21', x: 330, y: 220, w: 112, h: 40, label: '21: Окна Qизл', tier: 2 },
  { id: '22', x: 455, y: 220, w: 112, h: 40, label: '22: Туннель', tier: 2 },
  { id: '31', x: 585, y: 220, w: 112, h: 40, label: '31: Охл. Qохл', tier: 2 },
  { id: '32', x: 710, y: 220, w: 112, h: 40, label: '32: ИК-замкн.', tier: 2 },
  { id: '41', x: 838, y: 220, w: 112, h: 40, label: '41: Пылеунос', tier: 2 },
  { id: '42', x: 962, y: 220, w: 112, h: 40, label: '42: Противоток', tier: 2 },

  // Уровень 3: Топка / Рекуператор (сводные группы узлов 51-84)
  { id: '51-52', matchIds: ['51', '52'], x: 80, y: 315, w: 112, h: 40, label: '51–52: Топка', tier: 3 },
  { id: '53-54', matchIds: ['53', '54'], x: 205, y: 315, w: 112, h: 40, label: '53–54: Рекуп.', tier: 3 },
  { id: '61-62', matchIds: ['61', '62'], x: 330, y: 315, w: 112, h: 40, label: '61–62: Рекуп.', tier: 3 },
  { id: '63-64', matchIds: ['63', '64'], x: 455, y: 315, w: 112, h: 40, label: '63–64: Топ+Рек', tier: 3 },
  { id: '71-72', matchIds: ['71', '72'], x: 585, y: 315, w: 112, h: 40, label: '71–72: Рекуп.', tier: 3 },
  { id: '73-74', matchIds: ['73', '74'], x: 710, y: 315, w: 112, h: 40, label: '73–74: ТеплНас', tier: 3 },
  { id: '81-82', matchIds: ['81', '82'], x: 838, y: 315, w: 112, h: 40, label: '81–82: Топка', tier: 3 },
  { id: '83-84', matchIds: ['83', '84'], x: 962, y: 315, w: 112, h: 40, label: '83–84: Цикл+Охл', tier: 3 },

  // Профили 100-123 (группы)
  { id: 'P100', matchIds: ['100', '101', '103', '104'], x: 80, y: 405, w: 112, h: 38, label: '100,101,103,104', tier: 3 },
  { id: 'P102', matchIds: ['102', '105'], x: 205, y: 405, w: 112, h: 38, label: 'Проф. 102, 105', tier: 3 },
  { id: 'P106', matchIds: ['106', '107', '108', '109'], x: 330, y: 405, w: 112, h: 38, label: '106–109', tier: 3 },
  { id: 'P110', matchIds: ['110', '111'], x: 455, y: 405, w: 112, h: 38, label: 'Проф. 110, 111', tier: 3 },
  { id: 'P112', matchIds: ['112', '113', '114', '115'], x: 585, y: 405, w: 112, h: 38, label: '112–115', tier: 3 },
  { id: 'P116', matchIds: ['116', '117'], x: 710, y: 405, w: 112, h: 38, label: 'Проф. 116, 117', tier: 3 },
  { id: 'P118', matchIds: ['118', '119', '120', '121'], x: 838, y: 405, w: 112, h: 38, label: '118–121', tier: 3 },
  { id: 'P122', matchIds: ['122', '123'], x: 962, y: 405, w: 112, h: 38, label: 'Проф. 122, 123', tier: 3 },

  // Уровни 4-6 и терминал 999
  { id: 'MOD45', matchIds: ['131', '132', '133', '134', '141', '142', '143', '144'], x: 220, y: 495, w: 260, h: 42, label: 'Ур.4–5 (131–144): Тара Q5п.р и Сырьё Qм.вх/Qлед', tier: 4 },
  { id: 'VER', matchIds: ['900', '901', '902', '903', '904'], x: 640, y: 495, w: 280, h: 42, label: 'Ур.6 (900–904): Верификация D01–D05', tier: 6 },
  { id: '999', x: 520, y: 575, w: 380, h: 42, label: 'Узел 999: Синтез Qприх, Qрасх, КПД η и 15 статей', tier: 6 },
];

const CONNECTIONS = [
  ['0', '10'], ['0', '20'], ['0', '30'], ['0', '40'],
  ['10', '11'], ['10', '12'], ['20', '21'], ['20', '22'], ['30', '31'], ['30', '32'], ['40', '41'], ['40', '42'],
  ['11', '51-52'], ['12', '53-54'], ['21', '61-62'], ['22', '63-64'], ['31', '71-72'], ['32', '73-74'], ['41', '81-82'], ['42', '83-84'],
  ['51-52', 'P100'], ['53-54', 'P102'], ['61-62', 'P106'], ['63-64', 'P110'], ['71-72', 'P112'], ['73-74', 'P116'], ['81-82', 'P118'], ['83-84', 'P122'],
  ['P100', 'MOD45'], ['P102', 'MOD45'], ['P106', 'MOD45'], ['P110', 'MOD45'],
  ['P112', 'MOD45'], ['P116', 'MOD45'], ['P118', 'MOD45'], ['P122', 'MOD45'],
  ['MOD45', 'VER'], ['VER', '999'],
];

/**
 * Интерактивный SVG-граф «Дерево целей» экспертной системы (Узел 0 -> Узел 999).
 */
export default function ExpertGoalTreeGraph({ result }) {
  const { token } = theme.useToken();

  const activeNodeSet = useMemo(() => {
    if (!result) return new Set();
    const set = new Set([
      '0',
      String(result.node1Code || ''),
      String(result.node2Code || ''),
      String(result.node3Code || ''),
      String(result.resolvedProfileCode || ''),
      String(result.level4NodeCode || ''),
      String(result.level5NodeCode || ''),
      '900',
      ...(result.verificationStatus !== 'ERROR' ? ['999'] : []),
    ]);
    return set;
  }, [result]);

  const isNodeActive = (node) => {
    if (activeNodeSet.has(node.id)) return true;
    if (node.matchIds) {
      return node.matchIds.some((m) => activeNodeSet.has(m));
    }
    return false;
  };

  const nodeMap = useMemo(() => {
    const map = {};
    NODES.forEach((n) => {
      map[n.id] = n;
    });
    return map;
  }, []);

  const primaryColor = token.colorPrimary || '#e8590c';
  const inactiveStroke = token.colorBorder || '#cbd5e1';
  const inactiveBg = token.colorBgContainer || '#ffffff';
  const textColor = token.colorText || '#0f172a';
  const mutedText = token.colorTextSecondary || '#64748b';

  return (
    <Card
      size="small"
      title={
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <BranchesOutlined style={{ color: primaryColor }} />
          <span>Ориентированный граф логического вывода («Дерево целей»)</span>
          {result && (
            <Tag color="processing" style={{ marginLeft: 8 }}>
              Профиль {result.resolvedProfileCode}
            </Tag>
          )}
        </span>
      }
      extra={
        result && (
          <Tag icon={<CheckCircleOutlined />} color={result.verificationStatus === 'ERROR' ? 'error' : 'success'}>
            {result.activeEdgeCodes?.length || 0} активных дуг
          </Tag>
        )
      }
    >
      {result && (
        <div style={{ marginBottom: 12, padding: '8px 12px', borderRadius: 8, background: `${primaryColor}12`, border: `1px solid ${primaryColor}40` }}>
          <Text strong>Активный маршрут: </Text>
          <Text>{result.graphRouteText}</Text>
        </div>
      )}

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          style={{ width: '100%', minWidth: 780, height: 'auto', display: 'block' }}
          role="img"
          aria-label="Дерево целей экспертной системы"
        >
          <defs>
            <marker id="arrow-inactive" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill={inactiveStroke} />
            </marker>
            <marker id="arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill={primaryColor} />
            </marker>
          </defs>

          {/* Дуги */}
          {CONNECTIONS.map(([fromId, toId]) => {
            const from = nodeMap[fromId];
            const to = nodeMap[toId];
            if (!from || !to) return null;
            const active = isNodeActive(from) && isNodeActive(to);
            const x1 = from.x;
            const y1 = from.y + from.h / 2;
            const x2 = to.x;
            const y2 = to.y - to.h / 2;
            const midY = (y1 + y2) / 2;

            return (
              <path
                key={`${fromId}->${toId}`}
                d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                fill="none"
                stroke={active ? primaryColor : inactiveStroke}
                strokeWidth={active ? 2.8 : 1.2}
                strokeOpacity={active ? 0.95 : 0.45}
                markerEnd={active ? 'url(#arrow-active)' : 'url(#arrow-inactive)'}
              />
            );
          })}

          {/* Вершины */}
          {NODES.map((node) => {
            const active = isNodeActive(node);
            const isResolvedProfileLeaf = node.matchIds?.includes(String(result?.resolvedProfileCode || ''));
            const displayLabel = isResolvedProfileLeaf && result
              ? `Профиль ${result.resolvedProfileCode}`
              : node.label;

            return (
              <g key={node.id} transform={`translate(${node.x - node.w / 2}, ${node.y - node.h / 2})`}>
                <rect
                  width={node.w}
                  height={node.h}
                  rx={8}
                  fill={active ? `${primaryColor}1f` : inactiveBg}
                  stroke={active ? primaryColor : inactiveStroke}
                  strokeWidth={active ? 2.2 : 1.2}
                />
                <text
                  x={node.w / 2}
                  y={node.h / 2 + 4}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={active ? 700 : 500}
                  fill={active ? textColor : mutedText}
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  {displayLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {result?.activeEdgeCodes?.length > 0 && (
        <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <Text type="secondary" style={{ fontSize: 12 }}>Пройденные дуги БЗ:</Text>
          {result.activeEdgeCodes.map((code) => (
            <Tooltip key={code} title={`Активированная дуга ${code}`}>
              <Tag color="orange" style={{ margin: 0 }}>{code}</Tag>
            </Tooltip>
          ))}
        </div>
      )}
    </Card>
  );
}
