using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using SmartFridge.Api.Controllers;
using SmartFridge.Api.DTOs;

namespace SmartFridge.Tests;

/// <summary>Alapanyag létrehozása: a darabos alapanyagnál kötelező egy darab tömege (#12).</summary>
public class IngredientsControllerTests
{
    [Theory]
    [InlineData(null)]
    [InlineData(0.0)]
    [InlineData(-5.0)]
    public async Task Create_CountUnitWithoutPositiveGramsPerPiece_ReturnsBadRequest(double? gramsPerPiece)
    {
        using var testDb = new TestDatabase();

        var result = await new IngredientsController(testDb.Context).CreateIngredient(
            new CreateIngredientRequestDto { Name = "Zsemle", DefaultUnit = "db", CaloriesPer100 = 270, GramsPerPiece = gramsPerPiece });

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(
            "Darabos alapanyagnál meg kell adni egy darab tömegét grammban.",
            badRequest.Value?.GetType().GetProperty("message")?.GetValue(badRequest.Value));
        Assert.Empty(testDb.Context.Ingredients);
    }

    [Theory]
    [InlineData("db", 60.0, 60.0)]
    // Nem darabos alapanyagnál a darabtömeg nem tárolódik.
    [InlineData("g", 60.0, null)]
    [InlineData("ml", null, null)]
    public async Task Create_StoresGramsPerPieceOnlyForCountUnit(string defaultUnit, double? gramsPerPiece, double? expected)
    {
        using var testDb = new TestDatabase();

        var result = await new IngredientsController(testDb.Context).CreateIngredient(
            new CreateIngredientRequestDto { Name = "Zsemle", DefaultUnit = defaultUnit, CaloriesPer100 = 270, GramsPerPiece = gramsPerPiece });

        var created = Assert.IsType<ObjectResult>(result);
        Assert.Equal(StatusCodes.Status201Created, created.StatusCode);
        Assert.Equal(expected, Assert.IsType<IngredientResponseDto>(created.Value).GramsPerPiece);
        Assert.Equal(expected, testDb.Context.Ingredients.Single().GramsPerPiece);
    }
}
