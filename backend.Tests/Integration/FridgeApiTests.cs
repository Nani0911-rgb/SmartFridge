using System.Net;
using System.Net.Http.Json;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Services;

namespace SmartFridge.Tests.Integration;

public class FridgeApiTests : IntegrationTestBase
{
    private static FridgeItemRequestDto NewItem(string name = "Kefir", double quantity = 1, string unit = "l", int? ingredientId = null) => new()
    {
        Name = name,
        Quantity = quantity,
        Unit = unit,
        ExpirationDate = new DateOnly(2026, 12, 20),
        CaloriesPer100 = 42,
        IngredientId = ingredientId
    };

    [Fact]
    public async Task AllEndpointsExceptConvert_RequireLogin()
    {
        var responses = new[]
        {
            await Anonymous.GetAsync("/api/fridge"),
            await Anonymous.PostAsJsonAsync("/api/fridge", NewItem()),
            await Anonymous.PutAsJsonAsync("/api/fridge/1", NewItem()),
            await Anonymous.DeleteAsync("/api/fridge/1")
        };

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode));
        Assert.Equal("Bejelentkezés szükséges.", await MessageAsync(responses[0]));
    }

    [Theory]
    [InlineData("kg", "kg", 1500)]
    [InlineData("%20KG%20", "kg", 1500)]
    [InlineData("Liter", "l", 1500)]
    [InlineData("dl", "dl", 150)]
    public async Task Convert_IsPublic_AndReturnsNormalizedUnit(string unit, string expectedUnit, double expectedConverted)
    {
        var response = await Anonymous.GetAsync($"/api/fridge/convert?quantity=1.5&unit={unit}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await ReadAsync<ConvertResponse>(response);
        Assert.Equal(1.5, result.Quantity);
        Assert.Equal(expectedUnit, result.Unit); // #44: a normalizált egység
        Assert.Equal(expectedConverted, result.Converted, precision: 6);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("-2")]
    public async Task Convert_NonPositiveQuantity_Returns400(string quantity)
    {
        var response = await Anonymous.GetAsync($"/api/fridge/convert?quantity={quantity}&unit=kg");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("A mennyiségnek nagyobbnak kell lennie 0-nál.", await MessageAsync(response));
    }

    [Theory]
    [InlineData("csomag")]
    [InlineData("")]
    public async Task Convert_UnknownUnit_Returns400(string unit)
    {
        var response = await Anonymous.GetAsync($"/api/fridge/convert?quantity=1&unit={unit}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(UnitConverter.InvalidUnitMessage, await MessageAsync(response));
    }

    private sealed record ConvertResponse(double Quantity, string Unit, double Converted);

    [Fact]
    public async Task Crud_RoundTrip()
    {
        var (client, user) = await RegisterAsync("alice");

        var post = await client.PostAsJsonAsync("/api/fridge", NewItem("Kefir", 1, " Liter "));
        Assert.Equal(HttpStatusCode.Created, post.StatusCode); // #44: mint a többi létrehozás
        var created = await ReadAsync<FridgeItemResponseDto>(post);
        Assert.Equal(user.Id, created.UserId);
        Assert.Equal("l", created.Unit); // #14: normalizálva

        var list = await client.GetFromJsonAsync<List<FridgeItemResponseDto>>("/api/fridge");
        Assert.Equal("Kefir", Assert.Single(list!).Name);

        var update = await client.PutAsJsonAsync($"/api/fridge/{created.Id}", NewItem("Kefir (light)", 0.5, "l"));
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        Assert.Equal(0.5, (await ReadAsync<FridgeItemResponseDto>(update)).Quantity);

        var delete = await client.DeleteAsync($"/api/fridge/{created.Id}");
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Empty((await client.GetFromJsonAsync<List<FridgeItemResponseDto>>("/api/fridge"))!);
    }

    [Fact]
    public async Task UpdateAndDelete_Missing_Return404()
    {
        var client = await LoggedInClientAsync();

        var update = await client.PutAsJsonAsync("/api/fridge/999", NewItem());
        var delete = await client.DeleteAsync("/api/fridge/999");

        Assert.Equal(HttpStatusCode.NotFound, update.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
        Assert.Equal("A keresett élelmiszer nem található.", await MessageAsync(delete));
    }

    [Fact]
    public async Task OtherUsersItem_IsHidden_AndReturns403()
    {
        var (_, bob) = await RegisterAsync("bob");
        var bobsItem = AddFridgeItem(bob.Id, "Bob vaja", 250, "g");
        var alice = await LoggedInClientAsync("alice");

        Assert.Empty((await alice.GetFromJsonAsync<List<FridgeItemResponseDto>>("/api/fridge"))!);
        var update = await alice.PutAsJsonAsync($"/api/fridge/{bobsItem.Id}", NewItem("Ellopott vaj", 1, "g"));
        var delete = await alice.DeleteAsync($"/api/fridge/{bobsItem.Id}");

        Assert.Equal(HttpStatusCode.Forbidden, update.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
        Assert.Equal("Nincs jogosultságod ehhez a tételhez.", await MessageAsync(delete));
        Assert.Equal("Bob vaja", Factory.UseDb(db => db.FoodItems.Single().Name));
    }

    [Theory]
    [InlineData("", 1, "l", "Az élelmiszer neve kötelező.")]
    [InlineData("Kefir", 0, "l", "A mennyiségnek nagyobbnak kell lennie 0-nál.")]
    [InlineData("Kefir", 1, "csomag", null)] // null: UnitConverter.InvalidUnitMessage
    public async Task Add_InvalidInput_Returns400(string name, double quantity, string unit, string? expected)
    {
        var client = await LoggedInClientAsync();

        var response = await client.PostAsJsonAsync("/api/fridge", NewItem(name, quantity, unit));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(expected ?? UnitConverter.InvalidUnitMessage, await MessageAsync(response));
    }

    [Fact]
    public async Task Add_UnitNotMatchingIngredient_Returns400()
    {
        var butter = AddIngredient("Vaj", "g", 717);
        var client = await LoggedInClientAsync();

        var byId = await client.PostAsJsonAsync("/api/fridge", NewItem("Vaj", 1, "l", butter.Id));
        var byName = await client.PostAsJsonAsync("/api/fridge", NewItem("vaj", 2, "dl"));
        var unknownId = await client.PostAsJsonAsync("/api/fridge", NewItem("Kefir", 1, "l", 9999));

        Assert.Equal("A(z) „Vaj” tömegben (kg, dkg, g) adható meg.", await MessageAsync(byId));
        Assert.Equal("A(z) „Vaj” tömegben (kg, dkg, g) adható meg.", await MessageAsync(byName));
        Assert.Equal("A megadott alapanyag nem található.", await MessageAsync(unknownId));
    }

    [Fact]
    public async Task Add_LinksIngredientByName()
    {
        var butter = AddIngredient("Vaj", "g", 717);
        var client = await LoggedInClientAsync();

        var created = await ReadAsync<FridgeItemResponseDto>(await client.PostAsJsonAsync("/api/fridge", NewItem(" VAJ ", 25, "dkg")));

        Assert.Equal(butter.Id, created.IngredientId);
    }
}
