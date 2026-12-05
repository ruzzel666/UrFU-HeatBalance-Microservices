using System.Security.Claims;
using FluentAssertions;
using HeatBalance.Contracts;
using HeatBalance.ExpertService.Controllers;
using HeatBalance.ExpertService.Data;
using HeatBalance.ExpertService.Models;
using HeatBalance.ExpertService.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace HeatBalance.Services.Tests;

public sealed class ExpertInferenceEngineTests
{
    private static async Task<(ExpertDbContext db, ExpertInferenceEngine engine)> CreateSeededAsync()
    {
        var options = new DbContextOptionsBuilder<ExpertDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        var db = new ExpertDbContext(options);
        await ExpertDbInitializer.SeedKnowledgeBaseAsync(db);
        return (db, new ExpertInferenceEngine(db));
    }

    [Fact]
    public async Task SeedKnowledgeBase_PopulatesCompleteExcelEntities()
    {
        var (db, _) = await CreateSeededAsync();

        (await db.Profiles.CountAsync()).Should().Be(24);
        (await db.Questions.CountAsync()).Should().Be(28);
        (await db.GraphEdges.CountAsync()).Should().Be(42);
        (await db.Rules.CountAsync()).Should().Be(33);
        (await db.BalanceArticles.CountAsync()).Should().Be(15);
        (await db.FurnaceCatalog.CountAsync()).Should().Be(16);
    }

    [Fact]
    public async Task Evaluate_BenchmarkProfile101_SynthesizesExpectedModelAndPrefill()
    {
        var (_, engine) = await CreateSeededAsync();

        var res = await engine.EvaluateAsync(new ExpertEvaluateRequest
        {
            UnitName = "СБК-Тест",
            FurnaceKey = "chamber",
            EnergyCarrier = "Природный газ",
            Level2Answer = "Да",
            Level3Answer = "Да",
            TareAndLining = "Тяжёлая тара/тележка + кирпичная кладка",
            FeedstockState = "Цеховая температура (0..25 °C)",
            W1Start = 8.0,
            W2End = 2.0,
            T2Exhaust = 230.0,
            Alpha = 1.15,
            DeltaAlpha = 0.30,
            MaterialTempStart = 15.0
        });

        res.ResolvedProfileCode.Should().Be(101);
        res.CalculationType.Should().Be(2);
        res.CalculatorRoute.Should().Be("/chamber-furnace");
        res.VerificationStatus.Should().Be("OK");
        res.ActiveEdgeCodes.Should().Contain(["F01", "F05", "F14", "F26", "F36", "F37", "F42"]);
        res.InferenceTrace.Should().HaveCount(10);
        res.ArticleMatrix.Should().HaveCount(15);
        res.ArticleMatrix.First(a => a.Code == "Q_rec").IsIncluded.Should().BeTrue();
        res.ArticleMatrix.First(a => a.Code == "Q5_top").IsIncluded.Should().BeTrue();
        res.ArticleMatrix.First(a => a.Code == "Q_ice").IsIncluded.Should().BeFalse();
        res.CatalogMatches.First(c => c.Code == "A04").MatchStatus.Should().Be("RECOMMENDED");
        res.CalculatorPrefill.InitialValues["initialMoisture"].Should().Be(8.0);
        res.CalculatorPrefill.InitialValues["recirculateTemp"].Should().Be(230.0);
    }

    [Theory]
    [InlineData("chamber", "Природный газ", "Нет", "Нет", 100, "/chamber-furnace", 2)]
    [InlineData("chamber", "Природный газ", "Да", "Да", 101, "/chamber-furnace", 2)]
    [InlineData("chamber", "Электрообогрев", "Да", "Нет", 102, "/chamber-furnace", 2)]
    [InlineData("chamber", "Природный газ", "Нет", "Да", 103, "/chamber-furnace", 2)]
    [InlineData("chamber", "Природный газ", "Да", "Нет", 104, "/chamber-furnace", 2)]
    [InlineData("chamber", "Электрообогрев", "Да", "Да", 105, "/chamber-furnace", 2)]
    [InlineData("conveyor", "Природный газ", "Да", "Нет", 106, "/conveyor-furnace", 1)]
    [InlineData("conveyor", "Природный газ", "Да", "Да", 107, "/conveyor-furnace", 1)]
    [InlineData("conveyor", "Природный газ", "Нет", "Нет", 108, "/conveyor-furnace", 1)]
    [InlineData("conveyor", "Природный газ", "Нет", "Да", 109, "/conveyor-furnace", 1)]
    [InlineData("conveyor", "Горячие отходящие газы", "Да", "Нет", 110, "/conveyor-furnace", 1)]
    [InlineData("conveyor", "Горячие отходящие газы", "Да", "Да", 111, "/conveyor-furnace", 1)]
    [InlineData("electric", "Электрообогрев", "Нет", "Нет", 112, "/electric-furnace", 3)]
    [InlineData("electric", "Электрообогрев", "Нет", "Да", 113, "/electric-furnace", 3)]
    [InlineData("electric", "Электрообогрев", "Да", "Нет", 114, "/electric-furnace", 3)]
    [InlineData("electric", "Электрообогрев", "Да", "Да", 115, "/electric-furnace", 3)]
    [InlineData("electric", "Горячие отходящие газы", "Да", "Нет", 116, "/electric-furnace", 3)]
    [InlineData("electric", "Горячие отходящие газы", "Да", "Да", 117, "/electric-furnace", 3)]
    [InlineData("drum", "Природный газ", "Да", "Нет", 118, "/drum-dryer", 4)]
    [InlineData("drum", "Природный газ", "Да", "Да", 119, "/drum-dryer", 4)]
    [InlineData("drum", "Природный газ", "Нет", "Нет", 120, "/drum-dryer", 4)]
    [InlineData("drum", "Природный газ", "Нет", "Да", 121, "/drum-dryer", 4)]
    [InlineData("drum", "Горячие отходящие газы", "Да", "Нет", 122, "/drum-dryer", 4)]
    [InlineData("drum", "Горячие отходящие газы", "Да", "Да", 123, "/drum-dryer", 4)]
    public async Task Evaluate_ResolvesAll24ProfilesCorrectly(
        string furnaceKey,
        string energyCarrier,
        string level2,
        string level3,
        int expectedCode,
        string expectedRoute,
        int expectedCalcType)
    {
        var (_, engine) = await CreateSeededAsync();

        var res = await engine.EvaluateAsync(new ExpertEvaluateRequest
        {
            FurnaceKey = furnaceKey,
            EnergyCarrier = energyCarrier,
            Level2Answer = level2,
            Level3Answer = level3
        });

        res.ResolvedProfileCode.Should().Be(expectedCode);
        res.CalculatorRoute.Should().Be(expectedRoute);
        res.CalculationType.Should().Be(expectedCalcType);
    }

