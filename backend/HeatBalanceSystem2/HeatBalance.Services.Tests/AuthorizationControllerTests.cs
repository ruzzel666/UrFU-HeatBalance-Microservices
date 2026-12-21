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

public class AuthorizationControllerTests
{
    private readonly AuthDbContext _db;
    private readonly Mock<UserManager<ApplicationUser>> _userManagerMock;
    private readonly Mock<SignInManager<ApplicationUser>> _signInManagerMock;
    private readonly Mock<IEmailSender> _emailSenderMock;
    private readonly IMemoryCache _cache;
    private readonly Mock<IOpenIddictScopeManager> _scopeManagerMock;
    private readonly Mock<ILogger<AuthorizationController>> _loggerMock;
    private readonly AuthorizationController _controller;

    public AuthorizationControllerTests()
    {
        var options = new DbContextOptionsBuilder<AuthDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AuthDbContext(options);

        var userStoreMock = new Mock<IUserStore<ApplicationUser>>();
        _userManagerMock = new Mock<UserManager<ApplicationUser>>(
            userStoreMock.Object, null!, null!, null!, null!, null!, null!, null!, null!);

        var contextAccessorMock = new Mock<IHttpContextAccessor>();
        var claimsFactoryMock = new Mock<IUserClaimsPrincipalFactory<ApplicationUser>>();
        _signInManagerMock = new Mock<SignInManager<ApplicationUser>>(
            _userManagerMock.Object,
            contextAccessorMock.Object,
            claimsFactoryMock.Object,
            null!, null!, null!, null!);

        _emailSenderMock = new Mock<IEmailSender>();
        _cache = new MemoryCache(new MemoryCacheOptions());
        _scopeManagerMock = new Mock<IOpenIddictScopeManager>();
        _loggerMock = new Mock<ILogger<AuthorizationController>>();

        _controller = new AuthorizationController(
            _userManagerMock.Object,
            _signInManagerMock.Object,
            _emailSenderMock.Object,
            _cache,
            _db,
            _scopeManagerMock.Object,
            _loggerMock.Object);
    }

    [Fact]
    public async Task Userinfo_WithOnlySubClaim_ReturnsOk()
    {
        var user = new ApplicationUser { Id = "u-123", UserName = "engineer", Email = "eng@urfu.ru" };
        _userManagerMock.Setup(m => m.FindByIdAsync("u-123")).ReturnsAsync(user);
        _userManagerMock.Setup(m => m.GetUserIdAsync(user)).ReturnsAsync("u-123");
        _userManagerMock.Setup(m => m.GetEmailAsync(user)).ReturnsAsync("eng@urfu.ru");
        _userManagerMock.Setup(m => m.GetUserNameAsync(user)).ReturnsAsync("engineer");
        _userManagerMock.Setup(m => m.GetRolesAsync(user)).ReturnsAsync(new List<string> { "User" });

        // OpenIddict principal has "sub" claim, NOT ClaimTypes.NameIdentifier
        var identity = new ClaimsIdentity(new[]
        {
            new Claim(OpenIddictConstants.Claims.Subject, "u-123")
        }, "OpenIddict");

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };

        var result = await _controller.Userinfo();

        result.Should().BeOfType<OkObjectResult>();
    }

    [Fact]
    public async Task Userinfo_WhenUserNotFound_ReturnsChallengeInsteadOfThrowing500()
    {
        _userManagerMock.Setup(m => m.FindByIdAsync("missing-user")).ReturnsAsync((ApplicationUser?)null);

        var identity = new ClaimsIdentity(new[]
        {
            new Claim(OpenIddictConstants.Claims.Subject, "missing-user")
        }, "OpenIddict");

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };

        var result = await _controller.Userinfo();

        result.Should().BeOfType<ChallengeResult>();
    }

    [Fact]
    public async Task Register_WithNullOrEmptyRequest_ReturnsBadRequest()
    {
        var nullResult = await _controller.Register(null);
        nullResult.Should().BeOfType<BadRequestObjectResult>();

        var emptyResult = await _controller.Register(new RegisterRequest());
        emptyResult.Should().BeOfType<BadRequestObjectResult>();
    }

    [Fact]
    public async Task Register_WithTooLongUsername_ReturnsBadRequest()
    {
        var req = new RegisterRequest
        {
            Username = new string('a', 250),
            Password = "Password123!"
        };

        var result = await _controller.Register(req);

        result.Should().BeOfType<BadRequestObjectResult>();
    }

    [Fact]
    public async Task UpdateProfile_RejectsTooLongOrHtmlDisplayName()
    {
        var user = new ApplicationUser { Id = "u-1", UserName = "u1" };
        _userManagerMock.Setup(m => m.FindByIdAsync("u-1")).ReturnsAsync(user);

        var profileController = new ProfileController(
            _userManagerMock.Object,
            _emailSenderMock.Object,
            _cache,
            _db,
            new Mock<ILogger<ProfileController>>().Object,
            new Mock<IOpenIddictTokenManager>().Object);

        profileController.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "u-1") }, "Test"))
            }
        };

        var tooLong = await profileController.UpdateProfile(new UpdateProfileDto { DisplayName = new string('x', 101) });
        tooLong.Should().BeOfType<BadRequestObjectResult>();

        var withHtml = await profileController.UpdateProfile(new UpdateProfileDto { DisplayName = "<script>alert(1)</script>" });
        withHtml.Should().BeOfType<BadRequestObjectResult>();

        var whitespace = await profileController.UpdateProfile(new UpdateProfileDto { DisplayName = "   " });
        whitespace.Should().BeOfType<BadRequestObjectResult>();
    }
}
