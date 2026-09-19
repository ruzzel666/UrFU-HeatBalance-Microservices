using System.Globalization;
using System.Text.Json;
using HeatBalance.Contracts;

namespace HeatBalance.ReportService.Models;

public static class ReportInputParser
{
    private static readonly CultureInfo RuCulture = new("ru-RU");

    public static List<ReportInputParameterItem> ExtractParameters(
        CalculationType type,
        JsonElement? element,
        string? rawJson)
    {
        var result = new List<ReportInputParameterItem>();

        JsonDocument? doc = null;
        JsonElement root;

        if (element.HasValue && element.Value.ValueKind != JsonValueKind.Null && element.Value.ValueKind != JsonValueKind.Undefined)
        {
            root = element.Value;
        }
        else if (!string.IsNullOrWhiteSpace(rawJson))
        {
            try
            {
                doc = JsonDocument.Parse(rawJson);
                root = doc.RootElement;
            }
            catch
            {
                return result;
            }
        }
        else
        {
            return result;
        }

        using (doc)
        {
            switch (type)
            {
                case CalculationType.ChamberKiln:
                    ExtractChamberKiln(root, result);
                    break;
                case CalculationType.ConveyorKiln:
                    ExtractConveyorKiln(root, result);
                    break;
                case CalculationType.ElectricKiln:
                    ExtractElectricKiln(root, result);
                    break;
                case CalculationType.DrumDryer:
                    ExtractDrumDryer(root, result);
                    break;
                default:
                    ExtractGeneric(root, result);
                    break;
            }
        }

        return result;
    }

    private static void ExtractChamberKiln(JsonElement root, List<ReportInputParameterItem> list)
    {
        AddProp(root, list, "dryMaterialMass", "Материал", "Масса сухого материала", "кг", "Расчётная масса садки высушиваемого материала");
        AddProp(root, list, "initialMoisture", "Материал", "Начальная влажность", "%", "Влажность сырого материала на загрузке");
        AddProp(root, list, "finalMoisture", "Материал", "Конечная влажность", "%", "Остаточная влажность высушенного продукта");
        AddProp(root, list, "initialMaterialTemp", "Материал", "Начальная температура материала", "°C", "Температура сырья перед началом сушки");

        AddProp(root, list, "airFlowCoefficient", "Топливо и дутьё", "Коэффициент расхода воздуха (α)", "б/р", "Коэффициент избытка воздуха в топочной камере");
        AddProp(root, list, "airTemperature", "Топливо и дутьё", "Температура наружного воздуха", "°C", "Температура холодного воздуха на горение");
        AddProp(root, list, "recirculateTemp", "Топливо и дутьё", "Температура рециркуляционных газов", "°C", "Температура смеси газов, возвращаемой в топку");
        AddProp(root, list, "deltaAlpha", "Топливо и дутьё", "Приращение коэффициента воздуха (Δα)", "б/р", "Подсос воздуха по тракту печи");
        AddProp(root, list, "cartAndFurnaceMass", "Топливо и дутьё", "Масса вагонеток и элементов печи", "кг", "Металлические и футеровочные конструкции тележек");

        AddProp(root, list, "innerWallArea", "Геометрия и ограждения", "Площадь внутренних стен", "м²");
        AddProp(root, list, "outerWallArea", "Геометрия и ограждения", "Площадь наружных стен", "м²");
        AddProp(root, list, "midWallArea", "Геометрия и ограждения", "Средняя площадь стен", "м²");
        AddProp(root, list, "vaultArea", "Геометрия и ограждения", "Площадь свода печи", "м²");
        AddProp(root, list, "innerDoorArea", "Геометрия и ограждения", "Площадь дверного проема", "м²");
        AddProp(root, list, "brickThickness", "Геометрия и ограждения", "Толщина огнеупорного кирпича", "м");
        AddProp(root, list, "doorThickness", "Геометрия и ограждения", "Толщина теплоизоляции двери", "м");
        AddProp(root, list, "backfillThickness", "Геометрия и ограждения", "Толщина термоизоляционной засыпки", "м");
        AddProp(root, list, "outletDiameter", "Геометрия и ограждения", "Диаметр выходного патрубка", "м");
        AddProp(root, list, "furnaceCrossSectionArea", "Геометрия и ограждения", "Площадь сечения рабочего пространства", "м²");
        AddProp(root, list, "stackingHeight", "Геометрия и ограждения", "Высота садки изделий", "м");

        AddProp(root, list, "dryingTime", "Регламент времени", "Общее время сушки", "с");
        AddProp(root, list, "tempRiseTime", "Регламент времени", "Время подъёма температуры", "с");
        AddProp(root, list, "holdingTime", "Регламент времени", "Время изотермической выдержки", "с");
        AddProp(root, list, "coolingTime", "Регламент времени", "Время охлаждения садки", "с");

        // Legacy compatibility
        AddProp(root, list, "wetMaterialMassFlowKgPerHour", "Материал", "Массовый расход влажного материала", "кг/ч");
    }

