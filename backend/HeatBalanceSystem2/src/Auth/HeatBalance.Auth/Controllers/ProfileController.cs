using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using OpenIddict.Abstractions;
using OpenIddict.Validation.AspNetCore;
using System.Security.Claims;
using System.ComponentModel.DataAnnotations;
using HeatBalance.Contracts;
using HeatBalance.Auth.Services;

using Microsoft.EntityFrameworkCore;

namespace HeatBalance.Auth.Controllers;

[Authorize(AuthenticationSchemes = OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme)]
[ApiController]
[Route("api/auth/profile")]
public sealed class ProfileController : ControllerBase
{
    private const int MaxFailedVerificationAttempts = 5;

    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IEmailSender _emailSender;
    private readonly IMemoryCache _memoryCache;
    private readonly AuthDbContext _db;
    private readonly ILogger<ProfileController> _logger;
    private readonly IOpenIddictTokenManager? _tokenManager;

    public ProfileController(
        UserManager<ApplicationUser> userManager,
        IEmailSender emailSender,
        IMemoryCache memoryCache,
        AuthDbContext db,
        ILogger<ProfileController> logger,
        IOpenIddictTokenManager? tokenManager = null)
    {
        _userManager = userManager;
        _emailSender = emailSender;
        _memoryCache = memoryCache;
        _db = db;
        _logger = logger;
        _tokenManager = tokenManager;
    }

    [HttpGet]
    public async Task<IActionResult> GetProfile()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        var roles = await _userManager.GetRolesAsync(user);
        var hasAuthenticator = !string.IsNullOrEmpty(await _userManager.GetAuthenticatorKeyAsync(user));

