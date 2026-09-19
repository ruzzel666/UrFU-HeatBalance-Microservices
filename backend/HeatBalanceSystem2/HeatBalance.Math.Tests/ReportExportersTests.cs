using System.Text;
using System.Text.Json;
using System.Xml.Linq;
using ClosedXML.Excel;
using HeatBalance.Contracts;
using HeatBalance.Math;
using HeatBalance.ReportService.Models;
using HeatBalance.ReportService.Services;
using HeatBalance.ReportService.Services.Exporters;
using Xunit;

namespace HeatBalance.Math.Tests;

public class ReportExportersTests
{
    private static ReportDataModel CreateSampleModel()
    {
        var result = new HeatBalanceResult(
            DryerUnitType.ChamberKiln,
            totalInputKJPerHour: 1500000.0,
            usefulHeatKJPerHour: 950000.0,
            lossesKJPerHour: 500000.0,
            unaccountedKJPerHour: 50000.0,
            efficiency: 0.6333,
            components: new List<HeatBalanceComponent>
            {
                new("Нагрев материала", 850000.0),
                new("Испарение влаги", 100000.0),
                new("Потери стенками", 400000.0),
                new("Унос с газами", 100000.0)
            },
            notes: "Тестовый технологический режим для проверки отчётов."
        );

        return new ReportDataModel
        {
            DatasetName = "Тестовая камерная сушильная печь №1",
            CalculationType = CalculationType.ChamberKiln,
            Comment = "Вариант базового технологического режима",
            ExecutedAt = DateTimeOffset.UtcNow,
            OwnerId = "test-user-id",
            Result = result
        };
    }

    [Fact]
    public void PdfExporter_ShouldGenerateValidPdfDocument()
    {
        var exporter = new PdfReportExporter();
        var model = CreateSampleModel();

        var bytes = exporter.Generate(model);

        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 1000, "Размер PDF файла должен быть больше 1 КБ");
        var header = Encoding.ASCII.GetString(bytes.Take(4).ToArray());
        Assert.Equal("%PDF", header);
        Assert.Equal("application/pdf", exporter.ContentType);
        Assert.Equal(".pdf", exporter.FileExtension);
    }

    [Fact]
    public void ExcelExporter_ShouldGenerateValidXlsxWorkbook()
    {
        var exporter = new ExcelReportExporter();
        var model = CreateSampleModel();

        var bytes = exporter.Generate(model);

        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 1000, "Размер XLSX файла должен быть больше 1 КБ");

        // Проверяем, что файл открывается библиотекой ClosedXML
        using var ms = new MemoryStream(bytes);
        using var workbook = new XLWorkbook(ms);

        Assert.True(workbook.Worksheets.Contains("Сводный баланс"));
        Assert.True(workbook.Worksheets.Contains("Статьи баланса"));

        var wsSummary = workbook.Worksheet("Сводный баланс");
        Assert.Contains("UrFU HeatBalance", wsSummary.Cell("A1").GetString());

        Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", exporter.ContentType);
        Assert.Equal(".xlsx", exporter.FileExtension);
    }

    [Fact]
    public void CsvExporter_ShouldGenerateUtf8BomCsvWithCorrectContent()
    {
        var exporter = new CsvReportExporter();
        var model = CreateSampleModel();

        var bytes = exporter.Generate(model);

        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 100, "Размер CSV файла должен быть больше 100 байт");

        // Проверяем UTF-8 BOM сигнатуру: 0xEF, 0xBB, 0xBF
        Assert.Equal(0xEF, bytes[0]);
        Assert.Equal(0xBB, bytes[1]);
        Assert.Equal(0xBF, bytes[2]);

        var text = Encoding.UTF8.GetString(bytes);
        Assert.Contains("UrFU HeatBalance", text);
        Assert.Contains("Камерная сушильная печь", text);
        Assert.Contains("Общий подвод тепла", text);
        Assert.Contains("Qприх", text);
        Assert.Contains("Нагрев материала", text);

        Assert.Equal("text/csv; charset=utf-8", exporter.ContentType);
        Assert.Equal(".csv", exporter.FileExtension);
    }

    [Fact]
    public void XmlExporter_ShouldGenerateValidXmlDocument()
    {
        var exporter = new XmlReportExporter();
        var model = CreateSampleModel();

        var bytes = exporter.Generate(model);

        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 100, "Размер XML файла должен быть больше 100 байт");

        var text = Encoding.UTF8.GetString(bytes);
        var xDoc = XDocument.Parse(text);

        Assert.NotNull(xDoc.Root);
        Assert.Equal("HeatBalanceReport", xDoc.Root.Name.LocalName);
        Assert.NotNull(xDoc.Root.Element("Metadata"));
        Assert.NotNull(xDoc.Root.Element("Summary"));
        Assert.NotNull(xDoc.Root.Element("Components"));

        Assert.Equal("application/xml; charset=utf-8", exporter.ContentType);
        Assert.Equal(".xml", exporter.FileExtension);
    }

    [Fact]
    public void JsonExporter_ShouldGenerateValidJsonStructure()
    {
        var exporter = new JsonReportExporter();
        var model = CreateSampleModel();

        var bytes = exporter.Generate(model);

        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 100, "Размер JSON файла должен быть больше 100 байт");

        var text = Encoding.UTF8.GetString(bytes);
        using var jsonDoc = JsonDocument.Parse(text);

        var root = jsonDoc.RootElement;
        Assert.True(root.TryGetProperty("generator", out var genProp));
        Assert.Equal("UrFU HeatBalance ReportService", genProp.GetString());

        Assert.True(root.TryGetProperty("metadata", out var metaProp));
        Assert.Equal("Тестовая камерная сушильная печь №1", metaProp.GetProperty("datasetName").GetString());

        Assert.True(root.TryGetProperty("summary", out var summaryProp));
        Assert.True(summaryProp.TryGetProperty("efficiency", out _));

        Assert.Equal("application/json; charset=utf-8", exporter.ContentType);
        Assert.Equal(".json", exporter.FileExtension);
    }

    [Theory]
    [InlineData("pdf", typeof(PdfReportExporter))]
    [InlineData("excel", typeof(ExcelReportExporter))]
    [InlineData("xlsx", typeof(ExcelReportExporter))]
    [InlineData("csv", typeof(CsvReportExporter))]
    [InlineData("xml", typeof(XmlReportExporter))]
    [InlineData("json", typeof(JsonReportExporter))]
    public void ReportExporterFactory_ShouldResolveExpectedExporter(string format, Type expectedType)
    {
        var exporters = new IReportExporter[]
        {
            new PdfReportExporter(),
            new ExcelReportExporter(),
            new CsvReportExporter(),
            new XmlReportExporter(),
            new JsonReportExporter()
        };

        var factory = new ReportExporterFactory(exporters);
        var resolved = factory.GetExporter(format);

        Assert.NotNull(resolved);
        Assert.IsType(expectedType, resolved);
    }

    [Fact]
    public void ReportExporterFactory_ShouldThrow_OnUnsupportedFormat()
    {
        var exporters = new IReportExporter[]
        {
            new PdfReportExporter()
        };
        var factory = new ReportExporterFactory(exporters);

        Assert.Throws<ArgumentException>(() => factory.GetExporter("unknown_format"));
    }
}
