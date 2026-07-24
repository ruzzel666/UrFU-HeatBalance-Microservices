namespace HeatBalance.IoTService.Data.Entities;

public enum TelemetryStatus
{
    Pending,
    Success,
    ParsingError,
    CalculationError
}

public sealed class TelemetryLog
{
    public Guid Id { get; set; }
    public Guid DeviceId { get; set; }
    public DateTimeOffset Timestamp { get; set; } = DateTimeOffset.UtcNow;
    public string PayloadJson { get; set; } = "{}";
    public TelemetryStatus Status { get; set; } = TelemetryStatus.Pending;
    public Guid? CalculationRunId { get; set; }
    public string? ErrorMessage { get; set; }
    public string? ResultJson { get; set; }
    public double? Efficiency { get; set; }
}
