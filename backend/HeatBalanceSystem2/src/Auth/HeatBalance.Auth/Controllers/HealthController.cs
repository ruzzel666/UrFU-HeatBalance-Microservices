using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OpenIddict.Validation.AspNetCore;
using HeatBalance.Contracts;

namespace HeatBalance.Auth.Controllers;

[Authorize(AuthenticationSchemes = OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme)]
[ApiController]
[Route("api/auth/health")]
public sealed class HealthController : ControllerBase
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _config;

    public HealthController(IHttpClientFactory httpClientFactory, IConfiguration config)
    {
        _httpClientFactory = httpClientFactory;
        _config = config;
    }

    [HttpGet]
    public async Task<IActionResult> GetSystemHealth()
    {
        var services = new[]
        {
            new { Name = "Сервис аутентификации (Auth)", Url = (_config["Services:Auth"] ?? "http://127.0.0.1:5001").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Шлюз API (Gateway)", Url = (_config["Services:Gateway"] ?? "http://127.0.0.1:5000").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Сервис наборов данных (Dataset)", Url = (_config["Services:DatasetService"] ?? "http://127.0.0.1:5100").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Расчетный сервис (Run)", Url = (_config["Services:RunService"] ?? "http://127.0.0.1:5200").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Сервис отчетов (Report)", Url = (_config["Services:ReportService"] ?? "http://127.0.0.1:5300").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "IoT Сервис (IoT)", Url = (_config["Services:IoTService"] ?? "http://127.0.0.1:5400").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Сервис аналитики (Analytics)", Url = (_config["Services:AnalyticsService"] ?? "http://127.0.0.1:5007").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Конвейерная печь (Conveyor)", Url = (_config["Services:ConveyorKiln"] ?? "http://127.0.0.1:5101").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Камерная печь (Chamber)", Url = (_config["Services:ChamberKiln"] ?? "http://127.0.0.1:5102").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Электрическая печь (Electric)", Url = (_config["Services:ElectricKiln"] ?? "http://127.0.0.1:5103").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Сушильный барабан (Drum)", Url = (_config["Services:DrumDryer"] ?? "http://127.0.0.1:5104").Replace("localhost", "127.0.0.1") + "/health" },
            new { Name = "Экспертная система (Expert)", Url = (_config["Services:ExpertService"] ?? "http://127.0.0.1:5500").Replace("localhost", "127.0.0.1") + "/health" }
        };

        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(2);
        var isAdmin = User.IsInRole(AuthConstants.AdminRole);

        var tasks = services.Select(async svc =>
        {
            var status = "Offline";
            var details = "";
            var sw = System.Diagnostics.Stopwatch.StartNew();
            try
            {
                var response = await client.GetAsync(svc.Url);
                sw.Stop();
                if (response.IsSuccessStatusCode)
                {
                    status = "Healthy";
                }
                else
                {
                    status = "Unhealthy";
                    details = $"HTTP {(int)response.StatusCode}";
                }
            }
            catch (Exception ex)
            {
                sw.Stop();
                status = "Offline";
                details = isAdmin ? ex.Message : "Service unreachable";
            }

            return (object)new
            {
                name = svc.Name,
                url = isAdmin ? svc.Url : null,
                status = status,
                latencyMs = (int)sw.ElapsedMilliseconds,
                details = details
            };
        });

        var results = await Task.WhenAll(tasks);

        return Ok(results);
    }
}
