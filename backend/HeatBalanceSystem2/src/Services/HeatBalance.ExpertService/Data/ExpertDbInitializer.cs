using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace HeatBalance.ExpertService.Data;

public static class ExpertDbInitializer
{
    public static async Task InitializeAsync(
        IServiceProvider services,
        bool isPostgres,
        string connectionString,
        ILogger logger,
        CancellationToken ct = default)
    {
        if (isPostgres)
        {
            await EnsurePostgresDatabaseExistsAsync(connectionString, logger, ct);
        }

        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ExpertDbContext>();

        await db.Database.EnsureCreatedAsync(ct);

        if (!await db.Profiles.AnyAsync(ct))
        {
            await SeedKnowledgeBaseAsync(db, logger, ct);
        }
    }

    public static async Task ResetToSeedAsync(ExpertDbContext db, ILogger logger, CancellationToken ct = default)
    {
        db.Profiles.RemoveRange(db.Profiles);
        db.Questions.RemoveRange(db.Questions);
        db.GraphEdges.RemoveRange(db.GraphEdges);
        db.Rules.RemoveRange(db.Rules);
        db.BalanceArticles.RemoveRange(db.BalanceArticles);
        db.FurnaceCatalog.RemoveRange(db.FurnaceCatalog);
        await db.SaveChangesAsync(ct);

        await SeedKnowledgeBaseAsync(db, logger, ct);
    }

    public static async Task SeedKnowledgeBaseAsync(ExpertDbContext db, ILogger? logger = null, CancellationToken ct = default)
    {
        if (!await db.BalanceArticles.AnyAsync(ct))
            await db.BalanceArticles.AddRangeAsync(ExpertSeedData.GetArticles(), ct);

        if (!await db.Profiles.AnyAsync(ct))
            await db.Profiles.AddRangeAsync(ExpertSeedData.GetProfiles(), ct);

        if (!await db.Questions.AnyAsync(ct))
            await db.Questions.AddRangeAsync(ExpertSeedData.GetQuestions(), ct);

        if (!await db.GraphEdges.AnyAsync(ct))
            await db.GraphEdges.AddRangeAsync(ExpertSeedData.GetEdges(), ct);

        if (!await db.Rules.AnyAsync(ct))
            await db.Rules.AddRangeAsync(ExpertSeedData.GetRules(), ct);

        if (!await db.FurnaceCatalog.AnyAsync(ct))
            await db.FurnaceCatalog.AddRangeAsync(ExpertSeedData.GetFurnaceCatalog(), ct);

        await db.SaveChangesAsync(ct);
        logger?.LogInformation("Expert System Knowledge Base seeded (24 profiles, 28 questions, 42 edges, 33 rules, 15 articles, 16 catalog units).");
    }

    private static async Task EnsurePostgresDatabaseExistsAsync(string connectionString, ILogger logger, CancellationToken ct)
    {
        try
        {
            var builder = new NpgsqlConnectionStringBuilder(connectionString);
            var targetDb = builder.Database;
            if (string.IsNullOrWhiteSpace(targetDb))
                return;

            builder.Database = "postgres";
            await using var conn = new NpgsqlConnection(builder.ConnectionString);
            await conn.OpenAsync(ct);

            await using var checkCmd = new NpgsqlCommand("SELECT 1 FROM pg_database WHERE datname = @name;", conn);
            checkCmd.Parameters.AddWithValue("name", targetDb);
            var exists = await checkCmd.ExecuteScalarAsync(ct);

            if (exists is null)
            {
                var safeName = targetDb.Replace("\"", "\"\"");
                await using var createCmd = new NpgsqlCommand($"CREATE DATABASE \"{safeName}\";", conn);
                await createCmd.ExecuteNonQueryAsync(ct);
                logger.LogInformation("Created PostgreSQL database '{Database}'.", targetDb);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not auto-create PostgreSQL database; assuming it already exists.");
        }
    }
}
