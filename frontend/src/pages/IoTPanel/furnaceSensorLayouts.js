/**
 * furnaceSensorLayouts.js
 * 
 * Физически обоснованные схемы размещения датчиков для 4 типов промышленных печей:
 * 1: Конвейерная сушильная печь (conveyor)
 * 2: Камерная печь периодического действия (chamber)
 * 3: Электрическая печь сопротивления (electric)
 * 4: Промышленный сушильный барабан (drum)
 * 
 * Координаты pos2D [u, v]: нормализованные [0..1] x [0..1] для продольного среза
 * Координаты pos3D [x, y, z]: трёхмерные координаты относительно центра печи
 */

export const FURNACE_SENSOR_LAYOUTS = {
  // 1: КОНВЕЙЕРНАЯ ПЕЧЬ
  1: {
    calcType: 1,
    furnaceType: 'conveyor',
    name: 'Конвейерная сушильная печь',
    shortTitle: 'Конвейерная печь',
    description: 'Проходная печь непрерывного действия с сетчатым подом, зоной горения и эвакуацией дымовых газов',
    icon: '⛓️',
    sensors: [
      {
        id: 'conv_inlet_material',
        name: 'Зона загрузки: Садка на входе (Твх)',
        shortName: 'Вход садки',
        icon: '📥',
        role: 'Контроль температуры и исходной влажности входящего сырья на сетку конвейера',
        zone: 'Входной створ туннеля (Зона загрузки)',
        pos2D: [0.10, 0.72],
        pos3D: [-2.60, -0.10, 0.0],
        targetSensorType: 0, // Датчик температуры
        targetField: 'initialMaterialTemp',
        defaultValue: 18.5,
        unit: '°C',
        minNormal: 10,
        maxNormal: 35,
        category: 'material'
      },
      {
        id: 'conv_inlet_moisture',
        name: 'Влагомер сырья на входе (Wвх)',
        shortName: 'Влажность вх.',
        icon: '💧',
        role: 'Определение начальной влажности для расчёта расхода тепла на испарение влаги',
        zone: 'Приемный бункер конвейера',
        pos2D: [0.10, 0.86],
        pos3D: [-2.60, -0.35, 0.3],
        targetSensorType: 2, // Датчик влажности
        targetField: 'initialMoisture',
        defaultValue: 8.2,
        unit: '%',
        minNormal: 5,
        maxNormal: 15,
        category: 'material'
      },
      {
        id: 'conv_exhaust_stack',
        name: 'Дымоотводящий зонт: Уходящие газы (Тух)',
        shortName: 'Дымоход (Тух)',
        icon: '💨',
        role: 'Контроль энтальпии уходящих газов противотока и содержания CO2/O2 (потери Q2)',
        zone: 'Вытяжной дымоход над зоной подогрева',
        pos2D: [0.22, 0.12],
        pos3D: [-1.80, 1.25, 0.0],
        targetSensorType: 0,
        targetField: 'exhaustGasTemp',
        defaultValue: 135.0,
        unit: '°C',
        minNormal: 90,
        maxNormal: 180,
        category: 'gas'
      },
      {
        id: 'conv_firing_zone',
        name: 'Зона активного горения: Свод (Тмакс)',
        shortName: 'Свод горения',
        icon: '🔥',
        role: 'Пиковая температурная зона над факелами сводовых горелочных устройств',
        zone: 'Центральный свод рабочей зоны',
        pos2D: [0.52, 0.32],
        pos3D: [0.10, 0.65, 0.0],
        targetSensorType: 0,
        targetField: 'airTemperature',
        defaultValue: 920.0,
        unit: '°C',
        minNormal: 800,
        maxNormal: 1050,
        category: 'combustion'
      },
      {
        id: 'conv_fuel_flow',
        name: 'Расходомер природного газа горелок',
        shortName: 'Расход топлива',
        icon: '⛽',
        role: 'Учёт мгновенного расхода топлива и коэффициента избытка воздуха (α)',
        zone: 'Газораспределительная рампа зоны нагрева',
        pos2D: [0.52, 0.88],
        pos3D: [0.10, -0.75, 0.8],
        targetSensorType: 3, // Расходомер газа
        targetField: 'airFlowCoefficient',
        defaultValue: 1.15,
        unit: 'α',
        minNormal: 1.05,
        maxNormal: 1.25,
        category: 'combustion'
      },
      {
        id: 'conv_soak_zone',
        name: 'Зона выдержки: Садка на ленте (Тсадки)',
        shortName: 'Садка (выдержка)',
        icon: '🌡️',
        role: 'Пирометрический контроль температуры заготовок в зоне изотермической выдержки',
        zone: 'Пространство конвейера перед охлаждением',
        pos2D: [0.70, 0.72],
        pos3D: [1.10, -0.15, 0.0],
        targetSensorType: 0,
        targetField: 'airTemperature',
        defaultValue: 560.0,
        unit: '°C',
        minNormal: 450,
        maxNormal: 650,
        category: 'material'
      },
      {
        id: 'conv_outlet_material',
        name: 'Зона выгрузки: Готовая продукция (Твых)',
        shortName: 'Выгрузка садки',
        icon: '📤',
        role: 'Контроль температуры готовой продукции на сходе с конвейерной ленты',
        zone: 'Разгрузочный рольганг справа',
        pos2D: [0.90, 0.72],
        pos3D: [2.60, -0.10, 0.0],
        targetSensorType: 0,
        targetField: 'finalTemp',
        defaultValue: 88.0,
        unit: '°C',
        minNormal: 60,
        maxNormal: 110,
        category: 'material'
      },
      {
        id: 'conv_casing_pyro',
        name: 'Пирометр наружного кожуха (Ткож)',
        shortName: 'Кожух печи',
        icon: '🎯',
        role: 'Бесконтактный контроль наружной обшивки туннеля (потери Q5, нормы охраны труда)',
        zone: 'Внешняя стальная обшивка зоны горения',
        pos2D: [0.52, 0.04],
        pos3D: [0.0, 0.85, 0.95],
        targetSensorType: 13, // Пирометр
        targetField: 'outerWallTemp',
        defaultValue: 51.5,
        unit: '°C',
        minNormal: 35,
        maxNormal: 60,
        category: 'casing'
      }
    ]
  },

  // 2: КАМЕРНАЯ ПЕЧЬ
  2: {
    calcType: 2,
    furnaceType: 'chamber',
    name: 'Камерная печь периодического действия',
    shortTitle: 'Камерная печь',
    description: 'Садочная печь с выкатной подовой тележкой, арочным сводом и скоростными горелками',
    icon: '🏛️',
    sensors: [
      {
        id: 'cham_vault_temp',
        name: 'Термопара арочного свода (Тсвода)',
        shortName: 'Свод печи',
        icon: '🌡️',
        role: 'Контроль температуры печного пространства под огнеупорным сводом',
        zone: 'Верхняя центральная часть арочного свода',
        pos2D: [0.50, 0.12],
        pos3D: [0.0, 1.45, 0.0],
        targetSensorType: 0,
        targetField: 'airTemperature',
        defaultValue: 980.0,
        unit: '°C',
        minNormal: 800,
        maxNormal: 1200,
        category: 'combustion'
      },
      {
        id: 'cham_workpiece_core',
        name: 'Термопара садки металла (Тсадки)',
        shortName: 'Сердечник садки',
        icon: '🔩',
        role: 'Измерение температуры прогрева глубинных слоёв заготовок на подовой тележке',
        zone: 'Центр массива садки на поду',
        pos2D: [0.50, 0.65],
        pos3D: [0.0, -0.40, 0.0],
        targetSensorType: 0,
        targetField: 'initialMaterialTemp',
        defaultValue: 740.0,
        unit: '°C',
        minNormal: 20,
        maxNormal: 1000,
        category: 'material'
      },
      {
        id: 'cham_burner_left',
        name: 'Горелочный блок: Факел топки',
        shortName: 'Горелка факела',
        icon: '🔥',
        role: 'Контроль стабильности горения факела, давления смеси и расхода газа',
        zone: 'Левая боковая горелочная амбразура',
        pos2D: [0.12, 0.70],
        pos3D: [-1.40, -0.25, -0.80],
        targetSensorType: 3,
        targetField: 'airFlowCoefficient',
        defaultValue: 1.12,
        unit: 'α',
        minNormal: 1.05,
        maxNormal: 1.25,
        category: 'combustion'
      },
      {
        id: 'cham_flue_duct',
        name: 'Боров: Уходящие дымовые газы (Тух)',
        shortName: 'Канал борова',
        icon: '💨',
        role: 'Измерение энтальпии газов в выходном канале и хим. недожога (CO/CO2)',
        zone: 'Нижний правый дымоходный боров',
        pos2D: [0.88, 0.82],
        pos3D: [1.50, -0.75, -0.85],
        targetSensorType: 9,
        targetField: 'co2Percentage',
        defaultValue: 11.8,
        unit: '%',
        minNormal: 9.0,
        maxNormal: 13.5,
        category: 'gas'
      },
      {
        id: 'cham_casing_wall',
        name: 'Пирометр наружной стенки (Ткож)',
        shortName: 'Кожух стенки',
        icon: '🎯',
        role: 'Контроль температуры стального кожуха и теплового потока через футеровку',
        zone: 'Внешняя поверхность боковой стенки',
        pos2D: [0.03, 0.45],
        pos3D: [-1.85, 0.10, 0.80],
        targetSensorType: 13,
        targetField: 'outerWallTemp',
        defaultValue: 56.0,
        unit: '°C',
        minNormal: 35,
        maxNormal: 60,
        category: 'casing'
      },
      {
        id: 'cham_door_seal',
        name: 'Тепловой датчик подъёмной двери',
        shortName: 'Заслонка двери',
        icon: '🚪',
        role: 'Оценка радиационных теплопотерь и плотности прилегания уплотнений заслонки',
        zone: 'Передняя загрузочная дверь',
        pos2D: [0.96, 0.45],
        pos3D: [0.0, 0.15, 1.55],
        targetSensorType: 13,
        targetField: 'outerDoorTemp',
        defaultValue: 62.0,
        unit: '°C',
        minNormal: 40,
        maxNormal: 75,
        category: 'casing'
      }
    ]
  },

  // 3: ЭЛЕКТРИЧЕСКАЯ ПЕЧЬ
  3: {
    calcType: 3,
    furnaceType: 'electric',
    name: 'Электрическая печь сопротивления',
    shortTitle: 'Электрическая печь',
    description: 'Камерная печь с нагревателями сопротивления (ТЭН) и принудительной циркуляцией воздуха',
    icon: '⚡',
    sensors: [
      {
        id: 'elec_heater_rack',
        name: 'Блок нагревателей: ТЭН левый (Ттэн)',
        shortName: 'Секция ТЭНов',
        icon: '⚡',
        role: 'Контроль температуры нихромовых ТЭНов и потребляемой активной мощности',
        zone: 'Блок нагревателей левой стенки',
        pos2D: [0.12, 0.45],
        pos3D: [-1.20, 0.10, 0.0],
        targetSensorType: 5, // Датчик мощности
        targetField: 'heatingElementPower',
        defaultValue: 85.0,
        unit: 'кВт',
        minNormal: 40,
        maxNormal: 120,
        category: 'electric'
      },
      {
        id: 'elec_voltage_sensor',
        name: 'Датчик напряжения питания нагревателей',
        shortName: 'Напряжение сети',
        icon: '🔌',
        role: 'Контроль трёхфазного напряжения 380В и токовой нагрузки фаз',
        zone: 'Вводной силовой шкаф печи',
        pos2D: [0.12, 0.82],
        pos3D: [-1.20, -0.65, 0.6],
        targetSensorType: 6, // Датчик напряжения
        targetField: 'voltageV',
        defaultValue: 382.0,
        unit: 'В',
        minNormal: 360,
        maxNormal: 400,
        category: 'electric'
      },
      {
        id: 'elec_air_plenum',
        name: 'Рабочий объём: Циркулирующий воздух (Твозд)',
        shortName: 'Воздух камеры',
        icon: '🌀',
        role: 'Контроль температуры турбулентного воздушного потока от циркуляционного вентилятора',
        zone: 'Верхняя полость камеры над корзиной',
        pos2D: [0.50, 0.28],
        pos3D: [0.0, 0.45, 0.0],
        targetSensorType: 0,
        targetField: 'airTemperature',
        defaultValue: 165.0,
        unit: '°C',
        minNormal: 80,
        maxNormal: 250,
        category: 'air'
      },
      {
        id: 'elec_charge_basket',
        name: 'Корзина садки: Температура деталей (Тдет)',
        shortName: 'Садка деталей',
        icon: '🧺',
        role: 'Измерение температуры термической обработки деталей внутри сетчатой корзины',
        zone: 'Центр загрузочной корзины садки',
        pos2D: [0.50, 0.65],
        pos3D: [0.0, -0.30, 0.0],
        targetSensorType: 0,
        targetField: 'initialMaterialTemp',
        defaultValue: 115.0,
        unit: '°C',
        minNormal: 20,
        maxNormal: 150,
        category: 'material'
      },
      {
        id: 'elec_air_outlet',
        name: 'Вытяжной патрубок сброса влаги (Тпродув)',
        shortName: 'Вытяжка продувки',
        icon: '🌬️',
        role: 'Учёт тепла, уносимого вентиляционным воздухом сушки (расход и температура)',
        zone: 'Верхний правый вентиляционный канал',
        pos2D: [0.88, 0.14],
        pos3D: [0.90, 1.15, 0.0],
        targetSensorType: 14, // Датчик расхода воздуха
        targetField: 'outletAirTemp',
        defaultValue: 128.0,
        unit: '°C',
        minNormal: 80,
        maxNormal: 160,
        category: 'air'
      },
      {
        id: 'elec_casing_panel',
        name: 'Пирометр наружного кожуха (Ткож)',
        shortName: 'Обшивка шкафа',
        icon: '🎯',
        role: 'Контроль теплоизоляции корпуса и безопасности персонала (норма ≤ 45°C)',
        zone: 'Наружная боковая панель корпуса',
        pos2D: [0.98, 0.50],
        pos3D: [1.45, 0.0, 0.80],
        targetSensorType: 13,
        targetField: 'outerWallTemp',
        defaultValue: 41.0,
        unit: '°C',
        minNormal: 25,
        maxNormal: 50,
        category: 'casing'
      }
    ]
  },

  // 4: СУШИЛЬНЫЙ БАРАБАН
  4: {
    calcType: 4,
    furnaceType: 'drum',
    name: 'Промышленный сушильный барабан',
    shortTitle: 'Сушильный барабан',
    description: 'Вращающийся барабанный агрегат для непрерывной сушки дисперсных материалов в прямотоке газов',
    icon: '🔄',
    sensors: [
      {
        id: 'drum_gas_inlet',
        name: 'Топочная головка: Сушильный агент (Тгаз,вх)',
        shortName: 'Вход газов',
        icon: '🔥',
        role: 'Контроль начальной температуры сушильного агента от выносной топки',
        zone: 'Входная неподвижная топочная головка',
        pos2D: [0.08, 0.35],
        pos3D: [-2.90, 0.20, 0.0],
        targetSensorType: 0,
        targetField: 'airTemperature',
        defaultValue: 650.0,
        unit: '°C',
        minNormal: 500,
        maxNormal: 800,
        category: 'gas'
      },
      {
        id: 'drum_material_feed',
        name: 'Загрузочная течка влажного сырья (Тсырья)',
        shortName: 'Течка сырья',
        icon: '📥',
        role: 'Контроль температуры и начальной влажности сыпучего материала на входе в барабан',
        zone: 'Загрузочный желоб сырья слева',
        pos2D: [0.08, 0.78],
        pos3D: [-2.90, -0.65, 0.40],
        targetSensorType: 2, // Влажность
        targetField: 'initialMoisture',
        defaultValue: 11.4,
        unit: '%',
        minNormal: 6,
        maxNormal: 20,
        category: 'material'
      },
      {
        id: 'drum_gas_exhaust',
        name: 'Разгрузочная головка: Уходящие газы (Тгаз,вых)',
        shortName: 'Уходящие газы',
        icon: '💨',
        role: 'Контроль температуры отработанных газов перед циклоном для исключения конденсации',
        zone: 'Верхняя часть разгрузочной камеры',
        pos2D: [0.92, 0.22],
        pos3D: [2.90, 0.55, 0.0],
        targetSensorType: 0,
        targetField: 'recirculateTemp',
        defaultValue: 120.0,
        unit: '°C',
        minNormal: 90,
        maxNormal: 155,
        category: 'gas'
      },
      {
        id: 'drum_product_discharge',
        name: 'Разгрузочный лоток высушенного продукта (Тпрод)',
        shortName: 'Выход продукта',
        icon: '📤',
        role: 'Измерение температуры и кондиционной остаточной влажности готового материала',
        zone: 'Нижний разгрузочный лоток справа',
        pos2D: [0.92, 0.82],
        pos3D: [2.90, -0.75, 0.0],
        targetSensorType: 2,
        targetField: 'finalMoisture',
        defaultValue: 1.8,
        unit: '%',
        minNormal: 0.5,
        maxNormal: 3.5,
        category: 'material'
      },
      {
        id: 'drum_tachometer',
        name: 'Тахометр и датчик вибрации привода барабана',
        shortName: 'Привод (об/мин)',
        icon: '🔄',
        role: 'Контроль частоты вращения обечайки барабана (об/мин) и состояния роликоопор',
        zone: 'Центральная опорная станция под барабаном',
        pos2D: [0.50, 0.96],
        pos3D: [0.0, -1.20, 0.0],
        targetSensorType: 8, // Скорость вращения
        targetField: 'drumRotationSpeed',
        defaultValue: 3.8,
        unit: 'об/мин',
        minNormal: 2.0,
        maxNormal: 6.0,
        category: 'mechanics'
      },
      {
        id: 'drum_shell_pyro',
        name: 'ИК-пирометр вращающейся обечайки (Тобечайки)',
        shortName: 'Обечайка барабана',
        icon: '🎯',
        role: 'Непрерывное сканирование наружного стального корпуса барабана (дефекты футеровки)',
        zone: 'Верхняя центральная часть вращающейся обечайки',
        pos2D: [0.50, 0.06],
        pos3D: [0.0, 1.15, 0.0],
        targetSensorType: 13,
        targetField: 'outerWallTemp',
        defaultValue: 62.0,
        unit: '°C',
        minNormal: 45,
        maxNormal: 80,
        category: 'casing'
      }
    ]
  }
};

