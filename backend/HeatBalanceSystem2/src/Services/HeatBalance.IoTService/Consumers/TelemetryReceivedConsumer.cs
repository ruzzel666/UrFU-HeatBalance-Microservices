using System.Text.Json;
using System.Text.Json.Nodes;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using HeatBalance.Contracts.Events;
using HeatBalance.Contracts.Commands;
using HeatBalance.IoTService.Data;
using HeatBalance.IoTService.Data.Entities;
using HeatBalance.IoTService.Services;
using HeatBalance.Math;

namespace HeatBalance.IoTService.Consumers;

public sealed class TelemetryReceivedConsumer : IConsumer<TelemetryReceivedEvent>
{
    private readonly IoTDbContext _dbContext;
    private readonly DatasetApiClient _datasetApiClient;
    private readonly FurnaceCalculationClient _calculationClient;
    private readonly RunApiClient _runApiClient;
    private readonly ILogger<TelemetryReceivedConsumer> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public TelemetryReceivedConsumer(
        IoTDbContext dbContext,
        DatasetApiClient datasetApiClient,
        FurnaceCalculationClient calculationClient,
        RunApiClient runApiClient,
        ILogger<TelemetryReceivedConsumer> logger)
    {
        _dbContext = dbContext;
        _datasetApiClient = datasetApiClient;
        _calculationClient = calculationClient;
        _runApiClient = runApiClient;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<TelemetryReceivedEvent> context)
    {
        var message = context.Message;
        _logger.LogInformation("Processing telemetry log {TelemetryLogId} for device {DeviceId}", 
            message.TelemetryLogId, message.DeviceId);

        var log = await _dbContext.TelemetryLogs.FirstOrDefaultAsync(x => x.Id == message.TelemetryLogId);
        if (log is null)
        {
            _logger.LogWarning("Telemetry log {TelemetryLogId} not found in DB.", message.TelemetryLogId);
            return;
        }

        var device = await _dbContext.Devices.FirstOrDefaultAsync(x => x.Id == message.DeviceId);
        if (device is null)
        {
            log.Status = TelemetryStatus.CalculationError;
            log.ErrorMessage = $"Device {message.DeviceId} not found.";
            await _dbContext.SaveChangesAsync();
            return;
        }

        try
        {
            // 1. Fetch template dataset
            var dataset = await _datasetApiClient.GetDatasetAsync(device.DatasetId);

            // Defense-in-depth: Ensure device owner matches dataset owner
            if (!string.IsNullOrEmpty(device.OwnerId) && !string.IsNullOrEmpty(dataset.OwnerId) &&
                !string.Equals(device.OwnerId, dataset.OwnerId, StringComparison.OrdinalIgnoreCase))
            {
                _logger.LogWarning(
                    "Security violation: Device {DeviceId} (owner {DeviceOwner}) is bound to foreign dataset {DatasetId} owned by {DatasetOwner}. Aborting telemetry processing.",
                    device.Id, device.OwnerId, device.DatasetId, dataset.OwnerId);
                log.Status = TelemetryStatus.CalculationError;
                log.ErrorMessage = "Security violation: Device owner does not match dataset owner.";
                await _dbContext.SaveChangesAsync();
                return;
            }

            // 2. Merge telemetry payload into dataset input
            var datasetNode = JsonNode.Parse(dataset.InputJson);
            var telemetryNode = JsonNode.Parse(message.PayloadJson);

            if (datasetNode is JsonObject datasetObj && telemetryNode is JsonObject telemetryObj)
            {
                foreach (var property in telemetryObj)
                {
                    datasetObj[property.Key] = property.Value?.DeepClone();
                }
            }

            var mergedInputJson = datasetNode?.ToJsonString() ?? dataset.InputJson;

            // 3. Execute calculations via internal furnace client
            var outputJson = await _calculationClient.CalculateAsync(device.CalculationType, mergedInputJson);

            // 4. Parse output to extract efficiency
            var calculationResult = JsonSerializer.Deserialize<HeatBalanceResult>(outputJson, JsonOptions);
            var efficiency = calculationResult?.Efficiency ?? 0.0;

            // 5. Publish SaveRunCommand to record the calculation in RunService
            var runId = Guid.NewGuid();
            var runOwnerId = !string.IsNullOrWhiteSpace(device.OwnerId) ? device.OwnerId : dataset.OwnerId;
            bool publishedViaBus = false;
            try
            {
                await context.Publish(new SaveRunCommand
                {
                    DatasetId = device.DatasetId,
                    OwnerId = runOwnerId,
                    CalculationType = device.CalculationType,
                    InputJson = mergedInputJson,
                    OutputJson = outputJson,
                    Efficiency = efficiency
                });
                publishedViaBus = true;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not publish SaveRunCommand via message bus. Falling back to HTTP.");
            }

            // Direct HTTP save ONLY as fallback when bus failed or wasn't available
            if (!publishedViaBus)
            {
                await _runApiClient.SaveRunAsync(device.DatasetId, runOwnerId, outputJson);
            }

            // 6. Update log status to success
            log.Status = TelemetryStatus.Success;
            log.CalculationRunId = runId;
            log.Efficiency = efficiency;
            log.ResultJson = outputJson;
            device.LastSeenAt = DateTimeOffset.UtcNow;
            await _dbContext.SaveChangesAsync();

            _logger.LogInformation("Successfully processed telemetry {TelemetryLogId}. Run saved.", message.TelemetryLogId);
        }
        catch (JsonException ex)
        {
            log.Status = TelemetryStatus.ParsingError;
            log.ErrorMessage = $"JSON parsing error: {ex.Message}";
            await _dbContext.SaveChangesAsync();
            _logger.LogError(ex, "Failed to parse JSON for telemetry log {TelemetryLogId}", message.TelemetryLogId);
        }
        catch (Exception ex)
        {
            log.Status = TelemetryStatus.CalculationError;
            log.ErrorMessage = ex.Message;
            await _dbContext.SaveChangesAsync();
            _logger.LogError(ex, "Failed to process telemetry log {TelemetryLogId}", message.TelemetryLogId);
        }
    }
}