        return Ok(new
        {
            userName = user.UserName,
            email = user.Email,
            emailConfirmed = user.EmailConfirmed,
            displayName = user.DisplayName,
            roles = roles,
            twoFactorEnabled = user.TwoFactorEnabled,
            preferredTwoFactorMethod = user.PreferredTwoFactorMethod ?? "Email",
            hasAuthenticator = hasAuthenticator
        });
    }

    [HttpPut]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        var displayName = dto.DisplayName?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(displayName))
            return BadRequest(new { error = "Отображаемое имя не может быть пустым." });
        if (displayName.Length > 100)
            return BadRequest(new { error = "Отображаемое имя не может превышать 100 символов." });
        if (displayName.Any(c => char.IsControl(c) || c == '<' || c == '>'))
            return BadRequest(new { error = "Отображаемое имя содержит недопустимые символы." });

        user.DisplayName = displayName;
        var result = await _userManager.UpdateAsync(user);

        if (!result.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", result.Errors.Select(e => e.Description)) });
        }

        return Ok(new { message = "Профиль успешно обновлен.", displayName = user.DisplayName });
    }

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        var result = await _userManager.ChangePasswordAsync(user, dto.OldPassword, dto.NewPassword);
        if (!result.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", result.Errors.Select(e => e.Description)) });
        }

        return Ok(new { message = "Пароль успешно изменен." });
    }

    [HttpPost("send-confirmation-code")]
    public async Task<IActionResult> SendConfirmationCode()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        if (user.EmailConfirmed)
        {
            return BadRequest(new { error = "Почтовый адрес уже подтверждён." });
        }

        if (string.IsNullOrWhiteSpace(user.Email))
        {
            return BadRequest(new { error = "В профиле пользователя не указан почтовый адрес." });
        }

        var rateLimitKey = $"email_rate_limit_{user.Id}";
        if (_memoryCache.TryGetValue(rateLimitKey, out _))
        {
            return BadRequest(new { error = "Код подтверждения уже был отправлен. Пожалуйста, подождите 60 секунд перед повторным запросом." });
        }

        // Генерация криптографически стойкого 6-значного цифрового кода
        var code = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString();

        var otpKey = $"email_confirm_code_{user.Id}";
        _memoryCache.Set(otpKey, code, TimeSpan.FromMinutes(15));
        _memoryCache.Set(rateLimitKey, true, TimeSpan.FromSeconds(60));
        _memoryCache.Remove($"email_confirm_attempts_{user.Id}");

        try
        {
            await _emailSender.SendEmailConfirmationCodeAsync(
                user.Email,
                user.DisplayName ?? user.UserName ?? "Инженер",
                code,
                HttpContext.RequestAborted);

            _logger.LogInformation("Email confirmation dispatched to user ID {UserId}", user.Id);
            return Ok(new { message = $"Код подтверждения отправлен на адрес {user.Email}. Срок действия: 15 минут." });
        }
        catch (Exception ex)
        {
            _memoryCache.Remove(rateLimitKey);
            _memoryCache.Remove(otpKey);
            _logger.LogError(ex, "Failed to send email confirmation for user ID {UserId}", user.Id);

            if (ex.InnerException is MailKit.Net.Smtp.SmtpCommandException smtpEx &&
                (smtpEx.ErrorCode == MailKit.Net.Smtp.SmtpErrorCode.RecipientNotAccepted ||
                 smtpEx.Message.Contains("recipient", StringComparison.OrdinalIgnoreCase)))
            {
                return BadRequest(new { error = $"Почтовый сервер отклонил адрес «{user.Email}». Проверьте корректность E-mail в профиле." });
            }

            return StatusCode(500, new { error = "Не удалось отправить письмо с кодом подтверждения. Проверьте доступность почтового сервиса." });
        }
    }

    [HttpPost("verify-email-code")]
    public async Task<IActionResult> VerifyEmailCode([FromBody] VerifyEmailCodeDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        if (user.EmailConfirmed)
        {
            return Ok(new { message = "Почтовый адрес уже подтверждён.", emailConfirmed = true });
        }

        if (string.IsNullOrWhiteSpace(dto.Code) || dto.Code.Trim().Length != 6)
        {
            return BadRequest(new { error = "Код подтверждения должен состоять ровно из 6 цифр." });
        }

        var otpKey = $"email_confirm_code_{user.Id}";
        var attemptsKey = $"email_confirm_attempts_{user.Id}";

        int currentAttempts = _memoryCache.Get<int?>(attemptsKey) ?? 0;
        if (currentAttempts >= MaxFailedVerificationAttempts)
        {
            _memoryCache.Remove(otpKey);
            return BadRequest(new { error = "Превышено максимальное количество попыток ввода кода. Код подтверждения аннулирован в целях безопасности. Запросите новый код." });
        }

        if (!_memoryCache.TryGetValue(otpKey, out string? cachedCode) || string.IsNullOrEmpty(cachedCode))
        {
            return BadRequest(new { error = "Срок действия кода подтверждения истёк или код не запрашивался. Пожалуйста, запросите новый код." });
        }

        if (!string.Equals(cachedCode.Trim(), dto.Code.Trim(), StringComparison.Ordinal))
        {
            currentAttempts++;
            if (currentAttempts >= MaxFailedVerificationAttempts)
            {
                _memoryCache.Remove(otpKey);
                _memoryCache.Remove(attemptsKey);
                return BadRequest(new { error = "Превышено максимальное количество попыток ввода кода. Код подтверждения аннулирован в целях безопасности. Запросите новый код." });
            }

            _memoryCache.Set(attemptsKey, currentAttempts, TimeSpan.FromMinutes(15));
            return BadRequest(new { error = $"Неверный код подтверждения. Осталось попыток: {MaxFailedVerificationAttempts - currentAttempts}." });
        }

        user.EmailConfirmed = true;
        var updateResult = await _userManager.UpdateAsync(user);
        if (!updateResult.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", updateResult.Errors.Select(e => e.Description)) });
        }

        _memoryCache.Remove(otpKey);
        _memoryCache.Remove(attemptsKey);
        _logger.LogInformation("User ID {UserId} successfully confirmed email address {Email}", user.Id, user.Email);

        return Ok(new
        {
            message = "Почтовый адрес успешно подтверждён! Учётная запись инженера активирована.",
            emailConfirmed = true
        });
    }

    [HttpPost("2fa/email/send-code")]
    public async Task<IActionResult> SendTwoFactorEmailCode()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        if (!user.EmailConfirmed || string.IsNullOrWhiteSpace(user.Email))
        {
            return BadRequest(new { error = "Для подключения 2FA по почте необходимо сначала подтвердить адрес электронной почты." });
        }

        var rateLimitKey = $"2fa_email_rate_{user.Id}";
        if (_memoryCache.TryGetValue(rateLimitKey, out _))
        {
            return BadRequest(new { error = "Код уже отправлен. Подождите 60 секунд перед повторным запросом." });
        }

        var code = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var cacheKey = $"2fa_enable_email_{user.Id}";
        _memoryCache.Set(cacheKey, code, TimeSpan.FromMinutes(10));
        _memoryCache.Set(rateLimitKey, true, TimeSpan.FromSeconds(60));
        _memoryCache.Remove($"2fa_enable_attempts_{user.Id}");

        try
        {
            await _emailSender.SendTwoFactorCodeAsync(
                user.Email,
                user.DisplayName ?? user.UserName ?? "Инженер",
                code,
                HttpContext.RequestAborted);

            _logger.LogInformation("2FA activation code sent to user ID {UserId}", user.Id);
            return Ok(new { message = $"Код подтверждения отправлен на адрес {user.Email}. Срок действия: 10 минут." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send 2FA setup email for user ID {UserId}", user.Id);
            return StatusCode(500, new { error = "Не удалось отправить письмо с кодом подтверждения." });
        }
    }

    [HttpPost("2fa/email/enable")]
    public async Task<IActionResult> EnableTwoFactorEmail([FromBody] TwoFactorCodeDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        if (string.IsNullOrWhiteSpace(dto.Code) || dto.Code.Trim().Length != 6)
        {
            return BadRequest(new { error = "Код должен состоять из 6 цифр." });
        }

        var cacheKey = $"2fa_enable_email_{user.Id}";
        var attemptsKey = $"2fa_enable_attempts_{user.Id}";

        int currentAttempts = _memoryCache.Get<int?>(attemptsKey) ?? 0;
        if (currentAttempts >= MaxFailedVerificationAttempts)
        {
            _memoryCache.Remove(cacheKey);
            return BadRequest(new { error = "Превышено максимальное количество попыток ввода кода. Код аннулирован в целях безопасности. Запросите новый код." });
        }

        if (!_memoryCache.TryGetValue(cacheKey, out string? cachedCode) || string.IsNullOrEmpty(cachedCode))
        {
            return BadRequest(new { error = "Срок действия проверочного кода истёк или он не запрашивался." });
        }

        if (!string.Equals(cachedCode.Trim(), dto.Code.Trim(), StringComparison.Ordinal))
        {
            currentAttempts++;
            if (currentAttempts >= MaxFailedVerificationAttempts)
            {
                _memoryCache.Remove(cacheKey);
                _memoryCache.Remove(attemptsKey);
                return BadRequest(new { error = "Превышено максимальное количество попыток ввода проверочного кода. Код аннулирован в целях безопасности. Запросите новый код." });
            }

            _memoryCache.Set(attemptsKey, currentAttempts, TimeSpan.FromMinutes(10));
            return BadRequest(new { error = $"Неверный проверочный код. Осталось попыток: {MaxFailedVerificationAttempts - currentAttempts}." });
        }

        user.TwoFactorEnabled = true;
        user.PreferredTwoFactorMethod = "Email";
        var result = await _userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", result.Errors.Select(e => e.Description)) });
        }

        _memoryCache.Remove(cacheKey);
        _memoryCache.Remove(attemptsKey);
        await EnsureCurrentDeviceTrustedAsync(user.Id, null, null);
        _logger.LogInformation("Two-Factor Authentication (Email) enabled for user ID {UserId}", user.Id);

        return Ok(new
        {
            message = "Двухфакторная аутентификация по Email успешно активирована!",
            twoFactorEnabled = true,
            preferredTwoFactorMethod = "Email"
        });
    }

    [HttpPost("2fa/authenticator/setup")]
    public async Task<IActionResult> SetupAuthenticator()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        var unformattedKey = await _userManager.GetAuthenticatorKeyAsync(user);
        if (string.IsNullOrEmpty(unformattedKey))
        {
            await _userManager.ResetAuthenticatorKeyAsync(user);
            unformattedKey = await _userManager.GetAuthenticatorKeyAsync(user);
        }

        var email = user.Email ?? user.UserName ?? "user";
        var authenticatorUri = $"otpauth://totp/UrFU%20HeatBalance:{Uri.EscapeDataString(email)}?secret={unformattedKey}&issuer=UrFU%20HeatBalance&digits=6";
        var formattedKey = FormatKey(unformattedKey);

        return Ok(new
        {
            sharedKey = formattedKey,
            rawSecret = unformattedKey,
            authenticatorUri = authenticatorUri
        });
    }

    [HttpPost("2fa/authenticator/enable")]
    public async Task<IActionResult> EnableAuthenticator([FromBody] TwoFactorCodeDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        var verificationCode = dto.Code.Replace(" ", string.Empty).Replace("-", string.Empty);
        var isValid = await _userManager.VerifyTwoFactorTokenAsync(user, TokenOptions.DefaultAuthenticatorProvider, verificationCode);

        if (!isValid)
        {
            return BadRequest(new { error = "Неверный код из приложения. Убедитесь, что время на вашем устройстве установлено точно, и повторите ввод." });
        }

        user.TwoFactorEnabled = true;
        user.PreferredTwoFactorMethod = "Authenticator";
        var result = await _userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", result.Errors.Select(e => e.Description)) });
        }

        await EnsureCurrentDeviceTrustedAsync(user.Id, null, null);
        _logger.LogInformation("Two-Factor Authentication (Authenticator App) enabled for user ID {UserId}", user.Id);

        return Ok(new
        {
            message = "Двухфакторная аутентификация через приложение успешно включена!",
            twoFactorEnabled = true,
            preferredTwoFactorMethod = "Authenticator",
            hasAuthenticator = true
        });
    }

    [HttpPost("2fa/set-preferred-method")]
    public async Task<IActionResult> SetPreferredMethod([FromBody] SetPreferredMethodDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        if (string.Equals(dto.Method, "Authenticator", StringComparison.OrdinalIgnoreCase))
        {
            var key = await _userManager.GetAuthenticatorKeyAsync(user);
            if (string.IsNullOrEmpty(key))
            {
                return BadRequest(new { error = "Сначала необходимо настроить приложение-аутентификатор." });
            }
            user.PreferredTwoFactorMethod = "Authenticator";
        }
        else if (string.Equals(dto.Method, "Email", StringComparison.OrdinalIgnoreCase))
        {
            if (!user.EmailConfirmed)
            {
                return BadRequest(new { error = "Для выбора Email подтвердите адрес электронной почты." });
            }
            user.PreferredTwoFactorMethod = "Email";
        }
        else
        {
            return BadRequest(new { error = "Недопустимый метод двухфакторной аутентификации." });
        }

        await _userManager.UpdateAsync(user);
        return Ok(new
        {
            message = $"Основной метод 2FA изменён на {(user.PreferredTwoFactorMethod == "Email" ? "Email" : "Приложение")}.",
            preferredTwoFactorMethod = user.PreferredTwoFactorMethod
        });
    }

    [HttpPost("2fa/disable")]
    public async Task<IActionResult> DisableTwoFactor([FromBody] DisableTwoFactorDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        var isPasswordValid = await _userManager.CheckPasswordAsync(user, dto.Password);
        if (!isPasswordValid)
        {
            return BadRequest(new { error = "Неверный пароль. Для отключения защиты необходимо подтвердить пароль учётной записи." });
        }

        user.TwoFactorEnabled = false;
        var result = await _userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", result.Errors.Select(e => e.Description)) });
        }

        _logger.LogInformation("Two-Factor Authentication disabled for user ID {UserId}", user.Id);

        return Ok(new
        {
            message = "Двухфакторная аутентификация успешно отключена.",
            twoFactorEnabled = false
        });
    }

    [HttpGet("devices")]
    public async Task<IActionResult> GetDevices([FromQuery] string? currentDeviceId)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var headerDeviceId = Request.Headers["X-Device-Id"].FirstOrDefault();
        var effectiveCurrentId = !string.IsNullOrEmpty(currentDeviceId) ? currentDeviceId : headerDeviceId;

        var sessions = await _db.UserDeviceSessions
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.IsPrimary)
            .ThenByDescending(s => s.LastActiveAt)
            .Select(s => new
            {
                id = s.Id,
                deviceId = s.DeviceId,
                deviceName = s.DeviceName,
                ipAddress = s.IpAddress,
                createdAt = s.CreatedAt,
                lastActiveAt = s.LastActiveAt,
                loginCount = s.LoginCount,
                isPrimary = s.IsPrimary,
                isCurrent = (!string.IsNullOrEmpty(effectiveCurrentId) && s.DeviceId == effectiveCurrentId)
            })
            .ToListAsync();

        return Ok(sessions);
    }

    [HttpDelete("devices/{id:int}")]
    public async Task<IActionResult> RevokeDevice(int id)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var session = await _db.UserDeviceSessions
            .FirstOrDefaultAsync(s => s.Id == id && s.UserId == userId);

        if (session != null)
        {
            if (session.IsPrimary)
            {
                return BadRequest(new { error = "Невозможно отвязать основное устройство аккаунта. Это устройство используется чаще всего и защищено от удаления в целях безопасности." });
            }

            var deviceId = session.DeviceId;
            _db.UserDeviceSessions.Remove(session);
            await _db.SaveChangesAsync();

            if (_tokenManager != null)
            {
                try
                {
                    await foreach (var token in _tokenManager.FindBySubjectAsync(userId))
                    {
                        var payload = await _tokenManager.GetPayloadAsync(token);
                        if (!string.IsNullOrEmpty(payload) && payload.Contains(deviceId))
                        {
                            await _tokenManager.TryRevokeAsync(token);
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Failed to revoke OpenIddict tokens for device {DeviceId}", deviceId);
                }
            }

            _logger.LogInformation("Revoked device session {DeviceId} for user {UserId}", session.DeviceId, userId);
        }

        return Ok(new { message = "Устройство успешно отвязано от учётной записи." });
    }

    [HttpPost("devices/send-revoke-code")]
    public async Task<IActionResult> SendRevokeOtherDevicesEmailCode()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        if (!user.EmailConfirmed || string.IsNullOrWhiteSpace(user.Email))
        {
            return BadRequest(new { error = "Для получения проверочного кода необходимо подтвердить рабочий адрес электронной почты." });
        }

        var rateLimitKey = $"revoke_devices_rate_{user.Id}";
        if (_memoryCache.TryGetValue(rateLimitKey, out _))
        {
            return BadRequest(new { error = "Код уже отправлен. Подождите 60 секунд перед повторным запросом." });
        }

        var code = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var cacheKey = $"revoke_devices_code_{user.Id}";
        _memoryCache.Set(cacheKey, code, TimeSpan.FromMinutes(10));
        _memoryCache.Set(rateLimitKey, true, TimeSpan.FromSeconds(60));
        _memoryCache.Remove($"revoke_devices_attempts_{user.Id}");

        try
        {
            await _emailSender.SendTwoFactorCodeAsync(
                user.Email,
                user.DisplayName ?? user.UserName ?? "Инженер",
                code,
                HttpContext.RequestAborted);

            _logger.LogInformation("Revoke device sessions OTP sent to user ID {UserId}", user.Id);
            return Ok(new { message = $"Код подтверждения отправлен на адрес {user.Email}. Срок действия: 10 минут." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send revoke devices email code for user ID {UserId}", user.Id);
            return StatusCode(500, new { error = "Не удалось отправить письмо с кодом подтверждения. Проверьте доступность почтового сервиса." });
        }
    }

    [HttpPost("devices/revoke-others")]
    public async Task<IActionResult> RevokeOtherDevices([FromBody] RevokeOtherDevicesDto? dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userId))
            return Unauthorized();

        var user = await _userManager.FindByIdAsync(userId);
        if (user is null)
            return NotFound();

        // 1. Проверка безопасности: требуется код 2FA (если 2FA включена) или пароль (если 2FA отключена)
        if (user.TwoFactorEnabled)
        {
            if (string.IsNullOrWhiteSpace(dto?.Code))
            {
                return BadRequest(new { error = "Для завершения других сессий введите проверочный код двухфакторной аутентификации." });
            }

            var method = !string.IsNullOrWhiteSpace(dto.Method)
                ? dto.Method
                : (user.PreferredTwoFactorMethod ?? (await _userManager.GetAuthenticatorKeyAsync(user) != null ? "Authenticator" : "Email"));

            bool isCodeValid = false;

            if (method.Equals("Authenticator", StringComparison.OrdinalIgnoreCase))
            {
                var cleanCode = dto.Code.Replace(" ", string.Empty).Replace("-", string.Empty);
                isCodeValid = await _userManager.VerifyTwoFactorTokenAsync(user, TokenOptions.DefaultAuthenticatorProvider, cleanCode);
                if (!isCodeValid)
                {
                    return BadRequest(new { error = "Неверный код из приложения-аутентификатора. Проверьте цифры и повторите ввод." });
                }
            }
            else
            {
                var cacheKey = $"revoke_devices_code_{user.Id}";
                var attemptsKey = $"revoke_devices_attempts_{user.Id}";

                int currentAttempts = _memoryCache.Get<int?>(attemptsKey) ?? 0;
                if (currentAttempts >= MaxFailedVerificationAttempts)
                {
                    _memoryCache.Remove(cacheKey);
                    return BadRequest(new { error = "Превышено максимальное количество попыток ввода кода. Код аннулирован в целях безопасности. Запросите новый код." });
                }

                if (!_memoryCache.TryGetValue(cacheKey, out string? cachedCode) || string.IsNullOrEmpty(cachedCode))
                {
                    return BadRequest(new { error = "Срок действия проверочного кода истёк или код не запрашивался. Нажмите «Отправить код» повторно." });
                }

                isCodeValid = string.Equals(cachedCode.Trim(), dto.Code.Trim(), StringComparison.Ordinal);
                if (!isCodeValid)
                {
                    currentAttempts++;
                    if (currentAttempts >= MaxFailedVerificationAttempts)
                    {
                        _memoryCache.Remove(cacheKey);
                        _memoryCache.Remove(attemptsKey);
                        return BadRequest(new { error = "Превышено максимальное количество попыток ввода проверочного кода. Код аннулирован в целях безопасности. Запросите новый код." });
                    }

                    _memoryCache.Set(attemptsKey, currentAttempts, TimeSpan.FromMinutes(15));
                    return BadRequest(new { error = $"Неверный проверочный код из письма. Осталось попыток: {MaxFailedVerificationAttempts - currentAttempts}." });
                }

                _memoryCache.Remove(cacheKey);
                _memoryCache.Remove(attemptsKey);
            }
        }
        else
        {
            // Если 2FA не включена, для безопасности требуем ввод текущего пароля от учётной записи
            if (string.IsNullOrWhiteSpace(dto?.Password))
            {
                return BadRequest(new { error = "Для завершения сессий на других устройствах подтвердите пароль вашей учётной записи." });
            }

            var isPasswordValid = await _userManager.CheckPasswordAsync(user, dto.Password);
            if (!isPasswordValid)
            {
                return BadRequest(new { error = "Неверный пароль учётной записи. Отключение других устройств отменено." });
            }
        }

        var currentDeviceId = dto?.CurrentDeviceId ?? Request.Headers["X-Device-Id"].FirstOrDefault();

        // Защищаем основное устройство: сессии, помеченные как IsPrimary, не могут быть удалены со сторонних устройств
        var otherSessions = await _db.UserDeviceSessions
            .Where(s => s.UserId == userId 
                     && (string.IsNullOrEmpty(currentDeviceId) || s.DeviceId != currentDeviceId)
                     && !s.IsPrimary)
            .ToListAsync();

        var hasPrimaryOtherSession = await _db.UserDeviceSessions
            .AnyAsync(s => s.UserId == userId 
                        && s.IsPrimary 
                        && (string.IsNullOrEmpty(currentDeviceId) || s.DeviceId != currentDeviceId));

        if (otherSessions.Count > 0)
        {
            var count = otherSessions.Count;
            var revokedDeviceIds = otherSessions.Select(s => s.DeviceId).Where(id => !string.IsNullOrEmpty(id)).ToHashSet();
            _db.UserDeviceSessions.RemoveRange(otherSessions);
            await _db.SaveChangesAsync();

            if (_tokenManager != null && revokedDeviceIds.Count > 0)
            {
                try
                {
                    await foreach (var token in _tokenManager.FindBySubjectAsync(userId))
                    {
                        var payload = await _tokenManager.GetPayloadAsync(token);
                        if (!string.IsNullOrEmpty(payload) && revokedDeviceIds.Any(d => payload.Contains(d)))
                        {
                            await _tokenManager.TryRevokeAsync(token);
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Failed to revoke OpenIddict tokens for other devices for user {UserId}", userId);
                }
            }

            _logger.LogInformation("Revoked {Count} other device sessions for user {UserId}", count, userId);

            var message = hasPrimaryOtherSession
                ? $"Завершено сессий: {count}. Основное доверенное устройство и текущий сеанс остались активными и защищены."
                : $"Все остальные сессии ({count}) успешно завершены. Текущее устройство осталось активным.";

            return Ok(new { message });
        }

        if (hasPrimaryOtherSession)
        {
            return Ok(new { message = "Других сторонних сессий не найдено. Основное доверенное устройство защищено от отвязки." });
        }

        return Ok(new { message = "Других активных устройств не найдено." });
    }

    private async Task EnsureCurrentDeviceTrustedAsync(string userId, string? deviceId, string? deviceName)
    {
        if (string.IsNullOrEmpty(deviceId))
        {
            deviceId = Request.Headers["X-Device-Id"].FirstOrDefault();
        }
        if (string.IsNullOrEmpty(deviceId)) return;

        if (string.IsNullOrEmpty(deviceName))
        {
            deviceName = Request.Headers["X-Device-Name"].FirstOrDefault() ?? "Веб-браузер";
        }

        var clientIp = GetClientIpAddress();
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
                DeviceName = deviceName,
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
            if (!string.IsNullOrEmpty(deviceName) && deviceName != "Веб-браузер")
            {
                session.DeviceName = deviceName;
            }
        }

        // Пересчитываем основное устройство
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

    private static string FormatKey(string? unformattedKey)
    {
        if (string.IsNullOrEmpty(unformattedKey)) return string.Empty;
        var result = new System.Text.StringBuilder();
        int currentPosition = 0;
        while (currentPosition + 4 < unformattedKey.Length)
        {
            result.Append(unformattedKey.AsSpan(currentPosition, 4)).Append(' ');
            currentPosition += 4;
        }
        if (currentPosition < unformattedKey.Length)
        {
            result.Append(unformattedKey.AsSpan(currentPosition));
        }
        return result.ToString().ToLowerInvariant();
    }
}

public sealed class UpdateProfileDto
{
    [Required(ErrorMessage = "Отображаемое имя обязательно.")]
    [StringLength(100, MinimumLength = 1, ErrorMessage = "Отображаемое имя должно содержать от 1 до 100 символов.")]
    public string DisplayName { get; set; } = string.Empty;
}

public sealed class ChangePasswordDto
{
    [Required(ErrorMessage = "Текущий пароль обязателен.")]
    public string OldPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "Новый пароль обязателен.")]
    [MinLength(6, ErrorMessage = "Новый пароль должен содержать не менее 6 символов.")]
    public string NewPassword { get; set; } = string.Empty;
}

public sealed class VerifyEmailCodeDto
{
    [Required(ErrorMessage = "Код подтверждения обязателен.")]
    public string Code { get; set; } = string.Empty;
}

public sealed class TwoFactorCodeDto
{
    [Required(ErrorMessage = "Код обязателен.")]
    public string Code { get; set; } = string.Empty;
}

public sealed class SetPreferredMethodDto
{
    [Required(ErrorMessage = "Метод обязателен.")]
    public string Method { get; set; } = string.Empty;
}

public sealed class DisableTwoFactorDto
{
    [Required(ErrorMessage = "Пароль обязателен.")]
    public string Password { get; set; } = string.Empty;
}

public sealed class RevokeOtherDevicesDto
{
    public string? CurrentDeviceId { get; set; }
    public string? Code { get; set; }
    public string? Method { get; set; }
    public string? Password { get; set; }
}


