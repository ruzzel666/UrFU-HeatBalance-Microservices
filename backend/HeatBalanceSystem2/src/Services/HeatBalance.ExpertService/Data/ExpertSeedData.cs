using System.Text.Json;

namespace HeatBalance.ExpertService.Data;

public static class ExpertSeedData
{
    public static readonly string[] TareOptions =
    [
        "Тяжёлая тара/тележка + кирпичная кладка",
        "Лёгкая лента / сетка",
        "Бестарная сушка (насыпью/на поду)"
    ];

    public static readonly string[] FeedstockOptions =
    [
        "Цеховая температура (0..25 °C)",
        "Горячий полуфабрикат (+Q_м.вх)",
        "Мёрзлое сырьё (< 0 °C, +Q_лед)"
    ];

    private static string J(params string[] items) => JsonSerializer.Serialize(items);

    public static List<ExpertBalanceArticleEntity> GetArticles() =>
    [
        new()
        {
            Code = "Qxh", SortOrder = 1, IndexLabel = "Qxh+ (Q_х.т + Q_ф.т)", Category = "Приход тепла",
            NameAndPhysics = "Химическая теплота горения топлива (B·Qнр) и физическая энтальпия топлива (плюс пар распыла мазута Q_форс)",
            DefaultRuleRef = "P22, P23, P24"
        },
        new()
        {
            Code = "Q_v_rek", SortOrder = 2, IndexLabel = "Q_в / Q_в.рек", Category = "Приход тепла",
            NameAndPhysics = "Физическая теплота дутьевого воздуха (cв·tвозд·Lα) и возврат тепла из рекуператора воздуха (Q_в.рек)",
            DefaultRuleRef = "P25"
        },
        new()
        {
            Code = "Q_rec", SortOrder = 3, IndexLabel = "Q_рец (Хр, Δα)", Category = "Приход тепла",
            NameAndPhysics = "Физическая теплота рециркулирующих газов, возвращаемых в камеру смешения (при Хр, Δα, tрец)",
            DefaultRuleRef = "P06, P10"
        },
        new()
        {
            Code = "Q_el_kal", SortOrder = 4, IndexLabel = "Q_эл / Q_кал", Category = "Приход тепла",
            NameAndPhysics = "Тепловой эквивалент электроэнергии ТЭНов/ИК-излучателей (Q_эл) или пара в калориферах (Q_кал)",
            DefaultRuleRef = "P23"
        },
        new()
        {
            Code = "Q_m_vx", SortOrder = 5, IndexLabel = "Q_м.вх (сырьё)", Category = "Приход тепла",
            NameAndPhysics = "Физическая теплота поступающего в печь нагретого материала / полуфабриката (Gс.м·cм·tм.нач)",
            DefaultRuleRef = "P28"
        },
        new()
        {
            Code = "Q1", SortOrder = 6, IndexLabel = "Q1 (Q_мат+Q_исп+Q_пар)", Category = "Расход (полезн.)",
            NameAndPhysics = "Полезный расход теплоты: нагрев сухого материала (Gс.м), испарение влаги (Gвод) и перегрев пара до t2",
            DefaultRuleRef = "P20, P21"
        },
        new()
        {
            Code = "Q_ice", SortOrder = 7, IndexLabel = "Q_лед (плавление)", Category = "Расход (полезн.)",
            NameAndPhysics = "Дополнительный расход теплоты на нагрев мёрзлой влаги до 0 °C и фазовый переход плавления льда (rпл = 334 кДж/кг)",
            DefaultRuleRef = "P29"
        },
        new()
        {
            Code = "Q2", SortOrder = 8, IndexLabel = "Q2 / Q2' (Q_ух)", Category = "Расход (потери)",
            NameAndPhysics = "Потери теплоты с уходящими дымовыми газами (при рециркуляции Q2' снижается за счёт возврата Хр)",
            DefaultRuleRef = "P24"
        },
        new()
        {
            Code = "Q2_vent", SortOrder = 9, IndexLabel = "Q2вент (Q_вент)", Category = "Расход (потери)",
            NameAndPhysics = "Потери теплоты со сбросным вентиляционным влажным воздухом в электро- и парокалориферных сушилках",
            DefaultRuleRef = "P07, P11"
        },
        new()
        {
            Code = "Q3", SortOrder = 10, IndexLabel = "Q3 (Q_х.нед)", Category = "Расход (потери)",
            NameAndPhysics = "Потери теплоты вследствие химического недожога топлива (в выносной топке ~2% Qнр или при α < 1,05)",
            DefaultRuleRef = "P30, D03"
        },
        new()
        {
            Code = "Q5_top", SortOrder = 11, IndexLabel = "Q5топ (выносная топка)", Category = "Расход (потери)",
            NameAndPhysics = "Потери теплоты кладкой выносной топки смешения в окружающую среду цеха (при наличии выносной топки)",
            DefaultRuleRef = "P30"
        },
        new()
        {
            Code = "Q5_trp", SortOrder = 12, IndexLabel = "Q5т.р.п (Q_окр)", Category = "Расход (потери)",
            NameAndPhysics = "Потери теплоты теплопроводностью через ограждения рабочего пространства: стенки (Q5т.ст), свод (Q5т.св), двери (Q5т.дв)",
            DefaultRuleRef = "P20"
        },
        new()
        {
            Code = "Q5_pr", SortOrder = 13, IndexLabel = "Q5п.р (Q_транс)", Category = "Расход (потери)",
            NameAndPhysics = "Затраты теплоты на нагрев транспортных приспособлений и тары (выкатной тележки, опок, вагонеток, ленты)",
            DefaultRuleRef = "P26, P27"
        },
        new()
        {
            Code = "Q6", SortOrder = 14, IndexLabel = "Q6 (Q_акк)", Category = "Расход (потери)",
            NameAndPhysics = "Нестационарная аккумуляция теплоты кладкой стен, свода и дверей за цикл нагрева (τ') и охлаждения (τ'')",
            DefaultRuleRef = "P01, P02"
        },
        new()
        {
            Code = "Q5_spec", SortOrder = 15, IndexLabel = "Q5изл / Q5охл / Q5пыл", Category = "Расход (спец.)",
            NameAndPhysics = "Специфические потери: излучение через окна (Q_изл), охлаждение водой (Q_охл), присосы (Q_прис) и пылеунос (Q_пыл)",
            DefaultRuleRef = "P08, P12, P14, P16"
        }
    ];

