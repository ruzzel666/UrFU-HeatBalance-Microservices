namespace HeatBalance.Auth;

/// <summary>
/// Информация об активной сессии устройства пользователя для доверенной 2FA-аутентификации.
/// </summary>
public sealed class UserDeviceSession
{
    public int Id { get; set; }

    public string UserId { get; set; } = string.Empty;

    public string DeviceId { get; set; } = string.Empty;

    public string DeviceName { get; set; } = string.Empty;

    public string? IpAddress { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime LastActiveAt { get; set; } = DateTime.UtcNow;
}
