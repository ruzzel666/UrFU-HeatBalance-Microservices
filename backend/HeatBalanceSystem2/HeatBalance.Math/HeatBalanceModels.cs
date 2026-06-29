using System.ComponentModel.DataAnnotations;

namespace HeatBalance.Math;

public enum DryerUnitType
{
    ConveyorKiln = 1,
    ChamberKiln = 2,
    ElectricKiln = 3,
    DrumDryer = 4
}

public sealed class ConveyorMaterialParameters
{
    public double DryMass { get; set; } = 1000;
    public double InitialMoisture { get; set; } = 10;
    public double FinalMoisture { get; set; } = 2;
    public double InitialTemp { get; set; } = 15;
    public double FinalTemp { get; set; } = 90;
    public double HeatCapacity { get; set; } = 1.2;
}

public sealed class ConveyorTransportParameters
{
    public double TransportMass { get; set; } = 500;
    public double TransportHeatCapacity { get; set; } = 0.48; // steel
    public double TransportInitialTemp { get; set; } = 20;
    public double TransportFinalTemp { get; set; } = 75;
}

public sealed class ConveyorCombustionParameters
{
    public double LowerHeatValue { get; set; } = 37222; // kJ/m3 (natural gas)
    public double AirExcessRatio { get; set; } = 1.2;
    public double AirTemp { get; set; } = 20;
    public double ExhaustGasTemp { get; set; } = 140;
}

public sealed class ConveyorGeometrySurface
{
    public string Name { get; set; } = string.Empty;
    public double Area { get; set; }
    public double HeatTransferCoefficient { get; set; }
    public double TempDifference { get; set; }
}

public sealed class ConveyorGeometryParameters
{
    public List<ConveyorGeometrySurface> Surfaces { get; set; } = new();
}

public sealed class ConveyorKilnInput
{
    // Legacy properties for backward compatibility
    [Range(0.0001, double.MaxValue)]
    public double WetMaterialMassFlowKgPerHour { get; set; } = 1000;

    [Range(0.0, 0.9999)]
    public double MoistureInMassFraction { get; set; } = 0.1;

    [Range(0.0, 0.9999)]
    public double MoistureOutMassFraction { get; set; } = 0.02;

    public double MaterialTempInC { get; set; } = 15;
    public double MaterialTempOutC { get; set; } = 90;

    [Range(0.0, 1.0)]
    public double HeatLossFraction { get; set; } = 0.15;

    [Range(0.0001, double.MaxValue)]
    public double FuelLowerHeatingValueKJPerKg { get; set; } = 42000;

    [Range(0.0, double.MaxValue)]
    public double FuelMassFlowKgPerHour { get; set; }

    // Detailed structured properties based on the spec
    public ConveyorMaterialParameters? MaterialParameters { get; set; }
    public ConveyorTransportParameters? TransportParameters { get; set; }
    public ConveyorCombustionParameters? CombustionParameters { get; set; }
    public ConveyorGeometryParameters? GeometryParameters { get; set; }
}

public sealed class TempScheduleItem
{
    public int Period { get; set; }
    public double TStart { get; set; }
    public double TMid { get; set; }
    public double TEnd { get; set; }
}

public sealed class ChamberKilnInput
{
    // Legacy properties for Compatibility with ProductWebApp pages
    [Range(0.0, double.MaxValue)]
    public double WetMaterialMassFlowKgPerHour { get; set; }

    [Range(0.0, 0.9999)]
    public double MoistureInMassFraction { get; set; }

    [Range(0.0, 0.9999)]
    public double MoistureOutMassFraction { get; set; }

    public double MaterialTempInC { get; set; }
    public double MaterialTempOutC { get; set; }

    [Range(0.0, 1.0)]
    public double HeatLossFraction { get; set; } = 0.2;

    [Range(0.0001, double.MaxValue)]
    public double FuelLowerHeatingValueKJPerKg { get; set; } = 42000;

