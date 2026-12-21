using System.Globalization;
using System.Text.Json;
using HeatBalance.ExpertService.Data;
using HeatBalance.ExpertService.Models;
using Microsoft.EntityFrameworkCore;

namespace HeatBalance.ExpertService.Services;

public sealed class ExpertInferenceEngine
{
    private readonly ExpertDbContext _db;

    public ExpertInferenceEngine(ExpertDbContext db)
    {
        _db = db;
    }

    public async Task<ExpertMetadataDto> GetMetadataAsync(CancellationToken ct = default)
    {
        var questions = await _db.Questions.AsNoTracking().OrderBy(q => q.Id).ToListAsync(ct);
        var edges = await _db.GraphEdges.AsNoTracking().OrderBy(e => e.EdgeCode).ToListAsync(ct);
        var catalog = await _db.FurnaceCatalog.AsNoTracking().OrderBy(c => c.Code).ToListAsync(ct);

        return new ExpertMetadataDto
        {
            FurnaceTypes =
            [
                new FurnaceOptionDto
                {
                    FurnaceKey = "chamber",
                    Title = "Камерная печь",
                    Subtitle = "Садочные периодические (профили 100–105)",
                    CalculationType = 2,
                    CalculatorRoute = "/chamber-furnace",
                    EnergyCarriers = ["Природный газ", "Мазут / жидкое топливо", "Электрообогрев", "Парокалориферный нагрев"]
                },
                new FurnaceOptionDto
                {
                    FurnaceKey = "conveyor",
                    Title = "Конвейерная печь",
                    Subtitle = "Проходные и туннельные непрерывные (профили 106–111)",
                    CalculationType = 1,
                    CalculatorRoute = "/conveyor-furnace",
                    EnergyCarriers = ["Природный газ", "Горячие отходящие газы", "Мазут / жидкое топливо", "Парокалориферный нагрев"]
                },
                new FurnaceOptionDto
                {
                    FurnaceKey = "electric",
                    Title = "Электрическая печь",
                    Subtitle = "Конвективные ТЭН и ИК-замкнутые (профили 112–117)",
                    CalculationType = 3,
                    CalculatorRoute = "/electric-furnace",
                    EnergyCarriers = ["Электрообогрев", "Горячие отходящие газы"]
                },
                new FurnaceOptionDto
                {
                    FurnaceKey = "drum",
                    Title = "Сушильный барабан",
                    Subtitle = "Прямоточные и противоточные (профили 118–123)",
                    CalculationType = 4,
                    CalculatorRoute = "/drum-dryer",
                    EnergyCarriers = ["Природный газ", "Мазут / жидкое топливо", "Горячие отходящие газы"]
                }
            ],
            Questions = questions.Select(q => new QuestionDto
            {
                Id = q.Id,
                NodeCode = q.NodeCode,
                Level = q.Level,
                FurnaceKey = q.FurnaceKey,
                Node2Filter = q.Node2Filter,
                QuestionText = q.QuestionText,
                InputType = q.InputType,
                AnswerFieldKey = q.AnswerFieldKey,
                Options = ParseJsonList(q.OptionsJson),
                HelperText = q.HelperText
            }).ToList(),
            Edges = edges.Select(e => new GraphEdgeDto
            {
                EdgeCode = e.EdgeCode,
                FromNode = e.FromNode,
                ToNode = e.ToNode,
                Tier = e.Tier,
                ConditionLabel = e.ConditionLabel,
                FactDescription = e.FactDescription,
                RuleCode = e.RuleCode
            }).ToList(),
            CatalogUnits = catalog.Select(c => new CatalogMatchDto
            {
                Code = c.Code,
                BrandName = c.BrandName,
                FurnaceKey = c.FurnaceKey,
                FurnaceTypeName = c.FurnaceTypeName,
                CapacityTph = c.CapacityTph,
                WorkingTempC = c.WorkingTempC,
                EnergyCarrier = c.EnergyCarrier,
                HasRecirculation = c.HasRecirculation,
                ProfileCodesCsv = c.ProfileCodesCsv,
                FeatureNote = c.FeatureNote,
                MatchStatus = "CATALOG",
                MatchStatusLabel = "Каталог",
                ExpertVerdict = c.FeatureNote
            }).ToList(),
            TareAndLiningOptions = [.. ExpertSeedData.TareOptions],
            FeedstockStateOptions = [.. ExpertSeedData.FeedstockOptions]
        };
    }

