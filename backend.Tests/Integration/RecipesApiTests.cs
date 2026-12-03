using System.Net;
using System.Net.Http.Json;
using SmartFridge.Api.DTOs;

namespace SmartFridge.Tests.Integration;

public class RecipesApiTests : IntegrationTestBase
{
    [Fact]
    public async Task GetRecipes_Anonymous_HasCaloriesButNoFridgeComparison()
    {
        SeedDefaultData();

        var recipes = await Anonymous.GetFromJsonAsync<List<RecipeResponseDto>>("/api/recipes");

        var omelette = recipes!.Single(r => r.Title == "Sajtos rántotta");
        // #12: 3 tojás × 55 g × 1,55 kcal/g = 255,75 + 50 g sajt × 4,02 = 201 → 456,75
        Assert.Equal(456.75, omelette.TotalCalories, precision: 2);
        Assert.Equal(456.75, omelette.CaloriesPerServing, precision: 2);
        Assert.Null(omelette.CanMake);
        Assert.Null(omelette.MatchedIngredientsCount);
        Assert.Null(omelette.MissingIngredients);
    }

    [Fact]
    public async Task GetRecipe_ById_AndMissing404()
    {
        var egg = AddIngredient("Tojás", "db", 155, 55);
        var recipe = AddRecipe("Főtt tojás", 2, (egg, 2, "db"));

        var found = await Anonymous.GetFromJsonAsync<RecipeResponseDto>($"/api/recipes/{recipe.Id}");
        var missing = await Anonymous.GetAsync("/api/recipes/999");

        Assert.Equal("Főtt tojás", found!.Title);
        Assert.Equal(170.5, found.TotalCalories, precision: 2);
        Assert.Equal(85.25, found.CaloriesPerServing, precision: 2);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal("A keresett recept nem található.", await MessageAsync(missing));
    }

    [Fact]
    public async Task GetRecipe_LoggedIn_ComparesWithOwnFridgeAcrossUnits()
    {
        var milk = AddIngredient("Tej", "ml", 42);
        var flour = AddIngredient("Liszt", "g", 364);
        var recipe = AddRecipe("Palacsinta", 4, (milk, 5, "dl"), (flour, 250, "g"));
        var (client, user) = await RegisterAsync("alice");
        AddFridgeItem(user.Id, "Tej", 1, "l", ingredientId: milk.Id);       // 1000 ml ≥ 500 ml
        AddFridgeItem(user.Id, "liszt", 10, "dkg");                         // név szerint: 100 g < 250 g
        var (_, bob) = await RegisterAsync("bob");
        AddFridgeItem(bob.Id, "Liszt", 1, "kg", ingredientId: flour.Id);    // más hűtője nem számít

        var result = await client.GetFromJsonAsync<RecipeResponseDto>($"/api/recipes/{recipe.Id}");

        Assert.False(result!.CanMake);
        Assert.Equal(1, result.MatchedIngredientsCount);
        var missing = Assert.Single(result.MissingIngredients!);
        Assert.Equal(flour.Id, missing.IngredientId);
        Assert.Equal(150, missing.MissingQuantity, precision: 4);
        Assert.Equal("g", missing.Unit);
    }

    [Fact]
    public async Task AddMissing_RequiresLogin_And404ForUnknownRecipe()
    {
        var anonymous = await Anonymous.PostAsync("/api/recipes/1/add-missing-to-shopping-list", null);
        var client = await LoggedInClientAsync();
        var notFound = await client.PostAsync("/api/recipes/999/add-missing-to-shopping-list", null);

        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, notFound.StatusCode);
    }

    [Fact]
    public async Task AddMissing_CreatesItems_ThenAddsOnlyTheDifference()
    {
        var chicken = AddIngredient("Csirkemell", "g", 165);
        var rice = AddIngredient("Rizs", "g", 130);
        var recipe = AddRecipe("Csirke rizzsel", 2, (chicken, 300, "g"), (rice, 200, "g"));
        var (client, user) = await RegisterAsync("alice");
        AddFridgeItem(user.Id, "Csirkemell", 100, "g", ingredientId: chicken.Id); // hiányzik: 200 g csirke, 200 g rizs
        // #27: a listán már fent lévő, ki nem pipált 0,1 kg csirkét levonja, és csak a különbséget adja hozzá.
        var listItem = await ReadAsync<ShoppingListItemResponseDto>(await client.PostAsJsonAsync("/api/shoppinglist",
            new CreateShoppingListItemRequestDto { IngredientId = chicken.Id, Quantity = 0.1, Unit = "kg" }));

        var first = await client.PostAsync($"/api/recipes/{recipe.Id}/add-missing-to-shopping-list", null);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var added = await ReadAsync<List<ShoppingListItemResponseDto>>(first);
        Assert.Equal(2, added.Count);
        var chickenItem = added.Single(i => i.IngredientId == chicken.Id);
        Assert.Equal(listItem.Id, chickenItem.Id);
        Assert.Equal(0.2, chickenItem.Quantity, precision: 4);
        Assert.Equal("kg", chickenItem.Unit);
        var riceItem = added.Single(i => i.IngredientId == rice.Id);
        Assert.Equal(200, riceItem.Quantity);
        Assert.Equal("g", riceItem.Unit);

        // Másodszor már minden hiányzó fent van a listán: nincs változás.
        var second = await client.PostAsync($"/api/recipes/{recipe.Id}/add-missing-to-shopping-list", null);
        Assert.Empty(await ReadAsync<List<ShoppingListItemResponseDto>>(second));
        Assert.Equal(2, Factory.UseDb(db => db.ShoppingListItems.Count()));
    }

    [Fact]
    public async Task AddMissing_NothingMissing_ReturnsEmptyList()
    {
        var egg = AddIngredient("Tojás", "db", 155, 55);
        var recipe = AddRecipe("Főtt tojás", 1, (egg, 2, "db"));
        var (client, user) = await RegisterAsync("alice");
        AddFridgeItem(user.Id, "Tojás", 6, "db", ingredientId: egg.Id);

        var response = await client.PostAsync($"/api/recipes/{recipe.Id}/add-missing-to-shopping-list", null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(await ReadAsync<List<ShoppingListItemResponseDto>>(response));
        Assert.Equal(0, Factory.UseDb(db => db.ShoppingListItems.Count()));
    }
}