    public static List<ExpertProfileEntity> GetProfiles() =>
    [
        // === КАМЕРНЫЕ ПЕЧИ (100–105, CalculationType = 2) ===
        new()
        {
            Code = 100, FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CalculationType = 2,
            EnergyCarrier = "Природный газ", Node2Code = "11", Level2Answer = "Нет", Level3Answer = "Нет",
            Name = "Камерная газовая с встроенными горелками (без рециркуляции)",
            IncomingEquation = "Q_прих = Q_х.т (Qxh+) + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_окр + Q_транс + Q_акк  [∑Q = Q1 + Q2 + Q5р.п + Q6]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2 (Q_ух), Q5р.п (Q_окр+Q_транс), Q6 (Q_акк)",
            EfficiencyFormula = "η = Q1 / ∑Q * 100%",
            PhysicalJustification = "Садочный периодический режим без выносной топки (Q5топ = 0) и без рециркуляции (Хр = 0). Обязателен учёт нестационарной аккумуляции тепла кладкой Q6 (Q_акк) и нагрева тележки Q5п.р.",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr", "Q6")
        },
        new()
        {
            Code = 101, FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CalculationType = 2,
            EnergyCarrier = "Природный газ", Node2Code = "11", Level2Answer = "Да", Level3Answer = "Да",
            Name = "Камерная газовая с выносной топкой и рециркуляцией (эталон ТИМ)",
            IncomingEquation = "Q_прих = Q_х.т (Qxh'1) + Q_ф.т + Q_в + Q_рец",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух' + Q_х.нед' + Q_топ' + Q_окр + Q_транс + Q_акк  [∑Q' = Q1'+Q2'+Q3'+Q5топ'+Q5р.п'+Q6']",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в, Q_рец",
            OutgoingItemsSummary = "Q1', Q2' (Q_ух'), Q3', Q5топ', Q5р.п', Q6'",
            EfficiencyFormula = "η' = Q1' / ∑Q' * 100%",
            PhysicalJustification = "Эталонная схема кафедры ТИМ УрФУ: выносная топка смешения (потери Q5топ' = 20%, хим. недожог Q3' = 2%) и возврат рециркулята (Хр = 4,13 м³/м³, Δα = 0,3, tрец = 230 °C), снижающий потери Q2'.",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_rec", "Q_m_vx", "Q1", "Q2", "Q3", "Q5_top", "Q5_trp", "Q5_pr", "Q6")
        },
        new()
        {
            Code = 102, FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CalculationType = 2,
            EnergyCarrier = "Электрообогрев", Node2Code = "12", Level2Answer = "Да", Level3Answer = "Нет",
            Name = "Камерная электрическая садочная с вытяжной аэрацией",
            IncomingEquation = "Q_прих = Q_эл",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_вент + Q_окр + Q_транс + Q_акк  [∑Q = Q1 + Q2вент + Q5р.п + Q6]",
            IncomingItemsSummary = "Q_эл",
            OutgoingItemsSummary = "Q1, Q2вент (Q_вент), Q5р.п, Q6 (Q_акк)",
            EfficiencyFormula = "η = Q1 / Q_эл * 100%",
            PhysicalJustification = "Нагрев ТЭНами (Q_х.т = 0, Q3 = 0, Q5топ = 0). Испарённая влага удаляется через аэрационные клапаны вентилятором (Q_вент), аккумуляция тепла кладкой Q6 сохраняется.",
            ActiveArticleCodesJson = J("Q_el_kal", "Q_m_vx", "Q1", "Q2_vent", "Q5_trp", "Q5_pr", "Q6")
        },
        new()
        {
            Code = 103, FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CalculationType = 2,
            EnergyCarrier = "Природный газ", Node2Code = "11", Level2Answer = "Нет", Level3Answer = "Да",
            Name = "Камерная газовая с выносной топкой без рециркуляции",
            IncomingEquation = "Q_прих = Q_х.т (Qxh+) + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_х.нед + Q_топ + Q_окр + Q_транс + Q_акк  [∑Q = Q1+Q2+Q3+Q5топ+Q5р.п+Q6]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2, Q3, Q5топ, Q5р.п, Q6",
            EfficiencyFormula = "η = Q1 / ∑Q * 100%",
            PhysicalJustification = "Камерная сушилка с выносной топкой без контура рециркуляции (Хр = 0). Разбавление топочных газов идёт только холодным воздухом (Хв = 3,29 м³/м³), потери с уходящими газами Q2 максимальны.",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q3", "Q5_top", "Q5_trp", "Q5_pr", "Q6")
        },
        new()
        {
            Code = 104, FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CalculationType = 2,
            EnergyCarrier = "Природный газ", Node2Code = "11", Level2Answer = "Да", Level3Answer = "Нет",
            Name = "Камерная газовая с рециркуляцией и встроенными горелками",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в + Q_рец",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух' + Q_окр + Q_транс + Q_акк  [∑Q = Q1 + Q2' + Q5р.п + Q6]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в, Q_рец",
            OutgoingItemsSummary = "Q1, Q2' (Q_ух'), Q5р.п, Q6",
            EfficiencyFormula = "η = Q1 / (Q_х.т + Q_ф.т + Q_в) * 100%",
            PhysicalJustification = "Горелки установлены непосредственно в рабочем пространстве (потери выносной топки отсутствуют: Q5топ = 0), рециркуляционный вентилятор выравнивает температурное поле садки (Q_рец).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_rec", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr", "Q6")
        },
        new()
        {
            Code = 105, FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CalculationType = 2,
            EnergyCarrier = "Электрообогрев", Node2Code = "12", Level2Answer = "Да", Level3Answer = "Да",
            Name = "Камерная электро/парокалориферная с рекуперацией вытяжки",
            IncomingEquation = "Q_прих = Q_эл (Q_кал) + Q_в.рек",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_вент + Q_окр + Q_транс + Q_акк  [∑Q = Q1 + Q2вент + Q5р.п + Q6]",
            IncomingItemsSummary = "Q_эл, Q_в.рек",
            OutgoingItemsSummary = "Q1, Q2вент, Q5р.п, Q6",
            EfficiencyFormula = "η = Q1 / Q_эл * 100%",
            PhysicalJustification = "Садочная камера косвенного электро- или парокалориферного нагрева, оснащённая пластинчатым рекуператором для подогрева приточного воздуха теплом влажной вытяжки (Q_в.рек).",
            ActiveArticleCodesJson = J("Q_v_rek", "Q_el_kal", "Q_m_vx", "Q1", "Q2_vent", "Q5_trp", "Q5_pr", "Q6")
        },

