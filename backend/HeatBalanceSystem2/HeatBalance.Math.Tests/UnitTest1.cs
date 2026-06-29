using HeatBalance.Math;

namespace HeatBalance.Math.Tests;

public class UnitTest1
{
    [Fact]
    public void ConveyorKiln_SampleCase_IsStable()
    {
        var input = new ConveyorKilnInput
        {
            WetMaterialMassFlowKgPerHour = 1000,
            MoistureInMassFraction = 0.30,
            MoistureOutMassFraction = 0.10,
            MaterialTempInC = 20,
            MaterialTempOutC = 80,
            FuelLowerHeatingValueKJPerKg = 42000,
            FuelMassFlowKgPerHour = 20,
            HeatLossFraction = 0.15
        };

        var result = HeatBalanceCalculations.Calculate(input);

        Assert.Equal(DryerUnitType.ConveyorKiln, result.UnitType);
        Assert.InRange(result.TotalInputKJPerHour, 839_999.9, 840_000.1);

        // Полезная теплота (расчёт по формуле из библиотеки)
        Assert.InRange(result.UsefulHeatKJPerHour, 630_000, 632_000);

        // Потери как доля подвода
        Assert.InRange(result.LossesKJPerHour, 125_999.9, 126_000.1);

        // Невязка должна быть положительной для данного набора
        Assert.True(result.UnaccountedKJPerHour > 0);
    }

    [Fact]
    public void ChamberKiln_SampleCase_IsStable()
    {
        var input = new ChamberKilnInput
        {
            WetMaterialMassFlowKgPerHour = 1000,
            MoistureInMassFraction = 0.30,
            MoistureOutMassFraction = 0.10,
            MaterialTempInC = 20,
            MaterialTempOutC = 80,
            FuelLowerHeatingValueKJPerKg = 42000,
            FuelMassFlowKgPerHour = 20,
            HeatLossFraction = 0.20
        };

        var result = HeatBalanceCalculations.Calculate(input);

        Assert.Equal(DryerUnitType.ChamberKiln, result.UnitType);
        Assert.InRange(result.TotalInputKJPerHour, 839_999.9, 840_000.1);
        Assert.InRange(result.LossesKJPerHour, 167_999.9, 168_000.1);
        Assert.True(result.UnaccountedKJPerHour > 0);
    }

    [Fact]
    public void ChamberKiln_DetailedCase_PrintValues()
    {
        var input = new ChamberKilnInput
        {
            DryMaterialMass = 10000,
            InitialMoisture = 8,
            FinalMoisture = 2,
            InitialMaterialTemp = 0,
            AirFlowCoefficient = 1.15,
            CartAndFurnaceMass = 2000,
            AirTemperature = 20,
            RecirculateTemp = 230,
            DeltaAlpha = 0.3,
            BrickThickness = 0.12,
            DoorThickness = 0.04,
            BackfillThickness = 0.08,
            InnerDoorArea = 9.25,
            OutletDiameter = 0.095,
            FurnaceCrossSectionArea = 0.432,
            InnerWallArea = 39.5,
            OuterWallArea = 46,
            MidWallArea = 42.8,
            VaultArea = 28.9,
            StackingHeight = 2,
            DryingTime = 28800,
            TempRiseTime = 14400,
            HoldingTime = 14400,
            CoolingTime = 25200,
            TempSchedule = new List<TempScheduleItem>
            {
                new() { Period = 0, TStart = 550, TMid = 800, TEnd = 650 },
                new() { Period = 1, TStart = 200, TMid = 400, TEnd = 400 },
                new() { Period = 2, TStart = 100, TMid = 330, TEnd = 350 }
            }
        };

        var result = HeatBalanceCalculations.Calculate(input);
        Assert.Equal(DryerUnitType.ChamberKiln, result.UnitType);
        Assert.True(result.UsefulHeatKJPerHour > 0);
        Assert.True(result.Efficiency > 0 && result.Efficiency < 1.0);
    }

    [Fact]
    public void ElectricKiln_SampleCase_IsStable()
    {
        var input = new ElectricKilnInput
        {
            WetMaterialMassFlowKgPerHour = 1000,
            MoistureInMassFraction = 0.30,
            MoistureOutMassFraction = 0.10,
            MaterialTempInC = 20,
            MaterialTempOutC = 80,
            ElectricPowerKw = 233.3333333333, // 233.333.. * 3600 = 840000 кДж/ч
            HeatLossFraction = 0.10
        };

        var result = HeatBalanceCalculations.Calculate(input);

        Assert.Equal(DryerUnitType.ElectricKiln, result.UnitType);
        Assert.InRange(result.TotalInputKJPerHour, 839_999.0, 840_001.0);
        Assert.InRange(result.LossesKJPerHour, 83_999.0, 84_001.0);
        Assert.True(result.UnaccountedKJPerHour > 0);
    }

