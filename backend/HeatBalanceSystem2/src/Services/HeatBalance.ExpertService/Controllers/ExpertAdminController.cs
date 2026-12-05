using System.Text.Json;
using HeatBalance.Contracts;
using HeatBalance.ExpertService.Data;
using HeatBalance.ExpertService.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HeatBalance.ExpertService.Controllers;

[ApiController]
[Route("api/v1/expert/admin")]
[Authorize(Policy = AuthPolicies.Admin)]
public sealed class ExpertAdminController : ControllerBase
{
    private readonly ExpertDbContext _db;
    private readonly ILogger<ExpertAdminController> _logger;

    public ExpertAdminController(ExpertDbContext db, ILogger<ExpertAdminController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpGet("kb")]
    public async Task<ActionResult<AdminKnowledgeBaseDto>> GetKnowledgeBase(CancellationToken ct)
    {
        var profiles = await _db.Profiles.AsNoTracking().OrderBy(p => p.Code).ToListAsync(ct);
        var rules = await _db.Rules.AsNoTracking().OrderBy(r => r.RuleCode).ToListAsync(ct);
        var questions = await _db.Questions.AsNoTracking().OrderBy(q => q.Id).ToListAsync(ct);
        var edges = await _db.GraphEdges.AsNoTracking().OrderBy(e => e.EdgeCode).ToListAsync(ct);
        var articles = await _db.BalanceArticles.AsNoTracking().OrderBy(a => a.SortOrder).ToListAsync(ct);
        var catalog = await _db.FurnaceCatalog.AsNoTracking().OrderBy(c => c.Code).ToListAsync(ct);

        return Ok(new AdminKnowledgeBaseDto
        {
            Profiles = profiles.Select(p => new ProfileAdminDto
            {
                Code = p.Code,
                FurnaceKey = p.FurnaceKey,
                FurnaceTypeName = p.FurnaceTypeName,
                CalculationType = p.CalculationType,
                EnergyCarrier = p.EnergyCarrier,
                Node2Code = p.Node2Code,
                Level2Answer = p.Level2Answer,
                Level3Answer = p.Level3Answer,
                Name = p.Name,
                IncomingEquation = p.IncomingEquation,
                OutgoingEquation = p.OutgoingEquation,
                IncomingItemsSummary = p.IncomingItemsSummary,
                OutgoingItemsSummary = p.OutgoingItemsSummary,
                EfficiencyFormula = p.EfficiencyFormula,
                PhysicalJustification = p.PhysicalJustification,
                ActiveArticleCodes = ParseList(p.ActiveArticleCodesJson)
            }).ToList(),
            Rules = rules.Select(r => new RuleAdminDto
            {
                RuleCode = r.RuleCode,
                Category = r.Category,
                RuleKind = r.RuleKind,
                ConditionText = r.ConditionText,
                ConsequentText = r.ConsequentText,
                BalanceImpactText = r.BalanceImpactText,
                IsEnabled = r.IsEnabled,
                ThresholdValue = r.ThresholdValue,
                ThresholdOperator = r.ThresholdOperator,
                TargetMetric = r.TargetMetric,
                Severity = r.Severity
            }).ToList(),
            Questions = questions.Select(q => new QuestionDto
            {
                Id = q.Id,
                NodeCode = q.NodeCode,
                Level = q.Level,
                FurnaceKey = q.FurnaceKey,
                Node2Filter = q.Node2Filter,
                QuestionText = q.QuestionText,
                InputType = q.InputType,
                AnswerFieldKey = q.AnswerFieldKey,
                Options = ParseList(q.OptionsJson),
                HelperText = q.HelperText
            }).ToList(),
            Edges = edges.Select(e => new GraphEdgeDto
            {
                EdgeCode = e.EdgeCode,
                FromNode = e.FromNode,
                ToNode = e.ToNode,
                Tier = e.Tier,
                ConditionLabel = e.ConditionLabel,
                FactDescription = e.FactDescription,
                RuleCode = e.RuleCode
            }).ToList(),
            Articles = articles.Select(a => new ArticleAdminDto
            {
                Code = a.Code,
                SortOrder = a.SortOrder,
                IndexLabel = a.IndexLabel,
                Category = a.Category,
                NameAndPhysics = a.NameAndPhysics,
                DefaultRuleRef = a.DefaultRuleRef
            }).ToList(),
            Catalog = catalog.Select(c => new CatalogUnitAdminDto
            {
                Code = c.Code,
                BrandName = c.BrandName,
                FurnaceKey = c.FurnaceKey,
                FurnaceTypeName = c.FurnaceTypeName,
                CapacityTph = c.CapacityTph,
                WorkingTempC = c.WorkingTempC,
                EnergyCarrier = c.EnergyCarrier,
                HasRecirculation = c.HasRecirculation,
                ProfileCodesCsv = c.ProfileCodesCsv,
                FeatureNote = c.FeatureNote
            }).ToList()
        });
    }

