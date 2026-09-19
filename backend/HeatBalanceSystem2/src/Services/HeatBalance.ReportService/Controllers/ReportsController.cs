using System.Text.Json;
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