    public async Task<ExpertEvaluateResponse> EvaluateAsync(ExpertEvaluateRequest req, CancellationToken ct = default)
    {
        var profiles = await _db.Profiles.AsNoTracking().OrderBy(p => p.Code).ToListAsync(ct);
        var rules = await _db.Rules.AsNoTracking().ToDictionaryAsync(r => r.RuleCode, StringComparer.OrdinalIgnoreCase, ct);
        var articles = await _db.BalanceArticles.AsNoTracking().OrderBy(a => a.SortOrder).ToListAsync(ct);
        var catalog = await _db.FurnaceCatalog.AsNoTracking().OrderBy(c => c.Code).ToListAsync(ct);
        var questions = await _db.Questions.AsNoTracking().ToListAsync(ct);

        var furnaceKey = NormalizeFurnaceKey(req.FurnaceKey);
        var excelClassIndex = furnaceKey switch
        {
            "chamber" => 1,
            "conveyor" => 2,
            "electric" => 3,
            "drum" => 4,
            _ => 1
        };
        var calcType = furnaceKey switch
        {
            "conveyor" => 1,
            "chamber" => 2,
            "electric" => 3,
            "drum" => 4,
            _ => 2
        };
        var calcRoute = furnaceKey switch
        {
            "conveyor" => "/conveyor-furnace",
            "chamber" => "/chamber-furnace",
            "electric" => "/electric-furnace",
            "drum" => "/drum-dryer",
            _ => "/chamber-furnace"
        };
        var furnaceTypeName = furnaceKey switch
        {
            "chamber" => "Камерная печь",
            "conveyor" => "Конвейерная печь",
            "electric" => "Электрическая печь",
            "drum" => "Сушильный барабан",
            _ => "Камерная печь"
        };

        var level2Ans = NormalizeYesNo(req.Level2Answer);
        var level3Ans = NormalizeYesNo(req.Level3Answer);
        var energyCarrier = string.IsNullOrWhiteSpace(req.EnergyCarrier) ? "Природный газ" : req.EnergyCarrier.Trim();
        var isIndirectElectricOrSteam =
            energyCarrier.Equals("Электрообогрев", StringComparison.OrdinalIgnoreCase) ||
            energyCarrier.Equals("Парокалориферный нагрев", StringComparison.OrdinalIgnoreCase);
        var isHotFlueGas = energyCarrier.Equals("Горячие отходящие газы", StringComparison.OrdinalIgnoreCase);
        var isMazut = energyCarrier.StartsWith("Мазут", StringComparison.OrdinalIgnoreCase);

        // Уровень 1 -> Узел 10..40; Уровень 2 -> Узел 11..42
        var node1Code = (excelClassIndex * 10).ToString(CultureInfo.InvariantCulture);
        var node2Code = excelClassIndex switch
        {
            1 => isIndirectElectricOrSteam ? "12" : "11",
            2 => (isHotFlueGas || energyCarrier.Equals("Парокалориферный нагрев", StringComparison.OrdinalIgnoreCase)) ? "22" : "21",
            3 => isHotFlueGas ? "32" : "31",
            4 => isHotFlueGas ? "42" : "41",
            _ => "11"
        };

        // Уровень 3 -> Узел 51..84 (соответствует формуле Вывод!C72)
        int node2Int = int.Parse(node2Code, CultureInfo.InvariantCulture);
        int node3Int = excelClassIndex switch
        {
            1 => 50 + (node2Int - 11) * 2 + (level2Ans == "Да" ? 2 : 1),
            2 => 60 + (node2Int - 21) * 2 + (level2Ans == "Да" ? 1 : 2),
            3 => 70 + (node2Int - 31) * 2 + (level2Ans == "Да" ? 1 : 2),
            4 => 80 + (node2Int - 41) * 2 + (level2Ans == "Да" ? 1 : 2),
            _ => 52
        };
        var node3Code = node3Int.ToString(CultureInfo.InvariantCulture);

        // Выбор базового профиля из таблицы БД по (FurnaceKey, Node2Code, Level2Answer, Level3Answer)
        var profile = MatchProfile(profiles, furnaceKey, node2Code, level2Ans, level3Ans);
        var profileCode = profile.Code;

        var level4Node = (130 + excelClassIndex).ToString(CultureInfo.InvariantCulture);
        var level5Node = (140 + excelClassIndex).ToString(CultureInfo.InvariantCulture);
        var graphRouteText = $"Узел 0 → Узел {node1Code} → Узел {node2Code} → Узел {node3Code} → Профиль {profileCode} → Узлы {level4Node}..{level5Node} → Узлы 900–904 → Узел 999";

        var tare = string.IsNullOrWhiteSpace(req.TareAndLining) ? ExpertSeedData.TareOptions[0] : req.TareAndLining;
        var feedstock = string.IsNullOrWhiteSpace(req.FeedstockState) ? ExpertSeedData.FeedstockOptions[0] : req.FeedstockState;
        var isNoTare = tare.StartsWith("Бестарная", StringComparison.OrdinalIgnoreCase);
        var isHeavyBrick = tare.StartsWith("Тяжёлая", StringComparison.OrdinalIgnoreCase);
        var isHotFeedstock = feedstock.StartsWith("Горячий полуфабрикат", StringComparison.OrdinalIgnoreCase);
        var isFrozenFeedstock = feedstock.StartsWith("Мёрзлое сырьё", StringComparison.OrdinalIgnoreCase);

        // Синтез уравнений Qприх и Qрасх
        var incomingEq = profile.IncomingEquation;
        if (isMazut && IsRuleEnabled(rules, "P24"))
            incomingEq += " + Q_форс (пар распыла)";
        incomingEq += isHotFeedstock ? " + Q_м.вх (тепло горячего сырья)" : " + Q_м.вх";

        var outgoingEq = profile.OutgoingEquation;
        if (isFrozenFeedstock)
            outgoingEq += " + Q_лед (плавление льда r=334 кДж/кг)";
        if (isNoTare)
            outgoingEq += " [при Q_транс = Q5п.р = 0]";

        // Параметрическая верификация (Узлы 900–904, правила D01–D06 с живыми порогами из БД)
        var checks = EvaluateVerificationRules(req, rules, isIndirectElectricOrSteam);
        var hasError = checks.Any(c => c.Status == "ERROR");
        var hasWarning = checks.Any(c => c.Status == "WARNING");
        var verificationStatus = hasError ? "ERROR" : hasWarning ? "WARNING" : "OK";
        var verificationSummary = checks.FirstOrDefault(c => c.Status == "ERROR")?.Message
            ?? checks.FirstOrDefault(c => c.Status == "WARNING")?.Message
            ?? "Соответствует технологическим нормам (Узлы 900–904 полностью верифицированы)";

        // Сработавшие правила БЗ
        var triggeredRules = CollectTriggeredRules(
            excelClassIndex, node2Code, node3Code, profileCode,
            isIndirectElectricOrSteam, isMazut, isNoTare, isHotFeedstock, isFrozenFeedstock,
            req, rules, checks);

        // Динамическая матрица 15 статей
        var articleMatrix = BuildArticleMatrix(
            articles, profile, excelClassIndex, energyCarrier, isIndirectElectricOrSteam,
            isNoTare, isHeavyBrick, isHotFeedstock, isFrozenFeedstock, req, rules);

        // Активные дуги графа F01–F42
        var activeEdges = BuildActiveEdges(
            excelClassIndex, node2Code, node3Code, level2Ans, checks, verificationStatus);

        // 10-шаговый журнал логического вывода
        var trace = BuildInferenceTrace(
            req, furnaceKey, furnaceTypeName, energyCarrier, excelClassIndex,
            node1Code, node2Code, node3Code, profile, level4Node, level5Node,
            tare, feedstock, incomingEq, outgoingEq, checks, verificationStatus, verificationSummary, questions);

        // Объяснение (листы «Объяснение» + БЗ)
        var explanation = BuildExplanation(
            req, profileCode, excelClassIndex, energyCarrier, isIndirectElectricOrSteam,
            tare, feedstock, isNoTare, isFrozenFeedstock);

        // Каталог из 16 агрегатов
        var catalogMatches = BuildCatalogMatches(catalog, profileCode, furnaceKey, furnaceTypeName);

        // Подготовка предзаполнения для калькулятора
        var prefill = BuildCalculatorPrefill(req, calcType, calcRoute, profile);

        return new ExpertEvaluateResponse
        {
            UnitName = string.IsNullOrWhiteSpace(req.UnitName) ? $"Установка ({furnaceTypeName})" : req.UnitName.Trim(),
            FurnaceKey = furnaceKey,
            FurnaceTypeName = furnaceTypeName,
            CalculationType = calcType,
            CalculatorRoute = calcRoute,
            ResolvedProfileCode = profileCode,
            ResolvedProfileName = $"Профиль {profileCode}: {profile.Name}",
            Node1Code = node1Code,
            Node2Code = node2Code,
            Node3Code = node3Code,
            Level4NodeCode = level4Node,
            Level5NodeCode = level5Node,
            GraphRouteText = graphRouteText,
            SynthesizedIncomingEquation = incomingEq,
            SynthesizedOutgoingEquation = outgoingEq,
            EfficiencyFormula = $"{profile.EfficiencyFormula}  |  q_исп = ∑Q / G_вод [кДж/кг влаги]",
            PhysicalJustification = $"{profile.PhysicalJustification} | Уровень 4 (тара): {tare}. Уровень 5 (вход сырья): {feedstock}.",
            VerificationStatus = verificationStatus,
            VerificationSummary = verificationSummary,
            VerificationChecks = checks,
            ArticleMatrix = articleMatrix,
            InferenceTrace = trace,
            CatalogMatches = catalogMatches,
            ActiveEdgeCodes = activeEdges,
            TriggeredRuleCodes = triggeredRules,
            Explanation = explanation,
            CalculatorPrefill = prefill
        };
    }

