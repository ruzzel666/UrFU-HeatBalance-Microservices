using System.Text;
using System.Text.Json;
using System.Xml.Linq;
using ClosedXML.Excel;
using HeatBalance.Contracts;
using HeatBalance.Math;
using HeatBalance.ReportService.Models;
using HeatBalance.ReportService.Services;
using HeatBalance.ReportService.Services.Charts;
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

        result.FuelCombustion = new FuelCombustionResult
        {
            OxygenAndAir = new OxygenSection
            {
                OxygenVolume = new CombustionParameter(2.1, "м³", "V0_O2", "Теоретический расход кислорода"),
                AirVolumeTheoretical = new CombustionParameter(10.0, "м³", "V0_возд", "Теоретический расход воздуха"),
                AirVolumeActual = new CombustionParameter(11.5, "м³", "V_alpha", "Действительный расход воздуха")
            },
            CombustionHeat = new CombustionHeatSection
            {
                LowerHeatValue = new CombustionParameter(37222, "кДж/м³", "Q_H^p", "Низшая теплота сгорания"),
                TheoreticalCombustionTemp = new CombustionParameter(1950, "°C", "T_теор", "Теоретическая температура горения"),
                BalanceCombustionTemp = new CombustionParameter(1720, "°C", "T_бал", "Балансовая температура горения")
            },
            Aerodynamics = new AerodynamicsSection
            {
                ExitTemperature = new CombustionParameter(140, "°C", "t_ух", "Температура уходящих газов"),
                FlueGasEnthalpy = new CombustionParameter(2150, "кДж/м³", "I_ух", "Энтальпия уходящих газов")
            },
            CombustionProductsAlpha1 = new ProductAlpha1Section
            {
                Co2 = new CombustionParameter(1.0, "м³", "V_CO2", "Диоксид углерода"),
                H2o = new CombustionParameter(2.0, "м³", "V_H2O", "Водяной пар"),
                N2 = new CombustionParameter(7.9, "м³", "V_N2", "Азот"),
                Total = new CombustionParameter(10.9, "м³", "V_сумм", "Всего продуктов горения")
            },
            CombustionProductsAlpha115 = new ProductAlpha115Section
            {
                Co2 = new CombustionParameter(1.0, "м³", "V_CO2", "Диоксид углерода"),
                H2o = new CombustionParameter(2.0, "м³", "V_H2O", "Водяной пар"),
                N2 = new CombustionParameter(9.1, "м³", "V_N2", "Азот"),
                O2excess = new CombustionParameter(0.31, "м³", "V_O2_изб", "Избыточный кислород"),
                Total = new CombustionParameter(12.41, "м³", "V_сумм", "Всего продуктов горения")
            }
        };

        result.HeatBalanceNoRecirculation = new HeatBalanceTableResult
        {
            TotalHeat = new CombustionParameter(1500000.0, "кДж/ч", "Q_прих", "Располагаемая теплота"),
            Items = new List<HeatBalanceItem>
            {
                new("Q_mat", "Нагрев материала", 850000.0, 56.67),
                new("Q_moist", "Испарение влаги", 100000.0, 6.67),
                new("Q_loss", "Потери стенками", 400000.0, 26.67),
                new("Q_gas", "Унос с газами", 100000.0, 6.67),
                new("Q_nev", "Невязка баланса", 50000.0, 3.33)
            }
        };

        result.Summary = new ChamberSummaryResult
        {
            Efficiency = new SummaryMetric(63.33, "%", "η", "КПД печи"),
            Productivity = new SummaryMetric(10000, "кг/ч", "G_см", "Производительность"),
            RemovedMoisture = new SummaryMetric(652.17, "кг/ч", "W_исп", "Испаренная влага"),
            FuelConsumption = new SummaryMetric(40.3, "м³/ч", "B", "Расход топлива"),
            TotalFuelHeat = new SummaryMetric(1500000, "кДж/ч", "Q_топл", "Тепло топлива"),
            HeatPerKgMoisture = new SummaryMetric(2300, "кДж/кг", "q", "Удельный расход тепла")
        };

        const string rawInput = """
        {
            "dryMaterialMass": 10000,
            "initialMoisture": 8,
            "finalMoisture": 2,
            "initialMaterialTemp": 15,
            "airFlowCoefficient": 1.15,
            "airTemperature": 20,
            "recirculateTemp": 230
        }
        """;

        return new ReportDataModel
        {
            DatasetName = "Тестовая камерная сушильная печь №1",
            CalculationType = CalculationType.ChamberKiln,
            Comment = "Вариант базового технологического режима",
            ExecutedAt = DateTimeOffset.UtcNow,
            OwnerId = "test-user-id",
            RawInputJson = rawInput,
            Result = result
        };
    }

    [Fact]
    public void SankeySvgGenerator_ShouldGenerateValidSvgDiagram()
    {
        var model = CreateSampleModel();
        var items = model.Result.HeatBalanceNoRecirculation!.Items;
        var total = model.Result.HeatBalanceNoRecirculation.TotalHeat;

        var svg = SankeySvgGenerator.Generate(items, total, model.Result.TotalInputKJPerHour);

        Assert.NotNull(svg);
        Assert.StartsWith("<svg", svg);
        Assert.EndsWith("</svg>", svg.Trim());
        Assert.Contains("Диаграмма Санкея", svg);
        Assert.Contains("linearGradient", svg);
        Assert.Contains("<path", svg);
    }

    [Fact]
    public void DistributionChartSvgGenerator_ShouldGenerateValidSvgDiagram()
    {
        var model = CreateSampleModel();
        var items = model.Result.HeatBalanceNoRecirculation!.Items;

        var svg = DistributionChartSvgGenerator.Generate(items, model.Result.TotalInputKJPerHour);

        Assert.NotNull(svg);
        Assert.StartsWith("<svg", svg);
        Assert.EndsWith("</svg>", svg.Trim());
        Assert.Contains("Распределение статей теплового баланса", svg);
        Assert.Contains("<rect", svg);
    }

    [Fact]
    public void ReportInputParser_ShouldExtractStructuredParameters()
    {
        var model = CreateSampleModel();
        var parsed = model.ParsedInputParameters;

        Assert.NotEmpty(parsed);
        Assert.Contains(parsed, p => p.Key == "dryMaterialMass" && p.Value == "10000" && p.Unit == "кг");
        Assert.Contains(parsed, p => p.Key == "airFlowCoefficient" && (p.Value == "1,15" || p.Value == "1.15"));
    }

    [Fact]
    public void PdfExporter_ShouldGenerateValidPdfDocument_WithAllSections()
    {
        var exporter = new PdfReportExporter();
        var model = CreateSampleModel();

        var bytes = exporter.Generate(model);

        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 2000, "Размер PDF файла с графиками должен быть больше 2 КБ");
        var header = Encoding.ASCII.GetString(bytes.Take(4).ToArray());
        Assert.Equal("%PDF", header);
        Assert.Equal("application/pdf", exporter.ContentType);
        Assert.Equal(".pdf", exporter.FileExtension);
    }

    [Fact]
    public void PdfExporter_ShouldSupportEmbeddedSankeyChartImage()
    {
        var exporter = new PdfReportExporter();
        var model = CreateSampleModel();
        const string samplePng = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
        var modelWithImage = new ReportDataModel
        {
            DatasetName = model.DatasetName,
            CalculationType = model.CalculationType,
            Comment = model.Comment,
            ExecutedAt = model.ExecutedAt,
            OwnerId = model.OwnerId,
            RawInputJson = model.RawInputJson,
            Result = model.Result,
            ChartImages = new Dictionary<string, string> { ["sankey"] = $"data:image/png;base64,{samplePng}" }
        };

        var bytes = exporter.Generate(modelWithImage);
        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 2000);
        var header = Encoding.ASCII.GetString(bytes.Take(4).ToArray());
        Assert.Equal("%PDF", header);
    }

    [Fact]
    public void ExcelExporter_ShouldGenerateValidXlsxWorkbook_With5Sheets()
    {
        var exporter = new ExcelReportExporter();
        var model = CreateSampleModel();

        var bytes = exporter.Generate(model);

        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 2000, "Размер XLSX файла должен быть больше 2 КБ");

        using var ms = new MemoryStream(bytes);
        using var workbook = new XLWorkbook(ms);

        Assert.True(workbook.Worksheets.Contains("Сводный баланс"));
        Assert.True(workbook.Worksheets.Contains("Исходные параметры"));
        Assert.True(workbook.Worksheets.Contains("Статьи баланса"));
        Assert.True(workbook.Worksheets.Contains("Горение топлива"));
        Assert.True(workbook.Worksheets.Contains("Диаграммы"));

        var wsSummary = workbook.Worksheet("Сводный баланс");
        Assert.Contains("UrFU HeatBalance", wsSummary.Cell("A1").GetString());

        var wsInputs = workbook.Worksheet("Исходные параметры");
        Assert.Equal("Масса сухого материала", wsInputs.Cell("C4").GetString());

        var wsFuel = workbook.Worksheet("Горение топлива");
        Assert.Contains("Параметры горения", wsFuel.Cell("A1").GetString());

        Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", exporter.ContentType);
        Assert.Equal(".xlsx", exporter.FileExtension);
    }

    [Fact]
    public void CsvExporter_ShouldIncludeInputsAndCombustionSections()
    {
        var exporter = new CsvReportExporter();
        var model = CreateSampleModel();

        var bytes = exporter.Generate(model);

        Assert.NotNull(bytes);
        Assert.True(bytes.Length > 100, "Размер CSV файла должен быть больше 100 байт");

        // UTF-8 BOM
        Assert.Equal(0xEF, bytes[0]);
        Assert.Equal(0xBB, bytes[1]);
        Assert.Equal(0xBF, bytes[2]);

        var text = Encoding.UTF8.GetString(bytes);
        Assert.Contains("UrFU HeatBalance", text);
        Assert.Contains("# ИСХОДНЫЕ ТЕХНОЛОГИЧЕСКИЕ ПАРАМЕТРЫ РАСЧЁТА", text);
        Assert.Contains("Масса сухого материала", text);
        Assert.Contains("# СВОДНЫЕ ПОКАЗАТЕЛИ ТЕПЛОВОГО БАЛАНСА", text);
        Assert.Contains("# ПАРАМЕТРЫ ГОРЕНИЯ ТОПЛИВА", text);
        Assert.Contains("Теоретический расход кислорода", text);
        Assert.Contains("# ПРОДУКТЫ СГОРАНИЯ ТОПЛИВА", text);

        Assert.Equal("text/csv; charset=utf-8", exporter.ContentType);
        Assert.Equal(".csv", exporter.FileExtension);
    }

    [Fact]
    public void XmlExporter_ShouldGenerateValidXmlWithInputsAndCombustion()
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
        Assert.NotNull(xDoc.Root.Element("InputParameters"));
        Assert.NotNull(xDoc.Root.Element("Summary"));
        Assert.NotNull(xDoc.Root.Element("Components"));
        Assert.NotNull(xDoc.Root.Element("FuelCombustion"));

        var inParams = xDoc.Root.Element("InputParameters")!.Elements("Parameter");
        Assert.NotEmpty(inParams);

        Assert.Equal("application/xml; charset=utf-8", exporter.ContentType);
        Assert.Equal(".xml", exporter.FileExtension);
    }

    [Fact]
    public void JsonExporter_ShouldGenerateValidJsonWithInputsAndCombustion()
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

        Assert.True(root.TryGetProperty("inputParameters", out var inParams));
        Assert.Equal(JsonValueKind.Array, inParams.ValueKind);
        Assert.True(inParams.GetArrayLength() > 0);

        Assert.True(root.TryGetProperty("fuelCombustion", out var fuelProp));
        Assert.Equal(JsonValueKind.Object, fuelProp.ValueKind);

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

    [Theory]
    [InlineData(CalculationType.ChamberKiln, 24)]
    [InlineData(CalculationType.ConveyorKiln, 17)]
    [InlineData(CalculationType.ElectricKiln, 15)]
    [InlineData(CalculationType.DrumDryer, 20)]
    public void ReportInputParser_ShouldExtractDefaults_WhenInputIsNull(CalculationType type, int minExpectedParams)
    {
        var parameters = ReportInputParser.ExtractParameters(type, null, null);
        Assert.NotNull(parameters);
        Assert.True(parameters.Count >= minExpectedParams, $"Expected at least {minExpectedParams} parameters for {type}, but got {parameters.Count}");
    }

    [Fact]
    public void ReportInputParser_ShouldMergePartialValuesWithDefaults_ForChamberKiln()
    {
        const string partialJson = """
        {
            "dryMaterialMass": 15000,
            "initialMoisture": 9.5
        }
        """;

        var parameters = ReportInputParser.ExtractParameters(CalculationType.ChamberKiln, null, partialJson);
        Assert.NotNull(parameters);

        var dryMass = parameters.FirstOrDefault(p => p.Key == "dryMaterialMass");
        Assert.NotNull(dryMass);
        Assert.Equal("15000", dryMass.Value);

        var initialMoist = parameters.FirstOrDefault(p => p.Key == "initialMoisture");
        Assert.NotNull(initialMoist);
        Assert.Contains("9", initialMoist.Value);

        // Untouched fields must have default values rather than being missing
        var airCoef = parameters.FirstOrDefault(p => p.Key == "airFlowCoefficient");
        Assert.NotNull(airCoef);
        Assert.Contains("1", airCoef.Value);

        var vaultArea = parameters.FirstOrDefault(p => p.Key == "vaultArea");
        Assert.NotNull(vaultArea);
        Assert.Contains("28", vaultArea.Value);
    }
}

