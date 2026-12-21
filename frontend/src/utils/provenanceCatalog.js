/**
 * Scientific and Engineering Provenance Catalog for Heat Balance Articles.
 * Maps thermal balance articles and KPIs to authoritative theoretical formulas,
 * physical methodology descriptions, and documentation citations from `docs/models/`.
 */

export const PROVENANCE_CATALOG = {
  // --- Common Baseline Articles (docs/models/index.md) ---
  'Нагрев сухого материала': {
    symbol: 'Q_нагр.сух',
    name: 'Нагрев сухого материала',
    formula: 'Q_{нагр.сух} = m_{сух} \\cdot c_{p,сух} \\cdot (t_{вых} - t_{вх})',
    methodology:
      'Теплота, полезно расходуемая на нагрев минерального остова (сухой массы) садки или гранул от начальной до конечной температуры.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 5.2. Статьи расхода тепла (1)',
    citation: 'Методика УрФУ / ВТИ, c_{p,сух} = 1.3 кДж/(кг·К)',
    benchmark: 'Доля в балансе: 8–20%',
  },
  'Нагрев испаряющейся влаги до 100°C': {
    symbol: 'Q_нагр.воды',
    name: 'Нагрев влаги до температуры кипения',
    formula: 'Q_{нагр.воды} = W_{исп} \\cdot c_{вода} \\cdot (100 - t_{вх})',
    methodology:
      'Энтальпия нагрева содержащейся в материале жидкой влаги от начальной температуры до нормальной температуры фазового перехода (100°C).',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 3. Баланс массы влаги',
    citation: 'Теплоёмкость жидкой воды c_{вода} = 4.186 кДж/(кг·К)',
    benchmark: 'Доля в балансе: 5–12%',
  },
  'Парообразование влаги': {
    symbol: 'Q_парообр',
    name: 'Теплота парообразования влаги',
    formula: 'Q_{исп} = W_{исп} \\cdot r',
    methodology:
      'Скрытая теплота изотермического фазового перехода влаги из жидкого состояния в пар при атмосферном давлении.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 5.2. Полезный расход тепла (Q1)',
    citation: 'Удельная теплота парообразования r = 2257.0 кДж/кг (ВТИ)',
    benchmark: 'Доля в балансе: 45–65% (ключевая полезная статья)',
  },
  'Потери (условно)': {
    symbol: 'Q_пот',
    name: 'Тепловые потери в окружающую среду',
    formula: 'Q_{пот} = Q_{приход} \\cdot \\beta_{пот}',
    methodology:
      'Интегральные радиационно-конвективные потери через футеровку, смотровые окна, металлические каркасы и неплотности корпуса.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 5.2. Потери тепла через ограждения (Q5)',
    citation: 'Нормативная отраслевая доля потерь β = 12–25%',
    benchmark: 'Доля в балансе: 12–25%',
  },
  'Невязка/прочее': {
    symbol: 'ΔQ',
    name: 'Невязка теплового баланса',
    formula: '\\Delta Q = \\sum Q_{приход} - \\sum Q_{расход}',
    methodology:
      'Энергетический дисбаланс прихода и расхода вследствие инструментальных погрешностей датчиков расхода и температуры.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 1. Невязка баланса',
    citation: 'Критерий сходимости теплотехнического баланса: |δ| ≤ 3%',
    benchmark: 'Допустимо: 0–3%',
  },

  // --- Summary Metrics & KPIs (docs/models/index.md §6) ---
  'КПД печи': {
    symbol: 'η',
    name: 'Термический КПД агрегата',
    formula: '\\eta = \\frac{Q_{полезн}}{\\sum Q_{приход}} \\cdot 100\\%',
    methodology:
      'Отношение полезно затраченной энергии на сушку и нагрев материала к суммарно подведённому теплу топлива или электроэнергии.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 6.1. Термический КПД',
    citation: 'ГОСТ Р 51750-2001 Методика определения энергоемкости',
    benchmark: 'Для камерных: 25–45%; барабанов: 40–60%; конвейеров: 60–80%',
  },
  'КПД агрегата': {
    symbol: 'η',
    name: 'Термический КПД агрегата',
    formula: '\\eta = \\frac{Q_{полезн}}{\\sum Q_{приход}} \\cdot 100\\%',
    methodology:
      'Отношение полезной теплоты на испарение и нагрев к суммарному расходу топлива/энергии.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 6.1. Термический КПД',
    citation: 'Методика УрФУ / ВТИ',
    benchmark: 'Нормативный диапазон: 30–80%',
  },
  'Подведённое тепло': {
    symbol: 'Q_прих',
    name: 'Суммарный приход тепловой энергии',
    formula: 'Q_{прих} = B \\cdot Q_н^р \\quad \\text{или} \\quad P_{эл} \\cdot 3600',
    methodology:
      'Химическое тепло сгорания природного газа или электрическая энергия ТЭНов, подводимая в рабочее пространство.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 5.1. Статьи прихода тепла',
    citation: 'Формула Менделеева для природного газа Q_н^р = 37222.40 кДж/м³',
    benchmark: '100% приходной части',
  },
  'Суммарный приход тепла': {
    symbol: 'Q_прих',
    name: 'Суммарный приход тепловой энергии',
    formula: 'Q_{прих} = \\sum Q_{топл} + Q_{возд}',
    methodology:
      'Полная тепловая мощность, поступающая в рабочий объем сушильного агрегата.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 5.1',
    citation: 'Энергетический баланс теплотехники',
    benchmark: '100% прихода',
  },
  'Удельный расход теплоты на 1 кг влаги': {
    symbol: 'q_исп',
    name: 'Удельный расход тепла на испарение влаги',
    formula: 'q_{исп} = \\frac{\\sum Q_{приход}}{W_{исп}} \\quad \\left[\\frac{\\text{кДж}}{\\text{кг влаги}}\\right]',
    methodology:
      'Количество подведённой энергии, необходимое для испарения 1 кг технологической влаги из сырья.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 6.2. Удельный расход теплоты',
    citation: 'ВТИ / ВНИИМТ теплотехнические нормы',
    benchmark: 'Эталон: 3200–4500 кДж/кг (теоретический минимум: 2500 кДж/кг)',
  },
  'Масса испаренной влаги': {
    symbol: 'W_исп',
    name: 'Испаренная влага',
    formula: 'W_{исп} = G_{см} \\cdot \\left(\\frac{W_1}{100 - W_1} - \\frac{W_2}{100 - W_2}\\right)',
    methodology:
      'Часовая или циклическая масса влаги, удаляемой из материала по материальному балансу.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 3. Баланс массы влаги',
    citation: 'Уравнение влагосодержания на сухую массу',
    benchmark: 'Зависит от начальной и конечной влажности',
  },
  'Производительность по сухому материалу': {
    symbol: 'G_см',
    name: 'Производительность по сухому веществу',
    formula: 'G_{см} = G_{вл} \\cdot (1 - w_{нач})',
    methodology:
      'Масса сухого минерального каркаса материала, высушиваемого за единицу времени.',
    sourceDoc: 'docs/models/index.md',
    sourceSection: 'Раздел 3. Массовый баланс',
    citation: 'Технологический материальный баланс',
    benchmark: 'кг/ч или кг/цикл',
  },

  // --- Chamber Kiln Articles (docs/models/chamber.md) ---
  'Q1': {
    symbol: 'Q₁',
    name: 'Полезный расход тепла на нагрев и испарение',
    formula:
      'Q_1 = G_{см} [(0.84 + 0.01 W_2^c \\cdot 4.19)(t_m - t_{нач}) + 0.01(W_1^c - W_2^c)(2675 - 83.8 + 2.09(t_{2,ср} - 100))]',
    methodology:
      'Комплексный полезный расход тепла на прогрев керамического массива, нагрев гигроскопической влаги и испарение с перегревом паров.',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.2. Полезный расход тепла (Q1)',
    citation: 'Кафедра ТИМ УрФУ / ВНИИМТ',
    benchmark: 'Доля в балансе: 20–35%',
  },
  'Q2': {
    symbol: 'Q₂',
    name: 'Потери тепла с уходящими дымовыми газами',
    formula: 'Q_2 = B \\cdot V_\\alpha \\cdot I_g(t_{ух})',
    methodology:
      'Физическая теплота, безвозвратно уносимая объёмом дымовых газов через вытяжную трубу или зонт.',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.6 / docs/models/index.md §4',
    citation: 'Аппроксимация термодинамической энтальпии газов ВТИ',
    benchmark: 'Доля в балансе: 22–32%',
  },
  'Q3': {
    symbol: 'Q₃',
    name: 'Потери от химического недожога топлива',
    formula: 'Q_3 = 0.02 \\cdot B \\cdot Q_н^р \\cdot \\tau_{суш}',
    methodology:
      'Неполнота горения углеводородных компонентов природного газа (CH₄, CO, H₂) в факеле горелок.',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.6',
    citation: 'ГОСТ 21204-97 Горелки газовые промышленные (q₃ ≈ 2%)',
    benchmark: 'Доля в балансе: 1.5–2.5%',
  },
  'Q5_топ': {
    symbol: 'Q₅ топ',
    name: 'Потери тепла стенками выносной топки',
    formula: 'Q_{5,топ} = 0.20 \\cdot B \\cdot Q_н^р \\cdot \\tau_{суш}',
    methodology:
      'Радиационно-конвективные потери наружными поверхностями огнеупорной футеровки смесительной топочной камеры.',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.4',
    citation: 'Методика тепловых испытаний промышленных топок ВНИИМТ',
    benchmark: 'Доля в балансе: 18–22%',
  },
  'Q5_ст': {
    symbol: 'Q₅ ст',
    name: 'Потери тепла через боковые стены камеры',
    formula:
      'Q_{5,ст} = 0.01 \\cdot \\lambda_{ст} \\cdot (t_{ср} - t_2\') \\cdot 0.5(F_{вну} + F_{вне}) \\cdot \\frac{\\tau_{суш}}{S}',
    methodology:
      'Стационарная теплопередача через многослойную шамотную кладку стен с нелинейным граничным условием III рода на наружной поверхности.',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.4. Уравнения (85)–(97)',
    citation: 'Теплопроводность шамота λ(t) = 0.41 + 0.00035 t_{ср}',
    benchmark: 'Доля в балансе: 8–15%',
  },
  'Q5_св': {
    symbol: 'Q₅ св',
    name: 'Потери тепла через свод печи',
    formula: 'Q_{5,св} = 0.01 \\cdot \\lambda_{S,св} \\cdot (t_{1,ср} - t_2\') \\cdot F_{сво} \\cdot \\tau_{суш}',
    methodology:
      'Тепловые потери через двухслойный свод камеры (огнеупорный кирпич + теплоизоляционная диатомитовая засыпка).',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.4. Уравнения (99)–(105)',
    citation: 'Приведённое термическое сопротивление многослойной плоской стенки',
    benchmark: 'Доля в балансе: 5–10%',
  },
  'Q5_дв': {
    symbol: 'Q₅ дв',
    name: 'Потери тепла через торцевые двери',
    formula: 'Q_{5,дв} = 0.01 \\cdot \\left(\\frac{0.0084}{S_{дв}}\\right) \\cdot (t_{1,ср} - t_2\') \\cdot F_{дв} \\cdot \\tau_{суш}',
    methodology:
      'Тепловые потери через утеплённые металлические створки загрузочных и разгрузочных проёмов камеры.',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.4. Уравнение (107)',
    citation: 'Методика расчёта печных дверей ВНИИМТ',
    benchmark: 'Доля в балансе: 2–5%',
  },
  'Q5_ваг': {
    symbol: 'Q₅ ваг',
    name: 'Тепло на прогрев металла сушильных вагонеток',
    formula: 'Q_{5,ваг} = 0.515 \\cdot (t_{m,кон} - t_{возд}) \\cdot M_{телега}',
    methodology:
      'Энтальпия циклического нагрева металлоконструкций этажерочных вагонеток и чугунных колесных пар.',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.4. Уравнение (111)',
    citation: 'Удельная теплоёмкость конструкционной стали c = 0.515 кДж/(кг·К)',
    benchmark: 'Доля в балансе: 3–6%',
  },
  'Q6': {
    symbol: 'Q₆',
    name: 'Аккумуляция тепла массивом футеровки при прогреве',
    formula:
      'Q_6 = \\frac{1.7725 \\cdot \\sqrt{\\lambda_1 c_{кл} \\rho_{кл} \\tau\' \\tau\'\'} \\cdot \\Delta t_{ср} \\cdot \\sum F}{(\\sqrt{\\tau\'} + \\sqrt{\\tau\'\'}) \\cdot 1000}',
    methodology:
      'Нестационарное поглощение теплоты полубесконечным массивом кирпичной кладки при периодическом подъёме температуры в камере.',
    sourceDoc: 'docs/models/chamber.md',
    sourceSection: 'Раздел 3.5. Аккумуляция тепла кладкой',
    citation: 'Уравнение нестационарной теплопроводности Фурье для полуограниченного массива',
    benchmark: 'Доля в балансе: 6–12%',
  },

  // --- Conveyor Kiln Articles (docs/models/conveyor.md) ---
  'Q_тр': {
    symbol: 'Q_тр',
    name: 'Нагрев металлоконструкций конвейера',
    formula: 'Q_{тр} = G_{тр} \\cdot c_{ст} \\cdot (t_{вых,тр} - t_{вх,тр})',
    methodology:
      'Тепловой поток, непрерывно аккумулируемый и выносимый из рабочего объёма печи стальной сетчатой или пластинчатой лентой.',
    sourceDoc: 'docs/models/conveyor.md',
    sourceSection: 'Раздел 3.2. Статьи технологического расхода (3)',
    citation: 'Теплоёмкость стали c_{ст} = 0.48 кДж/(кг·К)',
    benchmark: 'Доля в балансе: 5–15%',
  },
  'Q_вл': {
    symbol: 'Q_вл',
    name: 'Нагрев и испарение влаги в туннеле',
    formula: 'Q_{вл} = W_{исп} \\cdot (2501.3 + 1.86 \\cdot t_{ух} - c_{воды} \\cdot t_1)',
    methodology:
      'Энтальпия испарившейся влаги при температуре уходящих дымовых газов с учётом энтальпии перегретого пара.',
    sourceDoc: 'docs/models/conveyor.md',
    sourceSection: 'Раздел 3.2 (1)',
    citation: 'Формула ВТИ для энтальпии водяного пара i_p = 2501.3 + 1.86 t_{ух}',
    benchmark: 'Доля в балансе: 50–70%',
  },

  // --- Drum Dryer Articles (docs/models/drum.md) ---
  'drum:Q1': {
    symbol: 'Q₁',
    name: 'Расход теплоты на испарение влаги и нагрев материала в барабане',
    formula: 'Q_1 = W_{исп} \\cdot 2257 + G_{см} \\cdot c_м \\cdot (t_{с.а.вых} - t_{м.нач})',
    methodology:
      'Полезное тепло на испарение влаги и нагрев сыпучего материала при пересыпании во вращающемся барабане.',
    sourceDoc: 'docs/models/drum.md',
    sourceSection: 'Раздел 3.2. Полезный расход теплоты (Q₁)',
    citation: 'Методика расчёта барабанных сушилок ВНИИМТ',
    benchmark: 'Доля в балансе: 18–35%',
  },
  'drum:Q2': {
    symbol: 'Q₂',
    name: 'Потери теплоты с отходящими газами барабана',
    formula: 'Q_2 = V_{\\alpha} \\cdot c_г \\cdot t_{с.а.вых} \\cdot B',
    methodology:
      'Физическое тепло отработавшего сушильного агента, покидающего разгрузочную камеру барабана.',
    sourceDoc: 'docs/models/drum.md',
    sourceSection: 'Раздел 3.3. Потери с отходящими газами (Q₂)',
    citation: 'Методика расчёта барабанных сушилок ВНИИМТ',
    benchmark: 'Доля в балансе: 20–30%',
  },
  'drum:Q3': {
    symbol: 'Q₃',
    name: 'Потери вследствие химического недожога топлива',
    formula: 'Q_3 = 0.02 \\cdot Q_{общ}',
    methodology:
      'Нормативные потери теплоты из-за неполноты сгорания газообразного топлива в топке барабана.',
    sourceDoc: 'docs/models/drum.md',
    sourceSection: 'Раздел 3.3. Потери химического недожога (Q₃)',
    citation: 'Методика расчёта барабанных сушилок ВНИИМТ',
    benchmark: 'Доля в балансе: 1–2%',
  },
  'drum:Q5_furnace': {
    symbol: 'Q₅ топ',
    name: 'Потери теплоты топкой барабанной сушилки',
    formula: 'Q_{5,топ} = 0.20 \\cdot Q_{общ}',
    methodology:
      'Потери теплоты через ограждения выносной топки и смесительной камеры сушильного барабана.',
    sourceDoc: 'docs/models/drum.md',
    sourceSection: 'Раздел 3.4. Потери тепла в окружающую среду',
    citation: 'Методика расчёта барабанных сушилок ВНИИМТ',
    benchmark: 'Доля в балансе: 15–20%',
  },
  'drum:Q5_walls': {
    symbol: 'Q₅ ст',
    name: 'Потери теплоты через вращающуюся обечайку барабана',
    formula: 'Q_{5,ст} = \\pi \\cdot D_{б} \\cdot L_{б} \\cdot \\alpha_{нар} \\cdot (t_{ст} - t_{возд})',
    methodology:
      'Конвективно-радиационная теплоотдача наружной цилиндрической поверхности вращающегося стального корпуса в цех.',
    sourceDoc: 'docs/models/drum.md',
    sourceSection: 'Раздел 3.4. Потери тепла через стенки барабана',
    citation: 'Критериальное уравнение теплоотдачи для горизонтального цилиндра',
    benchmark: 'Доля в балансе: 15–26%',
  },
  'drum:Q6': {
    symbol: 'Q₆',
    name: 'Аккумулированное тепло корпусом барабана',
    formula: 'Q_6 = Q_{общ} - (Q_1 + Q_2 + Q_3 + Q_{5,топ} + Q_{5,ст})',
    methodology:
      'Теплота, аккумулируемая стальной обечайкой и внутренними лопастными насадками барабана.',
    sourceDoc: 'docs/models/drum.md',
    sourceSection: 'Раздел 3.5. Замыкание теплового баланса барабана',
    citation: 'Методика расчёта барабанных сушилок ВНИИМТ',
    benchmark: 'Доля в балансе: 5–10%',
  },
  'W_исп_барабан': {
    symbol: 'W_исп',
    name: 'Влагоудаление во взвешенном слое барабана',
    formula: 'W_{исп} = G_{см} \\cdot \\left(\\frac{W_1 - W_2}{100}\\right)',
    methodology:
      'Массообменное испарение влаги при пересыпании материала внутренними лопастными насадками через поток газов.',
    sourceDoc: 'docs/models/drum.md',
    sourceSection: 'Раздел 3.1. Геометрические характеристики и производительность',
    citation: 'Отраслевая методика ВНИИМТ для сушильных барабанов',
    benchmark: 'кг/ч',
  },
  'Q_барабан_пот': {
    symbol: 'Q_{пот,об}',
    name: 'Теплопотери через вращающуюся обечайку',
    formula: 'Q_{пот} = \\pi \\cdot D_{б} \\cdot L_{б} \\cdot \\alpha_{нар} \\cdot (t_{ст} - t_{возд})',
    methodology:
      'Конвективно-радиационная теплоотдача наружной цилиндрической поверхности вращающегося стального корпуса в цех.',
    sourceDoc: 'docs/models/drum.md',
    sourceSection: 'Раздел 3.4. Потери тепла в окружающую среду',
    citation: 'Критериальное уравнение теплоотдачи для горизонтального цилиндра',
    benchmark: 'Доля в балансе: 15–26%',
  },

  // --- Electric Kiln Articles (docs/models/electric.md) ---
  'Q_эл': {
    symbol: 'Q_{эл}',
    name: 'Электронагрев ТЭНами',
    formula: 'Q_{эл} = P_{эл} \\cdot 3600 \\cdot \\eta_{тэн}',
    methodology:
      'Тепловая мощность, генерируемая трубчатыми электронагревателями по закону Джоуля-Ленца с КПД преобразования 96%.',
    sourceDoc: 'docs/models/electric.md',
    sourceSection: 'Раздел 3.2. Приход тепловой энергии',
    citation: 'Закон Джоуля-Ленца, 1 кВт·ч = 3600 кДж',
    benchmark: '100% прихода электропечи',
  },
  'Q_вент': {
    symbol: 'Q_{вент}',
    name: 'Потери тепла с вентиляционным воздухом',
    formula: 'Q_{вент} = L_v \\cdot c_v \\cdot (t_{ух} - t_{v,вх})',
    methodology:
      'Физическое тепло вентиляционного воздуха, принудительно нагнетаемого для эвакуации влаги из герметичной камеры.',
    sourceDoc: 'docs/models/electric.md',
    sourceSection: 'Раздел 3.3. Вентиляционные потери (3)',
    citation: 'Объёмная изобарная теплоёмкость воздуха c_v = 1.32 кДж/(м³·К)',
    benchmark: 'Доля в балансе: 10–20%',
  },
  'q_эл': {
    symbol: 'q_{эл}',
    name: 'Удельный расход электроэнергии',
    formula: 'q_{эл} = \\frac{P_{эл}}{W_{исп}} \\quad \\left[\\frac{\\text{кВт}\\cdot\\text{ч}}{\\text{кг влаги}}\\right]',
    methodology:
      'Ключевой технологический норматив расхода электроэнергии на испарение единицы массы влаги.',
    sourceDoc: 'docs/models/electric.md',
    sourceSection: 'Раздел 4. Критерии эффективности электропечи',
    citation: 'Энергопаспорт промышленной электропечи',
    benchmark: 'Норматив: 0.9–1.4 кВт·ч/кг',
  },
};

