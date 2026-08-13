using HeatBalance.Contracts;

namespace HeatBalance.IoTService.Data.Entities;

public sealed class IoTDevice
{
    public Guid Id { get; set; }
    public string OwnerId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string AccessToken { get; set; } = string.Empty;
    public CalculationType CalculationType { get; set; }
    public Guid DatasetId { get; set; }
    public int SensorType { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? LastSeenAt { get; set; }
}
