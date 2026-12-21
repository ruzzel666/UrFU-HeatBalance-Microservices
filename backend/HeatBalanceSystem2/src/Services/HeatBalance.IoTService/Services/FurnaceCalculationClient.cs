using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using HeatBalance.Contracts;
using HeatBalance.Math;

namespace HeatBalance.IoTService.Services;

public sealed class FurnaceCalculationClient
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ServiceTokenProvider _tokenProvider;

    public FurnaceCalculationClient(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ServiceTokenProvider tokenProvider)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _tokenProvider = tokenProvider;
    }

    public async Task<string> CalculateAsync(CalculationType type, string inputJson, CancellationToken ct = default)
    {
        var routePrefix = type.ToRoutePrefix();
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
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        using var linkedCts = CancellationTokenSource.CreateLinkedTokenSource(ct, timeoutCts.Token);

        using var content = new StringContent(inputJson, System.Text.Encoding.UTF8, "application/json");
        var response = await client.PostAsync($"{baseUrl.TrimEnd('/')}/api/v1/calculate", content, linkedCts.Token);
        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync(linkedCts.Token);
            if (response.StatusCode == System.Net.HttpStatusCode.BadRequest)
            {
                throw new IoTCalculationValidationException($"Ошибка валидации расчёта: {error}");
            }
            throw new InvalidOperationException($"Furnace service error ({response.StatusCode}): {error}");
        }

        // Return the exact JSON string
        return await response.Content.ReadAsStringAsync(linkedCts.Token);
    }
}

public sealed class IoTCalculationValidationException : Exception
{
    public IoTCalculationValidationException(string message) : base(message) { }
}
