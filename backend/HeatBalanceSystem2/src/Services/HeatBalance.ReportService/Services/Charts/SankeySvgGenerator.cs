using System.Globalization;
using System.Security;
using System.Text;
using HeatBalance.Math;

namespace HeatBalance.ReportService.Services.Charts;

/// <summary>
/// Генератор векторной диаграммы Санкея (Sankey Flow Diagram) в формате SVG
/// для визуализации распределения располагаемого тепла по статьям расхода и потерь.
/// Все числовые координаты и атрибуты SVG форматируются строго через InvariantCulture.
/// </summary>
public static class SankeySvgGenerator
{
    public static readonly string[] Palette =
    {
        "#e8590c", // Q1 Нагрев материала
        "#fa8c16", // Q2 Испарение влаги
        "#faad14", // Q3 Потери стенками
        "#13c2c2", // Q4 Унос с газами / вентиляция
        "#1890ff", // Q5 Потери транспортом
        "#722ed1", // Q6 Аккумуляция
        "#eb2f96", // Q7 Невязка
        "#2f54eb"  // Q8 Прочие
    };

    /// <summary>
    /// Генерация чисто векторных лент и узлов диаграммы Санкея (без текстовых элементов),
    /// оптимизированная для внедрения в QuestPDF в сочетании с нативной типографикой.
    /// </summary>
    public static string GenerateFlowsOnlySvg(
        List<HeatBalanceItem>? items,
        double totalVal,
        int width = 340,
        int height = 180)
    {
        var validItems = (items ?? new List<HeatBalanceItem>())
            .Where(i => i.Value > 0)
            .ToList();

        if (validItems.Count == 0 || totalVal <= 0) return string.Empty;

        double totalSum = validItems.Sum(i => i.Value);
        if (totalSum <= 0) totalSum = totalVal;

        const double topPadding = 12.0;
        const double bottomPadding = 12.0;
        const double leftX = 8.0;
        const double leftWidth = 14.0;
        double rightX = width - 20.0;
        const double rightWidth = 12.0;
        double usableHeight = height - topPadding - bottomPadding;

        var sb = new StringBuilder();
        sb.Append(FormattableString.Invariant($"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%">"""));
        sb.Append("<defs>");

        // Градиенты для лент
        for (int i = 0; i < validItems.Count; i++)
        {
            var color = Palette[i % Palette.Length];
            sb.Append(FormattableString.Invariant($"""
                <linearGradient id="flow-only-grad-{i}" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="{color}" stop-opacity="0.8" />
                  <stop offset="100%" stop-color="{color}" stop-opacity="0.45" />
                </linearGradient>
            """));
        }

        // Градиент источника
        sb.Append("""
            <linearGradient id="source-only-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#1890ff" />
              <stop offset="100%" stop-color="#e8590c" />
            </linearGradient>
        """);
        sb.Append("</defs>");

        // Сегменты источника (слева)
        var leftSegments = new List<(double yStart, double yEnd, double h)>();
        double curYLeft = topPadding;
        foreach (var item in validItems)
        {
            double h = (item.Value / totalSum) * usableHeight;
            leftSegments.Add((curYLeft, curYLeft + h, h));
            curYLeft += h;
        }

        // Сегменты потребителей (справа с отступами)
        const double gap = 8.0;
        double totalGaps = (validItems.Count - 1) * gap;
        double usableHeightRight = System.Math.Max(usableHeight - totalGaps, 30.0);

        var rightInitial = new List<(double yStart, double yEnd, double h)>();
        double curYRight = topPadding;
        foreach (var item in validItems)
        {
            double h = System.Math.Max((item.Value / totalSum) * usableHeightRight, 6.0);
            rightInitial.Add((curYRight, curYRight + h, h));
            curYRight += h + gap;
        }

        double maxRightY = rightInitial.Last().yEnd;
        double scaleY = maxRightY > (height - bottomPadding)
            ? usableHeight / (maxRightY - topPadding)
            : 1.0;

        var rightSegments = new List<(double yStart, double yEnd, double h)>();
        double curScaledY = topPadding;
        foreach (var seg in rightInitial)
        {
            double scaledH = seg.h * scaleY;
            rightSegments.Add((curScaledY, curScaledY + scaledH, scaledH));
            curScaledY += scaledH + gap * scaleY;
        }

        // Отрисовка лент потоков (Кубические кривые Безье)
        for (int i = 0; i < validItems.Count; i++)
        {
            var l = leftSegments[i];
            var r = rightSegments[i];
            double c1x = leftX + leftWidth + (rightX - (leftX + leftWidth)) * 0.45;
            double c2x = rightX - (rightX - (leftX + leftWidth)) * 0.45;

            string path = string.Create(
                CultureInfo.InvariantCulture,
                $"M {leftX + leftWidth:F1} {l.yStart:F1} C {c1x:F1} {l.yStart:F1}, {c2x:F1} {r.yStart:F1}, {rightX:F1} {r.yStart:F1} L {rightX:F1} {r.yEnd:F1} C {c2x:F1} {r.yEnd:F1}, {c1x:F1} {l.yEnd:F1}, {leftX + leftWidth:F1} {l.yEnd:F1} Z");

            sb.Append(FormattableString.Invariant($"""<path d="{path}" fill="url(#flow-only-grad-{i})" stroke="{Palette[i % Palette.Length]}" stroke-width="0.5" stroke-opacity="0.5" />"""));
        }

        // Узел источника (слева)
        sb.Append(FormattableString.Invariant($"""<rect x="{leftX:F1}" y="{topPadding:F1}" width="{leftWidth:F1}" height="{usableHeight:F1}" rx="3" fill="url(#source-only-grad)" />"""));

        // Узлы приемников (справа)
        for (int i = 0; i < validItems.Count; i++)
        {
            var r = rightSegments[i];
            var color = Palette[i % Palette.Length];
            sb.Append(FormattableString.Invariant($"""<rect x="{rightX:F1}" y="{r.yStart:F1}" width="{rightWidth:F1}" height="{r.h:F1}" rx="2" fill="{color}" />"""));
        }

        sb.Append("</svg>");
        return sb.ToString();
    }

    /// <summary>
    /// Полная автономная векторная диаграмма Санкея в формате SVG с заголовком и подписями.
    /// </summary>
    public static string Generate(
        List<HeatBalanceItem>? items,
        CombustionParameter? totalHeat,
        double fallbackTotalInput = 0,
        int width = 760,
        int height = 330)
    {
        var validItems = (items ?? new List<HeatBalanceItem>())
            .Where(i => i.Value > 0)
            .ToList();

        double totalVal = totalHeat != null && totalHeat.Value > 0
            ? totalHeat.Value
            : fallbackTotalInput;

        if (validItems.Count == 0)
        {
            if (totalVal <= 0) return string.Empty;
            validItems = new List<HeatBalanceItem>
            {
                new("Q_single", "Полезная теплота", totalVal * 0.7, 70),
                new("Q_loss", "Тепловые потери", totalVal * 0.3, 30)
            };
        }

        double totalSum = validItems.Sum(i => i.Value);
        if (totalSum <= 0) return string.Empty;

        var sb = new StringBuilder();
        const double topPadding = 32.0;
        const double bottomPadding = 32.0;
        const double leftX = 180.0;
        const double leftWidth = 20.0;
        const double rightX = 520.0;
        const double rightWidth = 14.0;
        double usableHeight = height - topPadding - bottomPadding;

        sb.Append(FormattableString.Invariant($"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%" height="100%">"""));
        sb.Append("<defs>");

        for (int i = 0; i < validItems.Count; i++)
        {
            var color = Palette[i % Palette.Length];
            sb.Append(FormattableString.Invariant($"""
                <linearGradient id="flow-grad-{i}" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="{color}" stop-opacity="0.75" />
                  <stop offset="100%" stop-color="{color}" stop-opacity="0.35" />
                </linearGradient>
            """));
        }

        sb.Append("""
            <linearGradient id="source-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#1890ff" />
              <stop offset="100%" stop-color="#e8590c" />
            </linearGradient>
        """);
        sb.Append("</defs>");

        sb.Append(FormattableString.Invariant($"""<rect width="{width}" height="{height}" rx="8" fill="#f8f9fa" stroke="#e9ecef" stroke-width="1" />"""));

        var leftSegments = new List<(double yStart, double yEnd, double h)>();
        double curYLeft = topPadding;
        foreach (var item in validItems)
        {
            double h = (item.Value / totalSum) * usableHeight;
            leftSegments.Add((curYLeft, curYLeft + h, h));
            curYLeft += h;
        }

        const double gap = 12.0;
        double totalGaps = (validItems.Count - 1) * gap;
        double usableHeightRight = System.Math.Max(usableHeight - totalGaps, 40.0);

        var rightInitial = new List<(double yStart, double yEnd, double h)>();
        double curYRight = topPadding;
        foreach (var item in validItems)
        {
            double h = System.Math.Max((item.Value / totalSum) * usableHeightRight, 8.0);
            rightInitial.Add((curYRight, curYRight + h, h));
            curYRight += h + gap;
        }

        double maxRightY = rightInitial.Last().yEnd;
        double scaleY = maxRightY > (height - bottomPadding)
            ? usableHeight / (maxRightY - topPadding)
            : 1.0;

        var rightSegments = new List<(double yStart, double yEnd, double h)>();
        double curScaledY = topPadding;
        foreach (var seg in rightInitial)
        {
            double scaledH = seg.h * scaleY;
            rightSegments.Add((curScaledY, curScaledY + scaledH, scaledH));
            curScaledY += scaledH + gap * scaleY;
        }

        for (int i = 0; i < validItems.Count; i++)
        {
            var l = leftSegments[i];
            var r = rightSegments[i];
            double c1x = leftX + leftWidth + 90.0;
            double c2x = rightX - 90.0;

            string path = string.Create(
                CultureInfo.InvariantCulture,
                $"M {leftX + leftWidth:F1} {l.yStart:F1} C {c1x:F1} {l.yStart:F1}, {c2x:F1} {r.yStart:F1}, {rightX:F1} {r.yStart:F1} L {rightX:F1} {r.yEnd:F1} C {c2x:F1} {r.yEnd:F1}, {c1x:F1} {l.yEnd:F1}, {leftX + leftWidth:F1} {l.yEnd:F1} Z");

            sb.Append(FormattableString.Invariant($"""<path d="{path}" fill="url(#flow-grad-{i})" stroke="{Palette[i % Palette.Length]}" stroke-width="0.5" stroke-opacity="0.5" />"""));
        }

        sb.Append(FormattableString.Invariant($"""<rect x="{leftX:F1}" y="{topPadding:F1}" width="{leftWidth:F1}" height="{usableHeight:F1}" rx="4" fill="url(#source-grad)" />"""));

        string srcLabel = totalHeat != null && !string.IsNullOrWhiteSpace(totalHeat.Label)
            ? totalHeat.Label
            : "Располагаемая теплота (Qприх)";
        string srcValText = FormattableString.Invariant($"{totalVal:N0} кДж/ч");

        double midSourceY = topPadding + usableHeight / 2.0;
        sb.Append(FormattableString.Invariant($"""
            <text x="{leftX - 10:F1}" y="{midSourceY - 8:F1}" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="11" font-weight="bold" fill="#343a40" text-anchor="end">{SecurityElement.Escape(srcLabel)}</text>
            <text x="{leftX - 10:F1}" y="{midSourceY + 8:F1}" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="11" font-weight="600" fill="#e8590c" text-anchor="end">{srcValText}</text>
            <text x="{leftX - 10:F1}" y="{midSourceY + 22:F1}" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="9" fill="#868e96" text-anchor="end">100.0%</text>
        """));

        for (int i = 0; i < validItems.Count; i++)
        {
            var item = validItems[i];
            var r = rightSegments[i];
            var color = Palette[i % Palette.Length];

            sb.Append(FormattableString.Invariant($"""<rect x="{rightX:F1}" y="{r.yStart:F1}" width="{rightWidth:F1}" height="{r.h:F1}" rx="3" fill="{color}" />"""));

            double textY = r.yStart + r.h / 2.0;
            double pct = totalVal > 0 ? (item.Value / totalVal) * 100.0 : (item.Value / totalSum) * 100.0;
            string cleanName = item.Label.Split('(')[0].Trim();
            string labelText = FormattableString.Invariant($"{cleanName}: {item.Value:N0} кДж/ч ({pct:F1}%)");

            sb.Append(FormattableString.Invariant($"""
                <text x="{rightX + rightWidth + 10:F1}" y="{textY + 4:F1}" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="10" font-weight="500" fill="#495057">{SecurityElement.Escape(labelText)}</text>
            """));
        }

        sb.Append("""
            <text x="20" y="20" font-family="Segoe UI, Roboto, Arial, sans-serif" font-size="12" font-weight="bold" fill="#212529">Диаграмма Санкея: Потоки тепловой энергии агрегата</text>
        """);

        sb.Append("</svg>");
        return sb.ToString();
    }
}