    private static ExpertProfileEntity MatchProfile(
        List<ExpertProfileEntity> profiles,
        string furnaceKey,
        string node2Code,
        string level2Ans,
        string level3Ans)
    {
        // Для узлов с фиксированным режимом (12, 22, 32, 42) в некоторых ветках в Excel Профиль определяется преимущественно по Level3
        var exact = profiles.FirstOrDefault(p =>
            p.FurnaceKey.Equals(furnaceKey, StringComparison.OrdinalIgnoreCase) &&
            p.Node2Code == node2Code &&
            p.Level2Answer.Equals(level2Ans, StringComparison.OrdinalIgnoreCase) &&
            p.Level3Answer.Equals(level3Ans, StringComparison.OrdinalIgnoreCase));

        if (exact is not null) return exact;

        var byNode2AndL3 = profiles.FirstOrDefault(p =>
            p.FurnaceKey.Equals(furnaceKey, StringComparison.OrdinalIgnoreCase) &&
            p.Node2Code == node2Code &&
            p.Level3Answer.Equals(level3Ans, StringComparison.OrdinalIgnoreCase));

        if (byNode2AndL3 is not null) return byNode2AndL3;

        var byNode2 = profiles.FirstOrDefault(p =>
            p.FurnaceKey.Equals(furnaceKey, StringComparison.OrdinalIgnoreCase) &&
            p.Node2Code == node2Code);

        return byNode2 ?? profiles.First(p => p.FurnaceKey.Equals(furnaceKey, StringComparison.OrdinalIgnoreCase));
    }

    private static List<VerificationCheckDto> EvaluateVerificationRules(
        ExpertEvaluateRequest req,
        Dictionary<string, ExpertRuleEntity> rules,
        bool isIndirectElectricOrSteam)
    {
        var checks = new List<VerificationCheckDto>();

        // D01 (Узел 900): W1нач > W2кон и 0 < W1 < 100, 0 <= W2 < 100
        var d01Enabled = IsRuleEnabled(rules, "D01");
        bool d01Valid = !d01Enabled || (req.W1Start > 0 && req.W1Start < 100 && req.W2End >= 0 && req.W2End < 100 && req.W1Start > req.W2End);
        string d01Msg = d01Valid
            ? "Положительный потенциал влагоудаления подтверждён (W1нач > W2кон)"
            : req.W1Start <= req.W2End
                ? "ОШИБКА [D01, Узел 900]: W1нач <= W2кон (процесс сушки термодинамически невозможен)"
                : "ОШИБКА [D01, Узел 900]: влажность вне диапазона 0..100%";
        checks.Add(new VerificationCheckDto
        {
            RuleCode = "D01",
            NodeCode = "900",
            Status = d01Valid ? "OK" : "ERROR",
            Message = d01Msg,
            ObservedValue = $"W1={req.W1Start:0.##}%, W2={req.W2End:0.##}%"
        });

        // D02 (Узел 901): t2 > threshold (100 °C)
        var d02Rule = rules.GetValueOrDefault("D02");
        var t2Threshold = d02Rule?.ThresholdValue ?? 100.0;
        var d02Enabled = d02Rule?.IsEnabled ?? true;
        bool d02Valid = !d02Enabled || req.T2Exhaust > t2Threshold;
        checks.Add(new VerificationCheckDto
        {
            RuleCode = "D02",
            NodeCode = "901",
            Status = d02Valid ? "OK" : MapSeverity(d02Rule?.Severity, "WARNING"),
            Message = d02Valid
                ? $"Температура уходящих газов t2 > {t2Threshold:0.##} °C (защита от конденсации)"
                : $"ПРЕДУПРЕЖДЕНИЕ [D02, Узел 901]: t2 <= {t2Threshold:0.##} °C (риск конденсации паров влаги)",
            ObservedValue = $"t2={req.T2Exhaust:0.##} °C",
            ThresholdValue = t2Threshold
        });

        // D03 (Узел 902): alpha >= threshold (1.05) для топливных печей
        var d03Rule = rules.GetValueOrDefault("D03");
        var alphaThreshold = d03Rule?.ThresholdValue ?? 1.05;
        var d03Enabled = d03Rule?.IsEnabled ?? true;
        bool d03Valid = !d03Enabled || isIndirectElectricOrSteam || req.Alpha >= alphaThreshold;
        checks.Add(new VerificationCheckDto
        {
            RuleCode = "D03",
            NodeCode = "902",
            Status = d03Valid ? "OK" : MapSeverity(d03Rule?.Severity, "WARNING"),
            Message = isIndirectElectricOrSteam
                ? "Для косвенного/электронагрева сжигание топлива отсутствует"
                : d03Valid
                    ? $"Коэффициент избытка воздуха α >= {alphaThreshold:0.##} обеспечивает полноту горения"
                    : $"ПРЕДУПРЕЖДЕНИЕ [D03, Узел 902]: α < {alphaThreshold:0.##} (дефицит окислителя, рост хим. недожога Q3)",
            ObservedValue = $"α={req.Alpha:0.##}",
            ThresholdValue = alphaThreshold
        });

        // D04 (Узел 903): deltaAlpha < threshold (0.85) — не применяется к электропечам / косвенному нагреву
        var d04Rule = rules.GetValueOrDefault("D04");
        var deltaThreshold = d04Rule?.ThresholdValue ?? 0.85;
        var d04Enabled = d04Rule?.IsEnabled ?? true;
        bool d04Valid = !d04Enabled || isIndirectElectricOrSteam || req.DeltaAlpha < deltaThreshold;
        checks.Add(new VerificationCheckDto
        {
            RuleCode = "D04",
            NodeCode = "903",
            Status = d04Valid ? "OK" : MapSeverity(d04Rule?.Severity, "ERROR"),
            Message = isIndirectElectricOrSteam
                ? "Для косвенного/электронагрева контроль срыва факела не требуется"
                : d04Valid
                    ? $"Доля рециркуляции Δα < {deltaThreshold:0.##} (устойчивое горение факела)"
                    : $"ОШИБКА [D04, Узел 903]: доля рециркуляции Δα >= {deltaThreshold:0.##} (срыв факела в топке)",
            ObservedValue = $"Δα={req.DeltaAlpha:0.##}",
            ThresholdValue = deltaThreshold
        });

        // D05 (Узел 904): согласование tм.нач и режима «Мёрзлое сырьё»
        var d05Rule = rules.GetValueOrDefault("D05");
        var iceThreshold = d05Rule?.ThresholdValue ?? 0.0;
        var d05Enabled = d05Rule?.IsEnabled ?? true;
        var isFrozen = req.FeedstockState.StartsWith("Мёрзлое сырьё", StringComparison.OrdinalIgnoreCase);
        bool d05Mismatch = d05Enabled && ((isFrozen && req.MaterialTempStart >= iceThreshold) || (!isFrozen && req.MaterialTempStart < iceThreshold));
        checks.Add(new VerificationCheckDto
        {
            RuleCode = "D05",
            NodeCode = "904",
            Status = !d05Mismatch ? "OK" : MapSeverity(d05Rule?.Severity, "WARNING"),
            Message = !d05Mismatch
                ? "Начальная температура сырья согласована с фазовым состоянием влаги"
                : isFrozen
                    ? $"ПРЕДУПРЕЖДЕНИЕ [D05, Узел 904]: выбрано мёрзлое сырьё, но задана tм.нач >= {iceThreshold:0.##} °C"
                    : $"ПРЕДУПРЕЖДЕНИЕ [D05, Узел 904]: tм.нач < {iceThreshold:0.##} °C — выберите «Мёрзлое сырьё» на Уровне 5 для учёта Q_лед",
            ObservedValue = $"tм.нач={req.MaterialTempStart:0.##} °C",
            ThresholdValue = iceThreshold
        });

        return checks;
    }