    [Fact]
    public void ElectricKiln_DetailedCase_IsStable()
    {
        var input = new ElectricKilnInput
        {
            MaterialParameters = new ElectricMaterialParameters
            {
                DryMass = 1000,
                InitialMoisture = 10,
                FinalMoisture = 2,
                InitialTemp = 15,
                FinalTemp = 90,
                HeatCapacity = 1.2
            },
            ElectricalParameters = new ElectricalParameters
            {
                ElectricPower = 100,
                EfficiencyHEAT = 0.96
            },
            VentilationParameters = new ElectricVentilationParameters
            {
                AirFlowRate = 500,
                InletAirTemp = 20,
                OutletAirTemp = 130,
                AirHeatCapacity = 1.32
            },
            GeometryParameters = new ElectricGeometryParameters
            {
                Surfaces = new List<ElectricGeometrySurface>
                {
                    new() { Name = "Стены", Area = 20, HeatTransferCoefficient = 8.5, TempDifference = 40 },
                    new() { Name = "Свод", Area = 15, HeatTransferCoefficient = 9.0, TempDifference = 35 }
                }
            }
        };

        var result = HeatBalanceCalculations.Calculate(input);

        Assert.Equal(DryerUnitType.ElectricKiln, result.UnitType);
        Assert.True(result.TotalInputKJPerHour > 0);
        Assert.True(result.UsefulHeatKJPerHour > 0);
        Assert.True(result.LossesKJPerHour > 0);
        Assert.True(result.Efficiency > 0 && result.Efficiency < 1.0);
        Assert.NotNull(result.HeatBalanceNoRecirculation);
        Assert.NotNull(result.Summary);
    }

    [Fact]
    public void DrumDryer_SampleCase_IsStable()
    {
        var input = new DrumDryerInput
        {
            WetMaterialMassFlowKgPerHour = 1000,
            MoistureInMassFraction = 0.30,
            MoistureOutMassFraction = 0.10,
            MaterialTempInC = 20,
            MaterialTempOutC = 80,
            FuelLowerHeatingValueKJPerKg = 42000,
            FuelMassFlowKgPerHour = 20,
            HeatLossFraction = 0.18
        };

        var result = HeatBalanceCalculations.Calculate(input);

        Assert.Equal(DryerUnitType.DrumDryer, result.UnitType);
        Assert.InRange(result.TotalInputKJPerHour, 839_999.9, 840_000.1);
        Assert.InRange(result.LossesKJPerHour, 151_199.9, 151_200.1);
        Assert.True(result.UnaccountedKJPerHour > 0);
    }

    [Fact]
    public void ConveyorKiln_DetailedCase_PrintValues()
    {
        var input = new ConveyorKilnInput
        {
            MaterialParameters = new ConveyorMaterialParameters
            {
                DryMass = 1200,
                InitialMoisture = 10,
                FinalMoisture = 2,
                InitialTemp = 15,
                FinalTemp = 85,
                HeatCapacity = 1.3
            },
            TransportParameters = new ConveyorTransportParameters
            {
                TransportMass = 600,
                TransportHeatCapacity = 0.50,
                TransportInitialTemp = 20,
                TransportFinalTemp = 70
            },
            CombustionParameters = new ConveyorCombustionParameters
            {
                LowerHeatValue = 37200,
                AirExcessRatio = 1.25,
                AirTemp = 20,
                ExhaustGasTemp = 130
            },
            GeometryParameters = new ConveyorGeometryParameters
            {
                Surfaces = new List<ConveyorGeometrySurface>
                {
                    new() { Name = "Свод", Area = 20, HeatTransferCoefficient = 8.5, TempDifference = 40 },
                    new() { Name = "Стены", Area = 35, HeatTransferCoefficient = 9.0, TempDifference = 35 },
                    new() { Name = "Под", Area = 20, HeatTransferCoefficient = 5.0, TempDifference = 20 }
                }
            }
        };

        var result = HeatBalanceCalculations.Calculate(input);
        Assert.Equal(DryerUnitType.ConveyorKiln, result.UnitType);
        Assert.True(result.TotalInputKJPerHour > 0);
        Assert.True(result.UsefulHeatKJPerHour > 0);
        Assert.True(result.LossesKJPerHour > 0);
        Assert.True(result.Efficiency > 0 && result.Efficiency < 1.0);
        Assert.NotNull(result.FuelCombustion);
        Assert.NotNull(result.HeatBalanceNoRecirculation);
        Assert.NotNull(result.HeatBalanceWithRecirculation);
        Assert.NotNull(result.Summary);
    }
}
