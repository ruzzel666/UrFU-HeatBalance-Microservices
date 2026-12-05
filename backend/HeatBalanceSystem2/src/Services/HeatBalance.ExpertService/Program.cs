using HeatBalance.ExpertService.Data;
using HeatBalance.ExpertService.Services;
using HeatBalance.ServiceDefaults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;

var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("ExpertService");

var dbProvider = builder.Configuration["Database:Provider"] ?? "Sqlite";
var isPostgres = dbProvider.Equals("Postgres", StringComparison.OrdinalIgnoreCase) ||
                 dbProvider.Equals("Npgsql", StringComparison.OrdinalIgnoreCase);

var connectionString = isPostgres
    ? (builder.Configuration.GetConnectionString("Postgres") ?? "Host=localhost;Port=5432;Database=heat_balance_expert;Username=postgres;Password=postgres")
    : (builder.Configuration.GetConnectionString("Sqlite") ?? "Data Source=App_Data/expert.db");

if (!isPostgres)
{
    Directory.CreateDirectory(Path.Combine(builder.Environment.ContentRootPath, "App_Data"));
}

builder.Services.AddDbContext<ExpertDbContext>(options =>
{
    if (isPostgres)
        options.UseNpgsql(connectionString);
    else
        options.UseSqlite(connectionString);
});

builder.Services.AddScoped<ExpertInferenceEngine>();
builder.Services.AddHealthChecks().AddCheck<ExpertDbHealthCheck>("database");
builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();

await ExpertDbInitializer.InitializeAsync(app.Services, isPostgres, connectionString, app.Logger);

app.UseHeatBalanceApiDefaults();
app.MapGet("/", () => Results.Ok(new { service = "expert" }));
app.Run();

public sealed class ExpertDbHealthCheck(ExpertDbContext db) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        var canConnect = await db.Database.CanConnectAsync(cancellationToken);
        return canConnect
            ? HealthCheckResult.Healthy("Expert DB connected")
            : HealthCheckResult.Unhealthy("Cannot connect to expert database");
    }
}
