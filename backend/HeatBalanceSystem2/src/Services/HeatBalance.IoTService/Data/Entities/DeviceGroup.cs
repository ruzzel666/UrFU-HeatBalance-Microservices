using HeatBalance.Contracts;

namespace HeatBalance.IoTService.Data.Entities;

public sealed class DeviceGroup
{
    public Guid Id { get; set; }
    public string OwnerId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public CalculationType CalculationType { get; set; }
    public Guid DatasetId { get; set; }
    public List<Guid> DeviceIds { get; set; } = new();
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
