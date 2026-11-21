using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using FluentAssertions;
using HeatBalance.Contracts;
using HeatBalance.IoTService.Controllers;
using HeatBalance.IoTService.Data;
using HeatBalance.IoTService.Data.Entities;
using HeatBalance.IoTService.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace HeatBalance.Services.Tests;

public class IoTDevicesControllerTests
{
    private readonly IoTDbContext _db;
    private readonly DevicesController _controller;

    public IoTDevicesControllerTests()
    {
        var options = new DbContextOptionsBuilder<IoTDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new IoTDbContext(options);

        _controller = new DevicesController(_db);
        SetUser("user-iot-1", isAdmin: false);
    }

    private void SetUser(string userId, bool isAdmin = false)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId),
            new("sub", userId)
        };
        if (isAdmin)
        {
            claims.Add(new Claim(ClaimTypes.Role, AuthConstants.AdminRole));
        }

        var identity = new ClaimsIdentity(claims, "TestAuth");
        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
    }

    [Fact]
    public async Task Create_ValidDevice_GeneratesUniqueTokenAndPersists()
    {
        var request = new CreateDeviceRequest
        {
            Name = "Датчик температуры зоны 1",
            CalculationType = CalculationType.ChamberKiln,
            DatasetId = Guid.NewGuid(),
            SensorType = 1
        };

        var result = await _controller.Create(request, CancellationToken.None);

        var created = result.Result.Should().BeOfType<CreatedAtActionResult>().Subject;
        var device = created.Value.Should().BeOfType<IoTDevice>().Subject;
        device.Name.Should().Be("Датчик температуры зоны 1");
        device.AccessToken.Should().NotBeNullOrWhiteSpace();
        device.OwnerId.Should().Be("user-iot-1");

        var inDb = await _db.Devices.FirstOrDefaultAsync(x => x.Id == device.Id);
        inDb.Should().NotBeNull();
    }

    [Fact]
    public async Task GetAll_NonAdmin_ReturnsOnlyUserDevices()
    {
        _db.Devices.AddRange(
            new IoTDevice { Id = Guid.NewGuid(), Name = "My Device", OwnerId = "user-iot-1", AccessToken = "tok-1", CalculationType = CalculationType.ChamberKiln, DatasetId = Guid.NewGuid(), SensorType = 1 },
            new IoTDevice { Id = Guid.NewGuid(), Name = "Other Device", OwnerId = "user-other", AccessToken = "tok-2", CalculationType = CalculationType.ChamberKiln, DatasetId = Guid.NewGuid(), SensorType = 1 }
        );
        await _db.SaveChangesAsync();

        var result = await _controller.GetAll(all: false, CancellationToken.None);

        var okResult = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var list = okResult.Value.Should().BeAssignableTo<IEnumerable<IoTDevice>>().Subject.ToList();
        list.Should().HaveCount(1);
        list[0].Name.Should().Be("My Device");
        list[0].AccessToken.Should().Be("tok-1");
    }

    [Fact]
    public async Task GetAll_AdminWithAllFlag_MasksTokenForOthers()
    {
        SetUser("admin-user", isAdmin: true);

        _db.Devices.AddRange(
            new IoTDevice { Id = Guid.NewGuid(), Name = "Admin Device", OwnerId = "admin-user", AccessToken = "admin-secret", CalculationType = CalculationType.ChamberKiln, DatasetId = Guid.NewGuid(), SensorType = 1 },
            new IoTDevice { Id = Guid.NewGuid(), Name = "Foreign Device", OwnerId = "foreign-user", AccessToken = "foreign-secret", CalculationType = CalculationType.ChamberKiln, DatasetId = Guid.NewGuid(), SensorType = 1 }
        );
        await _db.SaveChangesAsync();

        var result = await _controller.GetAll(all: true, CancellationToken.None);

        var okResult = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var list = okResult.Value.Should().BeAssignableTo<IEnumerable<IoTDevice>>().Subject.ToList();
        list.Should().HaveCount(2);

        var adminDev = list.First(x => x.OwnerId == "admin-user");
        adminDev.AccessToken.Should().Be("admin-secret");

        var foreignDev = list.First(x => x.OwnerId == "foreign-user");
        foreignDev.AccessToken.Should().Be("******");
    }

    [Fact]
    public async Task Create_ForeignDataset_ReturnsBadRequest()
    {
        var foreignDatasetId = Guid.NewGuid();
        var client = CreateMockDatasetApiClient(req =>
        {
            var dto = new DatasetDto
            {
                Id = foreignDatasetId,
                OwnerId = "foreign-user",
                Name = "Foreign Dataset",
                CalculationType = CalculationType.ChamberKiln,
                InputJson = "{}"
            };
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(dto)
            };
        });

        var controller = new DevicesController(_db, client);
        var identity = new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "user-iot-1"),
            new Claim("sub", "user-iot-1")
        }, "TestAuth");
        var httpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) };
        httpContext.Request.Headers.Authorization = "Bearer test-user-token";
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = httpContext
        };

        var request = new CreateDeviceRequest
        {
            Name = "Attacking Device",
            CalculationType = CalculationType.ChamberKiln,
            DatasetId = foreignDatasetId,
            SensorType = 1
        };

        var result = await controller.Create(request, CancellationToken.None);

        result.Result.Should().BeOfType<BadRequestObjectResult>();
    }

    [Fact]
    public async Task Create_OwnedDataset_Succeeds()
    {
        var ownedDatasetId = Guid.NewGuid();
        var client = CreateMockDatasetApiClient(req =>
        {
            var dto = new DatasetDto
            {
                Id = ownedDatasetId,
                OwnerId = "user-iot-1",
                Name = "Owned Dataset",
                CalculationType = CalculationType.ChamberKiln,
                InputJson = "{}"
            };
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(dto)
            };
        });

        var controller = new DevicesController(_db, client);
        var identity = new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "user-iot-1"),
            new Claim("sub", "user-iot-1")
        }, "TestAuth");
        var httpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) };
        httpContext.Request.Headers.Authorization = "Bearer test-user-token";
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = httpContext
        };

        var request = new CreateDeviceRequest
        {
            Name = "Valid Device",
            CalculationType = CalculationType.ChamberKiln,
            DatasetId = ownedDatasetId,
            SensorType = 1
        };

        var result = await controller.Create(request, CancellationToken.None);

        result.Result.Should().BeOfType<CreatedAtActionResult>();
    }

    [Fact]
    public async Task Update_ForeignDataset_ReturnsBadRequest()
    {
        var deviceId = Guid.NewGuid();
        var originalDatasetId = Guid.NewGuid();
        _db.Devices.Add(new IoTDevice
        {
            Id = deviceId,
            Name = "My Device",
            OwnerId = "user-iot-1",
            AccessToken = "tok-1",
            CalculationType = CalculationType.ChamberKiln,
            DatasetId = originalDatasetId,
            SensorType = 1
        });
        await _db.SaveChangesAsync();

        var foreignDatasetId = Guid.NewGuid();
        var client = CreateMockDatasetApiClient(req =>
        {
            var dto = new DatasetDto
            {
                Id = foreignDatasetId,
                OwnerId = "foreign-user",
                Name = "Foreign Dataset",
                CalculationType = CalculationType.ChamberKiln,
                InputJson = "{}"
            };
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(dto)
            };
        });

        var controller = new DevicesController(_db, client);
        var identity = new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "user-iot-1"),
            new Claim("sub", "user-iot-1")
        }, "TestAuth");
        var httpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) };
        httpContext.Request.Headers.Authorization = "Bearer test-user-token";
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = httpContext
        };

        var request = new UpdateDeviceRequest
        {
            DatasetId = foreignDatasetId
        };

        var result = await controller.Update(deviceId, request, CancellationToken.None);

        result.Result.Should().BeOfType<BadRequestObjectResult>();
    }

    [Fact]
    public async Task CreateGroup_ForeignDevice_ReturnsBadRequest()
    {
        var foreignDeviceId = Guid.NewGuid();
        _db.Devices.Add(new IoTDevice
        {
            Id = foreignDeviceId,
            Name = "Foreign Device",
            OwnerId = "foreign-user",
            AccessToken = "tok-foreign",
            CalculationType = CalculationType.ChamberKiln,
            DatasetId = Guid.NewGuid(),
            SensorType = 1
        });
        await _db.SaveChangesAsync();

        var controller = new DeviceGroupsController(_db, null, null!, null!, null!, null!);
        var identity = new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "user-iot-1"),
            new Claim("sub", "user-iot-1")
        }, "TestAuth");
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };

        var request = new CreateDeviceGroupRequest
        {
            Name = "Attacking Group",
            CalculationType = CalculationType.ChamberKiln,
            DatasetId = Guid.NewGuid(),
            DeviceIds = new List<Guid> { foreignDeviceId }
        };

        var result = await controller.Create(request, CancellationToken.None);

        result.Result.Should().BeOfType<BadRequestObjectResult>();
    }

    private static DatasetApiClient CreateMockDatasetApiClient(Func<HttpRequestMessage, HttpResponseMessage> handler)
    {
        var mockFactory = new Mock<IHttpClientFactory>();
        mockFactory.Setup(f => f.CreateClient(It.IsAny<string>()))
            .Returns(new HttpClient(new FakeHttpMessageHandler(handler)));

        var configMock = new Mock<IConfiguration>();
        configMock.Setup(c => c["Services:Dataset"]).Returns("http://localhost:5100");

        var loggerMock = new Mock<ILogger<ServiceTokenProvider>>();
        var tokenProvider = new ServiceTokenProvider(mockFactory.Object, configMock.Object, loggerMock.Object);

        return new DatasetApiClient(mockFactory.Object, configMock.Object, tokenProvider);
    }

    private sealed class FakeHttpMessageHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, HttpResponseMessage> _handler;
        public FakeHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> handler) => _handler = handler;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(_handler(request));
    }
}
