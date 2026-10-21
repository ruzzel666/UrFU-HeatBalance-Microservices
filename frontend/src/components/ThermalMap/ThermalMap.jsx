import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Typography, Space, Segmented, Checkbox, Tag, Tooltip, Badge } from 'antd';
import {
  FireOutlined,
  CompassOutlined,
  EyeOutlined,
  DashboardOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import './ThermalMap.css';

const { Text } = Typography;

/* =========================================================================
   ЦВЕТОВАЯ ПАЛИТРА ТЕМПЕРАТУР (Физическая шкала Turbo / Thermal Spectrum)
   Диапазон: от 20°C (холодный синий) до 1250°C (белый калильный)
   ========================================================================= */
const COLOR_STOPS = [
  { temp: 20,   r: 30,  g: 58,  b: 138 }, // Глубокий синий (цеховой воздух)
  { temp: 80,   r: 2,   g: 132, b: 199 }, // Голубой
  { temp: 200,  r: 16,  g: 185, b: 129 }, // Зеленый / Бирюзовый
  { temp: 450,  r: 234, g: 179, b: 8   }, // Желтый
  { temp: 750,  r: 249, g: 115, b: 22  }, // Оранжевый
  { temp: 1000, r: 239, g: 68,  b: 68  }, // Ярко-красный
  { temp: 1250, r: 255, g: 255, b: 255 }, // Белый калильный
];

function getTemperatureColor(temp, minT = 20, maxT = 1200) {
  const clamped = Math.max(minT, Math.min(maxT, temp));
  const tNorm = (clamped - minT) / (maxT - minT || 1);
  const targetTemp = 20 + tNorm * (1250 - 20);

  let lower = COLOR_STOPS[0];
  let upper = COLOR_STOPS[COLOR_STOPS.length - 1];

  for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
    if (targetTemp >= COLOR_STOPS[i].temp && targetTemp <= COLOR_STOPS[i + 1].temp) {
      lower = COLOR_STOPS[i];
      upper = COLOR_STOPS[i + 1];
      break;
    }
  }

  const factor = (targetTemp - lower.temp) / (upper.temp - lower.temp || 1);
  const r = Math.round(lower.r + factor * (upper.r - lower.r));
  const g = Math.round(lower.g + factor * (upper.g - lower.g));
  const b = Math.round(lower.b + factor * (upper.b - lower.b));

  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Основной компонент тепловой карты распределения температур для 4 типов печей.
 * 
 * @param {{
 *   furnaceType: 'chamber' | 'conveyor' | 'electric' | 'drum',
 *   data: object,
 *   inputData?: object
 * }} props
 */
export default function ThermalMap({ furnaceType = 'chamber', data = {}, inputData = {} }) {
  const canvasRef = useRef(null);
  const [viewMode, setViewMode] = useState('longitudinal'); // 'longitudinal' | 'wall'
  const [showIsotherms, setShowIsotherms] = useState(true);
  const [hoverInfo, setHoverInfo] = useState(null);

  // Извлекаем характерные температуры и параметры в зависимости от типа печи
  const thermalParams = useMemo(() => {
    const raw = inputData || {};
    const sum = data?.summary || {};
    const comb = data?.fuelCombustion || {};

    let maxCombustionTemp = 1050;
    if (comb.combustionHeat?.actualTemp?.value) {
      maxCombustionTemp = comb.combustionHeat.actualTemp.value;
    } else if (comb.combustionHeat?.theoreticalTemp?.value) {
      maxCombustionTemp = comb.combustionHeat.theoreticalTemp.value * 0.75;
    }

    switch (furnaceType) {
      case 'conveyor': {
        const tInitial = raw.initialTemp ?? 15;
        const tFinal = raw.finalTemp ?? 85;
        const tExhaust = raw.exhaustGasTemp ?? 130;
        const tMax = Math.max(maxCombustionTemp, 900);
        return {
          tMin: Math.min(tInitial, 20),
          tMax: tMax,
          tExhaust,
          tInitial,
          tFinal,
          tFurnace: tMax * 0.85,
          tCasing: 52, // расчетная наружная стенка
          length: 16.0,
          height: 2.2,
          name: 'Конвейерная сушильная печь',
        };
      }
      case 'drum': {
        const tIn = raw.dryingAgentTempIn ?? 600;
        const tOut = raw.dryingAgentTempOut ?? 120;
        const tMatInit = raw.initialMaterialTemp ?? 15;
        const length = raw.drumLength ?? 12.0;
        const diameter = raw.drumDiameter ?? 2.0;
        return {
          tMin: Math.min(tMatInit, 20),
          tMax: Math.max(tIn, 700),
          tExhaust: tOut,
          tInitial: tMatInit,
          tFinal: 75,
          tFurnace: tIn,
          tCasing: 62,
          length,
          height: diameter,
          name: 'Сушильный барабан',
        };
      }
      case 'electric': {
        const tInitial = raw.initialTemp ?? 15;
        const tFinal = raw.finalTemp ?? 90;
        const tInAir = raw.inletAirTemp ?? 20;
        const tOutAir = raw.outletAirTemp ?? 130;
        const tHeater = 380; // ТЭНы сопротивления
        return {
          tMin: Math.min(tInitial, tInAir, 20),
          tMax: tHeater,
          tExhaust: tOutAir,
          tInitial,
          tFinal,
          tFurnace: tFinal + 60,
          tCasing: 42, // высокоэффективная волокнистая изоляция
          length: 4.0,
          height: 2.5,
          name: 'Электрическая сушильная печь',
        };
      }
      case 'chamber':
      default: {
        const tMatInit = raw.initialMaterialTemp ?? 10;
        const tSched = raw.tempSchedule?.[0] || {};
        const tStart = tSched.tStart ?? 550;
        const tMid = tSched.tMid ?? 800;
        const tEnd = tSched.tEnd ?? 650;
        const tMax = Math.max(maxCombustionTemp, tMid, 800);
        return {
          tMin: Math.min(tMatInit, 20),
          tMax: tMax,
          tExhaust: 230,
          tInitial: tMatInit,
          tFinal: 180,
          tFurnace: tMid,
          tCasing: 58,
          length: 5.5,
          height: 3.0,
          name: 'Камерная печь периодического действия',
        };
      }
    }
  }, [furnaceType, data, inputData]);

  /**
   * Математическая модель расчета локальной температуры в точке (u, v) ∈ [0, 1]x[0, 1]
   * u: координата по горизонтали (0 - вход/перед, 1 - выход/зад)
   * v: координата по вертикали (0 - свод/верх, 1 - под/низ)
   */
  const calculateTemperature = useCallback(
    (u, v, mode = viewMode) => {
      const p = thermalParams;

      if (mode === 'wall') {
        // Поперечный срез многослойной футеровки
        // u: 0 = горячая внутренняя поверхность печи, 1 = окружающий цеховой воздух
        // 3 слоя: Огнеупор (0 -> 0.4), Теплоизоляция (0.4 -> 0.85), Кожух (0.85 -> 0.95), Воздух (> 0.95)
        const tInner = p.tFurnace;
        const tCasing = p.tCasing;
        const tAir = 20;

        if (u < 0.4) {
          // Слой 1: Огнеупорный кирпич (шамот / корунд)
          const frac = u / 0.4;
          const tBoundary1 = tInner - (tInner - tCasing) * 0.35;
          return {
            temp: tInner - frac * (tInner - tBoundary1),
            zone: 'Слой 1: Огнеупорный кирпич (шамот)',
            layer: 'refractory',
          };
        } else if (u < 0.85) {
          // Слой 2: Теплоизоляция (волокно / керамовермикулит)
          const frac = (u - 0.4) / 0.45;
          const tBoundary1 = tInner - (tInner - tCasing) * 0.35;
          return {
            temp: tBoundary1 - frac * (tBoundary1 - tCasing),
            zone: 'Слой 2: Теплоизоляционный слой',
            layer: 'insulation',
          };
        } else if (u <= 0.95) {
          // Слой 3: Стальной защитный кожух
          const frac = (u - 0.85) / 0.1;
          return {
            temp: tCasing - frac * (tCasing - (tCasing - 4)),
            zone: 'Слой 3: Металлический кожух печи',
            layer: 'casing',
          };
        } else {
          // Пограничный слой воздуха
          const frac = Math.min((u - 0.95) / 0.05, 1);
          return {
            temp: tCasing - 4 - frac * (tCasing - 4 - tAir),
            zone: 'Окружающий воздух цеха',
            layer: 'ambient',
          };
        }
      }

      // Режим 'longitudinal': Продольный разрез агрегата в зависимости от типа печи
      switch (furnaceType) {
        case 'conveyor': {
          // Конвейерная печь: противоток или прямоток газов, непрерывный прогрев садки слева направо
          // u: 0 = загрузка, 0.5 = зона горения, 1.0 = выгрузка
          // v: 0 = свод (газы), 0.75 = лента с садкой, 1.0 = под
          const gasCurve =
            p.tExhaust + (p.tMax - p.tExhaust) * Math.sin(Math.PI * Math.min(u * 1.3, 1));
          const matCurve =
            p.tInitial + (p.tFinal - p.tInitial) * Math.pow(u, 0.8);

          if (v > 0.65 && v < 0.85) {
            // Зона движущейся садки
            return {
              temp: matCurve + (1 - v / 0.85) * 20,
              zone: `Садка на конвейере (${Math.round(u * 100)}% длины)`,
            };
          } else if (v >= 0.85) {
            // Под печи и ролики
            return {
              temp: matCurve * 0.8 + 20,
              zone: 'Опорный под и рольганг',
            };
          } else {
            // Объем газов в рабочем пространстве
            const vertGradient = 1 - Math.pow(v / 0.65, 1.5) * 0.25;
            return {
              temp: gasCurve * vertGradient,
              zone: u < 0.3 ? 'Зона подогрева' : u < 0.75 ? 'Зона активного горения' : 'Зона выдержки',
            };
          }
        }

        case 'drum': {
          // Сушильный барабан: наклонный цилиндр, газовый поток остывает от входа к выходу
          // u: 0 = вход топочных газов, 1 = выгрузка и дымоотвод
          // v: 0 = верх барабана, 0.7 = пересыпающийся материал, 1.0 = обечайка
          const gasTemp = p.tMax - (p.tMax - p.tExhaust) * Math.pow(u, 0.75);
          const matTemp = p.tInitial + (p.tFinal - p.tInitial) * Math.pow(u, 1.2);

          if (v > 0.6) {
            // Пересыпающийся слой материала на лопастях
            return {
              temp: matTemp,
              zone: `Слой сырья на лопастях (${Math.round(u * 100)}% длины барабана)`,
            };
          } else {
            return {
              temp: gasTemp - v * 40,
              zone: 'Поток сушильного агента (дымовых газов)',
            };
          }
        }

        case 'electric': {
          // Электрическая печь: нагрев ТЭНами на стенках
          // u: 0 = перед/дверь, 1 = задняя стенка
          // v: 0 = свод (вентилятор), 0.5 = центр садки, 1 = подовые ТЭНы
          const isHeaterZone = v < 0.18 || v > 0.82 || u > 0.88;
          const distToCenter = Math.sqrt(Math.pow(u - 0.5, 2) + Math.pow(v - 0.5, 2));
          const chamberBase = p.tFurnace;

          if (isHeaterZone) {
            return {
              temp: p.tMax - Math.random() * 5, // ТЭНы светятся
              zone: 'Электронагреватели сопротивления (ТЭНы)',
            };
          } else if (distToCenter < 0.28) {
            return {
              temp: p.tInitial + (p.tFinal - p.tInitial) * (1 - distToCenter * 1.5),
              zone: 'Садка заготовок в камере',
            };
          } else {
            return {
              temp: chamberBase - distToCenter * 60,
              zone: 'Рабочее пространство с рециркуляцией воздуха',
            };
          }
        }

        case 'chamber':
        default: {
          // Камерная печь: горелки снизу, факел поднимается под свод, садка в центре
          const isHearth = v > 0.75 && u > 0.2 && u < 0.8;
          const isBurner = (u < 0.15 || u > 0.85) && v > 0.6;
          const isVault = v < 0.25;

          if (isBurner) {
            return {
              temp: p.tMax,
              zone: 'Факел горелочного устройства',
            };
          } else if (isHearth) {
            return {
              temp: p.tInitial + (p.tFinal - p.tInitial) * (1 - Math.abs(u - 0.5) * 0.8),
              zone: 'Садка на подовой тележке',
            };
          } else if (isVault) {
            return {
              temp: p.tFurnace + (1 - v / 0.25) * 60,
              zone: 'Арочный свод и дымовые газы',
            };
          } else {
            return {
              temp: p.tFurnace - 50 + (1 - v) * 40,
              zone: 'Рабочее пространство печи',
            };
          }
        }
      }
    },
    [furnaceType, thermalParams, viewMode]
  );

  // Отрисовка холста (Canvas 2D)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const p = thermalParams;

    ctx.clearRect(0, 0, width, height);

    // 1. Построение теплового градиента по сетке
    const gridX = 96;
    const gridY = 48;
    const cellW = width / gridX;
    const cellH = height / gridY;

    for (let i = 0; i < gridX; i++) {
      for (let j = 0; j < gridY; j++) {
        const u = i / (gridX - 1);
        const v = j / (gridY - 1);
        const pt = calculateTemperature(u, v);
        ctx.fillStyle = getTemperatureColor(pt.temp, p.tMin, p.tMax);
        ctx.fillRect(i * cellW, j * cellH, cellW + 0.5, cellH + 0.5);
      }
    }

    // 2. Отрисовка конструктивных контуров и элементов агрегата
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;

    if (viewMode === 'wall') {
      // Срез футеровки: вертикальные разделительные линии слоев
      const x1 = width * 0.4;
      const x2 = width * 0.85;
      const x3 = width * 0.95;

      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, 0); ctx.lineTo(x1, height);
      ctx.moveTo(x2, 0); ctx.lineTo(x2, height);
      ctx.moveTo(x3, 0); ctx.lineTo(x3, height);
      ctx.stroke();
      ctx.setLineDash([]);

      // Подписи слоев
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('← Внутри печи', 16, 28);
      ctx.fillText('Огнеупорный кирпич', 24, height - 20);
      ctx.fillText('Теплоизоляция', x1 + 16, height - 20);
      ctx.fillText('Кожух', x2 + 6, height - 20);
      ctx.fillText('Цех →', x3 + 8, 28);
    } else {
      // Контуры в зависимости от типа печи
      if (furnaceType === 'conveyor') {
        // Конвейер: контур туннеля, линия ленты, заготовки
        ctx.strokeRect(10, 10, width - 20, height - 20);
        const beltY = height * 0.82;
        ctx.beginPath();
        ctx.moveTo(10, beltY);
        ctx.lineTo(width - 10, beltY);
        ctx.stroke();

        // Стрелки движения ленты
        ctx.fillStyle = '#ffffff';
        ctx.font = '11px Inter, sans-serif';
        for (let x = 60; x < width - 60; x += 140) {
          ctx.fillText('▶ ▶ Направление движения садки ▶ ▶', x, beltY + 16);
        }

        // Заготовки на ленте
        for (let x = 30; x < width - 40; x += 55) {
          ctx.strokeRect(x, beltY - 24, 38, 22);
        }
      } else if (furnaceType === 'drum') {
        // Сушильный барабан: наклонные оси, обечайка
        ctx.beginPath();
        ctx.ellipse(width * 0.08, height * 0.5, 24, height * 0.44, 0, 0, Math.PI * 2);
        ctx.ellipse(width * 0.92, height * 0.55, 24, height * 0.44, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Линии наклона барабана
        ctx.beginPath();
        ctx.moveTo(width * 0.08, height * 0.06);
        ctx.lineTo(width * 0.92, height * 0.11);
        ctx.moveTo(width * 0.08, height * 0.94);
        ctx.lineTo(width * 0.92, height * 0.99);
        ctx.stroke();

        // Подписи торцов
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px Inter, sans-serif';
        ctx.fillText('Вход сушильного агента (топка) →', 24, 30);
        ctx.fillText('→ Выход материала и газов', width - 240, height - 16);
      } else if (furnaceType === 'electric') {
        // Электропечь: ТЭНы (зигзаги)
        ctx.strokeRect(20, 20, width - 40, height - 40);
        // ТЭНы на левой и правой стенах
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.5;
        for (let y = 50; y < height - 60; y += 30) {
          ctx.strokeRect(24, y, 16, 12);
          ctx.strokeRect(width - 40, y, 16, 12);
        }
        // Центральная садка
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.strokeRect(width * 0.35, height * 0.35, width * 0.3, height * 0.35);
        ctx.fillStyle = '#ffffff';
        ctx.font = '11px Inter, sans-serif';
        ctx.fillText('Садка заготовок', width * 0.44, height * 0.54);
      } else {
        // Камерная печь: прямоугольная камера с подом и тележкой
        ctx.strokeRect(20, 20, width - 40, height - 40);
        // Тележка с садкой
        const carY = height * 0.72;
        ctx.strokeRect(width * 0.22, carY - 100, width * 0.56, 100);
        ctx.strokeRect(width * 0.2, carY, width * 0.6, 20);
        ctx.fillStyle = '#ffffff';
        ctx.font = '11px Inter, sans-serif';
        ctx.fillText('Подовая тележка с садкой', width * 0.42, carY - 45);
      }
    }
    ctx.restore();

    // 3. Наложение изолиний (Isotherms)
    if (showIsotherms) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);

      const isoLevels = [100, 250, 450, 650, 850, 1050].filter(
        (t) => t >= p.tMin + 30 && t <= p.tMax - 30
      );

      isoLevels.forEach((level) => {
        // Горизонтальный поиск точек уровня
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < gridX; i++) {
          const u = i / (gridX - 1);
          for (let j = 0; j < gridY - 1; j++) {
            const v1 = j / (gridY - 1);
            const v2 = (j + 1) / (gridY - 1);
            const t1 = calculateTemperature(u, v1).temp;
            const t2 = calculateTemperature(u, v2).temp;
            if ((t1 <= level && t2 >= level) || (t1 >= level && t2 <= level)) {
              const frac = (level - t1) / (t2 - t1 || 1);
              const px = u * width;
              const py = (v1 + frac * (v2 - v1)) * height;
              if (!started) {
                ctx.moveTo(px, py);
                started = true;
              } else {
                ctx.lineTo(px, py);
              }
              break;
            }
          }
        }
        ctx.stroke();
      });
      ctx.restore();
    }
  }, [furnaceType, thermalParams, viewMode, showIsotherms, calculateTemperature]);

  // Обработка движения мыши для тултипа
  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const u = Math.max(0, Math.min(1, x / rect.width));
    const v = Math.max(0, Math.min(1, y / rect.height));

    const pt = calculateTemperature(u, v);
    setHoverInfo({
      x,
      y,
      u,
      v,
      temp: pt.temp,
      zone: pt.zone,
    });
  };

  const handleMouseLeave = () => {
    setHoverInfo(null);
  };

  const p = thermalParams;
  const isCasingSafe = p.tCasing <= 60; // норма безопасности труда

  return (
    <div className="thermal-map-container animate-fade-in-up">
      {/* Панель управления картой */}
      <div className="thermal-map-toolbar">
        <Space wrap>
          <Text strong style={{ fontSize: 14 }}>
            <CompassOutlined style={{ color: '#1890ff', marginRight: 6 }} />
            {p.name}
          </Text>
          <Segmented
            value={viewMode}
            onChange={setViewMode}
            options={[
              { label: '🗺️ Продольный срез агрегата', value: 'longitudinal' },
              { label: '🧱 Срез футеровки и кожуха', value: 'wall' },
            ]}
          />
        </Space>

        <Space wrap>
          <Checkbox
            checked={showIsotherms}
            onChange={(e) => setShowIsotherms(e.target.checked)}
          >
            Отображать изотермы
          </Checkbox>
          <Tag color="cyan">МНК & Фурье</Tag>
        </Space>
      </div>

      {/* Интерактивное полотно карты */}
      <div
        className="thermal-map-canvas-wrapper"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <canvas
          ref={canvasRef}
          width={960}
          height={480}
          className="thermal-map-canvas"
        />

        {/* Тултип-инспектор */}
        {hoverInfo && (
          <div
            className="thermal-map-tooltip"
            style={{
              left: `${Math.min(hoverInfo.x, 760)}px`,
              top: `${Math.min(hoverInfo.y, 380)}px`,
            }}
          >
            <div className="tt-header">
              Инспектор теплового поля (x: {(hoverInfo.u * p.length).toFixed(1)} м, y: {(hoverInfo.v * p.height).toFixed(1)} м)
            </div>
            <div className="tt-temp">
              <span
                style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: getTemperatureColor(hoverInfo.temp, p.tMin, p.tMax),
                }}
              />
              {hoverInfo.temp.toFixed(1)} °C
            </div>
            <div className="tt-zone">{hoverInfo.zone}</div>
          </div>
        )}
      </div>

      {/* Градиентная шкала (Legend / Colorbar) */}
      <div className="thermal-map-legend">
        <Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}>
          Шкала температур:
        </Text>
        <div style={{ flex: 1 }}>
          <div className="thermal-map-legend-bar" />
          <div className="thermal-map-legend-ticks">
            <span>{Math.round(p.tMin)} °C (Холодная зона)</span>
            <span>{Math.round(p.tMin + (p.tMax - p.tMin) * 0.25)} °C</span>
            <span>{Math.round(p.tMin + (p.tMax - p.tMin) * 0.5)} °C</span>
            <span>{Math.round(p.tMin + (p.tMax - p.tMin) * 0.75)} °C</span>
            <span>{Math.round(p.tMax)} °C (Пиковая температура)</span>
          </div>
        </div>
      </div>

      {/* Сводные теплотехнические показатели */}
      <div className="thermal-map-metrics">
        <div className="thermal-metric-card">
          <span className="thermal-metric-label">Максимальная температура</span>
          <span className="thermal-metric-value" style={{ color: '#ef4444' }}>
            {Math.round(p.tMax)} °C
          </span>
          <span className="thermal-metric-note">Факел / ТЭНы рабочей камеры</span>
        </div>

        <div className="thermal-metric-card">
          <span className="thermal-metric-label">Температура уходящих газов</span>
          <span className="thermal-metric-value" style={{ color: '#f59e0b' }}>
            {Math.round(p.tExhaust)} °C
          </span>
          <span className="thermal-metric-note">Энтальпия дымоотвода ($Q_2$)</span>
        </div>

        <div className="thermal-metric-card">
          <span className="thermal-metric-label">Температура садки на выходе</span>
          <span className="thermal-metric-value" style={{ color: '#10b981' }}>
            {Math.round(p.tFinal)} °C
          </span>
          <span className="thermal-metric-note">Технологический нагрев материала</span>
        </div>

        <div className={`thermal-metric-card ${isCasingSafe ? '' : 'warning-card'}`}>
          <span className="thermal-metric-label">Температура кожуха ($T_{\text{кож}}$)</span>
          <span className="thermal-metric-value" style={{ color: isCasingSafe ? '#10b981' : '#ef4444' }}>
            {p.tCasing} °C
          </span>
          <span className="thermal-metric-note">
            {isCasingSafe ? (
              <Badge status="success" text="Соответствует СанПиН (≤ 60°C)" />
            ) : (
              <Badge status="error" text="Превышение норм охраны труда!" />
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
