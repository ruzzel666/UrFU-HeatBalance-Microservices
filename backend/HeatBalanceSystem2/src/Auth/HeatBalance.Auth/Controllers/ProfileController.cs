using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using OpenIddict.Validation.AspNetCore;
using System.Security.Claims;
using System.ComponentModel.DataAnnotations;
using HeatBalance.Contracts;
using HeatBalance.Auth.Services;

namespace HeatBalance.Auth.Controllers;

[Authorize(AuthenticationSchemes = OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme)]
[ApiController]
[Route("api/auth/profile")]
public sealed class ProfileController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IEmailSender _emailSender;
    private readonly IMemoryCache _memoryCache;
    private readonly ILogger<ProfileController> _logger;

    public ProfileController(
        UserManager<ApplicationUser> userManager,
        IEmailSender emailSender,
        IMemoryCache memoryCache,
        ILogger<ProfileController> logger)
    {
        _userManager = userManager;
        _emailSender = emailSender;
        _memoryCache = memoryCache;
        _logger = logger;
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

        return Ok(new
        {
            userName = user.UserName,
            email = user.Email,
            emailConfirmed = user.EmailConfirmed,
            displayName = user.DisplayName,
            roles = roles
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

        user.DisplayName = dto.DisplayName;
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
            _logger.LogError(ex, "Failed to send email confirmation for user ID {UserId}", user.Id);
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
        if (!_memoryCache.TryGetValue(otpKey, out string? cachedCode) || string.IsNullOrEmpty(cachedCode))
        {
            return BadRequest(new { error = "Срок действия кода подтверждения истёк или код не запрашивался. Пожалуйста, запросите новый код." });
        }

        if (!string.Equals(cachedCode.Trim(), dto.Code.Trim(), StringComparison.Ordinal))
        {
            return BadRequest(new { error = "Неверный код подтверждения. Проверьте цифры из письма и повторите попытку." });
        }

        user.EmailConfirmed = true;
        var updateResult = await _userManager.UpdateAsync(user);
        if (!updateResult.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", updateResult.Errors.Select(e => e.Description)) });
        }

        _memoryCache.Remove(otpKey);
        _logger.LogInformation("User ID {UserId} successfully confirmed email address {Email}", user.Id, user.Email);

        return Ok(new
        {
            message = "Почтовый адрес успешно подтверждён! Учётная запись инженера активирована.",
            emailConfirmed = true
        });
    }
}

public sealed class UpdateProfileDto
{
    [Required(ErrorMessage = "Отображаемое имя обязательно.")]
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