    [Range(0.0, double.MaxValue)]
    public double FuelMassFlowKgPerHour { get; set; }

    // React detailed form properties
    public double DryMaterialMass { get; set; } = 0;
    public double InitialMoisture { get; set; } = 0;
    public double FinalMoisture { get; set; } = 0;
    public double InitialMaterialTemp { get; set; } = 0;
    public double AirFlowCoefficient { get; set; } = 1.15;
    public double CartAndFurnaceMass { get; set; } = 2000;
    public double AirTemperature { get; set; } = 20;
    public double RecirculateTemp { get; set; } = 230;
    public double DeltaAlpha { get; set; } = 0.3;
    public double BrickThickness { get; set; } = 0.12;
    public double DoorThickness { get; set; } = 0.04;
    public double BackfillThickness { get; set; } = 0.08;
    public double InnerDoorArea { get; set; } = 9.25;
    public double OutletDiameter { get; set; } = 0.095;
    public double FurnaceCrossSectionArea { get; set; } = 0.432;
    public double InnerWallArea { get; set; } = 39.5;
    public double OuterWallArea { get; set; } = 46;
    public double MidWallArea { get; set; } = 42.8;
    public double VaultArea { get; set; } = 28.9;
    public double StackingHeight { get; set; } = 2;
    public double DryingTime { get; set; } = 28800;
    public double TempRiseTime { get; set; } = 14400;
    public double HoldingTime { get; set; } = 14400;
    public double CoolingTime { get; set; } = 25200;
    public List<TempScheduleItem> TempSchedule { get; set; } = new();
}

public sealed class ElectricMaterialParameters
{
    public double DryMass { get; set; } = 1000;
    public double InitialMoisture { get; set; } = 10;
    public double FinalMoisture { get; set; } = 2;
    public double InitialTemp { get; set; } = 15;
    public double FinalTemp { get; set; } = 90;
    public double HeatCapacity { get; set; } = 1.2;
}

public sealed class ElectricalParameters
{
    public double ElectricPower { get; set; } = 100;
    public double EfficiencyHEAT { get; set; } = 0.96;
}

public sealed class ElectricVentilationParameters
{
    public double AirFlowRate { get; set; } = 500;
    public double InletAirTemp { get; set; } = 20;
    public double OutletAirTemp { get; set; } = 130;
    public double AirHeatCapacity { get; set; } = 1.32;
}

public sealed class ElectricGeometrySurface
{
    public string Name { get; set; } = string.Empty;
    public double Area { get; set; }
    public double HeatTransferCoefficient { get; set; }
    public double TempDifference { get; set; }
}

public sealed class ElectricGeometryParameters
{
    public List<ElectricGeometrySurface> Surfaces { get; set; } = new();
}

public sealed class ElectricKilnInput
{
    [Range(0.0001, double.MaxValue)]
    public double WetMaterialMassFlowKgPerHour { get; set; } = 1000;

    [Range(0.0, 0.9999)]
    public double MoistureInMassFraction { get; set; } = 0.1;

    [Range(0.0, 0.9999)]
    public double MoistureOutMassFraction { get; set; } = 0.02;

    public double MaterialTempInC { get; set; } = 15;
    public double MaterialTempOutC { get; set; } = 90;

    [Range(0.0, 1.0)]
    public double HeatLossFraction { get; set; } = 0.1;

    [Range(0.0, double.MaxValue)]
    public double ElectricPowerKw { get; set; } = 100;

    // Detailed structured properties based on the spec
    public ElectricMaterialParameters? MaterialParameters { get; set; }
    public ElectricalParameters? ElectricalParameters { get; set; }
    public ElectricVentilationParameters? VentilationParameters { get; set; }
    public ElectricGeometryParameters? GeometryParameters { get; set; }
}

public sealed class DrumDryerInput
{
    // Legacy properties for Compatibility
    [Range(0.0, double.MaxValue)]
    public double WetMaterialMassFlowKgPerHour { get; set; }

