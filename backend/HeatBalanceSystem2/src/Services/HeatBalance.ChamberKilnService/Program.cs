using HeatBalance.Contracts;
using HeatBalance.ServiceDefaults;

var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("ChamberKilnService");
builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();
app.UseHeatBalanceApiDefaults();
app.MapGet("/", () => Results.Ok(new { service = "ChamberKiln", policy = AuthPolicies.ChamberCalculate }));
app.Run();
