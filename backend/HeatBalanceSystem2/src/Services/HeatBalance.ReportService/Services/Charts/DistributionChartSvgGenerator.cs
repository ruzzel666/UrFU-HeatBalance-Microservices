using System.Security;
using System.Text;
using HeatBalance.Math;

namespace HeatBalance.ReportService.Services.Charts;

/// <summary>
/// Генератор горизонтальной столбчатой векторной диаграммы распределения статей теплового баланса (SVG).
/// </summary>
public static class DistributionChartSvgGenerator
{
    private static readonly string[] Palette =
    {
        "#e8590c", "#fa8c16", "#faad14", "#13c2c2", "#1890ff", "#722ed1", "#eb2f96", "#2f54eb"
    };

    public static string Generate(
        List<HeatBalanceItem>? items,
        double totalInputKJPerHour,
        int width = 760)
    {
        var validItems = (items ?? new List<HeatBalanceItem>())
            .Where(i => i.Value > 0)
            .ToList();

        if (validItems.Count == 0) return string.Empty;

        double maxVal = validItems.Max(i => i.Value);
        if (maxVal <= 0) return string.Empty;

        const int topPadding = 30;
        const int bottomPadding = 16;
        const int rowHeight = 28;
        int height = topPadding + bottomPadding + (validItems.Count * rowHeight);

        const int labelWidth = 240;
        const int valueWidth = 140;
        int barTrackWidth = width - labelWidth - valueWidth - 40;

        var sb = new StringBuilder();
        sb.Append(FormattableString.Invariant($"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%">"""));

        // Background
        sb.Append(FormattableString.Invariant($"""<rect width="{width}" height="{height}" rx="8" fill="#f8f9fa" stroke="#e9ecef" stroke-width="1" />"""));

        // Header Title
        sb.Append("""
            <text x="20" y="20" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="12" font-weight="bold" fill="#212529">Распределение статей теплового баланса (структура расхода)</text>
        """);

        for (int i = 0; i < validItems.Count; i++)
        {
            var item = validItems[i];
            int y = topPadding + (i * rowHeight);
            int barY = y + 4;
            double barWidth = (item.Value / maxVal) * barTrackWidth;
            double pct = totalInputKJPerHour > 0 ? (item.Value / totalInputKJPerHour) * 100.0 : item.Percent;
            var color = Palette[i % Palette.Length];
            string cleanName = item.Label.Split('(')[0].Trim();

            // Label
            sb.Append(FormattableString.Invariant($"""
                <circle cx="26" cy="{y + 11}" r="4" fill="{color}" />
                <text x="36" y="{y + 15}" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="10" font-weight="500" fill="#495057">{SecurityElement.Escape(cleanName)}</text>
            """));

            // Track & Fill
            sb.Append(FormattableString.Invariant($"""
                <rect x="{labelWidth}" y="{barY}" width="{barTrackWidth}" height="14" rx="4" fill="#e9ecef" />
                <rect x="{labelWidth}" y="{barY}" width="{barWidth:F1}" height="14" rx="4" fill="{color}" />
            """));

            // Value text
            sb.Append(FormattableString.Invariant($"""
                <text x="{labelWidth + barTrackWidth + 12}" y="{y + 15}" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="10" font-weight="600" fill="#343a40">{item.Value:N0} кДж/ч ({pct:F1}%)</text>
            """));
        }

        sb.Append("</svg>");
        return sb.ToString();
    }
}
