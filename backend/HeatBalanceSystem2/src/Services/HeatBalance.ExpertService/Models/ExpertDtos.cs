using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace HeatBalance.ExpertService.Models;

public sealed class ExpertEvaluateRequest
{
    [MaxLength(256)]
    public string UnitName { get; set; } = "Камерная сушильная печь СБК-Рециркул";
    public string FurnaceKey { get; set; } = "chamber"; // chamber | conveyor | electric | drum
    public string EnergyCarrier { get; set; } = "Природный газ";
    public string Level2Answer { get; set; } = "Да"; // Да | Нет
    public string Level3Answer { get; set; } = "Да"; // Да | Нет
    public string TareAndLining { get; set; } = "Тяжёлая тара/тележка + кирпичная кладка";
    public string FeedstockState { get; set; } = "Цеховая температура (0..25 °C)";
    public string? SelectedCatalogCode { get; set; }

    public double W1Start { get; set; } = 8.0;
    public double W2End { get; set; } = 2.0;
    public double T2Exhaust { get; set; } = 230.0;
    public double Alpha { get; set; } = 1.15;
    public double DeltaAlpha { get; set; } = 0.30;
    public double MaterialTempStart { get; set; } = 15.0;
}

public sealed class ExpertEvaluateResponse
{
    public string UnitName { get; set; } = string.Empty;
    public string FurnaceKey { get; set; } = string.Empty;
    public string FurnaceTypeName { get; set; } = string.Empty;
    public int CalculationType { get; set; }
    public string CalculatorRoute { get; set; } = string.Empty;

    public int ResolvedProfileCode { get; set; }
    public string ResolvedProfileName { get; set; } = string.Empty;
    public string Node1Code { get; set; } = string.Empty;
    public string Node2Code { get; set; } = string.Empty;
    public string Node3Code { get; set; } = string.Empty;
    public string Level4NodeCode { get; set; } = string.Empty;
    public string Level5NodeCode { get; set; } = string.Empty;
    public string GraphRouteText { get; set; } = string.Empty;

    public string SynthesizedIncomingEquation { get; set; } = string.Empty;
    public string SynthesizedOutgoingEquation { get; set; } = string.Empty;
    public string EfficiencyFormula { get; set; } = string.Empty;
    public string PhysicalJustification { get; set; } = string.Empty;

    public string VerificationStatus { get; set; } = "OK"; // OK | WARNING | ERROR
    public string VerificationSummary { get; set; } = string.Empty;
    public List<VerificationCheckDto> VerificationChecks { get; set; } = [];

    public List<ArticleMatrixItemDto> ArticleMatrix { get; set; } = [];
    public List<InferenceStepDto> InferenceTrace { get; set; } = [];
    public List<CatalogMatchDto> CatalogMatches { get; set; } = [];
    public List<string> ActiveEdgeCodes { get; set; } = [];
    public List<string> TriggeredRuleCodes { get; set; } = [];

    public ExplanationDto Explanation { get; set; } = new();
    public CalculatorPrefillDto CalculatorPrefill { get; set; } = new();
}

public sealed class VerificationCheckDto
{
    public string RuleCode { get; set; } = string.Empty;
    public string NodeCode { get; set; } = string.Empty;
    public string Status { get; set; } = "OK"; // OK | WARNING | ERROR
    public string Message { get; set; } = string.Empty;
    public string ObservedValue { get; set; } = string.Empty;
    public double? ThresholdValue { get; set; }
}