    private static List<ArticleMatrixItemDto> BuildArticleMatrix(
        List<ExpertBalanceArticleEntity> articles,
        ExpertProfileEntity profile,
        int excelClassIndex,
        string energyCarrier,
        bool isIndirectElectricOrSteam,
        bool isNoTare,
        bool isHeavyBrick,
        bool isHotFeedstock,
        bool isFrozenFeedstock,
        ExpertEvaluateRequest req,
        Dictionary<string, ExpertRuleEntity> rules)
    {
        var baseActive = ParseJsonList(profile.ActiveArticleCodesJson).ToHashSet(StringComparer.OrdinalIgnoreCase);

        // Учёт энергоносителя (правило P23)
        if (isIndirectElectricOrSteam && IsRuleEnabled(rules, "P23"))
        {
            baseActive.Remove("Qxh");
            baseActive.Remove("Q2");
            baseActive.Add("Q_el_kal");
        }

        // Уровень 3: Рекуператор P25
        bool hasRecup = profile.Code is 105 or 107 or 109 or 111 or 113 or 115 or 117 or 123;
        if (hasRecup && IsRuleEnabled(rules, "P25"))
            baseActive.Add("Q_v_rek");

        // Уровень 4: Тара/кладка P26-P27
        if (isNoTare && IsRuleEnabled(rules, "P27"))
            baseActive.Remove("Q5_pr");
        else if (IsRuleEnabled(rules, "P26"))
            baseActive.Add("Q5_pr");

        if (isHeavyBrick || excelClassIndex == 1)
            baseActive.Add("Q6");

        // Уровень 5: Плавление льда P29
        var p29Threshold = rules.GetValueOrDefault("P29")?.ThresholdValue ?? 0.0;
        if ((isFrozenFeedstock || req.MaterialTempStart < p29Threshold) && IsRuleEnabled(rules, "P29"))
            baseActive.Add("Q_ice");
        else
            baseActive.Remove("Q_ice");

        // Дефицит воздуха D03 -> Q3
        var d03Threshold = rules.GetValueOrDefault("D03")?.ThresholdValue ?? 1.05;
        bool lowAlphaQ3 = !isIndirectElectricOrSteam && IsRuleEnabled(rules, "D03") && req.Alpha < d03Threshold;
        if (lowAlphaQ3)
            baseActive.Add("Q3");

        var list = new List<ArticleMatrixItemDto>(articles.Count);
        foreach (var art in articles)
        {
            bool included = baseActive.Contains(art.Code);
            string statusLabel = included ? "ВКЛЮЧЕНА В РАСЧЁТ" : "ИСКЛЮЧЕНА (= 0)";
            string reason = $"Правило {art.DefaultRuleRef}";

            switch (art.Code)
            {
                case "Qxh":
                    reason = included
                        ? "Правило P22: основная приходная статья топливных печей"
                        : "Правило P23: без сжигания топлива";
                    break;

                case "Q_v_rek":
                    if (hasRecup)
                    {
                        statusLabel = "ВКЛЮЧЕНА (с Q_в.рек)";
                        reason = "Правило P25 (Уровень 3 = Да): активен рекуператор воздуха";
                    }
                    else if (!included)
                    {
                        statusLabel = "ИСКЛЮЧЕНА (= 0)";
                        reason = "Электрообогрев без рекуператора";
                    }
                    else
                    {
                        statusLabel = "ВКЛЮЧЕНА (базовая Q_в)";
                        reason = "Учитывается энтальпия холодного воздуха при tвозд";
                    }
                    break;

                case "Q_rec":
                    reason = included
                        ? "Правила P06, P10 (Уровень 2 = Да): активна рециркуляция газов"
                        : "Контур рециркуляции дымовых газов отсутствует (Хр = 0)";
                    break;

                case "Q_el_kal":
                    reason = included
                        ? "Правило P23: электро- или парокалориферный подвод тепла"
                        : "Топливный / газовый обогрев камеры";
                    break;

                case "Q_m_vx":
                    statusLabel = isHotFeedstock ? "ВКЛЮЧЕНА (повышенная)" : "БАЗОВАЯ (при tм.нач)";
                    reason = isHotFeedstock
                        ? "Правило P28 (Уровень 5): поступление горячего полуфабриката"
                        : $"Сырьё поступает при цеховой температуре tм.нач = {req.MaterialTempStart:0.##} °C";
                    break;

                case "Q1":
                    reason = "Правила P20, P21: целевая полезная статья сушки для всех 24 профилей (100–123)";
                    break;

                case "Q_ice":
                    reason = included
                        ? "Правило P29 (Уровень 5 / tм.нач < 0 °C): плавление льда в сырье"
                        : "Сырьё не мёрзлое (tм.нач >= 0 °C, лёд отсутствует)";
                    break;

                case "Q2":
                    reason = included
                        ? $"Правило P24: унос физического тепла уходящими газами при t2 = {req.T2Exhaust:0.##} °C"
                        : "Дымовые газы сгорания топлива отсутствуют";
                    break;

                case "Q2_vent":
                    reason = included
                        ? "Правила P07, P11: конвективный влагоотвод вытяжкой"
                        : "В топливных печах учтена в Q2; в профилях 116–117 замкнутый контур";
                    break;

                case "Q3":
                    reason = profile.Code is 101 or 103 or 119 or 121
                        ? "Правило P30 (Уровень 3 = Да): нормативный недожог в выносной топке"
                        : lowAlphaQ3
                            ? $"Правило D03: включена из-за α = {req.Alpha:0.##} < {d03Threshold:0.##}"
                            : $"Полное сгорание топлива при α >= {d03Threshold:0.##}";
                    break;

                case "Q5_top":
                    reason = included
                        ? "Правило P30 (Уровень 3 = Да): печь оборудована выносной топкой"
                        : "Выносная топка отсутствует (встроенные горелки / ТЭНы)";
                    break;

                case "Q5_trp":
                    reason = "Правило P20: теплопередача через футеровку в цех присутствует во всех профилях (100–123)";
                    break;

                case "Q5_pr":
                    reason = included
                        ? $"Правило P26 (Уровень 4): учёт тепла тары/ленты («{req.TareAndLining}»)"
                        : "Правило P27 (Уровень 4): бестарная сушка (тара отсутствует)";
                    break;

                case "Q6":
                    reason = excelClassIndex == 1
                        ? "Правило P01: периодический садочный цикл камерной печи"
                        : included
                            ? "Учтена теплоёмкость массивной кирпичной кладки"
                            : "Правило P02: непрерывный стационарный режим (Q6 = 0)";
                    break;

                case "Q5_spec":
                    if (included)
                    {
                        if (profile.Code is 106 or 107)
                        {
                            statusLabel = "ВКЛЮЧЕНА: Q_изл";
                            reason = "Правило P08: открытые торцевые окна";
                        }
                        else if (profile.Code is 114 or 115 or 117 or 122)
                        {
                            statusLabel = "ВКЛЮЧЕНА: Q_охл";
                            reason = "Правила P12, P16: водяное охлаждение узлов";
                        }
                        else if (profile.Code is 118 or 119)
                        {
                            statusLabel = "ВКЛЮЧЕНА: Q_прис+Q_пыл";
                            reason = "Правило P14: пылеунос в циклоны и присосы";
                        }
                        else if (profile.Code == 123)
                        {
                            statusLabel = "ВКЛЮЧЕНА: Q_охл+Q_пыл";
                            reason = "Правила P16, P30: водяное охлаждение опор и пылеунос в циклоны";
                        }
                    }
                    else
                    {
                        reason = "Специфические потери отсутствуют в данном профиле";
                    }
                    break;
            }

            list.Add(new ArticleMatrixItemDto
            {
                Code = art.Code,
                SortOrder = art.SortOrder,
                IndexLabel = art.IndexLabel,
                Category = art.Category,
                NameAndPhysics = art.NameAndPhysics,
                IsIncluded = included,
                StatusLabel = statusLabel,
                RuleReason = reason
            });
        }

        return list;
    }

