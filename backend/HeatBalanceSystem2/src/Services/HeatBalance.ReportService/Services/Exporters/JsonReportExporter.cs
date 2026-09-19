using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using HeatBalance.Contracts;
using HeatBalance.ReportService.Models;

namespace HeatBalance.ReportService.Services.Exporters;

public sealed class JsonReportExporter : IReportExporter
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        Converters = { new JsonStringEnumConverter() }
    };

    public ReportFormat Format => ReportFormat.Json;
    public string ContentType => "application/json; charset=utf-8";
    public string FileExtension => ".json";

    public byte[] Generate(ReportDataModel model)
    {
        var exportDto = new
        {
            generator = "UrFU HeatBalance ReportService",
            generatedAt = DateTime.UtcNow,
            metadata = new
            {
                datasetName = model.DatasetName,
                calculationType = model.CalculationType.ToString(),
                calculationTypeNameRu = model.CalculationType.ToDisplayNameRu(),
                executedAtUtc = model.ExecutedAt,
                comment = model.Comment,
                ownerId = model.OwnerId
            },
            inputParameters = model.ParsedInputParameters,
            rawInputParameters = model.InputParameters,
            summary = new
            {
                totalInputKJPerHour = model.Result.TotalInputKJPerHour,
                usefulHeatKJPerHour = model.Result.UsefulHeatKJPerHour,
                lossesKJPerHour = model.Result.LossesKJPerHour,
                unaccountedKJPerHour = model.Result.UnaccountedKJPerHour,
                efficiency = model.Result.Efficiency,
                efficiencyPercent = model.Result.Efficiency * 100
            },
            kpis = model.Result.Summary,
            components = model.Result.Components,
            notes = model.Result.Notes,
            fuelCombustion = model.Result.FuelCombustion,
            heatBalanceNoRecirculation = model.Result.HeatBalanceNoRecirculation,
            heatBalanceWithRecirculation = model.Result.HeatBalanceWithRecirculation
        };

        return JsonSerializer.SerializeToUtf8Bytes(exportDto, JsonOptions);
    }
}
