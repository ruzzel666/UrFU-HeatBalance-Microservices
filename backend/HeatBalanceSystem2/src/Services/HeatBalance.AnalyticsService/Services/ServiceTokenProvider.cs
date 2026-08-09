using System.Net.Http.Json;
using System.Text.Json.Serialization;
using HeatBalance.Contracts;

namespace HeatBalance.AnalyticsService.Services;

public sealed class ServiceTokenProvider
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private string? _cachedToken;
    private DateTimeOffset _expiresAt = DateTimeOffset.MinValue;

    public ServiceTokenProvider(IHttpClientFactory httpClientFactory, IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
    }

    public async Task<string> GetTokenAsync(CancellationToken ct = default)
    {
        if (_cachedToken is not null && DateTimeOffset.UtcNow < _expiresAt.AddMinutes(-1))
            return _cachedToken;

        var authority = _configuration["Services:Auth"] ?? _configuration["Auth:Authority"] ?? "http://localhost:5001";
        var client = _httpClientFactory.CreateClient();
        
        try
        {
            var response = await client.PostAsync($"{authority.TrimEnd('/')}/connect/token",
                new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["grant_type"] = "client_credentials",
                    ["client_id"] = AuthConstants.RunServiceClientId,
                    ["client_secret"] = _configuration["Auth:RunServiceSecret"] ?? AuthConstants.RunServiceClientSecret,
                    ["scope"] = string.Join(' ', AuthConstants.RunServiceScopes)
                }), ct);

            if (response.IsSuccessStatusCode)
            {
                var payload = await response.Content.ReadFromJsonAsync<TokenResponse>(cancellationToken: ct);
                if (payload != null && !string.IsNullOrEmpty(payload.AccessToken))
                {
                    _cachedToken = payload.AccessToken;
                    _expiresAt = DateTimeOffset.UtcNow.AddSeconds(payload.ExpiresIn > 0 ? payload.ExpiresIn : 3600);
                    return _cachedToken;
                }
            }
        }
        catch
        {
            // Fallback if token server is unreachable in development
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
