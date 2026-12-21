using System.Security.Claims;
using System.Text.Json;
using MassTransit;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HeatBalance.Contracts;
using HeatBalance.Contracts.Events;
using HeatBalance.IoTService.Data;
using HeatBalance.IoTService.Data.Entities;
using HeatBalance.ServiceDefaults;

namespace HeatBalance.IoTService.Controllers;

[ApiController]
[Route("api/v1/iot/telemetry")]
public sealed class TelemetryController : ControllerBase
{
    private readonly IoTDbContext _dbContext;
    private readonly IPublishEndpoint _publishEndpoint;
    private readonly ILogger<TelemetryController> _logger;

    public TelemetryController(IoTDbContext dbContext, IPublishEndpoint publishEndpoint, ILogger<TelemetryController> logger)
    {
        _dbContext = dbContext;
        _publishEndpoint = publishEndpoint;
        _logger = logger;
    }

    [HttpPost]
    public async Task<IActionResult> Ingest([FromBody] JsonElement payload, CancellationToken ct)
    {
        var tokenHeader = Request.Headers["X-Device-Token"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(tokenHeader))
            return Unauthorized("Missing X-Device-Token header.");

        var device = await _dbContext.Devices.FirstOrDefaultAsync(x => x.AccessToken == tokenHeader, ct);
        if (device is null)
            return Unauthorized("Invalid device access token.");

        if (payload.ValueKind != JsonValueKind.Object)
            return BadRequest(new { error = "Telemetry payload must be a JSON object." });

        var rawJson = payload.GetRawText();
        var log = new TelemetryLog
        {
            DeviceId = device.Id,
            Timestamp = DateTimeOffset.UtcNow,
            PayloadJson = rawJson,
            Status = TelemetryStatus.Pending
        };

        _dbContext.TelemetryLogs.Add(log);
        await _dbContext.SaveChangesAsync(ct);

        // Publish event to MassTransit (InMemory or RabbitMQ)
        try
        {
            await _publishEndpoint.Publish(new TelemetryReceivedEvent
            {
                TelemetryLogId = log.Id,
                DeviceId = device.Id,
                PayloadJson = rawJson,
                Timestamp = log.Timestamp
            }, ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to publish TelemetryReceivedEvent for log {LogId}.", log.Id);
        }

        return Accepted(new { logId = log.Id, status = log.Status.ToString() });
    }

    [HttpGet("device/{deviceId:guid}")]
    [Authorize]
    public async Task<ActionResult<List<TelemetryLog>>> GetByDevice(
        Guid deviceId,
        [FromQuery] int limit = 50,
        [FromQuery] int offset = 0,
        CancellationToken ct = default)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var device = await _dbContext.Devices.AsNoTracking().FirstOrDefaultAsync(x => x.Id == deviceId, ct);
        if (device == null)
            return NotFound("Device not found.");

        if (device.OwnerId != userId && !User.IsInRole(AuthConstants.AdminRole) && !User.HasScope(AuthPolicies.Admin))
        {
            return Forbid();
        }

        int take = System.Math.Clamp(limit, 1, 500);
        int skip = System.Math.Max(0, offset);

        var logs = await _dbContext.TelemetryLogs
            .AsNoTracking()
            .Where(x => x.DeviceId == deviceId)
            .OrderByDescending(x => x.Timestamp)
            .Skip(skip)
            .Take(take)
            .ToListAsync(ct);

        return Ok(logs);
    }
}