public sealed class ArticleMatrixItemDto
{
    public string Code { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public string IndexLabel { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string NameAndPhysics { get; set; } = string.Empty;
    public bool IsIncluded { get; set; }
    public string StatusLabel { get; set; } = string.Empty;
    public string RuleReason { get; set; } = string.Empty;
}

public sealed class InferenceStepDto
{
    public int Step { get; set; }
    public string FromNode { get; set; } = string.Empty;
    public string ToNode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string AnswerValue { get; set; } = string.Empty;
    public string RuleCode { get; set; } = string.Empty;
    public string Justification { get; set; } = string.Empty;
}

public sealed class CatalogMatchDto
{
    public string Code { get; set; } = string.Empty;
    public string BrandName { get; set; } = string.Empty;
    public string FurnaceKey { get; set; } = string.Empty;
    public string FurnaceTypeName { get; set; } = string.Empty;
    public double CapacityTph { get; set; }
    public double WorkingTempC { get; set; }
    public string EnergyCarrier { get; set; } = string.Empty;
    public bool HasRecirculation { get; set; }
    public string ProfileCodesCsv { get; set; } = string.Empty;
    public string FeatureNote { get; set; } = string.Empty;
    public string MatchStatus { get; set; } = string.Empty; // RECOMMENDED | COMPATIBLE_CLASS | INCOMPATIBLE
    public string MatchStatusLabel { get; set; } = string.Empty;
    public string ExpertVerdict { get; set; } = string.Empty;
}

public sealed class ExplanationDto
{
    public string WhyIncludedUseful { get; set; } = string.Empty;
    public string WhyIncludedIncoming { get; set; } = string.Empty;
    public string WhyExhaustOrVent { get; set; } = string.Empty;
    public string WhyFireboxAndWalls { get; set; } = string.Empty;
    public string WhyTransportAndSpecial { get; set; } = string.Empty;
    public string WhyExcludedAccumulationAndFirebox { get; set; } = string.Empty;
    public string WhyExcludedRecircAndRecup { get; set; } = string.Empty;
    public string WhyExcludedSpecial { get; set; } = string.Empty;
}

public sealed class CalculatorPrefillDto
{
    public string Route { get; set; } = string.Empty;
    public int CalculationType { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Comment { get; set; } = string.Empty;
    public Dictionary<string, object?> InitialValues { get; set; } = new();
}

public sealed class ExpertMetadataDto
{
    public List<FurnaceOptionDto> FurnaceTypes { get; set; } = [];
    public List<QuestionDto> Questions { get; set; } = [];
    public List<GraphEdgeDto> Edges { get; set; } = [];
    public List<CatalogMatchDto> CatalogUnits { get; set; } = [];
    public List<string> TareAndLiningOptions { get; set; } = [];
    public List<string> FeedstockStateOptions { get; set; } = [];
}

public sealed class FurnaceOptionDto
{
    public string FurnaceKey { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Subtitle { get; set; } = string.Empty;
    public int CalculationType { get; set; }
    public string CalculatorRoute { get; set; } = string.Empty;
    public List<string> EnergyCarriers { get; set; } = [];
}

public sealed class QuestionDto
{
    public int Id { get; set; }
    public string NodeCode { get; set; } = string.Empty;
    public int Level { get; set; }
    public string? FurnaceKey { get; set; }
    public string? Node2Filter { get; set; }
    public string QuestionText { get; set; } = string.Empty;
    public string InputType { get; set; } = "choice";
    public string AnswerFieldKey { get; set; } = string.Empty;
    public List<string> Options { get; set; } = [];
    public string? HelperText { get; set; }
}

public sealed class GraphEdgeDto
{
    public string EdgeCode { get; set; } = string.Empty;
    public string FromNode { get; set; } = string.Empty;
    public string ToNode { get; set; } = string.Empty;
    public int Tier { get; set; }
    public string ConditionLabel { get; set; } = string.Empty;
    public string FactDescription { get; set; } = string.Empty;
    public string RuleCode { get; set; } = string.Empty;
}

public sealed class ConsultationSummaryDto
{
    public Guid Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string? UserName { get; set; }
    public string UnitName { get; set; } = string.Empty;
    public string FurnaceKey { get; set; } = string.Empty;
    public int CalculationType { get; set; }
    public int ResolvedProfileCode { get; set; }
    public string ResolvedProfileName { get; set; } = string.Empty;
    public string VerificationStatus { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class ConsultationDetailDto
{
    public Guid Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string? UserName { get; set; }
    public DateTime CreatedAt { get; set; }
    public ExpertEvaluateRequest Inputs { get; set; } = new();
    public ExpertEvaluateResponse Result { get; set; } = new();
}

public sealed class AdminKnowledgeBaseDto
{
    public List<ProfileAdminDto> Profiles { get; set; } = [];
    public List<RuleAdminDto> Rules { get; set; } = [];
    public List<QuestionDto> Questions { get; set; } = [];
    public List<GraphEdgeDto> Edges { get; set; } = [];
    public List<ArticleAdminDto> Articles { get; set; } = [];
    public List<CatalogUnitAdminDto> Catalog { get; set; } = [];
}

public sealed class ProfileAdminDto
{
    public int Code { get; set; }
    public string FurnaceKey { get; set; } = string.Empty;
    public string FurnaceTypeName { get; set; } = string.Empty;
    public int CalculationType { get; set; }
    public string EnergyCarrier { get; set; } = string.Empty;
    public string Node2Code { get; set; } = string.Empty;
    public string Level2Answer { get; set; } = "Нет";
    public string Level3Answer { get; set; } = "Нет";
    public string Name { get; set; } = string.Empty;
    public string IncomingEquation { get; set; } = string.Empty;
    public string OutgoingEquation { get; set; } = string.Empty;
    public string IncomingItemsSummary { get; set; } = string.Empty;
    public string OutgoingItemsSummary { get; set; } = string.Empty;
    public string EfficiencyFormula { get; set; } = string.Empty;
    public string PhysicalJustification { get; set; } = string.Empty;
    public List<string> ActiveArticleCodes { get; set; } = [];
}

public sealed class RuleAdminDto
{
    public string RuleCode { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string RuleKind { get; set; } = string.Empty;
    public string ConditionText { get; set; } = string.Empty;
    public string ConsequentText { get; set; } = string.Empty;
    public string BalanceImpactText { get; set; } = string.Empty;
    public bool IsEnabled { get; set; }
    public double? ThresholdValue { get; set; }
    public string? ThresholdOperator { get; set; }
    public string? TargetMetric { get; set; }
    public string Severity { get; set; } = "info";
}

public sealed class ArticleAdminDto
{
    public string Code { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public string IndexLabel { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string NameAndPhysics { get; set; } = string.Empty;
    public string DefaultRuleRef { get; set; } = string.Empty;
}

public sealed class CatalogUnitAdminDto
{
    public string Code { get; set; } = string.Empty;
    public string BrandName { get; set; } = string.Empty;
    public string FurnaceKey { get; set; } = string.Empty;
    public string FurnaceTypeName { get; set; } = string.Empty;
    public double CapacityTph { get; set; }
    public double WorkingTempC { get; set; }
    public string EnergyCarrier { get; set; } = string.Empty;
    public bool HasRecirculation { get; set; }
    public string ProfileCodesCsv { get; set; } = string.Empty;
    public string FeatureNote { get; set; } = string.Empty;
}
