using HeatBalance.IoTService.Data;
using HeatBalance.IoTService.Consumers;
using HeatBalance.IoTService.Services;
using HeatBalance.ServiceDefaults;
using Microsoft.EntityFrameworkCore;
using MassTransit;

var builder = WebApplication.CreateBuilder(args);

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
builder.Services.AddHttpClient();
builder.Services.AddSingleton<ServiceTokenProvider>();
builder.Services.AddTransient<DatasetApiClient>();
builder.Services.AddTransient<FurnaceCalculationClient>();

// Configure MassTransit with RabbitMQ
builder.Services.AddMassTransit(x =>
{
    x.AddConsumer<TelemetryReceivedConsumer>();

    x.UsingRabbitMq((context, cfg) =>
    {
        var rabbitHost = builder.Configuration["MessageBroker:Host"] ?? "127.0.0.1";
        cfg.Host(rabbitHost, "/", h =>
        {
            h.Username("guest");
            h.Password("guest");
        });
        cfg.ConfigureEndpoints(context);
    });
});

builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();

// Ensure database is initialized and schema is up to date
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<IoTDbContext>();
    await db.Database.EnsureCreatedAsync();
    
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
        }
        else
        {
            // SQLite doesn't support IF NOT EXISTS for columns, so we catch the error
            try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE TelemetryLogs ADD COLUMN ResultJson TEXT"); } catch { }
            try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE TelemetryLogs ADD COLUMN Efficiency REAL"); } catch { }
            try { await db.Database.ExecuteSqlRawAsync("ALTER TABLE Devices ADD COLUMN SensorType INTEGER NOT NULL DEFAULT 0"); } catch { }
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
