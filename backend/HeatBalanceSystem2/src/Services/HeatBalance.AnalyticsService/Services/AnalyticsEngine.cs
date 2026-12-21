using System.Text.Json;
using System.Text.Json.Nodes;
using HeatBalance.AnalyticsService.Models;
using HeatBalance.Contracts;
using HeatBalance.Math;
using Microsoft.Extensions.Caching.Memory;

namespace HeatBalance.AnalyticsService.Services;

public sealed class AnalyticsEngine
{
    private readonly RunServiceClient _runServiceClient;
    private readonly DatasetServiceClient _datasetServiceClient;
    private readonly IoTServiceClient _ioTServiceClient;
    private readonly IMemoryCache _cache;
    private readonly ILogger<AnalyticsEngine> _logger;

    private static readonly Dictionary<int, string> FurnaceTypeLabels = new()
    {
        { 1, "Конвейерная печь" },   // ConveyorKiln = 1
        { 2, "Камерная печь" },      // ChamberKiln = 2
        { 3, "Электрическая печь" }, // ElectricKiln = 3
        { 4, "Сушильный барабан" }   // DrumDryer = 4
    };

    private static readonly Dictionary<string, string> FieldLabels = new()
    {
        { "airTemperature", "Температура воздуха" },
        { "initialMaterialTemp", "Начальная температура материала" },
        { "recirculateTemp", "Температура рециркулята" },
        { "gasPressureKPa", "Давление газа" },
        { "airPressureKPa", "Давление воздуха" },
        { "initialMoisture", "Начальная влажность" },
        { "finalMoisture", "Конечная влажность" },
        { "airFlowCoefficient", "Коэффициент расхода воздуха (α)" },
        { "deltaAlpha", "Увеличение α при рециркуляции" },
        { "dryMaterialMass", "Масса сухого материала" },
        { "cartAndFurnaceMass", "Масса тележки и оснастки" },
        { "heatingElementPower", "Мощность нагревателя" },
        { "electricPower", "Электрическая мощность" },
        { "voltageV", "Напряжение" },
        { "currentA", "Сила тока" },
        { "dryingTime", "Время сушки" },
        { "tempRiseTime", "Время подъёма температуры" },
        { "holdingTime", "Время выдержки" },
        { "coolingTime", "Время охлаждения" },
        { "drumRotationSpeed", "Частота вращения барабана" },
        { "co2Percentage", "Содержание CO₂" },
        { "o2Percentage", "Содержание O₂" },
        { "coPercentage", "Содержание CO" },
        { "wallsHtc", "Коэффициент теплоотдачи стенок" },
        { "wallsTempDiff", "Перепад температуры на стенках" },
        { "vaultHtc", "Коэффициент теплоотдачи свода" },
        { "vaultTempDiff", "Перепад температуры на своде" },
        { "coolingWaterFlow", "Расход охлаждающей воды" },
        { "waterInletTemp", "Температура воды на входе" },
        { "waterOutletTemp", "Температура воды на выходе" },
        { "brickThickness", "Толщина кирпичной кладки" },
        { "backfillThickness", "Толщина засыпки" },
        { "doorThickness", "Толщина двери" },
        { "outerWallTemp", "Температура наружной стенки" },
        { "outerVaultTemp", "Температура наружного свода" },
        { "outerDoorTemp", "Температура наружной двери" },
        { "airFlowRate", "Расход вентиляционного воздуха" },
        { "inletAirTemp", "Температура входящего воздуха" },
        { "outletAirTemp", "Температура уходящего воздуха" },
        { "airHeatCapacity", "Теплоёмкость воздуха" }
    };

    public AnalyticsEngine(
        RunServiceClient runServiceClient,
        DatasetServiceClient datasetServiceClient,
        IoTServiceClient ioTServiceClient,
        IMemoryCache cache,
        ILogger<AnalyticsEngine> logger)
    {
        _runServiceClient = runServiceClient;
        _datasetServiceClient = datasetServiceClient;
        _ioTServiceClient = ioTServiceClient;
        _cache = cache;
        _logger = logger;
    }

