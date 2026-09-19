using ClosedXML.Excel;
using HeatBalance.Contracts;
using HeatBalance.Math;
using HeatBalance.ReportService.Models;

namespace HeatBalance.ReportService.Services.Exporters;

public sealed class ExcelReportExporter : IReportExporter
{
    public ReportFormat Format => ReportFormat.Excel;
    public string ContentType => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    public string FileExtension => ".xlsx";

    public byte[] Generate(ReportDataModel model)
    {
        using var workbook = new XLWorkbook();
        var result = model.Result;
        double totalInput = result.TotalInputKJPerHour > 0 ? result.TotalInputKJPerHour : 1;
        var inputParams = model.ParsedInputParameters;

        // =====================================================================
        // ЛИСТ 1: Сводный баланс
        // =====================================================================
        var ws = workbook.Worksheets.Add("Сводный баланс");
        ws.ShowGridLines = true;

        // Заголовок
        ws.Cell("A1").Value = "UrFU HeatBalance — Отчёт по расчёту теплового баланса";
        ws.Cell("A1").Style.Font.Bold = true;
        ws.Cell("A1").Style.Font.FontSize = 14;
        ws.Cell("A1").Style.Font.FontColor = XLColor.FromHtml("#e8590c");

        ws.Cell("A2").Value = $"Тип агрегата: {model.CalculationType.ToDisplayNameRu()}";
        ws.Cell("A2").Style.Font.Bold = true;
        ws.Cell("A2").Style.Font.FontSize = 11;

        // Блок метаданных
        ws.Cell("A4").Value = "Набор данных / Вариант:";
        ws.Cell("B4").Value = model.DatasetName;
        ws.Cell("A5").Value = "Дата расчёта (UTC):";
        ws.Cell("B5").Value = model.ExecutedAt.ToString("yyyy-MM-dd HH:mm:ss");
        ws.Cell("A6").Value = "Комментарий:";
        ws.Cell("B6").Value = model.Comment ?? "—";

        ws.Range("A4:A6").Style.Font.Bold = true;
        ws.Range("A4:B6").Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        ws.Range("A4:B6").Style.Border.OutsideBorderColor = XLColor.LightGray;

        // Таблица основных показателей баланса
        int row = 8;
        ws.Cell(row, 1).Value = "Показатель теплового баланса";
        ws.Cell(row, 2).Value = "Обозначение";
        ws.Cell(row, 3).Value = "Количество тепла, кДж/ч";
        ws.Cell(row, 4).Value = "Доля в балансе, %";

        var headerRange = ws.Range(row, 1, row, 4);
        headerRange.Style.Font.Bold = true;
        headerRange.Style.Fill.BackgroundColor = XLColor.FromHtml("#1e293b");
        headerRange.Style.Font.FontColor = XLColor.White;
        headerRange.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;

        int tableStartRow = row + 1;
        row++;
        AddMetricRow(ws, ref row, "Общий подвод тепла (приход)", "Qприх", result.TotalInputKJPerHour, 1.0, XLColor.FromHtml("#f0fdf4"));
        AddMetricRow(ws, ref row, "Полезно использованное тепло", "Qполезн", result.UsefulHeatKJPerHour, result.UsefulHeatKJPerHour / totalInput, XLColor.FromHtml("#eff6ff"));
        AddMetricRow(ws, ref row, "Суммарные тепловые потери", "Qпотери", result.LossesKJPerHour, result.LossesKJPerHour / totalInput, XLColor.FromHtml("#fef2f2"));
        AddMetricRow(ws, ref row, "Невязка баланса / прочее", "Qнев", result.UnaccountedKJPerHour, result.UnaccountedKJPerHour / totalInput, XLColor.White);

        // Строка КПД
        ws.Cell(row, 1).Value = "Коэффициент полезного действия (КПД)";
        ws.Cell(row, 2).Value = "η";
        ws.Cell(row, 3).Value = result.Efficiency;
        ws.Cell(row, 4).Value = result.Efficiency;

        var kpiRange = ws.Range(row, 1, row, 4);
        kpiRange.Style.Font.Bold = true;
        kpiRange.Style.Fill.BackgroundColor = XLColor.FromHtml("#ffedd5");
        kpiRange.Style.Font.FontColor = XLColor.FromHtml("#9a3412");
        ws.Cell(row, 3).Style.NumberFormat.Format = "0.00%";
        ws.Cell(row, 4).Style.NumberFormat.Format = "0.00%";

        var tableBorder = ws.Range(8, 1, row, 4);
        tableBorder.Style.Border.InsideBorder = XLBorderStyleValues.Thin;
        tableBorder.Style.Border.OutsideBorder = XLBorderStyleValues.Medium;
        tableBorder.Style.Border.InsideBorderColor = XLColor.LightGray;

        // Нативные полосы данных (DataBars) для сводки
        ws.Range(tableStartRow, 4, row - 1, 4).AddConditionalFormat().DataBar(XLColor.FromHtml("#38bdf8"));

        // Блок KPI из Summary
        if (result.Summary != null)
        {
            row += 2;
            ws.Cell(row, 1).Value = "Ключевые технологические показатели агрегата";
            ws.Cell(row, 1).Style.Font.Bold = true;
            ws.Cell(row, 1).Style.Font.FontSize = 11;
            row++;

            var s = result.Summary;
            if (s.Productivity != null && s.Productivity.Value > 0)
                AddKpiRow(ws, ref row, "Производительность по сухому материалу", s.Productivity.Symbol, s.Productivity.Value, s.Productivity.Unit);
            if (s.RemovedMoisture != null && s.RemovedMoisture.Value > 0)
                AddKpiRow(ws, ref row, "Масса испаренной влаги", s.RemovedMoisture.Symbol, s.RemovedMoisture.Value, s.RemovedMoisture.Unit);
            if (s.FuelConsumption != null && s.FuelConsumption.Value > 0)
                AddKpiRow(ws, ref row, "Расход топлива", s.FuelConsumption.Symbol, s.FuelConsumption.Value, s.FuelConsumption.Unit);
            if (s.TotalFuelHeat != null && s.TotalFuelHeat.Value > 0)
                AddKpiRow(ws, ref row, s.TotalFuelHeat.Label, s.TotalFuelHeat.Symbol, s.TotalFuelHeat.Value, s.TotalFuelHeat.Unit);
            if (s.HeatPerKgMoisture != null && s.HeatPerKgMoisture.Value > 0)
                AddKpiRow(ws, ref row, s.HeatPerKgMoisture.Label, s.HeatPerKgMoisture.Symbol, s.HeatPerKgMoisture.Value, s.HeatPerKgMoisture.Unit);
        }

        ws.Columns().AdjustToContents();

        // =====================================================================
        // ЛИСТ 2: Исходные параметры (если есть)
        // =====================================================================
        if (inputParams.Count > 0)
        {
            var wsInputs = workbook.Worksheets.Add("Исходные параметры");
            wsInputs.ShowGridLines = true;

            wsInputs.Cell("A1").Value = "Исходные технологические параметры расчёта";
            wsInputs.Cell("A1").Style.Font.Bold = true;
            wsInputs.Cell("A1").Style.Font.FontSize = 13;
            wsInputs.Cell("A1").Style.Font.FontColor = XLColor.FromHtml("#1e293b");

            int inRow = 3;
            wsInputs.Cell(inRow, 1).Value = "№";
            wsInputs.Cell(inRow, 2).Value = "Категория";
            wsInputs.Cell(inRow, 3).Value = "Параметр";
            wsInputs.Cell(inRow, 4).Value = "Значение";
            wsInputs.Cell(inRow, 5).Value = "Ед. изм.";
            wsInputs.Cell(inRow, 6).Value = "Описание";

            var inHeader = wsInputs.Range(inRow, 1, inRow, 6);
            inHeader.Style.Font.Bold = true;
            inHeader.Style.Fill.BackgroundColor = XLColor.FromHtml("#334155");
            inHeader.Style.Font.FontColor = XLColor.White;

            for (int i = 0; i < inputParams.Count; i++)
            {
                var p = inputParams[i];
                int r = inRow + 1 + i;

                wsInputs.Cell(r, 1).Value = i + 1;
                wsInputs.Cell(r, 2).Value = p.Category;
                wsInputs.Cell(r, 3).Value = p.Name;

                if (double.TryParse(p.Value, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out double numVal))
                {
                    wsInputs.Cell(r, 4).Value = numVal;
                    wsInputs.Cell(r, 4).Style.NumberFormat.Format = "#,##0.###";
                }
                else
                {
                    wsInputs.Cell(r, 4).Value = p.Value;
                }

                wsInputs.Cell(r, 5).Value = p.Unit;
                wsInputs.Cell(r, 6).Value = p.Description ?? string.Empty;

                if (i % 2 == 1)
                {
                    wsInputs.Range(r, 1, r, 6).Style.Fill.BackgroundColor = XLColor.FromHtml("#f8fafc");
                }
            }

            wsInputs.Range(inRow, 1, inRow + inputParams.Count, 6).Style.Border.InsideBorder = XLBorderStyleValues.Thin;
            wsInputs.Range(inRow, 1, inRow + inputParams.Count, 6).Style.Border.OutsideBorder = XLBorderStyleValues.Medium;
            wsInputs.Range(inRow, 1, inRow + inputParams.Count, 6).Style.Border.InsideBorderColor = XLColor.LightGray;
            wsInputs.Columns().AdjustToContents();
        }

        // =====================================================================
        // ЛИСТ 3: Детализированные статьи баланса
        // =====================================================================
        if (result.Components != null && result.Components.Count > 0)
        {
            var wsComp = workbook.Worksheets.Add("Статьи баланса");
            wsComp.ShowGridLines = true;

            wsComp.Cell("A1").Value = "№";
            wsComp.Cell("B1").Value = "Статья теплового баланса";
            wsComp.Cell("C1").Value = "Количество тепла, кДж/ч";
            wsComp.Cell("D1").Value = "Доля в балансе, %";

            var compHeader = wsComp.Range("A1:D1");
            compHeader.Style.Font.Bold = true;
            compHeader.Style.Fill.BackgroundColor = XLColor.FromHtml("#334155");
            compHeader.Style.Font.FontColor = XLColor.White;

            for (int i = 0; i < result.Components.Count; i++)
            {
                var comp = result.Components[i];
                int r = i + 2;

                wsComp.Cell(r, 1).Value = i + 1;
                wsComp.Cell(r, 2).Value = comp.Name;
                wsComp.Cell(r, 3).Value = comp.ValueKJPerHour;
                wsComp.Cell(r, 3).Style.NumberFormat.Format = "#,##0.00";
                wsComp.Cell(r, 4).Value = comp.ValueKJPerHour / totalInput;
                wsComp.Cell(r, 4).Style.NumberFormat.Format = "0.00%";

                if (i % 2 == 1)
                {
                    wsComp.Range(r, 1, r, 4).Style.Fill.BackgroundColor = XLColor.FromHtml("#f8fafc");
                }
            }

            int endCompRow = result.Components.Count + 1;
            wsComp.Range(1, 1, endCompRow, 4).Style.Border.InsideBorder = XLBorderStyleValues.Thin;
            wsComp.Range(1, 1, endCompRow, 4).Style.Border.OutsideBorder = XLBorderStyleValues.Medium;

            // Нативные полосы данных ClosedXML (DataBars) для статей расхода
            wsComp.Range(2, 4, endCompRow, 4).AddConditionalFormat().DataBar(XLColor.FromHtml("#f97316"));
            wsComp.Columns().AdjustToContents();
        }

        // =====================================================================
        // ЛИСТ 4: Горение топлива (для топливных агрегатов)
        // =====================================================================
        if (result.FuelCombustion != null)
        {
            var wsFuel = workbook.Worksheets.Add("Горение топлива");
            wsFuel.ShowGridLines = true;

            wsFuel.Cell("A1").Value = "Параметры горения топлива и объемы газов";
            wsFuel.Cell("A1").Style.Font.Bold = true;
            wsFuel.Cell("A1").Style.Font.FontSize = 13;
            wsFuel.Cell("A1").Style.Font.FontColor = XLColor.FromHtml("#c2410c");

            var fc = result.FuelCombustion;
            int fRow = 3;

            // Таблица стехиометрии
            wsFuel.Cell(fRow, 1).Value = "Параметр горения";
            wsFuel.Cell(fRow, 2).Value = "Значение";
            wsFuel.Cell(fRow, 3).Value = "Ед. изм.";
            wsFuel.Cell(fRow, 4).Value = "Обозначение";

            var fHead = wsFuel.Range(fRow, 1, fRow, 4);
            fHead.Style.Font.Bold = true;
            fHead.Style.Fill.BackgroundColor = XLColor.FromHtml("#475569");
            fHead.Style.Font.FontColor = XLColor.White;

            fRow++;
            AddCombustionRow(wsFuel, ref fRow, fc.OxygenAndAir.OxygenVolume);
            AddCombustionRow(wsFuel, ref fRow, fc.OxygenAndAir.AirVolumeTheoretical);
            AddCombustionRow(wsFuel, ref fRow, fc.OxygenAndAir.AirVolumeActual);
            AddCombustionRow(wsFuel, ref fRow, fc.CombustionHeat.LowerHeatValue);
            AddCombustionRow(wsFuel, ref fRow, fc.CombustionHeat.TheoreticalCombustionTemp);
            AddCombustionRow(wsFuel, ref fRow, fc.CombustionHeat.BalanceCombustionTemp);
            AddCombustionRow(wsFuel, ref fRow, fc.Aerodynamics.ExitTemperature);
            AddCombustionRow(wsFuel, ref fRow, fc.Aerodynamics.FlueGasEnthalpy);

            wsFuel.Range(3, 1, fRow - 1, 4).Style.Border.InsideBorder = XLBorderStyleValues.Thin;
            wsFuel.Range(3, 1, fRow - 1, 4).Style.Border.OutsideBorder = XLBorderStyleValues.Medium;

            // Таблица продуктов сгорания
            fRow += 2;
            wsFuel.Cell(fRow, 1).Value = "Продукты сгорания топлива при α = 1.0 и α = 1.15";
            wsFuel.Cell(fRow, 1).Style.Font.Bold = true;
            wsFuel.Cell(fRow, 1).Style.Font.FontSize = 11;
            fRow++;

            int prodStart = fRow;
            wsFuel.Cell(fRow, 1).Value = "Компонент";
            wsFuel.Cell(fRow, 2).Value = "Объём (α=1), м³";
            wsFuel.Cell(fRow, 3).Value = "Состав (α=1), %";
            wsFuel.Cell(fRow, 4).Value = "Объём (α=1.15), м³";
            wsFuel.Cell(fRow, 5).Value = "Состав (α=1.15), %";

            var prodHead = wsFuel.Range(fRow, 1, fRow, 5);
            prodHead.Style.Font.Bold = true;
            prodHead.Style.Fill.BackgroundColor = XLColor.FromHtml("#334155");
            prodHead.Style.Font.FontColor = XLColor.White;

            fRow++;
            AddGasRow(wsFuel, ref fRow, "Диоксид углерода (CO₂)", fc.CombustionProductsAlpha1.Co2.Value, fc.CompositionAlpha1.Co2.Value, fc.CombustionProductsAlpha115.Co2.Value, fc.CompositionAlpha115.Co2.Value);
            AddGasRow(wsFuel, ref fRow, "Водяной пар (H₂O)", fc.CombustionProductsAlpha1.H2o.Value, fc.CompositionAlpha1.H2o.Value, fc.CombustionProductsAlpha115.H2o.Value, fc.CompositionAlpha115.H2o.Value);
            AddGasRow(wsFuel, ref fRow, "Азот (N₂)", fc.CombustionProductsAlpha1.N2.Value, fc.CompositionAlpha1.N2.Value, fc.CombustionProductsAlpha115.N2.Value, fc.CompositionAlpha115.N2.Value);
            if (fc.CombustionProductsAlpha115.O2excess.Value > 0)
            {
                AddGasRow(wsFuel, ref fRow, "Избыточный кислород (O₂)", 0, 0, fc.CombustionProductsAlpha115.O2excess.Value, fc.CompositionAlpha115.O2excess.Value);
            }
            AddGasRow(wsFuel, ref fRow, "Всего продуктов сгорания", fc.CombustionProductsAlpha1.Total.Value, 100.0, fc.CombustionProductsAlpha115.Total.Value, 100.0, isBold: true);

            wsFuel.Range(prodStart, 1, fRow - 1, 5).Style.Border.InsideBorder = XLBorderStyleValues.Thin;
            wsFuel.Range(prodStart, 1, fRow - 1, 5).Style.Border.OutsideBorder = XLBorderStyleValues.Medium;
            wsFuel.Columns().AdjustToContents();
        }

        // =====================================================================
        // ЛИСТ 5: Диаграммы и графика
        // =====================================================================
        var wsCharts = workbook.Worksheets.Add("Диаграммы");
        wsCharts.ShowGridLines = true;

        wsCharts.Cell("A1").Value = "Структура теплового баланса (данные для графиков)";
        wsCharts.Cell("A1").Style.Font.Bold = true;
        wsCharts.Cell("A1").Style.Font.FontSize = 13;

        wsCharts.Cell("A3").Value = "Статья баланса";
        wsCharts.Cell("B3").Value = "Количество, кДж/ч";
        wsCharts.Cell("C3").Value = "Доля, %";

        var cHead = wsCharts.Range("A3:C3");
        cHead.Style.Font.Bold = true;
        cHead.Style.Fill.BackgroundColor = XLColor.FromHtml("#1e293b");
        cHead.Style.Font.FontColor = XLColor.White;

        int cRow = 4;
        var compList = result.Components != null && result.Components.Count > 0
            ? result.Components
            : new List<HeatBalanceComponent>
            {
                new("Полезная теплота", result.UsefulHeatKJPerHour),
                new("Тепловые потери", result.LossesKJPerHour),
                new("Невязка баланса", result.UnaccountedKJPerHour)
            };

        foreach (var comp in compList)
        {
            wsCharts.Cell(cRow, 1).Value = comp.Name;
            wsCharts.Cell(cRow, 2).Value = comp.ValueKJPerHour;
            wsCharts.Cell(cRow, 2).Style.NumberFormat.Format = "#,##0.00";
            wsCharts.Cell(cRow, 3).Value = comp.ValueKJPerHour / totalInput;
            wsCharts.Cell(cRow, 3).Style.NumberFormat.Format = "0.00%";
            cRow++;
        }

        wsCharts.Range(3, 1, cRow - 1, 3).Style.Border.InsideBorder = XLBorderStyleValues.Thin;
        wsCharts.Range(3, 1, cRow - 1, 3).Style.Border.OutsideBorder = XLBorderStyleValues.Medium;
        wsCharts.Range(4, 3, cRow - 1, 3).AddConditionalFormat().DataBar(XLColor.FromHtml("#e8590c"));

        // Вставка изображения диаграммы Санкея при наличии в запросе
        if (model.ChartImages != null && model.ChartImages.TryGetValue("sankey", out var sankeyBase64) && !string.IsNullOrWhiteSpace(sankeyBase64))
        {
            try
            {
                var cleanBase64 = sankeyBase64.Contains(',') ? sankeyBase64.Split(',')[1] : sankeyBase64;
                var imgBytes = Convert.FromBase64String(cleanBase64);
                using var imgStream = new MemoryStream(imgBytes);
                wsCharts.AddPicture(imgStream, "SankeyDiagram").MoveTo(wsCharts.Cell("E3"));
            }
            catch
            {
                // Не критично, если изображение не удалось декодировать
            }
        }

        wsCharts.Columns().AdjustToContents();

        using var ms = new MemoryStream();
        workbook.SaveAs(ms);
        return ms.ToArray();
    }

