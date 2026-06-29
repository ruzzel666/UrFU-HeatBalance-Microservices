import { useState } from 'react';
import './SankeyChart.css';

const COLORS = [
  '#e8590c', // Q1
  '#fa8c16', // Q2
  '#faad14', // Q3
  '#13c2c2', // Q4
  '#1890ff', // Q5
  '#722ed1', // Q6
  '#eb2f96', // Q7
  '#2f54eb', // Q8
];

/**
 * Интерактивная диаграмма Санкея (распределение тепловых потоков).
 * Реализована на чистом SVG без сторонних библиотек.
 */
export default function SankeyChart({ items, totalHeat }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  if (!items || items.length === 0 || !totalHeat) return null;

  // Фильтруем элементы с нулевой или отрицательной долей для предотвращения математических ошибок
  const validItems = items.filter((item) => item.percent > 0);
  if (validItems.length === 0) return null;

  const svgWidth = 960;
  const svgHeight = 420;
  const topPadding = 36;
  const bottomPadding = 36;
  const leftX = 180;
  const leftWidth = 24;
  const rightX = 640;
  const rightWidth = 16;
  const usableHeight = svgHeight - topPadding - bottomPadding;

  // Вычисляем высоту элементов на левой стороне (стопка источника)
  const leftSegments = [];
  let tempYLeft = topPadding;
  for (let i = 0; i < validItems.length; i++) {
    const segmentHeight = (validItems[i].percent / 100) * usableHeight;
    leftSegments.push({
      yStart: tempYLeft,
      yEnd: tempYLeft + segmentHeight,
      height: segmentHeight
    });
    tempYLeft += segmentHeight;
  }

  // Вычисляем высоту элементов на правой стороне (столбики потерь с зазорами)
  const gapSize = 14;
  const totalGapsHeight = (validItems.length - 1) * gapSize;
  const usableHeightRight = Math.max(usableHeight - totalGapsHeight, 50);

  const initialRightSegments = [];
  let tempYRight = topPadding;
  for (let i = 0; i < validItems.length; i++) {
    const calculatedHeight = (validItems[i].percent / 100) * usableHeightRight;
    const segmentHeight = Math.max(calculatedHeight, 10);
    initialRightSegments.push({
      yStart: tempYRight,
      yEnd: tempYRight + segmentHeight,
      height: segmentHeight
    });
    tempYRight += segmentHeight + gapSize;
  }

  // Масштабируем высоту правых сегментов обратно, чтобы не выйти за рамки высоты
  const maxRightY = initialRightSegments.length > 0 ? initialRightSegments[initialRightSegments.length - 1].yEnd : topPadding;
  const scaleYFactor = maxRightY > svgHeight - bottomPadding
    ? (usableHeight) / (maxRightY - topPadding)
    : 1;

  const rightSegments = [];
  let currentScaledY = topPadding;
  for (let i = 0; i < initialRightSegments.length; i++) {
    const seg = initialRightSegments[i];
    const scaledHeight = scaleYFactor !== 1 ? seg.height * scaleYFactor : seg.height;
    rightSegments.push({
      yStart: currentScaledY,
      yEnd: currentScaledY + scaledHeight,
      height: scaledHeight
    });
    currentScaledY += scaledHeight + gapSize * (scaleYFactor !== 1 ? scaleYFactor : 1);
  }

  // Вспомогательная функция для генерации плавной кривой Безье для потока
  const getCurvePath = (yStartLeft, yEndLeft, yStartRight, yEndRight) => {
    const ctrlX1 = leftX + leftWidth + 100;
    const ctrlX2 = rightX - 100;
    
    return `
      M ${leftX + leftWidth} ${yStartLeft}
      C ${ctrlX1} ${yStartLeft}, ${ctrlX2} ${yStartRight}, ${rightX} ${yStartRight}
      L ${rightX} ${yStartRight}
      C ${ctrlX2} ${yEndRight}, ${ctrlX1} ${yEndLeft}, ${leftX + leftWidth} ${yEndLeft}
      Z
    `;
  };

  return (
    <div className="sankey-container">
      <div className="sankey-wrapper">
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} width="100%" height="100%">
          <defs>
            {/* Градиенты для потоков */}
            {validItems.map((item, index) => {
              const color = COLORS[index % COLORS.length];
              return (
                <linearGradient
                  key={`gradient-${item.key}`}
                  id={`grad-${item.key}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor={color} stopOpacity={0.65} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.25} />
                </linearGradient>
              );
            })}
            
            {/* Градиент для главного левого узла */}
            <linearGradient id="source-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1890ff" />
              <stop offset="100%" stopColor="#e8590c" />
            </linearGradient>
          </defs>

          {/* 1. Потоки (Связи Безье) */}
          {validItems.map((item, index) => {
            const leftSeg = leftSegments[index];
            const rightSeg = rightSegments[index];
            const isHovered = hoveredIndex === index;
            const isAnyHovered = hoveredIndex !== null;

            return (
              <path
                key={`flow-${item.key}`}
                d={getCurvePath(leftSeg.yStart, segEnd(leftSeg), rightSeg.yStart, segEnd(rightSeg))}
                fill={`url(#grad-${item.key})`}
                className={`sankey-flow ${isHovered ? 'active' : ''} ${isAnyHovered && !isHovered ? 'dimmed' : ''}`}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
              />
            );
          })}

          {/* 2. Левый узел (Источник - Располагаемая теплота) */}
          <g className="sankey-node-group">
            <rect
              x={leftX}
              y={topPadding}
              width={leftWidth}
              height={usableHeight}
              rx={6}
              fill="url(#source-grad)"
              className="sankey-node source"
            />
            {/* Текст источника */}
            <text
              x={leftX - 12}
              y={topPadding + usableHeight / 2}
              textAnchor="end"
              dominantBaseline="middle"
              className="sankey-node-label source-label"
            >
              {totalHeat.label}
            </text>
            <text
              x={leftX - 12}
              y={topPadding + usableHeight / 2 + 18}
              textAnchor="end"
              dominantBaseline="middle"
              className="sankey-node-value source-value"
            >
              {totalHeat.value.toLocaleString('ru-RU', { maximumFractionDigits: 0 })} {totalHeat.unit}
            </text>
          </g>

          {/* 3. Правые узлы (Приемники - Статьи расходов) */}
          {validItems.map((item, index) => {
            const rightSeg = rightSegments[index];
            const color = COLORS[index % COLORS.length];
            const isHovered = hoveredIndex === index;
            const isAnyHovered = hoveredIndex !== null;

            // Вычисляем позицию Y для текста лейбла
            const textY = rightSeg.yStart + rightSeg.height / 2;

            return (
              <g
                key={`node-group-${item.key}`}
                className="sankey-node-group"
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                {/* Прямоугольник узла */}
                <rect
                  x={rightX}
                  y={rightSeg.yStart}
                  width={rightWidth}
                  height={rightSeg.height}
                  rx={3}
                  fill={color}
                  className={`sankey-node sink ${isHovered ? 'active' : ''} ${isAnyHovered && !isHovered ? 'dimmed' : ''}`}
                />
                
                {/* Лейбл узла */}
                <text
                  x={rightX + rightWidth + 12}
                  y={textY}
                  dominantBaseline="middle"
                  className={`sankey-node-label sink-label ${isHovered ? 'active' : ''} ${isAnyHovered && !isHovered ? 'dimmed' : ''}`}
                >
                  {item.label.replace(/\(.+\)/, '').trim()}
                </text>
                
                {/* Значение узла */}
                <text
                  x={rightX + rightWidth + 12}
                  y={textY + 14}
                  dominantBaseline="middle"
                  className={`sankey-node-value sink-value ${isHovered ? 'active' : ''} ${isAnyHovered && !isHovered ? 'dimmed' : ''}`}
                >
                  {item.value.toLocaleString('ru-RU', { maximumFractionDigits: 0 })} {item.unit} ({item.percent.toFixed(1)}%)
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Интерактивная подсказка (Tooltip) */}
      <div className="sankey-tooltip-area">
        {hoveredIndex !== null ? (
          <div className="sankey-tooltip-content animate-fade-in">
            <span className="tooltip-dot" style={{ backgroundColor: COLORS[hoveredIndex % COLORS.length] }} />
            <span className="tooltip-label">
              <strong>{validItems[hoveredIndex].label}</strong>:
            </span>
            <span className="tooltip-value">
              {validItems[hoveredIndex].value.toLocaleString('ru-RU', { minimumFractionDigits: 2 })} {validItems[hoveredIndex].unit}
            </span>
            <span className="tooltip-percentage">
              ({validItems[hoveredIndex].percent.toFixed(2)}%)
            </span>
          </div>
        ) : (
          <div className="sankey-tooltip-placeholder">
            Наведите на поток или статью расходов для просмотра деталей
          </div>
        )}
      </div>
    </div>
  );
}

// Вспомогательная функция для безопасного вычисления высоты
function segEnd(segment) {
  return segment.yStart + Math.max(segment.height, 0.5);
}
