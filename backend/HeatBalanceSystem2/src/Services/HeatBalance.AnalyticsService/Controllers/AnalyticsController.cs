using System.Security.Claims;
using HeatBalance.AnalyticsService.Models;
using HeatBalance.AnalyticsService.Services;
using HeatBalance.Contracts;
using HeatBalance.ServiceDefaults;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HeatBalance.AnalyticsService.Controllers;

[ApiController]
[Route("api/v1/analytics")]
[Authorize]
public sealed class AnalyticsController : ControllerBase
{
    private readonly AnalyticsEngine _engine;
    private readonly ILogger<AnalyticsController> _logger;

    public AnalyticsController(AnalyticsEngine engine, ILogger<AnalyticsController> logger)
    {
        _engine = engine;
        _logger = logger;
    }

    [HttpGet("summary")]
    public async Task<ActionResult<AnalyticsSummaryDto>> GetSummary(
        [FromQuery] string? scope,
        [FromQuery] int? calculationType,
        [FromQuery] int? days,
        [FromQuery] bool refresh = false,
        CancellationToken ct = default)
    {
        var userId = GetUserId();
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        if (days.HasValue && (days.Value < 1 || days.Value > 36500))
            return BadRequest(new { error = "Параметр days должен быть в диапазоне от 1 до 36500." });

        var token = GetUserToken();
        var allRecords = await _engine.FetchAllRecordsAsync(token, userId, refresh, ct);
        var filtered = FilterRecords(allRecords, scope, calculationType, days);

        return Ok(_engine.GetSummary(filtered));
    }

    [HttpGet("efficiency-trend")]
    public async Task<ActionResult<EfficiencyTrendDto>> GetEfficiencyTrend(
        [FromQuery] string? scope,
        [FromQuery] int? calculationType,
        [FromQuery] int? days,
        [FromQuery] int windowSize = 5,
        [FromQuery] bool refresh = false,
        CancellationToken ct = default)
    {
        var userId = GetUserId();
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        if (windowSize < 1 || windowSize > 365)
            return BadRequest(new { error = "Параметр windowSize должен быть в диапазоне от 1 до 365." });
        if (days.HasValue && (days.Value < 1 || days.Value > 36500))
            return BadRequest(new { error = "Параметр days должен быть в диапазоне от 1 до 36500." });

        var token = GetUserToken();
        var allRecords = await _engine.FetchAllRecordsAsync(token, userId, refresh, ct);
        var filtered = FilterRecords(allRecords, scope, calculationType, days);

        return Ok(_engine.GetEfficiencyTrend(filtered, windowSize));
    }

    [HttpGet("anomalies")]
    public async Task<ActionResult<List<AnomalyDto>>> GetAnomalies(
        [FromQuery] string? scope,
        [FromQuery] int? calculationType,
        [FromQuery] int? days,
        [FromQuery] bool refresh = false,
        CancellationToken ct = default)
    {
        var userId = GetUserId();
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        if (days.HasValue && (days.Value < 1 || days.Value > 36500))
            return BadRequest(new { error = "Параметр days должен быть в диапазоне от 1 до 36500." });

        var token = GetUserToken();
        var allRecords = await _engine.FetchAllRecordsAsync(token, userId, refresh, ct);
        var filtered = FilterRecords(allRecords, scope, calculationType, days);

        return Ok(_engine.DetectAnomalies(filtered));
    }

    [HttpGet("degradation")]
    public async Task<ActionResult<DegradationForecastDto>> GetDegradationForecast(
        [FromQuery] string? scope,
        [FromQuery] int? calculationType,
        [FromQuery] double threshold = 15.0,
        [FromQuery] bool refresh = false,
        CancellationToken ct = default)
    {
        var userId = GetUserId();
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        if (!double.IsFinite(threshold) || threshold < 0.0 || threshold > 100.0)
            return BadRequest(new { error = "Параметр threshold должен быть конечным числом в диапазоне от 0 до 100." });

        var token = GetUserToken();
        var allRecords = await _engine.FetchAllRecordsAsync(token, userId, refresh, ct);
        var filtered = FilterRecords(allRecords, scope, calculationType, null);

        return Ok(_engine.GetDegradationForecast(filtered, threshold));
    }

    [HttpGet("recommendations")]
    public async Task<ActionResult<List<RecommendationDto>>> GetRecommendations(
        [FromQuery] string? scope,
        [FromQuery] int? calculationType,
        [FromQuery] bool refresh = false,
        CancellationToken ct = default)
    {
        var userId = GetUserId();
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var token = GetUserToken();
        var allRecords = await _engine.FetchAllRecordsAsync(token, userId, refresh, ct);
        var filtered = FilterRecords(allRecords, scope, calculationType, null);

        return Ok(_engine.GenerateRecommendations(filtered));
    }

    private static List<CalculationDataRecord> FilterRecords(
        List<CalculationDataRecord> records,
        string? scope,
        int? calculationType,
        int? days)
    {
        var filtered = records.AsEnumerable();

        if (calculationType.HasValue && calculationType.Value > 0)
        {
            // When filtering by calculationType, only include non-IoT records
            filtered = filtered.Where(r => !r.IsIoT && r.CalculationType == calculationType.Value);
        }
        else if (!string.IsNullOrEmpty(scope) && scope != "all")
        {
            if (scope == "iot")
            {
                // Only IoT records
                filtered = filtered.Where(r => r.IsIoT);
            }
            else if (scope == "conveyor")
            {
                filtered = filtered.Where(r => !r.IsIoT && r.CalculationType == (int)CalculationType.ConveyorKiln); // 1
            }
            else if (scope == "chamber")
            {
                filtered = filtered.Where(r => !r.IsIoT && r.CalculationType == (int)CalculationType.ChamberKiln); // 2
            }
            else if (scope == "electric")
            {
                filtered = filtered.Where(r => !r.IsIoT && r.CalculationType == (int)CalculationType.ElectricKiln); // 3
            }
            else if (scope == "drum")
            {
                filtered = filtered.Where(r => !r.IsIoT && r.CalculationType == (int)CalculationType.DrumDryer); // 4
            }
        }

        if (days.HasValue && days.Value > 0)
        {
            var cutoff = DateTimeOffset.UtcNow.AddDays(-days.Value);
            filtered = filtered.Where(r => r.Timestamp >= cutoff);
        }

        return filtered.ToList();
    }

    private string? GetUserId()
    {
        return User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
    }

    private string GetUserToken()
    {
        var header = Request.Headers.Authorization.ToString();
        const string prefix = "Bearer ";
        return header.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
            ? header[prefix.Length..].Trim()
            : string.Empty;
    }
}
