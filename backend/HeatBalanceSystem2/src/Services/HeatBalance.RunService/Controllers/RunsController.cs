using System.Security.Claims;
using System.Text.Json;
using HeatBalance.Contracts;
using HeatBalance.RunService.Data;
using HeatBalance.RunService.Services;
using HeatBalance.ServiceDefaults;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HeatBalance.RunService.Controllers;

[ApiController]
[Route("api/v1/runs")]
public sealed class RunsController : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = false };

    private readonly RunDbContext _db;
    private readonly DatasetApiClient _datasetClient;
    private readonly FurnaceCalculationClient _furnaceClient;

    public RunsController(RunDbContext db, DatasetApiClient datasetClient, FurnaceCalculationClient furnaceClient)
    {
        _db = db;
        _datasetClient = datasetClient;
        _furnaceClient = furnaceClient;
    }

    [HttpGet]
    [Authorize(Policy = AuthPolicies.RunsRead)]
    public async Task<ActionResult<List<CalculationRunDto>>> GetAll(
        [FromQuery] bool all = false,
        [FromQuery] int limit = 100,
        [FromQuery] int offset = 0,
        CancellationToken ct = default)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var query = _db.CalculationRuns.AsNoTracking();

        bool canViewAll = all && (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin));
        if (!canViewAll)
            query = query.Where(x => x.OwnerId == userId);

        int take = System.Math.Clamp(limit, 1, 500);
        int skip = System.Math.Max(0, offset);

        var rows = await query
            .Select(x => new CalculationRunDto
            {
                Id = x.Id,
                InputDataSetId = x.InputDataSetId,
                OwnerId = x.OwnerId,
                ExecutedAt = x.ExecutedAt,
                ResultJson = x.ResultJson,
                Notes = x.Notes
            })
            .ToListAsync(ct);

        return rows
            .OrderByDescending(x => x.ExecutedAt)
            .Skip(skip)
            .Take(take)
            .ToList();
    }

    [HttpGet("summaries")]
    [Authorize(Policy = AuthPolicies.RunsRead)]
    public async Task<ActionResult<List<CalculationRunSummaryDto>>> GetSummaries(
        [FromQuery] bool all = false,
        [FromQuery] int limit = 200,
        [FromQuery] int offset = 0,
        CancellationToken ct = default)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var query = _db.CalculationRuns.AsNoTracking();

        bool canViewAll = all && (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin));
        if (!canViewAll)
            query = query.Where(x => x.OwnerId == userId);

        int take = System.Math.Clamp(limit, 1, 1000);
        int skip = System.Math.Max(0, offset);

        var rows = await query
            .Select(x => new CalculationRunSummaryDto
            {
                Id = x.Id,
                InputDataSetId = x.InputDataSetId,
                OwnerId = x.OwnerId,
                ExecutedAt = x.ExecutedAt,
                Notes = x.Notes
            })
            .ToListAsync(ct);

        return rows
            .OrderByDescending(x => x.ExecutedAt)
            .Skip(skip)
            .Take(take)
            .ToList();
    }

    [HttpPost]
    [Authorize(Policy = AuthPolicies.RunsExecute)]
    public async Task<ActionResult<CreateRunResponse>> Create([FromBody] CreateRunRequest request, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var userToken = GetBearerToken();
        if (userToken is null)
            return Unauthorized();

        DatasetDto dataset;
        try
        {
            dataset = await _datasetClient.GetDatasetAsync(request.InputDataSetId, userToken, ct);
        }
        catch (Exception ex)
        {
            return NotFound(new { error = ex.Message });
        }

        if (!CanAccessDataset(dataset, userId))
            return Forbid();

        HeatBalance.Math.HeatBalanceResult result;
        try
        {
            result = await _furnaceClient.CalculateAsync(dataset, ct);
        }
        catch (CalculationValidationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (Polly.CircuitBreaker.BrokenCircuitException)
        {
            return StatusCode(503, new { error = "Расчётный сервис временно недоступен. Повторите попытку через несколько секунд." });
        }
        catch (Exception ex)
        {
            return StatusCode(502, new { error = $"Ошибка при выполнении расчёта: {ex.Message}" });
        }
        var run = new CalculationRunEntity
        {
            InputDataSetId = dataset.Id,
            OwnerId = dataset.OwnerId,
            ResultJson = JsonSerializer.Serialize(result, JsonOptions),
            ExecutedAt = DateTimeOffset.UtcNow
        };

        _db.CalculationRuns.Add(run);
        await _db.SaveChangesAsync(ct);

        return Ok(new CreateRunResponse
        {
            RunId = run.Id,
            ResultJson = run.ResultJson
        });
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = AuthPolicies.RunsRead)]
    public async Task<ActionResult<CalculationRunDto>> GetById(Guid id, CancellationToken ct)
    {
        var run = await _db.CalculationRuns.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (run is null) return NotFound();
        if (!CanAccessRun(run)) return Forbid();

        return new CalculationRunDto
        {
            Id = run.Id,
            InputDataSetId = run.InputDataSetId,
            OwnerId = run.OwnerId,
            ExecutedAt = run.ExecutedAt,
            ResultJson = run.ResultJson,
            Notes = run.Notes
        };
    }

    [HttpGet("by-dataset/{datasetId:guid}")]
    [Authorize(Policy = AuthPolicies.RunsRead)]
    public async Task<ActionResult<List<CalculationRunDto>>> GetByDataset(Guid datasetId, [FromQuery] bool all = false, CancellationToken ct = default)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var query = _db.CalculationRuns.Where(x => x.InputDataSetId == datasetId);

        bool canViewAll = all && (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin));
        if (!canViewAll)
            query = query.Where(x => x.OwnerId == userId);

        var items = await query.ToListAsync(ct);
        return items
            .OrderByDescending(x => x.ExecutedAt)
            .Select(x => new CalculationRunDto
            {
                Id = x.Id,
                InputDataSetId = x.InputDataSetId,
                OwnerId = x.OwnerId,
                ExecutedAt = x.ExecutedAt,
                ResultJson = x.ResultJson,
                Notes = x.Notes
            })
            .ToList();
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = AuthPolicies.RunsDelete)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var run = await _db.CalculationRuns.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (run is null) return NotFound();
        if (!CanAccessRun(run)) return Forbid();

        _db.CalculationRuns.Remove(run);
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("by-owner/{ownerId}")]
    [Authorize(Policy = AuthPolicies.RunsDelete)]
    public async Task<IActionResult> DeleteByOwner(string ownerId, CancellationToken ct)
    {
        if (!User.IsInRole(AuthConstants.AdminRole) && !User.HasScope(AuthPolicies.Admin))
            return Forbid();

        var runs = await _db.CalculationRuns.Where(x => x.OwnerId == ownerId).ToListAsync(ct);
        _db.CalculationRuns.RemoveRange(runs);
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPost("internal-save")]
    [Authorize(Policy = AuthPolicies.RunsExecute)]
    public async Task<ActionResult<CalculationRunDto>> SaveInternal([FromBody] SaveInternalRunDto dto, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var isMachine = string.IsNullOrEmpty(userId);
        var isAdmin = User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin);

        var ownerId = (!isMachine && !isAdmin) 
            ? (userId ?? "anonymous") 
            : (!string.IsNullOrWhiteSpace(dto.OwnerId) ? dto.OwnerId : (userId ?? "system"));

        var run = new CalculationRunEntity
        {
            Id = Guid.NewGuid(),
            InputDataSetId = dto.DatasetId,
            OwnerId = ownerId,
            ExecutedAt = DateTimeOffset.UtcNow,
            ResultJson = dto.OutputJson ?? "{}",
            Notes = dto.Notes ?? "IoT Automated Run"
        };

        _db.CalculationRuns.Add(run);
        await _db.SaveChangesAsync(ct);

        return Ok(new CalculationRunDto
        {
            Id = run.Id,
            InputDataSetId = run.InputDataSetId,
            OwnerId = run.OwnerId,
            ExecutedAt = run.ExecutedAt,
            ResultJson = run.ResultJson,
            Notes = run.Notes
        });
    }

    private bool CanAccessRun(CalculationRunEntity run)
    {
        if (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin))
            return true;

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return run.OwnerId == userId;
    }

    private bool CanAccessDataset(DatasetDto dataset, string userId)
    {
        if (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin))
            return true;

        return dataset.OwnerId == userId;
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

public sealed class SaveInternalRunDto
{
    public Guid DatasetId { get; set; }
    public string? OwnerId { get; set; }
    public string? OutputJson { get; set; }
    public string? Notes { get; set; }
}