        // === КОНВЕЙЕРНЫЕ И ТУННЕЛЬНЫЕ ПЕЧИ (106–111, CalculationType = 1) ===
        new()
        {
            Code = 106, FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CalculationType = 1,
            EnergyCarrier = "Природный газ", Node2Code = "21", Level2Answer = "Да", Level3Answer = "Нет",
            Name = "Конвейерная газовая открытого типа (прямой нагрев)",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_окр + Q_изл + Q_транс  [∑Q = Q1 + Q2 + Q5т.р.п + Q5изл + Q5п.р]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2, Q5т.р.п (Q_окр), Q5изл (Q_изл), Q5п.р (Q_транс)",
            EfficiencyFormula = "η = Q1 / Q_прих * 100%",
            PhysicalJustification = "Непрерывный стационарный режим (Q6 = Q_акк = 0). Постоянно открытые торцевые окна создают потери излучением Q_изл, конвейерная лента непрерывно выносит тепло Q_транс.",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr", "Q5_spec")
        },
        new()
        {
            Code = 107, FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CalculationType = 1,
            EnergyCarrier = "Природный газ", Node2Code = "21", Level2Answer = "Да", Level3Answer = "Да",
            Name = "Конвейерная открытого типа с рекуператором воздуха",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в.рек",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_окр + Q_изл + Q_транс  [∑Q = Q1 + Q2 + Q5т.р.п + Q5изл + Q5п.р]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в.рек",
            OutgoingItemsSummary = "Q1, Q2, Q5т.р.п, Q5изл, Q5п.р",
            EfficiencyFormula = "η = Q1 / (Q_х.т + Q_ф.т) * 100%",
            PhysicalJustification = "Открытые торцевые проёмы (Q_изл > 0) сочетаются с установкой радиационного/конвективного рекуператора в дымоходе, возвращающего энтальпию с дутьевым воздухом Q_в.рек.",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr", "Q5_spec")
        },
        new()
        {
            Code = 108, FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CalculationType = 1,
            EnergyCarrier = "Природный газ", Node2Code = "21", Level2Answer = "Нет", Level3Answer = "Нет",
            Name = "Конвейерная со шлюзовыми тамбурами (без рекуператора)",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_окр + Q_транс  [∑Q = Q1 + Q2 + Q5т.р.п + Q5п.р]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2, Q5т.р.п (Q_окр), Q5п.р (Q_транс)",
            EfficiencyFormula = "η = Q1 / Q_прих * 100%",
            PhysicalJustification = "Шлюзовые тамбуры и воздушные завесы на торцах полностью экранируют лучистые потери (Q_изл = 0). Аккумуляция кладки отсутствует (Q6 = 0).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr")
        },
        new()
        {
            Code = 109, FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CalculationType = 1,
            EnergyCarrier = "Природный газ", Node2Code = "21", Level2Answer = "Нет", Level3Answer = "Да",
            Name = "Конвейерная рекуперативная со шлюзовыми тамбурами",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в.рек",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_окр + Q_транс  [∑Q = Q1 + Q2 + Q5т.р.п + Q5п.р]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в.рек",
            OutgoingItemsSummary = "Q1, Q2, Q5т.р.п, Q5п.р",
            EfficiencyFormula = "η = Q1 / (Q_х.т + Q_ф.т) * 100%",
            PhysicalJustification = "Энергоэффективная схема проходной печи: шлюзовые тамбуры исключают излучение через окна (Q_изл = 0), а рекуператор подогревает воздух горения (Q_в.рек).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr")
        },
        new()
        {
            Code = 110, FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CalculationType = 1,
            EnergyCarrier = "Горячие отходящие газы", Node2Code = "22", Level2Answer = "Да", Level3Answer = "Нет",
            Name = "Туннельная сушилка с выкатными вагонетками и рециркуляцией",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в + Q_рец",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух' + Q_окр + Q_транс  [∑Q = Q1 + Q2' + Q5т.р.п + Q5п.р]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в, Q_рец",
            OutgoingItemsSummary = "Q1, Q2' (Q_ух'), Q5т.р.п, Q5п.р (вагонетки)",
            EfficiencyFormula = "η = Q1 / (Q_х.т + Q_ф.т + Q_в) * 100%",
            PhysicalJustification = "Туннельная противоточная сушилка с многозонной рециркуляцией (Q_рец) и массивными металлическими вагонетками (высокая доля транспортных потерь Q5п.р).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_rec", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr")
        },
        new()
        {
            Code = 111, FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CalculationType = 1,
            EnergyCarrier = "Горячие отходящие газы", Node2Code = "22", Level2Answer = "Да", Level3Answer = "Да",
            Name = "Туннельная сушилка с выносной топкой, рекуператором и вагонетками",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в.рек + Q_рец",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух' + Q_топ + Q_окр + Q_транс  [∑Q = Q1+Q2'+Q5топ+Q5т.р.п+Q5п.р]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в.рек, Q_рец",
            OutgoingItemsSummary = "Q1, Q2', Q5топ, Q5т.р.п, Q5п.р",
            EfficiencyFormula = "η = Q1 / (Q_х.т + Q_ф.т) * 100%",
            PhysicalJustification = "Полная туннельная схема с выносной топкой смешения (Q5топ), рекуперативным подогревом воздуха (Q_в.рек), рециркуляцией (Q_рец) и выкатными вагонетками (Q5п.р).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_rec", "Q_m_vx", "Q1", "Q2", "Q5_top", "Q5_trp", "Q5_pr")
        },

        // === ЭЛЕКТРИЧЕСКИЕ ПЕЧИ (112–117, CalculationType = 3) ===
        new()
        {
            Code = 112, FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CalculationType = 3,
            EnergyCarrier = "Электрообогрев", Node2Code = "31", Level2Answer = "Нет", Level3Answer = "Нет",
            Name = "Электросушилка конвективная с принудительной вытяжкой",
            IncomingEquation = "Q_прих = Q_эл",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_вент + Q_окр  [∑Q = Q1 + Q2вент + Q5т.р.п]",
            IncomingItemsSummary = "Q_эл",
            OutgoingItemsSummary = "Q1, Q2вент (Q_вент), Q5т.р.п (Q_окр)",
            EfficiencyFormula = "η = Q1 / Q_эл * 100%",
            PhysicalJustification = "Стационарная конвективная электропечь (Q6 = 0, Q_х.т = 0). Испарённая влага сбрасывается вытяжным вентилятором (Q_вент), водоохлаждаемые узлы отсутствуют (Q_охл = 0).",
            ActiveArticleCodesJson = J("Q_el_kal", "Q_m_vx", "Q1", "Q2_vent", "Q5_trp", "Q5_pr")
        },
        new()
        {
            Code = 113, FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CalculationType = 3,
            EnergyCarrier = "Электрообогрев", Node2Code = "31", Level2Answer = "Нет", Level3Answer = "Да",
            Name = "Электросушилка конвективная с рекуперацией вытяжного воздуха",
            IncomingEquation = "Q_прих = Q_эл + Q_в.рек",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_вент' + Q_окр  [∑Q = Q1 + Q2вент' + Q5т.р.п]",
            IncomingItemsSummary = "Q_эл, Q_в.рек",
            OutgoingItemsSummary = "Q1, Q2вент' (сниженная), Q5т.р.п",
            EfficiencyFormula = "η = Q1 / Q_эл * 100%",
            PhysicalJustification = "Влажный сбросной воздух проходит через теплообменник «воздух-воздух», подогревая приточный воздух (Q_в.рек) и снижая потери с вытяжкой Q_вент'.",
            ActiveArticleCodesJson = J("Q_v_rek", "Q_el_kal", "Q_m_vx", "Q1", "Q2_vent", "Q5_trp", "Q5_pr")
        },
        new()
        {
            Code = 114, FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CalculationType = 3,
            EnergyCarrier = "Электрообогрев", Node2Code = "31", Level2Answer = "Да", Level3Answer = "Нет",
            Name = "Электросушилка с водоохлаждаемыми валами и токовводами",
            IncomingEquation = "Q_прих = Q_эл",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_вент + Q_окр + Q_охл  [∑Q = Q1 + Q2вент + Q5т.р.п + Q5охл]",
            IncomingItemsSummary = "Q_эл",
            OutgoingItemsSummary = "Q1, Q2вент, Q5т.р.п, Q5охл (Q_охл)",
            EfficiencyFormula = "η = Q1 / Q_эл * 100%",
            PhysicalJustification = "Высокотемпературная электропечь с водяным охлаждением подшипниковых узлов циркуляционных вентиляторов, роликов и токовводов (включается статья Q_охл).",
            ActiveArticleCodesJson = J("Q_el_kal", "Q_m_vx", "Q1", "Q2_vent", "Q5_trp", "Q5_pr", "Q5_spec")
        },
        new()
        {
            Code = 115, FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CalculationType = 3,
            EnergyCarrier = "Электрообогрев", Node2Code = "31", Level2Answer = "Да", Level3Answer = "Да",
            Name = "Электросушилка с водоохлаждением и рекуператором вытяжки",
            IncomingEquation = "Q_прих = Q_эл + Q_в.рек",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_вент' + Q_окр + Q_охл  [∑Q = Q1 + Q2вент' + Q5т.р.п + Q5охл]",
            IncomingItemsSummary = "Q_эл, Q_в.рек",
            OutgoingItemsSummary = "Q1, Q2вент', Q5т.р.п, Q5охл",
            EfficiencyFormula = "η = Q1 / Q_эл * 100%",
            PhysicalJustification = "Комбинированная высокотемпературная электросушилка: учитываются потери с охлаждающей водой узлов Q_охл и возврат тепла вытяжки в рекуператоре Q_в.рек.",
            ActiveArticleCodesJson = J("Q_v_rek", "Q_el_kal", "Q_m_vx", "Q1", "Q2_vent", "Q5_trp", "Q5_pr", "Q5_spec")
        },
        new()
        {
            Code = 116, FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CalculationType = 3,
            EnergyCarrier = "Горячие отходящие газы", Node2Code = "32", Level2Answer = "Да", Level3Answer = "Нет",
            Name = "Электрическая ИК-сушилка замкнутого конденсационного цикла",
            IncomingEquation = "Q_прих = Q_эл",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_окр  [∑Q = Q1 + Q5т.р.п]",
            IncomingItemsSummary = "Q_эл",
            OutgoingItemsSummary = "Q1, Q5т.р.п (Q_окр)",
            EfficiencyFormula = "η = Q1 / Q_эл * 100%",
            PhysicalJustification = "Герметичная радиационная ИК-камера с конденсационным влагоотделителем. Выброс воздуха в цех отсутствует (Q_вент = 0, Q2 = 0), минимальные теплопотери.",
            ActiveArticleCodesJson = J("Q_el_kal", "Q_m_vx", "Q1", "Q5_trp", "Q5_pr")
        },
        new()
        {
            Code = 117, FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CalculationType = 3,
            EnergyCarrier = "Горячие отходящие газы", Node2Code = "32", Level2Answer = "Да", Level3Answer = "Да",
            Name = "Электрическая ИК-сушилка с тепловым насосом конденсатора",
            IncomingEquation = "Q_прих = Q_эл + Q_в.рек",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_окр + Q_охл  [∑Q = Q1 + Q5т.р.п + Q5охл]",
            IncomingItemsSummary = "Q_эл, Q_в.рек",
            OutgoingItemsSummary = "Q1, Q5т.р.п, Q5охл",
            EfficiencyFormula = "η = Q1 / Q_эл * 100%",
            PhysicalJustification = "Замкнутая радиационно-конвективная сушилка с рекуперацией скрытой теплоты конденсации пара (Q_в.рек) и водяным охлаждением конденсаторного блока (Q_охл).",
            ActiveArticleCodesJson = J("Q_v_rek", "Q_el_kal", "Q_m_vx", "Q1", "Q5_trp", "Q5_pr", "Q5_spec")
        },

        // === СУШИЛЬНЫЕ БАРАБАНЫ (118–123, CalculationType = 4) ===
        new()
        {
            Code = 118, FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CalculationType = 4,
            EnergyCarrier = "Природный газ", Node2Code = "41", Level2Answer = "Да", Level3Answer = "Нет",
            Name = "Барабан прямоточный с пылеуносом и присосами (встроенная горелка)",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_окр + Q_прис + Q_пыл  [∑Q = Q1 + Q2 + Q5т.р.п + Q2прис + Q5пыл]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2, Q5т.р.п, Q2прис (Q_прис), Q5пыл (Q_пыл)",
            EfficiencyFormula = "η = Q1 / Q_прих * 100%",
            PhysicalJustification = "Прямоточная сушка дисперсного материала под разрежением: через торцевые уплотнения подсасывается холодный воздух (Q_прис), газы уносят нагретую пыль (Q_пыл).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr", "Q5_spec")
        },
        new()
        {
            Code = 119, FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CalculationType = 4,
            EnergyCarrier = "Природный газ", Node2Code = "41", Level2Answer = "Да", Level3Answer = "Да",
            Name = "Барабан прямоточный с выносной топкой, циклонами и присосами",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_х.нед + Q_топ + Q_окр + Q_прис + Q_пыл  [∑Q = Q1+Q2+Q3+Q5топ+Q5т.р.п+Q2прис+Q5пыл]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2, Q3, Q5топ, Q5т.р.п, Q2прис, Q5пыл",
            EfficiencyFormula = "η = Q1 / Q_прих * 100%",
            PhysicalJustification = "Полная промышленная схема барабанной сушилки сыпучих концентратов: включает потери выносной смесительной топки Q5топ, хим. недожог Q3, присосы Q_прис и пылеунос в циклоны Q_пыл.",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q3", "Q5_top", "Q5_trp", "Q5_pr", "Q5_spec")
        },
        new()
        {
            Code = 120, FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CalculationType = 4,
            EnergyCarrier = "Природный газ", Node2Code = "41", Level2Answer = "Нет", Level3Answer = "Нет",
            Name = "Барабан прямоточный герметичный для кускового сырья",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_окр  [∑Q = Q1 + Q2 + Q5т.р.п]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2, Q5т.р.п (Q_окр)",
            EfficiencyFormula = "η = Q1 / Q_прих * 100%",
            PhysicalJustification = "Сушка кускового непылящего материала при герметичных манжетных уплотнениях (Q_прис = 0, Q_пыл = 0) и встроенном горелочном устройстве (Q5топ = 0).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr")
        },
        new()
        {
            Code = 121, FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CalculationType = 4,
            EnergyCarrier = "Природный газ", Node2Code = "41", Level2Answer = "Нет", Level3Answer = "Да",
            Name = "Барабан прямоточный герметичный с выносной топкой",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_х.нед + Q_топ + Q_окр  [∑Q = Q1 + Q2 + Q3 + Q5топ + Q5т.р.п]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2, Q3, Q5топ, Q5т.р.п",
            EfficiencyFormula = "η = Q1 / Q_прих * 100%",
            PhysicalJustification = "Герметичный барабан для непылящего сырья (Q_пыл = 0), оборудованный кирпичной выносной топкой смешения (учитываются потери топки Q5топ и недожог Q3).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q3", "Q5_top", "Q5_trp", "Q5_pr")
        },
        new()
        {
            Code = 122, FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CalculationType = 4,
            EnergyCarrier = "Горячие отходящие газы", Node2Code = "42", Level2Answer = "Да", Level3Answer = "Нет",
            Name = "Барабан противоточный высокотемпературный с охлаждением опор",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_окр + Q_охл  [∑Q = Q1 + Q2 + Q5т.р.п + Q5охл]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в",
            OutgoingItemsSummary = "Q1, Q2, Q5т.р.п, Q5охл (Q_охл)",
            EfficiencyFormula = "η = Q1 / Q_прих * 100%",
            PhysicalJustification = "Противоточная схема глубокой сушки горячими газами: из-за высокой температуры на разгрузочном конце бандажи и опорные ролики охлаждаются водой (Q_охл).",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_trp", "Q5_pr", "Q5_spec")
        },
        new()
        {
            Code = 123, FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CalculationType = 4,
            EnergyCarrier = "Горячие отходящие газы", Node2Code = "42", Level2Answer = "Да", Level3Answer = "Да",
            Name = "Барабан противоточный с выносной топкой, циклонами и охлаждением",
            IncomingEquation = "Q_прих = Q_х.т + Q_ф.т + Q_в.рек",
            OutgoingEquation = "Q_расх = Q_мат + Q_исп + Q_пар + Q_ух + Q_топ + Q_окр + Q_охл + Q_пыл  [∑Q = Q1+Q2+Q5топ+Q5т.р.п+Q5охл+Q5пыл]",
            IncomingItemsSummary = "Q_х.т, Q_ф.т, Q_в.рек",
            OutgoingItemsSummary = "Q1, Q2, Q5топ, Q5т.р.п, Q5охл, Q5пыл",
            EfficiencyFormula = "η = Q1 / (Q_х.т + Q_ф.т) * 100%",
            PhysicalJustification = "Тяжёлый противоточный сушильный комплекс с выносной топкой (Q5топ), охлаждением опорных станций (Q_охл), системой пылеулавливания (Q_пыл) и утилизацией тепла.",
            ActiveArticleCodesJson = J("Qxh", "Q_v_rek", "Q_m_vx", "Q1", "Q2", "Q5_top", "Q5_trp", "Q5_pr", "Q5_spec")
        }
    ];

    public static List<ExpertQuestionEntity> GetQuestions() =>
    [
        new() { Id = 1, NodeCode = "0", Level = 0, FurnaceKey = null, Node2Filter = null, QuestionText = "Каков класс промышленного сушильного агрегата?", InputType = "choice", AnswerFieldKey = "furnaceKey", OptionsJson = J("Камерная печь", "Конвейерная печь", "Электрическая печь", "Сушильный барабан") },
        new() { Id = 2, NodeCode = "10", Level = 1, FurnaceKey = "chamber", Node2Filter = null, QuestionText = "Какой способ нагрева / энергоноситель используется в камерной садочной печи?", InputType = "choice", AnswerFieldKey = "energyCarrier", OptionsJson = J("Природный газ", "Мазут / жидкое топливо", "Электрообогрев", "Парокалориферный нагрев") },
        new() { Id = 3, NodeCode = "20", Level = 1, FurnaceKey = "conveyor", Node2Filter = null, QuestionText = "Какой способ нагрева / энергоноситель используется в конвейерной проходной печи?", InputType = "choice", AnswerFieldKey = "energyCarrier", OptionsJson = J("Природный газ", "Горячие отходящие газы", "Мазут / жидкое топливо", "Парокалориферный нагрев") },
        new() { Id = 4, NodeCode = "30", Level = 1, FurnaceKey = "electric", Node2Filter = null, QuestionText = "Какой способ электронагрева и контур циркуляции в электрической сушильной печи?", InputType = "choice", AnswerFieldKey = "energyCarrier", OptionsJson = J("Электрообогрев", "Горячие отходящие газы"), HelperText = "Электрообогрев — конвективные ТЭНы; Горячие отходящие газы — замкнутый ИК-контур" },
        new() { Id = 5, NodeCode = "40", Level = 1, FurnaceKey = "drum", Node2Filter = null, QuestionText = "Какой источник тепла и схема потоков используются в сушильном барабане?", InputType = "choice", AnswerFieldKey = "energyCarrier", OptionsJson = J("Природный газ", "Мазут / жидкое топливо", "Горячие отходящие газы"), HelperText = "Газ/Мазут — прямоток; Горячие отходящие газы — противоток" },

        new() { Id = 6, NodeCode = "11", Level = 2, FurnaceKey = "chamber", Node2Filter = "11", QuestionText = "Применяется ли принудительная рециркуляция отходящих газов в камерной печи (возврат Хр, Δα)?", InputType = "yesno", AnswerFieldKey = "level2Answer", OptionsJson = J("Да", "Нет"), HelperText = "Да — включить Q_рец и пересчёт Q2'; Нет — Хр = 0" },
        new() { Id = 7, NodeCode = "12", Level = 2, FurnaceKey = "chamber", Node2Filter = "12", QuestionText = "Применяется ли принудительная вытяжная вентиляция влажного воздуха в электрокамере (Q_вент)?", InputType = "yesno", AnswerFieldKey = "level2Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 8, NodeCode = "21", Level = 2, FurnaceKey = "conveyor", Node2Filter = "21", QuestionText = "Имеются ли в конвейерной печи постоянно открытые торцевые окна (потери излучением Q_изл)?", InputType = "yesno", AnswerFieldKey = "level2Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 9, NodeCode = "22", Level = 2, FurnaceKey = "conveyor", Node2Filter = "22", QuestionText = "Используется ли в туннельной сушилке многозонная рециркуляция газов (Q_рец)?", InputType = "yesno", AnswerFieldKey = "level2Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 10, NodeCode = "31", Level = 2, FurnaceKey = "electric", Node2Filter = "31", QuestionText = "Оборудована ли электропечь водоохлаждаемыми валами вентиляторов и токовводами (Q_охл)?", InputType = "yesno", AnswerFieldKey = "level2Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 11, NodeCode = "32", Level = 2, FurnaceKey = "electric", Node2Filter = "32", QuestionText = "Выполнена ли ИК-электропечь по герметичному конденсационному контуру (без вытяжки Q_вент = 0)?", InputType = "yesno", AnswerFieldKey = "level2Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 12, NodeCode = "41", Level = 2, FurnaceKey = "drum", Node2Filter = "41", QuestionText = "Является ли высушиваемый в барабане материал пылящим с работой под разрежением (Q_прис, Q_пыл)?", InputType = "yesno", AnswerFieldKey = "level2Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 13, NodeCode = "42", Level = 2, FurnaceKey = "drum", Node2Filter = "42", QuestionText = "Требуется ли в противоточном барабане водяное охлаждение опорных роликов и бандажей (Q_охл)?", InputType = "yesno", AnswerFieldKey = "level2Answer", OptionsJson = J("Да", "Нет") },

        new() { Id = 14, NodeCode = "51-52", Level = 3, FurnaceKey = "chamber", Node2Filter = "11", QuestionText = "Оборудована ли газовая камерная печь выносной топкой смешения (учёт потерь Q5топ и недожога Q3)?", InputType = "yesno", AnswerFieldKey = "level3Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 15, NodeCode = "53-54", Level = 3, FurnaceKey = "chamber", Node2Filter = "12", QuestionText = "Оборудована ли камерная электро/парокалориферная сушилка рекуператором вытяжки (Q_в.рек)?", InputType = "yesno", AnswerFieldKey = "level3Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 16, NodeCode = "61-62", Level = 3, FurnaceKey = "conveyor", Node2Filter = "21", QuestionText = "Установлен ли в конвейерной печи рекуператор подогрева дутьевого воздуха (Q_в.рек)?", InputType = "yesno", AnswerFieldKey = "level3Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 17, NodeCode = "63-64", Level = 3, FurnaceKey = "conveyor", Node2Filter = "22", QuestionText = "Оснащена ли туннельная печь выносной топкой смешения (Q5топ) и рекуператором воздуха?", InputType = "yesno", AnswerFieldKey = "level3Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 18, NodeCode = "71-72", Level = 3, FurnaceKey = "electric", Node2Filter = "31", QuestionText = "Установлен ли в конвективной электропечи рекуператор тепла сбросного воздуха (Q_в.рек)?", InputType = "yesno", AnswerFieldKey = "level3Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 19, NodeCode = "73-74", Level = 3, FurnaceKey = "electric", Node2Filter = "32", QuestionText = "Оснащена ли ИК-сушилка тепловым насосом рекуперации конденсатора (Q_в.рек, Q_охл)?", InputType = "yesno", AnswerFieldKey = "level3Answer", OptionsJson = J("Да", "Нет") },
        new() { Id = 20, NodeCode = "81-84", Level = 3, FurnaceKey = "drum", Node2Filter = null, QuestionText = "Имеется ли у сушильного барабана выносная смесительная топка (Q5топ) и батарейные циклоны?", InputType = "yesno", AnswerFieldKey = "level3Answer", OptionsJson = J("Да", "Нет") },

        new() { Id = 21, NodeCode = "131-134", Level = 4, FurnaceKey = null, Node2Filter = null, QuestionText = "Какова схема внутрикамерного транспорта (тара Q5п.р) и теплоёмкость футеровки (Q6)?", InputType = "choice", AnswerFieldKey = "tareAndLining", OptionsJson = JsonSerializer.Serialize(TareOptions) },
        new() { Id = 22, NodeCode = "141-144", Level = 5, FurnaceKey = null, Node2Filter = null, QuestionText = "Каково термическое состояние влажного сырья на входе в сушильную печь (Q_м.вх / Q_лед)?", InputType = "choice", AnswerFieldKey = "feedstockState", OptionsJson = JsonSerializer.Serialize(FeedstockOptions) },

        new() { Id = 23, NodeCode = "900", Level = 6, FurnaceKey = null, Node2Filter = null, QuestionText = "Превышает ли начальная влажность материала конечную (W1нач > W2кон >= 0%)?", InputType = "number", AnswerFieldKey = "w1_w2", OptionsJson = J("0 < W1 < 100", "0 <= W2 < W1") },
        new() { Id = 24, NodeCode = "901", Level = 6, FurnaceKey = null, Node2Filter = null, QuestionText = "Превышает ли температура уходящих газов точку росы (t2 > 100 °C)?", InputType = "number", AnswerFieldKey = "t2Exhaust", OptionsJson = J("t2 > 100 °C") },
        new() { Id = 25, NodeCode = "902", Level = 6, FurnaceKey = null, Node2Filter = null, QuestionText = "Обеспечивает ли коэффициент избытка воздуха полноту сгорания топлива (α >= 1,05)?", InputType = "number", AnswerFieldKey = "alpha", OptionsJson = J("α >= 1.05") },
        new() { Id = 26, NodeCode = "903", Level = 6, FurnaceKey = null, Node2Filter = null, QuestionText = "Находится ли доля рециркуляции газов в пределах устойчивости факела (Δα < 0,85)?", InputType = "number", AnswerFieldKey = "deltaAlpha", OptionsJson = J("0 <= Δα < 0.85") },
        new() { Id = 27, NodeCode = "904", Level = 6, FurnaceKey = null, Node2Filter = null, QuestionText = "Согласована ли начальная температура материала tм.нач с фазовым состоянием влаги (лёд/жидкость)?", InputType = "number", AnswerFieldKey = "materialTempStart", OptionsJson = J("-30..+250 °C") },
        new() { Id = 28, NodeCode = "999", Level = 6, FurnaceKey = null, Node2Filter = null, QuestionText = "Сформирована и верифицирована ли спецификация из 15 статей для расчёта в heatbalance.ru?", InputType = "choice", AnswerFieldKey = "final", OptionsJson = J("Автоматический синтез") }
    ];

    public static List<ExpertGraphEdgeEntity> GetEdges() =>
    [
        new() { EdgeCode = "F01", FromNode = "0", ToNode = "10", Tier = 0, ConditionLabel = "Камерная печь", FactDescription = "Уровень 0: Выбран класс камерных садочных сушильных печей периодического действия", RuleCode = "P01" },
        new() { EdgeCode = "F02", FromNode = "0", ToNode = "20", Tier = 0, ConditionLabel = "Конвейерная печь", FactDescription = "Уровень 0: Выбран класс конвейерных и туннельных проходных печей непрерывного действия", RuleCode = "P02" },
        new() { EdgeCode = "F03", FromNode = "0", ToNode = "30", Tier = 0, ConditionLabel = "Электрическая печь", FactDescription = "Уровень 0: Выбран класс электрических сушильных печей сопротивления / ИК-нагрева", RuleCode = "P03" },
        new() { EdgeCode = "F04", FromNode = "0", ToNode = "40", Tier = 0, ConditionLabel = "Сушильный барабан", FactDescription = "Уровень 0: Выбран класс промышленных вращающихся сушильных барабанов", RuleCode = "P04" },

        new() { EdgeCode = "F05", FromNode = "10", ToNode = "11", Tier = 1, ConditionLabel = "Природный газ / Мазут", FactDescription = "Уровень 1: Камерная печь на топливном обогреве (переход к проверке рециркуляции газов)", RuleCode = "P05" },
        new() { EdgeCode = "F06", FromNode = "10", ToNode = "12", Tier = 1, ConditionLabel = "Электрообогрев / Пар", FactDescription = "Уровень 1: Камерная печь косвенного нагрева ТЭНами или парокалорифером (узел 12)", RuleCode = "P07" },
        new() { EdgeCode = "F07", FromNode = "20", ToNode = "21", Tier = 1, ConditionLabel = "Природный газ / Мазут", FactDescription = "Уровень 1: Конвейерная печь прямого топливного нагрева (проверка торцевых окон)", RuleCode = "P08" },
        new() { EdgeCode = "F08", FromNode = "20", ToNode = "22", Tier = 1, ConditionLabel = "Горячие газы / Пар", FactDescription = "Уровень 1: Туннельная сушилка на горячих отходящих газах с выкатными вагонетками", RuleCode = "P10" },
        new() { EdgeCode = "F09", FromNode = "30", ToNode = "31", Tier = 1, ConditionLabel = "Электрообогрев (ТЭН)", FactDescription = "Уровень 1: Конвективная электросушилка с принудительной вентиляцией (проверка охлаждения)", RuleCode = "P11" },
        new() { EdgeCode = "F10", FromNode = "30", ToNode = "32", Tier = 1, ConditionLabel = "Горячие газы / ИК-контур", FactDescription = "Уровень 1: Радиационная ИК-электросушилка замкнутого конденсационного цикла", RuleCode = "P13" },
        new() { EdgeCode = "F11", FromNode = "40", ToNode = "41", Tier = 1, ConditionLabel = "Природный газ (прямоток)", FactDescription = "Уровень 1: Прямоточный сушильный барабан факельного нагрева (проверка пылеуноса)", RuleCode = "P14" },
        new() { EdgeCode = "F12", FromNode = "40", ToNode = "42", Tier = 1, ConditionLabel = "Горячие газы (противоток)", FactDescription = "Уровень 1: Противоточный высокотемпературный сушильный барабан глубокой сушки", RuleCode = "P16" },

        new() { EdgeCode = "F13", FromNode = "11", ToNode = "51", Tier = 2, ConditionLabel = "Рециркуляция = Нет", FactDescription = "Уровень 2: Рециркуляция дымовых газов отсутствует (Хр = 0) → переход к узлу 51 (топка)", RuleCode = "P05" },
        new() { EdgeCode = "F14", FromNode = "11", ToNode = "52", Tier = 2, ConditionLabel = "Рециркуляция = Да", FactDescription = "Уровень 2: Рециркуляция включена (Хр > 0, Δα) → добавлена статья Q_рец, переход к узлу 52", RuleCode = "P06" },
        new() { EdgeCode = "F15", FromNode = "12", ToNode = "53", Tier = 2, ConditionLabel = "Вытяжная аэрация = Да/Нет", FactDescription = "Уровень 2: Конвективный отвод паров влаги из электрокамеры (Q_вент) → переход к узлу 53", RuleCode = "P07" },
        new() { EdgeCode = "F16", FromNode = "21", ToNode = "61", Tier = 2, ConditionLabel = "Торцевые окна = Да", FactDescription = "Уровень 2: Торцевые проёмы открыты → включены лучистые потери Q_изл, переход к узлу 61", RuleCode = "P08" },
        new() { EdgeCode = "F17", FromNode = "21", ToNode = "62", Tier = 2, ConditionLabel = "Торцевые окна = Нет", FactDescription = "Уровень 2: Торцы экранированы шлюзами (Q_изл = 0) → переход к узлу 62 (рекуперация)", RuleCode = "P09" },
        new() { EdgeCode = "F18", FromNode = "22", ToNode = "63", Tier = 2, ConditionLabel = "Туннельная рецирк. = Да/Нет", FactDescription = "Уровень 2: Туннельный тракт с вагонетками (Q5п.р) и рециркуляцией Q_рец → узел 63", RuleCode = "P10" },
        new() { EdgeCode = "F19", FromNode = "31", ToNode = "71", Tier = 2, ConditionLabel = "Водоохлаждение = Да", FactDescription = "Уровень 2: Водоохлаждаемые валы/токовводы → включена статья Q_охл, переход к узлу 71", RuleCode = "P12" },
        new() { EdgeCode = "F20", FromNode = "31", ToNode = "72", Tier = 2, ConditionLabel = "Водоохлаждение = Нет", FactDescription = "Уровень 2: Охлаждение водой отсутствует (Q_охл = 0) → переход к узлу 72 (рекуперация)", RuleCode = "P11" },
        new() { EdgeCode = "F21", FromNode = "32", ToNode = "73", Tier = 2, ConditionLabel = "Замкнутый ИК-контур = Да/Нет", FactDescription = "Уровень 2: Конденсационное влагоудаление без сброса воздуха (Q_вент = 0) → узел 73", RuleCode = "P13" },
        new() { EdgeCode = "F22", FromNode = "41", ToNode = "81", Tier = 2, ConditionLabel = "Пылеунос и присосы = Да", FactDescription = "Уровень 2: Дисперсное сырьё под разрежением → включены статьи Q_прис и Q_пыл (узел 81)", RuleCode = "P14" },
        new() { EdgeCode = "F23", FromNode = "41", ToNode = "82", Tier = 2, ConditionLabel = "Пылеунос и присосы = Нет", FactDescription = "Уровень 2: Кусковой материал и герметичные уплотнения (Q_прис = 0, Q_пыл = 0) → узел 82", RuleCode = "P15" },
        new() { EdgeCode = "F24", FromNode = "42", ToNode = "83", Tier = 2, ConditionLabel = "Противоток и охл. = Да/Нет", FactDescription = "Уровень 2: Противоточная глубокая сушка с водяным охлаждением опор Q_охл → узел 83", RuleCode = "P16" },

        new() { EdgeCode = "F25", FromNode = "51", ToNode = "103", Tier = 3, ConditionLabel = "Выносная топка = Да / Нет", FactDescription = "Уровень 3 (Камерная без рецирк.): синтез Профиля 103 (с выносной топкой Q5топ) или 100 (базовый)", RuleCode = "P30" },
        new() { EdgeCode = "F26", FromNode = "52", ToNode = "101", Tier = 3, ConditionLabel = "Выносная топка = Да / Нет", FactDescription = "Уровень 3 (Камерная с рецирк.): синтез Профиля 101 (эталон ТИМ: Q_рец + Q5топ + Q3) или 104", RuleCode = "P06, P30" },
        new() { EdgeCode = "F27", FromNode = "53", ToNode = "105", Tier = 3, ConditionLabel = "Рекуператор = Да / Нет", FactDescription = "Уровень 3 (Камерная электро): синтез Профиля 105 (с рекуператором Q_в.рек) или 102 (базовый)", RuleCode = "P07, P25" },
        new() { EdgeCode = "F28", FromNode = "61", ToNode = "107", Tier = 3, ConditionLabel = "Рекуператор = Да / Нет", FactDescription = "Уровень 3 (Конвейерная открытая): синтез Профиля 107 (с рекуператором Q_в.рек) или 106", RuleCode = "P08, P25" },
        new() { EdgeCode = "F29", FromNode = "62", ToNode = "109", Tier = 3, ConditionLabel = "Рекуператор = Да / Нет", FactDescription = "Уровень 3 (Конвейерная со шлюзами): синтез Профиля 109 (шлюзы + рекуператор Q_в.рек) или 108", RuleCode = "P09, P25" },
        new() { EdgeCode = "F30", FromNode = "63", ToNode = "111", Tier = 3, ConditionLabel = "Топка + рекупер. = Да / Нет", FactDescription = "Уровень 3 (Туннельная): синтез Профиля 111 (вагонетки + топка Q5топ + Q_в.рек) или 110", RuleCode = "P10, P30" },
        new() { EdgeCode = "F31", FromNode = "71", ToNode = "115", Tier = 3, ConditionLabel = "Рекуператор = Да / Нет", FactDescription = "Уровень 3 (Электропечи ТЭН): синтез Профилей 112–115 (с учётом Q_охл и рекуперации Q_в.рек)", RuleCode = "P11-P12, P25" },
        new() { EdgeCode = "F32", FromNode = "73", ToNode = "117", Tier = 3, ConditionLabel = "Тепловой насос = Да / Нет", FactDescription = "Уровень 3 (Электропечи ИК): синтез Профиля 117 (конденсация + Q_в.рек + Q_охл) или 116", RuleCode = "P13, P25" },
        new() { EdgeCode = "F33", FromNode = "81", ToNode = "119", Tier = 3, ConditionLabel = "Выносная топка = Да / Нет", FactDescription = "Уровень 3 (Барабан пылящий): синтез Профиля 119 (топка Q5топ + циклоны Q_пыл + Q_прис) или 118", RuleCode = "P14, P30" },
        new() { EdgeCode = "F34", FromNode = "82", ToNode = "121", Tier = 3, ConditionLabel = "Выносная топка = Да / Нет", FactDescription = "Уровень 3 (Барабан герметичный): синтез Профиля 121 (с выносной топкой Q5топ) или 120", RuleCode = "P15, P30" },
        new() { EdgeCode = "F35", FromNode = "83", ToNode = "123", Tier = 3, ConditionLabel = "Топка + циклоны = Да / Нет", FactDescription = "Уровень 3 (Барабан противоточный): синтез Профиля 123 (топка Q5топ + Q_охл + Q_пыл) или 122", RuleCode = "P16, P30" },

        new() { EdgeCode = "F36", FromNode = "131", ToNode = "141", Tier = 4, ConditionLabel = "Выбор схемы тары и кладки", FactDescription = "Уровень 4: Модификация статей транспортного уноса Q5п.р (Q_транс) и аккумуляции Q6 (Q_акк)", RuleCode = "P26-P27" },
        new() { EdgeCode = "F37", FromNode = "141", ToNode = "900", Tier = 5, ConditionLabel = "Выбор состояния сырья на входе", FactDescription = "Уровень 5: Модификация прихода тепла с горячим сырьём (+Q_м.вх) или плавления льда (+Q_лед)", RuleCode = "P28-P29" },
        new() { EdgeCode = "F38", FromNode = "900", ToNode = "901", Tier = 6, ConditionLabel = "W1нач > W2кон >= 0%", FactDescription = "Узел 900: Положительный потенциал влагоудаления подтверждён (Gвод > 0)", RuleCode = "D01" },
        new() { EdgeCode = "F39", FromNode = "901", ToNode = "902", Tier = 6, ConditionLabel = "t2 > 100 °C", FactDescription = "Узел 901: Температура уходящих газов выше точки росы (конденсация пара исключена)", RuleCode = "D02" },
        new() { EdgeCode = "F40", FromNode = "902", ToNode = "903", Tier = 6, ConditionLabel = "α >= 1,05", FactDescription = "Узел 902: Коэффициент расхода воздуха обеспечивает полноту горения топлива", RuleCode = "D03" },
        new() { EdgeCode = "F41", FromNode = "903", ToNode = "904", Tier = 6, ConditionLabel = "Δα < 0,85", FactDescription = "Узел 903: Доля рециркуляции в пределах устойчивого горения факела (< 0,85)", RuleCode = "D04" },
        new() { EdgeCode = "F42", FromNode = "904", ToNode = "999", Tier = 6, ConditionLabel = "Согласованность tм.нач", FactDescription = "Узел 904 → 999: Все 6 уровней опроса пройдены, 15 статей верифицированы для heatbalance.ru", RuleCode = "D05-D06" }
    ];

    public static List<ExpertRuleEntity> GetRules() =>
    [
        new() { RuleCode = "P01", Category = "Маршрутизация (Ур.0)", RuleKind = "Routing", ConditionText = "Тип агрегата = \"Камерная печь\"", ConsequentText = "Активировать Узел 10 (садочный периодический цикл)", BalanceImpactText = "Включение нестационарной аккумуляции кладки Q6 (Q_акк)" },
        new() { RuleCode = "P02", Category = "Маршрутизация (Ур.0)", RuleKind = "Routing", ConditionText = "Тип агрегата = \"Конвейерная печь\"", ConsequentText = "Активировать Узел 20 (непрерывный проходной цикл)", BalanceImpactText = "Стационарный режим (Q6 = 0), учёт выноса тепла лентой/вагонетками Q_транс" },
        new() { RuleCode = "P03", Category = "Маршрутизация (Ур.0)", RuleKind = "Routing", ConditionText = "Тип агрегата = \"Электрическая печь\"", ConsequentText = "Активировать Узел 30 (электронагрев ТЭН / ИК)", BalanceImpactText = "Исключение горения топлива (Q_х.т = 0, Q3 = 0, Q5топ = 0), приход Q_эл" },
        new() { RuleCode = "P04", Category = "Маршрутизация (Ур.0)", RuleKind = "Routing", ConditionText = "Тип агрегата = \"Сушильный барабан\"", ConsequentText = "Активировать Узел 40 (вращающийся барабан)", BalanceImpactText = "Стационарный режим (Q6 = 0), диагностика пылеуноса Q_пыл и присосов Q_прис" },
        new() { RuleCode = "P05", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Камерная И Газ/Мазут И Рециркуляция = \"Нет\"", ConsequentText = "Переход в Узел 51 (профили 100, 103)", BalanceImpactText = "Прямой сброс дымовых газов без возврата рециркулята (Хр = 0)" },
        new() { RuleCode = "P06", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Камерная И Газ/Мазут И Рециркуляция = \"Да\"", ConsequentText = "Переход в Узел 52 (профили 101, 104)", BalanceImpactText = "Добавление прихода Q_рец (Хр, Δα) и снижение потерь с уходящими газами Q2'" },
        new() { RuleCode = "P07", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Камерная И Энергоноситель = \"Электро/Пар\"", ConsequentText = "Переход в Узлы 53–54 (профили 102, 105)", BalanceImpactText = "Приход через Q_эл / Q_кал, отвод испарённой влаги вентиляцией Q2вент" },
        new() { RuleCode = "P08", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Конвейерная И Газ И Торцевые окна = \"Да\"", ConsequentText = "Переход в Узел 61 (профили 106, 107)", BalanceImpactText = "Включение потерь излучением через открытые проёмы Q5изл (Q_изл)" },
        new() { RuleCode = "P09", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Конвейерная И Газ И Торцевые окна = \"Нет\"", ConsequentText = "Переход в Узел 62 (профили 108, 109)", BalanceImpactText = "Шлюзовые тамбуры экранируют излучение торцов (Q_изл = 0)" },
        new() { RuleCode = "P10", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Конвейерная И \"Горячие отходящие газы\"", ConsequentText = "Переход в Узлы 63–64 (профили 110, 111)", BalanceImpactText = "Туннельный режим с рециркуляцией Q_рец и выкатными вагонетками Q5п.р" },
        new() { RuleCode = "P11", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Электропечь И ТЭН И Водоохлаждение = \"Нет\"", ConsequentText = "Переход в Узел 72 (профили 112, 113)", BalanceImpactText = "Конвективная сушка без водяного охлаждения (Q_охл = 0), потери через Q_вент" },
        new() { RuleCode = "P12", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Электропечь И ТЭН И Водоохлаждение = \"Да\"", ConsequentText = "Переход в Узел 71 (профили 114, 115)", BalanceImpactText = "Включение статьи потерь с охлаждающей водой Q5охл (Q_охл)" },
        new() { RuleCode = "P13", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Электропечь И Контур = \"Замкнутый ИК\"", ConsequentText = "Переход в Узлы 73–74 (профили 116, 117)", BalanceImpactText = "Конденсационное влагоудаление без выброса воздуха в цех (Q_вент = 0)" },
        new() { RuleCode = "P14", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Барабан И Прямоток И Пылеунос = \"Да\"", ConsequentText = "Переход в Узел 81 (профили 118, 119)", BalanceImpactText = "Включение потерь на нагрев присосов воздуха Q_прис и унос пыли Q_пыл" },
        new() { RuleCode = "P15", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Барабан И Прямоток И Пылеунос = \"Нет\"", ConsequentText = "Переход в Узел 82 (профили 120, 121)", BalanceImpactText = "Герметичный барабан для кускового сырья (Q_прис = 0, Q_пыл = 0)" },
        new() { RuleCode = "P16", Category = "Селекция (Ур.2)", RuleKind = "Selection", ConditionText = "Барабан И Схема = \"Противоток (горячие газы)\"", ConsequentText = "Переход в Узлы 83–84 (профили 122, 123)", BalanceImpactText = "Глубокая сушка с охлаждением опорных бандажей и роликов Q5охл (Q_охл)" },

        new() { RuleCode = "P20", Category = "Физика (База)", RuleKind = "Physics", ConditionText = "Все 24 профиля сушильных печей (100–123)", ConsequentText = "Включить статьи полезного расхода Q1 и потерь ограждений Q5т.р.п", BalanceImpactText = "Q1 = Q_мат + Q_исп + Q_пар и теплопотери корпуса Q_окр обязательны всегда" },
        new() { RuleCode = "P21", Category = "Физика (База)", RuleKind = "Physics", ConditionText = "Температура среды на выходе t2 > 100 °C", ConsequentText = "Включить перегрев водяного пара Q_пар в составе Q1", BalanceImpactText = "Энтальпия пара рассчитывается с перегревом 2,09·(t2 - 100) кДж/кг", ThresholdValue = 100, ThresholdOperator = "gt", TargetMetric = "t2" },
        new() { RuleCode = "P22", Category = "Физика (Ур.1)", RuleKind = "Physics", ConditionText = "Топливный нагрев (Природный газ / Мазут / Газы)", ConsequentText = "Включить химическую теплоту топлива Q_х.т (Qxh+)", BalanceImpactText = "Приход тепла определяется расходом топлива B и теплотой сгорания Qнр" },
        new() { RuleCode = "P23", Category = "Физика (Ур.1)", RuleKind = "Physics", ConditionText = "Электрообогрев или Парокалориферный нагрев", ConsequentText = "Включить статью Q_эл / Q_кал, исключить Q_х.т и Q2", BalanceImpactText = "Нагрев без продуктов сгорания топлива в рабочем пространстве" },
        new() { RuleCode = "P24", Category = "Физика (Ур.1)", RuleKind = "Physics", ConditionText = "Мазут / жидкое топливо с паровым распылом", ConsequentText = "Добавить в приход теплоту пара распыливания Q_форс", BalanceImpactText = "Учёт энтальпии пара или компрессорного воздуха, подаваемого в форсунку" },
        new() { RuleCode = "P25", Category = "Утилизация (Ур.3)", RuleKind = "Utilization", ConditionText = "Вопрос №2 (Уровень 3): Рекуператор = \"Да\"", ConsequentText = "Включить статью рекуперативного подогрева воздуха Q_в.рек", BalanceImpactText = "Активируется в профилях 105, 107, 109, 111, 113, 115, 117, 123" },
        new() { RuleCode = "P26", Category = "Транспорт (Ур.4)", RuleKind = "Transport", ConditionText = "Вопрос №3 (Уровень 4): Тяжёлая тара или Лента", ConsequentText = "Включить статью потерь с транспортными средствами Q5п.р (Q_транс)", BalanceImpactText = "Учёт нагрева выкатной тележки, опок, вагонеток или конвейерной ленты" },
        new() { RuleCode = "P27", Category = "Транспорт (Ур.4)", RuleKind = "Transport", ConditionText = "Вопрос №3 (Уровень 4): \"Бестарная сушка\"", ConsequentText = "Исключить статью транспортных потерь (Q5п.р = Q_транс = 0)", BalanceImpactText = "Материал перемещается насыпью или лежит на неподвижном поду без тары" },
        new() { RuleCode = "P28", Category = "Сырьё (Ур.5)", RuleKind = "Feedstock", ConditionText = "Вопрос №4 (Уровень 5): \"Горячий полуфабрикат\"", ConsequentText = "Увеличить статью прихода физического тепла с материалом +Q_м.вх", BalanceImpactText = "Сырьё поступает подогретым после предыдущей технологической операции" },
        new() { RuleCode = "P29", Category = "Сырьё (Ур.5)", RuleKind = "Feedstock", ConditionText = "Вопрос №4 (Уровень 5): \"Мёрзлое сырьё\" ИЛИ tм.нач < 0 °C", ConsequentText = "Включить в расход статью плавления льда +Q_лед (rпл = 334 кДж/кг)", BalanceImpactText = "Учёт фазового перехода льда в жидкость при отрицательной температуре сырья", ThresholdValue = 0, ThresholdOperator = "lt", TargetMetric = "t_m_nach" },
        new() { RuleCode = "P30", Category = "Топка (Ур.3)", RuleKind = "Firebox", ConditionText = "Вопрос №2 (Уровень 3): Выносная топка = \"Да\"", ConsequentText = "Включить потери выносной топкой Q5топ и хим. недожог Q3", BalanceImpactText = "Активируется в профилях 101, 103, 111, 119, 121, 123 (по методике ТИМ УрФУ)" },

        new() { RuleCode = "D01", Category = "Контроль (900)", RuleKind = "Verification", ConditionText = "Начальная влажность W1нач <= W2кон", ConsequentText = "Блокировка расчёта (термодинамическая ошибка)", BalanceImpactText = "При W1нач <= W2кон масса удаляемой влаги Gвод <= 0, сушка невозможна", ThresholdValue = 0, ThresholdOperator = "gt", TargetMetric = "w1_vs_w2", Severity = "error" },
        new() { RuleCode = "D02", Category = "Контроль (901)", RuleKind = "Verification", ConditionText = "Температура уходящих газов t2 <= 100 °C", ConsequentText = "Предупреждение о конденсации паров влаги", BalanceImpactText = "Риск выпадения росы и коррозии дымоходов и газоочистного тракта", ThresholdValue = 100, ThresholdOperator = "lte", TargetMetric = "t2", Severity = "warning" },
        new() { RuleCode = "D03", Category = "Контроль (902)", RuleKind = "Verification", ConditionText = "Коэффициент избытка воздуха α < 1,05 (при сжигании)", ConsequentText = "Предупреждение о неполноте горения и росте Q3", BalanceImpactText = "Дефицит кислорода в факеле вызывает химический недожог топлива Q3", ThresholdValue = 1.05, ThresholdOperator = "lt", TargetMetric = "alpha", Severity = "warning" },
        new() { RuleCode = "D04", Category = "Контроль (903)", RuleKind = "Verification", ConditionText = "Доля рециркуляции Δα (r_рец) >= 0,85", ConsequentText = "Блокировка рециркуляции по условию устойчивости горения", BalanceImpactText = "Чрезмерное разбавление дутья балластными газами гасит факел", ThresholdValue = 0.85, ThresholdOperator = "gte", TargetMetric = "deltaAlpha", Severity = "error" },
        new() { RuleCode = "D05", Category = "Контроль (904)", RuleKind = "Verification", ConditionText = "Несоответствие знака tм.нач и режима «Мёрзлое сырьё»", ConsequentText = "Предупреждение о согласовании фазового перехода льда Q_лед", BalanceImpactText = "При tм.нач < 0 °C должен быть активирован режим «Мёрзлое сырьё» (+Q_лед)", ThresholdValue = 0, ThresholdOperator = "lt", TargetMetric = "t_m_nach", Severity = "warning" },
        new() { RuleCode = "D06", Category = "Финал (999)", RuleKind = "Verification", ConditionText = "Все узлы 900–904 прошли верификацию", ConsequentText = "Статус: \"Соответствует технологическим нормам\"", BalanceImpactText = "Полный вектор из 15 статей готов к передаче в расчётное ядро heatbalance.ru", Severity = "info" }
    ];

    public static List<ExpertFurnaceCatalogEntity> GetFurnaceCatalog() =>
    [
        new() { Code = "A01", BrandName = "СКП-Конвейер-01", FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CapacityTph = 4.5, WorkingTempC = 220, EnergyCarrier = "Природный газ", HasRecirculation = false, ProfileCodesCsv = "|106|107|", FeatureNote = "Открытые торцевые окна (Q_изл), сетчатая лента (Q_транс)" },
        new() { Code = "A02", BrandName = "СКП-Конвейер-Рекупер-02", FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CapacityTph = 6.0, WorkingTempC = 250, EnergyCarrier = "Природный газ", HasRecirculation = false, ProfileCodesCsv = "|108|109|", FeatureNote = "Шлюзовые тамбуры (Q_изл = 0) и пластинчатый рекуператор (Q_в.рек)" },
        new() { Code = "A03", BrandName = "СБК-Камера-Садка-01", FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CapacityTph = 1.25, WorkingTempC = 425, EnergyCarrier = "Природный газ", HasRecirculation = false, ProfileCodesCsv = "|100|103|", FeatureNote = "Камерная сушилка литейных форм (Gс.м = 10 т), выносная топка (Q5топ), кладка (Q6)" },
        new() { Code = "A04", BrandName = "СБК-Камера-Рециркул-02", FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CapacityTph = 1.25, WorkingTempC = 425, EnergyCarrier = "Природный газ", HasRecirculation = true, ProfileCodesCsv = "|101|104|", FeatureNote = "Эталонная камерная печь с рециркуляцией (Хр = 4,13 м³/м³, Δα = 0,3, tрец = 230 °C, КПД η' = 13,8%)" },
        new() { Code = "A05", BrandName = "СЭ-Электросушилка-01", FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CapacityTph = 1.2, WorkingTempC = 180, EnergyCarrier = "Электрообогрев", HasRecirculation = false, ProfileCodesCsv = "|102|112|", FeatureNote = "ТЭНы из фехрали Х23Ю5Т, конвективный влагоотвод через вытяжку (Q_вент)" },
        new() { Code = "A06", BrandName = "СЭ-Электросушилка-Охл-02", FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CapacityTph = 2.5, WorkingTempC = 300, EnergyCarrier = "Электрообогрев", HasRecirculation = false, ProfileCodesCsv = "|114|115|", FeatureNote = "Высокотемпературные вентиляторы и токовводы с водяным охлаждением (Q_охл)" },
        new() { Code = "A07", BrandName = "СБ-Барабан-2.2х14-Пылящий", FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CapacityTph = 18.0, WorkingTempC = 450, EnergyCarrier = "Природный газ", HasRecirculation = false, ProfileCodesCsv = "|118|119|", FeatureNote = "Прямоточная сушка дисперсного концентрата с выносной топкой и циклонами (Q_прис, Q_пыл)" },
        new() { Code = "A08", BrandName = "СБ-Барабан-1.6х10-Герметичный", FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CapacityTph = 10.0, WorkingTempC = 350, EnergyCarrier = "Природный газ", HasRecirculation = false, ProfileCodesCsv = "|120|121|", FeatureNote = "Манжетные уплотнения, гранулированный непылящий материал (Q_прис = 0, Q_пыл = 0)" },
        new() { Code = "A09", BrandName = "СБ-Барабан-2.8х20-Противоток", FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CapacityTph = 25.0, WorkingTempC = 550, EnergyCarrier = "Горячие отходящие газы", HasRecirculation = false, ProfileCodesCsv = "|122|123|", FeatureNote = "Противоточная схема глубокой сушки с водоохлаждаемыми опорными роликами (Q_охл)" },
        new() { Code = "A10", BrandName = "СТ-Туннельная-Вагонетки-01", FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CapacityTph = 8.0, WorkingTempC = 200, EnergyCarrier = "Горячие отходящие газы", HasRecirculation = true, ProfileCodesCsv = "|110|111|", FeatureNote = "Туннельный тракт с рециркуляцией и выкатными вагонетками (Q5п.р / Q_транс)" },
        new() { Code = "A11", BrandName = "СКЭ-Камера-Рекупер-03", FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CapacityTph = 1.5, WorkingTempC = 200, EnergyCarrier = "Электрообогрев", HasRecirculation = false, ProfileCodesCsv = "|105|", FeatureNote = "Камерная электро/парокалориферная сушилка с рекуператором вытяжного воздуха (Q_в.рек)" },
        new() { Code = "A12", BrandName = "СКГ-Камера-ВстрГорелки-04", FurnaceKey = "chamber", FurnaceTypeName = "Камерная печь", CapacityTph = 2.0, WorkingTempC = 320, EnergyCarrier = "Природный газ", HasRecirculation = true, ProfileCodesCsv = "|100|104|", FeatureNote = "Камерная печь со встроенными скоростными горелками без выносной топки (Q5топ = 0)" },
        new() { Code = "A13", BrandName = "СЭР-Электро-Рекупер-03", FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CapacityTph = 1.8, WorkingTempC = 220, EnergyCarrier = "Электрообогрев", HasRecirculation = false, ProfileCodesCsv = "|113|115|", FeatureNote = "Конвективная электропечь с пластинчатым рекуператором сбросного воздуха (Q_в.рек)" },
        new() { Code = "A14", BrandName = "СИК-Радиационная-Замкн-04", FurnaceKey = "electric", FurnaceTypeName = "Электрическая печь", CapacityTph = 0.9, WorkingTempC = 160, EnergyCarrier = "Горячие отходящие газы", HasRecirculation = false, ProfileCodesCsv = "|116|117|", FeatureNote = "Инфракрасная сушилка замкнутого контура с конденсационным осушителем (Q_вент = 0)" },
        new() { Code = "A15", BrandName = "СКП-Конвейер-Открытая-Рекуп-03", FurnaceKey = "conveyor", FurnaceTypeName = "Конвейерная печь", CapacityTph = 5.2, WorkingTempC = 240, EnergyCarrier = "Природный газ", HasRecirculation = false, ProfileCodesCsv = "|107|", FeatureNote = "Конвейерная сушилка с открытыми окнами (Q_изл) и радиационным рекуператором (Q_в.рек)" },
        new() { Code = "A16", BrandName = "СБ-Барабан-3.2х22-Комплекс", FurnaceKey = "drum", FurnaceTypeName = "Сушильный барабан", CapacityTph = 30.0, WorkingTempC = 600, EnergyCarrier = "Горячие отходящие газы", HasRecirculation = false, ProfileCodesCsv = "|123|", FeatureNote = "Тяжёлый противоточный барабан с выносной топкой (Q5топ), циклонами (Q_пыл) и охлаждением (Q_охл)" }
    ];
}
