using System.Net.Http.Json;
using System.Text.Json.Serialization;
using HeatBalance.Contracts;
using Microsoft.Extensions.Logging;

namespace HeatBalance.AnalyticsService.Services;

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

        var authority = _configuration["Services:Auth"] ?? _configuration["Auth:Authority"] ?? "http://localhost:5001";
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        
        try
        {
            using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
            using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

            var response = await client.PostAsync($"{authority.TrimEnd('/')}/connect/token",
                new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["grant_type"] = "client_credentials",
                    ["client_id"] = AuthConstants.RunServiceClientId,
                    ["client_secret"] = _configuration["Auth:RunServiceSecret"] ?? AuthConstants.RunServiceClientSecret,
                    ["scope"] = string.Join(' ', AuthConstants.RunServiceScopes)
                }), linkedCts.Token);

            if (response.IsSuccessStatusCode)
            {
                var payload = await response.Content.ReadFromJsonAsync<TokenResponse>(cancellationToken: linkedCts.Token);
                if (payload != null && !string.IsNullOrEmpty(payload.AccessToken))
                {
                    _cachedToken = payload.AccessToken;
                    _expiresAt = DateTimeOffset.UtcNow.AddSeconds(payload.ExpiresIn > 0 ? payload.ExpiresIn : 3600);
                    return _cachedToken;
                }
            }
            else
            {
                var errorBody = await response.Content.ReadAsStringAsync(linkedCts.Token);
                _logger.LogWarning("Failed to retrieve service token from {Authority}. Status: {StatusCode}, Body: {Error}", authority, response.StatusCode, errorBody);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception while requesting service token from {Authority}", authority);
        }

        return string.Empty;
    }

    private sealed class TokenResponse
    {
        [JsonPropertyName("access_token")]
        public string AccessToken { get; set; } = string.Empty;

        [JsonPropertyName("expires_in")]
        public int ExpiresIn { get; set; }
    }
}
