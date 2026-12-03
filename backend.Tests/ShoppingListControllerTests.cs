using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using SmartFridge.Api.Controllers;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Models;

namespace SmartFridge.Tests;

/// <summary>
/// A ShoppingListController egységkezelése (#14), a kontrollert közvetlenül, beállított felhasználóval hívva.
/// </summary>
public class ShoppingListControllerTests
{
    [Theory]
    [InlineData("kg", "g")]
    [InlineData("liter", "ml")]
    [InlineData("db", "db")]
    public async Task AddItem_UnknownName_CreatesIngredientWithCategoryBaseUnit(string unit, string expectedDefaultUnit)
    {
        using var testDb = new TestDatabase();
        var controller = CreateController(testDb.Context, SeedUser(testDb.Context).Id);

        var result = await controller.AddItem(new CreateShoppingListItemRequestDto { IngredientName = " Zabtej ", Quantity = 1, Unit = unit });

        Assert.Equal(StatusCodes.Status201Created, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.Equal(expectedDefaultUnit, testDb.Context.Ingredients.Single(i => i.Name == "Zabtej").DefaultUnit);
    }

    [Fact]
    public async Task AddItem_NormalizesLiterToL()
    {
        using var testDb = new TestDatabase();
        var controller = CreateController(testDb.Context, SeedUser(testDb.Context).Id);

        var result = await controller.AddItem(new CreateShoppingListItemRequestDto { IngredientName = "Tej", Quantity = 1, Unit = " LITER " });

        var item = Assert.IsType<ShoppingListItemResponseDto>(Assert.IsType<ObjectResult>(result).Value);
        Assert.Equal("l", item.Unit);
    }

    [Fact]
    public async Task AddAndUpdate_UnitNotMatchingIngredient_ReturnBadRequest()
    {
        using var testDb = new TestDatabase();
        var user = SeedUser(testDb.Context);
        var egg = new Ingredient { Name = "Tojás", DefaultUnit = "db", CaloriesPer100 = 155 };
        testDb.Context.Ingredients.Add(egg);
        testDb.Context.SaveChanges();
        var controller = CreateController(testDb.Context, user.Id);
        const string expected = "A(z) „Tojás” darabban (db) adható meg.";

        var byId = await controller.AddItem(new CreateShoppingListItemRequestDto { IngredientId = egg.Id, Quantity = 1, Unit = "kg" });
        var byName = await controller.AddItem(new CreateShoppingListItemRequestDto { IngredientName = "tojás", Quantity = 1, Unit = "l" });
        Assert.Equal(expected, MessageOf(Assert.IsType<BadRequestObjectResult>(byId)));
        Assert.Equal(expected, MessageOf(Assert.IsType<BadRequestObjectResult>(byName)));
        Assert.Empty(testDb.Context.ShoppingListItems);

        var created = await controller.AddItem(new CreateShoppingListItemRequestDto { IngredientId = egg.Id, Quantity = 6, Unit = "db" });
        var id = Assert.IsType<ShoppingListItemResponseDto>(Assert.IsType<ObjectResult>(created).Value).Id;
        var update = await controller.UpdateItem(id, new UpdateShoppingListItemRequestDto { Quantity = 1, Unit = "kg" });

        Assert.Equal(expected, MessageOf(Assert.IsType<BadRequestObjectResult>(update)));
        Assert.Equal("db", testDb.Context.ShoppingListItems.Single().Unit);
    }

    private static string? MessageOf(ObjectResult result) =>
        result.Value?.GetType().GetProperty("message")?.GetValue(result.Value) as string;

    private static User SeedUser(AppDbContext db)
    {
        var user = new User { UserName = "alice", Email = "alice@pelda.hu", PasswordHash = "hash" };
        db.Users.Add(user);
        db.SaveChanges();
        return user;
    }

    private static ShoppingListController CreateController(AppDbContext db, int userId) => new(db)
    {
        ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, userId.ToString())], "Test"))
            }
        }
    };
}