    private static List<string> CollectTriggeredRules(
        int excelClassIndex,
        string node2Code,
        string node3Code,
        int profileCode,
        bool isIndirectElectricOrSteam,
        bool isMazut,
        bool isNoTare,
        bool isHotFeedstock,
        bool isFrozenFeedstock,
        ExpertEvaluateRequest req,
        Dictionary<string, ExpertRuleEntity> rules,
        List<VerificationCheckDto> checks)
    {
        var fired = new List<string> { $"P0{excelClassIndex}" };

        if (node3Code == "51") fired.Add("P05");
        if (node3Code == "52") fired.Add("P06");
        if (profileCode is 102 or 105) fired.Add("P07");
        if (node3Code == "61") fired.Add("P08");
        if (node3Code == "62") fired.Add("P09");
        if (profileCode is 110 or 111) fired.Add("P10");
        if (profileCode is 112 or 113) fired.Add("P11");
        if (profileCode is 114 or 115) fired.Add("P12");
        if (profileCode is 116 or 117) fired.Add("P13");
        if (profileCode is 118 or 119) fired.Add("P14");
        if (profileCode is 120 or 121) fired.Add("P15");
        if (profileCode is 122 or 123) fired.Add("P16");

        fired.Add("P20");
        if (req.T2Exhaust > 100) fired.Add("P21");
        fired.Add(isIndirectElectricOrSteam ? "P23" : "P22");
        if (isMazut) fired.Add("P24");
        if (profileCode is 105 or 107 or 109 or 111 or 113 or 115 or 117 or 123) fired.Add("P25");
        fired.Add(isNoTare ? "P27" : "P26");
        if (isHotFeedstock) fired.Add("P28");
        if (isFrozenFeedstock || req.MaterialTempStart < 0) fired.Add("P29");
        if (profileCode is 101 or 103 or 111 or 119 or 121 or 123) fired.Add("P30");

        foreach (var c in checks.Where(x => x.Status != "OK"))
            fired.Add(c.RuleCode);

        if (checks.All(x => x.Status == "OK"))
            fired.Add("D06");

        return fired.Distinct().Where(code => rules.ContainsKey(code)).ToList();
    }

