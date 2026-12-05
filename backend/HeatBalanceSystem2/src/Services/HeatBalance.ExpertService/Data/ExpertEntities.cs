using System.ComponentModel.DataAnnotations;

namespace HeatBalance.ExpertService.Data;

/// <summary>
/// Базовый профиль теплового баланса (24 модели: коды 100–123 из листа «Заключения»).
/// </summary>
public sealed class ExpertProfileEntity
{
    [Key]
    public int Code { get; set; }

    [Required, MaxLength(32)]
    public string FurnaceKey { get; set; } = string.Empty; // chamber | conveyor | electric | drum

    [Required, MaxLength(100)]
    public string FurnaceTypeName { get; set; } = string.Empty;

    public int CalculationType { get; set; } // CalculationType enum (1..4)

    [Required, MaxLength(120)]
    public string EnergyCarrier { get; set; } = string.Empty;

    [Required, MaxLength(16)]
    public string Node2Code { get; set; } = string.Empty; // "11", "12", "21", "22", "31", "32", "41", "42"

    [Required, MaxLength(16)]
    public string Level2Answer { get; set; } = "Нет"; // "Да" | "Нет"

    [Required, MaxLength(16)]
    public string Level3Answer { get; set; } = "Нет"; // "Да" | "Нет"

    [Required, MaxLength(256)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(512)]
    public string IncomingEquation { get; set; } = string.Empty;

    [Required, MaxLength(512)]
    public string OutgoingEquation { get; set; } = string.Empty;

    [MaxLength(256)]
    public string IncomingItemsSummary { get; set; } = string.Empty;

    [MaxLength(256)]
    public string OutgoingItemsSummary { get; set; } = string.Empty;

    [Required, MaxLength(256)]
    public string EfficiencyFormula { get; set; } = string.Empty;

    [Required, MaxLength(2000)]
    public string PhysicalJustification { get; set; } = string.Empty;

    /// <summary>
    /// JSON-массив базовых кодов статей из матрицы 15 статей, активных для профиля.
    /// </summary>
    [Required]
    public string ActiveArticleCodesJson { get; set; } = "[]";
}

/// <summary>
/// Вопрос многоуровневого каталога (28 вопросов, уровни 0–6, лист «Вопросы»).
/// </summary>
public sealed class ExpertQuestionEntity
{
    [Key]
    public int Id { get; set; }

    [Required, MaxLength(32)]
    public string NodeCode { get; set; } = string.Empty;

    public int Level { get; set; }

    [MaxLength(32)]
    public string? FurnaceKey { get; set; }

    [MaxLength(32)]
    public string? Node2Filter { get; set; }

    [Required, MaxLength(512)]
    public string QuestionText { get; set; } = string.Empty;

    [Required, MaxLength(16)]
    public string InputType { get; set; } = "choice"; // choice | yesno | number

    [Required, MaxLength(64)]
    public string AnswerFieldKey { get; set; } = string.Empty;

    [Required]
    public string OptionsJson { get; set; } = "[]";

    [MaxLength(512)]
    public string? HelperText { get; set; }
}

/// <summary>
/// Дуга ориентированного графа состояний (42 дуги F01–F42, лист «Факты(РебраГрафа)»).
/// </summary>
public sealed class ExpertGraphEdgeEntity
{
    [Key, MaxLength(16)]
    public string EdgeCode { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string FromNode { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string ToNode { get; set; } = string.Empty;

    public int Tier { get; set; }

    [Required, MaxLength(256)]
    public string ConditionLabel { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string FactDescription { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string RuleCode { get; set; } = string.Empty;

    [Required]
    public string ConditionJson { get; set; } = "{}";
}

/// <summary>
/// Продукционное правило базы знаний (38 правил: P01–P32, D01–D06, лист «Исходные данные»).
/// </summary>
public sealed class ExpertRuleEntity
{
    [Key, MaxLength(16)]
    public string RuleCode { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string Category { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string RuleKind { get; set; } = "Selection"; // Routing | Selection | Physics | Utilization | Transport | Feedstock | Firebox | Verification

    [Required, MaxLength(512)]
    public string ConditionText { get; set; } = string.Empty;

    [Required, MaxLength(512)]
    public string ConsequentText { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string BalanceImpactText { get; set; } = string.Empty;

    public bool IsEnabled { get; set; } = true;

    /// <summary>
    /// Структурированные пороги и параметры правила (например threshold=100 для D02, 1.05 для D03, 0.85 для D04).
    /// </summary>
    public double? ThresholdValue { get; set; }

    [MaxLength(16)]
    public string? ThresholdOperator { get; set; } // gt | gte | lt | lte

    [MaxLength(64)]
    public string? TargetMetric { get; set; } // w1_vs_w2 | t2 | alpha | deltaAlpha | t_m_nach

    [MaxLength(16)]
    public string Severity { get; set; } = "info"; // info | warning | error

    public string ConditionJson { get; set; } = "{}";
}

/// <summary>
/// Статья теплового баланса из матрицы 15 статей.
/// </summary>
public sealed class ExpertBalanceArticleEntity
{
    [Key, MaxLength(32)]
    public string Code { get; set; } = string.Empty;

    public int SortOrder { get; set; }

    [Required, MaxLength(128)]
    public string IndexLabel { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string Category { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string NameAndPhysics { get; set; } = string.Empty;

    [MaxLength(128)]
    public string DefaultRuleRef { get; set; } = string.Empty;
}

/// <summary>
/// Типовой промышленный сушильный агрегат из каталога (16 моделей A01–A16, лист «Агрегаты»).
/// </summary>
public sealed class ExpertFurnaceCatalogEntity
{
    [Key, MaxLength(16)]
    public string Code { get; set; } = string.Empty;

    [Required, MaxLength(128)]
    public string BrandName { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string FurnaceKey { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string FurnaceTypeName { get; set; } = string.Empty;

    public double CapacityTph { get; set; }

    public double WorkingTempC { get; set; }

    [Required, MaxLength(128)]
    public string EnergyCarrier { get; set; } = string.Empty;

    public bool HasRecirculation { get; set; }

    [Required, MaxLength(128)]
    public string ProfileCodesCsv { get; set; } = string.Empty; // "|101|104|"

    [Required, MaxLength(1000)]
    public string FeatureNote { get; set; } = string.Empty;
}

/// <summary>
/// Сохранённая сессия консультации пользователя.
/// </summary>
public sealed class ExpertConsultationEntity
{
    [Key]
    public Guid Id { get; set; }

    [Required, MaxLength(128)]
    public string UserId { get; set; } = string.Empty;

    [MaxLength(256)]
    public string? UserName { get; set; }

    [Required, MaxLength(256)]
    public string UnitName { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string FurnaceKey { get; set; } = string.Empty;

    public int CalculationType { get; set; }

    public int ResolvedProfileCode { get; set; }

    [MaxLength(256)]
    public string ResolvedProfileName { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string VerificationStatus { get; set; } = "OK"; // OK | WARNING | ERROR

    [Required]
    public string InputsJson { get; set; } = "{}";

    [Required]
    public string ResultSnapshotJson { get; set; } = "{}";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
