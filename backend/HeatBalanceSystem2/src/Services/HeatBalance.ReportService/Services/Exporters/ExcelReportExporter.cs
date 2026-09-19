using ClosedXML.Excel;
using HeatBalance.Contracts;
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

        // Лист 1: Сводный баланс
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

        // Лист 2: Детализированные статьи баланса (если есть)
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

            wsComp.Range(1, 1, result.Components.Count + 1, 4).Style.Border.InsideBorder = XLBorderStyleValues.Thin;
            wsComp.Range(1, 1, result.Components.Count + 1, 4).Style.Border.OutsideBorder = XLBorderStyleValues.Medium;
            wsComp.Columns().AdjustToContents();
        }

        // Автоширина колонок сводного листа
        ws.Columns().AdjustToContents();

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
}
