using HeatBalance.ServiceDefaults;
var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("Gateway");
builder.Services.AddHeatBalanceDataProtection("HeatBalance.Gateway");

builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
        {
            if (string.IsNullOrEmpty(origin)) return false;
            try
            {
                var uri = new Uri(origin);
                var host = uri.Host.ToLowerInvariant();
                return host == "heatbalance.ru" ||
                       host.EndsWith(".heatbalance.ru") ||
                       host == "heatbalance.online" ||
                       host.EndsWith(".heatbalance.online") ||
                       host == "localhost" ||
                       host == "127.0.0.1";
            }
            catch
            {
                return false;
            }
        })
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials();
    });
});

builder.Services.AddReverseProxy().LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var app = builder.Build();
app.UseHeatBalanceSerilog();

app.UseCors("CorsPolicy");

app.MapReverseProxy();
app.MapGet("/", () => Results.Ok(new
{
    service = "gateway",
    routes = new[]
    {
        "/connect/*",
        "/api/datasets/*",
        "/api/runs/*",
        "/api/reports/*",
        "/api/conveyor/*",
        "/api/chamber/*",
        "/api/electric/*",
        "/api/drum/*"
    }
}));
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", service = "gateway", timestamp = DateTime.UtcNow }));
app.Run();

