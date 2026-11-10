using HeatBalance.IoTService.Data;
using HeatBalance.IoTService.Consumers;
using HeatBalance.IoTService.Services;
using HeatBalance.ServiceDefaults;
using Microsoft.EntityFrameworkCore;
using MassTransit;

var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("IoTService");

// Configure DB
var dbProvider = builder.Configuration["Database:Provider"] ?? "Sqlite";
var isPostgres = dbProvider.Equals("Postgres", StringComparison.OrdinalIgnoreCase) || 
                 dbProvider.Equals("Npgsql", StringComparison.OrdinalIgnoreCase);

var connectionString = isPostgres 
    ? (builder.Configuration.GetConnectionString("Postgres") ?? "Host=localhost;Port=5432;Database=heat_balance_iot;Username=postgres;Password=postgres")
    : (builder.Configuration.GetConnectionString("Sqlite") ?? "Data Source=App_Data/iot.db");

if (!isPostgres)
{
    Directory.CreateDirectory(Path.Combine(builder.Environment.ContentRootPath, "App_Data"));
}

builder.Services.AddDbContext<IoTDbContext>(options =>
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

// Configure services & HttpClients
builder.Services.AddHttpClient("", client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
});
builder.Services.AddSingleton<ServiceTokenProvider>();
builder.Services.AddTransient<DatasetApiClient>();
builder.Services.AddTransient<FurnaceCalculationClient>();
builder.Services.AddTransient<RunApiClient>();

// Configure MassTransit: RabbitMQ if Host is specified, otherwise InMemory
var rabbitHost = builder.Configuration["MessageBroker:Host"];
var useRabbit = !string.IsNullOrWhiteSpace(rabbitHost) && !rabbitHost.Equals("InMemory", StringComparison.OrdinalIgnoreCase);

builder.Services.AddMassTransit(x =>
{
    x.AddConsumer<TelemetryReceivedConsumer>();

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

builder.Services.AddHealthChecks().AddCheck<IoTDbHealthCheck>("database");
builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();

// Ensure database is initialized and schema is up to date
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<IoTDbContext>();
    try
    {
        await db.Database.MigrateAsync();
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "IoT database migration skipped or already applied.");
    }
    
    // Add new columns if they don't exist (manual migration for EnsureCreated-based projects)
    try
    {
        if (isPostgres)
        {
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE \"TelemetryLogs\" ADD COLUMN IF NOT EXISTS \"ResultJson\" text");
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE \"TelemetryLogs\" ADD COLUMN IF NOT EXISTS \"Efficiency\" double precision");
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE \"Devices\" ADD COLUMN IF NOT EXISTS \"SensorType\" integer NOT NULL DEFAULT 0");
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE \"Devices\" ADD COLUMN IF NOT EXISTS \"OwnerId\" text NOT NULL DEFAULT ''");
            await db.Database.ExecuteSqlRawAsync(
                "CREATE TABLE IF NOT EXISTS \"DeviceGroups\" (\"Id\" uuid NOT NULL PRIMARY KEY, \"Name\" text NOT NULL, \"CalculationType\" integer NOT NULL, \"DatasetId\" uuid NOT NULL, \"DeviceIds\" text NOT NULL, \"CreatedAt\" timestamp with time zone NOT NULL, \"OwnerId\" text NOT NULL DEFAULT '')");
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE \"DeviceGroups\" ADD COLUMN IF NOT EXISTS \"OwnerId\" text NOT NULL DEFAULT ''");
            await db.Database.ExecuteSqlRawAsync(
                "CREATE TABLE IF NOT EXISTS \"GroupTelemetryLogs\" (\"Id\" uuid NOT NULL PRIMARY KEY, \"GroupId\" uuid NOT NULL, \"Timestamp\" timestamp with time zone NOT NULL, \"MergedPayloadJson\" text NOT NULL, \"Status\" text NOT NULL, \"Efficiency\" double precision, \"ResultJson\" text, \"ErrorMessage\" text)");
        }
        else
        {
            // SQLite doesn't support IF NOT EXISTS for columns, so we catch the error
            try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE TelemetryLogs ADD COLUMN ResultJson TEXT"); } catch { }
            try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE TelemetryLogs ADD COLUMN Efficiency REAL"); } catch { }
            try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE Devices ADD COLUMN SensorType INTEGER NOT NULL DEFAULT 0"); } catch { }
            try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE Devices ADD COLUMN OwnerId TEXT NOT NULL DEFAULT ''"); } catch { }
            try { await db.Database.ExecuteSqlRawAsync("CREATE TABLE IF NOT EXISTS DeviceGroups (Id TEXT PRIMARY KEY, Name TEXT NOT NULL, CalculationType INTEGER NOT NULL, DatasetId TEXT NOT NULL, DeviceIds TEXT NOT NULL, CreatedAt TEXT NOT NULL, OwnerId TEXT NOT NULL DEFAULT '')"); } catch { }
            try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE DeviceGroups ADD COLUMN OwnerId TEXT NOT NULL DEFAULT ''"); } catch { }
            try { await db.Database.ExecuteSqlRawAsync("CREATE TABLE IF NOT EXISTS GroupTelemetryLogs (Id TEXT PRIMARY KEY, GroupId TEXT NOT NULL, Timestamp TEXT NOT NULL, MergedPayloadJson TEXT NOT NULL, Status TEXT NOT NULL, Efficiency REAL, ResultJson TEXT, ErrorMessage TEXT)"); } catch { }
        }
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Schema migration warning (columns may already exist).");
    }
}

app.UseHeatBalanceApiDefaults();
app.MapGet("/", () => Results.Ok(new { service = "iot" }));
app.Run();

public class IoTDbHealthCheck(HeatBalance.IoTService.Data.IoTDbContext db) : Microsoft.Extensions.Diagnostics.HealthChecks.IHealthCheck
{
    public async Task<Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult> CheckHealthAsync(
        Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckContext context, 
        CancellationToken cancellationToken = default)
    {
        var canConnect = await db.Database.CanConnectAsync(cancellationToken);
        return canConnect 
            ? Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult.Healthy("IoT DB connected")
            : Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult.Unhealthy("Cannot connect to IoT database");
    }
}
