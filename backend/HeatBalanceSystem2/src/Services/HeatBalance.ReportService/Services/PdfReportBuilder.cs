using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using HeatBalance.Contracts;
using HeatBalance.Math;
using HeatBalance.ReportService.Models;
using HeatBalance.ReportService.Services.Exporters;

namespace HeatBalance.ReportService.Services;

public sealed class PdfReportBuilder
{
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };
    private readonly PdfReportExporter _pdfExporter = new();

    public byte[] Build(DatasetDto dataset, CalculationRunDto run)
    {
        var result = JsonSerializer.Deserialize<HeatBalanceResult>(run.ResultJson, JsonOptions)
                     ?? throw new InvalidOperationException("Не удалось прочитать результат расчёта.");

        var model = new ReportDataModel
        {
            DatasetName = dataset.Name,
            CalculationType = dataset.CalculationType,
            Comment = dataset.Comment,
            ExecutedAt = run.ExecutedAt,
            Result = result
        };

        return _pdfExporter.Generate(model);
    }
}

public sealed class RunApiClient
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;

    public RunApiClient(IHttpClientFactory httpClientFactory, IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
    }

    public async Task<CalculationRunDto> GetRunAsync(Guid runId, string userAccessToken, CancellationToken ct = default)
    {
        var baseUrl = _configuration["Services:Runs"] ?? "http://localhost:5200";
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", userAccessToken);

        using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

        return await client.GetFromJsonAsync<CalculationRunDto>($"{baseUrl.TrimEnd('/')}/api/v1/runs/{runId}", linkedCts.Token)
               ?? throw new InvalidOperationException("Run not found.");
    }
}

public sealed class DatasetApiClient
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;

    public DatasetApiClient(IHttpClientFactory httpClientFactory, IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
    }

    public async Task<DatasetDto> GetDatasetAsync(Guid datasetId, string userAccessToken, CancellationToken ct = default)
    {
        var baseUrl = _configuration["Services:Dataset"] ?? "http://localhost:5100";
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", userAccessToken);

        using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

        return await client.GetFromJsonAsync<DatasetDto>($"{baseUrl.TrimEnd('/')}/api/v1/datasets/{datasetId}", linkedCts.Token)
               ?? throw new InvalidOperationException("Dataset not found.");
    }
}
