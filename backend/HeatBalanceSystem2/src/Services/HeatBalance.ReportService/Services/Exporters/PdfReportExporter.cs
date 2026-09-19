using HeatBalance.Contracts;
using HeatBalance.ReportService.Models;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace HeatBalance.ReportService.Services.Exporters;

public sealed class PdfReportExporter : IReportExporter
{
    public ReportFormat Format => ReportFormat.Pdf;
    public string ContentType => "application/pdf";
    public string FileExtension => ".pdf";

    public byte[] Generate(ReportDataModel model)
    {
        QuestPDF.Settings.License = LicenseType.Community;

        var result = model.Result;
        var totalInput = result.TotalInputKJPerHour > 0 ? result.TotalInputKJPerHour : 1;

        var doc = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(2, Unit.Centimetre);
                page.DefaultTextStyle(x => x.FontSize(10));

                // Шапка документа
                page.Header().Column(col =>
                {
                    col.Item().Row(r =>
                    {
                        r.RelativeItem().Column(c =>
                        {
                            c.Item().Text("UrFU HeatBalance").Bold().FontSize(18).FontColor(Colors.Orange.Darken2);
                            c.Item().Text("Отчёт по расчёту теплового баланса агрегата").SemiBold().FontSize(13);
                            c.Item().Text(model.CalculationType.ToDisplayNameRu()).FontSize(11).FontColor(Colors.Grey.Darken2);
                        });
                    });
                    col.Item().PaddingTop(8).LineHorizontal(1).LineColor(Colors.Orange.Darken1);
                });

                // Основное содержимое
                page.Content().Column(col =>
                {
                    col.Spacing(12);

                    // Карточка метаданных
                    col.Item().PaddingTop(8).Border(1).BorderColor(Colors.Grey.Lighten2).Background(Colors.Grey.Lighten4).Padding(10).Column(meta =>
                    {
                        meta.Spacing(4);
                        meta.Item().Text(t =>
                        {
                            t.Span("Набор данных / Вариант: ").SemiBold();
                            t.Span(model.DatasetName);
                        });

                        if (!string.IsNullOrWhiteSpace(model.Comment))
                        {
                            meta.Item().Text(t =>
                            {
                                t.Span("Комментарий: ").SemiBold();
                                t.Span(model.Comment);
                            });
                        }

                        meta.Item().Text(t =>
                        {
                            t.Span("Дата и время расчёта: ").SemiBold();
                            t.Span($"{model.ExecutedAt:yyyy-MM-dd HH:mm:ss} UTC");
                        });

                        if (!string.IsNullOrWhiteSpace(model.OwnerId))
                        {
                            meta.Item().Text(t =>
                            {
                                t.Span("Идентификатор пользователя: ").SemiBold();
                                t.Span(model.OwnerId);
                            });
                        }
                    });

                    // Сводная таблица основных показателей баланса
                    col.Item().Text("1. Сводные показатели теплового баланса").Bold().FontSize(12).FontColor(Colors.BlueGrey.Darken3);
                    col.Item().Table(t =>
                    {
                        t.ColumnsDefinition(c =>
                        {
                            c.RelativeColumn(3);
                            c.RelativeColumn(2);
                            c.RelativeColumn(1);
                        });

                        // Заголовок таблицы
                        t.Header(h =>
                        {
                            h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(4).Text("Статья баланса").SemiBold();
                            h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(4).AlignRight().Text("Количество тепла, кДж/ч").SemiBold();
                            h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(4).AlignRight().Text("Доля, %").SemiBold();
                        });

                        AddMetricRow(t, "Общий подвод энергии (Q приход)", result.TotalInputKJPerHour, 100.0);
                        AddMetricRow(t, "Полезная теплота (Q полезное)", result.UsefulHeatKJPerHour, (result.UsefulHeatKJPerHour / totalInput) * 100);
                        AddMetricRow(t, "Тепловые потери (Q потери)", result.LossesKJPerHour, (result.LossesKJPerHour / totalInput) * 100);
                        AddMetricRow(t, "Невязка / неучтённые статьи", result.UnaccountedKJPerHour, (result.UnaccountedKJPerHour / totalInput) * 100);

                        // Строка КПД
                        t.Cell().ColumnSpan(3).Background(Colors.Orange.Lighten5).Padding(6).Row(r =>
                        {
                            r.RelativeItem().Text("Коэффициент полезного действия (КПД):").Bold().FontColor(Colors.Orange.Darken3);
                            r.ConstantItem(100).AlignRight().Text($"{(result.Efficiency * 100):F2}%").Bold().FontColor(Colors.Orange.Darken3);
                        });
                    });

                    // Детализация по компонентам баланса (если есть)
                    if (result.Components != null && result.Components.Count > 0)
                    {
                        col.Item().Text("2. Детализированные статьи прихода и расхода тепла").Bold().FontSize(12).FontColor(Colors.BlueGrey.Darken3);
                        col.Item().Table(t =>
                        {
                            t.ColumnsDefinition(c =>
                            {
                                c.ConstantColumn(30);
                                c.RelativeColumn(4);
                                c.RelativeColumn(2);
                                c.RelativeColumn(1);
                            });

                            t.Header(h =>
                            {
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(4).Text("№").SemiBold();
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(4).Text("Наименование статьи").SemiBold();
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(4).AlignRight().Text("кДж/ч").SemiBold();
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(4).AlignRight().Text("%").SemiBold();
                            });

                            for (int i = 0; i < result.Components.Count; i++)
                            {
                                var comp = result.Components[i];
                                var bg = i % 2 == 0 ? Colors.White : Colors.Grey.Lighten5;
                                var compPercent = (comp.ValueKJPerHour / totalInput) * 100;

                                t.Cell().Background(bg).Padding(3).Text((i + 1).ToString());
                                t.Cell().Background(bg).Padding(3).Text(comp.Name);
                                t.Cell().Background(bg).Padding(3).AlignRight().Text($"{comp.ValueKJPerHour:F1}");
                                t.Cell().Background(bg).Padding(3).AlignRight().Text($"{compPercent:F2}%");
                            }
                        });
                    }

                    // Примечания
                    if (!string.IsNullOrWhiteSpace(result.Notes))
                    {
                        col.Item().Border(1).BorderColor(Colors.Red.Lighten3).Background(Colors.Red.Lighten5).Padding(8).Column(note =>
                        {
                            note.Item().Text("Технологические примечания:").Bold().FontColor(Colors.Red.Darken2);
                            note.Item().Text(result.Notes).FontSize(9).FontColor(Colors.Red.Darken3);
                        });
                    }
                });

                // Подвал документа
                page.Footer().Column(col =>
                {
                    col.Item().LineHorizontal(0.5f).LineColor(Colors.Grey.Lighten2);
                    col.Item().PaddingTop(4).Row(r =>
                    {
                        r.RelativeItem().Text("Программный комплекс теплотехнических расчётов «UrFU HeatBalance»").FontSize(8).FontColor(Colors.Grey.Darken1);
                        r.RelativeItem().AlignRight().Text(x =>
                        {
                            x.Span("Страница ");
                            x.CurrentPageNumber();
                            x.Span(" из ");
                            x.TotalPages();
                        });
                    });
                });
            });
        });

        return doc.GeneratePdf();
    }

    private static void AddMetricRow(TableDescriptor t, string label, double value, double percent)
    {
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4).Text(label);
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4).AlignRight().Text($"{value:N2}");
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4).AlignRight().Text($"{percent:F2}%");
    }
}
