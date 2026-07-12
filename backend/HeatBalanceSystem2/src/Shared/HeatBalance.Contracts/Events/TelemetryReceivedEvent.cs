namespace HeatBalance.Contracts.Events;

public sealed class TelemetryReceivedEvent
{
    public Guid TelemetryLogId { get; set; }
    public Guid DeviceId { get; set; }
    public string PayloadJson { get; set; } = string.Empty;
    public DateTimeOffset Timestamp { get; set; }
}
