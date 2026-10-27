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

    /// <summary>
    /// Количество успешных входов с данного устройства (для определения основного).
    /// </summary>
    public int LoginCount { get; set; } = 1;

    /// <summary>
    /// Признак основного устройства (используется чаще всего, защищено от отвязки).
    /// </summary>
    public bool IsPrimary { get; set; } = false;
}

