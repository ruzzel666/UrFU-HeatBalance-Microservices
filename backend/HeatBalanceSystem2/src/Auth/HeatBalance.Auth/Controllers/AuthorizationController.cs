using System.ComponentModel.DataAnnotations;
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
    private const string SecurityStampClaim = "AspNet.Identity.SecurityStamp";

    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly IEmailSender _emailSender;
    private readonly IMemoryCache _memoryCache;
    private readonly AuthDbContext _db;
    private readonly IOpenIddictScopeManager _scopeManager;
    private readonly ILogger<AuthorizationController> _logger;

    public AuthorizationController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IEmailSender emailSender,
        IMemoryCache memoryCache,
        AuthDbContext db,
        IOpenIddictScopeManager scopeManager,
        ILogger<AuthorizationController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _emailSender = emailSender;
        _memoryCache = memoryCache;
        _db = db;
        _scopeManager = scopeManager;
        _logger = logger;
    }

    private async Task SetIdentityResourcesAsync(ClaimsIdentity identity)
    {
        var resources = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { AuthConstants.ApiAudience };
        var scopes = identity.GetScopes();
        if (scopes.Length > 0)
        {
            await foreach (var resource in _scopeManager.ListResourcesAsync(scopes))
            {
                resources.Add(resource);
            }
        }
        identity.SetResources(resources);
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
        await SetIdentityResourcesAsync(identity);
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
            await SetIdentityResourcesAsync(identity);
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

            var result = await _signInManager.CheckPasswordSignInAsync(user, request.Password!, lockoutOnFailure: true);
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
                    await RecordDeviceLoginAsync(user.Id, deviceId, deviceName, clientIp);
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
                            masked_email = MaskEmail(user.Email)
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

                    // Метод подтверждения СТРОГО определяется настройками учётной записи и зафиксирован при создании челенджа.
                    // Подмена метода со стороны клиента запрещена.
                    var methodToVerify = storedChallenge.PreferredMethod;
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
                        storedChallenge.FailedAttempts++;
                        if (storedChallenge.FailedAttempts >= 5)
                        {
                            _memoryCache.Remove($"2fa_login_challenge_{twoFactorToken}");
                            _memoryCache.Remove($"2fa_login_email_code_{user.Id}");
                            await _userManager.AccessFailedAsync(user);
                            return BadRequest(new
                            {
                                error = "invalid_grant",
                                error_description = "Превышено максимальное количество попыток ввода кода двухфакторной аутентификации (5). Сессия аннулирована, войдите снова."
                            });
                        }

                        return BadRequest(new
                        {
                            error = "invalid_grant",
                            error_description = $"Неверный код двухфакторной аутентификации. Осталось попыток: {5 - storedChallenge.FailedAttempts}."
                        });
                    }

                    _memoryCache.Remove($"2fa_login_challenge_{twoFactorToken}");
                    _memoryCache.Remove($"2fa_login_email_code_{user.Id}");
                    _logger.LogInformation("Two-Factor Authentication succeeded for user {UserId} via {Method}", user.Id, methodToVerify);

                    // Успешная верификация нового устройства -> добавляем его в доверенные сессии!
                    if (!string.IsNullOrEmpty(deviceId))
                    {
                        await RecordDeviceLoginAsync(user.Id, deviceId, deviceName, clientIp);
                        _logger.LogInformation("Registered new trusted device {DeviceId} for user {UserId}", deviceId, user.Id);
                    }
                }
            }
            else
            {
                // Если 2FA не включена, фиксируем вход устройства для отображения сессий в профиле
                if (!string.IsNullOrEmpty(deviceId))
                {
                    await RecordDeviceLoginAsync(user.Id, deviceId, deviceName, clientIp);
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

            var securityStamp = await _userManager.GetSecurityStampAsync(user);
            if (!string.IsNullOrEmpty(securityStamp))
            {
                identity.SetClaim(SecurityStampClaim, securityStamp);
            }

            if (!string.IsNullOrEmpty(deviceId))
            {
                identity.SetClaim("device_id", deviceId);
            }

            var roles = await _userManager.GetRolesAsync(user);
            identity.SetClaims(Claims.Role, [.. roles]);
            identity.SetScopes(request.GetScopes());
            await SetIdentityResourcesAsync(identity);
            identity.SetDestinations(GetDestinations);

            return SignIn(new ClaimsPrincipal(identity), OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        }

        if (request.IsAuthorizationCodeGrantType() || request.IsRefreshTokenGrantType())
        {
            var result = await HttpContext.AuthenticateAsync(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
            if (!result.Succeeded)
                return Forbid(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);

            var userId = result.Principal?.GetClaim(Claims.Subject)
                         ?? result.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            var user = !string.IsNullOrWhiteSpace(userId)
                ? await _userManager.FindByIdAsync(userId)
                : null;
            if (user is null)
            {
                var properties = new AuthenticationProperties(new Dictionary<string, string?>
                {
                    [OpenIddictServerAspNetCoreConstants.Properties.Error] = Errors.InvalidGrant,
                    [OpenIddictServerAspNetCoreConstants.Properties.ErrorDescription] = "Токен обновления больше не действителен."
                });
                return Forbid(properties, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
            }

            // 1. Verify SecurityStamp (invalidates all old tokens if user changed password or security stamp)
            var principalSecurityStamp = result.Principal?.FindFirst(SecurityStampClaim)?.Value;
            var currentSecurityStamp = await _userManager.GetSecurityStampAsync(user);
            if (!string.IsNullOrEmpty(principalSecurityStamp) && principalSecurityStamp != currentSecurityStamp)
            {
                _logger.LogWarning("Rejecting refresh token due to security stamp mismatch for user {UserId}", user.Id);
                var properties = new AuthenticationProperties(new Dictionary<string, string?>
                {
                    [OpenIddictServerAspNetCoreConstants.Properties.Error] = Errors.InvalidGrant,
                    [OpenIddictServerAspNetCoreConstants.Properties.ErrorDescription] = "Параметры безопасности учётной записи были изменены. Выполните повторный вход."
                });
                return Forbid(properties, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
            }

            // 2. Verify active device session when refreshing tokens
            string? tokenDeviceId = result.Principal?.FindFirst("device_id")?.Value;
            var requestDeviceId = request.GetParameter("device_id")?.Value?.ToString()?.Trim()
                                  ?? Request.Headers["X-Device-Id"].FirstOrDefault();
            var effectiveDeviceId = !string.IsNullOrEmpty(tokenDeviceId) ? tokenDeviceId : requestDeviceId;

            if (request.IsRefreshTokenGrantType() && !string.IsNullOrEmpty(effectiveDeviceId))
            {
                var isSessionActive = await _db.UserDeviceSessions
                    .AnyAsync(s => s.UserId == user.Id && s.DeviceId == effectiveDeviceId);

                if (!isSessionActive)
                {
                    _logger.LogWarning("Rejecting refresh token for revoked device session {DeviceId} for user {UserId}",
                        effectiveDeviceId, user.Id);

                    var properties = new AuthenticationProperties(new Dictionary<string, string?>
                    {
                        [OpenIddictServerAspNetCoreConstants.Properties.Error] = Errors.InvalidGrant,
                        [OpenIddictServerAspNetCoreConstants.Properties.ErrorDescription] = "Сессия данного устройства была отозвана. Требуется повторный вход в аккаунт."
                    });
                    return Forbid(properties, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
                }
            }

            var identity = new ClaimsIdentity(result.Principal!.Claims,
                authenticationType: TokenValidationParameters.DefaultAuthenticationType,
                nameType: Claims.Name,
                roleType: Claims.Role);

            identity.SetClaim(Claims.Subject, await _userManager.GetUserIdAsync(user))
                    .SetClaim(Claims.Email, await _userManager.GetEmailAsync(user))
                    .SetClaim(Claims.Name, await _userManager.GetUserNameAsync(user))
                    .SetClaim(Claims.PreferredUsername, await _userManager.GetUserNameAsync(user));

            if (!string.IsNullOrEmpty(currentSecurityStamp))
            {
                identity.SetClaim(SecurityStampClaim, currentSecurityStamp);
            }

            if (!string.IsNullOrEmpty(effectiveDeviceId))
            {
                identity.SetClaim("device_id", effectiveDeviceId);
            }

            var roles = await _userManager.GetRolesAsync(user);
            identity.SetClaims(Claims.Role, [.. roles]);
            await SetIdentityResourcesAsync(identity);
            identity.SetDestinations(GetDestinations);

            return SignIn(new ClaimsPrincipal(identity), OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        }

        throw new InvalidOperationException("Unsupported grant type.");
    }

    [HttpPost("~/api/auth/register")]
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> Register([FromBody] RegisterRequest? request)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { error = "Имя пользователя и пароль обязательны." });
        }

        var username = request.Username.Trim();
        if (username.Length > 244)
        {
            return BadRequest(new { error = "Имя пользователя не может превышать 244 символа." });
        }

        var existingUser = await _userManager.FindByNameAsync(username);
        if (existingUser != null)
        {
            return BadRequest(new { error = "Пользователь с таким именем уже существует." });
        }

        var email = string.IsNullOrWhiteSpace(request.Email)
            ? $"{username}@example.com"
            : request.Email.Trim();

        if (email.Length > 256)
        {
            return BadRequest(new { error = "Email не может превышать 256 символов." });
        }

        var user = new ApplicationUser
        {
            UserName = username,
            Email = email,
            EmailConfirmed = false,
            DisplayName = username.Length <= 100 ? username : username[..100]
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
        var userId = User.GetClaim(Claims.Subject)
                     ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
        var user = !string.IsNullOrWhiteSpace(userId)
            ? await _userManager.FindByIdAsync(userId)
            : null;
        if (user is null)
        {
            var properties = new AuthenticationProperties(new Dictionary<string, string?>
            {
                [OpenIddictServerAspNetCoreConstants.Properties.Error] = Errors.InvalidToken,
                [OpenIddictServerAspNetCoreConstants.Properties.ErrorDescription] = "Пользователь не найден."
            });
            return Challenge(properties, OpenIddictServerAspNetCoreDefaults.AuthenticationScheme);
        }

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
    public async Task<IActionResult> ResendTwoFactorEmailCode([FromBody] ResendTwoFactorEmailDto? dto)
    {
        if (dto is null || string.IsNullOrWhiteSpace(dto.TwoFactorToken))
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
    public async Task<IActionResult> SwitchTwoFactorMethod([FromBody] SwitchTwoFactorMethodDto? dto)
    {
        if (dto is null || string.IsNullOrWhiteSpace(dto.TwoFactorToken) || string.IsNullOrWhiteSpace(dto.TargetMethod))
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

        return BadRequest(new
        {
            error = "Смена метода двухфакторной аутентификации во время входа запрещена правилами безопасности. Подтверждение должно выполняться способом, установленным в настройках безопасности учётной записи."
        });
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

    private async Task RecordDeviceLoginAsync(string userId, string? deviceId, string? deviceName, string? clientIp)
    {
        if (string.IsNullOrEmpty(deviceId))
            return;

        var allSessions = await _db.UserDeviceSessions
            .Where(s => s.UserId == userId)
            .ToListAsync();

        var session = allSessions.FirstOrDefault(s => s.DeviceId == deviceId);
        if (session == null)
        {
            session = new UserDeviceSession
            {
                UserId = userId,
                DeviceId = deviceId,
                DeviceName = string.IsNullOrEmpty(deviceName) ? "Веб-браузер" : deviceName,
                IpAddress = clientIp,
                CreatedAt = DateTime.UtcNow,
                LastActiveAt = DateTime.UtcNow,
                LoginCount = 1,
                IsPrimary = false
            };
            _db.UserDeviceSessions.Add(session);
            allSessions.Add(session);
        }
        else
        {
            session.LastActiveAt = DateTime.UtcNow;
            session.IpAddress = clientIp;
            session.LoginCount += 1;
            if (!string.IsNullOrEmpty(deviceName) && deviceName != "Веб-браузер")
            {
                session.DeviceName = deviceName;
            }
        }

        // Пересчитываем основное устройство: сессия с максимальным числом успешных входов,
        // а при равенстве — последняя активная сессия.
        var primarySession = allSessions
            .OrderByDescending(s => s.LoginCount)
            .ThenByDescending(s => s.LastActiveAt)
            .FirstOrDefault();

        if (primarySession != null)
        {
            foreach (var s in allSessions)
            {
                s.IsPrimary = ReferenceEquals(s, primarySession);
            }
        }

        await _db.SaveChangesAsync();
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
    public int FailedAttempts { get; set; } = 0;
}

public sealed class ResendTwoFactorEmailDto
{
    public string TwoFactorToken { get; set; } = string.Empty;
}

public sealed class SwitchTwoFactorMethodDto
{
    public string TwoFactorToken { get; set; } = string.Empty;
    public string TargetMethod { get; set; } = string.Empty;
}

public sealed class RegisterRequest
{
    [Required]
    [MaxLength(244)]
    public string Username { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;

    [MaxLength(256)]
    public string? Email { get; set; }
}


