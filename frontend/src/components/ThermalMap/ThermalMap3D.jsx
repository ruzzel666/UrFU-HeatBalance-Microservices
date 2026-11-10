import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { Space, Tag, Slider, Button, Tooltip, Switch, Segmented, Typography } from 'antd';
import {
  CompassOutlined,
  ReloadOutlined,
  SlidersOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  FireOutlined,
  ScissorOutlined,
  ThunderboltOutlined,
  BlockOutlined,
  LineChartOutlined,
  DashboardOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import './ThermalMap3D.css';

const { Text } = Typography;

// ============================================================================
// ТЕПЛОВАЯ ПАЛИТРА TURBO / THERMAL PBR (20°C -> 1250°C)
// ============================================================================

const THERMAL_STOPS = [
  { t: 20,   rgb: { r: 15,  g: 23,  b: 42  }, hex: '#0f172a', label: '20°C (Холодный)' },
  { t: 120,  rgb: { r: 30,  g: 58,  b: 138 }, hex: '#1e3a8a', label: '120°C (Кожух)' },
  { t: 280,  rgb: { r: 6,   g: 182, b: 212 }, hex: '#06b6d4', label: '280°C (Подогрев)' },
  { t: 480,  rgb: { r: 16,  g: 185, b: 129 }, hex: '#10b981', label: '480°C (Низкий нагрев)' },
  { t: 680,  rgb: { r: 234, g: 179, b: 8   }, hex: '#eab308', label: '680°C (Темно-вишневый)' },
  { t: 850,  rgb: { r: 249, g: 115, b: 22  }, hex: '#f97316', label: '850°C (Ярко-красный)' },
  { t: 1050, rgb: { r: 239, g: 68,  b: 68  }, hex: '#ef4444', label: '1050°C (Желто-оранжевый)' },
  { t: 1250, rgb: { r: 254, g: 240, b: 138 }, hex: '#fef08a', label: '1250°C (Белый калильный)' },
];

export function getTemperatureRGB(temp) {
  const clamped = Math.max(20, Math.min(1300, temp));
  for (let i = 0; i < THERMAL_STOPS.length - 1; i++) {
    const curr = THERMAL_STOPS[i];
    const next = THERMAL_STOPS[i + 1];
    if (clamped >= curr.t && clamped <= next.t) {
      const ratio = (clamped - curr.t) / (next.t - curr.t);
      return {
        r: Math.round(curr.rgb.r + (next.rgb.r - curr.rgb.r) * ratio),
        g: Math.round(curr.rgb.g + (next.rgb.g - curr.rgb.g) * ratio),
        b: Math.round(curr.rgb.b + (next.rgb.b - curr.rgb.b) * ratio),
      };
    }
  }
  const last = THERMAL_STOPS[THERMAL_STOPS.length - 1].rgb;
  return { ...last };
}

export function getTemperatureColor(temp) {
  const { r, g, b } = getTemperatureRGB(temp);
  const toHex = (n) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function getTemperatureEmissiveIntensity(temp) {
  if (temp < 420) return 0.02;
  return Math.min(1.6, Math.pow((temp - 420) / 800, 1.45) * 1.25);
}

// Расчет прогрева по нестационарному закону теплопроводности Фурье
export function computeFourierTemperatures(tInitial, tTarget, progress, biotNumber = 2.4) {
  const tau = Math.max(0, Math.min(1, progress));
  const surfFactor = 1 - Math.exp(-4.2 * tau);
  const lag = Math.min(0.22, 0.08 * biotNumber);
  const effTau = Math.max(0, (tau - lag) / (1 - lag));
  const coreFactor = Math.pow(1 - Math.exp(-3.1 * effTau), 1.35);

  const tSurface = Math.round(tInitial + (tTarget - tInitial) * surfFactor);
  const tCore = Math.round(tInitial + (tTarget - tInitial) * coreFactor);
  return {
    tSurface,
    tCore,
    deltaT: Math.max(0, tSurface - tCore),
  };
}

// ============================================================================
// ПРОЦЕДУРНЫЕ ГЕНЕРАТОРЫ ТЕКСТУР (БЕЗ ВНЕШНИХ ФАЙЛОВ)
// ============================================================================

function createProceduralBrickTexture(T) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const cols = 4;
    const bh = 256 / rows;
    const bw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw / 2);
      for (let c = -1; c <= cols; c++) {
        const x = c * bw + offset;
        const y = r * bh;
        const shade = 165 + Math.floor(Math.sin(r * 7 + c * 13) * 20);
        ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.52)}, ${Math.floor(shade * 0.14)})`;
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(x + 6, y + 6, bw - 12, bh - 12);
      }
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = T.RepeatWrapping;
  texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(4, 3);
  return texture;
}

function createProceduralMeshBeltTexture(T) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    for (let i = 0; i < 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 128);
      ctx.stroke();
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = T.RepeatWrapping;
  texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(14, 4);
  return texture;
}

// ============================================================================
// КОМПОНЕНТ: ThermalMap3D (3D Цифровой двойник Three.js PBR)
// ============================================================================

function ThermalMap3D({
  furnaceType = 'chamber',
  data = {},
  inputData = {},
  sensors = [],
  activeSensorId = null,
  onSelectSensor = null,
  clipping: initialClipping = 36,
  autoRotate: initialAutoRotate = false,
  clipAxis: initialClipAxis = 'z',
  clipCasingOnly: initialClipCasingOnly = true,
  fourierProgress: initialFourierProgress = 0.68,
  carOutOffset: initialCarOutOffset = 0.18,
  showWireframe: initialShowWireframe = false,
  height = 540,
  showControls = true,
}) {
  const mountRef = useRef(null);

  // Состояние интерактивных настроек 3D-модели
  const [clipping, setClipping] = useState(initialClipping);
  const [clipAxis, setClipAxis] = useState(initialClipAxis);
  const [clipCasingOnly, setClipCasingOnly] = useState(initialClipCasingOnly);
  const [autoRotate, setAutoRotate] = useState(initialAutoRotate);
  const [showWireframe, setShowWireframe] = useState(initialShowWireframe);
  const [fourierProgress, setFourierProgress] = useState(initialFourierProgress);
  const [isPlayingCycle, setIsPlayingCycle] = useState(false);
  const [carOutOffset, setCarOutOffset] = useState(initialCarOutOffset);

  const [hoveredPart, setHoveredPart] = useState(null);
  const [hoveredSensorId, setHoveredSensorId] = useState(null);
  const [projectedPins, setProjectedPins] = useState([]);

  // Ссылки на Three.js сцену, камеру, рендерер и группы анимации
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const furnaceGroupRef = useRef(null);
  const clipPlaneRef = useRef(null);
  const animTargetsRef = useRef({
    flames: [],
    chargeMeshes: [],
    conveyorBillets: [],
    conveyorBeltTex: null,
    conveyorRollers: [],
    drumRotatingGroup: null,
    drumPinion: null,
    drumParticles: [],
    electricCoils: [],
    electricFan: null,
    carHearthGroup: null,
    electricDoorGroup: null,
    casingMaterials: [],
    allMaterials: [],
  });

  // Кастомные OrbitControls
  const orbitRef = useRef({
    theta: 0.72,
    phi: 1.08,
    radius: furnaceType === 'conveyor' || furnaceType === 'drum' ? 8.6 : 7.4,
    target: { x: 0, y: -0.1, z: 0 },
    isDragging: false,
    isPanning: false,
    lastX: 0,
    lastY: 0,
  });

  const lastRaycastTimeRef = useRef(0);
  const lastHoverLabelRef = useRef(null);

  // Автоматический цикл Time-lapse прогрева садки
  useEffect(() => {
    if (!isPlayingCycle) return;
    const timer = setInterval(() => {
      setFourierProgress((prev) => {
        if (prev >= 1) return 0.02;
        return Number((prev + 0.015).toFixed(3));
      });
    }, 80);
    return () => clearInterval(timer);
  }, [isPlayingCycle]);

  // Вычисляем эффективные температуры из входящих пропсов или дефолтов
  const tInitial = inputData?.initialTemp ?? inputData?.initialMaterialTemp ?? 20;
  const tTarget =
    data?.tFurnaceEff ??
    inputData?.targetTemp ??
    inputData?.dryingAgentTempIn ??
    (furnaceType === 'drum' ? 480 : furnaceType === 'electric' ? 650 : 980);

  const fourier = useMemo(
    () => computeFourierTemperatures(tInitial, tTarget, fourierProgress),
    [tInitial, tTarget, fourierProgress]
  );

  const tMaxEff =
    data?.tMaxEff ??
    (data?.fuelCombustion?.combustionHeat?.actualTemp?.value) ??
    (furnaceType === 'drum' ? 780 : furnaceType === 'electric' ? 820 : 1220);

  const tFurnaceEff = data?.tFurnaceEff ?? tTarget;
  const tSurfaceEff = data?.tSurfaceEff ?? fourier.tSurface;
  const tCoreEff = data?.tCoreEff ?? fourier.tCore;
  const tCasingEff = data?.tCasingEff ?? 68;

  // Актуальный ref для requestAnimationFrame
  const latestPropsRef = useRef({
    furnaceType,
    clipping,
    clipAxis,
    clipCasingOnly,
    autoRotate,
    fourierProgress,
    carOutOffset,
    showWireframe,
    tMaxEff,
    tFurnaceEff,
    tSurfaceEff,
    tCoreEff,
    tCasingEff,
    tInitial,
    tTarget,
    sensors,
  });

  useEffect(() => {
    latestPropsRef.current = {
      furnaceType,
      clipping,
      clipAxis,
      clipCasingOnly,
      autoRotate,
      fourierProgress,
      carOutOffset,
      showWireframe,
      tMaxEff,
      tFurnaceEff,
      tSurfaceEff,
      tCoreEff,
      tCasingEff,
      tInitial,
      tTarget,
      sensors,
    };
  }, [
    furnaceType,
    clipping,
    clipAxis,
    clipCasingOnly,
    autoRotate,
    fourierProgress,
    carOutOffset,
    showWireframe,
    tMaxEff,
    tFurnaceEff,
    tSurfaceEff,
    tCoreEff,
    tCasingEff,
    tInitial,
    tTarget,
    sensors,
  ]);

  // Сброс ракурса камеры
  const handleResetCamera = useCallback(() => {
    orbitRef.current.theta = 0.72;
    orbitRef.current.phi = 1.08;
    orbitRef.current.radius = furnaceType === 'conveyor' || furnaceType === 'drum' ? 8.6 : 7.4;
    orbitRef.current.target = { x: 0, y: -0.1, z: 0 };
    if (cameraRef.current) {
      const o = orbitRef.current;
      const sinPhi = Math.sin(o.phi);
      cameraRef.current.position.x = o.target.x + o.radius * sinPhi * Math.sin(o.theta);
      cameraRef.current.position.y = o.target.y + o.radius * Math.cos(o.phi);
      cameraRef.current.position.z = o.target.z + o.radius * sinPhi * Math.cos(o.theta);
      cameraRef.current.lookAt(o.target.x, o.target.y, o.target.z);
    }
  }, [furnaceType]);

  // Функция построения геометрии агрегата
  const buildFurnaceGeometry = useCallback(
    (T, type) => {
      if (!sceneRef.current || !clipPlaneRef.current) return;
      const scene = sceneRef.current;

      if (furnaceGroupRef.current) {
        scene.remove(furnaceGroupRef.current);
        furnaceGroupRef.current.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
      }

      const root = new T.Group();
      furnaceGroupRef.current = root;
      scene.add(root);

      animTargetsRef.current = {
        flames: [],
        chargeMeshes: [],
        conveyorBillets: [],
        conveyorBeltTex: null,
        conveyorRollers: [],
        drumRotatingGroup: null,
        drumPinion: null,
        drumParticles: [],
        electricCoils: [],
        electricFan: null,
        carHearthGroup: null,
        electricDoorGroup: null,
        casingMaterials: [],
        allMaterials: [],
      };

      const clipPlane = clipPlaneRef.current;
      const brickTex = createProceduralBrickTexture(T);
      const materialCache = new Map();

      const createPBRMaterial = (opts) => {
        const cacheKey = `${opts.color}_${opts.metalness ?? 0.5}_${opts.roughness ?? 0.45}_${opts.emissive ?? ''}_${opts.emissiveIntensity ?? 0}_${opts.transparent ?? false}_${opts.opacity ?? 1.0}_${!!opts.map}_${opts.doubleSided !== false}_${!!opts.isCasing}`;
        if (materialCache.has(cacheKey)) {
          return materialCache.get(cacheKey);
        }
        const mat = new T.MeshStandardMaterial({
          color: opts.color,
          metalness: opts.metalness ?? 0.5,
          roughness: opts.roughness ?? 0.45,
          emissive: opts.emissive ?? '#000000',
          emissiveIntensity: opts.emissiveIntensity ?? 0,
          transparent: opts.transparent ?? false,
          opacity: opts.opacity ?? 1.0,
          map: opts.map ?? null,
          side: opts.doubleSided !== false ? T.DoubleSide : T.FrontSide,
          clippingPlanes: opts.isCasing ? [clipPlane] : [],
          clipShadows: true,
        });
        if (opts.isCasing) animTargetsRef.current.casingMaterials.push(mat);
        animTargetsRef.current.allMaterials.push(mat);
        materialCache.set(cacheKey, mat);
        return mat;
      };

      const addBox = (x1, y1, z1, x2, y2, z2, options) => {
        const sx = Math.abs(x2 - x1);
        const sy = Math.abs(y2 - y1);
        const sz = Math.abs(z2 - z1);
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;
        const cz = (z1 + z2) / 2;

        const geo = new T.BoxGeometry(sx, sy, sz);
        const mat = createPBRMaterial({
          color: options.color,
          metalness: options.metalness ?? (options.isCasing ? 0.78 : 0.35),
          roughness: options.roughness ?? (options.isCasing ? 0.32 : 0.65),
          emissive: options.emissive ?? (options.temp > 450 ? getTemperatureColor(options.temp) : '#000000'),
          emissiveIntensity: options.emissiveIntensity ?? getTemperatureEmissiveIntensity(options.temp),
          transparent: (options.opacity ?? 1) < 1,
          opacity: options.opacity ?? 1,
          map: options.useBrickTex ? brickTex : null,
          isCasing: options.isCasing,
        });

        const mesh = new T.Mesh(geo, mat);
        mesh.position.set(cx, cy, cz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { label: options.label, temp: options.temp, isCasing: !!options.isCasing };

        if (options.withEdges !== false) {
          const edgesGeo = new T.EdgesGeometry(geo);
          const edgesMat = new T.LineBasicMaterial({
            color: options.isCasing ? '#475569' : '#1e293b',
            transparent: true,
            opacity: 0.45,
            clippingPlanes: options.isCasing ? [clipPlane] : [],
          });
          const line = new T.LineSegments(edgesGeo, edgesMat);
          line.raycast = () => {};
          mesh.add(line);
        }

        const targetParent = options.parent || root;
        targetParent.add(mesh);
        return mesh;
      };

      // Нормализуем полугабариты печи
      const rawL = inputData?.length || (inputData?.dimensions?.length) || 4.0;
      const rawH = inputData?.height || (inputData?.dimensions?.height) || 3.0;
      const rawW = inputData?.width || (inputData?.dimensions?.width) || 3.6;
      const L = Math.min(3.2, Math.max(1.4, rawL > 3 ? rawL / 2 : rawL));
      const H = Math.min(2.2, Math.max(1.1, rawH > 2.5 ? rawH / 2 : rawH));
      const W = Math.min(2.8, Math.max(1.2, rawW > 2.8 ? rawW / 2 : rawW));

      const {
        tMaxEff: curTMax,
        tFurnaceEff: curTFurnace,
        tSurfaceEff: curTSurface,
        tCoreEff: curTCore,
        tCasingEff: curTCasing,
      } = latestPropsRef.current;

      // ======================================================================
      // 1. КАМЕРНАЯ ПЕЧЬ ПЕРИОДИЧЕСКОГО ДЕЙСТВИЯ (CHAMBER)
      // ======================================================================
      if (type === 'chamber') {
        const wallThick = 0.08;
        addBox(-L, -H, -W, L, H, -W + wallThick, {
          color: '#293548',
          temp: curTCasing,
          label: 'Стальной каркас и кожух (задняя стенка)',
          isCasing: true,
        });
        addBox(-L, -H, W - wallThick, L, H, W, {
          color: '#293548',
          temp: curTCasing,
          label: 'Стальной каркас и кожух (передняя портальная стенка)',
          isCasing: true,
        });
        addBox(-L, -H, -W, -L + wallThick, H, W, {
          color: '#293548',
          temp: curTCasing,
          label: 'Стальной каркас и кожух (левая торцевая стенка)',
          isCasing: true,
        });
        addBox(L - wallThick, -H, -W, L, H, W, {
          color: '#293548',
          temp: curTCasing,
          label: 'Стальной каркас и кожух (правая торцевая стенка)',
          isCasing: true,
        });

        // Силовые двутавровые колонны каркаса (Buckstay)
        const buckstayX = [-L + 0.05, -L * 0.5, 0, L * 0.5, L - 0.05];
        buckstayX.forEach((bx) => {
          [-W - 0.06, W + 0.06].forEach((bz) => {
            addBox(bx - 0.06, -H - 0.1, bz - 0.06, bx + 0.06, H + 0.25, bz + 0.06, {
              color: '#475569',
              temp: curTCasing - 10,
              label: 'Силовая двутавровая колонна каркаса (Buckstay)',
              isCasing: true,
              metalness: 0.85,
              roughness: 0.25,
            });
          });
          addBox(bx - 0.05, H + 0.42, -W - 0.1, bx + 0.05, H + 0.52, W + 0.1, {
            color: '#334155',
            temp: curTCasing,
            label: 'Верхняя поперечная стяжка каркаса',
            isCasing: true,
          });
        });

        // Арочный полуцилиндрический свод камеры
        const archGroup = new T.Group();
        root.add(archGroup);
        const archSegments = 18;
        for (let i = 0; i < archSegments; i++) {
          const a1 = (Math.PI * i) / archSegments;
          const a2 = (Math.PI * (i + 1)) / archSegments;
          const am = (a1 + a2) / 2;
          const zCenter = Math.cos(am) * (W - 0.15);
          const yCenter = H - 0.05 + Math.sin(am) * 0.48;
          const segWidth = (Math.PI * (W - 0.15)) / archSegments + 0.04;

          const brickGeo = new T.BoxGeometry(L * 2 - 0.2, 0.22, segWidth);
          const brickMat = createPBRMaterial({
            color: '#ca8a04',
            metalness: 0.15,
            roughness: 0.75,
            map: brickTex,
            emissive: getTemperatureColor(curTFurnace + 40),
            emissiveIntensity: getTemperatureEmissiveIntensity(curTFurnace) * 0.45,
            isCasing: true,
          });
          const brickMesh = new T.Mesh(brickGeo, brickMat);
          brickMesh.position.set(0, yCenter, zCenter);
          brickMesh.rotation.x = am - Math.PI / 2;
          brickMesh.userData = { label: 'Арочный свод (шамотный клиновой кирпич ША-5)', temp: curTFurnace + 40, isCasing: true };
          archGroup.add(brickMesh);

          const skinGeo = new T.BoxGeometry(L * 2, 0.05, segWidth + 0.02);
          const skinMat = createPBRMaterial({
            color: '#334155',
            metalness: 0.8,
            roughness: 0.3,
            isCasing: true,
          });
          const skinMesh = new T.Mesh(skinGeo, skinMat);
          skinMesh.position.set(0, H - 0.05 + Math.sin(am) * 0.62, Math.cos(am) * (W - 0.02));
          skinMesh.rotation.x = am - Math.PI / 2;
          skinMesh.userData = { label: 'Внешний стальной лист арочного свода', temp: curTCasing + 15, isCasing: true };
          archGroup.add(skinMesh);
        }

        // Огнеупорная шамотная кладка стен (ША-5)
        const liningThick = 0.26;
        addBox(-L + 0.08, -H + 0.25, -W + 0.08, L - 0.08, H - 0.02, -W + 0.08 + liningThick, {
          color: '#b45309',
          temp: curTFurnace,
          label: 'Шамотная кладка ША-5 (задняя стена)',
          useBrickTex: true,
          isCasing: true,
        });
        addBox(-L + 0.08, -H + 0.25, W - 0.08 - liningThick, L - 0.08, H - 0.02, W - 0.08, {
          color: '#b45309',
          temp: curTFurnace,
          label: 'Шамотная кладка ША-5 (передняя стена)',
          useBrickTex: true,
          isCasing: true,
        });
        addBox(-L + 0.08, -H + 0.25, -W + 0.25, -L + 0.08 + liningThick, H - 0.02, W - 0.25, {
          color: '#b45309',
          temp: curTFurnace,
          label: 'Шамотная кладка ША-5 (левая торцевая стена)',
          useBrickTex: true,
          isCasing: true,
        });
        addBox(L - 0.08 - liningThick, -H + 0.25, -W + 0.25, L - 0.08, H - 0.02, W - 0.25, {
          color: '#b45309',
          temp: curTFurnace,
          label: 'Шамотная кладка ША-5 (правая торцевая стена)',
          useBrickTex: true,
          isCasing: true,
        });

        // Рельсовый путь и песчаный затвор выкатной подины
        [-0.95, 0.95].forEach((rz) => {
          addBox(-L - 0.2, -H - 0.08, rz - 0.05, L + 2.2, -H + 0.02, rz + 0.05, {
            color: '#64748b',
            temp: 45,
            label: 'Рельсовый путь выкатной тележки (Р65)',
            metalness: 0.9,
            roughness: 0.2,
          });
        });

        [-W + 0.36, W - 0.36].forEach((sz) => {
          addBox(-L + 0.35, -H + 0.04, sz - 0.06, L - 0.35, -H + 0.16, sz + 0.06, {
            color: '#ca8a04',
            temp: 165,
            label: 'Песчаный герметичный затвор подины',
            roughness: 0.9,
            metalness: 0.1,
          });
        });

        // Выдвижная подовая тележка с садкой
        const carGroup = new T.Group();
        root.add(carGroup);
        animTargetsRef.current.carHearthGroup = carGroup;

        addBox(-L + 0.4, -H + 0.05, -W + 0.4, L - 0.4, -H + 0.22, W - 0.4, {
          color: '#1e293b',
          temp: 140,
          label: 'Выкатная подовая тележка (стальная рама)',
          parent: carGroup,
          metalness: 0.82,
          roughness: 0.35,
        });
        addBox(-L + 0.42, -H + 0.22, -W + 0.42, L - 0.42, -H + 0.36, W - 0.42, {
          color: '#9a3412',
          temp: Math.round(curTFurnace * 0.72),
          label: 'Огнеупорная подина выкатной тележки',
          parent: carGroup,
          useBrickTex: true,
        });

        [-1.1, -0.38, 0.38, 1.1].forEach((wx) => {
          [-0.95, 0.95].forEach((wz) => {
            const wheelGeo = new T.CylinderGeometry(0.11, 0.11, 0.08, 20);
            const wheelMat = createPBRMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.2 });
            const wheel = new T.Mesh(wheelGeo, wheelMat);
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(wx, -H + 0.06, wz);
            wheel.userData = { label: 'Ходовое двухребордное колесо тележки', temp: 85 };
            carGroup.add(wheel);
          });
        });

        [-0.85, -0.28, 0.28, 0.85].forEach((bx) => {
          addBox(bx - 0.07, -H + 0.36, -0.88, bx + 0.07, -H + 0.44, 0.88, {
            color: '#475569',
            temp: curTSurface,
            label: 'Жаропрочный подовый брус (Х28Н48В5)',
            parent: carGroup,
          });
        });

        // Садка: 3 массивных слитка с градиентом Фурье (ядро отстает по температуре)
        [-0.58, 0, 0.58].forEach((iz, idx) => {
          const surfMesh = addBox(-1.1, -H + 0.44, iz - 0.22, 1.1, -H + 1.06, iz + 0.22, {
            color: getTemperatureColor(curTSurface),
            temp: curTSurface,
            label: `Массивная садка: Слиток #${idx + 1} (Поверхность)`,
            parent: carGroup,
            metalness: 0.45,
            roughness: 0.4,
            opacity: 0.84,
          });
          surfMesh.userData.chargeRole = 'surface';
          animTargetsRef.current.chargeMeshes.push(surfMesh);

          const coreMesh = addBox(-0.96, -H + 0.52, iz - 0.13, 0.96, -H + 0.98, iz + 0.13, {
            color: getTemperatureColor(curTCore),
            temp: curTCore,
            label: `Массивная садка: Тепловое ядро слитка #${idx + 1} (Закон Фурье)`,
            parent: carGroup,
            metalness: 0.35,
            roughness: 0.5,
            withEdges: false,
          });
          coreMesh.userData.chargeRole = 'core';
          animTargetsRef.current.chargeMeshes.push(coreMesh);
        });

        // Скоростные газовые горелки (ГСВ) и турбулентные факелы
        const burners = [
          { gx: -1.25, gz: -W + 0.05, dirZ: 1, label: 'Скоростная газовая горелка ГСВ-1 (задняя)' },
          { gx: 1.25, gz: -W + 0.05, dirZ: 1, label: 'Скоростная газовая горелка ГСВ-2 (задняя)' },
          { gx: 0.0, gz: W - 0.05, dirZ: -1, label: 'Скоростная газовая горелка ГСВ-3 (передняя шахматная)' },
        ];

        burners.forEach((bCfg, bIdx) => {
          const isFront = bCfg.dirZ < 0;
          addBox(
            bCfg.gx - 0.16,
            -H + 0.62,
            isFront ? bCfg.gz - 0.22 : bCfg.gz,
            bCfg.gx + 0.16,
            -H + 0.94,
            isFront ? bCfg.gz + 0.12 : bCfg.gz + 0.25,
            {
              color: '#ef4444',
              temp: 220,
              label: bCfg.label,
              isCasing: isFront,
              metalness: 0.7,
              roughness: 0.3,
            }
          );

          const flameGroup = new T.Group();
          const flameZStart = isFront ? W - 0.34 : -W + 0.34;
          flameGroup.position.set(bCfg.gx, -H + 0.78, flameZStart);
          flameGroup.rotation.x = isFront ? -Math.PI / 2 : Math.PI / 2;
          root.add(flameGroup);

          const outerGeo = new T.ConeGeometry(0.24, 1.55, 20, 1, true);
          outerGeo.translate(0, 1.55 / 2, 0);
          const outerCone = new T.Mesh(
            outerGeo,
            new T.MeshBasicMaterial({
              color: '#f97316',
              transparent: true,
              opacity: 0.42,
              side: T.DoubleSide,
              depthWrite: false,
              clippingPlanes: isFront ? [clipPlane] : [],
            })
          );
          outerCone.userData = { label: `Факел горения #${bIdx + 1} (фронт пламени)`, temp: curTMax - 120 };
          flameGroup.add(outerCone);

          const innerGeo = new T.ConeGeometry(0.12, 1.05, 16);
          innerGeo.translate(0, 1.05 / 2, 0);
          const innerCone = new T.Mesh(
            innerGeo,
            new T.MeshBasicMaterial({
              color: '#fef08a',
              transparent: true,
              opacity: 0.85,
              depthWrite: false,
              clippingPlanes: isFront ? [clipPlane] : [],
            })
          );
          innerCone.userData = { label: `Ядро факела горения #${bIdx + 1}`, temp: curTMax };
          flameGroup.add(innerCone);

          const burnerLight = new T.PointLight('#fb923c', 1.4, 3.8);
          burnerLight.position.set(0, 0.7, 0);
          flameGroup.add(burnerLight);

          animTargetsRef.current.flames.push({ group: flameGroup, outerCone, innerCone, light: burnerLight, phase: bIdx * 2.1 });
        });

        // Боров и вертикальная дымовая труба
        addBox(-L - 0.55, -H + 0.15, -0.45, -L, -H + 0.65, 0.45, {
          color: '#334155',
          temp: 540,
          label: 'Боковой подовый боров отвода дымовых газов',
          metalness: 0.75,
          roughness: 0.4,
        });
        const chimneyGeo = new T.CylinderGeometry(0.28, 0.34, 3.4, 24);
        const chimneyMat = createPBRMaterial({ color: '#1e293b', metalness: 0.8, roughness: 0.35 });
        const chimney = new T.Mesh(chimneyGeo, chimneyMat);
        chimney.position.set(-L - 0.45, 0.25, 0);
        chimney.userData = { label: 'Вертикальный дымоход и рекуператор уходящих газов', temp: 480 };
        root.add(chimney);
      }

      // ======================================================================
      // 2. КОНВЕЙЕРНАЯ СУШИЛЬНАЯ ПЕЧЬ (CONVEYOR)
      // ======================================================================
      else if (type === 'conveyor') {
        const tunL = 3.2;
        const tunH = 1.05;
        const tunW = 1.25;

        const zones = [
          { x1: -tunL, x2: -tunL / 3, name: 'Зона I: Подогрев и удаление влаги', color: '#1e3a8a', temp: 260 },
          { x1: -tunL / 3, x2: tunL / 3, name: 'Зона II: Активный нагрев', color: '#9a3412', temp: curTFurnace },
          { x1: tunL / 3, x2: tunL, name: 'Зона III: Выдержка и охлаждение', color: '#334155', temp: 490 },
        ];

        zones.forEach((z, idx) => {
          addBox(z.x1 + 0.03, -0.35, -tunW, z.x2 - 0.03, tunH, tunW, {
            color: '#1e293b',
            temp: curTCasing + idx * 12,
            label: `${z.name} (Стальной кожух)`,
            isCasing: true,
          });
          addBox(z.x1 + 0.08, -0.2, -tunW + 0.16, z.x2 - 0.08, tunH - 0.14, tunW - 0.16, {
            color: z.color,
            temp: z.temp,
            label: `${z.name} (Огнеупорная футеровка)`,
            useBrickTex: true,
            isCasing: true,
          });
          [z.x1 + 0.25, z.x2 - 0.25].forEach((lx) => {
            [-tunW + 0.15, tunW - 0.15].forEach((lz) => {
              addBox(lx - 0.06, -H, lz - 0.06, lx + 0.06, -0.35, lz + 0.06, {
                color: '#475569',
                temp: 35,
                label: 'Опорная стойка конвейерного туннеля',
              });
            });
          });
        });

        // Сетчатая конвейерная лента
        const beltLen = tunL * 2 + 2.4;
        const beltTex = createProceduralMeshBeltTexture(T);
        animTargetsRef.current.conveyorBeltTex = beltTex;

        const beltGeo = new T.BoxGeometry(beltLen, 0.05, tunW * 1.35);
        const beltMat = createPBRMaterial({
          color: '#94a3b8',
          metalness: 0.85,
          roughness: 0.3,
          map: beltTex,
        });
        const beltMesh = new T.Mesh(beltGeo, beltMat);
        beltMesh.position.set(0, -0.22, 0);
        beltMesh.userData = { label: 'Жаропрочная сетчатая конвейерная лента', temp: 340 };
        root.add(beltMesh);

        // Приводной и натяжной барабаны
        [-tunL - 1.15, tunL + 1.15].forEach((dx, i) => {
          const drumGeo = new T.CylinderGeometry(0.24, 0.24, tunW * 1.45, 24);
          const drumMat = createPBRMaterial({ color: '#475569', metalness: 0.9, roughness: 0.2 });
          const drum = new T.Mesh(drumGeo, drumMat);
          drum.rotation.x = Math.PI / 2;
          drum.position.set(dx, -0.34, 0);
          drum.userData = {
            label: i === 0 ? 'Натяжной барабан загрузки' : 'Приводной барабан выгрузки',
            temp: 60,
          };
          root.add(drum);
          animTargetsRef.current.conveyorRollers.push(drum);
        });

        // Опорные ролики подины
        for (let rx = -tunL - 0.8; rx <= tunL + 0.8; rx += 0.55) {
          const rGeo = new T.CylinderGeometry(0.06, 0.06, tunW * 1.4, 14);
          const rMat = createPBRMaterial({ color: '#64748b', metalness: 0.85, roughness: 0.25 });
          const roller = new T.Mesh(rGeo, rMat);
          roller.rotation.x = Math.PI / 2;
          roller.position.set(rx, -0.29, 0);
          roller.userData = { label: 'Опорный печной ролик конвейера', temp: 210 };
          root.add(roller);
          animTargetsRef.current.conveyorRollers.push(roller);
        }

        // 12 движущихся заготовок с непрерывным градиентом прогрева 20 -> 900°C
        const numBillets = 12;
        for (let i = 0; i < numBillets; i++) {
          const bGeo = new T.BoxGeometry(0.36, 0.22, 0.95);
          const bMat = createPBRMaterial({ color: '#0f172a', metalness: 0.45, roughness: 0.4 });
          const billet = new T.Mesh(bGeo, bMat);
          const frac = i / numBillets;
          const bx = -tunL - 0.9 + frac * (tunL * 2 + 1.8);
          billet.position.set(bx, -0.08, 0);
          billet.userData = {
            label: `Движущаяся заготовка на ленте #${i + 1}`,
            temp: 20,
            baseProgress: frac,
          };
          root.add(billet);
          animTargetsRef.current.conveyorBillets.push(billet);
        }

        // 4 сводовые горелки с направленным вниз пламенем
        [-1.1, -0.38, 0.38, 1.1].forEach((gx, idx) => {
          addBox(gx - 0.14, tunH, -0.25, gx + 0.14, tunH + 0.28, 0.25, {
            color: '#ef4444',
            temp: 190,
            label: `Сводовая горелка конвейера #${idx + 1}`,
            isCasing: true,
          });

          const flameGroup = new T.Group();
          flameGroup.position.set(gx, tunH - 0.15, 0);
          flameGroup.rotation.x = Math.PI;
          root.add(flameGroup);

          const outerGeo = new T.ConeGeometry(0.22, 0.85, 16, 1, true);
          outerGeo.translate(0, 0.85 / 2, 0);
          const outerCone = new T.Mesh(
            outerGeo,
            new T.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false })
          );

          const innerGeo = new T.ConeGeometry(0.1, 0.55, 12);
          innerGeo.translate(0, 0.55 / 2, 0);
          const innerCone = new T.Mesh(
            innerGeo,
            new T.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.88, depthWrite: false })
          );

          const light = new T.PointLight('#fb923c', 1.1, 2.8);
          light.position.set(0, 0.45, 0);
          flameGroup.add(outerCone, innerCone, light);
          animTargetsRef.current.flames.push({ group: flameGroup, outerCone, innerCone, light, phase: idx * 1.4 });
        });
      }

      // ======================================================================
      // 3. ВРАЩАЮЩИЙСЯ СУШИЛЬНЫЙ БАРАБАН (DRUM)
      // ======================================================================
      else if (type === 'drum') {
        const slopeRad = ((inputData?.drumAngleDeg ?? 3.5) * Math.PI) / 180;
        const drumLen = 5.4;
        const drumRad = 1.05;

        // Загрузочная камера и течка сырья
        addBox(-drumLen / 2 - 0.65, -0.95, -1.2, -drumLen / 2 + 0.15, 1.35, 1.2, {
          color: '#1e293b',
          temp: 180,
          label: 'Загрузочная камера и течка влажного материала',
          isCasing: true,
        });
        addBox(-drumLen / 2 - 0.95, 0.65, -0.4, -drumLen / 2 - 0.2, 1.65, 0.4, {
          color: '#475569',
          temp: 45,
          label: 'Питающая загрузочная течка сыпучего материала',
        });

        // Разгрузочная камера и теплогенератор
        addBox(drumLen / 2 - 0.15, -1.15, -1.25, drumLen / 2 + 0.75, 1.2, 1.25, {
          color: '#293548',
          temp: 320,
          label: 'Камера выгрузки сухого материала и топка',
          isCasing: true,
        });

        // Наклонная ось барабана
        const inclinedFrame = new T.Group();
        inclinedFrame.rotation.z = -slopeRad;
        root.add(inclinedFrame);

        const rotatingDrum = new T.Group();
        inclinedFrame.add(rotatingDrum);
        animTargetsRef.current.drumRotatingGroup = rotatingDrum;

        // Стальная обечайка барабана
        const shellGeo = new T.CylinderGeometry(drumRad, drumRad, drumLen, 36, 1, true);
        shellGeo.rotateZ(Math.PI / 2);
        const shellMesh = new T.Mesh(
          shellGeo,
          createPBRMaterial({ color: '#334155', metalness: 0.82, roughness: 0.28, isCasing: true })
        );
        shellMesh.userData = { label: 'Цилиндрическая сварная обечайка барабана', temp: curTCasing + 35, isCasing: true };
        rotatingDrum.add(shellMesh);

        // Внутренняя футеровка
        const innerShellGeo = new T.CylinderGeometry(drumRad - 0.08, drumRad - 0.08, drumLen - 0.1, 36, 1, true);
        innerShellGeo.rotateZ(Math.PI / 2);
        const innerShellMesh = new T.Mesh(
          innerShellGeo,
          createPBRMaterial({ color: '#b45309', metalness: 0.2, roughness: 0.75, map: brickTex, isCasing: true })
        );
        innerShellMesh.userData = { label: 'Внутренняя огнеупорная футеровка барабана', temp: curTFurnace, isCasing: true };
        rotatingDrum.add(innerShellMesh);

        // 2 массивных кованых опорных бандажа и роликоопоры
        [-1.55, 1.55].forEach((tx, idx) => {
          const tireGeo = new T.CylinderGeometry(drumRad + 0.14, drumRad + 0.14, 0.34, 40);
          tireGeo.rotateZ(Math.PI / 2);
          const tireMesh = new T.Mesh(tireGeo, createPBRMaterial({ color: '#94a3b8', metalness: 0.92, roughness: 0.18 }));
          tireMesh.position.set(tx, 0, 0);
          tireMesh.userData = { label: `Массивный кованый опорный бандаж #${idx + 1}`, temp: 95 };
          rotatingDrum.add(tireMesh);

          [-0.78, 0.78].forEach((rz) => {
            const trunnionGeo = new T.CylinderGeometry(0.28, 0.28, 0.42, 24);
            trunnionGeo.rotateZ(Math.PI / 2);
            const trunnion = new T.Mesh(trunnionGeo, createPBRMaterial({ color: '#64748b', metalness: 0.9, roughness: 0.22 }));
            trunnion.position.set(tx, -drumRad - 0.12, rz);
            trunnion.userData = { label: 'Опорно-упорный ролик с подшипниковой стойкой', temp: 55 };
            inclinedFrame.add(trunnion);
            animTargetsRef.current.conveyorRollers.push(trunnion);

            addBox(tx - 0.3, -H - 0.1, rz - 0.25, tx + 0.3, -drumRad - 0.15, rz + 0.25, {
              color: '#1e293b',
              temp: 30,
              label: 'Станина роликоопоры барабана',
              parent: inclinedFrame,
            });
          });
        });

        // Зубчатый венец (Girth Gear) и подвенцовая шестерня
        const gearRingGeo = new T.CylinderGeometry(drumRad + 0.22, drumRad + 0.22, 0.28, 36);
        gearRingGeo.rotateZ(Math.PI / 2);
        const gearMat = createPBRMaterial({ color: '#ca8a04', metalness: 0.86, roughness: 0.28 });
        const gearRing = new T.Mesh(gearRingGeo, gearMat);
        gearRing.userData = { label: 'Центральный зубчатый венец (Girth Gear)', temp: 80 };
        rotatingDrum.add(gearRing);

        for (let t = 0; t < 36; t++) {
          const ang = (t / 36) * Math.PI * 2;
          const tooth = new T.Mesh(new T.BoxGeometry(0.26, 0.08, 0.08), gearMat);
          tooth.position.set(0, Math.sin(ang) * (drumRad + 0.25), Math.cos(ang) * (drumRad + 0.25));
          tooth.rotation.x = -ang;
          gearRing.add(tooth);
        }

        const pinion = new T.Mesh(
          new T.CylinderGeometry(0.26, 0.26, 0.32, 18).rotateZ(Math.PI / 2),
          gearMat
        );
        pinion.position.set(0, -drumRad - 0.12, 1.12);
        pinion.userData = { label: 'Приводная подвенцовая шестерня главного привода', temp: 65 };
        inclinedFrame.add(pinion);
        animTargetsRef.current.drumPinion = pinion;

        addBox(-0.45, -H - 0.05, 1.15, 0.45, -drumRad + 0.05, 1.65, {
          color: '#0284c7',
          temp: 55,
          label: 'Главный приводной редуктор и электродвигатель барабана',
          parent: inclinedFrame,
        });

        // 12 внутренних подъемно-лопастных насадок
        const numFlights = 12;
        for (let f = 0; f < numFlights; f++) {
          const ang = (f / numFlights) * Math.PI * 2;
          const flight = new T.Mesh(
            new T.BoxGeometry(drumLen - 0.6, 0.22, 0.04),
            createPBRMaterial({ color: '#94a3b8', metalness: 0.75, roughness: 0.35 })
          );
          const rFlight = drumRad - 0.19;
          flight.position.set(0, Math.sin(ang) * rFlight, Math.cos(ang) * rFlight);
          flight.rotation.x = -ang;
          flight.userData = { label: `Внутренняя Г-образная подъёмная насадка #${f + 1}`, temp: curTFurnace - 40 };
          rotatingDrum.add(flight);
        }

        // 42 частицы сыпучего материала внутри барабана
        const numGrains = 42;
        for (let g = 0; g < numGrains; g++) {
          const gx = -drumLen / 2 + 0.4 + (g / numGrains) * (drumLen - 0.8);
          const grainTemp = Math.round(tInitial + (g / numGrains) * (curTFurnace - tInitial));
          const grain = new T.Mesh(
            new T.DodecahedronGeometry(0.08 + (g % 3) * 0.02, 0),
            createPBRMaterial({
              color: getTemperatureColor(grainTemp),
              emissive: getTemperatureColor(grainTemp),
              emissiveIntensity: getTemperatureEmissiveIntensity(grainTemp) * 0.6,
              roughness: 0.8,
              metalness: 0.2,
            })
          );
          const ang = (g * 1.7) % (Math.PI * 2);
          const rad = 0.25 + ((g * 0.37) % 0.55);
          grain.position.set(gx, Math.sin(ang) * rad, Math.cos(ang) * rad);
          grain.userData = {
            label: 'Частица высушиваемого сыпучего материала',
            temp: grainTemp,
            baseAngle: ang,
            baseRad: rad,
          };
          rotatingDrum.add(grain);
          animTargetsRef.current.drumParticles.push(grain);
        }

        // Осевой факел теплогенератора
        const drumFlame = new T.Group();
        drumFlame.position.set(drumLen / 2 - 0.1, 0, 0);
        drumFlame.rotation.z = Math.PI / 2;
        inclinedFrame.add(drumFlame);

        const dOuterGeo = new T.ConeGeometry(0.38, 2.3, 20, 1, true);
        dOuterGeo.translate(0, 2.3 / 2, 0);
        const dOuter = new T.Mesh(
          dOuterGeo,
          new T.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false })
        );

        const dInnerGeo = new T.ConeGeometry(0.18, 1.4, 16);
        dInnerGeo.translate(0, 1.4 / 2, 0);
        const dInner = new T.Mesh(
          dInnerGeo,
          new T.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.9, depthWrite: false })
        );
        const dLight = new T.PointLight('#fb923c', 1.8, 4.5);
        dLight.position.set(0, 1.1, 0);
        drumFlame.add(dOuter, dInner, dLight);
        animTargetsRef.current.flames.push({ group: drumFlame, outerCone: dOuter, innerCone: dInner, light: dLight, phase: 0.5 });
      }

      // ======================================================================
      // 4. ЭЛЕКТРИЧЕСКАЯ СУШИЛЬНАЯ ПЕЧЬ СОПРОТИВЛЕНИЯ (ELECTRIC)
      // ======================================================================
      else if (type === 'electric') {
        const eL = 1.45;
        const eH = 1.45;
        const eW = 1.35;

        // Кожух шкафной печи
        addBox(-eL, -eH, -eW, eL, eH, -eW + 0.08, {
          color: '#1e293b',
          temp: curTCasing,
          label: 'Шкафной корпус электропечи (задняя стенка)',
          isCasing: true,
        });
        addBox(-eL, -eH, -eW, -eL + 0.08, eH, eW, {
          color: '#1e293b',
          temp: curTCasing,
          label: 'Шкафной корпус электропечи (левая стенка)',
          isCasing: true,
        });
        addBox(eL - 0.08, -eH, -eW, eL, eH, eW, {
          color: '#1e293b',
          temp: curTCasing,
          label: 'Шкафной корпус электропечи (правая стенка)',
          isCasing: true,
        });
        addBox(-eL, eH - 0.1, -eW, eL, eH, eW, {
          color: '#1e293b',
          temp: curTCasing + 10,
          label: 'Верхний свод корпуса электропечи',
          isCasing: true,
        });

        // Муллитокремнеземистое керамоволокно (МКРВ)
        const fiberColor = '#cbd5e1';
        addBox(-eL + 0.08, -eH + 0.15, -eW + 0.08, eL - 0.08, eH - 0.1, -eW + 0.28, {
          color: fiberColor,
          temp: curTFurnace,
          label: 'Керамоволокно МКРВ (задняя стенка)',
          roughness: 0.92,
          metalness: 0.05,
          isCasing: true,
        });
        addBox(-eL + 0.08, -eH + 0.15, -eW + 0.28, -eL + 0.28, eH - 0.1, eW - 0.15, {
          color: fiberColor,
          temp: curTFurnace,
          label: 'Керамоволокно МКРВ (левая стенка)',
          roughness: 0.92,
          metalness: 0.05,
          isCasing: true,
        });
        addBox(eL - 0.28, -eH + 0.15, -eW + 0.28, eL - 0.08, eH - 0.1, eW - 0.15, {
          color: fiberColor,
          temp: curTFurnace,
          label: 'Керамоволокно МКРВ (правая стенка)',
          roughness: 0.92,
          metalness: 0.05,
          isCasing: true,
        });

        // Уплотнение дверного проема
        addBox(-eL + 0.18, -eH + 0.18, eW - 0.14, eL - 0.18, eH - 0.12, eW - 0.06, {
          color: '#f8fafc',
          temp: 160,
          label: 'Термостойкое уплотнение двери из керамоволокна',
          roughness: 0.95,
          metalness: 0.05,
          isCasing: true,
        });

        // Поворотная дверь на петлях
        const doorGroup = new T.Group();
        doorGroup.position.set(-eL + 0.05, 0, eW);
        root.add(doorGroup);
        animTargetsRef.current.electricDoorGroup = doorGroup;

        addBox(0, -eH + 0.08, 0, eL * 2 - 0.1, eH - 0.08, 0.14, {
          color: '#334155',
          temp: curTCasing,
          label: 'Распашная дверь электропечи',
          parent: doorGroup,
          isCasing: true,
        });

        // Зигзагообразные нихромовые/фехралевые спиральные ТЭНы (Х20Н80)
        const buildSerpentineHeater = (wall) => {
          const points = [];
          const rows = 5;
          for (let r = 0; r < rows; r++) {
            const y = -eH + 0.45 + (r / (rows - 1)) * (eH * 2 - 0.95);
            const steps = 16;
            for (let s = 0; s <= steps; s++) {
              const u = r % 2 === 0 ? s / steps : 1 - s / steps;
              const wave = Math.sin(s * Math.PI * 3) * 0.035;
              if (wall === 'left') {
                const z = -eW + 0.45 + u * (eW * 2 - 0.85);
                points.push(new T.Vector3(-eL + 0.34, y + wave, z));
              } else if (wall === 'right') {
                const z = -eW + 0.45 + u * (eW * 2 - 0.85);
                points.push(new T.Vector3(eL - 0.34, y + wave, z));
              } else {
                const x = -eL + 0.45 + u * (eL * 2 - 0.9);
                points.push(new T.Vector3(x, y + wave, -eW + 0.34));
              }
            }
          }
          const curve = new T.CatmullRomCurve3(points);
          const tubeGeo = new T.TubeGeometry(curve, 140, 0.032, 10, false);
          const coilTemp = Math.min(1200, curTFurnace + 180);
          const tubeMat = createPBRMaterial({
            color: getTemperatureColor(coilTemp),
            emissive: getTemperatureColor(coilTemp),
            emissiveIntensity: 1.25,
            metalness: 0.5,
            roughness: 0.3,
          });
          const coilMesh = new T.Mesh(tubeGeo, tubeMat);
          coilMesh.userData = {
            label: `Спиральный ТЭН (${wall === 'back' ? 'задний' : wall === 'left' ? 'левый' : 'правый'}, сплав Х20Н80)`,
            temp: coilTemp,
          };
          root.add(coilMesh);
          animTargetsRef.current.electricCoils.push(coilMesh);
        };

        buildSerpentineHeater('left');
        buildSerpentineHeater('right');
        buildSerpentineHeater('back');

        // Решетчатый поддон и 9 цилиндрических деталей садки с градиентом Фурье
        addBox(-eL + 0.42, -eH + 0.25, -eW + 0.42, eL - 0.42, -eH + 0.33, eW - 0.42, {
          color: '#475569',
          temp: curTFurnace - 30,
          label: 'Жаропрочный решетчатый поддон садки',
          metalness: 0.8,
          roughness: 0.35,
        });

        [-0.55, 0, 0.55].forEach((cx, ix) => {
          [-0.52, 0, 0.52].forEach((cz, iz) => {
            const cylGeo = new T.CylinderGeometry(0.19, 0.19, 0.85, 24);
            const cylMat = createPBRMaterial({
              color: getTemperatureColor(curTSurface),
              emissive: getTemperatureColor(curTSurface),
              emissiveIntensity: getTemperatureEmissiveIntensity(curTSurface),
              metalness: 0.45,
              roughness: 0.35,
              transparent: true,
              opacity: 0.86,
            });
            const cyl = new T.Mesh(cylGeo, cylMat);
            cyl.position.set(cx, -eH + 0.76, cz);
            cyl.userData = {
              label: `Цилиндрическая деталь [${ix + 1},${iz + 1}] (Поверхность)`,
              temp: curTSurface,
              chargeRole: 'surface',
            };
            root.add(cyl);
            animTargetsRef.current.chargeMeshes.push(cyl);

            const coreGeo = new T.CylinderGeometry(0.11, 0.11, 0.72, 18);
            const coreMat = createPBRMaterial({
              color: getTemperatureColor(curTCore),
              emissive: getTemperatureColor(curTCore),
              emissiveIntensity: getTemperatureEmissiveIntensity(curTCore),
              metalness: 0.35,
              roughness: 0.5,
            });
            const core = new T.Mesh(coreGeo, coreMat);
            core.position.set(cx, -eH + 0.76, cz);
            core.userData = {
              label: `Цилиндрическая деталь [${ix + 1},${iz + 1}] (Ядро Фурье)`,
              temp: curTCore,
              chargeRole: 'core',
            };
            root.add(core);
            animTargetsRef.current.chargeMeshes.push(core);
          });
        });

        // Сводовый циркуляционный вентилятор
        const motor = new T.Mesh(
          new T.CylinderGeometry(0.24, 0.24, 0.48, 24),
          createPBRMaterial({ color: '#0284c7', metalness: 0.75, roughness: 0.3 })
        );
        motor.position.set(0, eH + 0.24, 0);
        motor.userData = { label: 'Электродвигатель сводового вентилятора', temp: 58 };
        root.add(motor);

        const fanGroup = new T.Group();
        fanGroup.position.set(0, eH - 0.22, 0);
        root.add(fanGroup);
        animTargetsRef.current.electricFan = fanGroup;

        const bladeMat = createPBRMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.2 });
        const hub = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.1, 16), bladeMat);
        fanGroup.add(hub);

        for (let b = 0; b < 6; b++) {
          const ang = (b / 6) * Math.PI * 2;
          const blade = new T.Mesh(new T.BoxGeometry(0.42, 0.08, 0.02), bladeMat);
          blade.position.set(Math.cos(ang) * 0.24, 0, Math.sin(ang) * 0.24);
          blade.rotation.y = -ang;
          blade.rotation.x = 0.45;
          blade.userData = { label: 'Лопатка сводового вентилятора', temp: curTFurnace };
          fanGroup.add(blade);
        }
      }
    },
    [inputData, tInitial]
  );

  // Инициализация Three.js сцены и рендерера
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const heightPx = height || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1120');
    scene.fog = new THREE.FogExp2('#0b1120', 0.032);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, width / heightPx, 0.1, 100);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, heightPx);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Сетка цеха и пол
    const gridHelper = new THREE.GridHelper(18, 36, '#1e293b', '#1e293b');
    gridHelper.position.y = -1.62;
    scene.add(gridHelper);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.85, metalness: 0.2 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.63;
    floor.receiveShadow = true;
    scene.add(floor);

    // Освещение Industrial Cyber-Metallurgy
    const ambientLight = new THREE.AmbientLight('#94a3b8', 0.72);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight('#38bdf8', '#0f172a', 0.55);
    scene.add(hemiLight);

    const mainDirLight = new THREE.DirectionalLight('#f8fafc', 1.15);
    mainDirLight.position.set(6, 9, 7);
    mainDirLight.castShadow = true;
    mainDirLight.shadow.mapSize.width = 1024;
    mainDirLight.shadow.mapSize.height = 1024;
    scene.add(mainDirLight);

    const rimLight = new THREE.DirectionalLight('#fb923c', 0.65);
    rimLight.position.set(-7, 4, -5);
    scene.add(rimLight);

    // Секущая плоскость
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1.5);
    clipPlaneRef.current = clipPlane;

    // Построение геометрии
    buildFurnaceGeometry(THREE, latestPropsRef.current.furnaceType);

    const updateCameraPosition = () => {
      const o = orbitRef.current;
      const sinPhi = Math.sin(o.phi);
      camera.position.x = o.target.x + o.radius * sinPhi * Math.sin(o.theta);
      camera.position.y = o.target.y + o.radius * Math.cos(o.phi);
      camera.position.z = o.target.z + o.radius * sinPhi * Math.cos(o.theta);
      camera.lookAt(o.target.x, o.target.y, o.target.z);
    };
    updateCameraPosition();

    // Raycaster для инспекции узлов
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const domEl = renderer.domElement;

    const onPointerDown = (e) => {
      orbitRef.current.isDragging = true;
      orbitRef.current.isPanning = e.shiftKey || e.button === 2 || e.button === 1;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      container.classList.add('is-dragging');
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e) => {
      const rect = domEl.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (orbitRef.current.isDragging) {
        const dx = e.clientX - orbitRef.current.lastX;
        const dy = e.clientY - orbitRef.current.lastY;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;

        if (orbitRef.current.isPanning) {
          const panSpeed = 0.006 * orbitRef.current.radius;
          orbitRef.current.target.x -= dx * panSpeed * Math.cos(orbitRef.current.theta);
          orbitRef.current.target.z += dx * panSpeed * Math.sin(orbitRef.current.theta);
          orbitRef.current.target.y += dy * panSpeed;
        } else {
          orbitRef.current.theta -= dx * 0.0075;
          orbitRef.current.phi = Math.max(0.18, Math.min(Math.PI / 2 + 0.08, orbitRef.current.phi - dy * 0.0075));
        }
        updateCameraPosition();
        return;
      }

      const now = performance.now();
      if (now - lastRaycastTimeRef.current > 33 && furnaceGroupRef.current) {
        lastRaycastTimeRef.current = now;
        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(furnaceGroupRef.current.children, true);
        const hit = intersects.find((i) => i.object?.userData?.label);
        const hitLabel = hit?.object?.userData?.label || null;
        if (hitLabel !== lastHoverLabelRef.current) {
          lastHoverLabelRef.current = hitLabel;
          if (hit) {
            setHoveredPart({
              label: hit.object.userData.label,
              temp: hit.object.userData.temp ?? latestPropsRef.current.tFurnaceEff,
            });
          } else {
            setHoveredPart(null);
          }
        }
      }
    };

    const onPointerUp = (e) => {
      orbitRef.current.isDragging = false;
      container.classList.remove('is-dragging');
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {}
    };

    const onWheel = (e) => {
      e.preventDefault();
      orbitRef.current.radius = Math.max(3.2, Math.min(16.0, orbitRef.current.radius + e.deltaY * 0.005));
      updateCameraPosition();
    };

    const onContextMenu = (e) => e.preventDefault();

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('contextmenu', onContextMenu);

    // ResizeObserver для плавного изменения размера канваса при ресайзе
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height || heightPx;
        if (w > 0 && h > 0 && cameraRef.current && rendererRef.current) {
          cameraRef.current.aspect = w / h;
          cameraRef.current.updateProjectionMatrix();
          rendererRef.current.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    // Цикл рендеринга и анимации
    let animFrameId = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    let lastPinProjTime = 0;
    let lastPinsKey = '';

    const animate = () => {
      animFrameId = requestAnimationFrame(animate);
      if (typeof document !== 'undefined' && document.hidden) return;
      const elapsed = clock.getElapsedTime();
      const props = latestPropsRef.current;

      // 1. Авто-вращение
      if (props.autoRotate && !orbitRef.current.isDragging) {
        orbitRef.current.theta += 0.0045;
        updateCameraPosition();
      }

      // 2. Секущая плоскость
      const clipRatio = Math.max(0, Math.min(100, props.clipping)) / 100;
      const maxSpan = props.clipAxis === 'x' ? 3.5 : props.clipAxis === 'y' ? 2.4 : 2.3;
      if (props.clipAxis === 'z') {
        clipPlane.normal.set(0, 0, -1);
      } else if (props.clipAxis === 'x') {
        clipPlane.normal.set(-1, 0, 0);
      } else {
        clipPlane.normal.set(0, -1, 0);
      }
      clipPlane.constant = clipRatio <= 0.01 ? 999 : maxSpan * (1 - clipRatio * 1.85);

      animTargetsRef.current.allMaterials.forEach((m) => {
        m.wireframe = !!props.showWireframe;
        if (props.clipCasingOnly) {
          m.clippingPlanes = animTargetsRef.current.casingMaterials.includes(m) ? [clipPlane] : [];
        } else {
          m.clippingPlanes = [clipPlane];
        }
      });

      // 3. Пульсация факелов
      animTargetsRef.current.flames.forEach((f) => {
        const flicker = 1 + Math.sin(elapsed * 18 + f.phase) * 0.09 + Math.cos(elapsed * 29 + f.phase) * 0.05;
        f.outerCone.scale.set(1 + Math.sin(elapsed * 12 + f.phase) * 0.06, flicker, 1 + Math.cos(elapsed * 14) * 0.06);
        f.innerCone.scale.set(1, 0.92 + Math.sin(elapsed * 23 + f.phase) * 0.12, 1);
        f.light.intensity = 1.25 + Math.sin(elapsed * 19 + f.phase) * 0.35;
      });

      // 4. Прогрев садки по Фурье
      if (animTargetsRef.current.chargeMeshes.length > 0) {
        const surfRGB = getTemperatureRGB(props.tSurfaceEff);
        const coreRGB = getTemperatureRGB(props.tCoreEff);
        animTargetsRef.current.chargeMeshes.forEach((mesh) => {
          const isCore = mesh.userData.chargeRole === 'core';
          const rgb = isCore ? coreRGB : surfRGB;
          const tempVal = isCore ? props.tCoreEff : props.tSurfaceEff;
          mesh.userData.temp = tempVal;
          if (mesh.material) {
            mesh.material.color.setRGB(rgb.r / 255, rgb.g / 255, rgb.b / 255);
            mesh.material.emissive.setRGB(rgb.r / 255, rgb.g / 255, rgb.b / 255);
            mesh.material.emissiveIntensity = getTemperatureEmissiveIntensity(tempVal);
          }
        });
      }

      // 5. Выкат тележки (Chamber) / открытие двери (Electric)
      if (animTargetsRef.current.carHearthGroup) {
        const targetZ = (props.carOutOffset ?? 0) * 2.15;
        animTargetsRef.current.carHearthGroup.position.z +=
          (targetZ - animTargetsRef.current.carHearthGroup.position.z) * 0.12;
      }
      if (animTargetsRef.current.electricDoorGroup) {
        const targetRotY = -(props.carOutOffset ?? 0) * (Math.PI * 0.62);
        animTargetsRef.current.electricDoorGroup.rotation.y +=
          (targetRotY - animTargetsRef.current.electricDoorGroup.rotation.y) * 0.12;
      }

      // 6. Конвейер: движение ленты, вращение роликов, движение 12 заготовок
      if (props.furnaceType === 'conveyor') {
        if (animTargetsRef.current.conveyorBeltTex) {
          animTargetsRef.current.conveyorBeltTex.offset.x = -(elapsed * 0.45) % 1;
        }
        animTargetsRef.current.conveyorRollers.forEach((r) => {
          r.rotation.y = -elapsed * 2.2;
        });
        const spanX = 8.2;
        animTargetsRef.current.conveyorBillets.forEach((b) => {
          const u = (b.userData.baseProgress + elapsed * 0.055) % 1;
          b.position.x = -spanX / 2 + u * spanX;
          let temp = 20;
          if (u < 0.25) {
            temp = 20 + (u / 0.25) * 260;
          } else if (u < 0.72) {
            temp = 280 + ((u - 0.25) / 0.47) * (props.tFurnaceEff - 280);
          } else {
            temp = props.tFurnaceEff - ((u - 0.72) / 0.28) * 220;
          }
          temp = Math.round(temp);
          b.userData.temp = temp;
          const rgb = getTemperatureRGB(temp);
          b.material.color.setRGB(rgb.r / 255, rgb.g / 255, rgb.b / 255);
          b.material.emissive.setRGB(rgb.r / 255, rgb.g / 255, rgb.b / 255);
          b.material.emissiveIntensity = getTemperatureEmissiveIntensity(temp);
        });
      }

      // 7. Барабан: вращение обечайки, шестерен, пересыпание 42 частиц
      if (props.furnaceType === 'drum' && animTargetsRef.current.drumRotatingGroup) {
        const rpmSpeed = 0.85;
        animTargetsRef.current.drumRotatingGroup.rotation.x = elapsed * rpmSpeed;
        if (animTargetsRef.current.drumPinion) {
          animTargetsRef.current.drumPinion.rotation.x = -elapsed * rpmSpeed * 4.2;
        }
        animTargetsRef.current.conveyorRollers.forEach((tr) => {
          tr.rotation.x = -elapsed * rpmSpeed * 3.5;
        });
        animTargetsRef.current.drumParticles.forEach((p, idx) => {
          const a = p.userData.baseAngle + elapsed * 1.4 + idx * 0.2;
          const r = p.userData.baseRad * (0.75 + 0.25 * Math.sin(elapsed * 3 + idx));
          p.position.y = Math.sin(a) * r;
          p.position.z = Math.cos(a) * r;
        });
      }

      // 8. Электропечь: вращение сводового вентилятора и пульсация ТЭНов
      if (props.furnaceType === 'electric') {
        if (animTargetsRef.current.electricFan) {
          animTargetsRef.current.electricFan.rotation.y = elapsed * 9.5;
        }
        const coilPulse = 1.15 + Math.sin(elapsed * 4) * 0.15;
        animTargetsRef.current.electricCoils.forEach((c) => {
          if (c.material) c.material.emissiveIntensity = coilPulse;
        });
      }

      // 9. Проекция 3D IoT-маркеров термопар в 2D экранные координаты (троттлинг 25 Гц)
      if (elapsed - lastPinProjTime > 0.04 && props.sensors && props.sensors.length > 0 && container) {
        lastPinProjTime = elapsed;
        const w = container.clientWidth || 800;
        const h = container.clientHeight || heightPx;
        const nextPins = props.sensors.map((s) => {
          const pos = s.pos3D || s.position || [0, 0.5, 0];
          projVec.set(pos[0], pos[1], pos[2]);
          projVec.project(camera);
          const x = Math.round((projVec.x * 0.5 + 0.5) * w);
          const y = Math.round((-(projVec.y * 0.5) + 0.5) * h);
          return {
            ...s,
            x,
            y,
            visible: projVec.z < 1 && x >= 10 && x <= w - 10 && y >= 10 && y <= h - 10,
          };
        });
        const pinsKey = nextPins.map((p) => `${p.id}:${p.x}:${p.y}:${p.visible}`).join('|');
        if (pinsKey !== lastPinsKey) {
          lastPinsKey = pinsKey;
          setProjectedPins(nextPins);
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('contextmenu', onContextMenu);
      renderer.forceContextLoss?.();
      renderer.dispose();
    };
  }, [furnaceType, buildFurnaceGeometry, height]);

  // Перестроение геометрии при изменении типа печи
  useEffect(() => {
    buildFurnaceGeometry(THREE, furnaceType);
  }, [furnaceType, buildFurnaceGeometry]);

  const handleSensorClick = (pin) => {
    if (onSelectSensor) {
      const rawSensor = sensors.find((item) => item.id === pin.id) || pin;
      onSelectSensor(rawSensor);
    }
  };

  return (
    <div className="thermal-3d-root">
      {/* Панель управления 3D-моделью */}
      {showControls && (
        <div className="thermal-3d-controls-panel">
          <div className="thermal-3d-controls-row">
            {/* Секущая плоскость (срез корпуса) */}
            <div className="thermal-3d-control-group" style={{ flex: '1 1 280px', minWidth: 260 }}>
              <ScissorOutlined style={{ color: '#f59e0b' }} />
              <span className="thermal-3d-section-title">Срез корпуса:</span>
              <Slider
                min={0}
                max={100}
                value={clipping}
                onChange={setClipping}
                style={{ flex: 1, minWidth: 100 }}
              />
              <Tag color="orange" style={{ fontFamily: 'monospace', minWidth: 46, textAlign: 'center' }}>
                {clipping}%
              </Tag>
            </div>

            {/* Ось среза */}
            <div className="thermal-3d-control-group">
              <span style={{ fontSize: 12, color: '#94a3b8' }}>Ось:</span>
              <Segmented
                size="small"
                value={clipAxis}
                onChange={setClipAxis}
                options={[
                  { label: 'Z (Фронт)', value: 'z' },
                  { label: 'Y (Свод)', value: 'y' },
                  { label: 'X (Торец)', value: 'x' },
                ]}
              />
            </div>

            {/* Переключатели */}
            <Space wrap size="small">
              <Tooltip title="Оставить внутреннюю кладку, садку и горелки видимыми при срезе стального кожуха">
                <Switch
                  size="small"
                  checked={clipCasingOnly}
                  onChange={setClipCasingOnly}
                  checkedChildren="Кожух"
                  unCheckedChildren="Весь"
                />
              </Tooltip>

              <Tooltip title="Плавное автоматическое вращение камеры вокруг оси агрегата">
                <Switch
                  size="small"
                  checked={autoRotate}
                  onChange={setAutoRotate}
                  checkedChildren="Орбита"
                  unCheckedChildren="Орбита"
                />
              </Tooltip>

              <Tooltip title="Отображение каркасной полигональной сетки деталей">
                <Switch
                  size="small"
                  checked={showWireframe}
                  onChange={setShowWireframe}
                  checkedChildren="Сетка"
                  unCheckedChildren="Сетка"
                />
              </Tooltip>
            </Space>
          </div>

          {/* Вторая строка управления: Time-lapse по закону Фурье + выкат тележки / открытие двери */}
          <div className="thermal-3d-controls-row" style={{ paddingTop: 8, borderTop: '1px solid #1e293b' }}>
            <div className="thermal-3d-control-group" style={{ flex: '1 1 320px', minWidth: 280 }}>
              <Button
                size="small"
                type={isPlayingCycle ? 'primary' : 'default'}
                danger={isPlayingCycle}
                icon={isPlayingCycle ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                onClick={() => setIsPlayingCycle(!isPlayingCycle)}
              >
                {isPlayingCycle ? 'Пауза цикла' : 'Пуск Фурье'}
              </Button>

              <span style={{ fontSize: 12, color: '#94a3b8', whiteSpace: 'nowrap' }}>
                Время (Fo): <b style={{ color: '#fbbf24' }}>{Math.round(fourierProgress * 100)}%</b>
              </span>

              <Slider
                min={0}
                max={100}
                value={Math.round(fourierProgress * 100)}
                onChange={(val) => setFourierProgress(val / 100)}
                style={{ flex: 1, minWidth: 90 }}
              />
            </div>

            {/* Выдвижение пода (камерная) / открытие двери (электро) */}
            {(furnaceType === 'chamber' || furnaceType === 'electric') && (
              <div className="thermal-3d-control-group" style={{ flex: '0 1 260px' }}>
                <span style={{ fontSize: 12, color: '#94a3b8', whiteSpace: 'nowrap' }}>
                  {furnaceType === 'chamber' ? 'Выкат подины:' : 'Открытие двери:'}
                </span>
                <Slider
                  min={0}
                  max={100}
                  value={Math.round(carOutOffset * 100)}
                  onChange={(val) => setCarOutOffset(val / 100)}
                  style={{ flex: 1, minWidth: 70 }}
                />
                <Tag color="cyan" style={{ fontFamily: 'monospace' }}>
                  {Math.round(carOutOffset * 100)}%
                </Tag>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3D WebGL Viewport */}
      <div
        ref={mountRef}
        className="thermal-3d-canvas-container"
        style={{ minHeight: height || 540 }}
      />

      {/* 3D IoT-маркеры термопар */}
      <div className="thermal-3d-pins-layer">
        {projectedPins.map((pin) => {
          if (!pin.visible) return null;
          const isSelected = activeSensorId === pin.id || hoveredSensorId === pin.id;
          const pinColor = getTemperatureColor(pin.value);
          const isCrit = pin.status === 'critical' || pin.value > 1100;

          return (
            <div
              key={pin.id}
              style={{
                transform: `translate3d(${pin.x}px, ${pin.y}px, 0)`,
              }}
              className="thermal-3d-pin-wrapper"
            >
              <button
                type="button"
                onClick={() => handleSensorClick(pin)}
                onMouseEnter={() => setHoveredSensorId(pin.id)}
                onMouseLeave={() => setHoveredSensorId(null)}
                className={`thermal-3d-pin-btn ${isSelected ? 'is-active' : ''}`}
              >
                {isCrit && (
                  <span className="thermal-3d-pin-pulse" style={{ backgroundColor: pinColor }} />
                )}
                <span className="thermal-3d-pin-dot" style={{ backgroundColor: pinColor }} />
                <span>{pin.id}</span>
                <span className="thermal-3d-pin-val">
                  {pin.value}
                  {pin.unit || '°C'}
                </span>
              </button>

              {/* Всплывающая карточка датчика при наведении или выборе */}
              {isSelected && (
                <div className="thermal-3d-pin-tooltip">
                  <div className="thermal-3d-pin-tt-header">
                    <span className="thermal-3d-pin-tt-id">{pin.id}</span>
                    <Tag
                      color={
                        pin.status === 'critical'
                          ? 'error'
                          : pin.status === 'warning'
                          ? 'warning'
                          : 'success'
                      }
                      style={{ margin: 0, fontSize: 10, padding: '0 4px' }}
                    >
                      {pin.status === 'critical'
                        ? 'Пик'
                        : pin.status === 'warning'
                        ? 'Нагрев'
                        : 'Норма'}
                    </Tag>
                  </div>
                  <div className="thermal-3d-pin-tt-title">{pin.name}</div>
                  {pin.zone && <div className="thermal-3d-pin-tt-zone">{pin.zone}</div>}
                  <div className="thermal-3d-pin-tt-footer">
                    <span style={{ fontSize: 11, color: '#94a3b8' }}>Показание ТП:</span>
                    <span className="thermal-3d-pin-tt-val" style={{ color: pinColor }}>
                      {pin.value} {pin.unit || '°C'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Верхний HUD: Компас навигации и наведенный узел печи */}
      <div className="thermal-3d-hud-top">
        <div className="thermal-3d-compass-badge">
          <CompassOutlined style={{ color: '#f59e0b', fontSize: 14 }} />
          <span>
            <strong>ЛКМ:</strong> Вращение · <strong>Shift+ЛКМ:</strong> Панорама · <strong>Колесо:</strong> Зум
          </span>
          <button
            type="button"
            onClick={handleResetCamera}
            className="thermal-3d-reset-btn"
          >
            Сброс вида
          </button>
        </div>

        {hoveredPart && (
          <div className="thermal-3d-hover-badge">
            <span
              className="thermal-3d-hover-dot"
              style={{
                backgroundColor: getTemperatureColor(hoveredPart.temp),
                color: getTemperatureColor(hoveredPart.temp),
              }}
            />
            <span className="thermal-3d-hover-name">{hoveredPart.label}</span>
            <span className="thermal-3d-hover-temp">~{hoveredPart.temp}°C</span>
          </div>
        )}
      </div>

      {/* Нижняя шкала Turbo / Thermal PBR (20°C -> 1250°C) */}
      <div className="thermal-3d-hud-bottom">
        <div className="thermal-3d-scale-title">
          <FireOutlined style={{ color: '#f59e0b' }} />
          <span>Тепловая шкала (Turbo / Thermal PBR):</span>
        </div>

        <div className="thermal-3d-scale-gradient-wrap">
          <span className="thermal-3d-scale-ticks" style={{ color: '#38bdf8' }}>
            20°C
          </span>
          <div className="thermal-3d-scale-gradient" />
          <span className="thermal-3d-scale-ticks" style={{ color: '#fef08a' }}>
            1250°C
          </span>
        </div>

        <div className="thermal-3d-scale-values">
          <span className="thermal-3d-val-item">
            Поверхность: <strong style={{ color: '#fbbf24' }}>{tSurfaceEff}°C</strong>
          </span>
          <span className="thermal-3d-val-item">
            Ядро: <strong style={{ color: '#f97316' }}>{tCoreEff}°C</strong>
          </span>
          <span className="thermal-3d-val-item">
            ΔT: <strong style={{ color: '#38bdf8' }}>{Math.abs(tSurfaceEff - tCoreEff)}°C</strong>
          </span>
        </div>
      </div>
    </div>
  );
}

export default React.memo(ThermalMap3D);

