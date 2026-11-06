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

    [Fact]
    public void DrumDryer_Detailed_StandardInputs_CalculatesAnalyticalBalance()
    {
        var input = new DrumDryerInput
        {
            DryMaterialMass = 8000,
            InitialMoisture = 12,
            FinalMoisture = 2,
            InitialMaterialTemp = 15,
            MaterialBulkDensity = 1400,
            MaterialHeatCapacity = 0.84,
            AirFlowCoefficient = 1.15,
            AirTemperature = 20,
            DryingAgentTempIn = 600,
            DryingAgentTempOut = 120,
            RecirculateTemp = 180,
            DeltaAlpha = 0.25,
            DrumDiameter = 2.0,
            DrumLength = 12.0,
            DrumWallThickness = 0.012,
            InsulationThickness = 0.05,
            DrumInclination = 3,
            FillFactor = 0.15,
            DryingTime = 3600,
            RotationSpeed = 3,
            MaterialFeedRate = 0.5
        };

        var result = HeatBalanceCalculations.Calculate(input);

        Assert.Equal(DryerUnitType.DrumDryer, result.UnitType);
        Assert.NotNull(result.Summary);
        Assert.NotNull(result.FuelCombustion);
        Assert.NotNull(result.HeatBalanceNoRecirculation);
        Assert.NotNull(result.HeatBalanceWithRecirculation);

        // Analytical removed moisture: 8000 * (12 - 2) / 100 = 800 kg
        Assert.Equal(800.0, result.Summary.RemovedMoisture.Value);

        // Q1 = 800 * 2257 + 8000 * 0.84 * (120 - 15) = 1805600 + 705600 = 2511200 kJ
        Assert.Equal(2511200.0, result.UsefulHeatKJPerHour);

        // КПД положительный и физически адекватный
        Assert.True(result.Efficiency > 0.10 && result.Efficiency < 0.50);

        // Топливо и сумма тепла
        Assert.True(result.TotalInputKJPerHour > result.UsefulHeatKJPerHour);
        Assert.True(result.Summary.FuelConsumption.Value > 0);

        // Сумма элементов баланса совпадает с TotalHeat
        var sumItems = result.HeatBalanceNoRecirculation.Items.Sum(x => x.Value);
        Assert.InRange(sumItems, result.HeatBalanceNoRecirculation.TotalHeat.Value - 1.0, result.HeatBalanceNoRecirculation.TotalHeat.Value + 1.0);
    }

    [Fact]
    public void DrumDryer_Detailed_DynamicInputs_ScalesAnalytically()
    {
        var input = new DrumDryerInput
        {
            DryMaterialMass = 15000,
            InitialMoisture = 16,
            FinalMoisture = 4,
            InitialMaterialTemp = 10,
            DryingAgentTempOut = 110,
            MaterialHeatCapacity = 0.90,
            DryingTime = 7200
        };

        var result = HeatBalanceCalculations.Calculate(input);

        // Analytical removed moisture: 15000 * (16 - 4) / 100 = 1800 kg
        Assert.Equal(1800.0, result.Summary.RemovedMoisture.Value);

        // Q1 = 1800 * 2257 + 15000 * 0.90 * (110 - 10) = 4062600 + 1350000 = 5412600 kJ
        Assert.Equal(5412600.0, result.UsefulHeatKJPerHour);
        Assert.Equal(System.Math.Round(15000.0 / 7200.0, 4), result.Summary.Productivity.Value);
    }

    [Fact]
    public void CombustionTemperatures_DynamicCalculation_AdaptsToExcessAir()
    {
        double qLow = 37222.40;
        double theoreticalAir = 9.871665;
        double airTemp = 20.0;

        // alpha = 1.05
        double va105 = 1.067409 + 2.033991 + 0.03 + 1.05 * 3.76 * 2.073879 + 0.05 * 2.073879;
        var (tTheor105, tBal105) = HeatBalanceCalculations.CalculateCombustionTemperatures(qLow, 1.05, theoreticalAir, va105, airTemp);

        // alpha = 1.35
        double va135 = 1.067409 + 2.033991 + 0.03 + 1.35 * 3.76 * 2.073879 + 0.35 * 2.073879;
        var (tTheor135, tBal135) = HeatBalanceCalculations.CalculateCombustionTemperatures(qLow, 1.35, theoreticalAir, va135, airTemp);

        // Термодинамический закон: при повышении избытка воздуха температура горения снижается
        Assert.True(tTheor105 > tTheor135);
        Assert.True(tBal105 > tBal135);

        // Ни одно из значений не должно быть жестко зашитой константой 1848.34
        Assert.NotEqual(1848.34, tTheor105);
        Assert.NotEqual(1848.34, tTheor135);
    }

    [Fact]
    public void LegacyModes_PopulateCompatibilitySections_ReflectsUserInput()
    {
        var input = new ChamberKilnInput
        {
            WetMaterialMassFlowKgPerHour = 2500,
            MoistureInMassFraction = 0.20,
            MoistureOutMassFraction = 0.04,
            MaterialTempInC = 15,
            MaterialTempOutC = 95,
            FuelLowerHeatingValueKJPerKg = 42000,
            FuelMassFlowKgPerHour = 50,
            HeatLossFraction = 0.15
        };

        var result = HeatBalanceCalculations.Calculate(input);

        Assert.NotNull(result.Summary);
        Assert.NotNull(result.HeatBalanceNoRecirculation);

        // Влага: 2500 * (0.20 - 0.04) = 400 кг/ч
        Assert.Equal(400.0, result.Summary.RemovedMoisture.Value);

        // Сухой материал: 2500 * (1 - 0.20) = 2000 кг/ч
        Assert.Equal(2000.0, result.Summary.Productivity.Value);

        // Расход топлива в Summary соответствует входному расходу: 50 / 3600 м3/с
        Assert.Equal(System.Math.Round(50.0 / 3600.0, 5), System.Math.Round(result.Summary.FuelConsumption.Value, 5));
    }
}