    // === PROFILES ===
    [HttpPut("profiles/{code:int}")]
    public async Task<IActionResult> UpdateProfile(int code, [FromBody] ProfileAdminDto dto, CancellationToken ct)
    {
        var entity = await _db.Profiles.FirstOrDefaultAsync(p => p.Code == code, ct);
        if (entity is null) return NotFound();

        entity.Name = dto.Name;
        entity.IncomingEquation = dto.IncomingEquation;
        entity.OutgoingEquation = dto.OutgoingEquation;
        entity.IncomingItemsSummary = dto.IncomingItemsSummary;
        entity.OutgoingItemsSummary = dto.OutgoingItemsSummary;
        entity.EfficiencyFormula = dto.EfficiencyFormula;
        entity.PhysicalJustification = dto.PhysicalJustification;
        entity.ActiveArticleCodesJson = JsonSerializer.Serialize(dto.ActiveArticleCodes ?? []);

        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    // === RULES ===
    [HttpPost("rules")]
    public async Task<IActionResult> CreateRule([FromBody] RuleAdminDto dto, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(dto.RuleCode)) return BadRequest("RuleCode is required.");
        if (await _db.Rules.AnyAsync(r => r.RuleCode == dto.RuleCode, ct)) return Conflict("Rule already exists.");

        _db.Rules.Add(new ExpertRuleEntity
        {
            RuleCode = dto.RuleCode.Trim(),
            Category = dto.Category,
            RuleKind = dto.RuleKind,
            ConditionText = dto.ConditionText,
            ConsequentText = dto.ConsequentText,
            BalanceImpactText = dto.BalanceImpactText,
            IsEnabled = dto.IsEnabled,
            ThresholdValue = dto.ThresholdValue,
            ThresholdOperator = dto.ThresholdOperator,
            TargetMetric = dto.TargetMetric,
            Severity = dto.Severity
        });
        await _db.SaveChangesAsync(ct);
        return Ok();
    }

