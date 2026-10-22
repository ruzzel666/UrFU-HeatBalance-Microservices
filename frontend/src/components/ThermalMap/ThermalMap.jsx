import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Typography, Space, Segmented, Checkbox, Tag, Badge, Slider, Button, Tooltip } from 'antd';
import {
  CompassOutlined,
  ReloadOutlined,
  BlockOutlined,
  SlidersOutlined,
  EyeOutlined,
  FieldTimeOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  StepBackwardOutlined,
  FastForwardOutlined,
  FireOutlined,
} from '@ant-design/icons';
import './ThermalMap.css';

const { Text } = Typography;

/* =========================================================================
   ЦВЕТОВАЯ ПАЛИТРА ТЕМПЕРАТУР (Шкала Turbo / Thermal Spectrum)
   Диапазон: от 20°C (холодный синий) до 1250°C (белый калильный)
   ========================================================================= */
const COLOR_STOPS = [
  { temp: 20,   r: 30,  g: 58,  b: 138 }, // Синий
  { temp: 80,   r: 2,   g: 132, b: 199 }, // Голубой
  { temp: 200,  r: 16,  g: 185, b: 129 }, // Зеленый / Бирюзовый
  { temp: 450,  r: 234, g: 179, b: 8   }, // Желтый
  { temp: 750,  r: 249, g: 115, b: 22  }, // Оранжевый
  { temp: 1000, r: 239, g: 68,  b: 68  }, // Ярко-красный
  { temp: 1250, r: 255, g: 255, b: 255 }, // Белый калильный
];

function getTemperatureColorRgb(temp, minT = 20, maxT = 1200) {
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
  return {
    r: Math.round(lower.r + factor * (upper.r - lower.r)),
    g: Math.round(lower.g + factor * (upper.g - lower.g)),
    b: Math.round(lower.b + factor * (upper.b - lower.b)),
  };
}

function getTemperatureColor(temp, minT = 20, maxT = 1200) {
  const c = getTemperatureColorRgb(temp, minT, maxT);
  return `rgb(${c.r}, ${c.g}, ${c.b})`;
}

/**
 * Проверка попадания точки (px, py) внутрь 2D-полигона (Ray-casting)
 */
function isPointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < (xj - xi) * (py - yi) / (yj - yi || 0.0001) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

