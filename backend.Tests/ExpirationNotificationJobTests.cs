using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using Quartz;
using SmartFridge.Api.Jobs;
using SmartFridge.Api.Models;

namespace SmartFridge.Tests;

public class ExpirationNotificationJobTests
{
    private static (User user, Ingredient ingredient) CreateBaseEntities(TestDatabase testDb)
    {
        var user = new User
        {
            UserName = "tesztelo",
            Email = "job@smartfridge.hu",
            PasswordHash = "hash"
        };
        var ingredient = new Ingredient
        {
            Name = "Joghurt",
            DefaultUnit = "g",
            CaloriesPer100 = 60
        };

        testDb.Context.Users.Add(user);
        testDb.Context.Ingredients.Add(ingredient);
        testDb.Context.SaveChanges();

        return (user, ingredient);
    }

    [Fact]
    public async Task Execute_CreatesNotification_ForItemExpiringWithin3Days()
    {
        using var testDb = new TestDatabase();
        var (user, ingredient) = CreateBaseEntities(testDb);

        testDb.Context.FoodItems.Add(new FridgeItem
        {
            Name = "Joghurt",
            Quantity = 150,
            Unit = "g",
            ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
            CaloriesPer100 = 60,
            UserId = user.Id,
            IngredientId = ingredient.Id
        });
        testDb.Context.SaveChanges();

        var job = new ExpirationNotificationJob(
            testDb.Context,
            NullLogger<ExpirationNotificationJob>.Instance);

        await job.Execute(Substitute.For<IJobExecutionContext>());

        var notification = Assert.Single(testDb.Context.Notifications);
        Assert.Equal(user.Id, notification.UserId);
        Assert.Contains("Joghurt", notification.Message);
        Assert.False(notification.IsRead);
    }

    [Fact]
    public async Task Execute_IgnoresItem_ExpiringAfterMoreThan3Days()
    {
        using var testDb = new TestDatabase();
        var (user, ingredient) = CreateBaseEntities(testDb);

        testDb.Context.FoodItems.Add(new FridgeItem
        {
            Name = "Tartós tej",
            Quantity = 1000,
            Unit = "ml",
            ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(10)),
            CaloriesPer100 = 42,
            UserId = user.Id,
            IngredientId = ingredient.Id
        });
        testDb.Context.SaveChanges();

        var job = new ExpirationNotificationJob(
            testDb.Context,
            NullLogger<ExpirationNotificationJob>.Instance);

        await job.Execute(Substitute.For<IJobExecutionContext>());

        Assert.Empty(testDb.Context.Notifications);
    }

    [Fact]
    public async Task Execute_DoesNotDuplicateNotification_OnSameDay()
    {
        using var testDb = new TestDatabase();
        var (user, ingredient) = CreateBaseEntities(testDb);

        testDb.Context.FoodItems.Add(new FridgeItem
        {
            Name = "Tejföl",
            Quantity = 330,
            Unit = "g",
            ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)),
            CaloriesPer100 = 200,
            UserId = user.Id,
            IngredientId = ingredient.Id
        });
        testDb.Context.SaveChanges();

        var job = new ExpirationNotificationJob(
            testDb.Context,
            NullLogger<ExpirationNotificationJob>.Instance);
        var jobContext = Substitute.For<IJobExecutionContext>();

        await job.Execute(jobContext);
        await job.Execute(jobContext);

        Assert.Single(testDb.Context.Notifications);
    }

    [Fact]
    public async Task Execute_CreatesExpiredMessage_ForAlreadyExpiredItem()
    {
        using var testDb = new TestDatabase();
        var (user, ingredient) = CreateBaseEntities(testDb);

        testDb.Context.FoodItems.Add(new FridgeItem
        {
            Name = "Túró",
            Quantity = 250,
            Unit = "g",
            ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1)),
            CaloriesPer100 = 100,
            UserId = user.Id,
            IngredientId = ingredient.Id
        });
        testDb.Context.SaveChanges();

        var job = new ExpirationNotificationJob(
            testDb.Context,
            NullLogger<ExpirationNotificationJob>.Instance);

        await job.Execute(Substitute.For<IJobExecutionContext>());

        var notification = Assert.Single(testDb.Context.Notifications);
        Assert.Contains("lejárt", notification.Message);
    }
}