/**
 * Resolves provenance metadata by article name, symbol, or key.
 * Case-insensitive and trimmed fallback support.
 * 
 * @param {string} keyOrName 
 * @returns {typeof PROVENANCE_CATALOG[string] | null}
 */
export function getProvenance(keyOrName, furnaceType = null) {
  if (!keyOrName || typeof keyOrName !== 'string') return null;

  const clean = keyOrName.trim();

  // Furnace-type-specific override (e.g. 'drum:Q1' -> docs/models/drum.md)
  if (furnaceType) {
    const normalizedKey = clean.endsWith('p') && PROVENANCE_CATALOG[`${furnaceType}:${clean.slice(0, -1)}`]
      ? clean.slice(0, -1)
      : clean;
    const scopedKey = `${furnaceType}:${normalizedKey}`;
    if (PROVENANCE_CATALOG[scopedKey]) {
      return PROVENANCE_CATALOG[scopedKey];
    }
  }

  // Direct match
  if (PROVENANCE_CATALOG[keyOrName]) {
    return PROVENANCE_CATALOG[keyOrName];
  }

  if (PROVENANCE_CATALOG[clean]) {
    return PROVENANCE_CATALOG[clean];
  }

  // Search by name or symbol
  const lower = clean.toLowerCase();
  for (const entry of Object.values(PROVENANCE_CATALOG)) {
    if (
      entry.name.toLowerCase() === lower ||
      entry.symbol.toLowerCase() === lower ||
      clean.includes(entry.name) ||
      entry.name.includes(clean)
    ) {
      return entry;
    }
  }

  return null;
}
