using System.Net;
using System.Net.Http.Json;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Models;

namespace SmartFridge.Tests.Integration;

/// <summary>
/// Az integrációs tesztek közös alapja. Az xUnit minden teszthez új példányt hoz létre, így minden
/// teszt saját factory-t, és ezzel saját, üres adatbázist kap: a tesztek egymástól függetlenek.
/// </summary>
public abstract class IntegrationTestBase : IDisposable
{
    protected const string DefaultPassword = "Jelszo#123";

    protected CustomWebApplicationFactory Factory { get; } = new();

    /// <summary>Bejelentkezés nélküli kliens.</summary>
    protected HttpClient Anonymous => _anonymous ??= Factory.CreateCookieClient();
    private HttpClient? _anonymous;

    /// <summary>Új felhasználó regisztrálása; a visszaadott kliens a sütivel már bejelentkezett.</summary>
    protected async Task<(HttpClient Client, UserResponseDto User)> RegisterAsync(string userName = "alice", string? email = null)
    {
        var client = Factory.CreateCookieClient();
        var response = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequestDto
        {
            UserName = userName,
            Email = email ?? $"{userName}@pelda.hu",
            Password = DefaultPassword
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var user = await response.Content.ReadFromJsonAsync<UserResponseDto>();
        return (client, user!);
    }

    /// <summary>Bejelentkezett kliens egy új felhasználóval.</summary>
    protected async Task<HttpClient> LoggedInClientAsync(string userName = "alice") => (await RegisterAsync(userName)).Client;

    /// <summary>Az alkalmazás saját mintaadatai (seed): teszt felhasználó, alapanyagok, receptek.</summary>
    protected void SeedDefaultData() => Factory.UseDb(DbSeeder.Seed);

    protected Ingredient AddIngredient(string name, string defaultUnit, double caloriesPer100, double? gramsPerPiece = null) =>
        Factory.UseDb(db =>
        {
            var ingredient = new Ingredient { Name = name, DefaultUnit = defaultUnit, CaloriesPer100 = caloriesPer100, GramsPerPiece = gramsPerPiece };
            db.Ingredients.Add(ingredient);
            db.SaveChanges();
            return ingredient;
        });

    protected FridgeItem AddFridgeItem(int userId, string name, double quantity, string unit, int daysUntilExpiration = 10, int? ingredientId = null) =>
        Factory.UseDb(db =>
        {
            var item = new FridgeItem
            {
                Name = name,
                Quantity = quantity,
                Unit = unit,
                ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(daysUntilExpiration),
                CaloriesPer100 = 100,
                UserId = userId,
                IngredientId = ingredientId
            };
            db.FoodItems.Add(item);
            db.SaveChanges();
            return item;
        });

    protected Recipe AddRecipe(string title, int servings, params (Ingredient Ingredient, double Quantity, string Unit)[] ingredients) =>
        Factory.UseDb(db =>
        {
            var recipe = new Recipe
            {
                Title = title,
                Description = "Teszt recept.",
                Instructions = "Készítsd el.",
                Servings = servings,
                RecipeIngredients = ingredients
                    .Select(i => new RecipeIngredient { IngredientId = i.Ingredient.Id, Quantity = i.Quantity, Unit = i.Unit })
                    .ToList()
            };
            db.Recipes.Add(recipe);
            db.SaveChanges();
            return recipe;
        });

    protected static async Task<string?> MessageAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<MessageResponse>())?.Message;

    protected static async Task<T> ReadAsync<T>(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<T>())!;

    public void Dispose()
    {
        _anonymous?.Dispose();
        Factory.Dispose();
        GC.SuppressFinalize(this);
    }

    private sealed record MessageResponse(string? Message);
}