    private static void AddMetricRow(IXLWorksheet ws, ref int row, string name, string code, double value, double percent, XLColor bgColor)
    {
        ws.Cell(row, 1).Value = name;
        ws.Cell(row, 2).Value = code;
        ws.Cell(row, 3).Value = value;
        ws.Cell(row, 3).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(row, 4).Value = percent;
        ws.Cell(row, 4).Style.NumberFormat.Format = "0.00%";

        var r = ws.Range(row, 1, row, 4);
        r.Style.Fill.BackgroundColor = bgColor;
        row++;
    }

    private static void AddKpiRow(IXLWorksheet ws, ref int row, string name, string symbol, double value, string unit)
    {
        ws.Cell(row, 1).Value = name;
        ws.Cell(row, 2).Value = symbol;
        ws.Cell(row, 3).Value = value;
        ws.Cell(row, 3).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(row, 4).Value = unit;
        ws.Range(row, 1, row, 4).Style.Fill.BackgroundColor = XLColor.FromHtml("#f8fafc");
        row++;
    }

    private static void AddCombustionRow(IXLWorksheet ws, ref int row, CombustionParameter p)
    {
        if (p == null || string.IsNullOrWhiteSpace(p.Label)) return;
        ws.Cell(row, 1).Value = p.Label;
        ws.Cell(row, 2).Value = p.Value;
        ws.Cell(row, 2).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(row, 3).Value = p.Unit;
        ws.Cell(row, 4).Value = p.Symbol;
        row++;
    }

    private static void AddGasRow(IXLWorksheet ws, ref int row, string name, double v1, double c1, double v115, double c115, bool isBold = false)
    {
        ws.Cell(row, 1).Value = name;
        ws.Cell(row, 2).Value = v1 > 0 ? v1 : string.Empty;
        if (v1 > 0) ws.Cell(row, 2).Style.NumberFormat.Format = "0.000";

        ws.Cell(row, 3).Value = c1 > 0 ? c1 / 100.0 : string.Empty;
        if (c1 > 0) ws.Cell(row, 3).Style.NumberFormat.Format = "0.00%";

        ws.Cell(row, 4).Value = v115 > 0 ? v115 : string.Empty;
        if (v115 > 0) ws.Cell(row, 4).Style.NumberFormat.Format = "0.000";

        ws.Cell(row, 5).Value = c115 > 0 ? c115 / 100.0 : string.Empty;
        if (c115 > 0) ws.Cell(row, 5).Style.NumberFormat.Format = "0.00%";

        if (isBold)
        {
            ws.Range(row, 1, row, 5).Style.Font.Bold = true;
            ws.Range(row, 1, row, 5).Style.Fill.BackgroundColor = XLColor.FromHtml("#f1f5f9");
        }

        row++;
    }
}
