using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace HeatBalance.IoTService.Services;

public sealed class RunApiClient
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ServiceTokenProvider _tokenProvider;
    private readonly ILogger<RunApiClient> _logger;

    public RunApiClient(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ServiceTokenProvider tokenProvider,
        ILogger<RunApiClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _tokenProvider = tokenProvider;
        _logger = logger;
    }

    public async Task SaveRunAsync(Guid datasetId, string ownerId, string outputJson, CancellationToken ct = default)
    {
        var baseUrl = _configuration["Services:RunService"] ?? _configuration["Services:Runs"] ?? "http://127.0.0.1:5200";
        try
        {
            var token = await _tokenProvider.GetTokenAsync(ct);
            var client = _httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(15);
            if (!string.IsNullOrEmpty(token))
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

            using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
            using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

            var payload = new
            {
                DatasetId = datasetId,
                OwnerId = ownerId,
                OutputJson = outputJson,
                Notes = "IoT Group Automated Run"
            };

            var response = await client.PostAsJsonAsync($"{baseUrl.TrimEnd('/')}/api/v1/runs/internal-save", payload, linkedCts.Token);
            if (response.IsSuccessStatusCode)
            {
                _logger.LogInformation("Successfully saved IoT calculation run in RunService via HTTP API.");
            }
            else
            {
                _logger.LogWarning("RunService responded with {StatusCode} on saving IoT run.", response.StatusCode);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to save calculation run via RunService HTTP API at {BaseUrl}", baseUrl);
        }
    }
}
