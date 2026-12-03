using System.Reflection;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using SmartFridge.Api.Controllers;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Models;

namespace SmartFridge.Tests;

/// <summary>
/// A FridgeController jogosultságkezelése (#10). A kontrollert közvetlenül, beállított
/// felhasználóval hívjuk; a teljes HTTP-folyamat (süti → 401) tesztje a #16 (WebApplicationFactory).
/// </summary>
public class FridgeControllerTests
{
    [Fact]
    public void Controller_RequiresAuthorization_ExceptConvert()
    {
        Assert.NotNull(typeof(FridgeController).GetCustomAttribute<AuthorizeAttribute>());

        var convert = typeof(FridgeController).GetMethod(nameof(FridgeController.Convert))!;
        Assert.NotNull(convert.GetCustomAttribute<AllowAnonymousAttribute>());
    }

    [Fact]
    public void IngredientsController_PostRequiresAuthorization_GetIsPublic()
    {
        var type = typeof(IngredientsController);
        Assert.Null(type.GetCustomAttribute<AuthorizeAttribute>());
        Assert.NotNull(type.GetMethod(nameof(IngredientsController.CreateIngredient))!.GetCustomAttribute<AuthorizeAttribute>());
        Assert.Null(type.GetMethod(nameof(IngredientsController.GetIngredients))!.GetCustomAttribute<AuthorizeAttribute>());
    }

    [Fact]
    public void RequestDto_HasNoUserId()
    {
        Assert.Null(typeof(FridgeItemRequestDto).GetProperty("UserId"));
    }

    [Fact]
    public async Task GetItems_WithoutUser_ReturnsUnauthorized()
    {
        using var testDb = new TestDatabase();
        var controller = CreateController(testDb.Context, userId: null);

        var result = await controller.GetItems();

        Assert.IsType<UnauthorizedObjectResult>(result);
    }

    [Fact]
    public async Task GetItems_ReturnsOnlyOwnItems()
    {
        using var testDb = new TestDatabase();
        var (alice, bob) = SeedUsers(testDb.Context);
        testDb.Context.FoodItems.AddRange(
            new FridgeItem { Name = "Alice teje", Quantity = 1, Unit = "l", UserId = alice.Id },
            new FridgeItem { Name = "Bob vaja", Quantity = 250, Unit = "g", UserId = bob.Id });
        testDb.Context.SaveChanges();

        var result = await CreateController(testDb.Context, alice.Id).GetItems();

        var items = Assert.IsAssignableFrom<IEnumerable<FridgeItemResponseDto>>(Assert.IsType<OkObjectResult>(result).Value);
        var item = Assert.Single(items);
        Assert.Equal("Alice teje", item.Name);
    }

    [Fact]
    public async Task AddItem_AlwaysSavesForCurrentUser()
    {
        using var testDb = new TestDatabase();
        var (alice, _) = SeedUsers(testDb.Context);

        var result = await CreateController(testDb.Context, alice.Id).AddItem(NewItem("Kefir"));

        var created = Assert.IsType<FridgeItemResponseDto>(Assert.IsType<OkObjectResult>(result).Value);
        Assert.Equal(alice.Id, created.UserId);
    }

    [Fact]
    public async Task UpdateAndDelete_OtherUsersItem_ReturnForbidden()
    {
        using var testDb = new TestDatabase();
        var (alice, bob) = SeedUsers(testDb.Context);
        var bobsItem = new FridgeItem { Name = "Bob vaja", Quantity = 250, Unit = "g", UserId = bob.Id };
        testDb.Context.FoodItems.Add(bobsItem);
        testDb.Context.SaveChanges();
        var controller = CreateController(testDb.Context, alice.Id);

        var update = await controller.UpdateItem(bobsItem.Id, NewItem("Ellopott vaj"));
        var delete = await controller.DeleteItem(bobsItem.Id);

        Assert.Equal(StatusCodes.Status403Forbidden, Assert.IsType<ObjectResult>(update).StatusCode);
        Assert.Equal(StatusCodes.Status403Forbidden, Assert.IsType<ObjectResult>(delete).StatusCode);
        var unchanged = testDb.Context.FoodItems.Single(i => i.Id == bobsItem.Id);
        Assert.Equal("Bob vaja", unchanged.Name);
        Assert.Equal(bob.Id, unchanged.UserId);
    }

    private static FridgeController CreateController(AppDbContext db, int? userId)
    {
        var identity = userId.HasValue
            ? new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, userId.Value.ToString())], "Test")
            : new ClaimsIdentity();

        return new FridgeController(db)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
            }
        };
    }

    private static (User Alice, User Bob) SeedUsers(AppDbContext db)
    {
        var alice = new User { UserName = "alice", Email = "alice@pelda.hu", PasswordHash = "hash" };
        var bob = new User { UserName = "bob", Email = "bob@pelda.hu", PasswordHash = "hash" };
        db.Users.AddRange(alice, bob);
        db.SaveChanges();
        return (alice, bob);
    }

    private static FridgeItemRequestDto NewItem(string name) => new()
    {
        Name = name,
        Quantity = 1,
        Unit = "l",
        ExpirationDate = new DateOnly(2026, 12, 20),
        CaloriesPer100 = 42
    };
}