export default function ThermalMap({
  furnaceType = 'chamber',
  data = {},
  inputData = {},
  sensors = [],
  activeSensorId = null,
  onSelectSensor = null,
}) {
  const canvasRef = useRef(null);
  const [viewMode, setViewMode] = useState('longitudinal'); // 'longitudinal' | 'wall' | '3d'
  const [showIsotherms, setShowIsotherms] = useState(true);
  const [hoverInfo, setHoverInfo] = useState(null);

  // Состояние 3D-камеры и интерактивности
  const [rotX, setRotX] = useState(0.38); // pitch
  const [rotY, setRotY] = useState(-0.62); // yaw
  const [zoom, setZoom] = useState(1.0);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [clipping, setClipping] = useState(40); // 0% - 100% срез корпуса
  const [autoRotate, setAutoRotate] = useState(false);
  const [showThermalGrid, setShowThermalGrid] = useState(true);
  const [wireframe, setWireframe] = useState(false);

  // Ссылки на управление мышью для 3D
  const isDraggingRef = useRef(false);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const animFrameIdRef = useRef(null);

  // Состояние динамики нестационарного прогрева садки во времени (Time-lapse)
  const [showTimeControls, setShowTimeControls] = useState(false);
  const [timeProgress, setTimeProgress] = useState(100); // 0% - 100% технологического цикла
  const [isTimePlaying, setIsTimePlaying] = useState(false);
  const [timeSpeed, setTimeSpeed] = useState(1); // 1x, 2x, 5x

  // Анимационный таймлайн для воспроизведения прогрева садки
  useEffect(() => {
    if (!isTimePlaying) return;

    let lastTime = performance.now();
    let animId;

    const tick = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      setTimeProgress((prev) => {
        // Полный цикл длится 20 секунд при скорости 1x
        const step = (100 / 20) * timeSpeed * dt;
        const next = prev + step;
        if (next >= 100) {
          setIsTimePlaying(false);
          return 100;
        }
        return next;
      });

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [isTimePlaying, timeSpeed]);

  // Извлекаем характерные температуры и параметры в зависимости от типа печи с учётом показаний датчиков
  const thermalParams = useMemo(() => {
    const raw = inputData || {};
    const comb = data?.fuelCombustion || {};

    let maxCombustionTemp = 1050;
    if (comb.combustionHeat?.actualTemp?.value) {
      maxCombustionTemp = comb.combustionHeat.actualTemp.value;
    } else if (comb.combustionHeat?.theoreticalTemp?.value) {
      maxCombustionTemp = comb.combustionHeat.theoreticalTemp.value * 0.75;
    }

    // Извлечение живых показаний датчиков телеметрии
    let liveMax = null;
    let liveExhaust = null;
    let liveInitial = null;
    let liveFinal = null;
    let liveCasing = null;

    if (sensors && sensors.length > 0) {
      sensors.forEach((s) => {
        if (typeof s.value !== 'number') return;
        const sid = (s.id || '').toLowerCase();
        if (sid.includes('vault') || sid.includes('firing') || sid.includes('gas_inlet') || sid.includes('heater')) {
          liveMax = s.value;
        } else if (sid.includes('exhaust') || sid.includes('flue') || sid.includes('outlet_air')) {
          liveExhaust = s.value;
        } else if (sid.includes('inlet_material') || sid.includes('feed') || sid.includes('material_feed')) {
          liveInitial = s.value;
        } else if (sid.includes('workpiece') || sid.includes('outlet_material') || sid.includes('discharge') || sid.includes('basket')) {
          liveFinal = s.value;
        } else if (sid.includes('casing') || sid.includes('shell')) {
          liveCasing = s.value;
        }
      });
    }

    switch (furnaceType) {
      case 'conveyor': {
        const tInitial = liveInitial ?? (raw.initialTemp ?? 15);
        const tFinal = liveFinal ?? (raw.finalTemp ?? 85);
        const tExhaust = liveExhaust ?? (raw.exhaustGasTemp ?? 130);
        const tMax = liveMax ?? Math.max(maxCombustionTemp, 900);
        return {
          tMin: Math.min(tInitial, 20),
          tMax: tMax,
          tExhaust,
          tInitial,
          tFinal,
          tFurnace: tMax * 0.85,
          tCasing: liveCasing ?? 52,
          length: 16.0,
          height: 2.2,
          depth: 2.4,
          name: 'Конвейерная сушильная печь',
        };
      }
      case 'drum': {
        const tIn = liveMax ?? (raw.dryingAgentTempIn ?? 600);
        const tOut = liveExhaust ?? (raw.dryingAgentTempOut ?? 120);
        const tMatInit = liveInitial ?? (raw.initialMaterialTemp ?? 15);
        const length = raw.drumLength ?? 12.0;
        const diameter = raw.drumDiameter ?? 2.0;
        return {
          tMin: Math.min(tMatInit, 20),
          tMax: Math.max(tIn, 700),
          tExhaust: tOut,
          tInitial: tMatInit,
          tFinal: liveFinal ?? 75,
          tFurnace: tIn,
          tCasing: liveCasing ?? 62,
          length,
          height: diameter,
          depth: diameter,
          name: 'Сушильный барабан',
        };
      }
      case 'electric': {
        const tInitial = liveInitial ?? (raw.initialTemp ?? 15);
        const tFinal = liveFinal ?? (raw.finalTemp ?? 90);
        const tInAir = raw.inletAirTemp ?? 20;
        const tOutAir = liveExhaust ?? (raw.outletAirTemp ?? 130);
        const tHeater = liveMax ?? 380;
        return {
          tMin: Math.min(tInitial, tInAir, 20),
          tMax: tHeater,
          tExhaust: tOutAir,
          tInitial,
          tFinal,
          tFurnace: tFinal + 60,
          tCasing: liveCasing ?? 42,
          length: 4.0,
          height: 2.5,
          depth: 2.2,
          name: 'Электрическая сушильная печь',
        };
      }
      case 'chamber':
      default: {
        const tMatInit = liveInitial ?? (raw.initialMaterialTemp ?? 10);
        const tSched = raw.tempSchedule?.[0] || {};
        const tMid = liveFinal ?? (tSched.tMid ?? 800);
        const tMax = liveMax ?? Math.max(maxCombustionTemp, tMid, 800);
        return {
          tMin: Math.min(tMatInit, 20),
          tMax: tMax,
          tExhaust: liveExhaust ?? 230,
          tInitial: tMatInit,
          tFinal: liveFinal ?? 180,
          tFurnace: tMid,
          tCasing: liveCasing ?? 58,
          length: 5.5,
          height: 3.0,
          depth: 3.2,
          name: 'Камерная печь периодического действия',
        };
      }
    }
  }, [furnaceType, data, inputData, sensors]);

  // Модель нестационарной теплопроводности (Fourier / Biot) нагрева садки во времени
  const timeModel = useMemo(() => {
    const tau = (showTimeControls ? timeProgress : 100) / 100; // [0, 1]

    let totalMinutes = 240; // 4.0 часа для камерной
    if (furnaceType === 'conveyor') totalMinutes = 60;
    else if (furnaceType === 'electric') totalMinutes = 150;
    else if (furnaceType === 'drum') totalMinutes = 30;

    const currentMinutes = Math.round(tau * totalMinutes);
    const hours = Math.floor(currentMinutes / 60);
    const mins = currentMinutes % 60;
    const timeFormatted = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    const totalFormatted = `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;

    const tInit = thermalParams.tInitial;
    const tTarget = furnaceType === 'chamber' ? Math.round(thermalParams.tFurnace * 0.92) : thermalParams.tFinal;
    const tFurnaceTarget = thermalParams.tFurnace;
    const tCasingTarget = thermalParams.tCasing;
    const tMaxTarget = thermalParams.tMax;

    // Поверхность: быстрый радиационно-конвективный прогрев внешних слоёв заготовки
    const phiSurface = 1 - Math.exp(-3.5 * Math.pow(tau, 1.05));
    const tSurface = Math.round(tInit + (tTarget - tInit) * phiSurface);

    // Сердцевина (ядро садки): отставание по закону Фурье из-за термической массивности
    const delayedTau = Math.max(0, tau - 0.08);
    const phiCore = delayedTau > 0 ? 1 - Math.exp(-2.2 * Math.pow(delayedTau, 1.25)) : 0;
    const tCore = Math.round(tInit + (tTarget - tInit) * phiCore);

    // Термический градиент и перепад напряжений в теле заготовки
    const deltaT = Math.max(0, tSurface - tCore);

    // Динамический прогрев рабочего пространства и кожуха
    const phiFurnace = 1 - Math.exp(-4.2 * Math.pow(tau, 0.95));
    const tFurnaceDynamic = Math.round(20 + (tFurnaceTarget - 20) * phiFurnace);

    const phiMax = 1 - Math.exp(-5.0 * Math.pow(tau, 0.9));
    const tMaxDynamic = Math.round(20 + (tMaxTarget - 20) * phiMax);

    const phiCasing = 1 - Math.exp(-1.8 * Math.pow(tau, 1.3));
    const tCasingDynamic = Math.round(20 + (tCasingTarget - 20) * phiCasing);

    // Технологические фазы и стадии напряжённого состояния
    let stageName = 'Посадочный период (холодная заготовка)';
    let stageColor = 'default';
    let stressStatus = 'Равномерно холодная заготовка';
    let stressLevel = 'success';

    if (tau < 0.15) {
      stageName = 'Посадочный период (прогрев поверхности)';
      stageColor = 'processing';
      stressStatus = 'Рост температурного перепада (ΔT)';
      stressLevel = 'processing';
    } else if (tau < 0.55) {
      stageName = 'Интенсивный прогрев садки';
      stageColor = 'warning';
      stressStatus = '⚠️ Пик термических напряжений (ΔT max)';
      stressLevel = 'warning';
    } else if (tau < 0.85) {
      stageName = 'Прогрев массивного ядра (томильный период)';
      stageColor = 'orange';
      stressStatus = 'Релаксация термических напряжений';
      stressLevel = 'processing';
    } else {
      stageName = 'Изотермическая выдержка и выравнивание';
      stageColor = 'success';
      stressStatus = '✓ Равномерный прогрев (готово к выдаче)';
      stressLevel = 'success';
    }

    return {
      tau,
      timeProgress,
      currentMinutes,
      totalMinutes,
      timeFormatted,
      totalFormatted,
      tSurface,
      tCore,
      deltaT,
      tFurnaceDynamic,
      tMaxDynamic,
      tCasingDynamic,
      stageName,
      stageColor,
      stressStatus,
      stressLevel,
    };
  }, [showTimeControls, timeProgress, furnaceType, thermalParams]);

  /**
   * Математическая модель расчета 2D-температуры в точке (u, v) ∈ [0, 1]x[0, 1]
   */
  const calculateTemperature2D = useCallback(
    (u, v, mode = viewMode) => {
      const p = thermalParams;
      const isDynamic = showTimeControls;
      const tFurnaceEff = isDynamic ? timeModel.tFurnaceDynamic : p.tFurnace;
      const tCasingEff = isDynamic ? timeModel.tCasingDynamic : p.tCasing;
      const tMaxEff = isDynamic ? timeModel.tMaxDynamic : p.tMax;
      const tSurfaceEff = isDynamic ? timeModel.tSurface : p.tFinal;
      const tCoreEff = isDynamic ? timeModel.tCore : p.tInitial + (p.tFinal - p.tInitial) * 0.7;

      if (mode === 'wall') {
        const tInner = tFurnaceEff;
        const tCasing = tCasingEff;

        if (u < 0.4) {
          const frac = u / 0.4;
          const tBoundary1 = tInner - (tInner - tCasing) * 0.35;
          return {
            temp: tInner - frac * (tInner - tBoundary1),
            zone: 'Слой 1: Огнеупорный кирпич (шамот)',
          };
        } else if (u < 0.85) {
          const frac = (u - 0.4) / 0.45;
          const tBoundary1 = tInner - (tInner - tCasing) * 0.35;
          return {
            temp: tBoundary1 - frac * (tBoundary1 - tCasing),
            zone: 'Слой 2: Теплоизоляционный слой',
          };
        } else if (u <= 0.95) {
          const frac = (u - 0.85) / 0.1;
          return {
            temp: tCasing - frac * 4,
            zone: 'Слой 3: Металлический кожух печи',
          };
        } else {
          const frac = Math.min((u - 0.95) / 0.05, 1);
          return {
            temp: tCasing - 4 - frac * (tCasing - 24),
            zone: 'Окружающий воздух цеха',
          };
        }
      }

      switch (furnaceType) {
        case 'conveyor': {
          const gasCurve = p.tExhaust + (tMaxEff - p.tExhaust) * Math.sin(Math.PI * Math.min(u * 1.3, 1));
          const matCurve = isDynamic
            ? p.tInitial + (tSurfaceEff - p.tInitial) * Math.pow(u, 0.8)
            : p.tInitial + (p.tFinal - p.tInitial) * Math.pow(u, 0.8);

          if (v > 0.65 && v < 0.85) {
            return {
              temp: matCurve + (1 - v / 0.85) * 20,
              zone: isDynamic
                ? `Садка на конвейере (${Math.round(u * 100)}% длины: ${Math.round(matCurve)}°C)`
                : `Садка на конвейере (${Math.round(u * 100)}% длины)`,
            };
          } else if (v >= 0.85) {
            return {
              temp: matCurve * 0.8 + 20,
              zone: 'Опорный под и рольганг',
            };
          } else {
            const vertGradient = 1 - Math.pow(v / 0.65, 1.5) * 0.25;
            return {
              temp: gasCurve * vertGradient,
              zone: u < 0.3 ? 'Зона подогрева' : u < 0.75 ? 'Зона активного горения' : 'Зона выдержки',
            };
          }
        }

        case 'drum': {
          const gasTemp = tMaxEff - (tMaxEff - p.tExhaust) * Math.pow(u, 0.75);
          const matTemp = isDynamic
            ? p.tInitial + (tSurfaceEff - p.tInitial) * Math.pow(u, 1.2)
            : p.tInitial + (p.tFinal - p.tInitial) * Math.pow(u, 1.2);

          if (v > 0.6) {
            return {
              temp: matTemp,
              zone: isDynamic
                ? `Слой сырья (${Math.round(u * 100)}% пути: ${Math.round(matTemp)}°C)`
                : `Слой сырья на лопастях (${Math.round(u * 100)}% длины барабана)`,
            };
          } else {
            return {
              temp: gasTemp - v * 40,
              zone: 'Поток сушильного агента (дымовых газов)',
            };
          }
        }

        case 'electric': {
          const isHeaterZone = v < 0.18 || v > 0.82 || u > 0.88;
          const distToCenter = Math.sqrt(Math.pow(u - 0.5, 2) + Math.pow(v - 0.5, 2));

          if (isHeaterZone) {
            return {
              temp: tMaxEff - 10,
              zone: 'Электронагреватели сопротивления (ТЭНы)',
            };
          } else if (distToCenter < 0.28) {
            if (isDynamic) {
              const radFrac = Math.min(1, distToCenter / 0.28);
              const tempPiece = tCoreEff + (tSurfaceEff - tCoreEff) * radFrac;
              return {
                temp: tempPiece,
                zone: `Садка заготовок (Ядро: ${timeModel.tCore}°C, Пов: ${timeModel.tSurface}°C, ΔT: ${timeModel.deltaT}°C)`,
              };
            }
            return {
              temp: p.tInitial + (p.tFinal - p.tInitial) * (1 - distToCenter * 1.5),
              zone: 'Садка заготовок в камере',
            };
          } else {
            return {
              temp: tFurnaceEff - distToCenter * 60,
              zone: 'Рабочее пространство с рециркуляцией воздуха',
            };
          }
        }

        case 'chamber':
        default: {
          const isHearth = v > 0.75 && u > 0.2 && u < 0.8;
          const isBurner = (u < 0.15 || u > 0.85) && v > 0.6;
          const isVault = v < 0.25;

          if (isBurner) {
            return {
              temp: tMaxEff,
              zone: 'Факел горелочного устройства',
            };
          } else if (isHearth) {
            if (isDynamic) {
              const edgeDist = Math.abs(u - 0.5) / 0.3;
              const tempPiece = tCoreEff + (tSurfaceEff - tCoreEff) * Math.min(1, edgeDist * 1.1);
              return {
                temp: tempPiece,
                zone: `Садка на тележке (Ядро: ${timeModel.tCore}°C, Пов: ${timeModel.tSurface}°C, ΔT: ${timeModel.deltaT}°C)`,
              };
            }
            return {
              temp: p.tInitial + (p.tFinal - p.tInitial) * (1 - Math.abs(u - 0.5) * 0.8),
              zone: 'Садка на подовой тележке',
            };
          } else if (isVault) {
            return {
              temp: tFurnaceEff + (1 - v / 0.25) * 60,
              zone: 'Арочный свод и дымовые газы',
            };
          } else {
            return {
              temp: tFurnaceEff - 50 + (1 - v) * 40,
              zone: 'Рабочее пространство печи',
            };
          }
        }
      }
    },
    [furnaceType, thermalParams, viewMode, showTimeControls, timeModel]
  );

  /**
   * Генератор полигональной 3D-модели для каждого типа печи
   */
  const generate3DModel = useCallback(() => {
    const p = thermalParams;
    const isDynamic = showTimeControls;
    const tFurnaceEff = isDynamic ? timeModel.tFurnaceDynamic : p.tFurnace;
    const tCasingEff = isDynamic ? timeModel.tCasingDynamic : p.tCasing;
    const tMaxEff = isDynamic ? timeModel.tMaxDynamic : p.tMax;
    const tSurfaceEff = isDynamic ? timeModel.tSurface : p.tFinal;
    const tCoreEff = isDynamic ? timeModel.tCore : (furnaceType === 'chamber' ? p.tFurnace * 0.9 : p.tFinal);
    const faces = [];

    // Вспомогательная функция для добавления параллелепипеда (Box)
    const addBox = (minX, minY, minZ, maxX, maxY, maxZ, options = {}) => {
      const {
        color,
        temp = tCasingEff,
        label = 'Элемент конструкции',
        isCasing = false,
        cutAxis = 'z',
      } = options;

      const p000 = [minX, minY, minZ];
      const p100 = [maxX, minY, minZ];
      const p110 = [maxX, maxY, minZ];
      const p010 = [minX, maxY, minZ];
      const p001 = [minX, minY, maxZ];
      const p101 = [maxX, minY, maxZ];
      const p111 = [maxX, maxY, maxZ];
      const p011 = [minX, maxY, maxZ];

      const boxFaces = [
        { v: [p001, p101, p111, p011], normal: [0, 0, 1] },   // Front (+Z)
        { v: [p100, p000, p010, p110], normal: [0, 0, -1] },  // Back (-Z)
        { v: [p010, p011, p111, p110], normal: [0, 1, 0] },   // Top (+Y)
        { v: [p000, p100, p101, p001], normal: [0, -1, 0] },  // Bottom (-Y)
        { v: [p100, p110, p111, p101], normal: [1, 0, 0] },   // Right (+X)
        { v: [p000, p001, p011, p010], normal: [-1, 0, 0] },  // Left (-X)
      ];

      boxFaces.forEach((f) => {
        faces.push({
          vertices: f.v,
          normal: f.normal,
          color,
          temp,
          label,
          isCasing,
          cutAxis,
          center: [
            (minX + maxX) / 2,
            (minY + maxY) / 2,
            (minZ + maxZ) / 2,
          ],
        });
      });
    };

    switch (furnaceType) {
      case 'conveyor': {
        // --- КОНВЕЙЕРНАЯ ПЕЧЬ (3D) ---
        const L = 3.6, H = 1.0, W = 1.4;

        // Внешний каркас и кожух (открывается срезом)
        addBox(-L, -H, -W, L, H, W, {
          color: '#475569',
          temp: tCasingEff,
          label: 'Внешний кожух и каркас конвейерной печи',
          isCasing: true,
        });

        // Внутренний огнеупорный слой
        addBox(-L + 0.18, -H + 0.18, -W + 0.18, L - 0.18, H - 0.18, W - 0.18, {
          color: '#ca8a04',
          temp: tFurnaceEff,
          label: 'Огнеупорная футеровка рабочей камеры',
        });

        // Конвейерная лента
        addBox(-L - 0.4, -0.35, -0.65, L + 0.4, -0.28, 0.65, {
          color: '#334155',
          temp: isDynamic ? Math.round(20 + 65 * timeModel.tau) : 85,
          label: 'Движущаяся лента конвейера',
        });

        // Опорные стойки и ролики под лентой
        for (let x = -L + 0.5; x <= L - 0.5; x += 1.2) {
          addBox(x - 0.08, -H - 0.4, -W + 0.1, x + 0.08, -H, -W + 0.25, {
            color: '#1e293b',
            temp: 25,
            label: 'Опорная колонна каркаса',
          });
          addBox(x - 0.08, -H - 0.4, W - 0.25, x + 0.08, -H, W - 0.1, {
            color: '#1e293b',
            temp: 25,
            label: 'Опорная колонна каркаса',
          });
        }

        // Ряд нагреваемых заготовок на конвейере
        for (let x = -L + 0.4; x <= L - 0.4; x += 0.65) {
          const normX = (x + L) / (2 * L);
          const tPiece = isDynamic
            ? p.tInitial + (tSurfaceEff - p.tInitial) * Math.sin(Math.PI * Math.min(normX * 1.2, 1))
            : p.tInitial + (p.tMax - p.tInitial) * Math.sin(Math.PI * Math.min(normX * 1.2, 1));
          addBox(x - 0.18, -0.26, -0.35, x + 0.18, 0.12, 0.35, {
            color: getTemperatureColor(tPiece, p.tMin, p.tMax),
            temp: Math.round(tPiece),
            label: `Садка заготовок (${Math.round(normX * 100)}% пути: ${Math.round(tPiece)}°C)`,
          });
        }

        // Горелочные амбразуры и факелы в активной зоне
        for (let x = -0.8; x <= 0.8; x += 0.8) {
          addBox(x - 0.12, H - 0.22, -0.3, x + 0.12, H - 0.05, 0.3, {
            color: '#f97316',
            temp: tMaxEff,
            label: 'Сводовая скоростная горелка',
          });
          // Факел
          addBox(x - 0.08, 0.25, -0.18, x + 0.08, H - 0.22, 0.18, {
            color: '#fef08a',
            temp: tMaxEff,
            label: 'Факел горения топлива',
          });
        }
        break;
      }

      case 'drum': {
        // --- СУШИЛЬНЫЙ БАРАБАН (3D) ---
        const L = 3.6, R = 1.1;
        const segments = 16;
        const angleStep = (Math.PI * 2) / segments;
        const slope = 0.04; // наклон барабана

        // Цилиндрическая обечайка барабана
        for (let i = 0; i < segments; i++) {
          const a1 = i * angleStep;
          const a2 = (i + 1) * angleStep;

          const y1_in = Math.cos(a1) * R + slope * L;
          const z1_in = Math.sin(a1) * R;
          const y2_in = Math.cos(a2) * R + slope * L;
          const z2_in = Math.sin(a2) * R;

          const y1_out = Math.cos(a1) * R - slope * L;
          const z1_out = Math.sin(a1) * R;
          const y2_out = Math.cos(a2) * R - slope * L;
          const z2_out = Math.sin(a2) * R;

          // Определяем срез (front shell vs inner)
          const isFront = (z1_in + z2_in) / 2 > 0;
          const normAngle = (a1 + a2) / 2;
          const nx = 0;
          const ny = Math.cos(normAngle);
          const nz = Math.sin(normAngle);

          // Секция обечайки
          faces.push({
            vertices: [
              [-L, y1_in, z1_in],
              [L, y1_out, z1_out],
              [L, y2_out, z2_out],
              [-L, y2_in, z2_in],
            ],
            normal: [nx, ny, nz],
            color: '#3b82f6',
            temp: tCasingEff,
            label: 'Стальная обечайка вращающегося барабана',
            isCasing: isFront,
            center: [0, (y1_in + y2_out) / 2, (z1_in + z2_out) / 2],
          });
        }

        // Опорные бандажи (2 массивных кольца)
        [-L * 0.55, L * 0.55].forEach((bx) => {
          addBox(bx - 0.15, -R * 1.15, -R * 1.15, bx + 0.15, R * 1.15, R * 1.15, {
            color: '#94a3b8',
            temp: 65,
            label: 'Опорный кованый бандаж барабана',
          });
          // Опорные ролики
          addBox(bx - 0.12, -R * 1.35, -R * 0.65, bx + 0.12, -R * 1.1, -R * 0.35, {
            color: '#334155',
            temp: 45,
            label: 'Опорный ролик с подшипниковым узлом',
          });
          addBox(bx - 0.12, -R * 1.35, R * 0.35, bx + 0.12, -R * 1.1, R * 0.65, {
            color: '#334155',
            temp: 45,
            label: 'Опорный ролик с подшипниковым узлом',
          });
        });

        // Центральный зубчатый венец (Girth Gear)
        addBox(-0.18, -R * 1.25, -R * 1.25, 0.18, R * 1.25, R * 1.25, {
          color: '#eab308',
          temp: 60,
          label: 'Зубчатый венец привода вращения',
        });

        // Внутреннее пересыпающееся сырьё (видимо при срезе)
        for (let x = -L + 0.5; x <= L - 0.5; x += 0.8) {
          const frac = (x + L) / (2 * L);
          const tMat = isDynamic
            ? p.tInitial + (tSurfaceEff - p.tInitial) * frac
            : p.tInitial + (p.tFinal - p.tInitial) * frac;
          addBox(x - 0.3, -0.65, -0.5, x + 0.3, -0.15, 0.5, {
            color: getTemperatureColor(tMat, p.tMin, p.tMax),
            temp: Math.round(tMat),
            label: `Пересыпающийся слой материала (${Math.round(frac * 100)}% пути: ${Math.round(tMat)}°C)`,
          });
        }
        break;
      }

      case 'electric': {
        // --- ЭЛЕКТРИЧЕСКАЯ ПЕЧЬ (3D) ---
        const L = 1.6, H = 1.4, W = 1.5;

        // Внешний корпус печи со срезом
        addBox(-L, -H, -W, L, H, W, {
          color: '#475569',
          temp: tCasingEff,
          label: 'Внешний термоизолированный корпус электропечи',
          isCasing: true,
        });

        // Футеровка из каолинового волокна
        addBox(-L + 0.22, -H + 0.22, -W + 0.22, L - 0.22, H - 0.22, W - 0.22, {
          color: '#f59e0b',
          temp: tFurnaceEff,
          label: 'Керамоволокнистая футеровка (каолиновая вата)',
        });

        // Спирали ТЭНов (электронагреватели сопротивления на стенах)
        for (let y = -H + 0.45; y <= H - 0.45; y += 0.35) {
          // Левый ТЭН
          addBox(-L + 0.24, y - 0.05, -W + 0.35, -L + 0.32, y + 0.05, W - 0.35, {
            color: '#ef4444',
            temp: tMaxEff,
            label: 'Электронагреватель сопротивления (боковой ТЭН)',
          });
          // Правый ТЭН
          addBox(L - 0.32, y - 0.05, -W + 0.35, L - 0.24, y + 0.05, W - 0.35, {
            color: '#ef4444',
            temp: tMaxEff,
            label: 'Электронагреватель сопротивления (боковой ТЭН)',
          });
        }

        // Перфорированная решетка поддона
        addBox(-L + 0.35, -H + 0.35, -W + 0.35, L - 0.35, -H + 0.42, W - 0.35, {
          color: '#64748b',
          temp: isDynamic ? Math.round(tCoreEff * 0.85) : 110,
          label: 'Жаропрочный поддон садки',
        });

        // Садка цилиндрических заготовок в центре
        for (let x = -0.7; x <= 0.7; x += 0.7) {
          for (let z = -0.5; z <= 0.5; z += 0.5) {
            addBox(x - 0.22, -H + 0.45, z - 0.18, x + 0.22, 0.45, z + 0.18, {
              color: getTemperatureColor(tCoreEff, p.tMin, p.tMax),
              temp: tCoreEff,
              label: isDynamic
                ? `Термообрабатываемая заготовка садки (Ядро: ${timeModel.tCore}°C, Пов: ${timeModel.tSurface}°C)`
                : 'Термообрабатываемая заготовка садки',
            });
          }
        }

        // Вентилятор рециркуляции на своде
        addBox(-0.35, H, -0.35, 0.35, H + 0.45, 0.35, {
          color: '#0284c7',
          temp: 35,
          label: 'Электродвигатель циркуляционного вентилятора',
        });
        break;
      }

      case 'chamber':
      default: {
        // --- КАМЕРНАЯ ПЕЧЬ (3D) ---
        const L = 2.0, H = 1.5, W = 1.8;

        // Внешний стальной кожух с колоннами
        addBox(-L, -H, -W, L, H, W, {
          color: '#334155',
          temp: tCasingEff,
          label: 'Стальной каркас и кожух камерной печи',
          isCasing: true,
        });

        // Арочный свод
        addBox(-L, H, -W, L, H + 0.35, W, {
          color: '#ca8a04',
          temp: tFurnaceEff + 40,
          label: 'Арочный свод рабочей камеры',
          isCasing: true,
        });

        // Внутренняя шамотная кладка
        addBox(-L + 0.25, -H + 0.25, -W + 0.25, L - 0.25, H - 0.05, W - 0.25, {
          color: '#b45309',
          temp: tFurnaceEff,
          label: 'Внутренняя огнеупорная кладка (шамот ША-5)',
        });

        // Подовая выдвижная тележка
        addBox(-L + 0.4, -H + 0.05, -W + 0.4, L - 0.4, -H + 0.32, W - 0.4, {
          color: '#1e293b',
          temp: 140,
          label: 'Выкатная подовая тележка печи',
        });

        // Массивная садка в центре
        const sL = 1.1, sH = 0.7, sW = 0.9;
        addBox(-sL, -H + 0.35, -sW, sL, -H + 0.35 + sH, sW, {
          color: getTemperatureColor(tCoreEff, p.tMin, p.tMax),
          temp: tCoreEff,
          label: isDynamic
            ? `Массивная садка заготовок (Ядро: ${timeModel.tCore}°C, Пов: ${timeModel.tSurface}°C, ΔT: ${timeModel.deltaT}°C)`
            : 'Массивная садка огнеупоров/слитков',
        });

        // Горелочные факелы по бокам
        [-1.3, 1.3].forEach((gx) => {
          addBox(gx - 0.15, -H + 0.55, -W + 0.05, gx + 0.15, -H + 0.85, -W + 0.25, {
            color: '#ef4444',
            temp: tMaxEff,
            label: 'Газовая скоростная горелка',
          });
          // Факел
          addBox(gx - 0.18, -H + 0.5, -W + 0.25, gx + 0.18, -H + 0.9, 0.1, {
            color: '#fef08a',
            temp: tMaxEff,
            label: 'Турбулентный факел горения газа',
          });
        });
        break;
      }
    }

    return faces;
  }, [furnaceType, thermalParams, showTimeControls, timeModel]);

  // Главный цикл рендеринга (Canvas 2D / 3D)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const p = thermalParams;

    ctx.clearRect(0, 0, width, height);

    if (viewMode === '3d') {
      // ==========================================
      // 3D ИЗОМЕТРИЧЕСКИЙ РЕНДЕР С ОСВЕЩЕНИЕМ
      // ==========================================
      const faces = generate3DModel();
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const focal = width * 0.95 * zoom;
      const cameraDistance = 7.5;
      const cx = width / 2 + panX;
      const cy = height / 2 + panY;

      // Вектор направленного освещения (сверху-справа)
      const lightDir = { x: 0.577, y: -0.707, z: -0.408 };

      // Секущая плоскость (Clipping Cutout): zCut определяется ползунком срезки
      const zCutThreshold = 2.5 * (1 - (clipping / 100) * 1.5);

      // Проекция полигонов
      const projectedFaces = [];

      faces.forEach((face) => {
        // Если это внешний кожух и включен срез — отсекаем грани спереди
        if (face.isCasing && clipping > 0 && face.center[2] > zCutThreshold) {
          return;
        }

        const projVerts = [];
        let sumZ = 0;

        for (let i = 0; i < face.vertices.length; i++) {
          const v = face.vertices[i];
          // 1. Поворот вокруг оси Y (Yaw)
          const x1 = v[0] * cosY + v[2] * sinY;
          const z1 = -v[0] * sinY + v[2] * cosY;
          const y1 = v[1];

          // 2. Поворот вокруг оси X (Pitch)
          const y2 = y1 * cosX - z1 * sinX;
          const z2 = y1 * sinX + z1 * cosX;
          const x2 = x1;

          const zCam = z2 + cameraDistance;
          sumZ += zCam;

          if (zCam <= 0.1) return; // за камерой

          const sx = cx + (x2 * focal) / zCam;
          const sy = cy - (y2 * focal) / zCam;
          projVerts.push({ x: sx, y: sy });
        }

        // Поворот нормали для освещения
        const nx1 = face.normal[0] * cosY + face.normal[2] * sinY;
        const nz1 = -face.normal[0] * sinY + face.normal[2] * cosY;
        const ny1 = face.normal[1];
        const ny2 = ny1 * cosX - nz1 * sinX;
        const nz2 = ny1 * sinX + nz1 * cosX;
        const nx2 = nx1;

        // Расчет диффузного освещения Ламберта
        const dot = Math.max(0, -(nx2 * lightDir.x + ny2 * lightDir.y + nz2 * lightDir.z));
        const intensity = 0.45 + dot * 0.55;

        projectedFaces.push({
          face,
          verts: projVerts,
          avgZ: sumZ / face.vertices.length,
          intensity,
        });
      });

      // Сортировка по глубине (Painter's algorithm: дальние -> ближние)
      projectedFaces.sort((a, b) => b.avgZ - a.avgZ);

      // Отрисовка 3D-полигонов
      projectedFaces.forEach((pf) => {
        ctx.beginPath();
        ctx.moveTo(pf.verts[0].x, pf.verts[0].y);
        for (let i = 1; i < pf.verts.length; i++) {
          ctx.lineTo(pf.verts[i].x, pf.verts[i].y);
        }
        ctx.closePath();

        // Цветовой оттенок с учетом освещения
        let baseR = 100, baseG = 116, baseB = 139;
        if (pf.face.color.startsWith('#')) {
          const num = parseInt(pf.face.color.slice(1), 16);
          baseR = (num >> 16) & 255;
          baseG = (num >> 8) & 255;
          baseB = num & 255;
        } else if (pf.face.color.startsWith('rgb')) {
          const rgb = getTemperatureColorRgb(pf.face.temp, p.tMin, p.tMax);
          baseR = rgb.r;
          baseG = rgb.g;
          baseB = rgb.b;
        }

        const shadeR = Math.min(255, Math.round(baseR * pf.intensity));
        const shadeG = Math.min(255, Math.round(baseG * pf.intensity));
        const shadeB = Math.min(255, Math.round(baseB * pf.intensity));

        ctx.fillStyle = wireframe ? 'rgba(15, 23, 42, 0.4)' : `rgb(${shadeR}, ${shadeG}, ${shadeB})`;
        ctx.fill();

        ctx.strokeStyle = wireframe ? '#38bdf8' : 'rgba(0, 0, 0, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // 3D Объёмная тепловая сетка (изотермические частицы внутри рабочей зоны)
      if (showThermalGrid) {
        ctx.save();
        const gridStepsX = 8, gridStepsY = 4, gridStepsZ = 5;
        const halfL = 1.4, halfH = 0.6, halfW = 0.8;

        for (let ix = 0; ix < gridStepsX; ix++) {
          for (let iy = 0; iy < gridStepsY; iy++) {
            for (let iz = 0; iz < gridStepsZ; iz++) {
              const u = ix / (gridStepsX - 1);
              const v = iy / (gridStepsY - 1);
              const w = iz / (gridStepsZ - 1);

              const wx = -halfL + u * (2 * halfL);
              const wy = -halfH + v * (2 * halfH);
              const wz = -halfW + w * (2 * halfW);

              // 3D трансформация точки
              const x1 = wx * cosY + wz * sinY;
              const z1 = -wx * sinY + wz * cosY;
              const y2 = wy * cosX - z1 * sinX;
              const z2 = wy * sinX + z1 * cosX;
              const zCam = z2 + cameraDistance;

              if (zCam > 0.1) {
                const sx = cx + (x1 * focal) / zCam;
                const sy = cy - (y2 * focal) / zCam;
                const ptTemp = calculateTemperature2D(u, 1 - v);

                ctx.beginPath();
                ctx.arc(sx, sy, 3.5 / (zCam * 0.18), 0, Math.PI * 2);
                ctx.fillStyle = getTemperatureColor(ptTemp.temp, p.tMin, p.tMax);
                ctx.globalAlpha = 0.75;
                ctx.fill();
              }
            }
          }
        }
        ctx.restore();
      }

      // Отрисовка 3D-компаса осей (XYZ Gizmo в левом верхнем углу)
      ctx.save();
      const gx = 65, gy = 65, gLen = 32;
      const axes = [
        { label: 'X (длина)', dir: [1, 0, 0], color: '#ef4444' },
        { label: 'Y (высота)', dir: [0, 1, 0], color: '#10b981' },
        { label: 'Z (глубина)', dir: [0, 0, 1], color: '#38bdf8' },
      ];

      axes.forEach((ax) => {
        const x1 = ax.dir[0] * cosY + ax.dir[2] * sinY;
        const z1 = -ax.dir[0] * sinY + ax.dir[2] * cosY;
        const y2 = ax.dir[1] * cosX - z1 * sinX;
        const sx = gx + x1 * gLen;
        const sy = gy - y2 * gLen;

        ctx.strokeStyle = ax.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(sx, sy);
        ctx.stroke();

        ctx.fillStyle = ax.color;
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.fillText(ax.label.split(' ')[0], sx + 4, sy + 3);
      });
      ctx.restore();

      // 3D Маркеры датчиков телеметрии (Pins & Billboards)
      if (sensors && sensors.length > 0) {
        sensors.forEach((s) => {
          if (!s.pos3D) return;
          const [sx3, sy3, sz3] = s.pos3D;
          const x1 = sx3 * cosY + sz3 * sinY;
          const z1 = -sx3 * sinY + sz3 * cosY;
          const y2 = sy3 * cosX - z1 * sinX;
          const z2 = sy3 * sinX + z1 * cosX;
          const zCam = z2 + cameraDistance;

          if (zCam > 0.1) {
            const sx = cx + (x1 * focal) / zCam;
            const sy = cy - (y2 * focal) / zCam;

            const isSelected = activeSensorId === s.id;
            const statusColor = s.status === 'alert' ? '#ef4444' : s.status === 'warning' ? '#f59e0b' : '#10b981';

            ctx.save();
            const tagY = sy - 30;

            // Выносная линия (Leader Line)
            ctx.strokeStyle = statusColor;
            ctx.lineWidth = isSelected ? 2 : 1.5;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, tagY + 10);
            ctx.stroke();

            // Точка крепления на объекте
            ctx.beginPath();
            ctx.arc(sx, sy, isSelected ? 6 : 4.5, 0, Math.PI * 2);
            ctx.fillStyle = statusColor;
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Пульсирующий ореол активности
            if (isSelected) {
              ctx.beginPath();
              ctx.arc(sx, sy, 10, 0, Math.PI * 2);
              ctx.strokeStyle = statusColor;
              ctx.lineWidth = 2;
              ctx.stroke();
            }

            // 3D Информационная плашка (Billboard Badge)
            const displayVal = showTimeControls
              ? (s.id.includes('workpiece') || s.id.includes('outlet_material') || s.id.includes('discharge') || s.id.includes('basket')
                  ? timeModel.tCore
                  : s.id.includes('casing') || s.id.includes('shell')
                  ? timeModel.tCasingDynamic
                  : s.id.includes('vault') || s.id.includes('firing') || s.id.includes('heater')
                  ? timeModel.tMaxDynamic
                  : s.value)
              : s.value;
            const tagText = `${s.icon || '🌡️'} ${s.shortName || s.name}: ${displayVal} ${s.unit || '°C'}`;
            ctx.font = 'bold 11px Inter, sans-serif';
            const textW = ctx.measureText(tagText).width;
            const boxW = textW + 24;
            const boxH = 22;
            const boxX = sx - boxW / 2;
            const boxY = tagY - boxH / 2;

            // Подложка бейджа
            ctx.fillStyle = isSelected ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.88)';
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(boxX, boxY, boxW, boxH, 6);
            } else {
              ctx.rect(boxX, boxY, boxW, boxH);
            }
            ctx.fill();
            ctx.strokeStyle = isSelected ? '#38bdf8' : statusColor;
            ctx.lineWidth = isSelected ? 1.8 : 1;
            ctx.stroke();

            // Цветной индикатор статуса
            ctx.beginPath();
            ctx.arc(boxX + 10, boxY + boxH / 2, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = statusColor;
            ctx.fill();

            // Текст показаний
            ctx.fillStyle = '#ffffff';
            ctx.fillText(tagText, boxX + 18, boxY + 15);
            ctx.restore();
          }
        });
      }

    } else {
      // ==========================================
      // 2D РЕЖИМ (ПРОДОЛЬНЫЙ СРЕЗ / СРЕЗ ФУТЕРОВКИ)
      // ==========================================
      const gridX = 96;
      const gridY = 48;
      const cellW = width / gridX;
      const cellH = height / gridY;

      for (let i = 0; i < gridX; i++) {
        for (let j = 0; j < gridY; j++) {
          const u = i / (gridX - 1);
          const v = j / (gridY - 1);
          const pt = calculateTemperature2D(u, v);
          ctx.fillStyle = getTemperatureColor(pt.temp, p.tMin, p.tMax);
          ctx.fillRect(i * cellW, j * cellH, cellW + 0.5, cellH + 0.5);
        }
      }

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;

      if (viewMode === 'wall') {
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

        ctx.font = 'bold 12px Inter, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('← Внутри печи', 16, 28);
        ctx.fillText('Огнеупорный кирпич', 24, height - 20);
        ctx.fillText('Теплоизоляция', x1 + 16, height - 20);
        ctx.fillText('Кожух', x2 + 6, height - 20);
        ctx.fillText('Цех →', x3 + 8, 28);
      } else {
        if (furnaceType === 'conveyor') {
          ctx.strokeRect(10, 10, width - 20, height - 20);
          const beltY = height * 0.82;
          ctx.beginPath();
          ctx.moveTo(10, beltY);
          ctx.lineTo(width - 10, beltY);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = '11px Inter, sans-serif';
          for (let x = 60; x < width - 60; x += 140) {
            ctx.fillText('▶ ▶ Направление движения садки ▶ ▶', x, beltY + 16);
          }

          for (let x = 30; x < width - 40; x += 55) {
            ctx.strokeRect(x, beltY - 24, 38, 22);
          }
        } else if (furnaceType === 'drum') {
          ctx.beginPath();
          ctx.ellipse(width * 0.08, height * 0.5, 24, height * 0.44, 0, 0, Math.PI * 2);
          ctx.ellipse(width * 0.92, height * 0.55, 24, height * 0.44, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(width * 0.08, height * 0.06);
          ctx.lineTo(width * 0.92, height * 0.11);
          ctx.moveTo(width * 0.08, height * 0.94);
          ctx.lineTo(width * 0.92, height * 0.99);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px Inter, sans-serif';
          ctx.fillText('Вход сушильного агента (топка) →', 24, 30);
          ctx.fillText('→ Выход материала и газов', width - 240, height - 16);
        } else if (furnaceType === 'electric') {
          ctx.strokeRect(20, 20, width - 40, height - 40);
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.5;
          for (let y = 50; y < height - 60; y += 30) {
            ctx.strokeRect(24, y, 16, 12);
            ctx.strokeRect(width - 40, y, 16, 12);
          }
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
          ctx.strokeRect(width * 0.35, height * 0.35, width * 0.3, height * 0.35);
          ctx.fillStyle = '#ffffff';
          ctx.font = '11px Inter, sans-serif';
          ctx.fillText('Садка заготовок', width * 0.44, height * 0.54);
        } else {
          ctx.strokeRect(20, 20, width - 40, height - 40);
          const carY = height * 0.72;
          ctx.strokeRect(width * 0.22, carY - 100, width * 0.56, 100);
          ctx.strokeRect(width * 0.2, carY, width * 0.6, 20);
          ctx.fillStyle = '#ffffff';
          ctx.font = '11px Inter, sans-serif';
          ctx.fillText('Подовая тележка с садкой', width * 0.42, carY - 45);
        }
      }
      ctx.restore();

      // Наложение 2D изотерм
      if (showIsotherms) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);

        const isoLevels = [100, 250, 450, 650, 850, 1050].filter(
          (t) => t >= p.tMin + 30 && t <= p.tMax - 30
        );

        isoLevels.forEach((level) => {
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < gridX; i++) {
            const u = i / (gridX - 1);
            for (let j = 0; j < gridY - 1; j++) {
              const v1 = j / (gridY - 1);
              const v2 = (j + 1) / (gridY - 1);
              const t1 = calculateTemperature2D(u, v1).temp;
              const t2 = calculateTemperature2D(u, v2).temp;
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

      // 2D Маркеры датчиков на продольном срезе
      if (sensors && sensors.length > 0 && viewMode !== 'wall') {
        ctx.save();
        sensors.forEach((s) => {
          if (!s.pos2D) return;
          const [u, v] = s.pos2D;
          const sx = u * width;
          const sy = v * height;

          const isSelected = activeSensorId === s.id;
          const statusColor = s.status === 'alert' ? '#ef4444' : s.status === 'warning' ? '#f59e0b' : '#10b981';

          // Пульсирующий ореол
          ctx.beginPath();
          ctx.arc(sx, sy, isSelected ? 16 : 10, 0, Math.PI * 2);
          ctx.fillStyle = statusColor;
          ctx.globalAlpha = isSelected ? 0.4 : 0.22;
          ctx.fill();
          ctx.globalAlpha = 1.0;

          // Рамка активного выбора
          if (isSelected) {
            ctx.beginPath();
            ctx.arc(sx, sy, 14, 0, Math.PI * 2);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }

          // Точка центра датчика
          ctx.beginPath();
          ctx.arc(sx, sy, 5, 0, Math.PI * 2);
          ctx.fillStyle = statusColor;
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();

          // 2D Плашка-бейдж с показанием
          const displayVal = showTimeControls
            ? (s.id.includes('workpiece') || s.id.includes('outlet_material') || s.id.includes('discharge') || s.id.includes('basket')
                ? timeModel.tCore
                : s.id.includes('casing') || s.id.includes('shell')
                ? timeModel.tCasingDynamic
                : s.id.includes('vault') || s.id.includes('firing') || s.id.includes('heater')
                ? timeModel.tMaxDynamic
                : s.value)
            : s.value;
          const tagText = `${s.icon || '🌡️'} ${s.shortName || s.name}: ${displayVal} ${s.unit || '°C'}`;
          ctx.font = 'bold 11px Inter, sans-serif';
          const textW = ctx.measureText(tagText).width;
          const boxW = textW + 24;
          const boxH = 22;

          const tagY = sy > height * 0.45 ? sy - 24 : sy + 18;
          const boxX = Math.max(10, Math.min(width - boxW - 10, sx - boxW / 2));
          const boxY = tagY - boxH / 2;

          ctx.fillStyle = isSelected ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.88)';
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(boxX, boxY, boxW, boxH, 6);
          } else {
            ctx.rect(boxX, boxY, boxW, boxH);
          }
          ctx.fill();
          ctx.strokeStyle = isSelected ? '#38bdf8' : statusColor;
          ctx.lineWidth = isSelected ? 1.8 : 1;
          ctx.stroke();

          // Индикатор статуса
          ctx.beginPath();
          ctx.arc(boxX + 10, boxY + boxH / 2, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = statusColor;
          ctx.fill();

          // Текст
          ctx.fillStyle = '#ffffff';
          ctx.fillText(tagText, boxX + 18, boxY + 15);
        });
        ctx.restore();
      }
    }
  }, [furnaceType, thermalParams, viewMode, showIsotherms, rotX, rotY, zoom, panX, panY, clipping, showThermalGrid, wireframe, sensors, activeSensorId, calculateTemperature2D, generate3DModel, showTimeControls, timeProgress, timeModel]);

  // Анимационный цикл для авто-вращения
  useEffect(() => {
    if (viewMode !== '3d' || !autoRotate) {
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      return;
    }

    const animate = () => {
      setRotY((prev) => prev + 0.007);
      animFrameIdRef.current = requestAnimationFrame(animate);
    };

    animFrameIdRef.current = requestAnimationFrame(animate);
    return () => {
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    };
  }, [viewMode, autoRotate]);

  // Обработка мыши (Вращение / Панорамирование / Зум)
  const handleMouseDown = (e) => {
    if (viewMode !== '3d') return;
    isDraggingRef.current = true;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (viewMode === '3d') {
      if (isDraggingRef.current) {
        const dx = e.clientX - lastMousePosRef.current.x;
        const dy = e.clientY - lastMousePosRef.current.y;
        lastMousePosRef.current = { x: e.clientX, y: e.clientY };

        if (e.shiftKey || e.button === 2) {
          // Панорамирование
          setPanX((prev) => prev + dx);
          setPanY((prev) => prev + dy);
        } else {
          // Вращение
          setRotY((prev) => prev + dx * 0.008);
          setRotX((prev) => Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, prev + dy * 0.008)));
        }
      } else {
        const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
        const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
        const focal = canvas.width * 0.95 * zoom;
        const cameraDistance = 7.5;
        const cx = canvas.width / 2 + panX;
        const cy = canvas.height / 2 + panY;
        const zCutThreshold = 2.5 * (1 - (clipping / 100) * 1.5);

        // Приоритетная проверка наведения на 3D датчики
        let hitSensor = null;
        if (sensors && sensors.length > 0) {
          for (const s of sensors) {
            if (!s.pos3D) continue;
            const x1 = s.pos3D[0] * cosY + s.pos3D[2] * sinY;
            const z1 = -s.pos3D[0] * sinY + s.pos3D[2] * cosY;
            const y2 = s.pos3D[1] * cosX - z1 * sinX;
            const z2 = s.pos3D[1] * sinX + z1 * cosX;
            const zCam = z2 + cameraDistance;
            if (zCam <= 0.1) continue;
            const sx = cx + (x1 * focal) / zCam;
            const sy = cy - (y2 * focal) / zCam;
            if (Math.hypot(x - sx, y - (sy - 30)) < 26 || Math.hypot(x - sx, y - sy) < 18) {
              hitSensor = s;
              break;
            }
          }
        }

        if (hitSensor) {
          const displayVal = showTimeControls
            ? (hitSensor.id.includes('workpiece') || hitSensor.id.includes('outlet_material') || hitSensor.id.includes('discharge') || hitSensor.id.includes('basket')
                ? timeModel.tCore
                : hitSensor.id.includes('casing') || hitSensor.id.includes('shell')
                ? timeModel.tCasingDynamic
                : hitSensor.id.includes('vault') || hitSensor.id.includes('firing') || hitSensor.id.includes('heater')
                ? timeModel.tMaxDynamic
                : hitSensor.value)
            : hitSensor.value;
          setHoverInfo({
            x,
            y,
            isSensor: true,
            sensor: { ...hitSensor, value: displayVal },
            temp: displayVal,
            zone: hitSensor.zone,
            is3D: true,
          });
          return;
        }

        // 3D Raycasting Hit-testing для полигонов печи
        const faces = generate3DModel();
        let frontmostHit = null;
        let minZ = 99999;

        faces.forEach((face) => {
          if (face.isCasing && clipping > 0 && face.center[2] > zCutThreshold) return;

          const poly = [];
          let sumZ = 0;
          for (let i = 0; i < face.vertices.length; i++) {
            const v = face.vertices[i];
            const x1 = v[0] * cosY + v[2] * sinY;
            const z1 = -v[0] * sinY + v[2] * cosY;
            const y2 = v[1] * cosX - z1 * sinX;
            const z2 = v[1] * sinX + z1 * cosX;
            const zCam = z2 + cameraDistance;
            if (zCam <= 0.1) return;
            sumZ += zCam;
            poly.push({
              x: cx + (x1 * focal) / zCam,
              y: cy - (y2 * focal) / zCam,
            });
          }

          const avgZ = sumZ / face.vertices.length;
          if (isPointInPolygon(x, y, poly)) {
            if (avgZ < minZ) {
              minZ = avgZ;
              frontmostHit = {
                face,
                x,
                y,
              };
            }
          }
        });

        if (frontmostHit) {
          setHoverInfo({
            x: frontmostHit.x,
            y: frontmostHit.y,
            u: 0.5,
            v: 0.5,
            temp: frontmostHit.face.temp,
            zone: frontmostHit.face.label,
            is3D: true,
          });
        } else {
          setHoverInfo(null);
        }
      }
    } else {
      // 2D режим
      const u = Math.max(0, Math.min(1, x / rect.width));
      const v = Math.max(0, Math.min(1, y / rect.height));

      // Приоритетная проверка наведения на 2D датчики
      let hitSensor = null;
      if (sensors && sensors.length > 0 && viewMode !== 'wall') {
        for (const s of sensors) {
          if (!s.pos2D) continue;
          const sx = s.pos2D[0] * rect.width;
          const sy = s.pos2D[1] * rect.height;
          const tagY = sy > rect.height * 0.45 ? sy - 24 : sy + 18;
          if (Math.hypot(x - sx, y - sy) < 22 || Math.hypot(x - sx, y - tagY) < 24) {
            hitSensor = s;
            break;
          }
        }
      }

      if (hitSensor) {
        const displayVal = showTimeControls
          ? (hitSensor.id.includes('workpiece') || hitSensor.id.includes('outlet_material') || hitSensor.id.includes('discharge') || hitSensor.id.includes('basket')
              ? timeModel.tCore
              : hitSensor.id.includes('casing') || hitSensor.id.includes('shell')
              ? timeModel.tCasingDynamic
              : hitSensor.id.includes('vault') || hitSensor.id.includes('firing') || hitSensor.id.includes('heater')
              ? timeModel.tMaxDynamic
              : hitSensor.value)
          : hitSensor.value;
        setHoverInfo({
          x,
          y,
          isSensor: true,
          sensor: { ...hitSensor, value: displayVal },
          temp: displayVal,
          zone: hitSensor.zone,
          is3D: false,
        });
        return;
      }

      const pt = calculateTemperature2D(u, v);
      setHoverInfo({
        x,
        y,
        u,
        v,
        temp: pt.temp,
        zone: pt.zone,
        is3D: false,
      });
    }
  };

  const handleCanvasClick = (e) => {
    if (!onSelectSensor || !sensors || sensors.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (viewMode === '3d') {
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const focal = canvas.width * 0.95 * zoom;
      const cameraDistance = 7.5;
      const cx = canvas.width / 2 + panX;
      const cy = canvas.height / 2 + panY;

      for (const s of sensors) {
        if (!s.pos3D) continue;
        const x1 = s.pos3D[0] * cosY + s.pos3D[2] * sinY;
        const z1 = -s.pos3D[0] * sinY + s.pos3D[2] * cosY;
        const y2 = s.pos3D[1] * cosX - z1 * sinX;
        const z2 = s.pos3D[1] * sinX + z1 * cosX;
        const zCam = z2 + cameraDistance;
        if (zCam <= 0.1) continue;
        const sx = cx + (x1 * focal) / zCam;
        const sy = cy - (y2 * focal) / zCam;
        if (Math.hypot(x - sx, y - (sy - 30)) < 28 || Math.hypot(x - sx, y - sy) < 20) {
          onSelectSensor(s);
          return;
        }
      }
    } else if (viewMode !== 'wall') {
      for (const s of sensors) {
        if (!s.pos2D) continue;
        const sx = s.pos2D[0] * rect.width;
        const sy = s.pos2D[1] * rect.height;
        const tagY = sy > rect.height * 0.45 ? sy - 24 : sy + 18;
        if (Math.hypot(x - sx, y - sy) < 24 || Math.hypot(x - sx, y - tagY) < 24) {
          onSelectSensor(s);
          return;
        }
      }
    }
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e) => {
    if (viewMode !== '3d') return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom((prev) => Math.max(0.4, Math.min(3.0, prev * delta)));
  };

  const handleMouseLeave = () => {
    isDraggingRef.current = false;
    setHoverInfo(null);
  };

  const resetCamera = () => {
    setRotX(0.38);
    setRotY(-0.62);
    setZoom(1.0);
    setPanX(0);
    setPanY(0);
    setClipping(40);
  };

  const p = thermalParams;
  const currentCasingTemp = showTimeControls ? timeModel.tCasingDynamic : p.tCasing;
  const isCasingSafe = currentCasingTemp <= 60;

  return (
    <div className="thermal-map-container animate-fade-in-up">
      {/* Главная панель управления */}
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
              { label: '🗺️ 2D Продольный срез', value: 'longitudinal' },
              { label: '🧱 2D Срез футеровки', value: 'wall' },
              { label: '🧊 3D Модель агрегата', value: '3d' },
            ]}
          />
        </Space>

        <Space wrap>
          <Button
            type={showTimeControls ? 'primary' : 'default'}
            icon={<FieldTimeOutlined />}
            onClick={() => setShowTimeControls((prev) => !prev)}
            style={{
              fontWeight: 600,
              background: showTimeControls ? '#0284c7' : undefined,
              borderColor: showTimeControls ? '#0284c7' : undefined,
              boxShadow: showTimeControls ? '0 2px 8px rgba(2, 132, 199, 0.35)' : undefined,
            }}
          >
            ⏱️ Прогрев садки
          </Button>

          {viewMode !== '3d' ? (
            <Checkbox
              checked={showIsotherms}
              onChange={(e) => setShowIsotherms(e.target.checked)}
            >
              Отображать изотермы
            </Checkbox>
          ) : (
            <Tag color="geekblue" icon={<BlockOutlined />}>WebGL 3D Engine</Tag>
          )}
          <Tag color="cyan">МНК & Фурье</Tag>
        </Space>
      </div>

      {/* Панель динамики нестационарного прогрева садки (Time-lapse) */}
      {showTimeControls && (
        <div className="thermal-timeline-panel animate-fade-in">
          <div className="thermal-timeline-header">
            <div className="thermal-timeline-title">
              <FieldTimeOutlined style={{ color: '#0284c7', fontSize: 16 }} />
              <span>Динамический прогрев садки во времени (Нестационарный теплообмен)</span>
              <Tag color={timeModel.stageColor} style={{ marginLeft: 6, fontWeight: 500 }}>
                {timeModel.stageName}
              </Tag>
            </div>

            <div className="thermal-timeline-controls">
              <Space size={6}>
                <Tooltip title="Сбросить на начало (0% - посадка холодной заготовки)">
                  <Button
                    size="small"
                    icon={<StepBackwardOutlined />}
                    onClick={() => {
                      setTimeProgress(0);
                      setIsTimePlaying(false);
                    }}
                  >
                    0%
                  </Button>
                </Tooltip>

                <Button
                  size="small"
                  type={isTimePlaying ? 'primary' : 'default'}
                  danger={isTimePlaying}
                  icon={isTimePlaying ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                  onClick={() => {
                    if (!isTimePlaying && timeProgress >= 100) {
                      setTimeProgress(0);
                    }
                    setIsTimePlaying((prev) => !prev);
                  }}
                  style={{ minWidth: 78, fontWeight: 600 }}
                >
                  {isTimePlaying ? 'Пауза' : 'Пуск'}
                </Button>

                <Tooltip title="Перейти к финалу процесса (100% - изотермическая выдержка)">
                  <Button
                    size="small"
                    icon={<FastForwardOutlined />}
                    onClick={() => {
                      setTimeProgress(100);
                      setIsTimePlaying(false);
                    }}
                  >
                    100%
                  </Button>
                </Tooltip>

                <Segmented
                  size="small"
                  value={timeSpeed}
                  onChange={setTimeSpeed}
                  options={[
                    { label: '1x', value: 1 },
                    { label: '2x', value: 2 },
                    { label: '5x', value: 5 },
                  ]}
                />
              </Space>
            </div>
          </div>

          <div className="thermal-timeline-slider-row">
            <Slider
              min={0}
              max={100}
              step={0.5}
              value={timeProgress}
              onChange={(val) => {
                setTimeProgress(val);
              }}
              tooltip={{
                formatter: (val) => `${val}% (${timeModel.timeFormatted} / ${timeModel.totalFormatted})`,
              }}
              marks={{
                0: { style: { color: '#64748b', fontSize: 11 }, label: '0% Посадка (20°C)' },
                25: { style: { color: '#3b82f6', fontSize: 11 }, label: '25% Поверхность' },
                55: { style: { color: '#f59e0b', fontSize: 11 }, label: '55% Массив (ΔT max)' },
                85: { style: { color: '#10b981', fontSize: 11 }, label: '85% Выдержка' },
                100: { style: { color: '#ef4444', fontSize: 11 }, label: '100% Готово' },
              }}
              className="thermal-timeline-slider"
            />
          </div>

          <div className="thermal-timeline-cards">
            <div className="thermal-timeline-card">
              <div className="thermal-timeline-card-label">⏱️ Время процесса</div>
              <div className="thermal-timeline-card-value" style={{ color: '#0284c7' }}>
                {timeModel.timeFormatted} <span style={{ fontSize: 12, color: '#64748b' }}>/ {timeModel.totalFormatted}</span>
              </div>
              <div className="thermal-timeline-card-sub">{Math.round(timeModel.timeProgress)}% длительности цикла</div>
            </div>

            <div className="thermal-timeline-card">
              <div className="thermal-timeline-card-label">🔴 Температура поверхности (Tпов)</div>
              <div className="thermal-timeline-card-value" style={{ color: '#ef4444' }}>
                {timeModel.tSurface} °C
              </div>
              <div className="thermal-timeline-card-sub">Радиационно-конвективный нагрев</div>
            </div>

            <div className="thermal-timeline-card">
              <div className="thermal-timeline-card-label">🔵 Температура ядра (Tцентр)</div>
              <div className="thermal-timeline-card-value" style={{ color: '#3b82f6' }}>
                {timeModel.tCore} °C
              </div>
              <div className="thermal-timeline-card-sub">Теплопроводность массива металла</div>
            </div>

            <div className="thermal-timeline-card">
              <div className="thermal-timeline-card-label">⚡ Градиент напряжений (ΔT = Tпов - Tцентр)</div>
              <div className="thermal-timeline-card-value" style={{ color: timeModel.deltaT > 120 ? '#f59e0b' : '#10b981' }}>
                {timeModel.deltaT} °C
              </div>
              <div className="thermal-timeline-card-sub">
                <Badge status={timeModel.stressLevel} text={timeModel.stressStatus} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3D Панель управления (отображается только в режиме 3D) */}
      {viewMode === '3d' && (
        <div className="thermal-3d-toolbar animate-fade-in">
          <div className="thermal-3d-slider-group">
            <SlidersOutlined style={{ color: '#fa8c16' }} />
            <Text type="secondary" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
              Срез корпуса: <b>{clipping}%</b>
            </Text>
            <Slider
              min={0}
              max={100}
              value={clipping}
              onChange={setClipping}
              style={{ width: 130, margin: '0 8px' }}
            />
          </div>

          <Space wrap>
            <Checkbox
              checked={autoRotate}
              onChange={(e) => setAutoRotate(e.target.checked)}
            >
              Авто-вращение
            </Checkbox>
            <Checkbox
              checked={showThermalGrid}
              onChange={(e) => setShowThermalGrid(e.target.checked)}
            >
              Объёмные изотермы
            </Checkbox>
            <Checkbox
              checked={wireframe}
              onChange={(e) => setWireframe(e.target.checked)}
            >
              Каркас
            </Checkbox>
            <Button
              size="small"
              icon={<ReloadOutlined />}
              onClick={resetCamera}
            >
              Сброс камеры
            </Button>
          </Space>
        </div>
      )}

      {/* Интерактивное полотно карты */}
      <div
        className={`thermal-map-canvas-wrapper ${
          viewMode === '3d' ? (isDraggingRef.current ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onWheel={handleWheel}
        onClick={handleCanvasClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas
          ref={canvasRef}
          width={960}
          height={520}
          className="thermal-map-canvas"
        />

        {/* 3D Подсказка по навигации */}
        {viewMode === '3d' && (
          <div className="thermal-3d-hint-badge">
            <EyeOutlined style={{ color: '#38bdf8' }} />
            <span>ЛКМ: Вращение в 3D | Колёсико: Масштаб | Shift + ЛКМ: Панорамирование | Клик по датчику: выбор</span>
          </div>
        )}

        {/* Тултип-инспектор */}
        {hoverInfo && (
          <div
            className="thermal-map-tooltip"
            style={{
              left: `${Math.min(hoverInfo.x, 720)}px`,
              top: `${Math.min(hoverInfo.y, 400)}px`,
            }}
          >
            {hoverInfo.isSensor && hoverInfo.sensor ? (
              <div>
                <div className="tt-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>{hoverInfo.sensor.icon || '🌡️'}</span>
                    <strong style={{ color: '#ffffff' }}>{hoverInfo.sensor.name}</strong>
                  </span>
                  <Tag
                    color={
                      hoverInfo.sensor.status === 'alert'
                        ? 'error'
                        : hoverInfo.sensor.status === 'warning'
                        ? 'warning'
                        : 'success'
                    }
                    style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px', margin: 0 }}
                  >
                    {hoverInfo.sensor.status === 'alert'
                      ? 'Авария'
                      : hoverInfo.sensor.status === 'warning'
                      ? 'Внимание'
                      : 'Норма'}
                  </Tag>
                </div>
                <div className="tt-temp">
                  <span
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background:
                        hoverInfo.sensor.status === 'alert'
                          ? '#ef4444'
                          : hoverInfo.sensor.status === 'warning'
                          ? '#f59e0b'
                          : '#10b981',
                    }}
                  />
                  {hoverInfo.sensor.value} {hoverInfo.sensor.unit}
                </div>
                <div className="tt-zone" style={{ color: '#38bdf8', fontSize: 11 }}>
                  📍 {hoverInfo.sensor.zone}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4, lineHeight: 1.3 }}>
                  {hoverInfo.sensor.role}
                </div>
                {hoverInfo.sensor.device ? (
                  <div style={{ fontSize: 11, color: '#52c41a', marginTop: 6, fontWeight: 500 }}>
                    ● Подключен IoT-прибор: {hoverInfo.sensor.device.name}
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: '#fa8c16', marginTop: 6 }}>
                    ◌ Виртуальная точка (эмуляция SCADA)
                  </div>
                )}
                {onSelectSensor && (
                  <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 6, borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 4 }}>
                    👆 Нажмите для перехода к параметрам датчика
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="tt-header">
                  {hoverInfo.is3D
                    ? 'Инспектор 3D-узла'
                    : `Инспектор теплового поля (x: ${(hoverInfo.u * p.length).toFixed(1)} м, y: ${(hoverInfo.v * p.height).toFixed(1)} м)`}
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
            {Math.round(showTimeControls ? timeModel.tMaxDynamic : p.tMax)} °C
          </span>
          <span className="thermal-metric-note">Факел / ТЭНы рабочей камеры</span>
        </div>

        <div className="thermal-metric-card">
          <span className="thermal-metric-label">Температура уходящих газов</span>
          <span className="thermal-metric-value" style={{ color: '#f59e0b' }}>
            {Math.round(showTimeControls ? (20 + (p.tExhaust - 20) * (timeModel.tau || 0.1)) : p.tExhaust)} °C
          </span>
          <span className="thermal-metric-note">Энтальпия дымоотвода (Q₂)</span>
        </div>

        <div className="thermal-metric-card">
          <span className="thermal-metric-label">
            {showTimeControls ? 'Прогрев садки (Ядро / Поверхность)' : 'Температура садки на выходе'}
          </span>
          <span className="thermal-metric-value" style={{ color: '#10b981' }}>
            {showTimeControls ? `${timeModel.tCore} / ${timeModel.tSurface} °C` : `${Math.round(p.tFinal)} °C`}
          </span>
          <span className="thermal-metric-note">
            {showTimeControls ? `Перепад ΔT = ${timeModel.deltaT} °C` : 'Технологический нагрев материала'}
          </span>
        </div>

        <div className={`thermal-metric-card ${isCasingSafe ? '' : 'warning-card'}`}>
          <span className="thermal-metric-label">Температура кожуха (Tкож)</span>
          <span className="thermal-metric-value" style={{ color: isCasingSafe ? '#10b981' : '#ef4444' }}>
            {currentCasingTemp} °C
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