    [Fact]
    public async Task Evaluate_AppliesLevel4And5ModifiersAndDynamicAdminRuleThresholds()
    {
        var (db, engine) = await CreateSeededAsync();

        // Модификаторы: бестарная сушка отключает Q5_pr, мёрзлое сырьё включает Q_ice
        var resMod = await engine.EvaluateAsync(new ExpertEvaluateRequest
        {
            FurnaceKey = "conveyor",
            EnergyCarrier = "Природный газ",
            Level2Answer = "Нет",
            Level3Answer = "Нет",
            TareAndLining = "Бестарная сушка (насыпью/на поду)",
            FeedstockState = "Мёрзлое сырьё (< 0 °C, +Q_лед)",
            MaterialTempStart = -10,
            T2Exhaust = 140
        });

        resMod.ArticleMatrix.First(a => a.Code == "Q5_pr").IsIncluded.Should().BeFalse();
        resMod.ArticleMatrix.First(a => a.Code == "Q_ice").IsIncluded.Should().BeTrue();
        resMod.VerificationStatus.Should().Be("OK");

        // Изменение порога D02 админом в БД (100 -> 150) должно сразу дать WARNING при t2 = 140
        var d02 = await db.Rules.FirstAsync(r => r.RuleCode == "D02");
        d02.ThresholdValue = 150;
        await db.SaveChangesAsync();

        var resAfterRuleEdit = await engine.EvaluateAsync(new ExpertEvaluateRequest
        {
            FurnaceKey = "conveyor",
            EnergyCarrier = "Природный газ",
            T2Exhaust = 140
        });

        resAfterRuleEdit.VerificationStatus.Should().Be("WARNING");
        resAfterRuleEdit.VerificationChecks.First(c => c.RuleCode == "D02").Status.Should().Be("WARNING");
    }

    [Fact]
    public async Task Controller_SavesAndIsolatesConsultationsAndAdminCanResetSeed()
    {
        var (db, engine) = await CreateSeededAsync();

        var controller = new ExpertController(db, engine);
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, "user-1"), new("sub", "user-1") };
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "Test")) }
        };

        var created = await controller.CreateConsultation(new ExpertEvaluateRequest
        {
            UnitName = "Моё сохранение",
            FurnaceKey = "drum",
            EnergyCarrier = "Горячие отходящие газы",
            Level2Answer = "Да",
            Level3Answer = "Да"
        }, CancellationToken.None);

        var ok = created.Result.Should().BeOfType<OkObjectResult>().Subject;
        var detail = ok.Value.Should().BeOfType<ConsultationDetailDto>().Subject;
        detail.Result.ResolvedProfileCode.Should().Be(123);

        var listResult = await controller.GetConsultations(false, CancellationToken.None);
        var list = listResult.Result.Should().BeOfType<OkObjectResult>().Subject.Value.Should().BeOfType<List<ConsultationSummaryDto>>().Subject;
        list.Should().ContainSingle(x => x.UnitName == "Моё сохранение");

        // Admin reset restores rule threshold while keeping consultations
        var admin = new ExpertAdminController(db, NullLogger<ExpertAdminController>.Instance);
        var rule = await db.Rules.FirstAsync(r => r.RuleCode == "D02");
        rule.ThresholdValue = 180;
        await db.SaveChangesAsync();

        await admin.ResetSeed(CancellationToken.None);
        (await db.Rules.FirstAsync(r => r.RuleCode == "D02")).ThresholdValue.Should().Be(100);
        (await db.Consultations.CountAsync()).Should().Be(1);
    }
}
