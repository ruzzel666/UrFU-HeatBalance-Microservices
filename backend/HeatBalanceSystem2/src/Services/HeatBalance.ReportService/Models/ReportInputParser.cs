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
        JsonElement? root = null;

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
                root = null;
            }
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
                    if (root.HasValue)
                    {
                        ExtractGeneric(root.Value, result);
                    }
                    break;
            }
        }

        return result;
    }

    private static void ExtractChamberKiln(JsonElement? root, List<ReportInputParameterItem> list)
    {
        AddProp(root, list, "dryMaterialMass", "Материал", "Масса сухого материала", "кг", "Расчётная масса садки высушиваемого материала", "10000");
        AddProp(root, list, "initialMoisture", "Материал", "Начальная влажность", "%", "Влажность сырого материала на загрузке", "8");
        AddProp(root, list, "finalMoisture", "Материал", "Конечная влажность", "%", "Остаточная влажность высушенного продукта", "2");
        AddProp(root, list, "initialMaterialTemp", "Материал", "Начальная температура материала", "°C", "Температура сырья перед началом сушки", "0");

        AddProp(root, list, "airFlowCoefficient", "Топливо и дутьё", "Коэффициент расхода воздуха (α)", "б/р", "Коэффициент избытка воздуха в топочной камере", "1,15");
        AddProp(root, list, "airTemperature", "Топливо и дутьё", "Температура наружного воздуха", "°C", "Температура холодного воздуха на горение", "20");
        AddProp(root, list, "recirculateTemp", "Топливо и дутьё", "Температура рециркуляционных газов", "°C", "Температура смеси газов, возвращаемой в топку", "230");
        AddProp(root, list, "deltaAlpha", "Топливо и дутьё", "Приращение коэффициента воздуха (Δα)", "б/р", "Подсос воздуха по тракту печи", "0,3");
        AddProp(root, list, "cartAndFurnaceMass", "Топливо и дутьё", "Масса вагонеток и элементов печи", "кг", "Металлические и футеровочные конструкции тележек", "2000");

        AddProp(root, list, "innerWallArea", "Геометрия и ограждения", "Площадь внутренних стен", "м²", null, "39,5");
        AddProp(root, list, "outerWallArea", "Геометрия и ограждения", "Площадь наружных стен", "м²", null, "46");
        AddProp(root, list, "midWallArea", "Геометрия и ограждения", "Средняя площадь стен", "м²", null, "42,8");
        AddProp(root, list, "vaultArea", "Геометрия и ограждения", "Площадь свода печи", "м²", null, "28,9");
        AddProp(root, list, "innerDoorArea", "Геометрия и ограждения", "Площадь дверного проема", "м²", null, "9,25");
        AddProp(root, list, "brickThickness", "Геометрия и ограждения", "Толщина огнеупорного кирпича", "м", null, "0,12");
        AddProp(root, list, "doorThickness", "Геометрия и ограждения", "Толщина теплоизоляции двери", "м", null, "0,04");
        AddProp(root, list, "backfillThickness", "Геометрия и ограждения", "Толщина термоизоляционной засыпки", "м", null, "0,08");
        AddProp(root, list, "outletDiameter", "Геометрия и ограждения", "Диаметр выходного патрубка", "м", null, "0,095");
        AddProp(root, list, "furnaceCrossSectionArea", "Геометрия и ограждения", "Площадь сечения рабочего пространства", "м²", null, "0,432");
        AddProp(root, list, "stackingHeight", "Геометрия и ограждения", "Высота садки изделий", "м", null, "2");

        AddProp(root, list, "dryingTime", "Регламент времени", "Общее время сушки", "с", null, "28800");
        AddProp(root, list, "tempRiseTime", "Регламент времени", "Время подъёма температуры", "с", null, "14400");
        AddProp(root, list, "holdingTime", "Регламент времени", "Время изотермической выдержки", "с", null, "14400");
        AddProp(root, list, "coolingTime", "Регламент времени", "Время охлаждения садки", "с", null, "25200");

        // Legacy compatibility check
        AddProp(root, list, "wetMaterialMassFlowKgPerHour", "Материал", "Массовый расход влажного материала", "кг/ч");
    }

    private static void ExtractConveyorKiln(JsonElement? root, List<ReportInputParameterItem> list)
    {
        JsonElement? mat = null;
        if (root.HasValue && (root.Value.TryGetProperty("materialParameters", out var m) || root.Value.TryGetProperty("MaterialParameters", out m)))
            mat = m;
        else
            mat = root;

        AddProp(mat, list, "dryMass", "Материал", "Производительность по сухому материалу", "кг/ч", null, "1200", "dryMaterialMass");
        AddProp(mat, list, "initialMoisture", "Материал", "Начальная влажность", "%", null, "10");
        AddProp(mat, list, "finalMoisture", "Материал", "Конечная влажность", "%", null, "2");
        AddProp(mat, list, "initialTemp", "Материал", "Начальная температура материала", "°C", null, "15", "initialMaterialTemp");
        AddProp(mat, list, "finalTemp", "Материал", "Конечная температура материала", "°C", null, "85");
        AddProp(mat, list, "heatCapacity", "Материал", "Удельная теплоёмкость сухого материала", "кДж/(кг·°C)", null, "1,3");

        JsonElement? trans = null;
        if (root.HasValue && (root.Value.TryGetProperty("transportParameters", out var t) || root.Value.TryGetProperty("TransportParameters", out t)))
            trans = t;
        else
            trans = root;

        AddProp(trans, list, "transportMass", "Транспортная система", "Масса ленты / несущих элементов", "кг/ч", null, "600");
        AddProp(trans, list, "transportHeatCapacity", "Транспортная система", "Теплоёмкость материала ленты", "кДж/(кг·°C)", null, "0,5");
        AddProp(trans, list, "transportInitialTemp", "Транспортная система", "Температура ленты на входе", "°C", null, "20");
        AddProp(trans, list, "transportFinalTemp", "Транспортная система", "Температура ленты на выходе", "°C", null, "70");

        JsonElement? comb = null;
        if (root.HasValue && (root.Value.TryGetProperty("combustionParameters", out var c) || root.Value.TryGetProperty("CombustionParameters", out c)))
            comb = c;
        else
            comb = root;

        AddProp(comb, list, "lowerHeatValue", "Топливо и горение", "Низшая теплота сгорания топлива", "кДж/м³", null, "37200", "fuelLowerHeatingValueKJPerKg");
        AddProp(comb, list, "airExcessRatio", "Топливо и горение", "Коэффициент избытка воздуха (α)", "б/р", null, "1,25", "airFlowCoefficient");
        AddProp(comb, list, "airTemp", "Топливо и горение", "Температура воздуха на горение", "°C", null, "20", "airTemperature");
        AddProp(comb, list, "exhaustGasTemp", "Топливо и горение", "Температура уходящих газов", "°C", null, "130");

        // Geometry / surfaces
        AddProp(root, list, "vaultArea", "Конструкция и ограждения", "Площадь свода", "м²", null, "20");
        AddProp(root, list, "wallsArea", "Конструкция и ограждения", "Площадь стен", "м²", null, "35");
        AddProp(root, list, "bottomArea", "Конструкция и ограждения", "Площадь пода", "м²", null, "20");

        // Legacy compatibility
        AddProp(root, list, "wetMaterialMassFlowKgPerHour", "Материал", "Расход влажного материала", "кг/ч");
    }

    private static void ExtractElectricKiln(JsonElement? root, List<ReportInputParameterItem> list)
    {
        JsonElement? mat = null;
        if (root.HasValue && (root.Value.TryGetProperty("materialParameters", out var m) || root.Value.TryGetProperty("MaterialParameters", out m)))
            mat = m;
        else
            mat = root;

        AddProp(mat, list, "dryMass", "Материал", "Производительность по сухому материалу", "кг/ч", null, "1000", "dryMaterialMass");
        AddProp(mat, list, "initialMoisture", "Материал", "Начальная влажность", "%", null, "10");
        AddProp(mat, list, "finalMoisture", "Материал", "Конечная влажность", "%", null, "2");
        AddProp(mat, list, "initialTemp", "Материал", "Начальная температура материала", "°C", null, "15", "initialMaterialTemp");
        AddProp(mat, list, "finalTemp", "Материал", "Конечная температура материала", "°C", null, "90");
        AddProp(mat, list, "heatCapacity", "Материал", "Удельная теплоёмкость сухого материала", "кДж/(кг·°C)", null, "1,2");

        JsonElement? el = null;
        if (root.HasValue && (root.Value.TryGetProperty("electricalParameters", out var e) || root.Value.TryGetProperty("ElectricalParameters", out e)))
            el = e;
        else
            el = root;

        AddProp(el, list, "electricPower", "Электропитание", "Активная мощность электронагревателей", "кВт", null, "100", "electricPowerKw");
        AddProp(el, list, "efficiencyHEAT", "Электропитание", "Термический КПД ТЭНов", "б/р", null, "0,96");

        JsonElement? vent = null;
        if (root.HasValue && (root.Value.TryGetProperty("ventilationParameters", out var v) || root.Value.TryGetProperty("VentilationParameters", out v)))
            vent = v;
        else
            vent = root;

        AddProp(vent, list, "airFlowRate", "Вентиляция", "Объемный расход вентиляционного воздуха", "м³/ч", null, "500");
        AddProp(vent, list, "inletAirTemp", "Вентиляция", "Температура приточного воздуха", "°C", null, "20");
        AddProp(vent, list, "outletAirTemp", "Вентиляция", "Температура удаляемого паровоздушного агента", "°C", null, "130");
        AddProp(vent, list, "airHeatCapacity", "Вентиляция", "Теплоемкость влажного воздуха", "кДж/(м³·°C)", null, "1,32");

        // Geometry
        AddProp(root, list, "wallsArea", "Конструкция и ограждения", "Площадь стен", "м²", null, "20");
        AddProp(root, list, "vaultArea", "Конструкция и ограждения", "Площадь свода", "м²", null, "15");
        AddProp(root, list, "doorsArea", "Конструкция и ограждения", "Площадь дверей", "м²", null, "5");

        // Legacy compatibility
        AddProp(root, list, "wetMaterialMassFlowKgPerHour", "Материал", "Расход влажного материала", "кг/ч");
    }

    private static void ExtractDrumDryer(JsonElement? root, List<ReportInputParameterItem> list)
    {
        AddProp(root, list, "dryMaterialMass", "Материал", "Производительность по сухому материалу", "кг", null, "8000", "dryMass");
        AddProp(root, list, "initialMoisture", "Материал", "Начальная влажность", "%", null, "12");
        AddProp(root, list, "finalMoisture", "Материал", "Конечная влажность", "%", null, "2");
        AddProp(root, list, "initialMaterialTemp", "Материал", "Начальная температура сырья", "°C", null, "15", "initialTemp");
        AddProp(root, list, "materialBulkDensity", "Материал", "Насыпная плотность материала", "кг/м³", null, "1400");
        AddProp(root, list, "materialHeatCapacity", "Материал", "Удельная теплоёмкость сырья", "кДж/(кг·°C)", null, "0,84", "heatCapacity");

        AddProp(root, list, "airFlowCoefficient", "Сушильный агент", "Коэффициент избытка воздуха (α)", "б/р", null, "1,15", "airExcessRatio");
        AddProp(root, list, "airTemperature", "Сушильный агент", "Температура наружного воздуха", "°C", null, "20", "airTemp");
        AddProp(root, list, "dryingAgentTempIn", "Сушильный агент", "Температура газов на входе в барабан", "°C", null, "600");
        AddProp(root, list, "dryingAgentTempOut", "Сушильный агент", "Температура газов на выходе из барабана", "°C", null, "120");
        AddProp(root, list, "recirculateTemp", "Сушильный агент", "Температура рециркуляционного потока", "°C", null, "180");
        AddProp(root, list, "deltaAlpha", "Сушильный агент", "Приращение коэффициента воздуха (Δα)", "б/р", null, "0,25");

        AddProp(root, list, "drumDiameter", "Конструкция барабана", "Внутренний диаметр барабана", "м", null, "2");
        AddProp(root, list, "drumLength", "Конструкция барабана", "Длина барабана", "м", null, "12");
        AddProp(root, list, "drumWallThickness", "Конструкция барабана", "Толщина стенки барабана", "м", null, "0,012");
        AddProp(root, list, "insulationThickness", "Конструкция барабана", "Толщина изоляции", "м", null, "0,05");
        AddProp(root, list, "drumInclination", "Конструкция барабана", "Угол наклона барабана", "°", null, "3");
        AddProp(root, list, "fillFactor", "Конструкция барабана", "Коэффициент заполнения барабана", "б/р", null, "0,15", "drumFillingRatio");

        AddProp(root, list, "dryingTime", "Режим работы", "Время сушки", "с", null, "3600");
        AddProp(root, list, "rotationSpeed", "Режим работы", "Частота вращения барабана", "об/мин", null, "3", "drumSpeed");
        AddProp(root, list, "materialFeedRate", "Режим работы", "Расход подачи материала", "кг/с", null, "0,5");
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
        JsonElement? parent,
        List<ReportInputParameterItem> list,
        string propName,
        string category,
        string label,
        string unit,
        string? description = null,
        string? defaultValue = null,
        params string[] alternateNames)
    {
        if (parent.HasValue && TryGetPropertyCaseInsensitive(parent.Value, propName, out var propVal))
        {
            var strVal = FormatValue(propVal);
            if (!string.IsNullOrWhiteSpace(strVal))
            {
                list.Add(new ReportInputParameterItem(category, propName, label, strVal, unit, description));
                return;
            }
        }

        if (parent.HasValue && alternateNames != null)
        {
            foreach (var alt in alternateNames)
            {
                if (TryGetPropertyCaseInsensitive(parent.Value, alt, out var altVal))
                {
                    var strVal = FormatValue(altVal);
                    if (!string.IsNullOrWhiteSpace(strVal))
                    {
                        list.Add(new ReportInputParameterItem(category, propName, label, strVal, unit, description));
                        return;
                    }
                }
            }
        }

        if (!string.IsNullOrWhiteSpace(defaultValue))
        {
            list.Add(new ReportInputParameterItem(category, propName, label, defaultValue, unit, description));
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
