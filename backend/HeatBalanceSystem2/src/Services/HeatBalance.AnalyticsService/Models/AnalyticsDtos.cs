namespace HeatBalance.AnalyticsService.Models;

public record AnalyticsSummaryDto(
    double AverageEfficiency,
    double MinEfficiency,
    double MaxEfficiency,
    string Trend,             // "up" | "down" | "stable"
    int TotalCalculations,
    int AnomalyCount,
    List<RecommendationDto> TopRecommendations
);

public record EfficiencyPointDto(
    DateTimeOffset Timestamp,
    double Efficiency,
    double? SmoothedEfficiency,
    string Label
);

public record EfficiencyTrendDto(
    List<EfficiencyPointDto> Points,
    string Trend,
    double Slope,
    double AverageEfficiency
);

public record AnomalyDto(
    Guid LogId,
    DateTimeOffset Timestamp,
    string EntityName,
    string FieldName,
    double Value,
    double ExpectedMean,
    double ZScore,
    string Severity  // "warning" | "critical"
);

public record DegradationForecastDto(
    double CurrentSlope,
    double CurrentAvgEfficiency,
    DateTimeOffset? EstimatedThresholdDate,
    double ThresholdEfficiency,
    string RiskLevel  // "low" | "medium" | "high"
);

public record RecommendationDto(
    string ParameterName,
    string ParameterLabel,
    double CurrentValue,
    double OptimalValue,
    double DeltaPercent,
    string Action,  // "increase" | "decrease"
    string Impact   // "high" | "medium" | "low"
);

public record CalculationDataRecord(
    Guid Id,
    DateTimeOffset Timestamp,
    int CalculationType,
    string ScopeName,
    double Efficiency,
    string InputJson,
    string OutputJson,
    bool IsIoT = false
);
