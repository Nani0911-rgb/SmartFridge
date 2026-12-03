using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;
using Quartz;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Jobs;
using SmartFridge.Api.Migrations;
using SmartFridge.Api.Models;

namespace SmartFridge.Tests.Integration;

public class NotificationsApiTests : IntegrationTestBase
{
    [Fact]
    public async Task AllEndpoints_RequireLogin()
    {
        var responses = new[]
        {
            await Anonymous.GetAsync("/api/notifications"),
            await Anonymous.PatchAsync("/api/notifications/1/read", null),
            await Anonymous.DeleteAsync("/api/notifications/1")
        };

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode));
    }

    [Fact]
    public async Task Get_CreatesNotificationsForExpiringItems_Once()
    {
        var (client, user) = await RegisterAsync("alice");
        AddFridgeItem(user.Id, "Tej", 1, "l", daysUntilExpiration: -1);
        AddFridgeItem(user.Id, "Joghurt", 150, "g", daysUntilExpiration: 0);
        AddFridgeItem(user.Id, "Sonka", 100, "g", daysUntilExpiration: 2);
        AddFridgeItem(user.Id, "Rizs", 1, "kg", daysUntilExpiration: 30);

        var first = (await client.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications"))!;
        var second = await client.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications");

        Assert.Equal(
            ["A(z) Joghurt ma lejár!", "A(z) Sonka 2 nap múlva lejár.", "A(z) Tej lejárt!"],
            first.Select(n => n.Message).Order(StringComparer.Ordinal));
        Assert.All(first, n => Assert.False(n.IsRead));
        Assert.Equal(first.Select(n => n.Id).Order(), second!.Select(n => n.Id).Order());
    }

    [Fact]
    public async Task MarkAsRead_Returns200()
    {
        var (client, user) = await RegisterAsync("alice");
        AddFridgeItem(user.Id, "Tej", 1, "l", daysUntilExpiration: 1);
        var notification = Assert.Single((await client.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications"))!);

        var response = await client.PatchAsync($"/api/notifications/{notification.Id}/read", null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var read = await ReadAsync<NotificationResponseDto>(response);
        Assert.True(read.IsRead);
        Assert.Equal("Tej", read.FoodItemName);
    }

    [Fact]
    public async Task Delete_DismissesForGood()
    {
        var (client, user) = await RegisterAsync("alice");
        AddFridgeItem(user.Id, "Tej", 1, "l", daysUntilExpiration: 1);
        var notification = Assert.Single((await client.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications"))!);

        var delete = await client.DeleteAsync($"/api/notifications/{notification.Id}");

        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        // #11: a tétel még mindig lejár, de az elvetett értesítés nem jön létre újra.
        Assert.Empty((await client.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications"))!);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/api/notifications/{notification.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PatchAsync($"/api/notifications/{notification.Id}/read", null)).StatusCode);
    }

    [Fact]
    public async Task MissingNotification_Returns404()
    {
        var client = await LoggedInClientAsync();

        var read = await client.PatchAsync("/api/notifications/999/read", null);
        var delete = await client.DeleteAsync("/api/notifications/999");

        Assert.Equal(HttpStatusCode.NotFound, read.StatusCode);
        Assert.Equal("A keresett értesítés nem található.", await MessageAsync(read));
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
    }

    [Fact]
    public async Task OtherUsersNotification_Returns403()
    {
        var (bob, bobUser) = await RegisterAsync("bob");
        AddFridgeItem(bobUser.Id, "Tej", 1, "l", daysUntilExpiration: 1);
        var bobsNotification = Assert.Single((await bob.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications"))!);
        var alice = await LoggedInClientAsync("alice");

        Assert.Empty((await alice.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications"))!);
        var read = await alice.PatchAsync($"/api/notifications/{bobsNotification.Id}/read", null);
        var delete = await alice.DeleteAsync($"/api/notifications/{bobsNotification.Id}");

        Assert.Equal(HttpStatusCode.Forbidden, read.StatusCode);
        Assert.Equal("Nincs jogosultságod ehhez az értesítéshez.", await MessageAsync(read));
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
        Assert.False(Factory.UseDb(db => db.Notifications.Single().IsRead));
    }

    // ---- #45: az értesítések a tétel aktuális állapotát mutatják ----

    private static readonly TimeSpan OneDay = TimeSpan.FromDays(1);

    private Task<List<NotificationResponseDto>> GetNotificationsAsync(HttpClient client) =>
        client.GetFromJsonAsync<List<NotificationResponseDto>>("/api/notifications")!;

    [Fact]
    public async Task Message_IsComputedFromToday_AndRefreshesNextDay()
    {
        var (client, user) = await RegisterAsync("alice");
        var item = AddFridgeItem(user.Id, "Tej", 1, "l", daysUntilExpiration: 2);

        var day0 = Assert.Single(await GetNotificationsAsync(client));
        Factory.Clock.Advance(OneDay);
        var day1 = Assert.Single(await GetNotificationsAsync(client));
        Factory.Clock.Advance(OneDay);
        var day2 = Assert.Single(await GetNotificationsAsync(client));
        Factory.Clock.Advance(OneDay);
        var day3 = Assert.Single(await GetNotificationsAsync(client));

        Assert.Equal("A(z) Tej 2 nap múlva lejár.", day0.Message);
        Assert.Equal("A(z) Tej 1 nap múlva lejár.", day1.Message);
        Assert.Equal("A(z) Tej ma lejár!", day2.Message);
        Assert.Equal("A(z) Tej lejárt!", day3.Message);
        // Végig ugyanaz az egy értesítés, ugyanarra a dátumra.
        Assert.All([day1, day2, day3], n => Assert.Equal(day0.Id, n.Id));
        Assert.Equal(item.ExpirationDate, day0.ExpirationDate);
    }

    [Fact]
    public async Task ExpirationDateChanged_CreatesNewNotification_AndHidesTheOld()
    {
        var (client, user) = await RegisterAsync("alice");
        var item = AddFridgeItem(user.Id, "Tej", 1, "l", daysUntilExpiration: 1);
        var original = Assert.Single(await GetNotificationsAsync(client));

        await UpdateExpirationAsync(client, item, Factory.Clock.Today.AddDays(3));
        var afterChange = Assert.Single(await GetNotificationsAsync(client));

        Assert.NotEqual(original.Id, afterChange.Id);
        Assert.Equal(Factory.Clock.Today.AddDays(3), afterChange.ExpirationDate);
        Assert.Equal("A(z) Tej 3 nap múlva lejár.", afterChange.Message);
        Assert.Equal(2, Factory.UseDb(db => db.Notifications.Count()));

        // 3 napon túlra tolva: a régiek elavultak, új nem jár – a lista üres.
        await UpdateExpirationAsync(client, item, Factory.Clock.Today.AddDays(10));
        Assert.Empty(await GetNotificationsAsync(client));
        Assert.Equal(2, Factory.UseDb(db => db.Notifications.Count()));
    }

    [Fact]
    public async Task DismissedNotification_DoesNotComeBack_AfterQuartzRun()
    {
        var (client, user) = await RegisterAsync("alice");
        AddFridgeItem(user.Id, "Tej", 1, "l", daysUntilExpiration: 1);
        var notification = Assert.Single(await GetNotificationsAsync(client));
        await client.DeleteAsync($"/api/notifications/{notification.Id}");

        await RunQuartzJobAsync();
        Factory.Clock.Advance(OneDay);
        await RunQuartzJobAsync();

        Assert.Empty(await GetNotificationsAsync(client));
        var stored = Factory.UseDb(db => db.Notifications.Single());
        Assert.True(stored.IsDismissed);
    }

    [Fact]
    public async Task QuartzJob_AndGet_ShareTheSameLogic()
    {
        var (client, user) = await RegisterAsync("alice");
        AddFridgeItem(user.Id, "Tej", 1, "l", daysUntilExpiration: 1);

        await RunQuartzJobAsync();
        var notification = Assert.Single(await GetNotificationsAsync(client)); // a GET nem hoz létre másodikat

        Assert.Equal("A(z) Tej 1 nap múlva lejár.", notification.Message);
        Assert.Equal(1, Factory.UseDb(db => db.Notifications.Count()));
    }

    [Fact]
    public async Task DeletedItem_ShowsStoredMessage()
    {
        var (client, user) = await RegisterAsync("alice");
        var item = AddFridgeItem(user.Id, "Tej", 1, "l", daysUntilExpiration: 2);
        Assert.Single(await GetNotificationsAsync(client));
        await client.DeleteAsync($"/api/fridge/{item.Id}");
        Factory.Clock.Advance(OneDay);

        var notification = Assert.Single(await GetNotificationsAsync(client));

        Assert.Null(notification.FoodItemId);
        Assert.Null(notification.FoodItemName);
        Assert.Equal("A(z) Tej 2 nap múlva lejár.", notification.Message); // a létrehozáskori szöveg
    }

    [Fact]
    public void Migration_ConvertsDismissedMarker_AndFillsExpirationDate()
    {
        var (aliceId, milk, deleted) = Factory.UseDb(db =>
        {
            var alice = new User { UserName = "alice", Email = "alice@pelda.hu", PasswordHash = "hash" };
            db.Users.Add(alice);
            db.SaveChanges();
            var milkItem = new FridgeItem { Name = "Tej", Quantity = 1, Unit = "l", ExpirationDate = new DateOnly(2026, 12, 5), UserId = alice.Id };
            db.FoodItems.Add(milkItem);
            db.SaveChanges();
            // A migráció előtti állapot: elvetés üzenetjelölővel, ExpirationDate nélkül.
            db.Notifications.AddRange(
                new Notification { UserId = alice.Id, FoodItemId = milkItem.Id, Message = "__DISMISSED__", IsRead = true },
                new Notification { UserId = alice.Id, FoodItemId = milkItem.Id, Message = "A(z) Tej 2 nap múlva lejár." },
                new Notification { UserId = alice.Id, FoodItemId = null, Message = "__DISMISSED__", IsRead = true });
            db.SaveChanges();
            return (alice.Id, milkItem, db.Notifications.Single(n => n.FoodItemId == null).Id);
        });

        Factory.UseDb(db =>
        {
            var migration = new _20261203210614_NotificationFreshness { ActiveProvider = db.Database.ProviderName! };
            var sqlOperations = migration.UpOperations.OfType<SqlOperation>().ToList();
            Assert.NotEmpty(sqlOperations);
            var commands = db.GetService<IMigrationsSqlGenerator>().Generate(sqlOperations, db.GetService<IDesignTimeModel>().Model);
            db.GetService<IMigrationCommandExecutor>().ExecuteNonQuery(commands, db.GetService<IRelationalConnection>());
        });

        var notifications = Factory.UseDb(db => db.Notifications.AsNoTracking().OrderBy(n => n.Id).ToList());
        Assert.All(notifications, n => Assert.Equal(aliceId, n.UserId));
        Assert.DoesNotContain(notifications, n => n.Message == "__DISMISSED__");

        var dismissed = notifications[0];
        Assert.True(dismissed.IsDismissed);
        Assert.Equal("A(z) Tej lejárati értesítése.", dismissed.Message);
        Assert.Equal(milk.ExpirationDate, dismissed.ExpirationDate);

        var active = notifications[1];
        Assert.False(active.IsDismissed);
        Assert.Equal("A(z) Tej 2 nap múlva lejár.", active.Message);
        Assert.Equal(milk.ExpirationDate, active.ExpirationDate);

        var orphan = notifications.Single(n => n.Id == deleted);
        Assert.True(orphan.IsDismissed);
        Assert.Equal("", orphan.Message);
        Assert.Null(orphan.ExpirationDate);
    }

    private async Task UpdateExpirationAsync(HttpClient client, FridgeItem item, DateOnly expirationDate)
    {
        var response = await client.PutAsJsonAsync($"/api/fridge/{item.Id}", new FridgeItemRequestDto
        {
            Name = item.Name,
            Quantity = item.Quantity,
            Unit = item.Unit,
            ExpirationDate = expirationDate,
            CaloriesPer100 = item.CaloriesPer100
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    /// <summary>A Quartz-job egy futása, a szerver DI-konténeréből (ugyanazzal az órával és adatbázissal).</summary>
    private async Task RunQuartzJobAsync()
    {
        using var scope = Factory.Services.CreateScope();
        var job = ActivatorUtilities.CreateInstance<ExpirationNotificationJob>(scope.ServiceProvider);
        await job.Execute(Substitute.For<IJobExecutionContext>());
    }
}
