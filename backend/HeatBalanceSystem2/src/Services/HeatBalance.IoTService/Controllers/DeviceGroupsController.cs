using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Nodes;
using MassTransit;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HeatBalance.Contracts;
using HeatBalance.Contracts.Commands;
using HeatBalance.IoTService.Data;
using HeatBalance.IoTService.Data.Entities;
using HeatBalance.IoTService.Services;
using HeatBalance.Math;
using HeatBalance.ServiceDefaults;

namespace HeatBalance.IoTService.Controllers;

[ApiController]
[Route("api/v1/iot/groups")]
[Authorize]
public sealed class DeviceGroupsController : ControllerBase
{
    private readonly IoTDbContext _dbContext;
    private readonly DatasetApiClient? _datasetApiClient;
    private readonly FurnaceCalculationClient _calculationClient;
    private readonly RunApiClient _runApiClient;
    private readonly IPublishEndpoint _publishEndpoint;
    private readonly ILogger<DeviceGroupsController> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public DeviceGroupsController(
        IoTDbContext dbContext,
        DatasetApiClient? datasetApiClient,
        FurnaceCalculationClient calculationClient,
        RunApiClient runApiClient,
        IPublishEndpoint publishEndpoint,
        ILogger<DeviceGroupsController> logger)
    {
        _dbContext = dbContext;
        _datasetApiClient = datasetApiClient;
        _calculationClient = calculationClient;
        _runApiClient = runApiClient;
        _publishEndpoint = publishEndpoint;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<List<DeviceGroup>>> GetAll([FromQuery] bool all = false, CancellationToken ct = default)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var query = _dbContext.DeviceGroups.AsQueryable();

        bool canViewAll = all && (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin));
        if (!canViewAll)
        {
            query = query.Where(x => x.OwnerId == userId);
        }

