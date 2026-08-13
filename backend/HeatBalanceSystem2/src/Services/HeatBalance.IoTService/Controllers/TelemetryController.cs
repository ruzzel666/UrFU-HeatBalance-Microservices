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

    public TelemetryController(IoTDbContext dbContext, IPublishEndpoint publishEndpoint)
    {
        _dbContext = dbContext;
        _publishEndpoint = publishEndpoint;
    }

    [HttpPost]
    public async Task<IActionResult> Ingest([FromBody] JsonElement payload, CancellationToken ct)
    {
        if (!Request.Headers.TryGetValue("X-Device-Token", out var tokenValues) || 
            string.IsNullOrWhiteSpace(tokenValues.ToString()))
        {
            return Unauthorized("Missing device token.");
        }

        var token = tokenValues.ToString();
        var device = await _dbContext.Devices.FirstOrDefaultAsync(x => x.AccessToken == token, ct);
        if (device is null)
        {
            return Unauthorized("Invalid device token.");
        }

        var rawJson = payload.GetRawText();
        var log = new TelemetryLog
        {
            Id = Guid.NewGuid(),
            DeviceId = device.Id,
            Timestamp = DateTimeOffset.UtcNow,
            PayloadJson = rawJson,
            Status = TelemetryStatus.Pending
        };

        _dbContext.TelemetryLogs.Add(log);
        await _dbContext.SaveChangesAsync(ct);

        // Publish event to RabbitMQ via MassTransit
        await _publishEndpoint.Publish(new TelemetryReceivedEvent
        {
            TelemetryLogId = log.Id,
            DeviceId = device.Id,
            PayloadJson = rawJson,
            Timestamp = log.Timestamp
        }, ct);

        return Accepted(new { logId = log.Id, status = log.Status.ToString() });
    }

    [HttpGet("device/{deviceId:guid}")]
    [Authorize]
    public async Task<ActionResult<List<TelemetryLog>>> GetByDevice(Guid deviceId, [FromQuery] int limit = 50, CancellationToken ct = default)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var device = await _dbContext.Devices.FirstOrDefaultAsync(x => x.Id == deviceId, ct);
        if (device == null)
            return NotFound("Device not found.");

        if (device.OwnerId != userId && !User.IsInRole(AuthConstants.AdminRole) && !User.HasScope(AuthPolicies.Admin))
        {
            return Forbid();
        }

        var logs = await _dbContext.TelemetryLogs
            .Where(x => x.DeviceId == deviceId)
            .OrderByDescending(x => x.Timestamp)
            .Take(limit)
            .ToListAsync(ct);

        return Ok(logs);
    }
}
