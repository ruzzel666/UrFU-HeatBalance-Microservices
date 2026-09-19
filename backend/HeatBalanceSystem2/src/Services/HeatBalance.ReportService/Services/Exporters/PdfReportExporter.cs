using System.Globalization;
using HeatBalance.Contracts;
using HeatBalance.Math;
using HeatBalance.ReportService.Models;
using HeatBalance.ReportService.Services.Charts;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace HeatBalance.ReportService.Services.Exporters;

public sealed class PdfReportExporter : IReportExporter
{
    private static readonly CultureInfo RuCulture = new("ru-RU");

    public ReportFormat Format => ReportFormat.Pdf;
    public string ContentType => "application/pdf";
    public string FileExtension => ".pdf";

    public byte[] Generate(ReportDataModel model)
    {
        QuestPDF.Settings.License = LicenseType.Community;

        var result = model.Result;
        var totalInput = result.TotalInputKJPerHour > 0 ? result.TotalInputKJPerHour : 1;
        var inputParams = model.ParsedInputParameters;

        // Нормализация элементов для графиков
        var chartItems = result.HeatBalanceNoRecirculation?.Items != null && result.HeatBalanceNoRecirculation.Items.Count > 0
            ? result.HeatBalanceNoRecirculation.Items
            : result.Components?.Select((c, idx) => new HeatBalanceItem(
                $"comp_{idx}",
                c.Name,
                c.ValueKJPerHour,
                totalInput > 0 ? (c.ValueKJPerHour / totalInput) * 100.0 : 0)).ToList() ?? new List<HeatBalanceItem>();

        var doc = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(1.5f, Unit.Centimetre);
                page.DefaultTextStyle(x => x.FontSize(9.5f).FontColor(Colors.Grey.Darken4));

                // Шапка документа
                page.Header().Column(col =>
                {
                    col.Item().Row(r =>
                    {
                        r.RelativeItem().Column(c =>
                        {
                            c.Item().Text("UrFU HeatBalance").Bold().FontSize(17).FontColor(Colors.Orange.Darken2);
                            c.Item().Text("Отчёт по расчёту теплового баланса агрегата").SemiBold().FontSize(12);
                            c.Item().Text(model.CalculationType.ToDisplayNameRu()).FontSize(10).FontColor(Colors.Grey.Darken2);
                        });
                    });
                    col.Item().PaddingTop(6).LineHorizontal(1).LineColor(Colors.Orange.Darken1);
                });

                // Основное содержимое
                page.Content().Column(col =>
                {
                    col.Spacing(10);

                    // 0. Карточка метаданных
                    col.Item().PaddingTop(6).Border(1).BorderColor(Colors.Grey.Lighten2).Background(Colors.Grey.Lighten4).Padding(8).Column(meta =>
                    {
                        meta.Spacing(3);
                        meta.Item().Row(r =>
                        {
                            r.RelativeItem().Text(t =>
                            {
                                t.Span("Вариант / Набор данных: ").SemiBold();
                                t.Span(model.DatasetName);
                            });
                            r.ConstantItem(180).AlignRight().Text(t =>
                            {
                                t.Span("Дата расчёта: ").SemiBold();
                                t.Span($"{model.ExecutedAt:yyyy-MM-dd HH:mm:ss} UTC");
                            });
                        });

                        if (!string.IsNullOrWhiteSpace(model.Comment))
                        {
                            meta.Item().Text(t =>
                            {
                                t.Span("Комментарий: ").SemiBold();
                                t.Span(model.Comment);
                            });
                        }

                        if (!string.IsNullOrWhiteSpace(model.OwnerId))
                        {
                            meta.Item().Text(t =>
                            {
                                t.Span("Идентификатор пользователя: ").SemiBold();
                                t.Span(model.OwnerId);
                            });
                        }
                    });

                    // 1. Исходные данные (если есть)
                    if (inputParams.Count > 0)
                    {
                        col.Item().Text("1. Исходные технологические параметры расчёта").Bold().FontSize(11).FontColor(Colors.BlueGrey.Darken3);
                        col.Item().Table(t =>
                        {
                            t.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn(2); // Категория
                                c.RelativeColumn(4); // Параметр
                                c.RelativeColumn(2); // Значение
                                c.RelativeColumn(2); // Ед. изм.
                            });

                            t.Header(h =>
                            {
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).Text("Категория").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).Text("Параметр").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).AlignRight().Text("Значение").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).AlignCenter().Text("Ед. изм.").SemiBold().FontSize(9);
                            });

