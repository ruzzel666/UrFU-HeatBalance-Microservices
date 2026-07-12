using MassTransit;
using HeatBalance.Contracts.Commands;
using HeatBalance.RunService.Data;

namespace HeatBalance.RunService.Consumers;

public sealed class SaveRunConsumer : IConsumer<SaveRunCommand>
{
    private readonly RunDbContext _dbContext;
    private readonly ILogger<SaveRunConsumer> _logger;

    public SaveRunConsumer(RunDbContext dbContext, ILogger<SaveRunConsumer> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<SaveRunCommand> context)
    {
        var message = context.Message;
        _logger.LogInformation("Asynchronously saving execution run for dataset {DatasetId} and owner {OwnerId}", 
            message.DatasetId, message.OwnerId);

        var run = new CalculationRunEntity
        {
            Id = Guid.NewGuid(),
            InputDataSetId = message.DatasetId,
            OwnerId = message.OwnerId,
            ExecutedAt = DateTimeOffset.UtcNow,
            ResultJson = message.OutputJson,
            Notes = "IoT Automated Run"
        };

        _dbContext.CalculationRuns.Add(run);
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Successfully saved IoT calculation run {RunId} in RunService DB.", run.Id);
    }
}