    private static void ExtractConveyorKiln(JsonElement root, List<ReportInputParameterItem> list)
    {
        if (root.TryGetProperty("materialParameters", out var mat) || root.TryGetProperty("MaterialParameters", out mat))
        {
            AddProp(mat, list, "dryMass", "Материал", "Производительность по сухому материалу", "кг/ч");
            AddProp(mat, list, "initialMoisture", "Материал", "Начальная влажность", "%");
            AddProp(mat, list, "finalMoisture", "Материал", "Конечная влажность", "%");
            AddProp(mat, list, "initialTemp", "Материал", "Начальная температура материала", "°C");
            AddProp(mat, list, "finalTemp", "Материал", "Конечная температура материала", "°C");
            AddProp(mat, list, "heatCapacity", "Материал", "Удельная теплоёмкость сухого материала", "кДж/(кг·°C)");
        }

        if (root.TryGetProperty("transportParameters", out var trans) || root.TryGetProperty("TransportParameters", out trans))
        {
            AddProp(trans, list, "transportMass", "Транспортная система", "Масса ленты / несущих элементов", "кг/ч");
            AddProp(trans, list, "transportHeatCapacity", "Транспортная система", "Теплоёмкость материала ленты", "кДж/(кг·°C)");
            AddProp(trans, list, "transportInitialTemp", "Транспортная система", "Температура ленты на входе", "°C");
            AddProp(trans, list, "transportFinalTemp", "Транспортная система", "Температура ленты на выходе", "°C");
        }

        if (root.TryGetProperty("combustionParameters", out var comb) || root.TryGetProperty("CombustionParameters", out comb))
        {
            AddProp(comb, list, "lowerHeatValue", "Топливо и горение", "Низшая теплота сгорания топлива", "кДж/м³");
            AddProp(comb, list, "airExcessRatio", "Топливо и горение", "Коэффициент избытка воздуха (α)", "б/р");
            AddProp(comb, list, "airTemp", "Топливо и горение", "Температура воздуха на горение", "°C");
            AddProp(comb, list, "exhaustGasTemp", "Топливо и горение", "Температура уходящих газов", "°C");
        }

        // Legacy compatibility
        AddProp(root, list, "wetMaterialMassFlowKgPerHour", "Материал", "Расход влажного материала", "кг/ч");
        AddProp(root, list, "fuelLowerHeatingValueKJPerKg", "Топливо и горение", "Теплота сгорания топлива", "кДж/кг");
    }

    private static void ExtractElectricKiln(JsonElement root, List<ReportInputParameterItem> list)
    {
        if (root.TryGetProperty("materialParameters", out var mat) || root.TryGetProperty("MaterialParameters", out mat))
        {
            AddProp(mat, list, "dryMass", "Материал", "Производительность по сухому материалу", "кг/ч");
            AddProp(mat, list, "initialMoisture", "Материал", "Начальная влажность", "%");
            AddProp(mat, list, "finalMoisture", "Материал", "Конечная влажность", "%");
            AddProp(mat, list, "initialTemp", "Материал", "Начальная температура материала", "°C");
            AddProp(mat, list, "finalTemp", "Материал", "Конечная температура материала", "°C");
            AddProp(mat, list, "heatCapacity", "Материал", "Удельная теплоёмкость сухого материала", "кДж/(кг·°C)");
        }

        if (root.TryGetProperty("electricalParameters", out var el) || root.TryGetProperty("ElectricalParameters", out el))
        {
            AddProp(el, list, "electricPower", "Электропитание", "Активная мощность электронагревателей", "кВт");
            AddProp(el, list, "efficiencyHEAT", "Электропитание", "Термический КПД ТЭНов", "б/р");
        }
        else
        {
            AddProp(root, list, "electricPowerKw", "Электропитание", "Активная мощность электронагревателей", "кВт");
        }

        if (root.TryGetProperty("ventilationParameters", out var vent) || root.TryGetProperty("VentilationParameters", out vent))
        {
            AddProp(vent, list, "airFlowRate", "Вентиляция", "Объемный расход вентиляционного воздуха", "м³/ч");
            AddProp(vent, list, "inletAirTemp", "Вентиляция", "Температура приточного воздуха", "°C");
            AddProp(vent, list, "outletAirTemp", "Вентиляция", "Температура удаляемого паровоздушного агента", "°C");
            AddProp(vent, list, "airHeatCapacity", "Вентиляция", "Теплоемкость влажного воздуха", "кДж/(м³·°C)");
        }

        // Legacy compatibility
        AddProp(root, list, "wetMaterialMassFlowKgPerHour", "Материал", "Расход влажного материала", "кг/ч");
    }

