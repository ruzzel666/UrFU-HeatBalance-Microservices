using System.IO.Compression;
using System.Text.Json;
using ClosedXML.Excel;
using HeatBalance.Contracts;
using HeatBalance.Math;
using HeatBalance.ReportService.Models;
using HeatBalance.ReportService.Services;
using HeatBalance.ReportService.Services.Exporters;
using HeatBalance.ServiceDefaults;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HeatBalance.ReportService.Controllers;

[ApiController]
[Route("api/v1/reports")]
public sealed class ReportsController : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    private readonly ReportExporterFactory _exporterFactory;
    private readonly RunApiClient _runClient;
    private readonly DatasetApiClient _datasetClient;
    private readonly ILogger<ReportsController> _logger;

    public ReportsController(
        ReportExporterFactory exporterFactory,
        RunApiClient runClient,
        DatasetApiClient datasetClient,
        ILogger<ReportsController> logger)
    {
        _exporterFactory = exporterFactory;
        _runClient = runClient;
        _datasetClient = datasetClient;
        _logger = logger;
    }

    /// <summary>
    /// Экспорт отчёта по идентификатору сохранённого расчёта в указанный формат.
    /// Поддерживаемые форматы: pdf, excel (xlsx), csv, xml, json.
    /// </summary>
    [HttpGet("{runId:guid}/export")]
    [Authorize(Policy = AuthPolicies.ReportsGenerate)]
    public async Task<IActionResult> ExportRun(Guid runId, [FromQuery] string? format, CancellationToken ct)
    {
        var token = GetBearerToken();
        if (token is null) return Unauthorized();

        try
        {
            var exporter = _exporterFactory.GetExporter(format);
            var model = await LoadReportModelAsync(runId, token, ct);
            var bytes = exporter.Generate(model);
            var filename = GenerateFileName(model.CalculationType, runId, exporter.FileExtension);
            return File(bytes, exporter.ContentType, filename);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Ошибка при формировании отчёта для RunId {RunId}", runId);
            return StatusCode(500, new { error = "Не удалось сгенерировать отчёт." });
        }
    }

    /// <summary>
    /// Сохранение обратной совместимости для существующего вызова PDF-отчёта.
    /// </summary>
    [HttpGet("{runId:guid}/pdf")]
    [Authorize(Policy = AuthPolicies.ReportsGenerate)]
    public Task<IActionResult> GetPdf(Guid runId, CancellationToken ct) =>
        ExportRun(runId, "pdf", ct);

    [HttpGet("{runId:guid}/excel")]
    [Authorize(Policy = AuthPolicies.ReportsGenerate)]
    public Task<IActionResult> GetExcel(Guid runId, CancellationToken ct) =>
        ExportRun(runId, "excel", ct);

    [HttpGet("{runId:guid}/csv")]
    [Authorize(Policy = AuthPolicies.ReportsGenerate)]
    public Task<IActionResult> GetCsv(Guid runId, CancellationToken ct) =>
        ExportRun(runId, "csv", ct);

    [HttpGet("{runId:guid}/xml")]
    [Authorize(Policy = AuthPolicies.ReportsGenerate)]
    public Task<IActionResult> GetXml(Guid runId, CancellationToken ct) =>
        ExportRun(runId, "xml", ct);

    [HttpGet("{runId:guid}/json")]
    [Authorize(Policy = AuthPolicies.ReportsGenerate)]
    public Task<IActionResult> GetJson(Guid runId, CancellationToken ct) =>
        ExportRun(runId, "json", ct);

    /// <summary>
    /// Прямой экспорт переданных результатов расчёта без необходимости сохранения в БД.
    /// Используется для мгновенной выгрузки с формы калькулятора.
    /// </summary>
    [HttpPost("export")]
    [Authorize(Policy = AuthPolicies.ReportsGenerate)]
    public IActionResult ExportDirect([FromBody] DirectReportRequest request)
    {
        if (request.Result is null)
        {
            return BadRequest(new { error = "Отсутствуют результаты расчёта (поле 'result')." });
        }

        try
        {
            var exporter = _exporterFactory.GetExporter(request.Format);
            var model = new ReportDataModel
            {
                DatasetName = string.IsNullOrWhiteSpace(request.DatasetName) ? "Расчёт теплового баланса" : request.DatasetName,
                CalculationType = request.CalculationType,
                Comment = request.Comment,
                ExecutedAt = DateTimeOffset.UtcNow,
                OwnerId = User.Identity?.Name,
                Result = request.Result,
                InputParameters = request.InputParameters,
                RawInputJson = request.RawInputJson,
                ChartImages = request.ChartImages
            };

            var bytes = exporter.Generate(model);
            var typePrefix = model.CalculationType.ToRoutePrefix();
            var filename = $"heat-balance-{typePrefix}-{DateTime.UtcNow:yyyyMMdd-HHmmss}{exporter.FileExtension}";
            return File(bytes, exporter.ContentType, filename);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Ошибка при прямом формировании отчёта");
            return StatusCode(500, new { error = "Не удалось сгенерировать отчёт." });
        }
    }

    /// <summary>
    /// Пакетный экспорт множества расчётов в единый ZIP-архив с индивидуальными файлами отчётов,
    /// разложенными по папкам типов агрегатов, и со сводным реестром расчётов.
    /// </summary>
    [HttpPost("batch-archive")]
    [Authorize(Policy = AuthPolicies.ReportsGenerate)]
    public async Task<IActionResult> ExportBatchArchive([FromBody] BatchReportArchiveRequest request, CancellationToken ct)
    {
        if (request.Items == null || request.Items.Count == 0)
        {
            return BadRequest(new { error = "Список расчётов для архивации пуст." });
        }

        try
        {
            var exporter = _exporterFactory.GetExporter(request.Format);
            using var memoryStream = new MemoryStream();

            using (var archive = new ZipArchive(memoryStream, ZipArchiveMode.Create, leaveOpen: true))
            {
                // 1. Сводный реестр в корне архива (00_Сводный_реестр_расчётов.xlsx)
                if (request.IncludeSummaryRegistry)
                {
                    try
                    {
                        var summaryExcelBytes = GenerateSummaryRegistryExcel(request.Items);
                        var summaryEntry = archive.CreateEntry("00_Сводный_реестр_расчётов.xlsx", CompressionLevel.Optimal);
                        using var sStream = summaryEntry.Open();
                        await sStream.WriteAsync(summaryExcelBytes, ct);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Не удалось сформировать 00_Сводный_реестр_расчётов.xlsx для архива");
                    }
                }

                // 2. Индивидуальные отчёты расчётов в подпапках агрегатов
                var usedPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                for (int i = 0; i < request.Items.Count; i++)
                {
                    var item = request.Items[i];
                    if (item.Result is null) continue;

                    var executedDate = DateTimeOffset.TryParse(item.ExecutedAt, out var parsedDate)
                        ? parsedDate
                        : DateTimeOffset.UtcNow;

                    var model = new ReportDataModel
                    {
                        DatasetName = string.IsNullOrWhiteSpace(item.DatasetName) ? $"Расчёт_{i + 1}" : item.DatasetName,
                        CalculationType = item.CalculationType,
                        Comment = item.Comment,
                        ExecutedAt = executedDate,
                        OwnerId = User.Identity?.Name,
                        Result = item.Result,
                        InputParameters = item.InputParameters,
                        RawInputJson = item.RawInputJson,
                        ChartImages = item.ChartImages
                    };

                    byte[] fileBytes;
                    try
                    {
                        fileBytes = exporter.Generate(model);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Не удалось сгенерировать отчёт для '{Name}'", model.DatasetName);
                        continue;
                    }

                    // Подпапка по типу агрегата (или разделу)
                    string folder = "";
                    if (request.GroupByFurnaceType)
                    {
                        folder = !string.IsNullOrWhiteSpace(item.Folder)
                            ? item.Folder.Trim()
                            : item.CalculationType switch
                            {
                                CalculationType.ConveyorKiln => "Конвейерные печи",
                                CalculationType.ChamberKiln => "Камерные печи",
                                CalculationType.ElectricKiln => "Электрические печи",
                                CalculationType.DrumDryer => "Сушильные барабаны",
                                _ => "Печи общего назначения"
                            };
                        folder = SanitizeName(folder) + "/";
                    }

                    // Шаблон имени файла: Вариант_Дата.расширение (Вариант Б)
                    var safeName = SanitizeName(model.DatasetName);
                    var dateStr = executedDate.ToString("yyyy-MM-dd");
                    var baseName = $"{safeName}_{dateStr}";
                    var fullEntryPath = $"{folder}{baseName}{exporter.FileExtension}";

                    int counter = 2;
                    while (usedPaths.Contains(fullEntryPath))
                    {
                        fullEntryPath = $"{folder}{baseName}_({counter}){exporter.FileExtension}";
                        counter++;
                    }
                    usedPaths.Add(fullEntryPath);

                    var entry = archive.CreateEntry(fullEntryPath, CompressionLevel.Optimal);
                    using var entryStream = entry.Open();
                    await entryStream.WriteAsync(fileBytes, ct);
                }
            }

            memoryStream.Seek(0, SeekOrigin.Begin);
            var safeArchiveName = SanitizeName(request.ArchiveName ?? "heatbalance-calculations");
            var zipFileName = $"{safeArchiveName}-{DateTime.UtcNow:yyyyMMdd-HHmmss}.zip";

            return File(memoryStream.ToArray(), "application/zip", zipFileName);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Ошибка при формировании ZIP-архива расчётов");
            return StatusCode(500, new { error = "Не удалось сгенерировать ZIP-архив расчётов." });
        }
    }

    private static string SanitizeName(string? name, string fallback = "Расчёт")
    {
        if (string.IsNullOrWhiteSpace(name)) return fallback;
        var invalid = Path.GetInvalidFileNameChars();
        var chars = name.Select(c => invalid.Contains(c) || c == '/' || c == '\\' || c == ':' || c == '*' || c == '?' || c == '"' || c == '<' || c == '>' || c == '|' ? '_' : c);
        var clean = string.Concat(chars).Trim();
        return string.IsNullOrWhiteSpace(clean) ? fallback : clean;
    }

    private static byte[] GenerateSummaryRegistryExcel(List<BatchReportItemRequest> items)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Реестр расчётов");
        ws.ShowGridLines = true;

        // Заголовок
        ws.Cell("A1").Value = "UrFU HeatBalance — Сводная ведомость расчётов теплового баланса";
        ws.Cell("A1").Style.Font.Bold = true;
        ws.Cell("A1").Style.Font.FontSize = 14;
        ws.Cell("A1").Style.Font.FontColor = XLColor.FromHtml("#e8590c");

        ws.Cell("A2").Value = $"Выгружено: {DateTime.Now:yyyy-MM-dd HH:mm:ss} | Всего расчётов в архиве: {items.Count}";
        ws.Cell("A2").Style.Font.Italic = true;
        ws.Cell("A2").Style.Font.FontColor = XLColor.Gray;

        // Шапка таблицы
        int startRow = 4;
        string[] headers = {
            "№", "Раздел / Папка", "Наименование расчёта", "Тип агрегата",
            "Дата расчёта", "КПД (%)", "Подвод тепла (кДж/ч)", "Полезное тепло (кДж/ч)",
            "Потери тепла (кДж/ч)", "Комментарий / Примечания"
        };

        for (int c = 0; c < headers.Length; c++)
        {
            var cell = ws.Cell(startRow, c + 1);
            cell.Value = headers[c];
            cell.Style.Font.Bold = true;
            cell.Style.Font.FontColor = XLColor.White;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#1E293B");
            cell.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            cell.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        }

        int curRow = startRow + 1;
        for (int i = 0; i < items.Count; i++)
        {
            var item = items[i];
            var res = item.Result;
            double eff = 0;
            if (res != null)
            {
                eff = res.Efficiency <= 1.0 ? res.Efficiency * 100.0 : res.Efficiency;
            }

            double totalInput = res?.TotalInputKJPerHour ?? 0;
            double useful = res?.UsefulHeatKJPerHour ?? 0;
            double losses = res?.LossesKJPerHour ?? 0;

            ws.Cell(curRow, 1).Value = i + 1;
            ws.Cell(curRow, 2).Value = item.SourceLabel ?? item.CalculationType.ToDisplayNameRu();
            ws.Cell(curRow, 3).Value = item.DatasetName ?? $"Расчёт {i + 1}";
            ws.Cell(curRow, 4).Value = item.CalculationType.ToDisplayNameRu();
            ws.Cell(curRow, 5).Value = item.ExecutedAt ?? DateTime.UtcNow.ToString("yyyy-MM-dd");
            ws.Cell(curRow, 6).Value = System.Math.Round(eff, 2);
            ws.Cell(curRow, 7).Value = System.Math.Round(totalInput);
            ws.Cell(curRow, 8).Value = System.Math.Round(useful);
            ws.Cell(curRow, 9).Value = System.Math.Round(losses);
            ws.Cell(curRow, 10).Value = item.Comment ?? "";

            if (i % 2 == 1)
            {
                ws.Range(curRow, 1, curRow, 10).Style.Fill.BackgroundColor = XLColor.FromHtml("#F8FAFC");
            }

            curRow++;
        }

        ws.Columns().AdjustToContents();
        using var ms = new MemoryStream();
        workbook.SaveAs(ms);
        return ms.ToArray();
    }

    private async Task<ReportDataModel> LoadReportModelAsync(Guid runId, string token, CancellationToken ct)
    {
        var run = await _runClient.GetRunAsync(runId, token, ct);
        var dataset = await _datasetClient.GetDatasetAsync(run.InputDataSetId, token, ct);

        var result = JsonSerializer.Deserialize<HeatBalanceResult>(run.ResultJson, JsonOptions)
                     ?? throw new InvalidOperationException("Не удалось прочитать результат расчёта.");

        return new ReportDataModel
        {
            DatasetName = dataset.Name,
            CalculationType = dataset.CalculationType,
            Comment = dataset.Comment,
            ExecutedAt = run.ExecutedAt,
            RawInputJson = dataset.InputJson,
            Result = result
        };
    }

    private static string GenerateFileName(CalculationType type, Guid runId, string extension)
    {
        var typeCode = type.ToRoutePrefix();
        return $"heat-balance-{typeCode}-{runId:N}{extension}";
    }

    private string? GetBearerToken()
    {
        var header = Request.Headers.Authorization.ToString();
        const string prefix = "Bearer ";
        return header.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
            ? header[prefix.Length..].Trim()
            : null;
    }
}
