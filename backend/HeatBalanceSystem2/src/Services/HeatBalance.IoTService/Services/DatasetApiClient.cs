using System.Net.Http.Headers;
using System.Net.Http.Json;
using HeatBalance.Contracts;

namespace HeatBalance.IoTService.Services;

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

    public async Task<DatasetDto> GetDatasetAsync(Guid id, CancellationToken ct = default)
    {
        var baseUrl = _configuration["Services:Dataset"] ?? "http://localhost:5100";
        var token = await _tokenProvider.GetTokenAsync(ct);
        var client = _httpClientFactory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        return await client.GetFromJsonAsync<DatasetDto>($"{baseUrl.TrimEnd('/')}/api/v1/datasets/{id}", ct)
               ?? throw new InvalidOperationException("Dataset not found.");
    }
}
