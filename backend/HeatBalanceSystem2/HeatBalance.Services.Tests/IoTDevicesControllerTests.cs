using System.Security.Claims;
using FluentAssertions;
using HeatBalance.Contracts;
using HeatBalance.IoTService.Controllers;
using HeatBalance.IoTService.Data;
using HeatBalance.IoTService.Data.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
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
}
