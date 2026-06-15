var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000", "http://127.0.0.1:3000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

builder.Services.AddReverseProxy().LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var app = builder.Build();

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
app.Run();

