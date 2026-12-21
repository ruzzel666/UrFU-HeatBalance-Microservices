using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using HeatBalance.Contracts;
using HeatBalance.IoTService.Data;
using HeatBalance.IoTService.Data.Entities;
using HeatBalance.IoTService.Services;
using HeatBalance.ServiceDefaults;

namespace HeatBalance.IoTService.Controllers;

[ApiController]
[Route("api/v1/iot/devices")]
[Authorize]
public sealed class DevicesController : ControllerBase
{
    private readonly IoTDbContext _dbContext;
    private readonly DatasetApiClient? _datasetApiClient;

    public DevicesController(IoTDbContext dbContext, DatasetApiClient? datasetApiClient = null)
    {
        _dbContext = dbContext;
        _datasetApiClient = datasetApiClient;
    }

    [HttpGet]
    public async Task<ActionResult<List<IoTDevice>>> GetAll([FromQuery] bool all = false, CancellationToken ct = default)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var query = _dbContext.Devices.AsQueryable();

        bool canViewAll = all && (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin));
        if (!canViewAll)
        {
            query = query.Where(x => x.OwnerId == userId);
        }

        var devices = (await query.ToListAsync(ct)).OrderByDescending(x => x.CreatedAt).ToList();
        // Mask AccessToken for non-owner inspection (e.g. when admin views all devices)
        foreach (var d in devices)
        {
            if (d.OwnerId != userId)
            {
                d.AccessToken = "******";
            }
        }
        return Ok(devices);
    }

    [HttpPost]
    public async Task<ActionResult<IoTDevice>> Create([FromBody] CreateDeviceRequest request, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.Name))
            return BadRequest("Device name is required.");

        var trimmedName = request.Name.Trim();
        if (trimmedName.Length > 200)
            return BadRequest("Device name cannot exceed 200 characters.");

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

        var device = new IoTDevice
        {
            Id = Guid.NewGuid(),
            OwnerId = userId,
            Name = trimmedName,
            CalculationType = request.CalculationType,
            DatasetId = request.DatasetId,
            SensorType = request.SensorType,
            AccessToken = GenerateToken(),
            CreatedAt = DateTimeOffset.UtcNow
        };

        _dbContext.Devices.Add(device);
        await _dbContext.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetAll), new { id = device.Id }, device);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<IoTDevice>> Update(Guid id, [FromBody] UpdateDeviceRequest request, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var device = await _dbContext.Devices.FindAsync(new object[] { id }, ct);
        if (device == null)
            return NotFound("Device not found.");

        bool isAdmin = User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin);
        if (device.OwnerId != userId && !isAdmin)
        {
            return Forbid();
        }

        if (!string.IsNullOrWhiteSpace(request.Name))
        {
            var trimmedName = request.Name.Trim();
            if (trimmedName.Length > 200)
                return BadRequest("Device name cannot exceed 200 characters.");
            device.Name = trimmedName;
        }

        if (request.DatasetId != Guid.Empty && request.DatasetId != device.DatasetId)
        {
            if (_datasetApiClient != null)
            {
                var dataset = await _datasetApiClient.GetDatasetForUserAsync(request.DatasetId, GetBearerToken(), ct);
                if (dataset == null || (!isAdmin && !string.Equals(dataset.OwnerId, userId, StringComparison.OrdinalIgnoreCase)))
                {
                    return BadRequest("Указанный датасет не существует или не принадлежит вашей учётной записи.");
                }
            }
            device.DatasetId = request.DatasetId;
        }

        if (request.SensorType.HasValue)
            device.SensorType = request.SensorType.Value;

        await _dbContext.SaveChangesAsync(ct);
        return Ok(device);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var device = await _dbContext.Devices.FindAsync(new object[] { id }, ct);
        if (device == null)
            return NotFound("Device not found.");

        if (device.OwnerId != userId && !User.IsInRole(AuthConstants.AdminRole) && !User.HasScope(AuthPolicies.Admin))
        {
            return Forbid();
        }

        var logs = await _dbContext.TelemetryLogs.Where(l => l.DeviceId == id).ToListAsync(ct);
        _dbContext.TelemetryLogs.RemoveRange(logs);

        _dbContext.Devices.Remove(device);
        await _dbContext.SaveChangesAsync(ct);

        return NoContent();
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

    private static string GenerateToken()
    {
        var bytes = new byte[32];
        using (var rng = RandomNumberGenerator.Create())
        {
            rng.GetBytes(bytes);
        }
        return Convert.ToBase64String(bytes)
            .Replace("+", "")
            .Replace("/", "")
            .Replace("=", "")
            .Substring(0, 32);
    }
}

public sealed class CreateDeviceRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(200)]
    public string Name { get; set; } = string.Empty;
    public CalculationType CalculationType { get; set; }
    public Guid DatasetId { get; set; }
    public int SensorType { get; set; }
}

public sealed class UpdateDeviceRequest
{
    [System.ComponentModel.DataAnnotations.MaxLength(200)]
    public string? Name { get; set; }
    public Guid DatasetId { get; set; }
    public int? SensorType { get; set; }
}
