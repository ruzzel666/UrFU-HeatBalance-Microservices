using HeatBalance.DatasetService.Data;
using HeatBalance.ServiceDefaults;
using Microsoft.EntityFrameworkCore;
using MassTransit;

var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("DatasetService");

var dbProvider = builder.Configuration["Database:Provider"] ?? "Sqlite";
var isPostgres = dbProvider.Equals("Postgres", StringComparison.OrdinalIgnoreCase) || 
                 dbProvider.Equals("Npgsql", StringComparison.OrdinalIgnoreCase);

var connectionString = isPostgres 
    ? (builder.Configuration.GetConnectionString("Postgres") ?? "Host=localhost;Port=5432;Database=heat_balance_datasets;Username=postgres;Password=postgres")
    : (builder.Configuration.GetConnectionString("Sqlite") ?? "Data Source=App_Data/datasets.db");

if (!isPostgres)
{
    Directory.CreateDirectory(Path.Combine(builder.Environment.ContentRootPath, "App_Data"));
}

builder.Services.AddDbContext<DatasetDbContext>(options =>
{
    if (isPostgres)
    {
        options.UseNpgsql(connectionString);
    }
    else
    {
        options.UseSqlite(connectionString);
    }
});

// Configure Caching: Redis if configured, otherwise in-memory distributed cache
var redisConnStr = builder.Configuration.GetConnectionString("Redis") ?? builder.Configuration["ConnectionStrings:Redis"];
if (!string.IsNullOrWhiteSpace(redisConnStr) && !redisConnStr.Equals("none", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddStackExchangeRedisCache(options =>
    {
        options.Configuration = redisConnStr;
        options.InstanceName = "Dataset_";
    });
}
else
{
    builder.Services.AddDistributedMemoryCache();
}

// Configure MassTransit: RabbitMQ if host is specified, otherwise InMemory
var rabbitHost = builder.Configuration["MessageBroker:Host"];
var useRabbit = !string.IsNullOrWhiteSpace(rabbitHost) && !rabbitHost.Equals("InMemory", StringComparison.OrdinalIgnoreCase);

builder.Services.AddMassTransit(x =>
{
    if (useRabbit)
    {
        x.UsingRabbitMq((context, cfg) =>
        {
            cfg.Host(rabbitHost, "/", h =>
            {
                h.Username(builder.Configuration["MessageBroker:Username"] ?? "guest");
                h.Password(builder.Configuration["MessageBroker:Password"] ?? "guest");
            });
            cfg.UseMessageRetry(r => r.Exponential(3, TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(10), TimeSpan.FromSeconds(2)));
            cfg.ConfigureEndpoints(context);
        });
    }
    else
    {
        x.UsingInMemory((context, cfg) =>
        {
            cfg.UseMessageRetry(r => r.Exponential(3, TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(10), TimeSpan.FromSeconds(2)));
            cfg.ConfigureEndpoints(context);
        });
    }
});

builder.Services.AddHealthChecks().AddCheck<DatasetDbHealthCheck>("database");
builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<DatasetDbContext>();
    try
    {
        await db.Database.MigrateAsync();
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Dataset database migration skipped or already applied.");
    }
}

app.UseHeatBalanceApiDefaults();
app.MapGet("/", () => Results.Ok(new { service = "datasets" }));
app.Run();

public class DatasetDbHealthCheck(DatasetDbContext db) : Microsoft.Extensions.Diagnostics.HealthChecks.IHealthCheck
{
    public async Task<Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult> CheckHealthAsync(
        Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckContext context, 
        CancellationToken cancellationToken = default)
    {
        var canConnect = await db.Database.CanConnectAsync(cancellationToken);
        return canConnect 
            ? Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult.Healthy("Datasets DB connected")
            : Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult.Unhealthy("Cannot connect to datasets database");
    }
}
