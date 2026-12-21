using System.Net.Http.Headers;
using System.Net.Http.Json;
using HeatBalance.AnalyticsService.Models;
using HeatBalance.Contracts;

namespace HeatBalance.AnalyticsService.Services;

public sealed class RunServiceClient
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ServiceTokenProvider _tokenProvider;
    private readonly ILogger<RunServiceClient> _logger;

    public RunServiceClient(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ServiceTokenProvider tokenProvider,
        ILogger<RunServiceClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _tokenProvider = tokenProvider;
        _logger = logger;
    }

    public bool LastFetchSucceeded { get; private set; } = true;

    public async Task<List<CalculationRunDto>> GetAllRunsAsync(string userToken, CancellationToken ct = default)
    {
        LastFetchSucceeded = false;
        var baseUrl = _configuration["Services:RunService"] ?? "http://127.0.0.1:5200";
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        
        if (!string.IsNullOrEmpty(userToken))
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", userToken);
        }
        else
        {
            var serviceToken = await _tokenProvider.GetTokenAsync(ct);
            if (!string.IsNullOrEmpty(serviceToken))
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", serviceToken);
        }

        try
        {
            using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
            using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

            var result = await client.GetFromJsonAsync<List<CalculationRunDto>>($"{baseUrl.TrimEnd('/')}/api/v1/runs", linkedCts.Token);
            LastFetchSucceeded = true;
            return result ?? new List<CalculationRunDto>();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to fetch runs from RunService at {BaseUrl}", baseUrl);
            return new List<CalculationRunDto>();
        }
    }
}
