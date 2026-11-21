using System.Security.Claims;
using FluentAssertions;
using HeatBalance.Auth;
using HeatBalance.Auth.Controllers;
using HeatBalance.Auth.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Moq;
using OpenIddict.Abstractions;
using Xunit;

namespace HeatBalance.Services.Tests;

public class AuthDeviceRevocationTests
{
    private readonly AuthDbContext _db;
    private readonly Mock<UserManager<ApplicationUser>> _userManagerMock;
    private readonly Mock<IEmailSender> _emailSenderMock;
    private readonly Mock<IMemoryCache> _cacheMock;
    private readonly Mock<ILogger<ProfileController>> _loggerMock;
    private readonly Mock<IOpenIddictTokenManager> _tokenManagerMock;
    private readonly ProfileController _controller;

    public AuthDeviceRevocationTests()
    {
        var options = new DbContextOptionsBuilder<AuthDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AuthDbContext(options);

        var userStoreMock = new Mock<IUserStore<ApplicationUser>>();
        _userManagerMock = new Mock<UserManager<ApplicationUser>>(userStoreMock.Object, null!, null!, null!, null!, null!, null!, null!, null!);
        _emailSenderMock = new Mock<IEmailSender>();
        _cacheMock = new Mock<IMemoryCache>();
        _loggerMock = new Mock<ILogger<ProfileController>>();
        _tokenManagerMock = new Mock<IOpenIddictTokenManager>();

        _controller = new ProfileController(
            _userManagerMock.Object,
            _emailSenderMock.Object,
            _cacheMock.Object,
            _db,
            _loggerMock.Object,
            _tokenManagerMock.Object);

        var identity = new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "user-test-1"),
            new Claim("sub", "user-test-1")
        }, "TestAuth");
        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
    }

    [Fact]
    public async Task RevokeDevice_NonPrimary_RemovesSessionAndRevokesOpenIddictTokens()
    {
        var session = new UserDeviceSession
        {
            Id = 10,
            UserId = "user-test-1",
            DeviceId = "stolen-phone-device-id",
            DeviceName = "Stolen Phone",
            IsPrimary = false,
            CreatedAt = DateTime.UtcNow,
            LastActiveAt = DateTime.UtcNow
        };
        _db.UserDeviceSessions.Add(session);
        await _db.SaveChangesAsync();

        var fakeToken = new object();
        _tokenManagerMock
            .Setup(m => m.FindBySubjectAsync("user-test-1", It.IsAny<CancellationToken>()))
            .Returns(ToAsyncEnumerable(new[] { fakeToken }));

        _tokenManagerMock
            .Setup(m => m.GetPayloadAsync(fakeToken, It.IsAny<CancellationToken>()))
            .ReturnsAsync("{\"sub\":\"user-test-1\",\"device_id\":\"stolen-phone-device-id\"}");

        _tokenManagerMock
            .Setup(m => m.TryRevokeAsync(fakeToken, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var result = await _controller.RevokeDevice(session.Id);

        result.Should().BeOfType<OkObjectResult>();

        var inDb = await _db.UserDeviceSessions.FirstOrDefaultAsync(s => s.Id == session.Id);
        inDb.Should().BeNull();

        _tokenManagerMock.Verify(m => m.TryRevokeAsync(fakeToken, It.IsAny<CancellationToken>()), Times.Once());
    }

    [Fact]
    public async Task RevokeDevice_PrimaryDevice_ReturnsBadRequestAndDoesNotRevoke()
    {
        var session = new UserDeviceSession
        {
            Id = 20,
            UserId = "user-test-1",
            DeviceId = "main-work-pc",
            DeviceName = "Main Workstation",
            IsPrimary = true,
            CreatedAt = DateTime.UtcNow,
            LastActiveAt = DateTime.UtcNow
        };
        _db.UserDeviceSessions.Add(session);
        await _db.SaveChangesAsync();

        var result = await _controller.RevokeDevice(session.Id);

        result.Should().BeOfType<BadRequestObjectResult>();

        var inDb = await _db.UserDeviceSessions.FirstOrDefaultAsync(s => s.Id == session.Id);
        inDb.Should().NotBeNull();

        _tokenManagerMock.Verify(m => m.TryRevokeAsync(It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Never());
    }

    private static async IAsyncEnumerable<T> ToAsyncEnumerable<T>(IEnumerable<T> items)
    {
        foreach (var item in items)
        {
            yield return item;
        }
        await Task.CompletedTask;
    }
}
