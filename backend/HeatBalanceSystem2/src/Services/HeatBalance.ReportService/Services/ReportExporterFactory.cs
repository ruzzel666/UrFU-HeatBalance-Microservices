using HeatBalance.ReportService.Models;
using HeatBalance.ReportService.Services.Exporters;

namespace HeatBalance.ReportService.Services;

public sealed class ReportExporterFactory
{
    private readonly Dictionary<ReportFormat, IReportExporter> _exporters;

    public ReportExporterFactory(IEnumerable<IReportExporter> exporters)
    {
        _exporters = exporters.ToDictionary(x => x.Format);
    }

    public IReportExporter GetExporter(ReportFormat format)
    {
        if (_exporters.TryGetValue(format, out var exporter))
        {
            return exporter;
        }

        throw new NotSupportedException($"Экспортёр для формата {format} не зарегистрирован в системе.");
    }

    public IReportExporter GetExporter(string? formatString)
    {
        var format = ReportFormatParser.Parse(formatString);
        return GetExporter(format);
    }
}
