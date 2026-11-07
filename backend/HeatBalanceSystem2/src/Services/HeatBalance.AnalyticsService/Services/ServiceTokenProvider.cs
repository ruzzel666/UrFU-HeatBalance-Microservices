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

            response.EnsureSuccessStatusCode();
            var payload = await response.Content.ReadFromJsonAsync<TokenResponse>(cancellationToken: linkedCts.Token)
                          ?? throw new InvalidOperationException("Token response from Auth is empty.");

            if (string.IsNullOrEmpty(payload.AccessToken))
                throw new InvalidOperationException("Access token received from Auth is null or empty.");

            _cachedToken = payload.AccessToken;
            _expiresAt = DateTimeOffset.UtcNow.AddSeconds(payload.ExpiresIn > 0 ? payload.ExpiresIn : 3600);
            return _cachedToken;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to retrieve Analytics service token from {Authority}", authority);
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
