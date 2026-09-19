using HeatBalance.ReportService.Models;

namespace HeatBalance.ReportService.Services.Exporters;

public interface IReportExporter
{
    ReportFormat Format { get; }
    string ContentType { get; }
    string FileExtension { get; }
    byte[] Generate(ReportDataModel model);
}
