using System.Net.Http.Headers;
using System.Net.Http.Json;
using HeatBalance.Contracts;

namespace HeatBalance.AnalyticsService.Services;

public sealed class DatasetServiceClient
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ServiceTokenProvider _tokenProvider;
    private readonly ILogger<DatasetServiceClient> _logger;

    public DatasetServiceClient(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ServiceTokenProvider tokenProvider,
        ILogger<DatasetServiceClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _tokenProvider = tokenProvider;
        _logger = logger;
    }

    public bool LastFetchSucceeded { get; private set; } = true;

    public async Task<List<DatasetDto>> GetAllDatasetsAsync(string userToken, CancellationToken ct = default)
    {
        LastFetchSucceeded = false;
        var baseUrl = _configuration["Services:DatasetService"] ?? _configuration["Services:Dataset"] ?? "http://localhost:5100";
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

            var result = await client.GetFromJsonAsync<List<DatasetDto>>($"{baseUrl.TrimEnd('/')}/api/v1/datasets", linkedCts.Token);
            LastFetchSucceeded = true;
            return result ?? new List<DatasetDto>();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to fetch datasets from DatasetService at {BaseUrl}", baseUrl);
            return new List<DatasetDto>();
        }
    }
}
