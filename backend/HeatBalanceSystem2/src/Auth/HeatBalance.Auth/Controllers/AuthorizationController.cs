using System.Security.Claims;
using HeatBalance.Contracts;
using HeatBalance.Auth.Services;
using Microsoft.AspNetCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.EntityFrameworkCore;
using OpenIddict.Abstractions;
using OpenIddict.Server.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace HeatBalance.Auth.Controllers;

public sealed class AuthorizationController : Controller
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly IEmailSender _emailSender;
    private readonly IMemoryCache _memoryCache;
    private readonly AuthDbContext _db;
    private readonly ILogger<AuthorizationController> _logger;

    public AuthorizationController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IEmailSender emailSender,
        IMemoryCache memoryCache,
        AuthDbContext db,
        ILogger<AuthorizationController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _emailSender = emailSender;
        _memoryCache = memoryCache;
        _db = db;
        _logger = logger;
    }

    [HttpGet("~/connect/authorize")]
    [HttpPost("~/connect/authorize")]
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> Authorize()
    {
        var request = HttpContext.GetOpenIddictServerRequest()
                      ?? throw new InvalidOperationException("OpenID Connect request cannot be retrieved.");

        var result = await HttpContext.AuthenticateAsync(IdentityConstants.ApplicationScheme);
        if (!result.Succeeded)
        {
            return Challenge(new AuthenticationProperties
            {
                RedirectUri = Request.PathBase + Request.Path + Request.QueryString
            }, IdentityConstants.ApplicationScheme);
        }

        var user = await _userManager.GetUserAsync(result.Principal!)
                   ?? throw new InvalidOperationException("User cannot be retrieved.");

        var identity = new ClaimsIdentity(
            authenticationType: TokenValidationParameters.DefaultAuthenticationType,
            nameType: Claims.Name,
            roleType: Claims.Role);

        identity.SetClaim(Claims.Subject, await _userManager.GetUserIdAsync(user))
                .SetClaim(Claims.Email, await _userManager.GetEmailAsync(user))
                .SetClaim(Claims.Name, await _userManager.GetUserNameAsync(user))
                .SetClaim(Claims.PreferredUsername, await _userManager.GetUserNameAsync(user));

        var roles = await _userManager.GetRolesAsync(user);
        identity.SetClaims(Claims.Role, [.. roles]);

        identity.SetScopes(request.GetScopes());
        identity.SetDestinations(GetDestinations);

        return SignIn(new ClaimsPrincipal(identity), OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
    }

    [HttpPost("~/connect/token")]
    [IgnoreAntiforgeryToken]
    [Produces("application/json")]
    public async Task<IActionResult> Exchange()
    {
        var request = HttpContext.GetOpenIddictServerRequest()
                      ?? throw new InvalidOperationException("OpenID Connect request cannot be retrieved.");

        if (request.IsClientCredentialsGrantType())
        {
            var identity = new ClaimsIdentity(
                authenticationType: TokenValidationParameters.DefaultAuthenticationType,
                nameType: Claims.Name,
                roleType: Claims.Role);

            identity.SetClaim(Claims.Subject, request.ClientId ?? AuthConstants.RunServiceClientId);
            identity.SetScopes(request.GetScopes());
            identity.SetDestinations(GetDestinations);

            return SignIn(new ClaimsPrincipal(identity), OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        }

        if (request.IsPasswordGrantType())
        {
            var user = await _userManager.FindByNameAsync(request.Username!)
                       ?? await _userManager.FindByEmailAsync(request.Username!);
            if (user == null)
            {
                var properties = new AuthenticationProperties(new Dictionary<string, string?>
                {
                    [OpenIddictServerAspNetCoreConstants.Properties.Error] = Errors.InvalidGrant,
                    [OpenIddictServerAspNetCoreConstants.Properties.ErrorDescription] = "Неверное имя пользователя или пароль."
                });
                return Forbid(properties, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
            }

            var result = await _signInManager.CheckPasswordSignInAsync(user, request.Password!, lockoutOnFailure: false);
            if (!result.Succeeded)
            {
                var properties = new AuthenticationProperties(new Dictionary<string, string?>
                {
                    [OpenIddictServerAspNetCoreConstants.Properties.Error] = Errors.InvalidGrant,
                    [OpenIddictServerAspNetCoreConstants.Properties.ErrorDescription] = "Неверное имя пользователя или пароль."
                });
                return Forbid(properties, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
            }

            var deviceId = request.GetParameter("device_id")?.Value?.ToString()?.Trim();
            var deviceName = request.GetParameter("device_name")?.Value?.ToString()?.Trim() ?? "Веб-браузер";
            var clientIp = GetClientIpAddress();

            if (user.TwoFactorEnabled)
            {
                var lastActiveSession = await _db.UserDeviceSessions
                    .Where(s => s.UserId == user.Id)
                    .OrderByDescending(s => s.LastActiveAt)
                    .FirstOrDefaultAsync();

                // 2FA не запрашивается ТОЛЬКО если вход происходит с того же устройства,
                // которое является текущим активным. При переключении на любое другое устройство — требуется 2FA.
                bool isCurrentActiveDevice = lastActiveSession != null &&
                                             !string.IsNullOrEmpty(deviceId) &&
                                             string.Equals(lastActiveSession.DeviceId, deviceId, StringComparison.Ordinal);

                if (isCurrentActiveDevice)
                {
                    lastActiveSession!.LastActiveAt = DateTime.UtcNow;
                    lastActiveSession.IpAddress = clientIp;
                    if (!string.IsNullOrEmpty(deviceName) && deviceName != "Веб-браузер")
                    {
                        lastActiveSession.DeviceName = deviceName;
                    }
                    await _db.SaveChangesAsync();
                    _logger.LogInformation("User {UserId} authenticated on the currently active device {DeviceId}", user.Id, deviceId);
                }
                else
                {
                    var twoFactorCode = request.GetParameter("two_factor_code")?.Value?.ToString()?.Trim();
                    var twoFactorToken = request.GetParameter("two_factor_token")?.Value?.ToString()?.Trim();
                    var twoFactorMethod = request.GetParameter("two_factor_method")?.Value?.ToString()?.Trim();

                    if (string.IsNullOrEmpty(twoFactorCode) || string.IsNullOrEmpty(twoFactorToken))
                    {
                        var challengeToken = Guid.NewGuid().ToString("N");
                        var preferredMethod = user.PreferredTwoFactorMethod ?? "Email";
                        var hasAuthenticator = !string.IsNullOrEmpty(await _userManager.GetAuthenticatorKeyAsync(user));

                        if (preferredMethod == "Authenticator" && !hasAuthenticator)
                        {
                            preferredMethod = "Email";
                        }

                        var challenge = new TwoFactorLoginChallenge
                        {
                            UserId = user.Id,
                            CreatedAt = DateTime.UtcNow,
                            PreferredMethod = preferredMethod
                        };

                        _memoryCache.Set($"2fa_login_challenge_{challengeToken}", challenge, TimeSpan.FromMinutes(5));

                        if (preferredMethod == "Email" && !string.IsNullOrEmpty(user.Email))
                        {
                            var code = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
                            _memoryCache.Set($"2fa_login_email_code_{user.Id}", code, TimeSpan.FromMinutes(10));

                            _ = Task.Run(async () =>
                            {
                                try
                                {
                                    await _emailSender.SendTwoFactorCodeAsync(
                                        user.Email,
                                        user.DisplayName ?? user.UserName ?? "Инженер",
                                        code);
                                }
                                catch (Exception ex)
                                {
                                    _logger.LogError(ex, "Failed to send 2FA email code for user {UserId}", user.Id);
                                }
                            });
                        }

                        return BadRequest(new
                        {
                            error = "requires_two_factor",
                            error_description = "Обнаружен вход с нового устройства. Требуется подтверждение кодом.",
                            two_factor_token = challengeToken,
                            two_factor_method = preferredMethod,
                            masked_email = MaskEmail(user.Email),
                            has_authenticator = hasAuthenticator
                        });
                    }

                    if (!_memoryCache.TryGetValue($"2fa_login_challenge_{twoFactorToken}", out TwoFactorLoginChallenge? storedChallenge) ||
                        storedChallenge == null || storedChallenge.UserId != user.Id)
                    {
                        return BadRequest(new
                        {
                            error = "invalid_grant",
                            error_description = "Срок действия сессии двухфакторной аутентификации истёк. Попробуйте войти снова."
                        });
                    }

                    var methodToVerify = !string.IsNullOrEmpty(twoFactorMethod) ? twoFactorMethod : storedChallenge.PreferredMethod;
                    bool isCodeValid = false;

                    if (methodToVerify.Equals("Authenticator", StringComparison.OrdinalIgnoreCase))
                    {
                        var cleanCode = twoFactorCode.Replace(" ", string.Empty).Replace("-", string.Empty);
                        isCodeValid = await _userManager.VerifyTwoFactorTokenAsync(user, TokenOptions.DefaultAuthenticatorProvider, cleanCode);
                    }
                    else
                    {
                        if (_memoryCache.TryGetValue($"2fa_login_email_code_{user.Id}", out string? cachedEmailCode) &&
                            !string.IsNullOrEmpty(cachedEmailCode))
                        {
                            isCodeValid = string.Equals(cachedEmailCode.Trim(), twoFactorCode.Trim(), StringComparison.Ordinal);
                        }
                    }

                    if (!isCodeValid)
                    {
                        return BadRequest(new
                        {
                            error = "invalid_grant",
                            error_description = "Неверный код двухфакторной аутентификации. Проверьте введённые данные."
                        });
                    }

                    _memoryCache.Remove($"2fa_login_challenge_{twoFactorToken}");
                    _memoryCache.Remove($"2fa_login_email_code_{user.Id}");
                    _logger.LogInformation("Two-Factor Authentication succeeded for user {UserId} via {Method}", user.Id, methodToVerify);

                    // Успешная верификация нового устройства -> добавляем его в доверенные сессии!
                    if (!string.IsNullOrEmpty(deviceId))
                    {
                        var session = await _db.UserDeviceSessions
                            .FirstOrDefaultAsync(s => s.UserId == user.Id && s.DeviceId == deviceId);

                        if (session == null)
                        {
                            session = new UserDeviceSession
                            {
                                UserId = user.Id,
                                DeviceId = deviceId,
                                DeviceName = string.IsNullOrEmpty(deviceName) ? "Веб-браузер" : deviceName,
                                IpAddress = clientIp,
                                CreatedAt = DateTime.UtcNow,
                                LastActiveAt = DateTime.UtcNow
                            };
                            _db.UserDeviceSessions.Add(session);
                        }
                        else
                        {
                            session.LastActiveAt = DateTime.UtcNow;
                            session.IpAddress = clientIp;
                            if (!string.IsNullOrEmpty(deviceName)) session.DeviceName = deviceName;
                        }

                        await _db.SaveChangesAsync();
                        _logger.LogInformation("Registered new trusted device {DeviceId} for user {UserId}", deviceId, user.Id);
                    }
                }
            }
            else
            {
                // Если 2FA не включена, фиксируем вход устройства для отображения сессий в профиле
                if (!string.IsNullOrEmpty(deviceId))
                {
                    var session = await _db.UserDeviceSessions
                        .FirstOrDefaultAsync(s => s.UserId == user.Id && s.DeviceId == deviceId);

                    if (session == null)
                    {
                        session = new UserDeviceSession
                        {
                            UserId = user.Id,
                            DeviceId = deviceId,
                            DeviceName = string.IsNullOrEmpty(deviceName) ? "Веб-браузер" : deviceName,
                            IpAddress = clientIp,
                            CreatedAt = DateTime.UtcNow,
                            LastActiveAt = DateTime.UtcNow
                        };
                        _db.UserDeviceSessions.Add(session);
                    }
                    else
                    {
                        session.LastActiveAt = DateTime.UtcNow;
                        session.IpAddress = clientIp;
                        if (!string.IsNullOrEmpty(deviceName)) session.DeviceName = deviceName;
                    }

                    await _db.SaveChangesAsync();
                }
            }

            var identity = new ClaimsIdentity(
                authenticationType: TokenValidationParameters.DefaultAuthenticationType,
                nameType: Claims.Name,
                roleType: Claims.Role);

            identity.SetClaim(Claims.Subject, await _userManager.GetUserIdAsync(user))
                    .SetClaim(Claims.Email, await _userManager.GetEmailAsync(user))
                    .SetClaim(Claims.Name, await _userManager.GetUserNameAsync(user))
                    .SetClaim(Claims.PreferredUsername, await _userManager.GetUserNameAsync(user));

            var roles = await _userManager.GetRolesAsync(user);
            identity.SetClaims(Claims.Role, [.. roles]);
            identity.SetScopes(request.GetScopes());
            identity.SetDestinations(GetDestinations);

            return SignIn(new ClaimsPrincipal(identity), OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        }

        if (request.IsAuthorizationCodeGrantType() || request.IsRefreshTokenGrantType())
        {
            var result = await HttpContext.AuthenticateAsync(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
            if (!result.Succeeded)
                return Forbid(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);

            var user = await _userManager.GetUserAsync(result.Principal!)
                       ?? throw new InvalidOperationException("User cannot be retrieved.");

            var identity = new ClaimsIdentity(result.Principal!.Claims,
                authenticationType: TokenValidationParameters.DefaultAuthenticationType,
                nameType: Claims.Name,
                roleType: Claims.Role);

            identity.SetClaim(Claims.Subject, await _userManager.GetUserIdAsync(user))
                    .SetClaim(Claims.Email, await _userManager.GetEmailAsync(user))
                    .SetClaim(Claims.Name, await _userManager.GetUserNameAsync(user))
                    .SetClaim(Claims.PreferredUsername, await _userManager.GetUserNameAsync(user));

            var roles = await _userManager.GetRolesAsync(user);
            identity.SetClaims(Claims.Role, [.. roles]);
            identity.SetDestinations(GetDestinations);

            return SignIn(new ClaimsPrincipal(identity), OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        }

        throw new InvalidOperationException("Unsupported grant type.");
    }

    [HttpPost("~/api/auth/register")]
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { error = "Имя пользователя и пароль обязательны." });
        }

        var existingUser = await _userManager.FindByNameAsync(request.Username);
        if (existingUser != null)
        {
            return BadRequest(new { error = "Пользователь с таким именем уже существует." });
        }

        var email = request.Email;
        if (string.IsNullOrWhiteSpace(email))
        {
            email = $"{request.Username}@example.com";
        }

        var user = new ApplicationUser
        {
            UserName = request.Username,
            Email = email,
            EmailConfirmed = false,
            DisplayName = request.Username
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", result.Errors.Select(e => e.Description)) });
        }

        return Ok(new { message = "Регистрация успешна." });
    }

    [Authorize(AuthenticationSchemes = OpenIddictServerAspNetCoreDefaults.AuthenticationScheme)]
    [HttpGet("~/connect/userinfo")]
    public async Task<IActionResult> Userinfo()
    {
        var user = await _userManager.GetUserAsync(User)
                   ?? throw new InvalidOperationException("User cannot be retrieved.");

        return Ok(new
        {
            sub = await _userManager.GetUserIdAsync(user),
            email = await _userManager.GetEmailAsync(user),
            name = await _userManager.GetUserNameAsync(user),
            roles = await _userManager.GetRolesAsync(user)
        });
    }

    private static IEnumerable<string> GetDestinations(Claim claim)
    {
        switch (claim.Type)
        {
            case Claims.Name or Claims.PreferredUsername:
                yield return Destinations.AccessToken;
                yield return Destinations.IdentityToken;
                yield break;

            case Claims.Email:
                yield return Destinations.AccessToken;
                yield return Destinations.IdentityToken;
                yield break;

            case Claims.Role:
                yield return Destinations.AccessToken;
                yield return Destinations.IdentityToken;
                yield break;

            case Claims.Subject:
                yield return Destinations.AccessToken;
                yield return Destinations.IdentityToken;
                yield break;

            default:
                yield return Destinations.AccessToken;
                yield break;
        }
    }

    [HttpPost("~/api/auth/two-factor/send-email-code")]
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> ResendTwoFactorEmailCode([FromBody] ResendTwoFactorEmailDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.TwoFactorToken))
        {
            return BadRequest(new { error = "Токен сессии обязателен." });
        }

        if (!_memoryCache.TryGetValue($"2fa_login_challenge_{dto.TwoFactorToken}", out TwoFactorLoginChallenge? challenge) || challenge == null)
        {
            return BadRequest(new { error = "Сессия входа истекла. Пожалуйста, выполните вход заново." });
        }

        var rateLimitKey = $"2fa_resend_rate_{challenge.UserId}";
        if (_memoryCache.TryGetValue(rateLimitKey, out _))
        {
            return BadRequest(new { error = "Пожалуйста, подождите 60 секунд перед повторной отправкой кода." });
        }

        var user = await _userManager.FindByIdAsync(challenge.UserId);
        if (user == null || string.IsNullOrWhiteSpace(user.Email))
        {
            return BadRequest(new { error = "Пользователь или email не найдены." });
        }

        var code = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        _memoryCache.Set($"2fa_login_email_code_{user.Id}", code, TimeSpan.FromMinutes(10));
        _memoryCache.Set(rateLimitKey, true, TimeSpan.FromSeconds(60));

        try
        {
            await _emailSender.SendTwoFactorCodeAsync(
                user.Email,
                user.DisplayName ?? user.UserName ?? "Инженер",
                code,
                HttpContext.RequestAborted);

            _logger.LogInformation("2FA email code resent to user {UserId}", user.Id);
            return Ok(new { message = $"Новый код отправлен на почту {MaskEmail(user.Email)}." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to resend 2FA email code for user {UserId}", user.Id);
            return StatusCode(500, new { error = "Не удалось отправить письмо с кодом. Проверьте доступность почтового сервиса." });
        }
    }

    [HttpPost("~/api/auth/two-factor/switch-method")]
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> SwitchTwoFactorMethod([FromBody] SwitchTwoFactorMethodDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.TwoFactorToken) || string.IsNullOrWhiteSpace(dto.TargetMethod))
        {
            return BadRequest(new { error = "Некорректные параметры запроса." });
        }

        if (!_memoryCache.TryGetValue($"2fa_login_challenge_{dto.TwoFactorToken}", out TwoFactorLoginChallenge? challenge) || challenge == null)
        {
            return BadRequest(new { error = "Сессия входа истекла. Пожалуйста, выполните вход заново." });
        }

        var user = await _userManager.FindByIdAsync(challenge.UserId);
        if (user == null)
        {
            return BadRequest(new { error = "Пользователь не найден." });
        }

        if (string.Equals(dto.TargetMethod, "Email", StringComparison.OrdinalIgnoreCase))
        {
            challenge.PreferredMethod = "Email";
            if (!_memoryCache.TryGetValue($"2fa_login_email_code_{user.Id}", out string? _))
            {
                var code = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
                _memoryCache.Set($"2fa_login_email_code_{user.Id}", code, TimeSpan.FromMinutes(10));

                _ = Task.Run(async () =>
                {
                    try
                    {
                        await _emailSender.SendTwoFactorCodeAsync(
                            user.Email!,
                            user.DisplayName ?? user.UserName ?? "Инженер",
                            code);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Failed to send 2FA email code for user {UserId}", user.Id);
                    }
                });
            }

            return Ok(new
            {
                two_factor_method = "Email",
                masked_email = MaskEmail(user.Email),
                message = "Способ подтверждения изменён на Email. Код отправлен на почту."
            });
        }
        else if (string.Equals(dto.TargetMethod, "Authenticator", StringComparison.OrdinalIgnoreCase))
        {
            var hasAuthenticator = !string.IsNullOrEmpty(await _userManager.GetAuthenticatorKeyAsync(user));
            if (!hasAuthenticator)
            {
                return BadRequest(new { error = "Приложение-аутентификатор не настроено для этой учётной записи." });
            }

            challenge.PreferredMethod = "Authenticator";
            return Ok(new
            {
                two_factor_method = "Authenticator",
                message = "Способ подтверждения изменён на приложение-аутентификатор."
            });
        }

        return BadRequest(new { error = "Неподдерживаемый метод двухфакторной аутентификации." });
    }

    private static string MaskEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return "почту";
        var parts = email.Split('@');
        if (parts.Length != 2) return email;
        var name = parts[0];
        var domain = parts[1];
        var maskedName = name.Length <= 2 ? name[0] + "***" : name[0] + "***" + name[^1];
        return $"{maskedName}@{domain}";
    }

    private string GetClientIpAddress()
    {
        if (Request.Headers.TryGetValue("X-Forwarded-For", out var forwardedFor) && !string.IsNullOrEmpty(forwardedFor))
        {
            var ip = forwardedFor.ToString().Split(',')[0].Trim();
            if (!string.IsNullOrEmpty(ip)) return ip;
        }
        if (Request.Headers.TryGetValue("X-Real-IP", out var realIp) && !string.IsNullOrEmpty(realIp))
        {
            return realIp.ToString().Trim();
        }
        return HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
    }
}

public sealed class TwoFactorLoginChallenge
{
    public required string UserId { get; set; }
    public DateTime CreatedAt { get; set; }
    public required string PreferredMethod { get; set; }
}

public sealed class ResendTwoFactorEmailDto
{
    public required string TwoFactorToken { get; set; }
}

public sealed class SwitchTwoFactorMethodDto
{
    public required string TwoFactorToken { get; set; }
    public required string TargetMethod { get; set; }
}

public sealed class RegisterRequest
{
    public required string Username { get; set; }
    public required string Password { get; set; }
    public string? Email { get; set; }
}


