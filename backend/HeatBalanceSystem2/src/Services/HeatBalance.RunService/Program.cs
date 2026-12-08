using HeatBalance.RunService.Data;
using HeatBalance.RunService.Services;
using HeatBalance.RunService.Consumers;
using HeatBalance.ServiceDefaults;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using MassTransit;

var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("RunService");

var connectionString = builder.Configuration.GetConnectionString("Runs")
                       ?? "Data Source=App_Data/runs.db";
Directory.CreateDirectory(Path.Combine(builder.Environment.ContentRootPath, "App_Data"));

builder.Services.AddDbContext<RunDbContext>(options =>
    options.UseSqlite(connectionString)
           .ConfigureWarnings(w => w.Ignore(RelationalEventId.PendingModelChangesWarning)));
builder.Services.AddHttpClient("", client =>
{
    client.Timeout = TimeSpan.FromSeconds(30);
}).AddHeatBalanceResilience();

builder.Services.AddHttpClient("HeatBalanceResilient")
    .AddHeatBalanceResilience();
builder.Services.AddSingleton<ServiceTokenProvider>();
builder.Services.AddScoped<FurnaceCalculationClient>();
builder.Services.AddScoped<DatasetApiClient>();

// Configure MassTransit: RabbitMQ if Host is specified, otherwise InMemory
var rabbitHost = builder.Configuration["MessageBroker:Host"];
var useRabbit = !string.IsNullOrWhiteSpace(rabbitHost) && !rabbitHost.Equals("InMemory", StringComparison.OrdinalIgnoreCase);

builder.Services.AddMassTransit(x =>
{
    x.AddConsumer<DatasetDeletedConsumer>();
    x.AddConsumer<SaveRunConsumer>();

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

builder.Services.AddHealthChecks().AddCheck<RunDbHealthCheck>("database");
builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<RunDbContext>();
    try
    {
        await db.Database.MigrateAsync();
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Run database migration failed; ensuring database exists.");
        await db.Database.EnsureCreatedAsync();
    }
}

app.UseHeatBalanceApiDefaults();
app.MapGet("/", () => Results.Ok(new { service = "runs" }));
app.Run();

public class RunDbHealthCheck(RunDbContext db) : Microsoft.Extensions.Diagnostics.HealthChecks.IHealthCheck
{
    public async Task<Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult> CheckHealthAsync(
        Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckContext context, 
        CancellationToken cancellationToken = default)
    {
        var canConnect = await db.Database.CanConnectAsync(cancellationToken);
        return canConnect 
            ? Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult.Healthy("Runs DB connected") 
            : Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult.Unhealthy("Cannot connect to runs database");
    }
}
