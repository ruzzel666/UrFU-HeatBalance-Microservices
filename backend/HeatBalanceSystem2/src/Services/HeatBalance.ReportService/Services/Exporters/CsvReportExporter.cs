using System.Globalization;
using System.Text;
using HeatBalance.Contracts;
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

        // Заголовок и метаданные
        sb.AppendLine("Параметр;Значение");
        sb.AppendLine("Программный комплекс;UrFU HeatBalance");
        sb.AppendLine($"Тип агрегата;\"{Escape(model.CalculationType.ToDisplayNameRu())}\"");
        sb.AppendLine($"Набор данных / Вариант;\"{Escape(model.DatasetName)}\"");
        if (!string.IsNullOrWhiteSpace(model.Comment))
            sb.AppendLine($"Комментарий;\"{Escape(model.Comment)}\"");
        sb.AppendLine($"Время расчёта (UTC);{model.ExecutedAt:yyyy-MM-dd HH:mm:ss}");
        sb.AppendLine($"Коэффициент полезного действия (КПД);{(result.Efficiency * 100).ToString("F2", culture)} %");
        sb.AppendLine();

        // Сводный баланс
        sb.AppendLine("Статья баланса;Обозначение;Количество тепла (кДж/ч);Доля (%)");
        sb.AppendLine($"Общий подвод тепла;Qприх;{result.TotalInputKJPerHour.ToString("F2", culture)};100,00 %");
        sb.AppendLine($"Полезно использованное тепло;Qполезн;{result.UsefulHeatKJPerHour.ToString("F2", culture)};{((result.UsefulHeatKJPerHour / totalInput) * 100).ToString("F2", culture)} %");
        sb.AppendLine($"Суммарные тепловые потери;Qпотери;{result.LossesKJPerHour.ToString("F2", culture)};{((result.LossesKJPerHour / totalInput) * 100).ToString("F2", culture)} %");
        sb.AppendLine($"Невязка баланса / прочее;Qнев;{result.UnaccountedKJPerHour.ToString("F2", culture)};{((result.UnaccountedKJPerHour / totalInput) * 100).ToString("F2", culture)} %");
        sb.AppendLine();

        // Детализированные статьи баланса
        if (result.Components != null && result.Components.Count > 0)
        {
            sb.AppendLine("№;Статья теплового баланса;Количество тепла (кДж/ч);Доля (%)");
            for (int i = 0; i < result.Components.Count; i++)
            {
                var c = result.Components[i];
                var percent = (c.ValueKJPerHour / totalInput) * 100;
                sb.AppendLine($"{i + 1};\"{Escape(c.Name)}\";{c.ValueKJPerHour.ToString("F2", culture)};{percent.ToString("F2", culture)} %");
            }
        }

        // Кодировка UTF-8 с сигнатурой BOM (для корректного открытия в Excel)
        var encoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: true);
        var preamble = encoding.GetPreamble();
        var contentBytes = encoding.GetBytes(sb.ToString());

        var resultBytes = new byte[preamble.Length + contentBytes.Length];
        Buffer.BlockCopy(preamble, 0, resultBytes, 0, preamble.Length);
        Buffer.BlockCopy(contentBytes, 0, resultBytes, preamble.Length, contentBytes.Length);
        return resultBytes;
    }

    private static string Escape(string? s)
    {
        if (string.IsNullOrEmpty(s)) return string.Empty;
        return s.Replace("\"", "\"\"");
    }
}