    private static List<string> BuildActiveEdges(
        int excelClassIndex,
        string node2Code,
        string node3Code,
        string level2Ans,
        List<VerificationCheckDto> checks,
        string verificationStatus)
    {
        var active = new List<string> { $"F0{excelClassIndex}" };

        string edgeLevel1 = node2Code switch
        {
            "11" => "F05",
            "12" => "F06",
            "21" => "F07",
            "22" => "F08",
            "31" => "F09",
            "32" => "F10",
            "41" => "F11",
            "42" => "F12",
            _ => "F05"
        };
        active.Add(edgeLevel1);

        string edgeLevel2 = node3Code switch
        {
            "51" => "F13",
            "52" => "F14",
            "53" or "54" => "F15",
            "61" => "F16",
            "62" => "F17",
            "63" or "64" => "F18",
            "71" => "F19",
            "72" => "F20",
            "73" or "74" => "F21",
            "81" => "F22",
            "82" => "F23",
            "83" or "84" => "F24",
            _ => "F14"
        };
        active.Add(edgeLevel2);

        string edgeLevel3 = node2Code switch
        {
            "11" => level2Ans == "Да" ? "F26" : "F25",
            "12" => "F27",
            "21" => level2Ans == "Да" ? "F28" : "F29",
            "22" => "F30",
            "31" => "F31",
            "32" => "F32",
            "41" => level2Ans == "Да" ? "F33" : "F34",
            "42" => "F35",
            _ => "F26"
        };
        active.Add(edgeLevel3);

        active.Add("F36");
        active.Add("F37");
        if (checks.All(c => c.RuleCode != "D01" || c.Status == "OK")) active.Add("F38");
        if (checks.All(c => c.RuleCode != "D02" || c.Status == "OK")) active.Add("F39");
        if (checks.All(c => c.RuleCode != "D03" || c.Status == "OK")) active.Add("F40");
        if (checks.All(c => c.RuleCode != "D04" || c.Status == "OK")) active.Add("F41");
        if (verificationStatus != "ERROR") active.Add("F42");

        return active;
    }

    private static List<InferenceStepDto> BuildInferenceTrace(
        ExpertEvaluateRequest req,
        string furnaceKey,
        string furnaceTypeName,
        string energyCarrier,
        int excelClassIndex,
        string node1Code,
        string node2Code,
        string node3Code,
        ExpertProfileEntity profile,
        string level4Node,
        string level5Node,
        string tare,
        string feedstock,
        string incomingEq,
        string outgoingEq,
        List<VerificationCheckDto> checks,
        string verificationStatus,
        string verificationSummary,
        List<ExpertQuestionEntity> questions)
    {
        var qL2 = questions.FirstOrDefault(q => q.Level == 2 && q.Node2Filter == node2Code)?.QuestionText
                  ?? "Уточнение аэродинамической схемы и циркуляции (Уровень 2)";
        var qL3 = questions.FirstOrDefault(q => q.Level == 3 && q.FurnaceKey == furnaceKey && (q.Node2Filter == null || q.Node2Filter == node2Code))?.QuestionText
                  ?? "Уточнение топочного устройства и рекуперации (Уровень 3)";

        bool wAndT2Ok = checks.Where(c => c.RuleCode is "D01" or "D02").All(c => c.Status == "OK");
        bool combatOk = checks.Where(c => c.RuleCode is "D03" or "D04" or "D05").All(c => c.Status == "OK");

        return
        [
            new()
            {
                Step = 1, FromNode = "0", ToNode = node1Code,
                Title = "[Уровень 0] Выбор класса сушильного агрегата",
                AnswerValue = furnaceTypeName,
                RuleCode = $"P0{excelClassIndex}",
                Justification = $"Переход в подграф «{furnaceTypeName}» (узел {node1Code}): фиксация периодического или непрерывного цикла"
            },
            new()
            {
                Step = 2, FromNode = node1Code, ToNode = node2Code,
                Title = "[Уровень 1] Выбор первичного энергоносителя и схемы нагрева",
                AnswerValue = energyCarrier,
                RuleCode = "P05–P16, P22–P24",
                Justification = $"Источник тепла «{energyCarrier}» определил переход в узел аэродинамики {node2Code}"
            },
            new()
            {
                Step = 3, FromNode = node2Code, ToNode = node3Code,
                Title = qL2,
                AnswerValue = NormalizeYesNo(req.Level2Answer),
                RuleCode = "P05–P16",
                Justification = $"Ответ «{NormalizeYesNo(req.Level2Answer)}» на вопрос Уровня 2 перевёл систему в узел конструкции {node3Code}"
            },
            new()
            {
                Step = 4, FromNode = node3Code, ToNode = profile.Code.ToString(CultureInfo.InvariantCulture),
                Title = qL3,
                AnswerValue = NormalizeYesNo(req.Level3Answer),
                RuleCode = "P25, P30",
                Justification = $"Ответ «{NormalizeYesNo(req.Level3Answer)}» на вопрос Уровня 3 синтезировал базовый Профиль {profile.Code} из 24 моделей"
            },
            new()
            {
                Step = 5, FromNode = profile.Code.ToString(CultureInfo.InvariantCulture), ToNode = level4Node,
                Title = "[Уровень 4] Учёт внутрикамерного транспорта и типа футеровки",
                AnswerValue = tare,
                RuleCode = "P26–P27",
                Justification = tare.StartsWith("Бестарная", StringComparison.OrdinalIgnoreCase)
                    ? "Статья нагрева тары Q5п.р (Q_транс) исключена (= 0)"
                    : "Включён учёт затрат тепла на нагрев транспортной тары/ленты Q5п.р (Q_транс)"
            },
            new()
            {
                Step = 6, FromNode = level4Node, ToNode = level5Node,
                Title = "[Уровень 5] Учёт термического состояния сырья на входе",
                AnswerValue = feedstock,
                RuleCode = "P28–P29",
                Justification = feedstock.StartsWith("Мёрзлое", StringComparison.OrdinalIgnoreCase)
                    ? "В расходную часть добавлена статья плавления льда +Q_лед"
                    : feedstock.StartsWith("Горячий", StringComparison.OrdinalIgnoreCase)
                        ? "В приходную часть добавлено физическое тепло горячего полуфабриката +Q_м.вх"
                        : "Сырьё при цеховой температуре без фазовых поправок"
            },
            new()
            {
                Step = 7, FromNode = level5Node, ToNode = "900",
                Title = "Синтез полных уравнений Qприх, Qрасх и КПД η",
                AnswerValue = $"Профиль {profile.Code}",
                RuleCode = "P20–P30",
                Justification = $"Сформированы уравнения: {incomingEq} и {outgoingEq}"
            },
            new()
            {
                Step = 8, FromNode = "900", ToNode = "902",
                Title = "[Узлы 900–901] Верификация влажности W1 > W2 и температуры t2 > 100 °C",
                AnswerValue = $"W: {req.W1Start:0.##}%→{req.W2End:0.##}%; t2={req.T2Exhaust:0.##}°C",
                RuleCode = "D01–D02",
                Justification = wAndT2Ok
                    ? "Условия движущей силы сушки и защиты газоходов от конденсации выполнены"
                    : "ВНИМАНИЕ: нарушение условий влажности или точки росы"
            },
            new()
            {
                Step = 9, FromNode = "902", ToNode = "904",
                Title = "[Узлы 902–903] Верификация коэффициента избытка воздуха α и доли Δα",
                AnswerValue = $"α = {req.Alpha:0.##}; Δα = {req.DeltaAlpha:0.##}; tм.нач = {req.MaterialTempStart:0.##} °C",
                RuleCode = "D03–D05",
                Justification = combatOk
                    ? "Параметры сжигания топлива, рециркуляции и входа сырья в допустимых границах"
                    : "ВНИМАНИЕ: проверьте коэффициент избытка воздуха α, Δα или tм.нач"
            },
            new()
            {
                Step = 10, FromNode = "904", ToNode = "999",
                Title = "[Узел 904 → 999] Финальная готовность вектора из 15 статей для heatbalance.ru",
                AnswerValue = verificationStatus == "OK" ? "ВЕРИФИЦИРОВАНО" : "ЕСТЬ ЗАМЕЧАНИЯ",
                RuleCode = "D06",
                Justification = verificationStatus == "OK"
                    ? "Все 6 уровней опроса и узлы 900–904 пройдены. Спецификация из 15 статей готова для heatbalance.ru"
                    : verificationSummary
            }
        ];
    }

