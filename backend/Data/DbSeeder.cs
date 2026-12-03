using Microsoft.AspNetCore.Identity;
using SmartFridge.Api.Models;

namespace SmartFridge.Api.Data;

public static class DbSeeder
{
    public static void Seed(AppDbContext context)
    {
        if (context.Users.Any() || context.Ingredients.Any())
        {
            return;
        }

        var testUser = new User
        {
            UserName = "teszt_elek",
            Email = "teszt@smartfridge.hu",
            PasswordHash = new PasswordHasher<User>().HashPassword(null!, "HutoTeszt#2026")
        };
        context.Users.Add(testUser);

        var ingredients = new List<Ingredient>
        {
            new() { Name = "Tojás", DefaultUnit = "db", CaloriesPer100 = 155, GramsPerPiece = 55 },
            new() { Name = "Tej", DefaultUnit = "ml", CaloriesPer100 = 42 },
            new() { Name = "Liszt", DefaultUnit = "g", CaloriesPer100 = 364 },
            new() { Name = "Csirkemell", DefaultUnit = "g", CaloriesPer100 = 165 },
            new() { Name = "Rizs", DefaultUnit = "g", CaloriesPer100 = 130 },
            new() { Name = "Sajt", DefaultUnit = "g", CaloriesPer100 = 402 },
            new() { Name = "Paradicsom", DefaultUnit = "g", CaloriesPer100 = 18 },
            new() { Name = "Vaj", DefaultUnit = "g", CaloriesPer100 = 717 }
        };
        context.Ingredients.AddRange(ingredients);
        context.SaveChanges();

        var tojas = ingredients[0];
        var tej = ingredients[1];
        var liszt = ingredients[2];
        var csirke = ingredients[3];
        var rizs = ingredients[4];
        var sajt = ingredients[5];

        var foodItems = new List<FridgeItem>
        {
            new()
            {
                Name = tojas.Name,
                Quantity = 6,
                Unit = "db",
                ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(5)),
                CaloriesPer100 = tojas.CaloriesPer100,
                UserId = testUser.Id,
                IngredientId = tojas.Id
            },
            new()
            {
                Name = tej.Name,
                Quantity = 1000,
                Unit = "ml",
                ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
                CaloriesPer100 = tej.CaloriesPer100,
                UserId = testUser.Id,
                IngredientId = tej.Id
            },
            new()
            {
                Name = csirke.Name,
                Quantity = 500,
                Unit = "g",
                ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(3)),
                CaloriesPer100 = csirke.CaloriesPer100,
                UserId = testUser.Id,
                IngredientId = csirke.Id
            }
        };
        context.FoodItems.AddRange(foodItems);

        var rantotta = new Recipe
        {
            Title = "Sajtos rántotta",
            Description = "Gyors, fehérjedús reggeli.",
            Instructions = "Verd fel a tojásokat, süsd meg, a végén szórd meg reszelt sajttal.",
            Servings = 1,
            RecipeIngredients =
            [
                new RecipeIngredient { IngredientId = tojas.Id, Quantity = 3, Unit = "db" },
                new RecipeIngredient { IngredientId = sajt.Id, Quantity = 50, Unit = "g" }
            ]
        };

        var csirkeRizs = new Recipe
        {
            Title = "Csirkemell rizzsel",
            Description = "Egyszerű ebéd alapanyagokból.",
            Instructions = "Süsd meg a csirkemellet, főzd meg a rizst, majd tálald együtt.",
            Servings = 2,
            RecipeIngredients =
            [
                new RecipeIngredient { IngredientId = csirke.Id, Quantity = 300, Unit = "g" },
                new RecipeIngredient { IngredientId = rizs.Id, Quantity = 200, Unit = "g" }
            ]
        };
        context.Recipes.AddRange(rantotta, csirkeRizs);

        context.ShoppingListItems.Add(new ShoppingListItem
        {
            UserId = testUser.Id,
            IngredientId = liszt.Id,
            Quantity = 1000,
            Unit = "g",
            IsChecked = false
        });

        context.SaveChanges();
    }
}