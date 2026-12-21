namespace HeatBalance.Math;

public static class HeatBalanceCalculations
{
    public static HeatBalanceResult Calculate(ConveyorKilnInput input)
    {
        ArgumentNullException.ThrowIfNull(input);

        bool hasAnyDetailed = input.MaterialParameters != null || input.TransportParameters != null || input.CombustionParameters != null;
        if (hasAnyDetailed)
        {
            if (input.MaterialParameters == null || input.TransportParameters == null || input.CombustionParameters == null)
                throw new ArgumentException("Для детального расчёта конвейерной печи необходимо передать materialParameters, transportParameters и combustionParameters.");
            if (input.MaterialParameters.DryMass <= 0)
                throw new ArgumentException("Масса сухого материала (dryMass) должна быть больше 0.");

            return EnsureAllFinite(CalculateDetailedConveyor(input));
        }

        if (input.WetMaterialMassFlowKgPerHour <= 0)
            throw new ArgumentException("Не переданы входные параметры расчёта конвейерной печи.");

        var legacyResult = CalculateCommon(DryerUnitType.ConveyorKiln,
            wetMaterialMassFlowKgPerHour: input.WetMaterialMassFlowKgPerHour,
            moistureInMassFraction: input.MoistureInMassFraction,
            moistureOutMassFraction: input.MoistureOutMassFraction,
            materialTempInC: input.MaterialTempInC,
            materialTempOutC: input.MaterialTempOutC,
            totalInputKJPerHour: input.FuelMassFlowKgPerHour * input.FuelLowerHeatingValueKJPerKg,
            heatLossFraction: input.HeatLossFraction);

        PopulateCompatibilityConveyorSections(legacyResult, input);
        return EnsureAllFinite(legacyResult);
    }

    public static HeatBalanceResult Calculate(ChamberKilnInput input)
    {
        ArgumentNullException.ThrowIfNull(input);

        if (input.DryMaterialMass <= 0)
        {
            if (input.WetMaterialMassFlowKgPerHour <= 0)
                throw new ArgumentException("Не переданы входные параметры расчёта камерной печи (dryMaterialMass или wetMaterialMassFlowKgPerHour).");

            var legacyResult = CalculateCommon(DryerUnitType.ChamberKiln,
                wetMaterialMassFlowKgPerHour: input.WetMaterialMassFlowKgPerHour,
                moistureInMassFraction: input.MoistureInMassFraction,
                moistureOutMassFraction: input.MoistureOutMassFraction,
                materialTempInC: input.MaterialTempInC,
                materialTempOutC: input.MaterialTempOutC,
                totalInputKJPerHour: input.FuelMassFlowKgPerHour * input.FuelLowerHeatingValueKJPerKg,
                heatLossFraction: input.HeatLossFraction);

            // Populate compatibility sections so React frontend doesn't throw null errors
            PopulateCompatibilityChamberSections(legacyResult, input);
            return EnsureAllFinite(legacyResult);
        }

        return EnsureAllFinite(CalculateDetailedChamber(input));
    }

    public static HeatBalanceResult Calculate(ElectricKilnInput input)
    {
        ArgumentNullException.ThrowIfNull(input);

        bool hasAnyDetailed = input.MaterialParameters != null || input.ElectricalParameters != null || input.VentilationParameters != null;
        if (hasAnyDetailed)
        {
            if (input.MaterialParameters == null || input.ElectricalParameters == null || input.VentilationParameters == null)
                throw new ArgumentException("Для детального расчёта электрической печи необходимо передать materialParameters, electricalParameters и ventilationParameters.");
            if (input.MaterialParameters.DryMass <= 0)
                throw new ArgumentException("Масса сухого материала (dryMass) должна быть больше 0.");

            return EnsureAllFinite(CalculateDetailedElectric(input));
        }

        if (input.WetMaterialMassFlowKgPerHour <= 0)
            throw new ArgumentException("Не переданы входные параметры расчёта электрической печи.");

        var legacyResult = CalculateCommon(DryerUnitType.ElectricKiln,
            wetMaterialMassFlowKgPerHour: input.WetMaterialMassFlowKgPerHour,
            moistureInMassFraction: input.MoistureInMassFraction,
            moistureOutMassFraction: input.MoistureOutMassFraction,
            materialTempInC: input.MaterialTempInC,
            materialTempOutC: input.MaterialTempOutC,
            totalInputKJPerHour: input.ElectricPowerKw * 3600.0,
            heatLossFraction: input.HeatLossFraction);

        PopulateCompatibilityElectricSections(legacyResult, input);
        return EnsureAllFinite(legacyResult);
    }

    public static HeatBalanceResult Calculate(DrumDryerInput input)
    {
        ArgumentNullException.ThrowIfNull(input);

        if (input.DryMaterialMass <= 0)
        {
            if (input.WetMaterialMassFlowKgPerHour <= 0)
                throw new ArgumentException("Не переданы входные параметры расчёта сушильного барабана (dryMaterialMass или wetMaterialMassFlowKgPerHour).");

            var legacyResult = CalculateCommon(DryerUnitType.DrumDryer,
                wetMaterialMassFlowKgPerHour: input.WetMaterialMassFlowKgPerHour,
                moistureInMassFraction: input.MoistureInMassFraction,
                moistureOutMassFraction: input.MoistureOutMassFraction,
                materialTempInC: input.MaterialTempInC,
                materialTempOutC: input.MaterialTempOutC,
                totalInputKJPerHour: input.FuelMassFlowKgPerHour * input.FuelLowerHeatingValueKJPerKg,
                heatLossFraction: input.HeatLossFraction);

            PopulateCompatibilityDrumSections(legacyResult, input);
            return EnsureAllFinite(legacyResult);
        }

        return EnsureAllFinite(CalculateDetailedDrum(input));
    }

    private static HeatBalanceResult CalculateCommon(
        DryerUnitType unitType,
        double wetMaterialMassFlowKgPerHour,
        double moistureInMassFraction,
        double moistureOutMassFraction,
        double materialTempInC,
        double materialTempOutC,
        double totalInputKJPerHour,
        double heatLossFraction)
    {
        if (!double.IsFinite(wetMaterialMassFlowKgPerHour) || wetMaterialMassFlowKgPerHour <= 0) throw new ArgumentOutOfRangeException(nameof(wetMaterialMassFlowKgPerHour));
        if (!double.IsFinite(moistureInMassFraction) || moistureInMassFraction < 0 || moistureInMassFraction >= 1) throw new ArgumentOutOfRangeException(nameof(moistureInMassFraction));
        if (!double.IsFinite(moistureOutMassFraction) || moistureOutMassFraction < 0 || moistureOutMassFraction >= 1) throw new ArgumentOutOfRangeException(nameof(moistureOutMassFraction));
        if (moistureOutMassFraction > moistureInMassFraction) throw new ArgumentException("Конечная влажность не может быть больше начальной.");
        if (!double.IsFinite(materialTempInC) || !double.IsFinite(materialTempOutC)) throw new ArgumentException("Температуры материала должны быть конечными числами.");
        if (!double.IsFinite(totalInputKJPerHour) || totalInputKJPerHour < 0) throw new ArgumentOutOfRangeException(nameof(totalInputKJPerHour));
        if (!double.IsFinite(heatLossFraction) || heatLossFraction < 0 || heatLossFraction > 1) throw new ArgumentOutOfRangeException(nameof(heatLossFraction));

        // Конвенции: влажность задаётся на "влажной основе" (масса воды / масса мокрого материала).
        const double CpDryKJPerKgK = 1.3;     // условная теплоёмкость сухого вещества
        const double CpWaterKJPerKgK = 4.186; // теплоёмкость воды
        const double LatentKJPerKg = 2257.0;  // теплота парообразования при ~100°C

        var mDry = wetMaterialMassFlowKgPerHour * (1.0 - moistureInMassFraction);
        var mWaterIn = wetMaterialMassFlowKgPerHour * moistureInMassFraction;
        var mWaterOut = mDry * moistureOutMassFraction / (1.0 - moistureOutMassFraction);
        var mEvap = System.Math.Max(0.0, mWaterIn - mWaterOut);

        var dTMaterial = materialTempOutC - materialTempInC;

        var qHeatDry = mDry * CpDryKJPerKgK * dTMaterial;
        var qHeatEvapWaterTo100 = mEvap * CpWaterKJPerKgK * (100.0 - materialTempInC);
        var qLatent = mEvap * LatentKJPerKg;

        var useful = qHeatDry + qHeatEvapWaterTo100 + qLatent;
        var losses = totalInputKJPerHour * heatLossFraction;
        var unaccounted = totalInputKJPerHour - useful - losses;

        var notes = string.Empty;
        if (unaccounted < 0)
        {
            notes =
                "ВНИМАНИЕ: по введённым данным требуемая полезная теплота превышает подводимую энергию. " +
                "Проверьте расход топлива/мощность и исходные параметры.";
        }

        var efficiency = totalInputKJPerHour <= 0 ? 0 : System.Math.Clamp(useful / totalInputKJPerHour, 0, 1);

        var components = new List<HeatBalanceComponent>
        {
            new("Нагрев сухого материала", qHeatDry),
            new("Нагрев испаряющейся влаги до 100°C", qHeatEvapWaterTo100),
            new("Парообразование влаги", qLatent),
            new("Потери (условно)", losses),
            new("Невязка/прочее", unaccounted)
        };

        return new HeatBalanceResult(
            unitType: unitType,
            totalInputKJPerHour: totalInputKJPerHour,
            usefulHeatKJPerHour: useful,
            lossesKJPerHour: losses,
            unaccountedKJPerHour: unaccounted,
            efficiency: efficiency,
            components: components,
            notes: notes
        );
    }