    private static ExplanationDto BuildExplanation(
        ExpertEvaluateRequest req,
        int profileCode,
        int excelClassIndex,
        string energyCarrier,
        bool isIndirectElectricOrSteam,
        string tare,
        string feedstock,
        bool isNoTare,
        bool isFrozenFeedstock)
    {
        var whyUseful = $"Базовые статьи Q_мат, Q_исп, Q_пар включены по правилам P20–P21 (сушка от W1 = {req.W1Start:0.##}% до W2 = {req.W2End:0.##}% при t2 = {req.T2Exhaust:0.##} °C). " +
                        (isFrozenFeedstock || req.MaterialTempStart < 0
                            ? "Дополнительно по правилу P29 включена статья плавления льда +Q_лед (rпл = 334 кДж/кг), так как сырьё мёрзлое."
                            : "Статья плавления льда Q_лед не требуется (tм.нач >= 0 °C).");

        var whyIncoming = (isIndirectElectricOrSteam
                              ? "По правилу P23 включена статья электро-/калориферного нагрева Q_эл (Q_кал). "
                              : "По правилу P22 включены химическая теплота топлива Q_х.т и энтальпия воздуха Q_в. ") +
                          (profileCode is 101 or 104 or 110 or 111
                              ? $"По правилу P06/P10 включён возврат тепла рециркулятом Q_рец (Δα = {req.DeltaAlpha:0.##}). "
                              : "") +
                          (profileCode is 105 or 107 or 109 or 111 or 113 or 115 or 117 or 123
                              ? "По правилу P25 (Уровень 3 = Да) включён возврат тепла из рекуператора Q_в.рек."
                              : "");

        var whyExhaust = profileCode is 116 or 117
            ? "В замкнутом ИК-контуре (профили 116–117) вытяжные и дымовые потери отсутствуют (Q2 = 0, Q_вент = 0)."
            : isIndirectElectricOrSteam
                ? "Включена статья потерь с влажным сбросным воздухом вытяжки Q2вент (Q_вент, правила P07, P11)."
                : $"Включена статья потерь с уходящими дымовыми газами Q2 / Q2' (Q_ух при t2 = {req.T2Exhaust:0.##} °C, правило P24).";

        var whyFirebox = "Статья теплопотерь через стенки, свод и двери Q5т.р.п (Q_окр) включена по правилу P20. " +
                         (profileCode is 101 or 103 or 111 or 119 or 121 or 123
                             ? "По правилу P30 (Уровень 3 = Да) дополнительно включены потери кладкой выносной топки Q5топ и хим. недожог Q3."
                             : "Выносная топка отсутствует (Уровень 3 = Нет), поэтому Q5топ = 0.");

        var whyTransport = (isNoTare
                               ? "По правилу P27 (Уровень 4) тара отсутствует (Q5п.р = 0). "
                               : $"По правилу P26 (Уровень 4: «{tare}») включён расход тепла на нагрев тары/тележки/ленты Q5п.р. ") +
                           (excelClassIndex == 1 ? "Для камерной печи обязательно включена нестационарная аккумуляция кладки Q6 (Q_акк, правило P01). " : "") +
                           (profileCode is 106 or 107 ? "Включено излучение через открытые окна Q_изл (P08). " : "") +
                           (profileCode is 114 or 115 or 117 or 122 or 123 ? "Включено водяное охлаждение узлов Q_охл (P12/P16). " : "") +
                           (profileCode is 118 or 119 or 123 ? "Включены присосы/пылеунос Q_прис, Q_пыл (P14)." : "");

        var whyExclAcc = (excelClassIndex == 1
                             ? "Статья Q6 (Q_акк) АКТИВНА (периодический режим). "
                             : "Статья Q6 (Q_акк) ИСКЛЮЧЕНА (= 0 по правилам P02–P04), так как печь работает в непрерывном стационарном режиме (dT/dτ = 0). ") +
                         (profileCode is 101 or 103 or 111 or 119 or 121 or 123
                             ? "Статья выносной топки Q5топ АКТИВНА."
                             : "Статья потерь выносной топки Q5топ ИСКЛЮЧЕНА (= 0), так как нагрев ведётся встроенными горелками/ТЭНами.");

        var whyExclRec = (profileCode is 101 or 104 or 110 or 111
                             ? "Рециркуляция Q_рец АКТИВНА. "
                             : "Статья рециркуляции Q_рец ИСКЛЮЧЕНА (= 0, возврат дымовых газов не применяется). ") +
                         (profileCode is 105 or 107 or 109 or 111 or 113 or 115 or 117 or 123
                             ? "Рекуперация Q_в.рек АКТИВНА."
                             : "Рекуперативный подогрев воздуха Q_в.рек ИСКЛЮЧЁН (Уровень 3 = Нет).");

        var whyExclSpec = $"Исключены все статьи, не свойственные профилю {profileCode}: " +
                          (profileCode is 106 or 107 ? "" : "лучистые потери через открытые окна Q_изл = 0 (проёмы закрыты); ") +
                          (profileCode is 114 or 115 or 117 or 122 or 123 ? "" : "водоохлаждение Q_охл = 0; ") +
                          (profileCode is 118 or 119 or 123 ? "" : "пылеунос и присосы Q_пыл = Q_прис = 0; ") +
                          (isFrozenFeedstock || req.MaterialTempStart < 0 ? "" : "плавление льда Q_лед = 0.");

        return new ExplanationDto
        {
            WhyIncludedUseful = whyUseful,
            WhyIncludedIncoming = whyIncoming,
            WhyExhaustOrVent = whyExhaust,
            WhyFireboxAndWalls = whyFirebox,
            WhyTransportAndSpecial = whyTransport,
            WhyExcludedAccumulationAndFirebox = whyExclAcc,
            WhyExcludedRecircAndRecup = whyExclRec,
            WhyExcludedSpecial = whyExclSpec
        };
    }

