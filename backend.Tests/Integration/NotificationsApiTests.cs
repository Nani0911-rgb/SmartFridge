using System.Net;
using System.Net.Http.Json;
using SmartFridge.Api.DTOs;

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
}