    private static void ExtractDrumDryer(JsonElement root, List<ReportInputParameterItem> list)
    {
        AddProp(root, list, "dryMaterialMass", "Материал", "Производительность по сухому материалу", "кг/ч");
        AddProp(root, list, "initialMoisture", "Материал", "Начальная влажность", "%");
        AddProp(root, list, "finalMoisture", "Материал", "Конечная влажность", "%");
        AddProp(root, list, "initialMaterialTemp", "Материал", "Начальная температура сырья", "°C");
        AddProp(root, list, "materialBulkDensity", "Материал", "Насыпная плотность материала", "кг/м³");
        AddProp(root, list, "materialHeatCapacity", "Материал", "Удельная теплоёмкость сырья", "кДж/(кг·°C)");

        AddProp(root, list, "airFlowCoefficient", "Сушильный агент", "Коэффициент избытка воздуха (α)", "б/р");
        AddProp(root, list, "dryingAgentTempIn", "Сушильный агент", "Температура газов на входе в барабан", "°C");
        AddProp(root, list, "dryingAgentTempOut", "Сушильный агент", "Температура газов на выходе из барабана", "°C");
        AddProp(root, list, "recirculateTemp", "Сушильный агент", "Температура рециркуляционного потока", "°C");

        AddProp(root, list, "drumDiameter", "Конструкция барабана", "Внутренний диаметр барабана", "м");
        AddProp(root, list, "drumLength", "Конструкция барабана", "Длина барабана", "м");
        AddProp(root, list, "drumSpeed", "Конструкция барабана", "Частота вращения корпуса", "об/мин");
        AddProp(root, list, "drumFillingRatio", "Конструкция барабана", "Коэффициент заполнения барабана материалом", "б/р");
    }

    private static void ExtractGeneric(JsonElement root, List<ReportInputParameterItem> list)
    {
        if (root.ValueKind != JsonValueKind.Object) return;

        foreach (var prop in root.EnumerateObject())
        {
            if (prop.Value.ValueKind is JsonValueKind.Number or JsonValueKind.String or JsonValueKind.True or JsonValueKind.False)
            {
                list.Add(new ReportInputParameterItem(
                    Category: "Параметры",
                    Key: prop.Name,
                    Name: prop.Name,
                    Value: FormatValue(prop.Value),
                    Unit: string.Empty
                ));
            }
        }
    }

    private static void AddProp(
        JsonElement parent,
        List<ReportInputParameterItem> list,
        string propName,
        string category,
        string label,
        string unit,
        string? description = null)
    {
        if (TryGetPropertyCaseInsensitive(parent, propName, out var propVal))
        {
            var strVal = FormatValue(propVal);
            if (!string.IsNullOrWhiteSpace(strVal))
            {
                list.Add(new ReportInputParameterItem(category, propName, label, strVal, unit, description));
            }
        }
    }

    private static bool TryGetPropertyCaseInsensitive(JsonElement parent, string name, out JsonElement element)
    {
        if (parent.ValueKind != JsonValueKind.Object)
        {
            element = default;
            return false;
        }

        if (parent.TryGetProperty(name, out element)) return true;

        foreach (var p in parent.EnumerateObject())
        {
            if (string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase))
            {
                element = p.Value;
                return true;
            }
        }

        element = default;
        return false;
    }

    private static string FormatValue(JsonElement element)
    {
        return element.ValueKind switch
        {
            JsonValueKind.Number => element.TryGetDouble(out var d) ? d.ToString("0.###", RuCulture) : element.GetRawText(),
            JsonValueKind.String => element.GetString() ?? string.Empty,
            JsonValueKind.True => "Да",
            JsonValueKind.False => "Нет",
            _ => string.Empty
        };
    }
}