    private static List<CatalogMatchDto> BuildCatalogMatches(
        List<ExpertFurnaceCatalogEntity> catalog,
        int profileCode,
        string furnaceKey,
        string selectedFurnaceName)
    {
        var profileToken = $"|{profileCode}|";
        return catalog
            .Select(c =>
            {
                bool exact = c.ProfileCodesCsv.Contains(profileToken, StringComparison.Ordinal);
                bool sameClass = c.FurnaceKey.Equals(furnaceKey, StringComparison.OrdinalIgnoreCase);

                string status = exact ? "RECOMMENDED" : sameClass ? "COMPATIBLE_CLASS" : "INCOMPATIBLE";
                string statusLabel = exact
                    ? $"РЕКОМЕНДОВАН (Профиль {profileCode})"
                    : sameClass
                        ? "Совместим по классу печи"
                        : "Не соответствует типу";

                string verdict = exact
                    ? $"Полное совпадение модели ({c.ProfileCodesCsv}): {c.FeatureNote}"
                    : sameClass
                        ? $"Совпадает класс («{c.FurnaceTypeName}»), но агрегат рассчитан на профили {c.ProfileCodesCsv} ({c.FeatureNote})"
                        : $"Не подходит: выбран «{selectedFurnaceName}», а агрегат — «{c.FurnaceTypeName}»";

                return new CatalogMatchDto
                {
                    Code = c.Code,
                    BrandName = c.BrandName,
                    FurnaceKey = c.FurnaceKey,
                    FurnaceTypeName = c.FurnaceTypeName,
                    CapacityTph = c.CapacityTph,
                    WorkingTempC = c.WorkingTempC,
                    EnergyCarrier = c.EnergyCarrier,
                    HasRecirculation = c.HasRecirculation,
                    ProfileCodesCsv = c.ProfileCodesCsv,
                    FeatureNote = c.FeatureNote,
                    MatchStatus = status,
                    MatchStatusLabel = statusLabel,
                    ExpertVerdict = verdict
                };
            })
            .OrderBy(x => x.MatchStatus == "RECOMMENDED" ? 0 : x.MatchStatus == "COMPATIBLE_CLASS" ? 1 : 2)
            .ThenBy(x => x.Code)
            .ToList();
    }

    private static CalculatorPrefillDto BuildCalculatorPrefill(
        ExpertEvaluateRequest req,
        int calcType,
        string route,
        ExpertProfileEntity profile)
    {
        var values = new Dictionary<string, object?>
        {
            ["initialMoisture"] = req.W1Start,
            ["finalMoisture"] = req.W2End
        };

        switch (profile.FurnaceKey)
        {
            case "chamber":
                values["initialMaterialTemp"] = req.MaterialTempStart;
                values["airFlowCoefficient"] = req.Alpha;
                values["recirculateTemp"] = req.T2Exhaust;
                values["deltaAlpha"] = req.DeltaAlpha;
                break;

            case "conveyor":
                values["initialTemp"] = req.MaterialTempStart;
                values["airExcessRatio"] = req.Alpha;
                values["exhaustGasTemp"] = req.T2Exhaust;
                break;

            case "electric":
                values["initialTemp"] = req.MaterialTempStart;
                values["outletAirTemp"] = req.T2Exhaust;
                break;

            case "drum":
                values["initialMaterialTemp"] = req.MaterialTempStart;
                values["airFlowCoefficient"] = req.Alpha;
                values["recirculateTemp"] = req.T2Exhaust;
                values["deltaAlpha"] = req.DeltaAlpha;
                break;
        }

        return new CalculatorPrefillDto
        {
            Route = route,
            CalculationType = calcType,
            Name = string.IsNullOrWhiteSpace(req.UnitName) ? profile.Name : req.UnitName.Trim(),
            Comment = $"Создано через Экспертную систему (Профиль {profile.Code}: {profile.Name})",
            InitialValues = values
        };
    }

    private static bool IsRuleEnabled(Dictionary<string, ExpertRuleEntity> rules, string code)
        => !rules.TryGetValue(code, out var rule) || rule.IsEnabled;

    private static string MapSeverity(string? severity, string fallback)
        => string.Equals(severity, "error", StringComparison.OrdinalIgnoreCase)
            ? "ERROR"
            : string.Equals(severity, "warning", StringComparison.OrdinalIgnoreCase)
                ? "WARNING"
                : fallback;

    private static string NormalizeFurnaceKey(string? raw)
    {
        var s = (raw ?? "").Trim().ToLowerInvariant();
        if (s is "chamber" or "камерная печь" or "1") return "chamber";
        if (s is "conveyor" or "конвейерная печь" or "2") return "conveyor";
        if (s is "electric" or "электрическая печь" or "3") return "electric";
        if (s is "drum" or "сушильный барабан" or "4") return "drum";
        return "chamber";
    }

    private static string NormalizeYesNo(string? raw)
        => string.Equals((raw ?? "").Trim(), "Да", StringComparison.OrdinalIgnoreCase) ||
           string.Equals((raw ?? "").Trim(), "Yes", StringComparison.OrdinalIgnoreCase) ||
           string.Equals((raw ?? "").Trim(), "true", StringComparison.OrdinalIgnoreCase)
            ? "Да"
            : "Нет";

    private static List<string> ParseJsonList(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? [];
        }
        catch
        {
            return [];
        }
    }
}