    [Range(0.0, 0.9999)]
    public double MoistureInMassFraction { get; set; }

    [Range(0.0, 0.9999)]
    public double MoistureOutMassFraction { get; set; }

    public double MaterialTempInC { get; set; }
    public double MaterialTempOutC { get; set; }

    [Range(0.0, 1.0)]
    public double HeatLossFraction { get; set; } = 0.18;

    [Range(0.0001, double.MaxValue)]
    public double FuelLowerHeatingValueKJPerKg { get; set; } = 42000;

    [Range(0.0, double.MaxValue)]
    public double FuelMassFlowKgPerHour { get; set; }

    // React detailed form properties
    public double DryMaterialMass { get; set; } = 0;
    public double InitialMoisture { get; set; } = 0;
    public double FinalMoisture { get; set; } = 0;
    public double InitialMaterialTemp { get; set; } = 15;
    public double MaterialBulkDensity { get; set; } = 1400;
    public double MaterialHeatCapacity { get; set; } = 0.84;
    public double AirFlowCoefficient { get; set; } = 1.15;
    public double AirTemperature { get; set; } = 20;
    public double DryingAgentTempIn { get; set; } = 600;
    public double DryingAgentTempOut { get; set; } = 120;
    public double RecirculateTemp { get; set; } = 180;
    public double DeltaAlpha { get; set; } = 0.25;
    public double DrumDiameter { get; set; } = 2.0;
    public double DrumLength { get; set; } = 12.0;
    public double DrumWallThickness { get; set; } = 0.012;
    public double InsulationThickness { get; set; } = 0.05;
    public double DrumInclination { get; set; } = 3;
    public double FillFactor { get; set; } = 0.15;
    public double DryingTime { get; set; } = 3600;
    public double RotationSpeed { get; set; } = 3;
    public double MaterialFeedRate { get; set; } = 0.5;
}

public sealed record HeatBalanceComponent(string Name, double ValueKJPerHour);

public sealed class CombustionParameter
{
    public double Value { get; set; }
    public string Unit { get; set; } = string.Empty;
    public string Symbol { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;

    public CombustionParameter() { }
    public CombustionParameter(double value, string unit, string symbol, string label)
    {
        Value = value;
        Unit = unit;
        Symbol = symbol;
        Label = label;
    }
}

public sealed class AerodynamicsSection
{
    public CombustionParameter RelativeConsumption { get; set; } = new();
    public CombustionParameter ExitEnthalpy { get; set; } = new();
    public CombustionParameter ExitTemperature { get; set; } = new();
    public CombustionParameter FlueGasEnthalpy { get; set; } = new();
    public CombustionParameter AirAmountToReduce { get; set; } = new();
}

public sealed class OxygenSection
{
    public CombustionParameter OxygenVolume { get; set; } = new();
    public CombustionParameter AirVolumeTheoretical { get; set; } = new();
    public CombustionParameter AirVolumeActual { get; set; } = new();
}

public sealed class ProductAlpha1Section
{
    public CombustionParameter Co2 { get; set; } = new();
    public CombustionParameter H2o { get; set; } = new();
    public CombustionParameter N2 { get; set; } = new();
    public CombustionParameter Total { get; set; } = new();
}

public sealed class ProductAlpha115Section
{
    public CombustionParameter Co2 { get; set; } = new();
    public CombustionParameter H2o { get; set; } = new();
    public CombustionParameter N2 { get; set; } = new();
    public CombustionParameter O2excess { get; set; } = new();
    public CombustionParameter Total { get; set; } = new();
}

public sealed class CompositionAlpha1Section
{
    public CombustionParameter Co2 { get; set; } = new();
    public CombustionParameter H2o { get; set; } = new();
    public CombustionParameter N2 { get; set; } = new();
}

public sealed class CompositionAlpha115Section
{
    public CombustionParameter Co2 { get; set; } = new();
    public CombustionParameter H2o { get; set; } = new();
    public CombustionParameter N2 { get; set; } = new();
    public CombustionParameter O2excess { get; set; } = new();
}

public sealed class CombustionHeatSection
{
    public CombustionParameter LowerHeatValue { get; set; } = new();
    public CombustionParameter TheoreticalCombustionTemp { get; set; } = new();
    public CombustionParameter BalanceCombustionTemp { get; set; } = new();
}

public sealed class FuelCombustionResult
{
    public AerodynamicsSection Aerodynamics { get; set; } = new();
    public OxygenSection OxygenAndAir { get; set; } = new();
    public ProductAlpha1Section CombustionProductsAlpha1 { get; set; } = new();
    public ProductAlpha115Section CombustionProductsAlpha115 { get; set; } = new();
    public CompositionAlpha1Section CompositionAlpha1 { get; set; } = new();
    public CompositionAlpha115Section CompositionAlpha115 { get; set; } = new();
    public CombustionHeatSection CombustionHeat { get; set; } = new();
}

public sealed class HeatBalanceItem
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public double Value { get; set; }
    public double Percent { get; set; }
    public string Unit { get; set; } = "кДж";