    public async Task<List<CalculationDataRecord>> FetchAllRecordsAsync(string userToken, string? userId = null, bool forceRefresh = false, CancellationToken ct = default)
    {
        var cacheKey = $"analytics_records_{userId ?? "all"}";
        if (forceRefresh)
        {
            _cache.Remove(cacheKey);
        }
        else if (_cache.TryGetValue<List<CalculationDataRecord>>(cacheKey, out var cachedRecords) && cachedRecords != null)
        {
            return cachedRecords;
        }

        var records = new List<CalculationDataRecord>();

        // 1. Fetch standard runs from RunService and join with DatasetService metadata
        var runs = await _runServiceClient.GetAllRunsAsync(userToken, ct);
        if (!string.IsNullOrEmpty(userId))
        {
            runs = runs.Where(r => string.Equals(r.OwnerId, userId, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        var datasets = await _datasetServiceClient.GetAllDatasetsAsync(userToken, ct);
        if (!string.IsNullOrEmpty(userId))
        {
            datasets = datasets.Where(d => string.Equals(d.OwnerId, userId, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        var datasetMap = datasets.ToDictionary(d => d.Id);
        var handledDatasetIds = new HashSet<Guid>();

        foreach (var run in runs)
        {
            handledDatasetIds.Add(run.InputDataSetId);
            var eff = ExtractEfficiency(run.ResultJson);
            datasetMap.TryGetValue(run.InputDataSetId, out var dataset);
            var calcType = dataset != null ? (int)dataset.CalculationType : 1;
            var scopeName = dataset != null ? dataset.Name : (FurnaceTypeLabels.GetValueOrDefault(calcType, "Установка"));
            var inputJson = dataset?.InputJson ?? "{}";

            records.Add(new CalculationDataRecord(
                run.Id,
                run.ExecutedAt,
                calcType,
                scopeName,
                eff,
                inputJson,
                run.ResultJson,
                IsIoT: false
            ));
        }

        // 2. Include all saved calculation variants from DatasetService that don't have a separate run
        foreach (var dataset in datasets)
        {
            if (!handledDatasetIds.Contains(dataset.Id))
            {
                var (eff, resultJson) = CalculateForDataset(dataset.CalculationType, dataset.InputJson);
                var calcType = (int)dataset.CalculationType;
                var scopeName = !string.IsNullOrWhiteSpace(dataset.Name)
                    ? dataset.Name
                    : FurnaceTypeLabels.GetValueOrDefault(calcType, "Установка");
                var timestamp = dataset.UpdatedAt != default && dataset.UpdatedAt > dataset.CreatedAt
                    ? dataset.UpdatedAt
                    : dataset.CreatedAt;

                records.Add(new CalculationDataRecord(
                    dataset.Id,
                    timestamp,
                    calcType,
                    scopeName,
                    eff,
                    dataset.InputJson,
                    resultJson,
                    IsIoT: false
                ));
            }
        }

        // 3. Fetch IoT groups and group history
        var groups = await _ioTServiceClient.GetGroupsAsync(userToken, ct);
        if (!string.IsNullOrEmpty(userId))
        {
            groups = groups.Where(g => string.IsNullOrEmpty(g.OwnerId) || string.Equals(g.OwnerId, userId, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        foreach (var group in groups)
        {
            var history = await _ioTServiceClient.GetGroupHistoryAsync(group.Id, userToken, ct);
            foreach (var log in history.Where(h => h.IsSuccess && h.Efficiency.HasValue))
            {
                var effPct = NormalizeEfficiency(log.Efficiency.GetValueOrDefault());
                records.Add(new CalculationDataRecord(
                    log.Id,
                    log.Timestamp,
                    group.CalculationType,
                    $"IoT Группа: {group.Name}",
                    effPct,
                    log.MergedPayloadJson,
                    log.ResultJson ?? "{}",
                    IsIoT: true
                ));
            }
        }

        // 4. Fetch IoT devices and telemetry logs
        var devices = await _ioTServiceClient.GetDevicesAsync(userToken, ct);
        if (!string.IsNullOrEmpty(userId))
        {
            devices = devices.Where(d => string.IsNullOrEmpty(d.OwnerId) || string.Equals(d.OwnerId, userId, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        foreach (var dev in devices)
        {
            var telemetry = await _ioTServiceClient.GetDeviceTelemetryAsync(dev.Id, userToken, ct);
            foreach (var t in telemetry.Where(l => l.IsSuccess && l.Efficiency.HasValue))
            {
                var effPct = NormalizeEfficiency(t.Efficiency.GetValueOrDefault());
                records.Add(new CalculationDataRecord(
                    t.Id,
                    t.Timestamp,
                    dev.CalculationType,
                    $"IoT Датчик: {dev.Name}",
                    effPct,
                    t.PayloadJson,
                    t.ResultJson ?? "{}",
                    IsIoT: true
                ));
            }
        }

        var sorted = records.OrderBy(r => r.Timestamp).ToList();
        bool allDownstreamOk = _runServiceClient.LastFetchSucceeded
                               && _datasetServiceClient.LastFetchSucceeded
                               && _ioTServiceClient.LastFetchSucceeded;
        if (allDownstreamOk)
        {
            _cache.Set(cacheKey, sorted, new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(90),
                SlidingExpiration = TimeSpan.FromSeconds(30)
            });
        }
        return sorted;
    }

    public AnalyticsSummaryDto GetSummary(List<CalculationDataRecord> records)
    {
        if (records.Count == 0)
        {
            return new AnalyticsSummaryDto(0, 0, 0, "stable", 0, 0, new List<RecommendationDto>());
        }

        var efficiencies = records.Select(r => r.Efficiency).ToList();
        var avg = System.Math.Round(efficiencies.Average(), 2);
        var min = System.Math.Round(efficiencies.Min(), 2);
        var max = System.Math.Round(efficiencies.Max(), 2);

        var trend = DetermineTrend(records);
        var anomalies = DetectAnomalies(records);
        var recommendations = GenerateRecommendations(records);

        return new AnalyticsSummaryDto(
            avg,
            min,
            max,
            trend,
            records.Count,
            anomalies.Count,
            recommendations.Take(4).ToList()
        );
    }

    public EfficiencyTrendDto GetEfficiencyTrend(List<CalculationDataRecord> records, int windowSize = 5)
    {
        if (records.Count == 0)
        {
            return new EfficiencyTrendDto(new List<EfficiencyPointDto>(), "stable", 0, 0);
        }

        windowSize = System.Math.Clamp(windowSize, 1, 365);

        var points = new List<EfficiencyPointDto>();
        for (int i = 0; i < records.Count; i++)
        {
            var current = records[i];
            double? sma = null;
            if (i >= windowSize - 1)
            {
                sma = System.Math.Round(records.Skip(i - windowSize + 1).Take(windowSize).Average(r => r.Efficiency), 2);
            }

            points.Add(new EfficiencyPointDto(
                current.Timestamp,
                System.Math.Round(current.Efficiency, 2),
                sma,
                current.ScopeName
            ));
        }

        var trend = DetermineTrend(records);
        var slope = CalculateSlope(records);
        var avg = System.Math.Round(records.Average(r => r.Efficiency), 2);

        return new EfficiencyTrendDto(points, trend, slope, avg);
    }

    public List<AnomalyDto> DetectAnomalies(List<CalculationDataRecord> records)
    {
        var anomalies = new List<AnomalyDto>();
        if (records.Count == 0) return anomalies;

        // Group records by (CalculationType, Parameter key) so scope=all never mixes incompatible furnace types
        var paramValues = new Dictionary<(int CalcType, string Key), List<(CalculationDataRecord record, double value)>>();

        foreach (var rec in records)
        {
            try
            {
                var node = JsonNode.Parse(rec.InputJson);
                if (node is JsonObject obj)
                {
                    foreach (var prop in obj)
                    {
                        if (prop.Value is JsonValue val && val.TryGetValue<double>(out var dVal) && double.IsFinite(dVal))
                        {
                            var compositeKey = (rec.CalculationType, prop.Key);
                            if (!paramValues.ContainsKey(compositeKey))
                                paramValues[compositeKey] = new List<(CalculationDataRecord, double)>();

                            paramValues[compositeKey].Add((rec, dVal));
                        }
                    }
                }
            }
            catch { }
        }

        foreach (var ((_, key), list) in paramValues)
        {
            // Sample stdDev with N >= 5 ensures |z| >= 2.0 is mathematically reachable
            if (list.Count < 5) continue;

            var vals = list.Select(x => x.value).ToList();
            var mean = vals.Average();
            var variance = vals.Sum(v => System.Math.Pow(v - mean, 2)) / (vals.Count - 1);
            var stdDev = System.Math.Sqrt(variance);

            if (stdDev < 1e-6) continue;

            foreach (var (rec, val) in list)
            {
                var zScore = (val - mean) / stdDev;
                if (System.Math.Abs(zScore) >= 2.0)
                {
                    var severity = System.Math.Abs(zScore) >= 3.0 ? "critical" : "warning";
                    var label = FieldLabels.GetValueOrDefault(key, key);
                    anomalies.Add(new AnomalyDto(
                        rec.Id,
                        rec.Timestamp,
                        rec.ScopeName,
                        label,
                        System.Math.Round(val, 2),
                        System.Math.Round(mean, 2),
                        System.Math.Round(zScore, 2),
                        severity
                    ));
                }
            }
        }

        return anomalies.OrderByDescending(a => a.Timestamp).ToList();
    }

    public DegradationForecastDto GetDegradationForecast(List<CalculationDataRecord> records, double threshold = 15.0)
    {
        if (!double.IsFinite(threshold)) threshold = 15.0;

        if (records.Count < 2)
        {
            var currentAvg = records.Count > 0 ? records.Average(r => r.Efficiency) : 0;
            var singleRisk = records.Count > 0 && currentAvg <= threshold ? "critical" : "low";
            return new DegradationForecastDto(0, System.Math.Round(currentAvg, 2), null, threshold, singleRisk);
        }

        var slope = CalculateSlope(records);
        var currentAvgEff = System.Math.Round(records.Average(r => r.Efficiency), 2);
        var lastRecord = records.Last();

        DateTimeOffset? estimatedDate = null;
        string riskLevel = "low";

        if (lastRecord.Efficiency <= threshold)
        {
            estimatedDate = lastRecord.Timestamp;
            riskLevel = "critical";
        }
        else if (slope < 0)
        {
            var daysRemaining = (threshold - lastRecord.Efficiency) / slope;
            if (daysRemaining > 0 && daysRemaining < 365)
            {
                estimatedDate = lastRecord.Timestamp.AddDays(daysRemaining);
                riskLevel = daysRemaining < 30 ? "high" : daysRemaining < 90 ? "medium" : "low";
            }
        }

        return new DegradationForecastDto(
            System.Math.Round(slope, 4),
            currentAvgEff,
            estimatedDate,
            threshold,
            riskLevel
        );
    }

    public List<RecommendationDto> GenerateRecommendations(List<CalculationDataRecord> records)
    {
        var recommendations = new List<RecommendationDto>();
        if (records.Count == 0) return recommendations;

        var lastRecord = records.Last();
        var sameTypeRecords = records.Where(r => r.CalculationType == lastRecord.CalculationType).ToList();
        if (sameTypeRecords.Count < 2) return recommendations;
        var bestRecord = sameTypeRecords.OrderByDescending(r => r.Efficiency).First();

        if (bestRecord.Id == lastRecord.Id) return recommendations;

        try
        {
            var bestObj = JsonNode.Parse(bestRecord.InputJson) as JsonObject;
            var lastObj = JsonNode.Parse(lastRecord.InputJson) as JsonObject;

            if (bestObj != null && lastObj != null)
            {
                foreach (var prop in lastObj)
                {
                    if (bestObj.ContainsKey(prop.Key) &&
                        prop.Value is JsonValue valLast && valLast.TryGetValue<double>(out var lastVal) &&
                        bestObj[prop.Key] is JsonValue valBest && valBest.TryGetValue<double>(out var bestVal))
                    {
                        if (System.Math.Abs(lastVal) > 1e-6 && System.Math.Abs(bestVal - lastVal) > 1e-3)
                        {
                            var deltaPct = ((bestVal - lastVal) / System.Math.Abs(lastVal)) * 100.0;
                            if (System.Math.Abs(deltaPct) >= 3.0)
                            {
                                var action = deltaPct > 0 ? "increase" : "decrease";
                                var impact = System.Math.Abs(deltaPct) >= 15.0 ? "high" : System.Math.Abs(deltaPct) >= 8.0 ? "medium" : "low";
                                var label = FieldLabels.GetValueOrDefault(prop.Key, prop.Key);

                                recommendations.Add(new RecommendationDto(
                                    prop.Key,
                                    label,
                                    System.Math.Round(lastVal, 2),
                                    System.Math.Round(bestVal, 2),
                                    System.Math.Round(System.Math.Abs(deltaPct), 1),
                                    action,
                                    impact
                                ));
                            }
                        }
                    }
                }
            }
        }
        catch { }

        return recommendations.OrderByDescending(r => r.Impact == "high" ? 3 : r.Impact == "medium" ? 2 : 1).ToList();
    }

    private static double ExtractEfficiency(string resultJson)
    {
        try
        {
            var node = JsonNode.Parse(resultJson);
            if (node is JsonObject obj)
            {
                if (obj.TryGetPropertyValue("efficiency", out var effVal) && effVal != null && effVal.GetValue<double>() is double d)
                {
                    return NormalizeEfficiency(d);
                }
                if (obj.TryGetPropertyValue("Efficiency", out var effVal2) && effVal2 != null && effVal2.GetValue<double>() is double d2)
                {
                    return NormalizeEfficiency(d2);
                }
            }
        }
        catch { }
        return 75.0; // Default baseline fallback
    }

    private static double NormalizeEfficiency(double eff)
    {
        if (eff <= 1.0) return eff * 100.0;
        return eff;
    }

    private static string DetermineTrend(List<CalculationDataRecord> records)
    {
        if (records.Count < 3) return "stable";
        var slope = CalculateSlope(records);
        if (slope > 0.1) return "up";
        if (slope < -0.1) return "down";
        return "stable";
    }

    private static double CalculateSlope(List<CalculationDataRecord> records)
    {
        if (records.Count < 2) return 0;

        int n = records.Count;
        double sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;

        for (int i = 0; i < n; i++)
        {
            double x = i;
            double y = records[i].Efficiency;

            sumX += x;
            sumY += y;
            sumXY += x * y;
            sumX2 += x * x;
        }

        double denominator = (n * sumX2 - sumX * sumX);
        if (System.Math.Abs(denominator) < 1e-6) return 0;

        return (n * sumXY - sumX * sumY) / denominator;
    }

    private static readonly JsonSerializerOptions JsonCalcOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public static (double efficiency, string resultJson) CalculateForDataset(CalculationType type, string inputJson)
    {
        try
        {
            HeatBalanceResult? result = type switch
            {
                CalculationType.ConveyorKiln => HeatBalanceCalculations.Calculate(
                    JsonSerializer.Deserialize<ConveyorKilnInput>(inputJson, JsonCalcOptions) ?? new ConveyorKilnInput()),
                CalculationType.ChamberKiln => HeatBalanceCalculations.Calculate(
                    JsonSerializer.Deserialize<ChamberKilnInput>(inputJson, JsonCalcOptions) ?? new ChamberKilnInput()),
                CalculationType.ElectricKiln => HeatBalanceCalculations.Calculate(
                    JsonSerializer.Deserialize<ElectricKilnInput>(inputJson, JsonCalcOptions) ?? new ElectricKilnInput()),
                CalculationType.DrumDryer => HeatBalanceCalculations.Calculate(
                    JsonSerializer.Deserialize<DrumDryerInput>(inputJson, JsonCalcOptions) ?? new DrumDryerInput()),
                _ => null
            };

            if (result != null)
            {
                var eff = NormalizeEfficiency(result.Efficiency);
                var resJson = JsonSerializer.Serialize(result, JsonCalcOptions);
                return (eff, resJson);
            }
        }
        catch
        {
            // Fallback if deserialization or calculation fails
        }

        var fallbackEff = ExtractEfficiency(inputJson);
        return (fallbackEff, "{}");
    }
}
