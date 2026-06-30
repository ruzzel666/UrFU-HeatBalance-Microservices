using HeatBalance.Contracts.Events;
using HeatBalance.RunService.Data;
using MassTransit;
using Microsoft.EntityFrameworkCore;

namespace HeatBalance.RunService.Consumers;

public sealed class DatasetDeletedConsumer : IConsumer<DatasetDeletedEvent>
{
    private readonly RunDbContext _db;
    private readonly ILogger<DatasetDeletedConsumer> _logger;

    public DatasetDeletedConsumer(RunDbContext db, ILogger<DatasetDeletedConsumer> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<DatasetDeletedEvent> context)
    {
        var datasetId = context.Message.DatasetId;
        _logger.LogInformation("Processing DatasetDeletedEvent for DatasetId: {DatasetId}", datasetId);

        var runs = await _db.CalculationRuns.Where(x => x.InputDataSetId == datasetId).ToListAsync(context.CancellationToken);
        if (runs.Count > 0)
        {
            _db.CalculationRuns.RemoveRange(runs);
            await _db.SaveChangesAsync(context.CancellationToken);
            _logger.LogInformation("Deleted {Count} runs associated with DatasetId: {DatasetId}", runs.Count, datasetId);
        }
        else
        {
            _logger.LogInformation("No runs found associated with DatasetId: {DatasetId}", datasetId);
        }
    }
}
