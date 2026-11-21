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
using Xunit;

namespace HeatBalance.Services.Tests;

public class AuthVerificationBruteForceTests
{
    private readonly AuthDbContext _db;
    private readonly Mock<UserManager<ApplicationUser>> _userManagerMock;
    private readonly Mock<IEmailSender> _emailSenderMock;
    private readonly IMemoryCache _memoryCache;
    private readonly Mock<ILogger<ProfileController>> _loggerMock;
    private readonly ProfileController _controller;
    private readonly ApplicationUser _user;

    public AuthVerificationBruteForceTests()
    {
        var options = new DbContextOptionsBuilder<AuthDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AuthDbContext(options);

        var userStoreMock = new Mock<IUserStore<ApplicationUser>>();
        _userManagerMock = new Mock<UserManager<ApplicationUser>>(userStoreMock.Object, null!, null!, null!, null!, null!, null!, null!, null!);
        _emailSenderMock = new Mock<IEmailSender>();
        _memoryCache = new MemoryCache(new MemoryCacheOptions());
        _loggerMock = new Mock<ILogger<ProfileController>>();

        _user = new ApplicationUser
        {
            Id = "user-bf-test",
            UserName = "testuser",
            Email = "testuser@urfu.ru",
            EmailConfirmed = false
        };

        _userManagerMock.Setup(m => m.FindByIdAsync("user-bf-test")).ReturnsAsync(_user);
        _userManagerMock.Setup(m => m.UpdateAsync(It.IsAny<ApplicationUser>())).ReturnsAsync(IdentityResult.Success);

        _controller = new ProfileController(
            _userManagerMock.Object,
            _emailSenderMock.Object,
            _memoryCache,
            _db,
            _loggerMock.Object);

        var identity = new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "user-bf-test"),
            new Claim("sub", "user-bf-test")
        }, "TestAuth");
        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
    }

    [Fact]
    public async Task VerifyEmailCode_WrongCode_IncrementsAttemptsAndReturnsRemaining()
    {
        _memoryCache.Set("email_confirm_code_user-bf-test", "123456", TimeSpan.FromMinutes(15));

        var result = await _controller.VerifyEmailCode(new VerifyEmailCodeDto { Code = "000000" });

        var badRequest = result.Should().BeOfType<BadRequestObjectResult>().Subject;
        badRequest.Value!.ToString().Should().Contain("Осталось попыток: 4");

        var attempts = _memoryCache.Get<int?>("email_confirm_attempts_user-bf-test");
        attempts.Should().Be(1);
    }

    [Fact]
    public async Task VerifyEmailCode_AfterFiveFailures_InvalidatesCodeAndLocksOut()
    {
        _memoryCache.Set("email_confirm_code_user-bf-test", "123456", TimeSpan.FromMinutes(15));

        // 4 wrong attempts
        for (int i = 0; i < 4; i++)
        {
            var r = await _controller.VerifyEmailCode(new VerifyEmailCodeDto { Code = "000000" });
            r.Should().BeOfType<BadRequestObjectResult>();
        }

        // 5th wrong attempt should lock out and purge OTP code
        var fifthResult = await _controller.VerifyEmailCode(new VerifyEmailCodeDto { Code = "000000" });
        var badRequest = fifthResult.Should().BeOfType<BadRequestObjectResult>().Subject;
        badRequest.Value!.ToString().Should().Contain("Превышено максимальное количество попыток");

        // OTP code must be removed from cache
        _memoryCache.TryGetValue("email_confirm_code_user-bf-test", out _).Should().BeFalse();

        // Even with correct code, subsequent verification fails because code was invalidated
        var subsequentResult = await _controller.VerifyEmailCode(new VerifyEmailCodeDto { Code = "123456" });
        subsequentResult.Should().BeOfType<BadRequestObjectResult>();
        _user.EmailConfirmed.Should().BeFalse();
    }

    [Fact]
    public async Task VerifyEmailCode_CorrectCode_ConfirmsEmailAndCleansUpCache()
    {
        _memoryCache.Set("email_confirm_code_user-bf-test", "654321", TimeSpan.FromMinutes(15));
        _memoryCache.Set("email_confirm_attempts_user-bf-test", 2, TimeSpan.FromMinutes(15));

        var result = await _controller.VerifyEmailCode(new VerifyEmailCodeDto { Code = "654321" });

        result.Should().BeOfType<OkObjectResult>();
        _user.EmailConfirmed.Should().BeTrue();

        _memoryCache.TryGetValue("email_confirm_code_user-bf-test", out _).Should().BeFalse();
        _memoryCache.TryGetValue("email_confirm_attempts_user-bf-test", out _).Should().BeFalse();
    }
}
