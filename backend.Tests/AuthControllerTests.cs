using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using SmartFridge.Api.Controllers;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;

namespace SmartFridge.Tests;

/// <summary>Regisztráció egyidejű kéréseknél (#44): az egyedi index sérülése 409, nem 500.</summary>
public class AuthControllerTests
{
    [Fact]
    public async Task Register_UniqueEmailViolatedByConcurrentRequest_ReturnsConflict()
    {
        using var connection = new SqliteConnection("DataSource=:memory:");
        connection.Open();
        // Az előzetes „foglalt-e” ellenőrzés után, de a mentés előtt egy másik kérés beírja ugyanazt az e-mailt.
        var concurrentRequest = new ConcurrentRegistrationInterceptor("alice@pelda.hu");
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connection)
            .AddInterceptors(concurrentRequest)
            .Options;
        using var db = new AppDbContext(options);
        db.Database.EnsureCreated();

        var result = await new AuthController(db).Register(
            new RegisterRequestDto { UserName = "alice", Email = "Alice@pelda.hu", Password = "Jelszo#123" });

        Assert.True(concurrentRequest.Fired);
        var conflict = Assert.IsType<ConflictObjectResult>(result);
        Assert.Equal("Ez az e-mail cím már foglalt.", conflict.Value?.GetType().GetProperty("message")?.GetValue(conflict.Value));
        // Csak a másik kérés felhasználója jött létre; a sikertelen nem marad a változáskövetőben.
        Assert.Equal("masik", Assert.Single(db.Users.AsNoTracking()).UserName);
        Assert.Empty(db.ChangeTracker.Entries());
    }

    /// <summary>Az első mentés előtt – külön SQL-paranccsal – beszúr egy azonos e-mailű felhasználót.</summary>
    private sealed class ConcurrentRegistrationInterceptor(string email) : SaveChangesInterceptor
    {
        public bool Fired { get; private set; }

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            if (!Fired)
            {
                Fired = true;
                await eventData.Context!.Database.ExecuteSqlAsync(
                    $"INSERT INTO Users (UserName, Email, PasswordHash, CreatedAt) VALUES ('masik', {email}, 'hash', {DateTime.UtcNow})",
                    cancellationToken);
            }

            return result;
        }
    }
}
