using HeatBalance.AnalyticsService.Services;
using HeatBalance.ServiceDefaults;

var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("AnalyticsService");

// Configure HTTP Clients & Services
builder.Services.AddHttpClient("", client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
});
builder.Services.AddSingleton<ServiceTokenProvider>();
builder.Services.AddTransient<RunServiceClient>();
builder.Services.AddTransient<DatasetServiceClient>();
builder.Services.AddTransient<IoTServiceClient>();
builder.Services.AddTransient<AnalyticsEngine>();
builder.Services.AddMemoryCache();

builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();

app.UseHeatBalanceApiDefaults();

app.MapGet("/health", () => Results.Ok(new { status = "Healthy", service = "Analytics" }));
app.MapGet("/", () => Results.Ok(new { service = "analytics" }));

app.Run();
