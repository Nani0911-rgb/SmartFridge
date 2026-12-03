using System.Net;
using System.Net.Http.Json;
using SmartFridge.Api.DTOs;

namespace SmartFridge.Tests.Integration;

public class IngredientsApiTests : IntegrationTestBase
{
    [Fact]
    public async Task GetIngredients_IsPublic_SortedAndSearchable()
    {
        SeedDefaultData();

        var all = (await Anonymous.GetFromJsonAsync<List<IngredientResponseDto>>("/api/ingredients"))!;
        var search = await Anonymous.GetFromJsonAsync<List<IngredientResponseDto>>("/api/ingredients?search=TOJ");

        Assert.Equal(all.Select(i => i.Name).Order(StringComparer.Ordinal), all.Select(i => i.Name));
        var egg = Assert.Single(search!);
        Assert.Equal("Tojás", egg.Name);
        Assert.Equal(55, egg.GramsPerPiece); // #12
    }

    [Fact]
    public async Task Create_WithoutLogin_Returns401()
    {
        var response = await Anonymous.PostAsJsonAsync("/api/ingredients",
            new CreateIngredientRequestDto { Name = "Zsemle", DefaultUnit = "db", CaloriesPer100 = 270, GramsPerPiece = 60 });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Create_Returns201_WithNormalizedUnit()
    {
        var client = await LoggedInClientAsync();

        var response = await client.PostAsJsonAsync("/api/ingredients",
            new CreateIngredientRequestDto { Name = " Zabtej ", DefaultUnit = "Liter", CaloriesPer100 = 45, GramsPerPiece = 10 });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await ReadAsync<IngredientResponseDto>(response);
        Assert.Equal("Zabtej", created.Name);
        Assert.Equal("l", created.DefaultUnit);
        Assert.Null(created.GramsPerPiece); // nem darabos: nem tárolódik
    }

    [Fact]
    public async Task Create_CountUnitWithoutGramsPerPiece_Returns400()
    {
        var client = await LoggedInClientAsync();

        var response = await client.PostAsJsonAsync("/api/ingredients",
            new CreateIngredientRequestDto { Name = "Zsemle", DefaultUnit = "db", CaloriesPer100 = 270 });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("Darabos alapanyagnál meg kell adni egy darab tömegét grammban.", await MessageAsync(response));
    }

    [Fact]
    public async Task Create_Duplicate_Returns409()
    {
        AddIngredient("Vaj", "g", 717);
        var client = await LoggedInClientAsync();

        var response = await client.PostAsJsonAsync("/api/ingredients",
            new CreateIngredientRequestDto { Name = "VAJ", DefaultUnit = "g", CaloriesPer100 = 700 });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("Ez az alapanyag már létezik.", await MessageAsync(response));
    }
}