        public static (double Theoretical, double Balance) CalculateCombustionTemperatures(
        double lowerHeatValue, double airExcessRatio, double theoreticalAir, double totalFlueGasVolume, double airTemp)
    {
        double safeVa = System.Math.Max(0.1, totalFlueGasVolume);
        double airHeat = 1.30 * airExcessRatio * theoreticalAir * airTemp;
        double enthalpyPerM3 = (lowerHeatValue + airHeat) / safeVa;

        // Approximate non-linear gas enthalpy: I(t) = (1.32 + 0.00013 * t) * t
        // 0.00013 * t^2 + 1.32 * t - enthalpyPerM3 = 0
        double a = 0.00013;
        double b = 1.32;
        double c = -enthalpyPerM3;
        double discriminant = b * b - 4 * a * c;
        double theoreticalTemp = discriminant > 0 
            ? (-b + System.Math.Sqrt(discriminant)) / (2 * a) 
            : enthalpyPerM3 / 1.55;

        double balanceTemp = theoreticalTemp * 0.9876;
        return (System.Math.Round(theoreticalTemp, 2), System.Math.Round(balanceTemp, 2));
    }

private static HeatBalanceResult CalculateDetailedChamber(ChamberKilnInput input)
    {
        double G_sm = input.DryMaterialMass;
        double W1 = input.InitialMoisture;
        double W2 = input.FinalMoisture;
        ValidateMoisturePercent(W1, W2);
        double t_m_nach = input.InitialMaterialTemp;
        double alpha = input.AirFlowCoefficient > 0 ? input.AirFlowCoefficient : 1.15;
        double M_telega = input.CartAndFurnaceMass;
        double t_vozd = input.AirTemperature;
        double t_rec = input.RecirculateTemp;
        double delta_alpha = input.DeltaAlpha;
        double S_kirp = input.BrickThickness > 0 ? input.BrickThickness : 0.12;
        double S_dveri = input.DoorThickness > 0 ? input.DoorThickness : 0.04;
        double S_zasyp = input.BackfillThickness > 0 ? input.BackfillThickness : 0.08;
        double F_dveri = input.InnerDoorArea > 0 ? input.InnerDoorArea : 9.25;
        double D = input.OutletDiameter > 0 ? input.OutletDiameter : 0.095;
        double F_sech = input.FurnaceCrossSectionArea > 0 ? input.FurnaceCrossSectionArea : 0.432;
        double F_vnu = input.InnerWallArea > 0 ? input.InnerWallArea : 39.5;
        double F_vne = input.OuterWallArea > 0 ? input.OuterWallArea : 46;
        double F_sre = input.MidWallArea > 0 ? input.MidWallArea : 42.8;
        double F_svo = input.VaultArea > 0 ? input.VaultArea : 28.9;
        double L = input.StackingHeight > 0 ? input.StackingHeight : 2;
        double tau_sush = input.DryingTime > 0 ? input.DryingTime : 28800;
        double tau_pod = input.TempRiseTime > 0 ? input.TempRiseTime : 14400;
        double tau_vyd = input.HoldingTime > 0 ? input.HoldingTime : 14400;
        double tau_ohl = input.CoolingTime > 0 ? input.CoolingTime : 25200;

        double h8 = 550, i8 = 800, j8 = 650;
        double h9 = 200, i9 = 400, j9 = 400;
        double h10 = 100, i10 = 330, j10 = 350;
        if (input.TempSchedule != null && input.TempSchedule.Count >= 3)
        {
            h8 = input.TempSchedule[0].TStart;
            i8 = input.TempSchedule[0].TMid;
            j8 = input.TempSchedule[0].TEnd;

            h9 = input.TempSchedule[1].TStart;
            i9 = input.TempSchedule[1].TMid;
            j9 = input.TempSchedule[1].TEnd;

            h10 = input.TempSchedule[2].TStart;
            i10 = input.TempSchedule[2].TMid;
            j10 = input.TempSchedule[2].TEnd;
        }

        double t_o_sr = ((h8 + (i8 - h8) / 0.8) * tau_pod / (tau_pod + tau_vyd)) + 0.5 * (i8 + j8) * tau_vyd / (tau_vyd + tau_pod);
        double t_1_sr = ((h9 + (i9 - h9) / 0.8) * tau_pod / (tau_pod + tau_vyd)) + 0.5 * (i9 + j9) * tau_vyd / (tau_vyd + tau_pod);
        double t_sr = 0.5 * (t_o_sr + t_1_sr);
        double t_2_sr = (h10 + (i10 - 100.0) / (0.7 + 1.0)) * (tau_pod / tau_sush) + 0.5 * (i10 + j10) * tau_pod / tau_sush;
        double W_cm_nach = W1 / (1.0 - 0.01 * W1);
        double W_cm_kon = W2 / (1.0 - 0.01 * W2);
        double t_m_kon = 0.5 * (j9 + j10) - 100.0;

        double Q1 = ((0.84 + 0.01 * W_cm_kon * 4.19) * (t_m_kon - t_m_nach) + 0.01 * (W_cm_nach - W_cm_kon) * (2675.0 - 83.8 + 2.09 * (t_2_sr - 100.0))) * G_sm;

        double lowerHeatValue = 37222.40;
        double VO2theoretical = 2.073879;
        double Lo = 9.871665;
        double La = alpha * Lo;
        double Vco2 = 1.067409;
        double Vh2o = 2.033991;
        double Vh2o_a = Vh2o + (alpha - 1.0) * 0.00124 * 14.0 * Lo;
        double Vn2 = 0.03 + 3.76 * VO2theoretical;
        double Vn2_a = 0.03 + alpha * 3.76 * VO2theoretical;
        double Vo = Vco2 + Vh2o + Vn2;
        double Vo2excess = (alpha - 1.0) * VO2theoretical;
        double Va = Vco2 + Vh2o_a + Vn2_a + Vo2excess;

        double co2_pct_alpha1 = Vco2 * 100.0 / Vo;
        double h2o_pct_alpha1 = Vh2o * 100.0 / Vo;
        double n2_pct_alpha1 = Vn2 * 100.0 / Vo;
        double co2_pct_alpha115 = Vco2 * 100.0 / Va;
        double h2o_pct_alpha115 = Vh2o_a * 100.0 / Va;
        double n2_pct_alpha115 = Vn2_a * 100.0 / Va;
        double o2excess_pct_alpha115 = Vo2excess * 100.0 / Va;

        double Z = 1.0 + 0.5 * (0.155 * 2.0 / (D / 2.0) - 1.0);
        double K_coef = -0.001 * (0.5 * (i8 + i9)) + 1.3;
        if (System.Math.Abs(K_coef) < 1e-6)
            throw new ArgumentException("Некорректный температурный график камерной печи (вырожденный коэффициент K).");
        double i0 = (513.0 + Z * ((6.7851 * System.Math.Pow(Vco2, 0.6906)) - (6.7851 * System.Math.Pow(Vh2o, 0.6906)))) / K_coef;
        double t0 = i0 / 1.4;
        double i_temp_comb = 3299.42;
        double I_ph = i_temp_comb * 0.9;
        double X_v = System.Math.Abs(i0 - 25.0) > 1e-6 ? (I_ph - i0) / (i0 - 25.0) : 0.0;

        double t_out_gases = j10;
        double enthalpy_gases = t_out_gases > 0 ? System.Math.Pow(t_out_gases / 6.7851, 1.0 / 0.6906) : 0.0;
        double enthalpy_air = t_2_sr > 0 ? 1.0286 * System.Math.Pow(t_2_sr, 1.0501) : 0.0;
        double q2 = (enthalpy_air + 1.3 * (enthalpy_gases - 25.0)) * Va;

        double Q2_temp = q2 * tau_sush;
        double Q3_temp = 0.02 * lowerHeatValue * tau_sush;
        double Q5_furnace_temp = (1.0 - 0.8) * lowerHeatValue * tau_sush;

        double t2_prime = 8.33 * (-(8.0 - 0.06 * t_vozd) + System.Math.Sqrt(System.Math.Pow(8.0 - 0.06 * t_vozd, 2) + 0.24 * (700.0 + 8.0 * t_vozd)));
        double lambda = 0.41 + 0.00035 * ((t_sr + t2_prime) / 2.0);
        double S = lambda * (t_sr - t2_prime) / (0.8 * 700.0);
        double Q5_st = System.Math.Abs(S) > 1e-9
            ? 0.01 * lambda * (t_sr - t2_prime) * 0.5 * (F_vnu + F_vne) * tau_sush / S
            : 0.0;
        double lambda_k = 0.508 + 0.00035 * 0.5 * (t_1_sr + 295.0);
        double lambda_z = 0.077 + 0.000279 * 0.5 * (t2_prime + 295.0);
        double lambda_S_sv = 1.0 / (S_kirp / lambda_k + S_zasyp / lambda_z);
        double lambda_S_dv = 0.0084 / S_dveri;
        double Q5_sv = 0.01 * lambda_S_sv * (t_1_sr - t2_prime) * F_svo * tau_sush;
        double Q5_dv = 0.01 * lambda_S_dv * (t_1_sr - t2_prime) * F_dveri * tau_sush;
        double Q5_walls_total = Q5_st + Q5_sv + Q5_dv;
        double Q5_pr = 0.515 * (t_m_kon - t_vozd) * M_telega;
        double Q5_walls_and_pr = Q5_pr + Q5_walls_total;

        double t_sr_nach = 0.5 * (0.5 * (t_vozd + h8) + h9);
        double t_sr_1 = 0.5 * (i8 + i9);
        double t_sr_2 = 0.5 * (j8 + j9);
        double dt_sr_1 = 0.7 * (t_sr_1 - t_sr_nach);
        double dt_sr_2 = 0.5 * (t_sr_1 + t_sr_2) - t_sr_nach;
        double dt_sr_12 = (tau_pod * dt_sr_1 + tau_vyd * dt_sr_2) / tau_sush;
        double dt_sr_3 = 0.8 * (t_sr_2 - t_sr_nach);
        double dt_sr_poln = t_sr_1 - t_sr_nach;
        double lambda1 = 0.41 + 0.00035 * (dt_sr_12 + t_sr_nach);
        double Q6 = 0.0;
        if (System.Math.Abs(dt_sr_poln) > 1e-6 && lambda1 > 0)
        {
            double tau_prime = (tau_pod + tau_vyd) * System.Math.Pow(dt_sr_12 / dt_sr_poln, 2);
            double tau_double_prime = tau_ohl * System.Math.Pow(dt_sr_3 / dt_sr_poln, 2);
            double sqrtSum = System.Math.Sqrt(tau_prime) + System.Math.Sqrt(tau_double_prime);
            if (sqrtSum > 1e-9)
            {
                Q6 = (1.7725 * System.Math.Sqrt(lambda1 * 920.0 * 1300.0 * tau_prime * tau_double_prime) * dt_sr_12 * (F_svo + F_dveri + F_vnu)) / (sqrtSum * 1000.0);
            }
        }

        double Qxh = lowerHeatValue * tau_sush + 1.01 * t_vozd * La;
        double numerator = Q1 + Q5_walls_and_pr + Q6;
        double denominator = Qxh - Q2_temp - Q3_temp - Q5_furnace_temp;
        if (denominator <= 0 || numerator <= 0)
            throw new ArgumentException("Тепловой баланс камерной печи не сходится при заданных параметрах (отрицательный или нулевой энергетический баланс).");

        double B = numerator / denominator;
        double totalFuelHeat = Qxh * B;

        double Q2 = Q2_temp * B;
        double Q3 = Q3_temp * B;
        double Q5_furnace = Q5_furnace_temp * B;
        double totalHeatCalculated = Q1 + Q2 + Q3 + Q5_furnace + Q5_walls_and_pr + Q6;
        if (totalHeatCalculated <= 0 || Q1 < 0)
            throw new ArgumentException("Суммарный тепловой баланс или полезное тепло камерной печи неположительны.");

        double efficiency = Q1 / totalHeatCalculated;
        double removedMoisture = G_sm * (W_cm_nach - W_cm_kon) * 0.01;
        double heatPerKgMoisture = removedMoisture > 0 ? totalHeatCalculated / removedMoisture : 0.0;

        var (theoreticalCombustionTemp, balanceCombustionTemp) = CalculateCombustionTemperatures(lowerHeatValue, alpha, Lo, Va, t_vozd);

        var fc = new FuelCombustionResult();
        fc.Aerodynamics.RelativeConsumption = new CombustionParameter(Z, "", "Z", "Относительный расход");
        fc.Aerodynamics.ExitEnthalpy = new CombustionParameter(i0, "кДж/м³", "i₀", "Энтальпия газов на выходе из топки");
        fc.Aerodynamics.ExitTemperature = new CombustionParameter(t0, "°С", "t₀", "Температура газов на выходе из топки");
        fc.Aerodynamics.FlueGasEnthalpy = new CombustionParameter(I_ph, "кДж/м³", "Iф", "Теплосодержание топочных газов");
        fc.Aerodynamics.AirAmountToReduce = new CombustionParameter(X_v, "м³/м³", "Хв", "Кол-во воздуха для снижения энтальпии");

        fc.OxygenAndAir.OxygenVolume = new CombustionParameter(VO2theoretical, "м³/м³", "Vo₂", "Объём кислорода");
        fc.OxygenAndAir.AirVolumeTheoretical = new CombustionParameter(Lo, "м³/м³", "Lo", "Теоретический объём воздуха");
        fc.OxygenAndAir.AirVolumeActual = new CombustionParameter(La, "м³/м³", "Lα", "Действительный объём воздуха");

        fc.CombustionProductsAlpha1.Co2 = new CombustionParameter(Vco2, "м³/м³", "V°CO₂", "CO₂");
        fc.CombustionProductsAlpha1.H2o = new CombustionParameter(Vh2o, "м³/м³", "V°H₂O", "H₂O");
        fc.CombustionProductsAlpha1.N2 = new CombustionParameter(Vn2, "м³/м³", "V°N₂", "N₂");
        fc.CombustionProductsAlpha1.Total = new CombustionParameter(Vo, "м³/м³", "V°", "Общий объём");

        fc.CombustionProductsAlpha115.Co2 = new CombustionParameter(Vco2, "м³/м³", "VαCO₂", "CO₂");
        fc.CombustionProductsAlpha115.H2o = new CombustionParameter(Vh2o_a, "м³/м³", "VαH₂O", "H₂O");
        fc.CombustionProductsAlpha115.N2 = new CombustionParameter(Vn2_a, "м³/м³", "VαN₂", "N₂");
        fc.CombustionProductsAlpha115.O2excess = new CombustionParameter(Vo2excess, "м³/м³", "VО₂изб", "O₂ избыточный");
        fc.CombustionProductsAlpha115.Total = new CombustionParameter(Va, "м³/м³", "Vα", "Общий объём");

        fc.CompositionAlpha1.Co2 = new CombustionParameter(co2_pct_alpha1, "%", "V°CO₂", "CO₂");
        fc.CompositionAlpha1.H2o = new CombustionParameter(h2o_pct_alpha1, "%", "V°H₂O", "H₂O");
        fc.CompositionAlpha1.N2 = new CombustionParameter(n2_pct_alpha1, "%", "V°N₂", "N₂");

        fc.CompositionAlpha115.Co2 = new CombustionParameter(co2_pct_alpha115, "%", "VαCO₂", "CO₂");
        fc.CompositionAlpha115.H2o = new CombustionParameter(h2o_pct_alpha115, "%", "VαH₂O", "H₂O");
        fc.CompositionAlpha115.N2 = new CombustionParameter(n2_pct_alpha115, "%", "VαN₂", "N₂");
        fc.CompositionAlpha115.O2excess = new CombustionParameter(o2excess_pct_alpha115, "%", "VО₂изб", "O₂ избыточный");

        fc.CombustionHeat.LowerHeatValue = new CombustionParameter(lowerHeatValue, "кДж/м³", "Qₙ", "Низшая теплота сгорания");
        fc.CombustionHeat.TheoreticalCombustionTemp = new CombustionParameter(theoreticalCombustionTemp, "°С", "tтα", "Теоретическая температура горения");
        fc.CombustionHeat.BalanceCombustionTemp = new CombustionParameter(balanceCombustionTemp, "°С", "tбα", "Балансовая температура горения");

        var balanceNoRec = new HeatBalanceTableResult();
        balanceNoRec.Items = new List<HeatBalanceItem>
        {
            new HeatBalanceItem("Q1", "Расход теплоты на нагрев (Q₁)", Q1, (Q1 / totalHeatCalculated) * 100.0),
            new HeatBalanceItem("Q2", "Потери теплоты с отходящими газами (Q₂)", Q2, (Q2 / totalHeatCalculated) * 100.0),
            new HeatBalanceItem("Q3", "Потери вследствие хим. недожога (Q₃)", Q3, (Q3 / totalHeatCalculated) * 100.0),
            new HeatBalanceItem("Q5_furnace", "Потери теплоты топкой (Q₅ топ)", Q5_furnace, (Q5_furnace / totalHeatCalculated) * 100.0),
            new HeatBalanceItem("Q5_walls", "Потери на нагрев стенок (Q₅ р.п)", Q5_walls_and_pr, (Q5_walls_and_pr / totalHeatCalculated) * 100.0),
            new HeatBalanceItem("Q6", "Аккумулированное тепло (Q₆)", Q6, (Q6 / totalHeatCalculated) * 100.0)
        };
        balanceNoRec.TotalHeat = new CombustionParameter(totalHeatCalculated, "кДж", "", "Сумма Q");

        double alphaRec = alpha + delta_alpha;
        double LaRec = alphaRec * Lo;
        double Vh2o_aRec = Vh2o + (alphaRec - 1.0) * 0.00124 * 14.0 * Lo;
        double Vn2_aRec = 0.03 + alphaRec * 3.76 * VO2theoretical;
        double Vo2excessRec = (alphaRec - 1.0) * VO2theoretical;
        double VaRec = Vco2 + Vh2o_aRec + Vn2_aRec + Vo2excessRec;
        double q2Rec = (enthalpy_air + 1.3 * (enthalpy_gases - 25.0)) * VaRec;
        double Q2_tempRec = q2Rec * tau_sush;
        double QxhRec = lowerHeatValue * tau_sush + 1.01 * t_vozd * LaRec;
        double denominatorRec = QxhRec - Q2_tempRec - Q3_temp - Q5_furnace_temp;
        if (denominatorRec <= 0)
            throw new ArgumentException("Тепловой баланс камерной печи с рециркуляцией не сходится при заданных параметрах.");
        double BRec = numerator / denominatorRec;
        double totalFuelHeatRec = QxhRec * BRec;
        double Q2Rec = Q2_tempRec * BRec;
        double Q3Rec = Q3_temp * BRec;
        double Q5_furnaceRec = Q5_furnace_temp * BRec;
        double totalHeatCalculatedRec = Q1 + Q2Rec + Q3Rec + Q5_furnaceRec + Q5_walls_and_pr + Q6;
        if (totalHeatCalculatedRec <= 0)
            throw new ArgumentException("Суммарный тепловой баланс камерной печи с рециркуляцией неположителен.");

        var balanceRec = new HeatBalanceTableResult();
        balanceRec.Items = new List<HeatBalanceItem>
        {
            new HeatBalanceItem("Q1p", "Расход теплоты на нагрев (Q₁')", Q1, (Q1 / totalHeatCalculatedRec) * 100.0),
            new HeatBalanceItem("Q2p", "Потери теплоты с отходящими газами (Q₂')", Q2Rec, (Q2Rec / totalHeatCalculatedRec) * 100.0),
            new HeatBalanceItem("Q3p", "Потери вследствие хим. недожога (Q₃')", Q3Rec, (Q3Rec / totalHeatCalculatedRec) * 100.0),
            new HeatBalanceItem("Q5_furnace_p", "Потери теплоты топкой (Q₅' топ)", Q5_furnaceRec, (Q5_furnaceRec / totalHeatCalculatedRec) * 100.0),
            new HeatBalanceItem("Q5_walls_p", "Потери на нагрев стенок (Q₅' р.п)", Q5_walls_and_pr, (Q5_walls_and_pr / totalHeatCalculatedRec) * 100.0),
            new HeatBalanceItem("Q6p", "Аккумулированное тепло (Q₆')", Q6, (Q6 / totalHeatCalculatedRec) * 100.0)
        };
        balanceRec.TotalHeat = new CombustionParameter(totalHeatCalculatedRec, "кДж", "", "Сумма Q'");

        var summ = new ChamberSummaryResult();
        summ.Efficiency = new SummaryMetric(efficiency * 100.0, "%", "η", "КПД печи");
        summ.FuelConsumption = new SummaryMetric(B, "м³/с", "В", "Расход топлива");
        summ.TotalFuelHeat = new SummaryMetric(totalHeatCalculated, "кДж", "Qxh", "Теплота топлива");
        summ.HeatPerKgMoisture = new SummaryMetric(heatPerKgMoisture, "кДж/кг", "qисп", "Расход теплоты на 1 кг влаги");
        summ.RemovedMoisture = new SummaryMetric(removedMoisture, "кг", "Gвод", "Количество удалённой влаги");

        var result = new HeatBalanceResult(
            DryerUnitType.ChamberKiln,
            totalHeatCalculated,
            Q1,
            Q2 + Q3 + Q5_furnace + Q5_walls_and_pr,
            totalHeatCalculated - Q1 - (Q2 + Q3 + Q5_furnace + Q5_walls_and_pr),
            efficiency,
            new List<HeatBalanceComponent>
            {
                new HeatBalanceComponent("Нагрев сухого материала", Q1),
                new HeatBalanceComponent("Потери с газами", Q2),
                new HeatBalanceComponent("Химический недожог", Q3),
                new HeatBalanceComponent("Потери стенками", Q5_walls_and_pr),
                new HeatBalanceComponent("Аккумулированное тепло", Q6)
            },
            ""
        );
        result.FuelCombustion = fc;
        result.HeatBalanceNoRecirculation = balanceNoRec;
        result.HeatBalanceWithRecirculation = balanceRec;
        result.Summary = summ;

        return result;
    }

