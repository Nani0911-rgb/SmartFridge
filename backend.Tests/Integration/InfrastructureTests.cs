using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace SmartFridge.Tests.Integration;

/// <summary>A tesztinfrastruktúra maga: SQLite, nincs seed, nincs Quartz, független adatbázisok.</summary>
public class InfrastructureTests : IntegrationTestBase
{
    [Fact]
    public void UsesInMemorySqlite_WithoutSeedOrMigrations()
    {
        Factory.UseDb(db =>
        {
            Assert.Equal("Microsoft.EntityFrameworkCore.Sqlite", db.Database.ProviderName);
            // Tesztkörnyezetben a Program.cs nem futtatja a seedet: az adatbázis üres.
            Assert.Empty(db.Users);
            Assert.Empty(db.Ingredients);
        });
    }

    [Fact]
    public void QuartzHostedServiceIsNotRunning()
    {
        var hostedServices = Factory.Services.GetServices<IHostedService>();
        Assert.DoesNotContain(hostedServices, s => s.GetType().Namespace?.StartsWith("Quartz") == true);
    }

    [Fact]
    public async Task EachFactoryHasItsOwnDatabase()
    {
        await RegisterAsync("alice");

        using var other = new CustomWebApplicationFactory();
        _ = other.Services; // a host felépítése (EnsureCreated)
        Assert.Equal(0, other.UseDb(db => db.Users.Count()));
        Assert.Equal(1, Factory.UseDb(db => db.Users.Count()));
    }
}
