using System.Globalization;
using System.Text;
using System.Xml.Linq;
using HeatBalance.Contracts;
using HeatBalance.Math;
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
        var inputParams = model.ParsedInputParameters;

        var root = new XElement("HeatBalanceReport",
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
            )
        );

        // 1. Исходные технологические параметры
        if (inputParams.Count > 0)
        {
            var inElem = new XElement("InputParameters");
            foreach (var p in inputParams)
            {
                var pElem = new XElement("Parameter",
                    new XAttribute("category", p.Category),
                    new XAttribute("key", p.Key),
                    new XAttribute("name", p.Name),
                    new XAttribute("unit", p.Unit),
                    p.Value);

                if (!string.IsNullOrWhiteSpace(p.Description))
                {
                    pElem.Add(new XAttribute("description", p.Description));
                }
                inElem.Add(pElem);
            }
            root.Add(inElem);
        }

        // 2. Сводные показатели
        var summaryElem = new XElement("Summary",
            new XElement("TotalInputKJPerHour", result.TotalInputKJPerHour.ToString("F4", culture)),
            new XElement("UsefulHeatKJPerHour", result.UsefulHeatKJPerHour.ToString("F4", culture)),
            new XElement("LossesKJPerHour", result.LossesKJPerHour.ToString("F4", culture)),
            new XElement("UnaccountedKJPerHour", result.UnaccountedKJPerHour.ToString("F4", culture)),
            new XElement("Efficiency", result.Efficiency.ToString("F6", culture)),
            new XElement("EfficiencyPercent", (result.Efficiency * 100).ToString("F2", culture))
        );

        if (result.Summary != null)
        {
            var s = result.Summary;
            var kpiElem = new XElement("KPIs");
            if (s.Productivity != null) kpiElem.Add(new XElement("Productivity", new XAttribute("unit", s.Productivity.Unit), s.Productivity.Value.ToString("F2", culture)));
            if (s.RemovedMoisture != null) kpiElem.Add(new XElement("RemovedMoisture", new XAttribute("unit", s.RemovedMoisture.Unit), s.RemovedMoisture.Value.ToString("F2", culture)));
            if (s.FuelConsumption != null) kpiElem.Add(new XElement("FuelConsumption", new XAttribute("unit", s.FuelConsumption.Unit), s.FuelConsumption.Value.ToString("F4", culture)));
            if (s.TotalFuelHeat != null) kpiElem.Add(new XElement("TotalFuelHeat", new XAttribute("unit", s.TotalFuelHeat.Unit), s.TotalFuelHeat.Value.ToString("F2", culture)));
            if (s.HeatPerKgMoisture != null) kpiElem.Add(new XElement("HeatPerKgMoisture", new XAttribute("unit", s.HeatPerKgMoisture.Unit), s.HeatPerKgMoisture.Value.ToString("F4", culture)));
            summaryElem.Add(kpiElem);
        }
        root.Add(summaryElem);

        // 3. Статьи баланса
        if (result.Components != null && result.Components.Count > 0)
        {
            root.Add(new XElement("Components",
                result.Components.Select((c, i) => new XElement("Component",
                    new XAttribute("index", i + 1),
                    new XElement("Name", c.Name),
                    new XElement("ValueKJPerHour", c.ValueKJPerHour.ToString("F4", culture)),
                    new XElement("Percent", ((c.ValueKJPerHour / totalInput) * 100).ToString("F4", culture))
                ))
            ));
        }

        // 4. Горение топлива (для топливных агрегатов)
        if (result.FuelCombustion != null)
        {
            var fc = result.FuelCombustion;
            var fcElem = new XElement("FuelCombustion",
                new XElement("OxygenAndAir",
                    FormatParamXml("OxygenVolume", fc.OxygenAndAir.OxygenVolume, culture),
                    FormatParamXml("AirVolumeTheoretical", fc.OxygenAndAir.AirVolumeTheoretical, culture),
                    FormatParamXml("AirVolumeActual", fc.OxygenAndAir.AirVolumeActual, culture)
                ),
                new XElement("CombustionHeat",
                    FormatParamXml("LowerHeatValue", fc.CombustionHeat.LowerHeatValue, culture),
                    FormatParamXml("TheoreticalCombustionTemp", fc.CombustionHeat.TheoreticalCombustionTemp, culture),
                    FormatParamXml("BalanceCombustionTemp", fc.CombustionHeat.BalanceCombustionTemp, culture)
                ),
                new XElement("Aerodynamics",
                    FormatParamXml("ExitTemperature", fc.Aerodynamics.ExitTemperature, culture),
                    FormatParamXml("FlueGasEnthalpy", fc.Aerodynamics.FlueGasEnthalpy, culture),
                    FormatParamXml("RelativeConsumption", fc.Aerodynamics.RelativeConsumption, culture)
                ),
                new XElement("CombustionProductsAlpha1",
                    FormatParamXml("CO2", fc.CombustionProductsAlpha1.Co2, culture),
                    FormatParamXml("H2O", fc.CombustionProductsAlpha1.H2o, culture),
                    FormatParamXml("N2", fc.CombustionProductsAlpha1.N2, culture),
                    FormatParamXml("Total", fc.CombustionProductsAlpha1.Total, culture)
                ),
                new XElement("CombustionProductsAlpha115",
                    FormatParamXml("CO2", fc.CombustionProductsAlpha115.Co2, culture),
                    FormatParamXml("H2O", fc.CombustionProductsAlpha115.H2o, culture),
                    FormatParamXml("N2", fc.CombustionProductsAlpha115.N2, culture),
                    FormatParamXml("O2excess", fc.CombustionProductsAlpha115.O2excess, culture),
                    FormatParamXml("Total", fc.CombustionProductsAlpha115.Total, culture)
                )
            );
            root.Add(fcElem);
        }

        // 5. Примечания
        root.Add(new XElement("Notes", result.Notes ?? string.Empty));

        var xDoc = new XDocument(new XDeclaration("1.0", "utf-8", "yes"), root);

        using var ms = new MemoryStream();
        using (var writer = new StreamWriter(ms, new UTF8Encoding(false)))
        {
            xDoc.Save(writer);
        }
        return ms.ToArray();
    }

    private static XElement FormatParamXml(string name, CombustionParameter p, CultureInfo culture)
    {
        return new XElement(name,
            new XAttribute("label", p.Label),
            new XAttribute("symbol", p.Symbol),
            new XAttribute("unit", p.Unit),
            p.Value.ToString("F4", culture)
        );
    }
}