/**
 * Получить схему размещения датчиков для заданного типа печи (1..4)
 */
export function getFurnaceSensorLayout(calcType = 2) {
  const num = Number(calcType);
  return FURNACE_SENSOR_LAYOUTS[num] || FURNACE_SENSOR_LAYOUTS[2];
}

/**
 * Сопоставить реальные подключенные IoT-устройства с логическими точками монтажа
 * на основе типа датчика (sensorType) или по названию
 */
export function mapDevicesToSensors(calcType, devices = [], telemetryMap = {}) {
  const layout = getFurnaceSensorLayout(calcType);
  const matchedSensors = [];
  const usedDeviceIds = new Set();

  layout.sensors.forEach((sDef) => {
    // Ищем лучшее совпадение среди устройств этой печи
    let matchedDevice = devices.find((d) => {
      if (usedDeviceIds.has(d.id)) return false;
      if (Number(d.calculationType) !== Number(calcType)) return false;
      return Number(d.sensorType) === Number(sDef.targetSensorType);
    });

    // Если нет по точному типу, пробуем по имени
    if (!matchedDevice) {
      matchedDevice = devices.find((d) => {
        if (usedDeviceIds.has(d.id)) return false;
        if (Number(d.calculationType) !== Number(calcType)) return false;
        const dName = (d.name || '').toLowerCase();
        return dName.includes(sDef.shortName.toLowerCase()) || dName.includes(sDef.id.split('_')[1] || '');
      });
    }

    let liveValue = sDef.defaultValue;
    let status = 'normal'; // 'normal' | 'warning' | 'alert' | 'offline'

    if (matchedDevice) {
      usedDeviceIds.add(matchedDevice.id);
      const logs = telemetryMap[matchedDevice.id];
      const latestLog = logs && logs.length > 0 ? logs[0] : null;

      if (latestLog && latestLog.inputJson) {
        try {
          const inputData = typeof latestLog.inputJson === 'string'
            ? JSON.parse(latestLog.inputJson)
            : latestLog.inputJson;

          if (inputData[sDef.targetField] !== undefined && inputData[sDef.targetField] !== null) {
            liveValue = Number(inputData[sDef.targetField]);
          }
        } catch {
          // Игнорируем ошибку парсинга
        }
      }

      if (matchedDevice.status === 'offline') {
        status = 'offline';
      }
    }

    // Проверка попадания в технологические границы
    if (status !== 'offline') {
      if (liveValue < sDef.minNormal * 0.8 || liveValue > sDef.maxNormal * 1.25) {
        status = 'alert';
      } else if (liveValue < sDef.minNormal || liveValue > sDef.maxNormal) {
        status = 'warning';
      } else {
        status = 'normal';
      }
    }

    matchedSensors.push({
      ...sDef,
      value: liveValue,
      status,
      device: matchedDevice || null,
      isSimulated: !matchedDevice
    });
  });

  return matchedSensors;
}

/**
 * Генерация реалистичных микроколебаний телеметрии (для Live-симуляции)
 */
export function generatePerturbedSensors(sensors = []) {
  return sensors.map((s) => {
    // Амплитуда колебания ~ 1-2% от значения
    const deltaRange = Math.max(0.2, Math.abs(s.value) * 0.015);
    const delta = (Math.random() - 0.5) * 2 * deltaRange;
    const rawVal = s.value + delta;
    const rounded = s.unit === '%' || s.unit === 'α' || s.unit === 'об/мин'
      ? Math.round(rawVal * 10) / 10
      : Math.round(rawVal);

    let status = 'normal';
    if (rounded < s.minNormal * 0.8 || rounded > s.maxNormal * 1.25) {
      status = 'alert';
    } else if (rounded < s.minNormal || rounded > s.maxNormal) {
      status = 'warning';
    }

    return {
      ...s,
      value: rounded,
      status
    };
  });
}
