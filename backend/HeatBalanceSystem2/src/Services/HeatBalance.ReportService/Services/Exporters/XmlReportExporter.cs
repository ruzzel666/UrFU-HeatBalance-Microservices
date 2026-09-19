using System.Globalization;
using System.Text;
using System.Xml.Linq;
using HeatBalance.Contracts;
using HeatBalance.ReportService.Models;

namespace HeatBalance.ReportService.Services.Exporters;

public sealed class XmlReportExporter : IReportExporter
{
    public ReportFormat Format => ReportFormat.Xml;
    public string ContentType => "application/xml; charset=utf-8";
    public string FileExtension => ".xml";

    public byte[] Generate(ReportDataModel model)
    {
        var result = model.Result;
        var culture = CultureInfo.InvariantCulture;
        var totalInput = result.TotalInputKJPerHour > 0 ? result.TotalInputKJPerHour : 1;

        var xDoc = new XDocument(
            new XDeclaration("1.0", "utf-8", "yes"),
            new XElement("HeatBalanceReport",
                new XAttribute("generatedAt", DateTime.UtcNow.ToString("o")),
                new XAttribute("generator", "UrFU HeatBalance ReportService"),
                new XElement("Metadata",
                    new XElement("DatasetName", model.DatasetName),
                    new XElement("CalculationType",
                        new XAttribute("id", (int)model.CalculationType),
                        new XAttribute("code", model.CalculationType.ToString()),
                        model.CalculationType.ToDisplayNameRu()),
                    new XElement("ExecutedAtUtc", model.ExecutedAt.ToString("o")),
                    new XElement("Comment", model.Comment ?? string.Empty),
                    new XElement("OwnerId", model.OwnerId ?? string.Empty)
                ),
                new XElement("Summary",
                    new XElement("TotalInputKJPerHour", result.TotalInputKJPerHour.ToString("F4", culture)),
                    new XElement("UsefulHeatKJPerHour", result.UsefulHeatKJPerHour.ToString("F4", culture)),
                    new XElement("LossesKJPerHour", result.LossesKJPerHour.ToString("F4", culture)),
                    new XElement("UnaccountedKJPerHour", result.UnaccountedKJPerHour.ToString("F4", culture)),
                    new XElement("Efficiency", result.Efficiency.ToString("F6", culture)),
                    new XElement("EfficiencyPercent", (result.Efficiency * 100).ToString("F2", culture))
                ),
                new XElement("Components",
                    result.Components?.Select((c, i) => new XElement("Component",
                        new XAttribute("index", i + 1),
                        new XElement("Name", c.Name),
                        new XElement("ValueKJPerHour", c.ValueKJPerHour.ToString("F4", culture)),
                        new XElement("Percent", ((c.ValueKJPerHour / totalInput) * 100).ToString("F4", culture))
                    ))
                ),
                new XElement("Notes", result.Notes ?? string.Empty)
            )
        );

        using var ms = new MemoryStream();
        using (var writer = new StreamWriter(ms, new UTF8Encoding(false)))
        {
            xDoc.Save(writer);
        }
        return ms.ToArray();
    }
}
