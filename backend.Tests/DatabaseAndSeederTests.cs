using Microsoft.EntityFrameworkCore;
using SmartFridge.Api.Data;
using SmartFridge.Api.Models;

namespace SmartFridge.Tests;

public class DatabaseAndSeederTests
{
    [Fact]
    public void DbSeeder_PopulatesInitialData()
    {
        using var testDb = new TestDatabase();

        DbSeeder.Seed(testDb.Context);

        Assert.Contains(testDb.Context.Users, u => u.Email == "teszt@smartfridge.hu");
        Assert.NotEmpty(testDb.Context.Ingredients);
        Assert.NotEmpty(testDb.Context.FoodItems);
        Assert.NotEmpty(testDb.Context.Recipes);
    }

    [Fact]
    public void DbSeeder_SecondRun_DoesNotDuplicateData()
    {
        using var testDb = new TestDatabase();

        DbSeeder.Seed(testDb.Context);
        var userCount = testDb.Context.Users.Count();
        var ingredientCount = testDb.Context.Ingredients.Count();
        var recipeCount = testDb.Context.Recipes.Count();

        DbSeeder.Seed(testDb.Context);

        Assert.Equal(userCount, testDb.Context.Users.Count());
        Assert.Equal(ingredientCount, testDb.Context.Ingredients.Count());
        Assert.Equal(recipeCount, testDb.Context.Recipes.Count());
    }

    [Fact]
    public void User_DuplicateEmail_ThrowsDbUpdateException()
    {
        using var testDb = new TestDatabase();

        testDb.Context.Users.Add(new User
        {
            UserName = "user1",
            Email = "egyedi@smartfridge.hu",
            PasswordHash = "hash1"
        });
        testDb.Context.SaveChanges();

        testDb.Context.Users.Add(new User
        {
            UserName = "user2",
            Email = "egyedi@smartfridge.hu",
            PasswordHash = "hash2"
        });

        Assert.Throws<DbUpdateException>(() => testDb.Context.SaveChanges());
    }

    [Fact]
    public void Ingredient_DuplicateName_ThrowsDbUpdateException()
    {
        using var testDb = new TestDatabase();

        testDb.Context.Ingredients.Add(new Ingredient
        {
            Name = "Avokádó",
            DefaultUnit = "db",
            CaloriesPer100 = 160
        });
        testDb.Context.SaveChanges();

        testDb.Context.Ingredients.Add(new Ingredient
        {
            Name = "Avokádó",
            DefaultUnit = "g",
            CaloriesPer100 = 160
        });

        Assert.Throws<DbUpdateException>(() => testDb.Context.SaveChanges());
    }

    [Fact]
    public void ShoppingListItem_AddToggleAndDelete_WorksCorrectly()
    {
        using var testDb = new TestDatabase();
        DbSeeder.Seed(testDb.Context);

        var user = testDb.Context.Users.First();
        var ingredient = testDb.Context.Ingredients.First();

        // Hozzáadás
        var item = new ShoppingListItem
        {
            UserId = user.Id,
            IngredientId = ingredient.Id,
            Quantity = 250,
            Unit = "g",
            IsChecked = false
        };
        testDb.Context.ShoppingListItems.Add(item);
        testDb.Context.SaveChanges();

        // Pipálás (toggle)
        var saved = testDb.Context.ShoppingListItems.Single(s => s.Id == item.Id);
        saved.IsChecked = !saved.IsChecked;
        testDb.Context.SaveChanges();

        Assert.True(testDb.Context.ShoppingListItems.Single(s => s.Id == item.Id).IsChecked);

        // Törlés
        testDb.Context.ShoppingListItems.Remove(saved);
        testDb.Context.SaveChanges();

        Assert.DoesNotContain(testDb.Context.ShoppingListItems, s => s.Id == item.Id);
    }
}