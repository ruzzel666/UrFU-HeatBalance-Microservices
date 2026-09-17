using HeatBalance.RunService.Data;
using HeatBalance.RunService.Services;
using HeatBalance.RunService.Consumers;
using HeatBalance.ServiceDefaults;
using Microsoft.EntityFrameworkCore;
using MassTransit;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Runs")
                       ?? "Data Source=App_Data/runs.db";
Directory.CreateDirectory(Path.Combine(builder.Environment.ContentRootPath, "App_Data"));

builder.Services.AddDbContext<RunDbContext>(options => options.UseSqlite(connectionString));
builder.Services.AddHttpClient();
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
            cfg.ConfigureEndpoints(context);
        });
    }
    else
    {
        x.UsingInMemory((context, cfg) =>
        {
            cfg.ConfigureEndpoints(context);
        });
    }
});

builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<RunDbContext>();
    await db.Database.EnsureCreatedAsync();
}

app.UseHeatBalanceApiDefaults();
app.MapGet("/", () => Results.Ok(new { service = "runs" }));
app.Run();
