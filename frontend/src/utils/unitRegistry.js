/**
 * Реестр инженерных единиц измерения и коэффициентов конвертации
 * Платформа: UrFU HeatBalance
 * 
 * Все математические микросервисы бэкенда работают в КАНОНИЧЕСКИХ единицах:
 * - Массовый расход: кг/ч (kg_per_h)
 * - Температура: °C (celsius)
 * - Тепловой поток / статьи баланса: кДж/ч (kJ_per_h)
 * - Удельная теплота сгорания: кДж/кг (kJ_per_kg)
 * - Объёмный расход: м³/ч (m3_per_h)
 * - Давление: Па (Pa)
 */

export const DIMENSIONS = {
  massFlow: {
    id: 'massFlow',
    name: 'Массовый расход сырья и топлива',
    canonical: 'kg_per_h',
    units: {
      kg_per_h: {
        id: 'kg_per_h',
        label: 'кг/ч',
        name: 'Килограммы в час',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      ton_per_h: {
        id: 'ton_per_h',
        label: 'т/ч',
        name: 'Тонны в час',
        toCanonical: (val) => val * 1000,
        fromCanonical: (val) => val * 0.001,
      },
      kg_per_s: {
        id: 'kg_per_s',
        label: 'кг/с',
        name: 'Килограммы в секунду',
        toCanonical: (val) => val * 3600,
        fromCanonical: (val) => val / 3600,
      },
      g_per_s: {
        id: 'g_per_s',
        label: 'г/с',
        name: 'Граммы в секунду',
        toCanonical: (val) => val * 3.6,
        fromCanonical: (val) => val / 3.6,
      },
      lb_per_h: {
        id: 'lb_per_h',
        label: 'lb/h',
        name: 'Фунты в час (Imperial)',
        toCanonical: (val) => val * 0.45359237,
        fromCanonical: (val) => val / 0.45359237,
      },
    },
  },

  temperature: {
    id: 'temperature',
    name: 'Температура и температурные перепады',
    canonical: 'celsius',
    units: {
      celsius: {
        id: 'celsius',
        label: '°C',
        name: 'Градусы Цельсия',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      kelvin: {
        id: 'kelvin',
        label: 'K',
        name: 'Кельвины',
        toCanonical: (val) => val - 273.15,
        fromCanonical: (val) => val + 273.15,
      },
      fahrenheit: {
        id: 'fahrenheit',
        label: '°F',
        name: 'Градусы Фаренгейта',
        toCanonical: (val) => (val - 32) / 1.8,
        fromCanonical: (val) => val * 1.8 + 32,
      },
    },
  },

  heatFlow: {
    id: 'heatFlow',
    name: 'Тепловой поток и тепловая мощность',
    canonical: 'kJ_per_h',
    units: {
      kJ_per_h: {
        id: 'kJ_per_h',
        label: 'кДж/ч',
        name: 'Килоджоули в час',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      MJ_per_h: {
        id: 'MJ_per_h',
        label: 'МДж/ч',
        name: 'Мегаджоули в час',
        toCanonical: (val) => val * 1000,
        fromCanonical: (val) => val / 1000,
      },
      kW: {
        id: 'kW',
        label: 'кВт',
        name: 'Киловатты (1 кВт = 3600 кДж/ч)',
        toCanonical: (val) => val * 3600,
        fromCanonical: (val) => val / 3600,
      },
      MW: {
        id: 'MW',
        label: 'МВт',
        name: 'Мегаватты (1 МВт = 3.6 ГДж/ч)',
        toCanonical: (val) => val * 3.6e6,
        fromCanonical: (val) => val / 3.6e6,
      },
      Gcal_per_h: {
        id: 'Gcal_per_h',
        label: 'Гкал/ч',
        name: 'Гигакалории в час (ТЭС)',
        toCanonical: (val) => val * 4.1868e6,
        fromCanonical: (val) => val / 4.1868e6,
      },
      kcal_per_h: {
        id: 'kcal_per_h',
        label: 'ккал/ч',
        name: 'Килокалории в час',
        toCanonical: (val) => val * 4.1868,
        fromCanonical: (val) => val / 4.1868,
      },
      BTU_per_h: {
        id: 'BTU_per_h',
        label: 'BTU/h',
        name: 'Британские тепловые единицы в час',
        toCanonical: (val) => val * 1.05505585,
        fromCanonical: (val) => val / 1.05505585,
      },
    },
  },

  fuelHeatValue: {
    id: 'fuelHeatValue',
    name: 'Удельная теплота сгорания топлива',
    canonical: 'kJ_per_kg',
    units: {
      kJ_per_kg: {
        id: 'kJ_per_kg',
        label: 'кДж/кг',
        name: 'Килоджоули на килограмм',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      MJ_per_kg: {
        id: 'MJ_per_kg',
        label: 'МДж/кг',
        name: 'Мегаджоули на килограмм',
        toCanonical: (val) => val * 1000,
        fromCanonical: (val) => val / 1000,
      },
      kcal_per_kg: {
        id: 'kcal_per_kg',
        label: 'ккал/кг',
        name: 'Килокалории на килограмм',
        toCanonical: (val) => val * 4.1868,
        fromCanonical: (val) => val / 4.1868,
      },
      BTU_per_lb: {
        id: 'BTU_per_lb',
        label: 'BTU/lb',
        name: 'BTU на фунт',
        toCanonical: (val) => val * 2.326,
        fromCanonical: (val) => val / 2.326,
      },
    },
  },

  volumetricFlow: {
    id: 'volumetricFlow',
    name: 'Объёмный расход сушильного агента и газов',
    canonical: 'm3_per_h',
    units: {
      m3_per_h: {
        id: 'm3_per_h',
        label: 'м³/ч',
        name: 'Кубические метры в час',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      m3_per_s: {
        id: 'm3_per_s',
        label: 'м³/с',
        name: 'Кубические метры в секунду',
        toCanonical: (val) => val * 3600,
        fromCanonical: (val) => val / 3600,
      },
      l_per_s: {
        id: 'l_per_s',
        label: 'л/с',
        name: 'Литры в секунду',
        toCanonical: (val) => val * 3.6,
        fromCanonical: (val) => val / 3.6,
      },
      k_nm3_per_h: {
        id: 'k_nm3_per_h',
        label: 'тыс. нм³/ч',
        name: 'Тысячи нормальных м³/ч',
        toCanonical: (val) => val * 1000,
        fromCanonical: (val) => val / 1000,
      },
    },
  },

  pressure: {
    id: 'pressure',
    name: 'Давление и аэродинамическое сопротивление',
    canonical: 'Pa',
    units: {
      Pa: {
        id: 'Pa',
        label: 'Па',
        name: 'Паскали',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      kPa: {
        id: 'kPa',
        label: 'кПа',
        name: 'Килопаскали',
        toCanonical: (val) => val * 1000,
        fromCanonical: (val) => val / 1000,
      },
      bar: {
        id: 'bar',
        label: 'бар',
        name: 'Бары',
        toCanonical: (val) => val * 100000,
        fromCanonical: (val) => val / 100000,
      },
      mm_h2o: {
        id: 'mm_h2o',
        label: 'мм вод. ст.',
        name: 'Миллиметры водного столба',
        toCanonical: (val) => val * 9.80665,
        fromCanonical: (val) => val / 9.80665,
      },
      mm_hg: {
        id: 'mm_hg',
        label: 'мм рт. ст.',
        name: 'Миллиметры ртутного столба (Торр)',
        toCanonical: (val) => val * 133.322,
        fromCanonical: (val) => val / 133.322,
      },
    },
  },

  mass: {
    id: 'mass',
    name: 'Масса материалов и элементов конструкций',
    canonical: 'kg',
    units: {
      kg: {
        id: 'kg',
        label: 'кг',
        name: 'Килограммы',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      ton: {
        id: 'ton',
        label: 'т',
        name: 'Тонны',
        toCanonical: (val) => val * 1000,
        fromCanonical: (val) => val * 0.001,
      },
      g: {
        id: 'g',
        label: 'г',
        name: 'Граммы',
        toCanonical: (val) => val * 0.001,
        fromCanonical: (val) => val * 1000,
      },
      lb: {
        id: 'lb',
        label: 'lb',
        name: 'Фунты (Imperial)',
        toCanonical: (val) => val * 0.45359237,
        fromCanonical: (val) => val / 0.45359237,
      },
    },
  },

  length: {
    id: 'length',
    name: 'Линейные размеры и толщины',
    canonical: 'm',
    units: {
      m: {
        id: 'm',
        label: 'м',
        name: 'Метры',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      mm: {
        id: 'mm',
        label: 'мм',
        name: 'Миллиметры',
        toCanonical: (val) => val * 0.001,
        fromCanonical: (val) => val * 1000,
      },
      cm: {
        id: 'cm',
        label: 'см',
        name: 'Сантиметры',
        toCanonical: (val) => val * 0.01,
        fromCanonical: (val) => val * 100,
      },
    },
  },

  area: {
    id: 'area',
    name: 'Площади поверхностей теплообмена и ограждений',
    canonical: 'm2',
    units: {
      m2: {
        id: 'm2',
        label: 'м²',
        name: 'Квадратные метры',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      cm2: {
        id: 'cm2',
        label: 'см²',
        name: 'Квадратные сантиметры',
        toCanonical: (val) => val * 0.0001,
        fromCanonical: (val) => val * 10000,
      },
    },
  },

  time: {
    id: 'time',
    name: 'Время и длительность технологических периодов',
    canonical: 's',
    units: {
      s: {
        id: 's',
        label: 'с',
        name: 'Секунды',
        toCanonical: (val) => val,
        fromCanonical: (val) => val,
      },
      min: {
        id: 'min',
        label: 'мин',
        name: 'Минуты',
        toCanonical: (val) => val * 60,
        fromCanonical: (val) => val / 60,
      },
      h: {
        id: 'h',
        label: 'ч',
        name: 'Часы',
        toCanonical: (val) => val * 3600,
        fromCanonical: (val) => val / 3600,
      },
    },
  },
};

/**
 * Отраслевые пресеты единиц измерения
 */
export const PRESETS = {
  si: {
    id: 'si',
    title: 'Международная система (СИ)',
    desc: 'Стандартные базовые метрические единицы (кг/ч, °C, кДж/ч, кВт, Па)',
    units: {
      massFlow: 'kg_per_h',
      temperature: 'celsius',
      heatFlow: 'kJ_per_h',
      fuelHeatValue: 'kJ_per_kg',
      volumetricFlow: 'm3_per_h',
      pressure: 'Pa',
      mass: 'kg',
      length: 'm',
      area: 'm2',
      time: 's',
    },
  },
  thermal: {
    id: 'thermal',
    title: 'Теплоэнергетический стандарт (ТЭС / Промышленный)',
    desc: 'Отраслевые промышленные единицы (т/ч, °C, Гкал/ч, МВт, ккал/кг, кПа)',
    units: {
      massFlow: 'ton_per_h',
      temperature: 'celsius',
      heatFlow: 'Gcal_per_h',
      fuelHeatValue: 'kcal_per_kg',
      volumetricFlow: 'k_nm3_per_h',
      pressure: 'kPa',
      mass: 'ton',
      length: 'm',
      area: 'm2',
      time: 'h',
    },
  },
  imperial: {
    id: 'imperial',
    title: 'Имперская / Британская инженерная (US / UK)',
    desc: 'Традиционные единицы англоязычных стандартов (lb/h, °F, BTU/h, BTU/lb)',
    units: {
      massFlow: 'lb_per_h',
      temperature: 'fahrenheit',
      heatFlow: 'BTU_per_h',
      fuelHeatValue: 'BTU_per_lb',
      volumetricFlow: 'm3_per_h',
      pressure: 'kPa',
      mass: 'lb',
      length: 'm',
      area: 'm2',
      time: 'h',
    },
  },
  custom: {
    id: 'custom',
    title: 'Пользовательская конфигурация',
    desc: 'Ручная комбинация единиц измерения под регламент вашего предприятия',
    units: null,
  },
};

/**
 * Вспомогательная функция конвертации из канонической системы в целевую
 */
export function convertFromCanonical(value, dimensionId, unitId) {
  if (value === null || value === undefined || isNaN(value)) return value;
  const dim = DIMENSIONS[dimensionId];
  if (!dim) return value;
  const unit = dim.units[unitId] || dim.units[dim.canonical];
  return unit.fromCanonical(Number(value));
}

/**
 * Вспомогательная функция конвертации из пользовательской системы в каноническую
 */
export function convertToCanonical(value, dimensionId, unitId) {
  if (value === null || value === undefined || isNaN(value)) return value;
  const dim = DIMENSIONS[dimensionId];
  if (!dim) return value;
  const unit = dim.units[unitId] || dim.units[dim.canonical];
  return unit.toCanonical(Number(value));
}

/**
 * Получить лейбл единицы измерения
 */
export function getUnitLabel(dimensionId, unitId) {
  const dim = DIMENSIONS[dimensionId];
  if (!dim) return '';
  const unit = dim.units[unitId] || dim.units[dim.canonical];
  return unit?.label || '';
}
