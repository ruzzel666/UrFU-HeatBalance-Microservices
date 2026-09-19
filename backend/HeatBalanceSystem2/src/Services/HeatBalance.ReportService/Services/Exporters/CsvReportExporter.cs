using System.Globalization;
using System.Text;
using HeatBalance.Contracts;
using HeatBalance.Math;
using HeatBalance.ReportService.Models;

namespace HeatBalance.ReportService.Services.Exporters;

public sealed class CsvReportExporter : IReportExporter
{
    public ReportFormat Format => ReportFormat.Csv;
    public string ContentType => "text/csv; charset=utf-8";
    public string FileExtension => ".csv";

    public byte[] Generate(ReportDataModel model)
    {
        var sb = new StringBuilder();
        var result = model.Result;
        var culture = CultureInfo.GetCultureInfo("ru-RU");
        double totalInput = result.TotalInputKJPerHour > 0 ? result.TotalInputKJPerHour : 1;
        var inputParams = model.ParsedInputParameters;

        // 1. Метаданные отчёта
        sb.AppendLine("Параметр;Значение");
        sb.AppendLine("Программный комплекс;UrFU HeatBalance");
        sb.AppendLine($"Тип агрегата;\"{Escape(model.CalculationType.ToDisplayNameRu())}\"");
        sb.AppendLine($"Набор данных / Вариант;\"{Escape(model.DatasetName)}\"");
        if (!string.IsNullOrWhiteSpace(model.Comment))
            sb.AppendLine($"Комментарий;\"{Escape(model.Comment)}\"");
        sb.AppendLine($"Время расчёта (UTC);{model.ExecutedAt:yyyy-MM-dd HH:mm:ss}");
        sb.AppendLine($"Коэффициент полезного действия (КПД η);{(result.Efficiency * 100).ToString("F2", culture)} %");
        sb.AppendLine();

        // 2. Исходные параметры (если переданы)
        if (inputParams.Count > 0)
        {
            sb.AppendLine("# ИСХОДНЫЕ ТЕХНОЛОГИЧЕСКИЕ ПАРАМЕТРЫ РАСЧЁТА");
            sb.AppendLine("№;Категория;Параметр;Значение;Ед. изм.;Описание");
            for (int i = 0; i < inputParams.Count; i++)
            {
                var p = inputParams[i];
                sb.AppendLine($"{i + 1};\"{Escape(p.Category)}\";\"{Escape(p.Name)}\";\"{Escape(p.Value)}\";\"{Escape(p.Unit)}\";\"{Escape(p.Description ?? string.Empty)}\"");
            }
            sb.AppendLine();
        }

        // 3. Сводный баланс
        sb.AppendLine("# СВОДНЫЕ ПОКАЗАТЕЛИ ТЕПЛОВОГО БАЛАНСА");
        sb.AppendLine("Статья баланса;Обозначение;Количество тепла (кДж/ч);Доля (%)");
        sb.AppendLine($"Общий подвод тепла;Qприх;{result.TotalInputKJPerHour.ToString("F2", culture)};100,00 %");
        sb.AppendLine($"Полезно использованное тепло;Qполезн;{result.UsefulHeatKJPerHour.ToString("F2", culture)};{((result.UsefulHeatKJPerHour / totalInput) * 100).ToString("F2", culture)} %");
        sb.AppendLine($"Суммарные тепловые потери;Qпотери;{result.LossesKJPerHour.ToString("F2", culture)};{((result.LossesKJPerHour / totalInput) * 100).ToString("F2", culture)} %");
        sb.AppendLine($"Невязка баланса / прочее;Qнев;{result.UnaccountedKJPerHour.ToString("F2", culture)};{((result.UnaccountedKJPerHour / totalInput) * 100).ToString("F2", culture)} %");
        sb.AppendLine();

        // 3.1. Показатели производительности и расхода энергии (KPI)
        if (result.Summary != null)
        {
            var s = result.Summary;
            sb.AppendLine("# КЛЮЧЕВЫЕ ТЕХНОЛОГИЧЕСКИЕ ПОКАЗАТЕЛИ");
            sb.AppendLine("Показатель;Обозначение;Значение;Ед. изм.");
            if (s.Productivity != null && s.Productivity.Value > 0)
                sb.AppendLine($"Производительность по сухому материалу;{s.Productivity.Symbol};{s.Productivity.Value.ToString("F2", culture)};{s.Productivity.Unit}");
            if (s.RemovedMoisture != null && s.RemovedMoisture.Value > 0)
                sb.AppendLine($"Масса испаренной влаги;{s.RemovedMoisture.Symbol};{s.RemovedMoisture.Value.ToString("F2", culture)};{s.RemovedMoisture.Unit}");
            if (s.FuelConsumption != null && s.FuelConsumption.Value > 0)
                sb.AppendLine($"Расход топлива;{s.FuelConsumption.Symbol};{s.FuelConsumption.Value.ToString("F4", culture)};{s.FuelConsumption.Unit}");
            if (s.TotalFuelHeat != null && s.TotalFuelHeat.Value > 0)
                sb.AppendLine($"\"{Escape(s.TotalFuelHeat.Label)}\";{s.TotalFuelHeat.Symbol};{s.TotalFuelHeat.Value.ToString("F2", culture)};{s.TotalFuelHeat.Unit}");
            if (s.HeatPerKgMoisture != null && s.HeatPerKgMoisture.Value > 0)
                sb.AppendLine($"\"{Escape(s.HeatPerKgMoisture.Label)}\";{s.HeatPerKgMoisture.Symbol};{s.HeatPerKgMoisture.Value.ToString("F4", culture)};{s.HeatPerKgMoisture.Unit}");
            sb.AppendLine();
        }

        // 4. Детализированные статьи баланса
        if (result.Components != null && result.Components.Count > 0)
        {
            sb.AppendLine("# ДЕТАЛИЗИРОВАННЫЕ СТАТЬИ ПРИХОДА И РАСХОДА ТЕПЛА");
            sb.AppendLine("№;Статья теплового баланса;Количество тепла (кДж/ч);Доля (%)");
            for (int i = 0; i < result.Components.Count; i++)
            {
                var c = result.Components[i];
                var percent = (c.ValueKJPerHour / totalInput) * 100;
                sb.AppendLine($"{i + 1};\"{Escape(c.Name)}\";{c.ValueKJPerHour.ToString("F2", culture)};{percent.ToString("F2", culture)} %");
            }
            sb.AppendLine();
        }

        // 5. Результаты горения топлива (если есть)
        if (result.FuelCombustion != null)
        {
            var fc = result.FuelCombustion;
            sb.AppendLine("# ПАРАМЕТРЫ ГОРЕНИЯ ТОПЛИВА");
            sb.AppendLine("Параметр горения;Обозначение;Значение;Ед. изм.");
            AddCombustionCsvRow(sb, fc.OxygenAndAir.OxygenVolume, culture);
            AddCombustionCsvRow(sb, fc.OxygenAndAir.AirVolumeTheoretical, culture);
            AddCombustionCsvRow(sb, fc.OxygenAndAir.AirVolumeActual, culture);
            AddCombustionCsvRow(sb, fc.CombustionHeat.LowerHeatValue, culture);
            AddCombustionCsvRow(sb, fc.CombustionHeat.TheoreticalCombustionTemp, culture);
            AddCombustionCsvRow(sb, fc.CombustionHeat.BalanceCombustionTemp, culture);
            AddCombustionCsvRow(sb, fc.Aerodynamics.ExitTemperature, culture);
            AddCombustionCsvRow(sb, fc.Aerodynamics.FlueGasEnthalpy, culture);
            sb.AppendLine();

            sb.AppendLine("# ПРОДУКТЫ СГОРАНИЯ ТОПЛИВА (α=1.0 И α=1.15)");
            sb.AppendLine("Компонент;Объём (α=1), м³;Состав (α=1), %;Объём (α=1.15), м³;Состав (α=1.15), %");
            sb.AppendLine($"Диоксид углерода (CO₂);{fc.CombustionProductsAlpha1.Co2.Value.ToString("F4", culture)};{fc.CompositionAlpha1.Co2.Value.ToString("F2", culture)} %;{fc.CombustionProductsAlpha115.Co2.Value.ToString("F4", culture)};{fc.CompositionAlpha115.Co2.Value.ToString("F2", culture)} %");
            sb.AppendLine($"Водяной пар (H₂O);{fc.CombustionProductsAlpha1.H2o.Value.ToString("F4", culture)};{fc.CompositionAlpha1.H2o.Value.ToString("F2", culture)} %;{fc.CombustionProductsAlpha115.H2o.Value.ToString("F4", culture)};{fc.CompositionAlpha115.H2o.Value.ToString("F2", culture)} %");
            sb.AppendLine($"Азот (N₂);{fc.CombustionProductsAlpha1.N2.Value.ToString("F4", culture)};{fc.CompositionAlpha1.N2.Value.ToString("F2", culture)} %;{fc.CombustionProductsAlpha115.N2.Value.ToString("F4", culture)};{fc.CompositionAlpha115.N2.Value.ToString("F2", culture)} %");
            if (fc.CombustionProductsAlpha115.O2excess.Value > 0)
            {
                sb.AppendLine($"Избыточный кислород (O₂);—;—;{fc.CombustionProductsAlpha115.O2excess.Value.ToString("F4", culture)};{fc.CompositionAlpha115.O2excess.Value.ToString("F2", culture)} %");
            }
            sb.AppendLine($"Всего продуктов сгорания;{fc.CombustionProductsAlpha1.Total.Value.ToString("F4", culture)};100,00 %;{fc.CombustionProductsAlpha115.Total.Value.ToString("F4", culture)};100,00 %");
        }

        // Кодировка UTF-8 с сигнатурой BOM
        var encoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: true);
        var preamble = encoding.GetPreamble();
        var contentBytes = encoding.GetBytes(sb.ToString());

        var resultBytes = new byte[preamble.Length + contentBytes.Length];
        Buffer.BlockCopy(preamble, 0, resultBytes, 0, preamble.Length);
        Buffer.BlockCopy(contentBytes, 0, resultBytes, preamble.Length, contentBytes.Length);
        return resultBytes;
    }

    private static void AddCombustionCsvRow(StringBuilder sb, CombustionParameter p, CultureInfo culture)
    {
        if (p == null || string.IsNullOrWhiteSpace(p.Label)) return;
        sb.AppendLine($"\"{Escape(p.Label)}\";{p.Symbol};{p.Value.ToString("F2", culture)};{p.Unit}");
    }

    private static string Escape(string? s)
    {
        if (string.IsNullOrEmpty(s)) return string.Empty;
        return s.Replace("\"", "\"\"");
    }
}
