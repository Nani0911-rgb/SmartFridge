using System.Net;
using System.Net.Http.Json;
using SmartFridge.Api.DTOs;

namespace SmartFridge.Tests.Integration;

/// <summary>
/// A bemutató mintaadatai (DbSeeder) a tesztfiókkal, a valódi végpontokon keresztül: a receptek
/// állapota, a lejárati értesítések és a bevásárlólista.
/// </summary>
public class SeedDataApiTests : IntegrationTestBase
{
    private async Task<HttpClient> LoginAsTestUserAsync()
    {
        // A seed a valódi mai naphoz számolja a lejáratokat, ezért a szerver óráját is ahhoz igazítjuk.
        Factory.Clock.Advance(DateTimeOffset.UtcNow - Factory.Clock.GetUtcNow());
        SeedDefaultData();
        var client = Factory.CreateCookieClient();
        var login = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequestDto { Email = "teszt@smartfridge.hu", Password = "HutoTeszt#2026" });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        return client;
    }

    [Fact]
    public async Task Recipes_MixOfMakeable_FewMissing_AndManyMissing()
    {
        var client = await LoginAsTestUserAsync();

        var recipes = (await client.GetFromJsonAsync<List<RecipeResponseDto>>("/api/recipes"))!;
        var missingCounts = recipes.ToDictionary(r => r.Title, r => r.MissingIngredients!.Count);

        Assert.Equal(8, recipes.Count);
        Assert.Equal(new Dictionary<string, int>
        {
            ["Sajtos rántotta"] = 0,
            ["Sült burgonya hagymával"] = 0,     // kg a hűtőben, g a receptben; dl ↔ cl
            ["Sonkás omlett"] = 0,               // dkg ↔ dkg, g
            ["Csirkemell rizzsel"] = 1,
            ["Almás zabkása"] = 1,               // tej: ml + l a hűtőben, dl a receptben
            ["Palacsinta"] = 2,
            ["Paradicsomos tészta"] = 3,
            ["Gyümölcssaláta joghurttal"] = 4
        }, missingCounts);
        Assert.All(recipes, r => Assert.Equal(r.MissingIngredients!.Count == 0, r.CanMake));
        Assert.All(recipes, r => Assert.True(r.TotalCalories > 0, r.Title));
        // Az új receptek elkészítése soronként (a két eredeti, tesztek által használt recepté egysoros).
        Assert.All(recipes.Where(r => r.Title is not ("Sajtos rántotta" or "Csirkemell rizzsel")),
            r => Assert.Contains("\n", r.Instructions));
    }

    [Fact]
    public async Task Notifications_AreCreatedForExpiredAndExpiringItems()
    {
        var client = await LoginAsTestUserAsync();

        var notifications = (await client.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications"))!;

        // 1 lejárt (Joghurt) és 3 napon belül lejáró (Sonka, Tej, Csirkemell).
        Assert.Equal(
            ["Csirkemell", "Joghurt", "Sonka", "Tej"],
            notifications.Select(n => n.FoodItemName!).Order(StringComparer.Ordinal));
        Assert.Contains(notifications, n => n.Message == "A(z) Joghurt lejárt!");
    }

    [Fact]
    public async Task FridgeAndShoppingList_HaveTheDemoItems()
    {
        var client = await LoginAsTestUserAsync();

        var fridge = (await client.GetFromJsonAsync<List<FridgeItemResponseDto>>("/api/fridge"))!;
        var shopping = (await client.GetFromJsonAsync<List<ShoppingListItemResponseDto>>("/api/shoppinglist"))!;
        var ingredients = (await client.GetFromJsonAsync<List<IngredientResponseDto>>("/api/ingredients"))!;

        Assert.Equal(12, fridge.Count);
        Assert.Superset(new HashSet<string> { "kg", "dkg", "g", "l", "dl", "db" }, fridge.Select(i => i.Unit).ToHashSet());
        Assert.Equal(4, shopping.Count);
        Assert.Equal("Kenyér", Assert.Single(shopping, i => i.IsChecked).IngredientName);
        Assert.Equal(22, ingredients.Count);
        // Darabos alapanyagnál mindig van darabtömeg (#12), másnál nincs.
        Assert.All(ingredients, i => Assert.Equal(i.DefaultUnit == "db", i.GramsPerPiece is > 0));
    }
}
