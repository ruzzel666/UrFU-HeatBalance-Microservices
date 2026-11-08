using HeatBalance.ReportService.Services;
using HeatBalance.ReportService.Services.Exporters;
using HeatBalance.ServiceDefaults;

var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("ReportService");

builder.Services.AddHttpClient("", client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
});

// Регистрация экспортёров отчётов и фабрики
builder.Services.AddSingleton<IReportExporter, PdfReportExporter>();
builder.Services.AddSingleton<IReportExporter, ExcelReportExporter>();
builder.Services.AddSingleton<IReportExporter, CsvReportExporter>();
builder.Services.AddSingleton<IReportExporter, XmlReportExporter>();
builder.Services.AddSingleton<IReportExporter, JsonReportExporter>();
builder.Services.AddSingleton<ReportExporterFactory>();

builder.Services.AddSingleton<PdfReportBuilder>();
builder.Services.AddScoped<RunApiClient>();
builder.Services.AddScoped<DatasetApiClient>();
builder.Services.AddHeatBalanceApiDefaults();
builder.Services.AddHeatBalanceJwtAuth(builder.Configuration);

var app = builder.Build();
app.UseHeatBalanceApiDefaults();
app.MapGet("/", () => Results.Ok(new { service = "reports" }));
app.Run();
