using System.Net;
using System.Net.Http.Json;
using SmartFridge.Api.DTOs;

namespace SmartFridge.Tests.Integration;

public class AuthApiTests : IntegrationTestBase
{
    [Fact]
    public async Task Register_Returns201_AndSignsIn()
    {
        var (client, user) = await RegisterAsync("alice", " Alice@Pelda.HU ");

        Assert.Equal("alice", user.UserName);
        Assert.Equal("alice@pelda.hu", user.Email);

        var me = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        Assert.Equal(user.Id, (await ReadAsync<UserResponseDto>(me)).Id);
    }

    [Fact]
    public async Task Register_TakenEmail_Returns409()
    {
        await RegisterAsync("alice", "alice@pelda.hu");

        var response = await Anonymous.PostAsJsonAsync("/api/auth/register",
            new RegisterRequestDto { UserName = "masik", Email = "ALICE@pelda.hu", Password = DefaultPassword });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("Ez az e-mail cím már foglalt.", await MessageAsync(response));
    }

    [Theory]
    [InlineData("", "a@pelda.hu", "Jelszo#123", "A felhasználónév megadása kötelező.")]
    [InlineData("alice", "nem-email", "Jelszo#123", "Érvényes e-mail cím megadása kötelező.")]
    [InlineData("alice", "a@pelda.hu", "12345", "A jelszónak legalább 6 karakter hosszúnak kell lennie.")]
    public async Task Register_InvalidInput_Returns400(string userName, string email, string password, string expected)
    {
        var response = await Anonymous.PostAsJsonAsync("/api/auth/register",
            new RegisterRequestDto { UserName = userName, Email = email, Password = password });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(expected, await MessageAsync(response));
    }

    [Fact]
    public async Task Login_CorrectPassword_Returns200_AndSignsIn()
    {
        var (_, registered) = await RegisterAsync("alice");
        var client = Factory.CreateCookieClient();

        var response = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequestDto { Email = "ALICE@pelda.hu", Password = DefaultPassword });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(registered.Id, (await ReadAsync<UserResponseDto>(response)).Id);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/auth/me")).StatusCode);
    }

    [Theory]
    [InlineData("alice@pelda.hu", "RosszJelszo")]
    [InlineData("nincs@pelda.hu", "Jelszo#123")]
    public async Task Login_WrongCredentials_Returns401(string email, string password)
    {
        await RegisterAsync("alice");

        var response = await Anonymous.PostAsJsonAsync("/api/auth/login", new LoginRequestDto { Email = email, Password = password });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("Hibás e-mail cím vagy jelszó.", await MessageAsync(response));
        Assert.Equal(HttpStatusCode.Unauthorized, (await Anonymous.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Login_MissingFields_Returns400()
    {
        var response = await Anonymous.PostAsJsonAsync("/api/auth/login", new LoginRequestDto { Email = "a@pelda.hu" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("Az e-mail cím és a jelszó megadása kötelező.", await MessageAsync(response));
    }

    [Fact]
    public async Task Login_SeededTestUser_Works()
    {
        SeedDefaultData();

        var response = await Anonymous.PostAsJsonAsync("/api/auth/login",
            new LoginRequestDto { Email = "teszt@smartfridge.hu", Password = "HutoTeszt#2026" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithoutLogin_Returns401WithJsonMessage()
    {
        var response = await Anonymous.GetAsync("/api/auth/me");

        // A süti-hitelesítés nem irányít át a bejelentkező oldalra, hanem JSON-t ad (lásd Program.cs).
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("Bejelentkezés szükséges.", await MessageAsync(response));
    }

    [Fact]
    public async Task Logout_EndsSession()
    {
        var (client, _) = await RegisterAsync("alice");

        var logout = await client.PostAsync("/api/auth/logout", null);

        Assert.Equal(HttpStatusCode.OK, logout.StatusCode);
        Assert.Equal("Sikeres kijelentkezés.", await MessageAsync(logout));
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
    }
}
