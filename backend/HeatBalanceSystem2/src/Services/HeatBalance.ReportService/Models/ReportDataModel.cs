using System.Text.Json;
using HeatBalance.Contracts;
using HeatBalance.Math;

namespace HeatBalance.ReportService.Models;

public enum ReportFormat
{
    Pdf,
    Excel,
    Csv,
    Xml,
    Json
}

public static class ReportFormatParser
{
    public static ReportFormat Parse(string? format)
    {
        if (string.IsNullOrWhiteSpace(format))
            return ReportFormat.Pdf;

        return format.Trim().ToLowerInvariant() switch
        {
            "pdf" => ReportFormat.Pdf,
            "excel" or "xlsx" or "xls" => ReportFormat.Excel,
            "csv" => ReportFormat.Csv,
            "xml" => ReportFormat.Xml,
            "json" => ReportFormat.Json,
            _ => throw new ArgumentException($"Неподдерживаемый формат отчёта: '{format}'. Поддерживаются: pdf, excel, csv, xml, json.", nameof(format))
        };
    }
}

public sealed record ReportInputParameterItem(
    string Category,
    string Key,
    string Name,
    string Value,
    string Unit,
    string? Description = null);

public sealed class ReportDataModel
{
    public string DatasetName { get; init; } = "Теплотехнический расчёт";
    public CalculationType CalculationType { get; init; }
    public string? Comment { get; init; }
    public DateTimeOffset ExecutedAt { get; init; } = DateTimeOffset.UtcNow;
    public string? OwnerId { get; init; }
    public HeatBalanceResult Result { get; init; } = default!;
    public JsonElement? InputParameters { get; init; }
    public string? RawInputJson { get; init; }
    public Dictionary<string, string>? ChartImages { get; init; }

    /// <summary>
    /// Разобранный структурированный список исходных технологических параметров.
    /// </summary>
    public List<ReportInputParameterItem> ParsedInputParameters =>
        ReportInputParser.ExtractParameters(CalculationType, InputParameters, RawInputJson);
}

public sealed class DirectReportRequest
{
    public string Format { get; init; } = "pdf";
    public string? DatasetName { get; init; }
    public CalculationType CalculationType { get; init; }
    public HeatBalanceResult Result { get; init; } = default!;
    public JsonElement? InputParameters { get; init; }
    public string? RawInputJson { get; init; }
    public Dictionary<string, string>? ChartImages { get; init; }
    public string? Comment { get; init; }
}

public sealed class BatchReportItemRequest
{
    public string? DatasetName { get; init; }
    public CalculationType CalculationType { get; init; }
    public HeatBalanceResult Result { get; init; } = default!;
    public JsonElement? InputParameters { get; init; }
    public string? RawInputJson { get; init; }
    public Dictionary<string, string>? ChartImages { get; init; }
    public string? Comment { get; init; }
    public string? ExecutedAt { get; init; }
    public string? SourceLabel { get; init; }
    public string? Folder { get; init; }
}

public sealed class BatchReportArchiveRequest
{
    public string Format { get; init; } = "pdf"; // pdf, excel, csv, xml, json
    public string ArchiveName { get; init; } = "heatbalance-calculations";
    public bool IncludeSummaryRegistry { get; init; } = true;
    public bool GroupByFurnaceType { get; init; } = true;
    public List<BatchReportItemRequest> Items { get; init; } = new();
}