    public HeatBalanceItem() { }
    public HeatBalanceItem(string key, string label, double value, double percent)
    {
        Key = key;
        Label = label;
        Value = value;
        Percent = percent;
    }
}

public sealed class HeatBalanceTableResult
{
    public List<HeatBalanceItem> Items { get; set; } = new();
    public CombustionParameter TotalHeat { get; set; } = new();
}

public sealed class SummaryMetric
{
    public double Value { get; set; }
    public string Unit { get; set; } = string.Empty;
    public string Symbol { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;

    public SummaryMetric() { }
    public SummaryMetric(double value, string unit, string symbol, string label)
    {
        Value = value;
        Unit = unit;
        Symbol = symbol;
        Label = label;
    }
}

public sealed class ChamberSummaryResult
{
    public SummaryMetric Efficiency { get; set; } = new();
    public SummaryMetric FuelConsumption { get; set; } = new();
    public SummaryMetric TotalFuelHeat { get; set; } = new();
    public SummaryMetric HeatPerKgMoisture { get; set; } = new();
    public SummaryMetric RemovedMoisture { get; set; } = new();
    public SummaryMetric? DrumVolume { get; set; }
    public SummaryMetric? Productivity { get; set; }
}

public sealed class HeatBalanceResult
{
    public DryerUnitType UnitType { get; set; }
    public double TotalInputKJPerHour { get; set; }
    public double UsefulHeatKJPerHour { get; set; }
    public double LossesKJPerHour { get; set; }
    public double UnaccountedKJPerHour { get; set; }
    public double Efficiency { get; set; }
    public List<HeatBalanceComponent> Components { get; set; } = new();
    public string Notes { get; set; } = string.Empty;

    // React client compatibility properties
    public FuelCombustionResult? FuelCombustion { get; set; }
    public HeatBalanceTableResult? HeatBalanceNoRecirculation { get; set; }
    public HeatBalanceTableResult? HeatBalanceWithRecirculation { get; set; }
    public ChamberSummaryResult? Summary { get; set; }

    public HeatBalanceResult() { }

    public HeatBalanceResult(
        DryerUnitType unitType,
        double totalInputKJPerHour,
        double usefulHeatKJPerHour,
        double lossesKJPerHour,
        double unaccountedKJPerHour,
        double efficiency,
        List<HeatBalanceComponent> components,
        string notes)
    {
        UnitType = unitType;
        TotalInputKJPerHour = totalInputKJPerHour;
        UsefulHeatKJPerHour = usefulHeatKJPerHour;
        LossesKJPerHour = lossesKJPerHour;
        UnaccountedKJPerHour = unaccountedKJPerHour;
        Efficiency = efficiency;
        Components = components;
        Notes = notes;
    }
}