        var groups = (await query.ToListAsync(ct)).OrderByDescending(x => x.CreatedAt).ToList();
        return Ok(groups);
    }

    [HttpPost]
    public async Task<ActionResult<DeviceGroup>> Create([FromBody] CreateDeviceGroupRequest request, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.Name))
            return BadRequest("Group name is required.");

        var trimmedName = request.Name.Trim();
        if (trimmedName.Length > 200)
            return BadRequest("Group name cannot exceed 200 characters.");

        if (request.DatasetId == Guid.Empty)
            return BadRequest("Dataset ID is required.");

        bool isAdmin = User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin);

        if (_datasetApiClient != null)
        {
            var dataset = await _datasetApiClient.GetDatasetForUserAsync(request.DatasetId, GetBearerToken(), ct);
            if (dataset == null || (!isAdmin && !string.Equals(dataset.OwnerId, userId, StringComparison.OrdinalIgnoreCase)))
            {
                return BadRequest("Указанный датасет не существует или не принадлежит вашей учётной записи.");
            }
        }

        if (request.DeviceIds != null && request.DeviceIds.Count > 0 && !isAdmin)
        {
            var distinctDeviceIds = request.DeviceIds.Distinct().ToList();
            var ownedDeviceCount = await _dbContext.Devices
                .CountAsync(d => distinctDeviceIds.Contains(d.Id) && d.OwnerId == userId, ct);

            if (ownedDeviceCount != distinctDeviceIds.Count)
            {
                return BadRequest("Одно или несколько устройств не существуют или не принадлежат вашей учётной записи.");
            }
        }

        var group = new DeviceGroup
        {
            Id = Guid.NewGuid(),
            OwnerId = userId,
            Name = trimmedName,
            CalculationType = request.CalculationType,
            DatasetId = request.DatasetId,
            DeviceIds = request.DeviceIds ?? new List<Guid>(),
            CreatedAt = DateTimeOffset.UtcNow
        };

        _dbContext.DeviceGroups.Add(group);
        await _dbContext.SaveChangesAsync(ct);

        return Ok(group);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<DeviceGroup>> Update(Guid id, [FromBody] UpdateDeviceGroupRequest request, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var group = await _dbContext.DeviceGroups.FindAsync(new object[] { id }, ct);
        if (group == null)
            return NotFound("Group not found.");

        bool isAdmin = User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin);
        if (group.OwnerId != userId && !isAdmin)
        {
            return Forbid();
        }

        if (!string.IsNullOrWhiteSpace(request.Name))
        {
            var trimmedName = request.Name.Trim();
            if (trimmedName.Length > 200)
                return BadRequest("Group name cannot exceed 200 characters.");
            group.Name = trimmedName;
        }

        if (request.DatasetId != Guid.Empty && request.DatasetId != group.DatasetId)
        {
            if (_datasetApiClient != null)
            {
                var dataset = await _datasetApiClient.GetDatasetForUserAsync(request.DatasetId, GetBearerToken(), ct);
                if (dataset == null || (!isAdmin && !string.Equals(dataset.OwnerId, userId, StringComparison.OrdinalIgnoreCase)))
                {
                    return BadRequest("Указанный датасет не существует или не принадлежит вашей учётной записи.");
                }
            }
            group.DatasetId = request.DatasetId;
        }

        if (request.DeviceIds != null)
        {
            if (request.DeviceIds.Count > 0 && !isAdmin)
            {
                var distinctDeviceIds = request.DeviceIds.Distinct().ToList();
                var ownedDeviceCount = await _dbContext.Devices
                    .CountAsync(d => distinctDeviceIds.Contains(d.Id) && d.OwnerId == userId, ct);

                if (ownedDeviceCount != distinctDeviceIds.Count)
                {
                    return BadRequest("Одно или несколько устройств не существуют или не принадлежат вашей учётной записи.");
                }
            }
            group.DeviceIds = request.DeviceIds;
        }

        await _dbContext.SaveChangesAsync(ct);
        return Ok(group);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var group = await _dbContext.DeviceGroups.FindAsync(new object[] { id }, ct);
        if (group == null)
            return NotFound("Group not found.");

        if (group.OwnerId != userId && !User.IsInRole(AuthConstants.AdminRole) && !User.HasScope(AuthPolicies.Admin))
        {
            return Forbid();
        }

        var logs = await _dbContext.GroupTelemetryLogs.Where(l => l.GroupId == id).ToListAsync(ct);
        _dbContext.GroupTelemetryLogs.RemoveRange(logs);

        _dbContext.DeviceGroups.Remove(group);
        await _dbContext.SaveChangesAsync(ct);

        return NoContent();
    }

    [HttpGet("{id:guid}/history")]
    public async Task<ActionResult<List<GroupTelemetryLog>>> GetHistory(Guid id, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var group = await _dbContext.DeviceGroups.FindAsync(new object[] { id }, ct);
        if (group == null)
            return NotFound("Group not found.");

        if (group.OwnerId != userId && !User.IsInRole(AuthConstants.AdminRole) && !User.HasScope(AuthPolicies.Admin))
        {
            return Forbid();
        }

        var logs = (await _dbContext.GroupTelemetryLogs
            .Where(l => l.GroupId == id)
            .ToListAsync(ct))
            .OrderByDescending(l => l.Timestamp)
            .ToList();

        return Ok(logs);
    }

    [HttpPost("{id:guid}/calculate")]
    public async Task<ActionResult<GroupTelemetryLog>> CalculateGroup(Guid id, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var group = await _dbContext.DeviceGroups.FindAsync(new object[] { id }, ct);
        if (group == null)
            return NotFound("Group not found.");

        bool isAdmin = User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin);
        if (group.OwnerId != userId && !isAdmin)
        {
            return Forbid();
        }

        var log = new GroupTelemetryLog
        {
            Id = Guid.NewGuid(),
            GroupId = group.Id,
            Timestamp = DateTimeOffset.UtcNow,
            Status = TelemetryStatus.Pending
        };

        _dbContext.GroupTelemetryLogs.Add(log);
        await _dbContext.SaveChangesAsync(ct);

        try
        {
            if (_datasetApiClient == null)
            {
                throw new InvalidOperationException("DatasetApiClient is not configured.");
            }

            // 1. Fetch template dataset
            var dataset = await _datasetApiClient.GetDatasetAsync(group.DatasetId);

            // Defense-in-depth: Ensure dataset owner matches group owner
            if (!isAdmin && !string.IsNullOrEmpty(dataset.OwnerId) && !string.IsNullOrEmpty(group.OwnerId) &&
                !string.Equals(dataset.OwnerId, group.OwnerId, StringComparison.OrdinalIgnoreCase))
            {
                _logger.LogWarning("Security violation: Group {GroupId} owner {GroupOwner} attempted calculation with foreign dataset {DatasetId} owned by {DatasetOwner}",
                    group.Id, group.OwnerId, group.DatasetId, dataset.OwnerId);
                log.Status = TelemetryStatus.CalculationError;
                log.ErrorMessage = "Access denied: dataset does not belong to group owner.";
                await _dbContext.SaveChangesAsync(ct);
                return Forbid();
            }

            // 2. Aggregate latest telemetry payloads from all devices in the group
            var datasetNode = JsonNode.Parse(dataset.InputJson) as JsonObject ?? new JsonObject();

            if (group.DeviceIds != null && group.DeviceIds.Count > 0)
            {
                foreach (var deviceId in group.DeviceIds)
                {
                    var device = await _dbContext.Devices.FirstOrDefaultAsync(d => d.Id == deviceId, ct);
                    if (device == null || (!isAdmin && !string.Equals(device.OwnerId, group.OwnerId, StringComparison.OrdinalIgnoreCase)))
                    {
                        _logger.LogWarning("Skipping unauthorized device {DeviceId} in group {GroupId}", deviceId, group.Id);
                        continue;
                    }

                    var deviceLogs = await _dbContext.TelemetryLogs
                        .Where(l => l.DeviceId == deviceId && !string.IsNullOrWhiteSpace(l.PayloadJson))
                        .ToListAsync(ct);
                    var latestDeviceLog = deviceLogs.OrderByDescending(l => l.Timestamp).FirstOrDefault();

                    if (latestDeviceLog != null && !string.IsNullOrWhiteSpace(latestDeviceLog.PayloadJson))
                    {
                        var telemetryNode = JsonNode.Parse(latestDeviceLog.PayloadJson);
                        if (telemetryNode is JsonObject telemetryObj)
                        {
                            foreach (var prop in telemetryObj)
                            {
                                datasetNode[prop.Key] = prop.Value?.DeepClone();
                            }
                        }
                    }
                }
            }

            var mergedInputJson = datasetNode.ToJsonString();
            log.MergedPayloadJson = mergedInputJson;

            // 3. Execute calculation via internal furnace client
            var outputJson = await _calculationClient.CalculateAsync(group.CalculationType, mergedInputJson);

            // 4. Parse output to extract efficiency
            var calculationResult = JsonSerializer.Deserialize<HeatBalanceResult>(outputJson, JsonOptions);
            var efficiency = calculationResult?.Efficiency ?? 0.0;

            // 5. Publish SaveRunCommand to record calculation in RunService
            var runOwnerId = !string.IsNullOrWhiteSpace(group.OwnerId) ? group.OwnerId : dataset.OwnerId;
            try
            {
                await _publishEndpoint.Publish(new SaveRunCommand
                {
                    DatasetId = group.DatasetId,
                    OwnerId = runOwnerId,
                    CalculationType = group.CalculationType,
                    InputJson = mergedInputJson,
                    OutputJson = outputJson,
                    Efficiency = efficiency
                }, ct);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not publish SaveRunCommand via message bus.");
            }

            // Direct HTTP save as reliable fallback
            await _runApiClient.SaveRunAsync(group.DatasetId, runOwnerId, outputJson, ct);

            // 6. Update log status to success
            log.Status = TelemetryStatus.Success;
            log.Efficiency = efficiency;
            log.ResultJson = outputJson;
            await _dbContext.SaveChangesAsync(ct);

            _logger.LogInformation("Successfully executed group calculation for group {GroupId}. Efficiency: {Efficiency}%", 
                group.Id, efficiency);

            return Ok(log);
        }
        catch (IoTCalculationValidationException ex)
        {
            _logger.LogWarning(ex, "Validation error during group calculation for group {GroupId}", group.Id);
            log.Status = TelemetryStatus.CalculationError;
            log.ErrorMessage = ex.Message;
            await _dbContext.SaveChangesAsync(ct);
            return BadRequest(new { error = ex.Message, log });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to execute group calculation for group {GroupId}", group.Id);
            log.Status = TelemetryStatus.CalculationError;
            log.ErrorMessage = ex.Message;
            await _dbContext.SaveChangesAsync(ct);
            return StatusCode(500, new { error = ex.Message, log });
        }
    }

    private string? GetBearerToken()
    {
        var authHeader = Request?.Headers.Authorization.ToString();
        if (!string.IsNullOrEmpty(authHeader) && authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            return authHeader["Bearer ".Length..].Trim();
        }
        return null;
    }
}

public sealed class CreateDeviceGroupRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(200)]
    public string Name { get; set; } = string.Empty;
    public CalculationType CalculationType { get; set; }
    public Guid DatasetId { get; set; }
    public List<Guid>? DeviceIds { get; set; }
}

public sealed class UpdateDeviceGroupRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(200)]
    public string? Name { get; set; }
    public Guid DatasetId { get; set; }
    public List<Guid>? DeviceIds { get; set; }
}
