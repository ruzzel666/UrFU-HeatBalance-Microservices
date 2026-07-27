namespace HeatBalance.IoTService.Data.Entities;

public sealed class GroupTelemetryLog
{
    public Guid Id { get; set; }
    public Guid GroupId { get; set; }
    public DateTimeOffset Timestamp { get; set; } = DateTimeOffset.UtcNow;
    public string MergedPayloadJson { get; set; } = "{}";
    public TelemetryStatus Status { get; set; } = TelemetryStatus.Pending;
    public double? Efficiency { get; set; }
    public string? ResultJson { get; set; }
    public string? ErrorMessage { get; set; }
}
