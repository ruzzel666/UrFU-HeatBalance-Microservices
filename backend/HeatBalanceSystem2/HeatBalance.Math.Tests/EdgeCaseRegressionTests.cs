using HeatBalance.Math;

namespace HeatBalance.Math.Tests;

public class EdgeCaseRegressionTests
{
    [Fact]
    public void EmptyInputs_ThrowArgumentException_InsteadOfSilentLegacyFallback()
    {
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(new ConveyorKilnInput()));
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(new ChamberKilnInput()));
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(new ElectricKilnInput()));
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(new DrumDryerInput()));
    }

    [Fact]
    public void Moisture100Percent_ThrowsArgumentException_NeverProducesNaNOrInfinity()
    {
        var chamber = new ChamberKilnInput { DryMaterialMass = 1000, InitialMoisture = 100, FinalMoisture = 2 };
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(chamber));

        var conveyor = new ConveyorKilnInput
        {
            MaterialParameters = new ConveyorMaterialParameters { DryMass = 1000, InitialMoisture = 100, FinalMoisture = 2 },
            TransportParameters = new ConveyorTransportParameters(),
            CombustionParameters = new ConveyorCombustionParameters()
        };
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(conveyor));
    }

    [Fact]
    public void ZeroMoisture_IsPreserved_NotReplacedWithDefault()
    {
        var electric = new ElectricKilnInput
        {
            MaterialParameters = new ElectricMaterialParameters
            {
                DryMass = 1000,
                InitialMoisture = 0,
                FinalMoisture = 0,
                InitialTemp = 15,
                FinalTemp = 90,
                HeatCapacity = 1.2
            },
            ElectricalParameters = new ElectricalParameters { ElectricPower = 100, EfficiencyHEAT = 0.96 },
            VentilationParameters = new ElectricVentilationParameters()
        };

        var res = HeatBalanceCalculations.Calculate(electric);
        Assert.Equal(0.0, res.Summary!.RemovedMoisture!.Value);
        Assert.InRange(res.Efficiency, 0.0, 1.0);
    }

    [Fact]
    public void FinalMoistureGreaterThanInitial_ThrowsArgumentException()
    {
        var drum = new DrumDryerInput { DryMaterialMass = 8000, InitialMoisture = 2, FinalMoisture = 10 };
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(drum));
    }

    [Fact]
    public void Chamber_EqualMoistures_DoesNotProduceInfinityHeatPerKgMoisture()
    {
        var chamber = new ChamberKilnInput
        {
            DryMaterialMass = 10000,
            InitialMoisture = 5,
            FinalMoisture = 5
        };

        var res = HeatBalanceCalculations.Calculate(chamber);
        Assert.True(double.IsFinite(res.Summary!.HeatPerKgMoisture!.Value));
        Assert.Equal(0.0, res.Summary.HeatPerKgMoisture.Value);
    }

    [Fact]
    public void Conveyor_LowerHeatValue1250_DoesNotProduceInfinity()
    {
        var conveyor = new ConveyorKilnInput
        {
            MaterialParameters = new ConveyorMaterialParameters(),
            TransportParameters = new ConveyorTransportParameters(),
            CombustionParameters = new ConveyorCombustionParameters
            {
                LowerHeatValue = 1250,
                AirExcessRatio = 1.2,
                AirTemp = 20,
                ExhaustGasTemp = 50
            }
        };

        // Either throws ArgumentException (unbalanced) or returns all-finite values, never NaN/Infinity
        try
        {
            var res = HeatBalanceCalculations.Calculate(conveyor);
            Assert.True(double.IsFinite(res.FuelCombustion!.Aerodynamics.AirAmountToReduce.Value));
        }
        catch (ArgumentException)
        {
            // Expected if heat balance does not close at very low LHV
        }
    }

    [Fact]
    public void GeometrySurfaces_NullOrNegativeArea_ThrowsArgumentException()
    {
        var conveyorWithNull = new ConveyorKilnInput
        {
            MaterialParameters = new ConveyorMaterialParameters(),
            TransportParameters = new ConveyorTransportParameters(),
            CombustionParameters = new ConveyorCombustionParameters(),
            GeometryParameters = new ConveyorGeometryParameters
            {
                Surfaces = new List<ConveyorGeometrySurface> { null! }
            }
        };
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(conveyorWithNull));

        var electricWithNegative = new ElectricKilnInput
        {
            MaterialParameters = new ElectricMaterialParameters(),
            ElectricalParameters = new ElectricalParameters(),
            VentilationParameters = new ElectricVentilationParameters(),
            GeometryParameters = new ElectricGeometryParameters
            {
                Surfaces = new List<ElectricGeometrySurface>
                {
                    new() { Name = "Bad", Area = -10, HeatTransferCoefficient = 5, TempDifference = 20 }
                }
            }
        };
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(electricWithNegative));
    }

    [Fact]
    public void Drum_ZeroUsefulHeat_ThrowsArgumentException()
    {
        var drum = new DrumDryerInput
        {
            DryMaterialMass = 8000,
            InitialMoisture = 5,
            FinalMoisture = 5,
            InitialMaterialTemp = 120,
            DryingAgentTempOut = 120
        };
        Assert.Throws<ArgumentException>(() => HeatBalanceCalculations.Calculate(drum));
    }
}