    [HttpPut("rules/{ruleCode}")]
    public async Task<IActionResult> UpdateRule(string ruleCode, [FromBody] RuleAdminDto dto, CancellationToken ct)
    {
        var entity = await _db.Rules.FirstOrDefaultAsync(r => r.RuleCode == ruleCode, ct);
        if (entity is null) return NotFound();

        entity.Category = dto.Category;
        entity.RuleKind = dto.RuleKind;
        entity.ConditionText = dto.ConditionText;
        entity.ConsequentText = dto.ConsequentText;
        entity.BalanceImpactText = dto.BalanceImpactText;
        entity.IsEnabled = dto.IsEnabled;
        entity.ThresholdValue = dto.ThresholdValue;
        entity.ThresholdOperator = dto.ThresholdOperator;
        entity.TargetMetric = dto.TargetMetric;
        entity.Severity = dto.Severity;

        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("rules/{ruleCode}")]
    public async Task<IActionResult> DeleteRule(string ruleCode, CancellationToken ct)
    {
        var entity = await _db.Rules.FirstOrDefaultAsync(r => r.RuleCode == ruleCode, ct);
        if (entity is null) return NotFound();

        _db.Rules.Remove(entity);
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    // === QUESTIONS ===
    [HttpPut("questions/{id:int}")]
    public async Task<IActionResult> UpdateQuestion(int id, [FromBody] QuestionDto dto, CancellationToken ct)
    {
        var entity = await _db.Questions.FirstOrDefaultAsync(q => q.Id == id, ct);
        if (entity is null) return NotFound();

        entity.QuestionText = dto.QuestionText;
        entity.OptionsJson = JsonSerializer.Serialize(dto.Options ?? []);
        entity.HelperText = dto.HelperText;

        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    // === EDGES ===
    [HttpPut("edges/{edgeCode}")]
    public async Task<IActionResult> UpdateEdge(string edgeCode, [FromBody] GraphEdgeDto dto, CancellationToken ct)
    {
        var entity = await _db.GraphEdges.FirstOrDefaultAsync(e => e.EdgeCode == edgeCode, ct);
        if (entity is null) return NotFound();

        entity.ConditionLabel = dto.ConditionLabel;
        entity.FactDescription = dto.FactDescription;
        entity.RuleCode = dto.RuleCode;

        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    // === BALANCE ARTICLES ===
    [HttpPut("articles/{code}")]
    public async Task<IActionResult> UpdateArticle(string code, [FromBody] ArticleAdminDto dto, CancellationToken ct)
    {
        var entity = await _db.BalanceArticles.FirstOrDefaultAsync(a => a.Code == code, ct);
        if (entity is null) return NotFound();

        entity.IndexLabel = dto.IndexLabel;
        entity.Category = dto.Category;
        entity.NameAndPhysics = dto.NameAndPhysics;
        entity.DefaultRuleRef = dto.DefaultRuleRef;

        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    // === CATALOG FURNACES ===
    [HttpPost("catalog")]
    public async Task<IActionResult> CreateCatalogUnit([FromBody] CatalogUnitAdminDto dto, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(dto.Code)) return BadRequest("Code is required.");
        if (await _db.FurnaceCatalog.AnyAsync(c => c.Code == dto.Code, ct)) return Conflict("Catalog unit already exists.");

        _db.FurnaceCatalog.Add(new ExpertFurnaceCatalogEntity
        {
            Code = dto.Code.Trim(),
            BrandName = dto.BrandName,
            FurnaceKey = dto.FurnaceKey,
            FurnaceTypeName = dto.FurnaceTypeName,
            CapacityTph = dto.CapacityTph,
            WorkingTempC = dto.WorkingTempC,
            EnergyCarrier = dto.EnergyCarrier,
            HasRecirculation = dto.HasRecirculation,
            ProfileCodesCsv = dto.ProfileCodesCsv,
            FeatureNote = dto.FeatureNote
        });
        await _db.SaveChangesAsync(ct);
        return Ok();
    }

    [HttpPut("catalog/{code}")]
    public async Task<IActionResult> UpdateCatalogUnit(string code, [FromBody] CatalogUnitAdminDto dto, CancellationToken ct)
    {
        var entity = await _db.FurnaceCatalog.FirstOrDefaultAsync(c => c.Code == code, ct);
        if (entity is null) return NotFound();

        entity.BrandName = dto.BrandName;
        entity.FurnaceKey = dto.FurnaceKey;
        entity.FurnaceTypeName = dto.FurnaceTypeName;
        entity.CapacityTph = dto.CapacityTph;
        entity.WorkingTempC = dto.WorkingTempC;
        entity.EnergyCarrier = dto.EnergyCarrier;
        entity.HasRecirculation = dto.HasRecirculation;
        entity.ProfileCodesCsv = dto.ProfileCodesCsv;
        entity.FeatureNote = dto.FeatureNote;

        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("catalog/{code}")]
    public async Task<IActionResult> DeleteCatalogUnit(string code, CancellationToken ct)
    {
        var entity = await _db.FurnaceCatalog.FirstOrDefaultAsync(c => c.Code == code, ct);
        if (entity is null) return NotFound();

        _db.FurnaceCatalog.Remove(entity);
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    // === RESET TO EXCEL SEED ===
    [HttpPost("reset-seed")]
    public async Task<IActionResult> ResetSeed(CancellationToken ct)
    {
        await ExpertDbInitializer.ResetToSeedAsync(_db, _logger, ct);
        return Ok(new { message = "База знаний ЭС успешно восстановлена к эталону." });
    }

    private static List<string> ParseList(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? [];
        }
        catch
        {
            return [];
        }
    }
}
