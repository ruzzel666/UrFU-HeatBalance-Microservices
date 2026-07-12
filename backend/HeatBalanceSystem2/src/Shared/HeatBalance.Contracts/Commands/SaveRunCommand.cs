namespace HeatBalance.Contracts.Commands;

public sealed class SaveRunCommand
{
    public Guid DatasetId { get; set; }
    public string OwnerId { get; set; } = string.Empty;
    public CalculationType CalculationType { get; set; }
    public string InputJson { get; set; } = "{}";
    public string OutputJson { get; set; } = "{}";
    public double Efficiency { get; set; }
}