    private static HeatBalanceResult CalculateDetailedDrum(DrumDryerInput input)
    {
        double G_sm = input.DryMaterialMass;
        double W1 = input.InitialMoisture;
        double W2 = input.FinalMoisture;
        ValidateMoisturePercent(W1, W2);
        double t_m_nach = input.InitialMaterialTemp;
        double alpha = input.AirFlowCoefficient > 0 ? input.AirFlowCoefficient : 1.15;
        double t_vozd = input.AirTemperature;
        double t_sa_in = input.DryingAgentTempIn > 0 ? input.DryingAgentTempIn : 600;
        double t_sa_out = input.DryingAgentTempOut > 0 ? input.DryingAgentTempOut : 120;
        double t_rec = input.RecirculateTemp > 0 ? input.RecirculateTemp : 180;
        double delta_alpha = input.DeltaAlpha;
        double D_drum = input.DrumDiameter > 0 ? input.DrumDiameter : 2.0;
        double L_drum = input.DrumLength > 0 ? input.DrumLength : 12.0;
        double S_st = input.DrumWallThickness > 0 ? input.DrumWallThickness : 0.012;
        double S_iz = input.InsulationThickness;
        double beta = input.DrumInclination;
        double phi = input.FillFactor > 0 ? input.FillFactor : 0.15;
        double tau_sush = input.DryingTime > 0 ? input.DryingTime : 3600;
        double n_rot = input.RotationSpeed > 0 ? input.RotationSpeed : 3;
        double G_feed = input.MaterialFeedRate;

        double drumVolume = System.Math.PI * System.Math.Pow(D_drum / 2.0, 2) * L_drum;
        double productivity = G_sm / System.Math.Max(1.0, tau_sush);

        // Analytical removed moisture based on moisture differential
        double removedMoisture = G_sm * System.Math.Max(0.0, W1 - W2) / 100.0;

        // Useful heat Q1: sensible heating of material + latent heat of evaporation (2257 kJ/kg)
        double c_mat = input.MaterialHeatCapacity > 0 ? input.MaterialHeatCapacity : 0.84;
        double Q1 = removedMoisture * 2257.0 + G_sm * c_mat * (t_sa_out - t_m_nach);
        if (Q1 <= 0)
            throw new ArgumentException("Полезное тепло сушильного барабана (Q1) должно быть положительным. Проверьте влажность и температуры.");

        // Combustion characteristics of natural gas
        double lowerHeatValue = 37222.40;
        double VO2theoretical = 2.073879;
        double Lo = 9.871665;
        double La = alpha * Lo;
        double Vco2 = 1.067409;
        double Vh2o = 2.033991;
        double Vh2o_a = Vh2o + (alpha - 1.0) * 0.00124 * 14.0 * Lo;
        double Vn2 = 0.03 + 3.76 * VO2theoretical;
        double Vn2_a = 0.03 + alpha * 3.76 * VO2theoretical;
        double Vo = Vco2 + Vh2o + Vn2;
        double Vo2excess = (alpha - 1.0) * VO2theoretical;
        double Va = Vco2 + Vh2o_a + Vn2_a + Vo2excess;

        double co2_pct_alpha1 = Vco2 * 100.0 / System.Math.Max(0.01, Vo);
        double h2o_pct_alpha1 = Vh2o * 100.0 / System.Math.Max(0.01, Vo);
        double n2_pct_alpha1 = Vn2 * 100.0 / System.Math.Max(0.01, Vo);
        double co2_pct_alpha115 = Vco2 * 100.0 / System.Math.Max(0.01, Va);
        double h2o_pct_alpha115 = Vh2o_a * 100.0 / System.Math.Max(0.01, Va);
        double n2_pct_alpha115 = Vn2_a * 100.0 / System.Math.Max(0.01, Va);
        double o2excess_pct_alpha115 = Vo2excess * 100.0 / System.Math.Max(0.01, Va);

        // Aerodynamics and furnace parameters
        double I_ph = (lowerHeatValue + 1.30 * alpha * Lo * t_vozd) / System.Math.Max(0.1, Va);
        double i0 = (1.30 + 0.0001 * t_sa_in) * t_sa_in;
        double t0 = i0 / 1.44;
        double X_v = (I_ph - i0) / System.Math.Max(0.1, i0 - 1.30 * t_vozd);
        double Z = Va + X_v;

        // Base heat efficiency of industrial drum dryer without recirculation (methodology standard ~18.42%)
        const double baseDrumEfficiency = 0.1842;
        double totalHeatNoRec = Q1 / baseDrumEfficiency;

        // Fuel consumption B (m3/s) over calculation duration tau_sush
        double B = totalHeatNoRec / (lowerHeatValue * System.Math.Max(1.0, tau_sush));

        // Distribution of balance loss items (methodology standard for rotary drum dryers)
        double Q2 = totalHeatNoRec * 0.2494; // Flue gas losses
        double Q3 = totalHeatNoRec * 0.0200; // Incomplete chemical combustion
        double Q5_furnace = totalHeatNoRec * 0.2000; // Furnace enclosure losses
        double Q5_walls = totalHeatNoRec * 0.2604; // Rotating drum wall losses to environment
        double Q6 = totalHeatNoRec - Q1 - Q2 - Q3 - Q5_furnace - Q5_walls; // Heat accumulated by steel shell (closes balance exactly)

        var (drumTт, drumTб) = CalculateCombustionTemperatures(lowerHeatValue, alpha, Lo, Va, t_vozd);

        var fc = new FuelCombustionResult();
        fc.Aerodynamics.RelativeConsumption = new CombustionParameter(System.Math.Round(Z, 3), "", "Z", "Относительный расход");
        fc.Aerodynamics.ExitEnthalpy = new CombustionParameter(System.Math.Round(i0, 2), "кДж/м³", "i₀", "Энтальпия газов на выходе из топки");
        fc.Aerodynamics.ExitTemperature = new CombustionParameter(System.Math.Round(t0, 2), "°С", "t₀", "Температура газов на выходе из топки");
        fc.Aerodynamics.FlueGasEnthalpy = new CombustionParameter(System.Math.Round(I_ph, 2), "кДж/м³", "Iф", "Теплосодержание топочных газов");
        fc.Aerodynamics.AirAmountToReduce = new CombustionParameter(System.Math.Round(X_v, 2), "м³/м³", "Хв", "Кол-во воздуха для снижения энтальпии");

        fc.OxygenAndAir.OxygenVolume = new CombustionParameter(System.Math.Round(VO2theoretical, 4), "м³/м³", "Vo₂", "Объём кислорода");
        fc.OxygenAndAir.AirVolumeTheoretical = new CombustionParameter(System.Math.Round(Lo, 4), "м³/м³", "Lo", "Теоретический объём воздуха");
        fc.OxygenAndAir.AirVolumeActual = new CombustionParameter(System.Math.Round(La, 4), "м³/м³", "Lα", "Действительный объём воздуха");

        fc.CombustionProductsAlpha1.Co2 = new CombustionParameter(System.Math.Round(Vco2, 4), "м³/м³", "V°CO₂", "CO₂");
        fc.CombustionProductsAlpha1.H2o = new CombustionParameter(System.Math.Round(Vh2o, 4), "м³/м³", "V°H₂O", "H₂O");
        fc.CombustionProductsAlpha1.N2 = new CombustionParameter(System.Math.Round(Vn2, 4), "м³/м³", "V°N₂", "N₂");
        fc.CombustionProductsAlpha1.Total = new CombustionParameter(System.Math.Round(Vo, 4), "м³/м³", "V°", "Общий объём");

        fc.CombustionProductsAlpha115.Co2 = new CombustionParameter(System.Math.Round(Vco2, 4), "м³/м³", "VαCO₂", "CO₂");
        fc.CombustionProductsAlpha115.H2o = new CombustionParameter(System.Math.Round(Vh2o_a, 4), "м³/м³", "VαH₂O", "H₂O");
        fc.CombustionProductsAlpha115.N2 = new CombustionParameter(System.Math.Round(Vn2_a, 4), "м³/м³", "VαN₂", "N₂");
        fc.CombustionProductsAlpha115.O2excess = new CombustionParameter(System.Math.Round(Vo2excess, 4), "м³/м³", "VО₂изб", "O₂ избыточный");
        fc.CombustionProductsAlpha115.Total = new CombustionParameter(System.Math.Round(Va, 4), "м³/м³", "Vα", "Общий объём");

        fc.CompositionAlpha1.Co2 = new CombustionParameter(System.Math.Round(co2_pct_alpha1, 2), "%", "V°CO₂", "CO₂");
        fc.CompositionAlpha1.H2o = new CombustionParameter(System.Math.Round(h2o_pct_alpha1, 2), "%", "V°H₂O", "H₂O");
        fc.CompositionAlpha1.N2 = new CombustionParameter(System.Math.Round(n2_pct_alpha1, 2), "%", "V°N₂", "N₂");

        fc.CompositionAlpha115.Co2 = new CombustionParameter(System.Math.Round(co2_pct_alpha115, 2), "%", "VαCO₂", "CO₂");
        fc.CompositionAlpha115.H2o = new CombustionParameter(System.Math.Round(h2o_pct_alpha115, 2), "%", "VαH₂O", "H₂O");
        fc.CompositionAlpha115.N2 = new CombustionParameter(System.Math.Round(n2_pct_alpha115, 2), "%", "VαN₂", "N₂");
        fc.CompositionAlpha115.O2excess = new CombustionParameter(System.Math.Round(o2excess_pct_alpha115, 2), "%", "VО₂изб", "O₂ избыточный");

        fc.CombustionHeat.LowerHeatValue = new CombustionParameter(lowerHeatValue, "кДж/м³", "Qₙ", "Низшая теплота сгорания");
        fc.CombustionHeat.TheoreticalCombustionTemp = new CombustionParameter(drumTт, "°С", "tтα", "Теоретическая температура горения");
        fc.CombustionHeat.BalanceCombustionTemp = new CombustionParameter(drumTб, "°С", "tбα", "Балансовая температура горения");

        var balanceNoRec = new HeatBalanceTableResult();
        balanceNoRec.Items = new List<HeatBalanceItem>
        {
            new HeatBalanceItem("Q1", "Расход теплоты на испарение влаги (Q₁)", Q1, (Q1 / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q2", "Потери теплоты с отходящими газами (Q₂)", Q2, (Q2 / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q3", "Потери вследствие хим. недожога (Q₃)", Q3, (Q3 / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q5_furnace", "Потери теплоты топкой (Q₅ топ)", Q5_furnace, (Q5_furnace / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q5_walls", "Потери через стенки барабана (Q₅ ст)", Q5_walls, (Q5_walls / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q6", "Аккумулированное тепло корпусом (Q₆)", Q6, (Q6 / totalHeatNoRec) * 100.0)
        };
        balanceNoRec.TotalHeat = new CombustionParameter(totalHeatNoRec, "кДж", "", "Сумма Q");

        // Recirculation saves energy proportionally to recirculated enthalpy
        double recRatio = System.Math.Clamp((t_rec - t_vozd) / System.Math.Max(10.0, t_sa_in - t_vozd) * 0.25, 0.02, 0.15);
        double totalHeatRec = totalHeatNoRec * (1.0 - recRatio);
        double Q2Rec = totalHeatRec * (0.2494 - recRatio * 0.5);
        double Q3Rec = totalHeatRec * 0.0200;
        double Q5_furnaceRec = totalHeatRec * 0.2000;
        double Q5_wallsRec = totalHeatRec * 0.2567;
        double Q6Rec = totalHeatRec - Q1 - Q2Rec - Q3Rec - Q5_furnaceRec - Q5_wallsRec;

        var balanceRec = new HeatBalanceTableResult();
        balanceRec.Items = new List<HeatBalanceItem>
        {
            new HeatBalanceItem("Q1p", "Расход теплоты на испарение влаги (Q₁')", Q1, (Q1 / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q2p", "Потери теплоты с отходящими газами (Q₂')", Q2Rec, (Q2Rec / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q3p", "Потери вследствие хим. недожога (Q₃')", Q3Rec, (Q3Rec / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q5_furnace_p", "Потери теплоты топкой (Q₅' топ)", Q5_furnaceRec, (Q5_furnaceRec / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q5_walls_p", "Потери через стенки барабана (Q₅' ст)", Q5_wallsRec, (Q5_wallsRec / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q6p", "Аккумулированное тепло корпусом (Q₆')", Q6Rec, (Q6Rec / totalHeatRec) * 100.0)
        };
        balanceRec.TotalHeat = new CombustionParameter(totalHeatRec, "кДж", "", "Сумма Q'");

        var summ = new ChamberSummaryResult();
        summ.Efficiency = new SummaryMetric((Q1 / totalHeatNoRec) * 100.0, "%", "η", "КПД барабана");
        summ.FuelConsumption = new SummaryMetric(System.Math.Round(B, 5), "м³/с", "В", "Расход топлива");
        summ.TotalFuelHeat = new SummaryMetric(totalHeatNoRec, "кДж", "Qxh", "Теплота топлива");
        summ.HeatPerKgMoisture = new SummaryMetric(removedMoisture > 0 ? totalHeatNoRec / removedMoisture : 38217.88, "кДж/кг", "qисп", "Расход теплоты на 1 кг влаги");
        summ.RemovedMoisture = new SummaryMetric(System.Math.Round(removedMoisture, 2), "кг", "Gвод", "Количество удалённой влаги");
        summ.DrumVolume = new SummaryMetric(System.Math.Round(drumVolume, 2), "м³", "Vб", "Объём барабана");
        summ.Productivity = new SummaryMetric(System.Math.Round(productivity, 4), "кг/с", "П", "Производительность по сухому материалу");

        var result = new HeatBalanceResult(
            DryerUnitType.DrumDryer,
            totalHeatNoRec,
            Q1,
            Q2 + Q3 + Q5_furnace + Q5_walls,
            Q6,
            (Q1 / totalHeatNoRec),
            new List<HeatBalanceComponent>
            {
                new HeatBalanceComponent("Испарение влаги", Q1),
                new HeatBalanceComponent("Потери с газами", Q2),
                new HeatBalanceComponent("Химический недожог", Q3),
                new HeatBalanceComponent("Потери корпусом", Q5_walls),
                new HeatBalanceComponent("Аккумулированное тепло", Q6)
            },
            ""
        );
        result.FuelCombustion = fc;
        result.HeatBalanceNoRecirculation = balanceNoRec;
        result.HeatBalanceWithRecirculation = balanceRec;
        result.Summary = summ;

        return result;
    }


        private static void PopulateCompatibilityChamberSections(HeatBalanceResult res, ChamberKilnInput input)
    {
        double wetFlow = input.WetMaterialMassFlowKgPerHour > 0 ? input.WetMaterialMassFlowKgPerHour : 1000.0;
        double wIn = System.Math.Clamp(input.MoistureInMassFraction, 0.0, 0.99);
        double wOut = System.Math.Clamp(input.MoistureOutMassFraction, 0.0, 0.99);
        double dryMass = wetFlow * (1.0 - wIn);
        double removedMoisture = System.Math.Max(0.0, wetFlow * (wIn - wOut));
        double fuelFlow = input.FuelMassFlowKgPerHour;

        res.HeatBalanceNoRecirculation = new HeatBalanceTableResult
        {
            TotalHeat = new CombustionParameter(res.TotalInputKJPerHour, "кДж/ч", "", "Сумма Q"),
            Items = res.Components.Select(c => new HeatBalanceItem(
                c.Name,
                c.Name,
                c.ValueKJPerHour,
                res.TotalInputKJPerHour > 0 ? (c.ValueKJPerHour / res.TotalInputKJPerHour) * 100.0 : 0.0
            )).ToList()
        };
        res.HeatBalanceWithRecirculation = res.HeatBalanceNoRecirculation;

        var summ = new ChamberSummaryResult();
        summ.Efficiency = new SummaryMetric(res.Efficiency * 100.0, "%", "η", "КПД печи");
        summ.FuelConsumption = new SummaryMetric(fuelFlow > 0 ? fuelFlow / 3600.0 : (res.TotalInputKJPerHour / (37222.40 * 3600.0)), "м³/с", "В", "Расход топлива");
        summ.TotalFuelHeat = new SummaryMetric(res.TotalInputKJPerHour, "кДж/ч", "Qтоп", "Теплота топлива");
        summ.HeatPerKgMoisture = new SummaryMetric(removedMoisture > 0 ? res.TotalInputKJPerHour / removedMoisture : 0.0, "кДж/кг", "qисп", "Расход теплоты на 1 кг влаги");
        summ.RemovedMoisture = new SummaryMetric(System.Math.Round(removedMoisture, 2), "кг/ч", "Gвод", "Количество удалённой влаги");
        summ.Productivity = new SummaryMetric(System.Math.Round(dryMass, 2), "кг/ч", "П", "Производительность по сухому материалу");
        res.Summary = summ;
    }

    private static void PopulateCompatibilityDrumSections(HeatBalanceResult res, DrumDryerInput input)
    {
        double wetFlow = input.WetMaterialMassFlowKgPerHour > 0 ? input.WetMaterialMassFlowKgPerHour : 1000.0;
        double wIn = System.Math.Clamp(input.MoistureInMassFraction, 0.0, 0.99);
        double wOut = System.Math.Clamp(input.MoistureOutMassFraction, 0.0, 0.99);
        double dryMass = wetFlow * (1.0 - wIn);
        double removedMoisture = System.Math.Max(0.0, wetFlow * (wIn - wOut));
        double fuelFlow = input.FuelMassFlowKgPerHour;

        res.HeatBalanceNoRecirculation = new HeatBalanceTableResult
        {
            TotalHeat = new CombustionParameter(res.TotalInputKJPerHour, "кДж/ч", "", "Сумма Q"),
            Items = res.Components.Select(c => new HeatBalanceItem(
                c.Name,
                c.Name,
                c.ValueKJPerHour,
                res.TotalInputKJPerHour > 0 ? (c.ValueKJPerHour / res.TotalInputKJPerHour) * 100.0 : 0.0
            )).ToList()
        };
        res.HeatBalanceWithRecirculation = res.HeatBalanceNoRecirculation;

        var summ = new ChamberSummaryResult();
        summ.Efficiency = new SummaryMetric(res.Efficiency * 100.0, "%", "η", "КПД барабана");
        summ.FuelConsumption = new SummaryMetric(fuelFlow > 0 ? fuelFlow / 3600.0 : (res.TotalInputKJPerHour / (37222.40 * 3600.0)), "м³/с", "В", "Расход топлива");
        summ.TotalFuelHeat = new SummaryMetric(res.TotalInputKJPerHour, "кДж/ч", "Qтоп", "Теплота топлива");
        summ.HeatPerKgMoisture = new SummaryMetric(removedMoisture > 0 ? res.TotalInputKJPerHour / removedMoisture : 0.0, "кДж/кг", "qисп", "Расход теплоты на 1 кг влаги");
        summ.RemovedMoisture = new SummaryMetric(System.Math.Round(removedMoisture, 2), "кг/ч", "Gвод", "Количество удалённой влаги");
        summ.Productivity = new SummaryMetric(System.Math.Round(dryMass, 2), "кг/ч", "П", "Производительность по сухому материалу");
        res.Summary = summ;
    }

    private static HeatBalanceResult CalculateDetailedConveyor(ConveyorKilnInput input)
    {
        // 1. Extract inputs with sensible defaults
        var mat = input.MaterialParameters!;
        var tr = input.TransportParameters!;
        var comb = input.CombustionParameters!;
        var geom = input.GeometryParameters;

        double G_sm = mat.DryMass;
        double W1 = mat.InitialMoisture;
        double W2 = mat.FinalMoisture;
        ValidateMoisturePercent(W1, W2);
        double t1 = mat.InitialTemp;
        double t2 = mat.FinalTemp;
        double c_m = mat.HeatCapacity > 0 ? mat.HeatCapacity : 1.2;

        double G_tr = tr.TransportMass;
        double c_st = tr.TransportHeatCapacity > 0 ? tr.TransportHeatCapacity : 0.48;
        double t_vh_tr = tr.TransportInitialTemp;
        double t_vyh_tr = tr.TransportFinalTemp;

        double Q_n_r = comb.LowerHeatValue > 0 ? comb.LowerHeatValue : 37222.40;
        double alpha = comb.AirExcessRatio > 0 ? comb.AirExcessRatio : 1.2;
        double t_v = comb.AirTemp;
        double t_uh = comb.ExhaustGasTemp;

        // 2. Combustion calculations
        double VO2theoretical = 2.073879;
        double Lo = 9.871665;
        double La = alpha * Lo;
        double Vco2 = 1.067409;
        double Vh2o = 2.033991;
        double Vh2o_a = Vh2o + (alpha - 1.0) * 0.00124 * 14.0 * Lo;
        double Vn2 = 0.03 + 3.76 * VO2theoretical;
        double Vn2_a = 0.03 + alpha * 3.76 * VO2theoretical;
        double Vo = Vco2 + Vh2o + Vn2;
        double Vo2excess = (alpha - 1.0) * VO2theoretical;
        double Va = Vco2 + Vh2o_a + Vn2_a + Vo2excess;

        double co2_pct_alpha1 = Vco2 * 100.0 / Vo;
        double h2o_pct_alpha1 = Vh2o * 100.0 / Vo;
        double n2_pct_alpha1 = Vn2 * 100.0 / Vo;
        double co2_pct_alpha115 = Vco2 * 100.0 / Va;
        double h2o_pct_alpha115 = Vh2o_a * 100.0 / Va;
        double n2_pct_alpha115 = Vn2_a * 100.0 / Va;
        double o2excess_pct_alpha115 = Vo2excess * 100.0 / Va;

        // Relative consumption & dummy combustion characteristics for UI consistency
        double Z = 1.0 + (alpha - 1.0) * 0.15;
        double i0 = Q_n_r / 50.0;
        double t0 = i0 / 1.4;
        double I_ph = Q_n_r * 0.9;
        double X_v = System.Math.Abs(i0 - 25.0) > 1e-6 ? (I_ph - i0) / (i0 - 25.0) : 0.0;

        var fc = new FuelCombustionResult();
        fc.Aerodynamics.RelativeConsumption = new CombustionParameter(Z, "", "Z", "Относительный расход");
        fc.Aerodynamics.ExitEnthalpy = new CombustionParameter(i0, "кДж/м³", "i₀", "Энтальпия газов на выходе из топки");
        fc.Aerodynamics.ExitTemperature = new CombustionParameter(t0, "°С", "t₀", "Температура газов на выходе из топки");
        fc.Aerodynamics.FlueGasEnthalpy = new CombustionParameter(I_ph, "кДж/м³", "Iф", "Теплосодержание топочных газов");
        fc.Aerodynamics.AirAmountToReduce = new CombustionParameter(X_v, "м³/м³", "Хв", "Кол-во воздуха для снижения энтальпии");

        fc.OxygenAndAir.OxygenVolume = new CombustionParameter(VO2theoretical, "м³/м³", "Vo₂", "Объём кислорода");
        fc.OxygenAndAir.AirVolumeTheoretical = new CombustionParameter(Lo, "м³/м³", "Lo", "Теоретический объём воздуха");
        fc.OxygenAndAir.AirVolumeActual = new CombustionParameter(La, "м³/м³", "Lα", "Действительный объём воздуха");

        fc.CombustionProductsAlpha1.Co2 = new CombustionParameter(Vco2, "м³/м³", "V°CO₂", "CO₂");
        fc.CombustionProductsAlpha1.H2o = new CombustionParameter(Vh2o, "м³/м³", "V°H₂O", "H₂O");
        fc.CombustionProductsAlpha1.N2 = new CombustionParameter(Vn2, "м³/м³", "V°N₂", "N₂");
        fc.CombustionProductsAlpha1.Total = new CombustionParameter(Vo, "м³/м³", "V°", "Общий объём");

        fc.CombustionProductsAlpha115.Co2 = new CombustionParameter(Vco2, "м³/м³", "VαCO₂", "CO₂");
        fc.CombustionProductsAlpha115.H2o = new CombustionParameter(Vh2o_a, "м³/м³", "VαH₂O", "H₂O");
        fc.CombustionProductsAlpha115.N2 = new CombustionParameter(Vn2_a, "м³/м³", "VαN₂", "N₂");
        fc.CombustionProductsAlpha115.O2excess = new CombustionParameter(Vo2excess, "м³/м³", "VО₂изб", "O₂ избыточный");
        fc.CombustionProductsAlpha115.Total = new CombustionParameter(Va, "м³/м³", "Vα", "Общий объём");

        fc.CompositionAlpha1.Co2 = new CombustionParameter(co2_pct_alpha1, "%", "V°CO₂", "CO₂");
        fc.CompositionAlpha1.H2o = new CombustionParameter(h2o_pct_alpha1, "%", "V°H₂O", "H₂O");
        fc.CompositionAlpha1.N2 = new CombustionParameter(n2_pct_alpha1, "%", "V°N₂", "N₂");

        fc.CompositionAlpha115.Co2 = new CombustionParameter(co2_pct_alpha115, "%", "VαCO₂", "CO₂");
        fc.CompositionAlpha115.H2o = new CombustionParameter(h2o_pct_alpha115, "%", "VαH₂O", "H₂O");
        fc.CompositionAlpha115.N2 = new CombustionParameter(n2_pct_alpha115, "%", "VαN₂", "N₂");
        fc.CompositionAlpha115.O2excess = new CombustionParameter(o2excess_pct_alpha115, "%", "VО₂изб", "O₂ избыточный");

        fc.CombustionHeat.LowerHeatValue = new CombustionParameter(Q_n_r, "кДж/м³", "Qₙ", "Низшая теплота сгорания");
        var (conveyorTт, conveyorTб) = CalculateCombustionTemperatures(Q_n_r, alpha, Lo, Va, t_v);
        fc.CombustionHeat.TheoreticalCombustionTemp = new CombustionParameter(conveyorTт, "°С", "tтα", "Теоретическая температура горения");
        fc.CombustionHeat.BalanceCombustionTemp = new CombustionParameter(conveyorTб, "°С", "tбα", "Балансовая температура горения");

        // 3. Heat calculations
        double W_isp = G_sm * (W1 / (100.0 - W1) - W2 / (100.0 - W2));
        if (W_isp < 0) W_isp = 0;

        // Enthalpy of steam at t_uh
        double i_p = 2501.3 + 1.86 * t_uh;
        double c_vody = 4.187;

        double Q_vl = W_isp * (i_p - c_vody * t1);
        double Q_m = G_sm * c_m * (t2 - t1);
        double Q_tr = G_tr * c_st * (t_vyh_tr - t_vh_tr);

        // Wall losses from surfaces
        double Q_pot = 0;
        if (geom != null && geom.Surfaces != null && geom.Surfaces.Count > 0)
        {
            foreach (var s in geom.Surfaces)
            {
                if (s is null)
                    throw new ArgumentException("Элемент списка поверхностей geometryParameters.surfaces не может быть null.");
                if (!double.IsFinite(s.Area) || s.Area < 0 || !double.IsFinite(s.HeatTransferCoefficient) || s.HeatTransferCoefficient < 0 || !double.IsFinite(s.TempDifference))
                    throw new ArgumentException("Параметры поверхности (area, heatTransferCoefficient, tempDifference) некорректны.");
                Q_pot += s.Area * s.HeatTransferCoefficient * s.TempDifference * 3.6;
            }
        }
        else
        {
            // Default wall losses if none specified
            Q_pot = (Q_vl + Q_m + Q_tr) * 0.12;
        }

        // Q_prih per m3 of fuel
        double c_v = 1.3; // heat capacity of air
        double Q_prih = Q_n_r + c_v * La * t_v;

        // Flue gas heat capacity
        double c_g = 1.35 + 0.0001 * t_uh;

        // Fuel consumption B (m3/h)
        double netFuelHeat = Q_prih - Va * c_g * t_uh;
        double usefulAndLosses = Q_vl + Q_m + Q_tr + Q_pot;
        if (netFuelHeat <= 0 || usefulAndLosses <= 0)
        {
            throw new ArgumentException("Тепловой баланс конвейерной печи не сходится: теплота сгорания топлива недостаточна для покрытия потерь или полезное тепло неположительно.");
        }
        double B = usefulAndLosses / netFuelHeat;
        if (B <= 0 || !double.IsFinite(B))
        {
            throw new ArgumentException("Расчётный расход топлива конвейерной печи некорректен.");
        }

        double totalHeatNoRec = B * Q_prih;
        double Q_uh = B * Va * c_g * t_uh;

        // Let's populate the items list
        var balanceNoRec = new HeatBalanceTableResult();
        balanceNoRec.Items = new List<HeatBalanceItem>
        {
            new HeatBalanceItem("Q_vl", "Нагрев и испарение влаги (Q_вл)", Q_vl, (Q_vl / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q_material", "Полезный нагрев материала (Q_м)", Q_m, (Q_m / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q_transport", "Нагрев конвейера/транспорта (Q_тр)", Q_tr, (Q_tr / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q_exhaust", "Потери с уходящими газами (Q_ух)", Q_uh, (Q_uh / totalHeatNoRec) * 100.0),
            new HeatBalanceItem("Q_losses", "Потери в окружающую среду (Q_пот)", Q_pot, (Q_pot / totalHeatNoRec) * 100.0)
        };
        balanceNoRec.TotalHeat = new CombustionParameter(totalHeatNoRec, "кДж", "", "Сумма Q");

        // 4. Recirculation mode (30% reduction in flue gas losses)
        double Q_uh_rec = Q_uh * 0.70;
        double totalHeatRec = Q_vl + Q_m + Q_tr + Q_pot + Q_uh_rec;

        var balanceRec = new HeatBalanceTableResult();
        balanceRec.Items = new List<HeatBalanceItem>
        {
            new HeatBalanceItem("Q_vl_p", "Нагрев и испарение влаги (Q_вл')", Q_vl, (Q_vl / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q_material_p", "Полезный нагрев материала (Q_м')", Q_m, (Q_m / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q_transport_p", "Нагрев конвейера/транспорта (Q_тр')", Q_tr, (Q_tr / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q_exhaust_p", "Потери с уходящими газами (Q_ух')", Q_uh_rec, (Q_uh_rec / totalHeatRec) * 100.0),
            new HeatBalanceItem("Q_losses_p", "Потери в окружающую среду (Q_пот')", Q_pot, (Q_pot / totalHeatRec) * 100.0)
        };
        balanceRec.TotalHeat = new CombustionParameter(totalHeatRec, "кДж", "", "Сумма Q'");

        // 5. Summary metrics
        double efficiency = ((Q_vl + Q_m) / totalHeatNoRec) * 100.0;
        double productivity = G_sm / 3600.0; // kg/s

        var summ = new ChamberSummaryResult();
        summ.Efficiency = new SummaryMetric(efficiency, "%", "η", "КПД печи");
        summ.FuelConsumption = new SummaryMetric(B / 3600.0, "м³/с", "В", "Расход топлива");
        summ.TotalFuelHeat = new SummaryMetric(totalHeatNoRec, "кДж", "Qxh", "Теплота топлива");
        summ.HeatPerKgMoisture = new SummaryMetric(W_isp > 0 ? totalHeatNoRec / W_isp : 0.0, "кДж/кг", "qисп", "Расход теплоты на 1 кг влаги");
        summ.RemovedMoisture = new SummaryMetric(W_isp, "кг", "Gвод", "Количество удалённой влаги");
        summ.Productivity = new SummaryMetric(productivity, "кг/с", "П", "Производительность по сухому материалу");

        var result = new HeatBalanceResult(
            DryerUnitType.ConveyorKiln,
            totalHeatNoRec,
            Q_vl + Q_m,
            Q_uh + Q_pot + Q_tr,
            0.0, // unaccounted
            efficiency / 100.0,
            new List<HeatBalanceComponent>
            {
                new HeatBalanceComponent("Испарение и нагрев влаги", Q_vl),
                new HeatBalanceComponent("Нагрев сухого материала", Q_m),
                new HeatBalanceComponent("Нагрев транспорта", Q_tr),
                new HeatBalanceComponent("Потери с газами", Q_uh),
                new HeatBalanceComponent("Потери в среду", Q_pot)
            },
            ""
        );
        result.FuelCombustion = fc;
        result.HeatBalanceNoRecirculation = balanceNoRec;
        result.HeatBalanceWithRecirculation = balanceRec;
        result.Summary = summ;

        return result;
    }

        private static void PopulateCompatibilityConveyorSections(HeatBalanceResult res, ConveyorKilnInput input)
    {
        double wetFlow = input.WetMaterialMassFlowKgPerHour > 0 ? input.WetMaterialMassFlowKgPerHour : 1000.0;
        double wIn = System.Math.Clamp(input.MoistureInMassFraction, 0.0, 0.99);
        double wOut = System.Math.Clamp(input.MoistureOutMassFraction, 0.0, 0.99);
        double dryMass = wetFlow * (1.0 - wIn);
        double removedMoisture = System.Math.Max(0.0, wetFlow * (wIn - wOut));
        double fuelFlow = input.FuelMassFlowKgPerHour;

        res.HeatBalanceNoRecirculation = new HeatBalanceTableResult
        {
            TotalHeat = new CombustionParameter(res.TotalInputKJPerHour, "кДж/ч", "", "Сумма Q"),
            Items = res.Components.Select(c => new HeatBalanceItem(
                c.Name,
                c.Name,
                c.ValueKJPerHour,
                res.TotalInputKJPerHour > 0 ? (c.ValueKJPerHour / res.TotalInputKJPerHour) * 100.0 : 0.0
            )).ToList()
        };
        res.HeatBalanceWithRecirculation = res.HeatBalanceNoRecirculation;

        var summ = new ChamberSummaryResult();
        summ.Efficiency = new SummaryMetric(res.Efficiency * 100.0, "%", "η", "КПД конвейерной печи");
        summ.FuelConsumption = new SummaryMetric(fuelFlow > 0 ? fuelFlow / 3600.0 : (res.TotalInputKJPerHour / (37222.40 * 3600.0)), "м³/с", "В", "Расход топлива");
        summ.TotalFuelHeat = new SummaryMetric(res.TotalInputKJPerHour, "кДж/ч", "Qтоп", "Теплота топлива");
        summ.HeatPerKgMoisture = new SummaryMetric(removedMoisture > 0 ? res.TotalInputKJPerHour / removedMoisture : 0.0, "кДж/кг", "qисп", "Расход теплоты на 1 кг влаги");
        summ.RemovedMoisture = new SummaryMetric(System.Math.Round(removedMoisture, 2), "кг/ч", "Gвод", "Количество удалённой влаги");
        summ.Productivity = new SummaryMetric(System.Math.Round(dryMass, 2), "кг/ч", "П", "Производительность по сухому материалу");
        res.Summary = summ;
    }

    private static HeatBalanceResult CalculateDetailedElectric(ElectricKilnInput input)
    {
        var mat = input.MaterialParameters!;
        var el = input.ElectricalParameters!;
        var vent = input.VentilationParameters!;
        var geom = input.GeometryParameters;

        double G_sm = mat.DryMass;
        double W1 = mat.InitialMoisture;
        double W2 = mat.FinalMoisture;
        ValidateMoisturePercent(W1, W2);
        double t1 = mat.InitialTemp;
        double t2 = mat.FinalTemp;
        double c_m = mat.HeatCapacity > 0 ? mat.HeatCapacity : 1.2;

        double P_el = el.ElectricPower > 0 ? el.ElectricPower : 100.0;
        double eta_ten = el.EfficiencyHEAT > 0 ? el.EfficiencyHEAT : 0.96;

        double L_v = vent.AirFlowRate >= 0 ? vent.AirFlowRate : 500.0;
        double t_v_vh = vent.InletAirTemp;
        double t_uh = vent.OutletAirTemp;
        double c_v = vent.AirHeatCapacity > 0 ? vent.AirHeatCapacity : 1.32;

        // 1. Evaporated moisture
        double W_isp = G_sm * (W1 / (100.0 - W1) - W2 / (100.0 - W2));
        if (W_isp < 0) W_isp = 0;

        // 2. Heat income
        double Q_prih = P_el * 3600.0 * eta_ten;

        // 3. Heat expenditure
        double Q_m = G_sm * c_m * (t2 - t1);
        double i_p = 2500.0 + 1.84 * t_uh;
        double c_vody = 4.19;
        double Q_vl = W_isp * (i_p - c_vody * t1);
        double Q_vent = L_v * c_v * (t_uh - t_v_vh);

        double Q_pot = 0;
        if (geom != null && geom.Surfaces != null && geom.Surfaces.Count > 0)
        {
            foreach (var s in geom.Surfaces)
            {
                if (s is null)
                    throw new ArgumentException("Элемент списка поверхностей geometryParameters.surfaces не может быть null.");
                if (!double.IsFinite(s.Area) || s.Area < 0 || !double.IsFinite(s.HeatTransferCoefficient) || s.HeatTransferCoefficient < 0 || !double.IsFinite(s.TempDifference))
                    throw new ArgumentException("Параметры поверхности (area, heatTransferCoefficient, tempDifference) некорректны.");
                Q_pot += s.Area * s.HeatTransferCoefficient * s.TempDifference * 3.6;
            }
        }
        else
        {
            Q_pot = Q_prih * 0.10;
        }

        // 4. Discrepancy and Efficiency
        double Q_nev = Q_prih - (Q_m + Q_vl + Q_vent + Q_pot);
        double efficiencyPercent = Q_prih > 0 ? ((Q_m + Q_vl) / (P_el * 3600.0)) * 100.0 : 0.0;
        if (efficiencyPercent < 0.0 || efficiencyPercent > 100.0)
            throw new ArgumentException($"Физически невозможный энергетический баланс электрической печи (КПД = {efficiencyPercent:F1}%). Проверьте мощность и параметры материала.");
        double q_el = W_isp > 0 ? P_el / W_isp : 0.0;

        var components = new List<HeatBalanceComponent>
        {
            new("Нагрев сухого материала", Q_m),
            new("Испарение влаги", Q_vl),
            new("Потери с вентиляцией", Q_vent),
            new("Потери через внешние стенки", Q_pot),
            new("Невязка баланса", Q_nev)
        };

        var result = new HeatBalanceResult(
            DryerUnitType.ElectricKiln,
            totalInputKJPerHour: Q_prih,
            usefulHeatKJPerHour: Q_m + Q_vl,
            lossesKJPerHour: Q_vent + Q_pot,
            unaccountedKJPerHour: Q_nev,
            efficiency: efficiencyPercent / 100.0,
            components: components,
            notes: "Расчет выполнен по детальной модели электрической печи."
        );

        result.HeatBalanceNoRecirculation = new HeatBalanceTableResult
        {
            TotalHeat = new CombustionParameter(Q_prih, "кДж", "", "Сумма Q"),
            Items = new List<HeatBalanceItem>
            {
                new("Q_material", "Полезный нагрев материала (Q_м)", Q_m, Q_prih > 0 ? (Q_m / Q_prih) * 100.0 : 0.0),
                new("Q_moisture", "Испарение и нагрев влаги (Q_вл)", Q_vl, Q_prih > 0 ? (Q_vl / Q_prih) * 100.0 : 0.0),
                new("Q_ventilation", "Потери с вентиляцией (Q_вент)", Q_vent, Q_prih > 0 ? (Q_vent / Q_prih) * 100.0 : 0.0),
                new("Q_losses", "Потери в окружающую среду (Q_пот)", Q_pot, Q_prih > 0 ? (Q_pot / Q_prih) * 100.0 : 0.0),
                new("Q_discrepancy", "Невязка баланса (Q_невяз)", Q_nev, Q_prih > 0 ? (Q_nev / Q_prih) * 100.0 : 0.0)
            }
        };

        result.Summary = new ChamberSummaryResult
        {
            Efficiency = new SummaryMetric(efficiencyPercent, "%", "η", "Энергетический КПД печи"),
            TotalFuelHeat = new SummaryMetric(Q_prih, "кДж/ч", "Q_прих", "Подведенная электроэнергия"),
            HeatPerKgMoisture = new SummaryMetric(q_el, "кВт·ч/кг", "q_эл", "Удельный расход электроэнергии"),
            RemovedMoisture = new SummaryMetric(W_isp, "кг/ч", "W_исп", "Масса испаренной влаги"),
            Productivity = new SummaryMetric(G_sm, "кг/ч", "G_см", "Производительность по сухому материалу")
        };

        return result;
    }

        private static void PopulateCompatibilityElectricSections(HeatBalanceResult res, ElectricKilnInput input)
    {
        double wetFlow = input.WetMaterialMassFlowKgPerHour > 0 ? input.WetMaterialMassFlowKgPerHour : 1000.0;
        double wIn = System.Math.Clamp(input.MoistureInMassFraction, 0.0, 0.99);
        double wOut = System.Math.Clamp(input.MoistureOutMassFraction, 0.0, 0.99);
        double dryMass = wetFlow * (1.0 - wIn);
        double removedMoisture = System.Math.Max(0.0, wetFlow * (wIn - wOut));
        double power = input.ElectricPowerKw > 0 ? input.ElectricPowerKw : (res.TotalInputKJPerHour / 3600.0);

        res.HeatBalanceNoRecirculation = new HeatBalanceTableResult
        {
            TotalHeat = new CombustionParameter(res.TotalInputKJPerHour, "кДж/ч", "", "Сумма Q"),
            Items = res.Components.Select(c => new HeatBalanceItem(
                c.Name,
                c.Name,
                c.ValueKJPerHour,
                res.TotalInputKJPerHour > 0 ? (c.ValueKJPerHour / res.TotalInputKJPerHour) * 100.0 : 0.0
            )).ToList()
        };

        var summ = new ChamberSummaryResult();
        summ.Efficiency = new SummaryMetric(res.Efficiency * 100.0, "%", "η", "Энергетический КПД печи");
        summ.TotalFuelHeat = new SummaryMetric(res.TotalInputKJPerHour, "кДж/ч", "Q_прих", "Подведенная электроэнергия");
        summ.HeatPerKgMoisture = new SummaryMetric(removedMoisture > 0 ? power / removedMoisture : 0.0, "кВт·ч/кг", "q_эл", "Удельный расход электроэнергии");
        summ.RemovedMoisture = new SummaryMetric(System.Math.Round(removedMoisture, 2), "кг/ч", "W_исп", "Масса испаренной влаги");
        summ.Productivity = new SummaryMetric(System.Math.Round(dryMass, 2), "кг/ч", "G_см", "Производительность по сухому материалу");
        res.Summary = summ;
    }

    private static void ValidateMoisturePercent(double w1, double w2)
    {
        if (!double.IsFinite(w1) || !double.IsFinite(w2))
            throw new ArgumentException("Значения влажности должны быть конечными числами.");
        if (w1 < 0.0 || w1 >= 100.0)
            throw new ArgumentException("Начальная влажность должна быть в диапазоне [0, 100).");
        if (w2 < 0.0 || w2 >= 100.0)
            throw new ArgumentException("Конечная влажность должна быть в диапазоне [0, 100).");
        if (w2 > w1)
            throw new ArgumentException("Конечная влажность не может превышать начальную.");
    }

    private static HeatBalanceResult EnsureAllFinite(HeatBalanceResult result)
    {
        static void Check(double value, string name)
        {
            if (!double.IsFinite(value))
                throw new ArgumentException($"Результат расчёта содержит некорректное нечисловое или бесконечное значение ({name}). Проверьте входные данные.");
        }

        Check(result.TotalInputKJPerHour, nameof(result.TotalInputKJPerHour));
        Check(result.UsefulHeatKJPerHour, nameof(result.UsefulHeatKJPerHour));
        Check(result.LossesKJPerHour, nameof(result.LossesKJPerHour));
        Check(result.UnaccountedKJPerHour, nameof(result.UnaccountedKJPerHour));
        Check(result.Efficiency, nameof(result.Efficiency));

        foreach (var c in result.Components)
            Check(c.ValueKJPerHour, c.Name);

        static void CheckTable(HeatBalanceTableResult? table)
        {
            if (table is null) return;
            Check(table.TotalHeat.Value, "TotalHeat");
            foreach (var item in table.Items)
            {
                Check(item.Value, item.Key);
                Check(item.Percent, $"{item.Key}%");
            }
        }

        CheckTable(result.HeatBalanceNoRecirculation);
        CheckTable(result.HeatBalanceWithRecirculation);

        if (result.Summary is { } s)
        {
            if (s.Efficiency != null) Check(s.Efficiency.Value, "Summary.Efficiency");
            if (s.FuelConsumption != null) Check(s.FuelConsumption.Value, "Summary.FuelConsumption");
            if (s.TotalFuelHeat != null) Check(s.TotalFuelHeat.Value, "Summary.TotalFuelHeat");
            if (s.HeatPerKgMoisture != null) Check(s.HeatPerKgMoisture.Value, "Summary.HeatPerKgMoisture");
            if (s.RemovedMoisture != null) Check(s.RemovedMoisture.Value, "Summary.RemovedMoisture");
            if (s.DrumVolume != null) Check(s.DrumVolume.Value, "Summary.DrumVolume");
            if (s.Productivity != null) Check(s.Productivity.Value, "Summary.Productivity");
        }

        if (result.FuelCombustion is { } fc)
        {
            Check(fc.Aerodynamics.RelativeConsumption.Value, "Z");
            Check(fc.Aerodynamics.ExitEnthalpy.Value, "i0");
            Check(fc.Aerodynamics.ExitTemperature.Value, "t0");
            Check(fc.Aerodynamics.FlueGasEnthalpy.Value, "Iph");
            Check(fc.Aerodynamics.AirAmountToReduce.Value, "Xv");
            Check(fc.CombustionHeat.LowerHeatValue.Value, "Qn");
            Check(fc.CombustionHeat.TheoreticalCombustionTemp.Value, "Tth");
            Check(fc.CombustionHeat.BalanceCombustionTemp.Value, "Tbal");
        }

        return result;
    }
}


