using System.Security.Claims;
using System.Text.Json;
using HeatBalance.Contracts;
using HeatBalance.ExpertService.Data;
using HeatBalance.ExpertService.Models;
using HeatBalance.ExpertService.Services;
using HeatBalance.ServiceDefaults;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HeatBalance.ExpertService.Controllers;

[ApiController]
[Route("api/v1/expert")]
public sealed class ExpertController : ControllerBase
{
    private readonly ExpertDbContext _db;
    private readonly ExpertInferenceEngine _engine;

    public ExpertController(ExpertDbContext db, ExpertInferenceEngine engine)
    {
        _db = db;
        _engine = engine;
    }

    [HttpGet("metadata")]
    [Authorize(Policy = AuthPolicies.ExpertRead)]
    public async Task<ActionResult<ExpertMetadataDto>> GetMetadata(CancellationToken ct)
    {
        var metadata = await _engine.GetMetadataAsync(ct);
        return Ok(metadata);
    }

    [HttpGet("example")]
    [Authorize(Policy = AuthPolicies.ExpertRead)]
    public async Task<ActionResult<object>> GetBenchmarkExample(CancellationToken ct)
    {
        var request = new ExpertEvaluateRequest
        {
            UnitName = "Камерная сушильная печь СБК-Рециркул (эталон ТИМ)",
            FurnaceKey = "chamber",
            EnergyCarrier = "Природный газ",
            Level2Answer = "Да",
            Level3Answer = "Да",
            TareAndLining = "Тяжёлая тара/тележка + кирпичная кладка",
            FeedstockState = "Цеховая температура (0..25 °C)",
            SelectedCatalogCode = "A04",
            W1Start = 8.0,
            W2End = 2.0,
            T2Exhaust = 230.0,
            Alpha = 1.15,
            DeltaAlpha = 0.30,
            MaterialTempStart = 15.0
        };

        var result = await _engine.EvaluateAsync(request, ct);
        return Ok(new { inputs = request, result });
    }

    [HttpPost("evaluate")]
    [Authorize(Policy = AuthPolicies.ExpertRead)]
    public async Task<ActionResult<ExpertEvaluateResponse>> Evaluate([FromBody] ExpertEvaluateRequest request, CancellationToken ct)
    {
        var validationError = ValidateEvaluateRequest(request);
        if (validationError is not null)
            return BadRequest(new { error = validationError });

        var result = await _engine.EvaluateAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("consultations")]
    [Authorize(Policy = AuthPolicies.ExpertWrite)]
    public async Task<ActionResult<ConsultationDetailDto>> CreateConsultation([FromBody] ExpertEvaluateRequest request, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var validationError = ValidateEvaluateRequest(request);
        if (validationError is not null)
            return BadRequest(new { error = validationError });

        var userName = User.FindFirstValue("name") ?? User.FindFirstValue(ClaimTypes.Email) ?? userId;
        var result = await _engine.EvaluateAsync(request, ct);

        var entity = new ExpertConsultationEntity
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            UserName = userName,
            UnitName = result.UnitName,
            FurnaceKey = result.FurnaceKey,
            CalculationType = result.CalculationType,
            ResolvedProfileCode = result.ResolvedProfileCode,
            ResolvedProfileName = result.ResolvedProfileName,
            VerificationStatus = result.VerificationStatus,
            InputsJson = JsonSerializer.Serialize(request),
            ResultSnapshotJson = JsonSerializer.Serialize(result),
            CreatedAt = DateTime.UtcNow
        };

        _db.Consultations.Add(entity);
        await _db.SaveChangesAsync(ct);

        return Ok(new ConsultationDetailDto
        {
            Id = entity.Id,
            UserId = entity.UserId,
            UserName = entity.UserName,
            CreatedAt = entity.CreatedAt,
            Inputs = request,
            Result = result
        });
    }

    private static string? ValidateEvaluateRequest(ExpertEvaluateRequest? req)
    {
        if (req is null) return "Тело запроса обязательно.";
        if (!string.IsNullOrEmpty(req.UnitName) && req.UnitName.Trim().Length > 256)
            return "Наименование установки (unitName) не может превышать 256 символов.";
        if (!double.IsFinite(req.W1Start) || !double.IsFinite(req.W2End) ||
            !double.IsFinite(req.T2Exhaust) || !double.IsFinite(req.Alpha) ||
            !double.IsFinite(req.DeltaAlpha) || !double.IsFinite(req.MaterialTempStart))
            return "Все числовые параметры должны быть конечными числами (NaN и Infinity недопустимы).";
        return null;
    }

    [HttpGet("consultations")]
    [Authorize(Policy = AuthPolicies.ExpertRead)]
    public async Task<ActionResult<List<ConsultationSummaryDto>>> GetConsultations([FromQuery] bool all, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        bool canViewAll = all && (User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin));

        var query = _db.Consultations.AsNoTracking();
        if (!canViewAll)
            query = query.Where(c => c.UserId == userId);

        var items = await query
            .OrderByDescending(c => c.CreatedAt)
            .Take(100)
            .Select(c => new ConsultationSummaryDto
            {
                Id = c.Id,
                UserId = c.UserId,
                UserName = c.UserName,
                UnitName = c.UnitName,
                FurnaceKey = c.FurnaceKey,
                CalculationType = c.CalculationType,
                ResolvedProfileCode = c.ResolvedProfileCode,
                ResolvedProfileName = c.ResolvedProfileName,
                VerificationStatus = c.VerificationStatus,
                CreatedAt = c.CreatedAt
            })
            .ToListAsync(ct);

        return Ok(items);
    }

    [HttpGet("consultations/{id:guid}")]
    [Authorize(Policy = AuthPolicies.ExpertRead)]
    public async Task<ActionResult<ConsultationDetailDto>> GetConsultationById(Guid id, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var entity = await _db.Consultations.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (entity is null)
            return NotFound();

        bool isAdmin = User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin);
        if (!isAdmin && entity.UserId != userId)
            return Forbid();

        var inputs = JsonSerializer.Deserialize<ExpertEvaluateRequest>(entity.InputsJson) ?? new();
        var result = JsonSerializer.Deserialize<ExpertEvaluateResponse>(entity.ResultSnapshotJson) ?? new();

        return Ok(new ConsultationDetailDto
        {
            Id = entity.Id,
            UserId = entity.UserId,
            UserName = entity.UserName,
            CreatedAt = entity.CreatedAt,
            Inputs = inputs,
            Result = result
        });
    }

    [HttpDelete("consultations/{id:guid}")]
    [Authorize(Policy = AuthPolicies.ExpertWrite)]
    public async Task<IActionResult> DeleteConsultation(Guid id, CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized();

        var entity = await _db.Consultations.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (entity is null)
            return NotFound();

        bool isAdmin = User.IsInRole(AuthConstants.AdminRole) || User.HasScope(AuthPolicies.Admin);
        if (!isAdmin && entity.UserId != userId)
            return Forbid();

        _db.Consultations.Remove(entity);
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }
}
