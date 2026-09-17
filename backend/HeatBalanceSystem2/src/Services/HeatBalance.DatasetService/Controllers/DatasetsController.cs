using System.Security.Claims;
using System.Text.Json;
using HeatBalance.Contracts;
using HeatBalance.Contracts.Events;
using HeatBalance.DatasetService.Data;
using HeatBalance.ServiceDefaults;
using MassTransit;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;

namespace HeatBalance.DatasetService.Controllers;

[ApiController]
[Route("api/v1/datasets")]
public sealed class DatasetsController : ControllerBase
{
    private readonly DatasetDbContext _db;
    private readonly IDistributedCache _cache;
    private readonly IPublishEndpoint _publishEndpoint;
    private readonly ILogger<DatasetsController> _logger;

    public DatasetsController(
        DatasetDbContext db,
        IDistributedCache cache,
        IPublishEndpoint publishEndpoint,
        ILogger<DatasetsController> logger)
    {
        _db = db;
        _cache = cache;
        _publishEndpoint = publishEndpoint;
        _logger = logger;
    }

    [HttpGet]
    [Authorize(Policy = AuthPolicies.DatasetsRead)]
    public async Task<ActionResult<List<DatasetDto>>> GetMine([FromQuery] bool all, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        bool canViewAll = all && (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin));
        string cacheKey = canViewAll ? "all_datasets" : $"mine_{userId}";

        try
        {
            var cachedData = await _cache.GetStringAsync(cacheKey, ct);
            if (cachedData is not null)
            {
                var cachedList = JsonSerializer.Deserialize<List<DatasetDto>>(cachedData);
                if (cachedList is not null)
                {
                    return Ok(cachedList);
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to read datasets from cache for key {CacheKey}, falling back to database.", cacheKey);
        }

        var query = _db.InputDataSets.AsQueryable();
        if (!canViewAll)
        {
            query = query.Where(x => x.OwnerId == userId);
        }

        var items = await query.ToListAsync(ct);
        var resultList = items
            .OrderByDescending(x => x.UpdatedAt)
            .Select(x => x.ToDto())
            .ToList();

        try
        {
            var cacheOptions = new DistributedCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5)
            };
            await _cache.SetStringAsync(cacheKey, JsonSerializer.Serialize(resultList), cacheOptions, ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to write datasets to cache for key {CacheKey}.", cacheKey);
        }

        return resultList;
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = AuthPolicies.DatasetsRead)]
    public async Task<ActionResult<DatasetDto>> GetById(Guid id, CancellationToken ct)
    {
        var entity = await _db.InputDataSets.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();
        if (!CanAccess(entity)) return Forbid();
        return entity.ToDto();
    }

    [HttpPost]
    [Authorize(Policy = AuthPolicies.DatasetsWrite)]
    public async Task<ActionResult<DatasetDto>> Create([FromBody] CreateDatasetRequest request, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var entity = new InputDataSetEntity
        {
            OwnerId = userId,
            Name = request.Name,
            CalculationType = request.CalculationType,
            Comment = request.Comment,
            InputJson = request.InputJson
        };

        _db.InputDataSets.Add(entity);
        await _db.SaveChangesAsync(ct);

        await InvalidateUserCacheAsync(userId, ct);

        return CreatedAtAction(nameof(GetById), new { id = entity.Id }, entity.ToDto());
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = AuthPolicies.DatasetsWrite)]
    public async Task<ActionResult<DatasetDto>> Update(Guid id, [FromBody] UpdateDatasetRequest request, CancellationToken ct)
    {
        var entity = await _db.InputDataSets.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();
        if (!CanAccess(entity)) return Forbid();

        entity.Name = request.Name;
        entity.Comment = request.Comment;
        entity.InputJson = request.InputJson;
        entity.UpdatedAt = DateTimeOffset.UtcNow;
        await _db.SaveChangesAsync(ct);

        await InvalidateUserCacheAsync(entity.OwnerId, ct);

        return entity.ToDto();
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = AuthPolicies.DatasetsDelete)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var entity = await _db.InputDataSets.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();
        if (!CanAccess(entity)) return Forbid();

        _db.InputDataSets.Remove(entity);
        await _db.SaveChangesAsync(ct);

        await InvalidateUserCacheAsync(entity.OwnerId, ct);

        // Publish deletion event
        try
        {
            await _publishEndpoint.Publish(new DatasetDeletedEvent { DatasetId = id }, ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to publish DatasetDeletedEvent for DatasetId {Id}.", id);
        }

        return NoContent();
    }

    [HttpDelete("by-owner/{ownerId}")]
    [Authorize(Policy = AuthPolicies.DatasetsDelete)]
    public async Task<IActionResult> DeleteByOwner(string ownerId, CancellationToken ct)
    {
        if (!User.IsInRole(AuthConstants.AdminRole) && !User.HasScope(AuthPolicies.Admin))
            return Forbid();

        var datasets = await _db.InputDataSets.Where(x => x.OwnerId == ownerId).ToListAsync(ct);
        
        foreach (var dataset in datasets)
        {
            try
            {
                await _publishEndpoint.Publish(new DatasetDeletedEvent { DatasetId = dataset.Id }, ct);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to publish DatasetDeletedEvent for DatasetId {Id}.", dataset.Id);
            }
        }

        _db.InputDataSets.RemoveRange(datasets);
        await _db.SaveChangesAsync(ct);

        await InvalidateUserCacheAsync(ownerId, ct);

        return NoContent();
    }

    private async Task InvalidateUserCacheAsync(string userId, CancellationToken ct)
    {
        var cacheKeyMine = $"mine_{userId}";
        var cacheKeyAll = "all_datasets";
        try
        {
            await _cache.RemoveAsync(cacheKeyMine, ct);
            await _cache.RemoveAsync(cacheKeyAll, ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to invalidate user cache for user {UserId}.", userId);
        }
    }

    private bool CanAccess(InputDataSetEntity entity)
    {
        if (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin))
            return true;

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        
        if (userId == AuthConstants.RunServiceClientId)
            return true;

        return entity.OwnerId == userId;
    }
}
