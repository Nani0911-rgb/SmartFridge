using System.Net;
using System.Net.Http.Json;
using SmartFridge.Api.DTOs;

namespace SmartFridge.Tests.Integration;

public class ShoppingListApiTests : IntegrationTestBase
{
    private static CreateShoppingListItemRequestDto ByName(string name, double quantity, string unit) =>
        new() { IngredientName = name, Quantity = quantity, Unit = unit };

    [Fact]
    public async Task AllEndpoints_RequireLogin()
    {
        var responses = new[]
        {
            await Anonymous.GetAsync("/api/shoppinglist"),
            await Anonymous.PostAsJsonAsync("/api/shoppinglist", ByName("Tej", 1, "l")),
            await Anonymous.PutAsJsonAsync("/api/shoppinglist/1", new UpdateShoppingListItemRequestDto { Quantity = 1, Unit = "l" }),
            await Anonymous.PatchAsync("/api/shoppinglist/1/toggle", null),
            await Anonymous.DeleteAsync("/api/shoppinglist/1")
        };

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode));
    }

    [Fact]
    public async Task Crud_RoundTrip_UncheckedFirst()
    {
        var milk = AddIngredient("Tej", "ml", 42);
        var client = await LoggedInClientAsync();

        var milkItem = await ReadAsync<ShoppingListItemResponseDto>(await client.PostAsJsonAsync("/api/shoppinglist",
            new CreateShoppingListItemRequestDto { IngredientId = milk.Id, Quantity = 1, Unit = " LITER " }));
        Assert.Equal("Tej", milkItem.IngredientName);
        Assert.Equal("l", milkItem.Unit); // #14

        var bread = await ReadAsync<ShoppingListItemResponseDto>(await client.PostAsJsonAsync("/api/shoppinglist", ByName("Kenyér", 500, "g")));

        var toggled = await ReadAsync<ShoppingListItemResponseDto>(await client.PatchAsync($"/api/shoppinglist/{milkItem.Id}/toggle", null));
        Assert.True(toggled.IsChecked);
        var list = await client.GetFromJsonAsync<List<ShoppingListItemResponseDto>>("/api/shoppinglist");
        Assert.Equal([bread.Id, milkItem.Id], list!.Select(i => i.Id));

        var update = await client.PutAsJsonAsync($"/api/shoppinglist/{bread.Id}",
            new UpdateShoppingListItemRequestDto { Quantity = 1, Unit = "kg", IsChecked = false });
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        Assert.Equal("kg", (await ReadAsync<ShoppingListItemResponseDto>(update)).Unit);

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/shoppinglist/{bread.Id}")).StatusCode);
        Assert.Single((await client.GetFromJsonAsync<List<ShoppingListItemResponseDto>>("/api/shoppinglist"))!);
    }

    [Theory]
    [InlineData("kg", "g")]
    [InlineData("dl", "ml")]
    [InlineData("db", "db")]
    public async Task Add_UnknownName_CreatesIngredientWithBaseUnit(string unit, string expectedDefaultUnit)
    {
        var client = await LoggedInClientAsync();

        var response = await client.PostAsJsonAsync("/api/shoppinglist", ByName(" Zabtej ", 1, unit));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var ingredients = await Anonymous.GetFromJsonAsync<List<IngredientResponseDto>>("/api/ingredients");
        Assert.Equal(expectedDefaultUnit, Assert.Single(ingredients!, i => i.Name == "Zabtej").DefaultUnit);
    }

    [Fact]
    public async Task Add_InvalidRequests_Return400()
    {
        var egg = AddIngredient("Tojás", "db", 155, 55);
        var client = await LoggedInClientAsync();

        var mismatch = await client.PostAsJsonAsync("/api/shoppinglist",
            new CreateShoppingListItemRequestDto { IngredientId = egg.Id, Quantity = 1, Unit = "kg" });
        var unknownId = await client.PostAsJsonAsync("/api/shoppinglist",
            new CreateShoppingListItemRequestDto { IngredientId = 999, Quantity = 1, Unit = "kg" });
        var noIngredient = await client.PostAsJsonAsync("/api/shoppinglist",
            new CreateShoppingListItemRequestDto { Quantity = 1, Unit = "kg" });
        var zero = await client.PostAsJsonAsync("/api/shoppinglist", ByName("Tej", 0, "l"));

        Assert.Equal("A(z) „Tojás” darabban (db) adható meg.", await MessageAsync(mismatch));
        Assert.Equal("A megadott alapanyag nem található.", await MessageAsync(unknownId));
        Assert.Equal("Az alapanyag azonosítója vagy neve kötelező.", await MessageAsync(noIngredient));
        Assert.Equal("A mennyiségnek nagyobbnak kell lennie 0-nál.", await MessageAsync(zero));
        Assert.All([mismatch, unknownId, noIngredient, zero], r => Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode));
    }

    [Fact]
    public async Task MissingItem_Returns404()
    {
        var client = await LoggedInClientAsync();

        var responses = new[]
        {
            await client.PutAsJsonAsync("/api/shoppinglist/999", new UpdateShoppingListItemRequestDto { Quantity = 1, Unit = "l" }),
            await client.PatchAsync("/api/shoppinglist/999/toggle", null),
            await client.DeleteAsync("/api/shoppinglist/999")
        };

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.NotFound, r.StatusCode));
    }

    [Fact]
    public async Task OtherUsersItem_IsHidden_AndReturns403()
    {
        var bob = await LoggedInClientAsync("bob");
        var bobsItem = await ReadAsync<ShoppingListItemResponseDto>(await bob.PostAsJsonAsync("/api/shoppinglist", ByName("Vaj", 250, "g")));
        var alice = await LoggedInClientAsync("alice");

        Assert.Empty((await alice.GetFromJsonAsync<List<ShoppingListItemResponseDto>>("/api/shoppinglist"))!);
        var responses = new[]
        {
            await alice.PutAsJsonAsync($"/api/shoppinglist/{bobsItem.Id}", new UpdateShoppingListItemRequestDto { Quantity = 1, Unit = "g" }),
            await alice.PatchAsync($"/api/shoppinglist/{bobsItem.Id}/toggle", null),
            await alice.DeleteAsync($"/api/shoppinglist/{bobsItem.Id}")
        };

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode));
        Assert.Equal(250, Factory.UseDb(db => db.ShoppingListItems.Single().Quantity));
    }
}
