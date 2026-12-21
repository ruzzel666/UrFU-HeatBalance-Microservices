using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using HeatBalance.Contracts;
using HeatBalance.Math;
using Microsoft.Extensions.Logging;

namespace HeatBalance.RunService.Services;

public sealed class ServiceTokenProvider
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<ServiceTokenProvider> _logger;
    private string? _cachedToken;
    private DateTimeOffset _expiresAt = DateTimeOffset.MinValue;

    public ServiceTokenProvider(
        IHttpClientFactory httpClientFactory, 
        IConfiguration configuration,
        ILogger<ServiceTokenProvider> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<string> GetTokenAsync(CancellationToken ct = default)
    {
        if (_cachedToken is not null && DateTimeOffset.UtcNow < _expiresAt.AddMinutes(-1))
            return _cachedToken;

        var authority = _configuration["Auth:Authority"] ?? "http://localhost:5001";
        var client = _httpClientFactory.CreateClient("HeatBalanceResilient");
        client.Timeout = TimeSpan.FromSeconds(15);

        try
        {
            using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
            using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

            var secret = _configuration["Auth:RunServiceSecret"] 
                         ?? _configuration["Auth__RunServiceSecret"] 
                         ?? AuthConstants.RunServiceClientSecret;

            var response = await client.PostAsync($"{authority.TrimEnd('/')}/connect/token",
                new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["grant_type"] = "client_credentials",
                    ["client_id"] = AuthConstants.RunServiceClientId,
                    ["client_secret"] = secret,
                    ["scope"] = string.Join(' ', AuthConstants.RunServiceScopes)
                }), linkedCts.Token);

            response.EnsureSuccessStatusCode();
            var payload = await response.Content.ReadFromJsonAsync<TokenResponse>(cancellationToken: linkedCts.Token)
                          ?? throw new InvalidOperationException("Token response is empty.");

            _cachedToken = payload.AccessToken;
            _expiresAt = DateTimeOffset.UtcNow.AddSeconds(payload.ExpiresIn > 0 ? payload.ExpiresIn : 3600);
            return _cachedToken;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to retrieve service token from {Authority}", authority);
            throw;
        }
    }

    private sealed class TokenResponse
    {
        [JsonPropertyName("access_token")]
        public string AccessToken { get; set; } = string.Empty;

        [JsonPropertyName("expires_in")]
        public int ExpiresIn { get; set; }
    }
}

public sealed class FurnaceCalculationClient
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ServiceTokenProvider _tokenProvider;
    private readonly ILogger<FurnaceCalculationClient> _logger;

    public FurnaceCalculationClient(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ServiceTokenProvider tokenProvider,
        ILogger<FurnaceCalculationClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _tokenProvider = tokenProvider;
        _logger = logger;
    }

    public async Task<HeatBalanceResult> CalculateAsync(DatasetDto dataset, CancellationToken ct = default)
    {
        var routePrefix = dataset.CalculationType.ToRoutePrefix();
        var baseUrl = _configuration[$"Services:Furnaces:{routePrefix}"]
                      ?? routePrefix switch
                      {
                          "conveyor" => "http://127.0.0.1:5101",
                          "chamber" => "http://127.0.0.1:5102",
                          "electric" => "http://127.0.0.1:5103",
                          "drum" => "http://127.0.0.1:5104",
                          _ => throw new InvalidOperationException($"Furnace service URL is not configured for '{routePrefix}'.")
                      };

        var token = await _tokenProvider.GetTokenAsync(ct);
        var client = _httpClientFactory.CreateClient("HeatBalanceResilient");
        client.Timeout = TimeSpan.FromSeconds(15);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

        using var content = new StringContent(dataset.InputJson, System.Text.Encoding.UTF8, "application/json");
        var response = await client.PostAsync($"{baseUrl.TrimEnd('/')}/api/v1/calculate", content, linkedCts.Token);
        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync(linkedCts.Token);
            if (response.StatusCode == System.Net.HttpStatusCode.BadRequest)
            {
                _logger.LogWarning("Furnace calculation validation failed (400): {Error}", error);
                throw new CalculationValidationException(error);
            }
            _logger.LogError("Furnace calculation failed ({StatusCode}): {Error}", response.StatusCode, error);
            throw new InvalidOperationException($"Furnace service error ({response.StatusCode}): {error}");
        }

        var result = await response.Content.ReadFromJsonAsync<HeatBalanceResult>(JsonOptions, linkedCts.Token);
        return result ?? throw new InvalidOperationException("Calculation result was null.");
    }
}

public sealed class CalculationValidationException : Exception
{
    public CalculationValidationException(string message) : base(message) { }
}

public sealed class DatasetApiClient
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ServiceTokenProvider _tokenProvider;

    public DatasetApiClient(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ServiceTokenProvider tokenProvider)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _tokenProvider = tokenProvider;
    }

    public async Task<DatasetDto> GetDatasetAsync(Guid id, string userAccessToken, CancellationToken ct = default)
    {
        var baseUrl = _configuration["Services:Dataset"] ?? "http://localhost:5100";
        var client = _httpClientFactory.CreateClient("HeatBalanceResilient");
        client.Timeout = TimeSpan.FromSeconds(15);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", userAccessToken);

        using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

        return await client.GetFromJsonAsync<DatasetDto>($"{baseUrl.TrimEnd('/')}/api/v1/datasets/{id}", linkedCts.Token)
               ?? throw new InvalidOperationException("Dataset not found.");
    }
}