                            for (int i = 0; i < inputParams.Count; i++)
                            {
                                var p = inputParams[i];
                                var bg = i % 2 == 0 ? Colors.White : Colors.Grey.Lighten5;

                                t.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).Text(p.Category).FontSize(8.5f);
                                t.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).Text(p.Name).FontSize(8.5f);
                                t.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).AlignRight().Text(p.Value).SemiBold().FontSize(8.5f);
                                t.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).AlignCenter().Text(p.Unit).FontSize(8.5f);
                            }
                        });
                    }

                    // 2. Сводные показатели теплового баланса
                    col.Item().Text("2. Сводные показатели теплового баланса").Bold().FontSize(11).FontColor(Colors.BlueGrey.Darken3);
                    col.Item().Table(t =>
                    {
                        t.ColumnsDefinition(c =>
                        {
                            c.RelativeColumn(3);
                            c.RelativeColumn(2);
                            c.RelativeColumn(1);
                        });

                        t.Header(h =>
                        {
                            h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(4).Text("Статья баланса").SemiBold().FontSize(9);
                            h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(4).AlignRight().Text("Теплота, кДж/ч").SemiBold().FontSize(9);
                            h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(4).AlignRight().Text("Доля, %").SemiBold().FontSize(9);
                        });

                        AddMetricRow(t, "Общий подвод энергии (Q приход)", result.TotalInputKJPerHour, 100.0);
                        AddMetricRow(t, "Полезная теплота (Q полезное)", result.UsefulHeatKJPerHour, (result.UsefulHeatKJPerHour / totalInput) * 100);
                        AddMetricRow(t, "Тепловые потери (Q потери)", result.LossesKJPerHour, (result.LossesKJPerHour / totalInput) * 100);
                        AddMetricRow(t, "Невязка / неучтённые статьи", result.UnaccountedKJPerHour, (result.UnaccountedKJPerHour / totalInput) * 100);

                        t.Cell().ColumnSpan(3).Background(Colors.Orange.Lighten5).Padding(5).Row(r =>
                        {
                            r.RelativeItem().Text("Коэффициент полезного действия (КПД η):").Bold().FontColor(Colors.Orange.Darken3);
                            r.ConstantItem(100).AlignRight().Text($"{(result.Efficiency * 100):F2}%").Bold().FontColor(Colors.Orange.Darken3);
                        });
                    });

                    // 2.1. Дополнительные технологические KPI из Summary
                    if (result.Summary != null)
                    {
                        var s = result.Summary;
                        col.Item().Border(1).BorderColor(Colors.BlueGrey.Lighten3).Background(Colors.BlueGrey.Lighten5).Padding(6).Row(r =>
                        {
                            r.Spacing(12);
                            if (s.Productivity != null && s.Productivity.Value > 0)
                            {
                                r.RelativeItem().Column(c =>
                                {
                                    c.Item().Text("Производительность").FontSize(8).FontColor(Colors.Grey.Darken1);
                                    c.Item().Text($"{s.Productivity.Value:N1} {s.Productivity.Unit}").Bold().FontSize(10);
                                });
                            }

                            if (s.RemovedMoisture != null && s.RemovedMoisture.Value > 0)
                            {
                                r.RelativeItem().Column(c =>
                                {
                                    c.Item().Text("Испаренная влага").FontSize(8).FontColor(Colors.Grey.Darken1);
                                    c.Item().Text($"{s.RemovedMoisture.Value:N1} {s.RemovedMoisture.Unit}").Bold().FontSize(10);
                                });
                            }

                            if (s.FuelConsumption != null && s.FuelConsumption.Value > 0)
                            {
                                r.RelativeItem().Column(c =>
                                {
                                    c.Item().Text("Расход топлива").FontSize(8).FontColor(Colors.Grey.Darken1);
                                    c.Item().Text($"{s.FuelConsumption.Value:N2} {s.FuelConsumption.Unit}").Bold().FontSize(10);
                                });
                            }

                            if (s.HeatPerKgMoisture != null && s.HeatPerKgMoisture.Value > 0)
                            {
                                r.RelativeItem().Column(c =>
                                {
                                    c.Item().Text(s.HeatPerKgMoisture.Label).FontSize(8).FontColor(Colors.Grey.Darken1);
                                    c.Item().Text($"{s.HeatPerKgMoisture.Value:N2} {s.HeatPerKgMoisture.Unit}").Bold().FontSize(10);
                                });
                            }
                        });
                    }

                    // 3. Графические диаграммы
                    if (chartItems.Count > 0)
                    {
                        col.Item().Text("3. Графическое распределение теплового баланса").Bold().FontSize(11).FontColor(Colors.BlueGrey.Darken3);

                        // 3.1. Горизонтальная диаграмма распределения статей баланса (QuestPDF typography + vector bars)
                        RenderDistributionChart(col, chartItems, totalInput);

                        // 3.2. Диаграмма потоков Санкея (браузерный захват или векторная гибридная генерация)
                        var sankeyTotalVal = result.HeatBalanceNoRecirculation?.TotalHeat?.Value > 0
                            ? result.HeatBalanceNoRecirculation.TotalHeat.Value
                            : totalInput;

                        RenderSankeyDiagram(col, model, chartItems, sankeyTotalVal);
                    }

                    // 4. Детализированные статьи прихода и расхода тепла
                    if (result.Components != null && result.Components.Count > 0)
                    {
                        col.Item().Text("4. Детализированные статьи прихода и расхода тепла").Bold().FontSize(11).FontColor(Colors.BlueGrey.Darken3);
                        col.Item().Table(t =>
                        {
                            t.ColumnsDefinition(c =>
                            {
                                c.ConstantColumn(24);
                                c.RelativeColumn(4);
                                c.RelativeColumn(2);
                                c.RelativeColumn(1);
                            });

                            t.Header(h =>
                            {
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).Text("№").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).Text("Наименование статьи").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignRight().Text("кДж/ч").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignRight().Text("%").SemiBold().FontSize(9);
                            });

                            for (int i = 0; i < result.Components.Count; i++)
                            {
                                var comp = result.Components[i];
                                var bg = i % 2 == 0 ? Colors.White : Colors.Grey.Lighten5;
                                var compPercent = (comp.ValueKJPerHour / totalInput) * 100;

                                t.Cell().Background(bg).Padding(3).Text((i + 1).ToString()).FontSize(8.5f);
                                t.Cell().Background(bg).Padding(3).Text(comp.Name).FontSize(8.5f);
                                t.Cell().Background(bg).Padding(3).AlignRight().Text($"{comp.ValueKJPerHour:N1}").FontSize(8.5f);
                                t.Cell().Background(bg).Padding(3).AlignRight().Text($"{compPercent:F2}%").SemiBold().FontSize(8.5f);
                            }
                        });
                    }

                    // 5. Результаты горения топлива (для топливных агрегатов)
                    if (result.FuelCombustion != null)
                    {
                        var fc = result.FuelCombustion;
                        col.Item().Text("5. Результаты расчёта горения топлива").Bold().FontSize(11).FontColor(Colors.BlueGrey.Darken3);

                        // 5.1. Кислород, воздух и температурные параметры
                        col.Item().Table(t =>
                        {
                            t.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn(4);
                                c.RelativeColumn(2);
                                c.RelativeColumn(2);
                                c.RelativeColumn(1);
                            });

                            t.Header(h =>
                            {
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).Text("Параметр горения").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignRight().Text("Значение").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignCenter().Text("Ед. изм.").SemiBold().FontSize(9);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignCenter().Text("Обозначение").SemiBold().FontSize(9);
                            });

                            AddCombustionParamRow(t, fc.OxygenAndAir.OxygenVolume);
                            AddCombustionParamRow(t, fc.OxygenAndAir.AirVolumeTheoretical);
                            AddCombustionParamRow(t, fc.OxygenAndAir.AirVolumeActual);
                            AddCombustionParamRow(t, fc.CombustionHeat.LowerHeatValue);
                            AddCombustionParamRow(t, fc.CombustionHeat.TheoreticalCombustionTemp);
                            AddCombustionParamRow(t, fc.CombustionHeat.BalanceCombustionTemp);
                            AddCombustionParamRow(t, fc.Aerodynamics.ExitTemperature);
                            AddCombustionParamRow(t, fc.Aerodynamics.FlueGasEnthalpy);
                        });

                        // 5.2. Состав и объёмы продуктов сгорания при α=1 и α=1.15
                        col.Item().PaddingTop(2).Text("Продукты сгорания топлива при α = 1.0 и α = 1.15:").SemiBold().FontSize(9.5f);
                        col.Item().Table(t =>
                        {
                            t.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn(3); // Компонент
                                c.RelativeColumn(2); // Объем α=1 (м3)
                                c.RelativeColumn(2); // Состав α=1 (%)
                                c.RelativeColumn(2); // Объем α=1.15 (м3)
                                c.RelativeColumn(2); // Состав α=1.15 (%)
                            });

                            t.Header(h =>
                            {
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).Text("Компонент").SemiBold().FontSize(8.5f);
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).AlignRight().Text("V (α=1), м³").SemiBold().FontSize(8.5f);
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).AlignRight().Text("C (α=1), %").SemiBold().FontSize(8.5f);
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).AlignRight().Text("V (α=1.15), м³").SemiBold().FontSize(8.5f);
                                h.Cell().Background(Colors.BlueGrey.Lighten4).Padding(3).AlignRight().Text("C (α=1.15), %").SemiBold().FontSize(8.5f);
                            });

                            AddGasComponentRow(t, "Диоксид углерода (CO₂)", fc.CombustionProductsAlpha1.Co2.Value, fc.CompositionAlpha1.Co2.Value, fc.CombustionProductsAlpha115.Co2.Value, fc.CompositionAlpha115.Co2.Value);
                            AddGasComponentRow(t, "Водяной пар (H₂O)", fc.CombustionProductsAlpha1.H2o.Value, fc.CompositionAlpha1.H2o.Value, fc.CombustionProductsAlpha115.H2o.Value, fc.CompositionAlpha115.H2o.Value);
                            AddGasComponentRow(t, "Азот (N₂)", fc.CombustionProductsAlpha1.N2.Value, fc.CompositionAlpha1.N2.Value, fc.CombustionProductsAlpha115.N2.Value, fc.CompositionAlpha115.N2.Value);
                            if (fc.CombustionProductsAlpha115.O2excess.Value > 0)
                            {
                                AddGasComponentRow(t, "Избыточный кислород (O₂)", 0, 0, fc.CombustionProductsAlpha115.O2excess.Value, fc.CompositionAlpha115.O2excess.Value);
                            }
                            AddGasComponentRow(t, "Всего продуктов сгорания", fc.CombustionProductsAlpha1.Total.Value, 100.0, fc.CombustionProductsAlpha115.Total.Value, 100.0, isBold: true);
                        });
                    }

                    // 6. Рециркуляция дымовых газов (для камерной печи)
                    if (result.HeatBalanceWithRecirculation != null && result.HeatBalanceNoRecirculation != null)
                    {
                        col.Item().Text("6. Сравнение теплового баланса без рециркуляции и с рециркуляцией").Bold().FontSize(11).FontColor(Colors.BlueGrey.Darken3);
                        col.Item().Table(t =>
                        {
                            t.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn(4);
                                c.RelativeColumn(2);
                                c.RelativeColumn(1.5f);
                                c.RelativeColumn(2);
                                c.RelativeColumn(1.5f);
                            });

                            t.Header(h =>
                            {
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).Text("Статья баланса").SemiBold().FontSize(8.5f);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignRight().Text("Без рецирк., кДж").SemiBold().FontSize(8.5f);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignRight().Text("Доля, %").SemiBold().FontSize(8.5f);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignRight().Text("С рецирк., кДж").SemiBold().FontSize(8.5f);
                                h.Cell().Background(Colors.Grey.Lighten3).Padding(3).AlignRight().Text("Доля, %").SemiBold().FontSize(8.5f);
                            });

                            var noRecirc = result.HeatBalanceNoRecirculation.Items;
                            var withRecirc = result.HeatBalanceWithRecirculation.Items;
                            int count = System.Math.Max(noRecirc.Count, withRecirc.Count);

                            for (int i = 0; i < count; i++)
                            {
                                var nr = i < noRecirc.Count ? noRecirc[i] : null;
                                var wr = i < withRecirc.Count ? withRecirc[i] : null;
                                string label = nr?.Label ?? wr?.Label ?? $"Статья {i + 1}";

                                t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).Text(label).FontSize(8.5f);
                                t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).AlignRight().Text(nr != null ? $"{nr.Value:N0}" : "—").FontSize(8.5f);
                                t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).AlignRight().Text(nr != null ? $"{nr.Percent:F1}%" : "—").FontSize(8.5f);
                                t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).AlignRight().Text(wr != null ? $"{wr.Value:N0}" : "—").FontSize(8.5f);
                                t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(3).AlignRight().Text(wr != null ? $"{wr.Percent:F1}%" : "—").FontSize(8.5f);
                            }
                        });
                    }

                    // 7. Технологические примечания
                    if (!string.IsNullOrWhiteSpace(result.Notes))
                    {
                        col.Item().Border(1).BorderColor(Colors.Red.Lighten3).Background(Colors.Red.Lighten5).Padding(6).Column(note =>
                        {
                            note.Item().Text("Технологические примечания:").Bold().FontSize(9.5f).FontColor(Colors.Red.Darken2);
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
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(3).Text(label).FontSize(9);
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(3).AlignRight().Text($"{value:N1}").FontSize(9);
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(3).AlignRight().Text($"{percent:F2}%").SemiBold().FontSize(9);
    }

    private static void AddCombustionParamRow(TableDescriptor t, CombustionParameter p)
    {
        if (p == null || string.IsNullOrWhiteSpace(p.Label)) return;
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f).Text(p.Label).FontSize(8.5f);
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f).AlignRight().Text($"{p.Value:N2}").SemiBold().FontSize(8.5f);
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f).AlignCenter().Text(p.Unit).FontSize(8.5f);
        t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f).AlignCenter().Text(p.Symbol).Italic().FontSize(8.5f);
    }

    private static void AddGasComponentRow(
        TableDescriptor t,
        string name,
        double v1,
        double c1,
        double v115,
        double c115,
        bool isBold = false)
    {
        var cell1 = t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f);
        var cell2 = t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f).AlignRight();
        var cell3 = t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f).AlignRight();
        var cell4 = t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f).AlignRight();
        var cell5 = t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten3).Padding(2.5f).AlignRight();

        if (isBold)
        {
            cell1.Text(name).Bold().FontSize(8.5f);
            cell2.Text(v1 > 0 ? $"{v1:F3}" : "—").Bold().FontSize(8.5f);
            cell3.Text(c1 > 0 ? $"{c1:F2}%" : "—").Bold().FontSize(8.5f);
            cell4.Text(v115 > 0 ? $"{v115:F3}" : "—").Bold().FontSize(8.5f);
            cell5.Text(c115 > 0 ? $"{c115:F2}%" : "—").Bold().FontSize(8.5f);
        }
        else
        {
            cell1.Text(name).FontSize(8.5f);
            cell2.Text(v1 > 0 ? $"{v1:F3}" : "—").FontSize(8.5f);
            cell3.Text(c1 > 0 ? $"{c1:F2}%" : "—").FontSize(8.5f);
            cell4.Text(v115 > 0 ? $"{v115:F3}" : "—").FontSize(8.5f);
            cell5.Text(c115 > 0 ? $"{c115:F2}%" : "—").FontSize(8.5f);
        }
    }

    private static void RenderDistributionChart(ColumnDescriptor col, List<HeatBalanceItem> items, double totalInput)
    {
        var validItems = items.Where(i => i.Value > 0).ToList();
        if (validItems.Count == 0) return;

        double maxVal = validItems.Max(i => i.Value);
        if (maxVal <= 0) return;

        col.Item().Border(1).BorderColor(Colors.Grey.Lighten2).Background(Colors.Grey.Lighten5).Padding(8).Column(card =>
        {
            card.Spacing(5);
            card.Item().Text("3.1. Структура расхода и потерь тепла (горизонтальная диаграмма)")
                .SemiBold().FontSize(9.5f).FontColor(Colors.BlueGrey.Darken3);

            for (int i = 0; i < validItems.Count; i++)
            {
                var item = validItems[i];
                var colorHex = SankeySvgGenerator.Palette[i % SankeySvgGenerator.Palette.Length];
                double pct = totalInput > 0 ? (item.Value / totalInput) * 100.0 : item.Percent;
                string cleanName = item.Label.Split('(')[0].Trim();
                double pctOfMax = System.Math.Clamp((item.Value / maxVal) * 100.0, 2.0, 100.0);

                var bulletSvg = FormattableString.Invariant(
                    $"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 10 10\"><circle cx=\"5\" cy=\"5\" r=\"4.5\" fill=\"{colorHex}\" /></svg>");

                var barSvg = string.Create(
                    CultureInfo.InvariantCulture,
                    $"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 10\" preserveAspectRatio=\"none\"><rect width=\"100\" height=\"10\" rx=\"2.5\" fill=\"#dee2e6\" /><rect width=\"{pctOfMax:F1}\" height=\"10\" rx=\"2.5\" fill=\"{colorHex}\" /></svg>");

                card.Item().Row(r =>
                {
                    r.Spacing(6);
                    // Цветной маркер
                    r.ConstantItem(8).PaddingTop(2.5f).Height(8).Svg(bulletSvg);

                    // Наименование статьи баланса
                    r.ConstantItem(170).Text(cleanName).FontSize(8.5f).FontColor(Colors.Grey.Darken3);

                    // Векторная шкала-индикатор
                    r.RelativeItem().PaddingTop(2).Height(9).Svg(barSvg);

                    // Значение и доля
                    r.ConstantItem(135).AlignRight().Text($"{item.Value:N0} кДж/ч ({pct:F1}%)")
                        .SemiBold().FontSize(8.5f).FontColor(Colors.Grey.Darken4);
                });
            }
        });
    }

    private static void RenderSankeyDiagram(
        ColumnDescriptor col,
        ReportDataModel model,
        List<HeatBalanceItem> chartItems,
        double totalVal)
    {
        var validItems = chartItems.Where(i => i.Value > 0).ToList();
        if (validItems.Count == 0 || totalVal <= 0) return;

        // 1. Проверяем наличие захваченного браузером изображения Санкея из фронтенда
        if (model.ChartImages != null &&
            model.ChartImages.TryGetValue("sankey", out var sankeyBase64) &&
            !string.IsNullOrWhiteSpace(sankeyBase64))
        {
            try
            {
                var cleanBase64 = sankeyBase64.Contains(',') ? sankeyBase64.Split(',')[1] : sankeyBase64;
                var imgBytes = Convert.FromBase64String(cleanBase64);
                if (imgBytes.Length > 0)
                {
                    col.Item().PaddingTop(4).Border(1).BorderColor(Colors.Grey.Lighten2).Background(Colors.White).Padding(8).Column(card =>
                    {
                        card.Item().Text("3.2. Диаграмма потоков Санкея (Sankey Flow Diagram)")
                            .SemiBold().FontSize(9.5f).FontColor(Colors.BlueGrey.Darken3);
                        card.Item().PaddingTop(4).Image(imgBytes).FitWidth();
                    });
                    return;
                }
            }
            catch
            {
                // При ошибке декодирования переходим к гибридной векторной генерации
            }
        }

        // 2. Векторный гибридный рендеринг диаграммы Санкея (QuestPDF typography + Invariant Bezier flows)
        col.Item().PaddingTop(4).Border(1).BorderColor(Colors.Grey.Lighten2).Background(Colors.White).Padding(8).Column(card =>
        {
            card.Spacing(6);
            card.Item().Text("3.2. Диаграмма потоков Санкея (Sankey Flow Diagram)")
                .SemiBold().FontSize(9.5f).FontColor(Colors.BlueGrey.Darken3);

            card.Item().Row(r =>
            {
                r.Spacing(6);

                // Левая колонка: Узел источника (Подвод энергии)
                r.ConstantItem(110).Column(srcCol =>
                {
                    srcCol.Spacing(2);
                    srcCol.Item().Background(Colors.Blue.Lighten5).Border(1).BorderColor(Colors.Blue.Lighten3).Padding(6).Column(box =>
                    {
                        box.Item().Text("Подвод энергии").Bold().FontSize(8.5f).FontColor(Colors.Blue.Darken3);
                        box.Item().Text($"{totalVal:N0} кДж/ч").SemiBold().FontSize(8).FontColor(Colors.Blue.Darken2);
                        box.Item().Text("100.0%").Bold().FontSize(8).FontColor(Colors.Blue.Darken4);
                    });
                });

                // Центральная колонка: векторные ленты Безье
                var flowsSvg = SankeySvgGenerator.GenerateFlowsOnlySvg(validItems, totalVal, width: 200, height: 160);
                if (!string.IsNullOrEmpty(flowsSvg))
                {
                    r.ConstantItem(200).Height(160).Svg(flowsSvg);
                }
                else
                {
                    r.RelativeItem();
                }

                // Правая колонка: Статьи расхода и потерь
                r.RelativeItem().Column(destCol =>
                {
                    destCol.Spacing(3);
                    for (int i = 0; i < validItems.Count; i++)
                    {
                        var item = validItems[i];
                        var colorHex = SankeySvgGenerator.Palette[i % SankeySvgGenerator.Palette.Length];
                        double pct = totalVal > 0 ? (item.Value / totalVal) * 100.0 : item.Percent;
                        string cleanName = item.Label.Split('(')[0].Trim();

                        var dotSvg = FormattableString.Invariant(
                            $"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 8 8\"><rect width=\"8\" height=\"8\" rx=\"2\" fill=\"{colorHex}\" /></svg>");

                        destCol.Item().Row(destRow =>
                        {
                            destRow.Spacing(4);
                            destRow.ConstantItem(6).PaddingTop(2).Height(6).Svg(dotSvg);
                            destRow.RelativeItem().Text(cleanName).FontSize(7.5f).FontColor(Colors.Grey.Darken3);
                            destRow.ConstantItem(45).AlignRight().Text($"{pct:F1}%").Bold().FontSize(7.5f).FontColor(colorHex);
                        });
                    }
                });
            });
        });
    }
}
