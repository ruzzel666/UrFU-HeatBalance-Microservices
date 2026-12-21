using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace HeatBalance.AnalyticsService.Services;

public record IoTGroupDto(
    Guid Id,
    string Name,
    int CalculationType,
    Guid DatasetId,
    List<Guid> DeviceIds,
    DateTimeOffset CreatedAt,
    string? OwnerId = null
);

public record IoTGroupLogDto(
    Guid Id,
    Guid GroupId,
    DateTimeOffset Timestamp,
    string MergedPayloadJson,
    JsonElement Status,
    double? Efficiency,
    string? ResultJson,
    string? ErrorMessage
)
{
    public bool IsSuccess =>
        (Status.ValueKind == JsonValueKind.Number && Status.TryGetInt32(out var v) && v == 1) ||
        (Status.ValueKind == JsonValueKind.String && (Status.GetString() == "Success" || Status.GetString() == "1"));
}

public record IoTDeviceDto(
    Guid Id,
    string Name,
    int CalculationType,
    Guid DatasetId,
    int SensorType,
    DateTimeOffset CreatedAt,
    DateTimeOffset? LastSeenAt,
    string? OwnerId = null
);

public record IoTTelemetryLogDto(
    Guid Id,
    Guid DeviceId,
    DateTimeOffset Timestamp,
    string PayloadJson,
    JsonElement Status,
    double? Efficiency,
    string? ResultJson,
    string? ErrorMessage
)
{
    public bool IsSuccess =>
        (Status.ValueKind == JsonValueKind.Number && Status.TryGetInt32(out var v) && v == 1) ||
        (Status.ValueKind == JsonValueKind.String && (Status.GetString() == "Success" || Status.GetString() == "1"));
}

public sealed class IoTServiceClient
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ServiceTokenProvider _tokenProvider;
    private readonly ILogger<IoTServiceClient> _logger;

    public IoTServiceClient(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ServiceTokenProvider tokenProvider,
        ILogger<IoTServiceClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _tokenProvider = tokenProvider;
        _logger = logger;
    }

    public bool LastFetchSucceeded { get; private set; } = true;

    public async Task<List<IoTGroupDto>> GetGroupsAsync(string userToken, CancellationToken ct = default)
    {
        LastFetchSucceeded = false;
        var baseUrl = _configuration["Services:IoTService"] ?? _configuration["Services:IoT"] ?? "http://localhost:5400";
        var client = CreateClient(userToken);
        try
        {
            var res = await client.GetFromJsonAsync<List<IoTGroupDto>>($"{baseUrl.TrimEnd('/')}/api/v1/iot/groups", ct);
            LastFetchSucceeded = true;
            return res ?? new List<IoTGroupDto>();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to fetch IoT groups");
            return new List<IoTGroupDto>();
        }
    }

    public async Task<List<IoTGroupLogDto>> GetGroupHistoryAsync(Guid groupId, string userToken, CancellationToken ct = default)
    {
        var baseUrl = _configuration["Services:IoTService"] ?? _configuration["Services:IoT"] ?? "http://localhost:5400";
        var client = CreateClient(userToken);
        try
        {
            var res = await client.GetFromJsonAsync<List<IoTGroupLogDto>>($"{baseUrl.TrimEnd('/')}/api/v1/iot/groups/{groupId}/history", ct);
            return res ?? new List<IoTGroupLogDto>();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to fetch IoT group history for group {GroupId}", groupId);
            return new List<IoTGroupLogDto>();
        }
    }

    public async Task<List<IoTDeviceDto>> GetDevicesAsync(string userToken, CancellationToken ct = default)
    {
        var baseUrl = _configuration["Services:IoTService"] ?? _configuration["Services:IoT"] ?? "http://localhost:5400";
        var client = CreateClient(userToken);
        try
        {
            var res = await client.GetFromJsonAsync<List<IoTDeviceDto>>($"{baseUrl.TrimEnd('/')}/api/v1/iot/devices", ct);
            return res ?? new List<IoTDeviceDto>();
        }
        catch (Exception ex)
        {
            LastFetchSucceeded = false;
            _logger.LogWarning(ex, "Failed to fetch IoT devices");
            return new List<IoTDeviceDto>();
        }
    }

    public async Task<List<IoTTelemetryLogDto>> GetDeviceTelemetryAsync(Guid deviceId, string userToken, CancellationToken ct = default)
    {
        var baseUrl = _configuration["Services:IoTService"] ?? _configuration["Services:IoT"] ?? "http://localhost:5400";
        var client = CreateClient(userToken);
        try
        {
            var res = await client.GetFromJsonAsync<List<IoTTelemetryLogDto>>($"{baseUrl.TrimEnd('/')}/api/v1/iot/telemetry/device/{deviceId}", ct);
            return res ?? new List<IoTTelemetryLogDto>();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to fetch telemetry for device {DeviceId}", deviceId);
            return new List<IoTTelemetryLogDto>();
        }
    }

    private HttpClient CreateClient(string userToken)
    {
        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        if (!string.IsNullOrEmpty(userToken))
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", userToken);
        }
        return client;
    }
}
