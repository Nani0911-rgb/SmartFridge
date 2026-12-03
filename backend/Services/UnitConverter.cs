namespace SmartFridge.Api.Services;

public static class UnitConverter
{
    public static readonly string[] AllowedUnits = ["kg", "dkg", "g", "liter", "l", "dl", "cl", "ml", "db"];

    public static string InvalidUnitMessage =>
        $"Érvénytelen mértékegység. Engedélyezett: {string.Join(", ", AllowedUnits)}.";

    public static bool IsSupportedUnit(string? unit) =>
        TryGetUnitInfo(unit, out _, out _);

    /// <summary>
    /// A mentendő egység egységes alakja: szóközök nélkül, kisbetűvel, a „liter” írásmód „l”-ként.
    /// Mentés előtt mindig ezt használd (hűtő, bevásárlólista, alapanyag).
    /// </summary>
    public static string Normalize(string? unit)
    {
        var normalized = unit?.Trim().ToLowerInvariant() ?? string.Empty;
        return normalized == "liter" ? "l" : normalized;
    }

    /// <summary>A kategória alapegysége (tömeg → g, térfogat → ml, darab → db).</summary>
    public static string GetBaseUnit(string category) => category switch
    {
        "mass" => "g",
        "volume" => "ml",
        "count" => "db",
        _ => throw new ArgumentException($"Ismeretlen mértékegység-kategória: {category}")
    };

    /// <summary>
    /// Ha a megadott egység kategóriája nem egyezik az alapanyag alapértelmezett egységéével, a hibaüzenet
    /// (szó szerint, mint a frontend <c>units.ts</c>-ében), pl. „A(z) „Vaj” tömegben (kg, dkg, g) adható meg.”;
    /// egyezés esetén – vagy ha bármelyik egység ismeretlen, így nem dönthető el – null.
    /// </summary>
    public static string? GetIngredientUnitError(string? unit, string ingredientName, string? ingredientDefaultUnit)
    {
        if (!TryGetUnitInfo(unit, out var unitCategory, out _) ||
            !TryGetUnitInfo(ingredientDefaultUnit, out var ingredientCategory, out _) ||
            unitCategory == ingredientCategory)
        {
            return null;
        }

        var (categoryName, units) = ingredientCategory switch
        {
            "mass" => ("tömegben", "kg, dkg, g"),
            "volume" => ("térfogatban", "l, dl, cl, ml"),
            _ => ("darabban", "db")
        };
        return $"A(z) „{ingredientName}” {categoryName} ({units}) adható meg.";
    }

    public static string GetUnitCategory(string unit)
    {
        if (!TryGetUnitInfo(unit, out var category, out _))
        {
            throw CreateUnsupportedUnitException(unit);
        }

        return category;
    }

    public static double ToBaseUnit(double quantity, string unit)
    {
        if (!TryGetUnitInfo(unit, out _, out var factor))
        {
            throw CreateUnsupportedUnitException(unit);
        }

        return quantity * factor;
    }

    public static double FromBaseUnit(double baseQuantity, string targetUnit)
    {
        if (!TryGetUnitInfo(targetUnit, out _, out var factor))
        {
            throw CreateUnsupportedUnitException(targetUnit);
        }

        return baseQuantity / factor;
    }

    public static double ConvertBetween(double quantity, string fromUnit, string toUnit)
    {
        var fromCategory = GetUnitCategory(fromUnit);
        var toCategory = GetUnitCategory(toUnit);
        if (fromCategory != toCategory)
        {
            throw new ArgumentException($"A(z) '{fromUnit}' és '{toUnit}' mértékegységek nem átválthatók egymásba.");
        }

        var baseQuantity = ToBaseUnit(quantity, fromUnit);
        return FromBaseUnit(baseQuantity, toUnit);
    }

    private static bool TryGetUnitInfo(string? unit, out string category, out double factor)
    {
        if (string.IsNullOrWhiteSpace(unit))
        {
            category = string.Empty;
            factor = 0;
            return false;
        }

        switch (unit.Trim().ToLowerInvariant())
        {
            case "kg":
                category = "mass";
                factor = 1000;
                return true;
            case "dkg":
                category = "mass";
                factor = 10;
                return true;
            case "g":
                category = "mass";
                factor = 1;
                return true;
            case "liter":
            case "l":
                category = "volume";
                factor = 1000;
                return true;
            case "dl":
                category = "volume";
                factor = 100;
                return true;
            case "cl":
                category = "volume";
                factor = 10;
                return true;
            case "ml":
                category = "volume";
                factor = 1;
                return true;
            case "db":
                category = "count";
                factor = 1;
                return true;
            default:
                category = string.Empty;
                factor = 0;
                return false;
        }
    }

    private static ArgumentException CreateUnsupportedUnitException(string? unit) =>
        string.IsNullOrWhiteSpace(unit)
            ? new ArgumentException("A mértékegység megadása kötelező.")
            : new ArgumentException($"Ismeretlen mértékegység: {unit}");
}
