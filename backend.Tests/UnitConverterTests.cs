using SmartFridge.Api.Services;

namespace SmartFridge.Tests;

public class UnitConverterTests
{
    [Theory]
    [InlineData("liter", "l")]
    [InlineData(" Liter ", "l")]
    [InlineData("LITER", "l")]
    [InlineData("l", "l")]
    [InlineData(" KG ", "kg")]
    [InlineData("Db", "db")]
    [InlineData("ml", "ml")]
    [InlineData(null, "")]
    public void Normalize_TrimsLowercasesAndMapsLiterToL(string? input, string expected)
    {
        Assert.Equal(expected, UnitConverter.Normalize(input));
    }

    [Theory]
    [InlineData("mass", "g")]
    [InlineData("volume", "ml")]
    [InlineData("count", "db")]
    public void GetBaseUnit_ReturnsCategoryBaseUnit(string category, string expected)
    {
        Assert.Equal(expected, UnitConverter.GetBaseUnit(category));
    }

    [Theory]
    [InlineData("l", "Vaj", "g", "A(z) „Vaj” tömegben (kg, dkg, g) adható meg.")]
    [InlineData("kg", "Tej", "ml", "A(z) „Tej” térfogatban (l, dl, cl, ml) adható meg.")]
    [InlineData("g", "Tojás", "db", "A(z) „Tojás” darabban (db) adható meg.")]
    [InlineData("liter", "Tojás", "db", "A(z) „Tojás” darabban (db) adható meg.")]
    public void GetIngredientUnitError_MismatchedCategory_ReturnsFrontendMessage(
        string unit, string ingredientName, string defaultUnit, string expected)
    {
        Assert.Equal(expected, UnitConverter.GetIngredientUnitError(unit, ingredientName, defaultUnit));
    }

    [Theory]
    [InlineData("dkg", "g")]
    [InlineData("liter", "ml")]
    [InlineData(" DL ", "l")]
    [InlineData("db", "db")]
    // Ismeretlen egységnél nem dönthető el (az egység hibáját külön ellenőrzés jelzi).
    [InlineData("csomag", "g")]
    [InlineData("g", "csomag")]
    public void GetIngredientUnitError_SameCategoryOrUnknown_ReturnsNull(string unit, string defaultUnit)
    {
        Assert.Null(UnitConverter.GetIngredientUnitError(unit, "Alapanyag", defaultUnit));
    }
}
