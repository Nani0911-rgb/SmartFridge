using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using SmartFridge.Api.Data;

namespace SmartFridge.Tests.Integration;

/// <summary>
/// A teljes API egy „Testing” környezetű tesztszerveren. Minden példány saját, memóriabeli SQLite
/// adatbázist kap (a kapcsolat a factory élettartama alatt nyitva marad, különben az adatbázis
/// elveszne), a séma <c>EnsureCreated</c>-del készül, a Quartz ütemező nem indul el, és az óra
/// (<see cref="Clock"/>) rögzített, léptethető.
/// </summary>
public sealed class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    public const string EnvironmentName = "Testing";

    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    /// <summary>Az alkalmazás órája (a „mai nap”); a tesztek léptethetik, pl. másnapra (#45).</summary>
    public TestTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 12, 3, 12, 0, 0, TimeSpan.Zero));

    public CustomWebApplicationFactory()
    {
        _connection.Open();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(EnvironmentName);

        builder.ConfigureServices(services =>
        {
            // A Program.cs Npgsql-beállítását teljesen lecseréljük (EF Core 9+: a konfigurációs
            // delegáltak külön szolgáltatásként is regisztrálva vannak, azokat is törölni kell).
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.AddDbContext<AppDbContext>(options => options.UseSqlite(_connection));

            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(Clock);

            // A Quartz háttérfeladat (lejárati értesítések) ne fusson a tesztek alatt.
            foreach (var hostedService in services
                         .Where(d => d.ServiceType == typeof(IHostedService) &&
                                     d.ImplementationType?.Namespace?.StartsWith("Quartz") == true)
                         .ToList())
            {
                services.Remove(hostedService);
            }
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);
        using var scope = host.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreated();
        return host;
    }

    /// <summary>Bejelentkezés nélküli kliens, sütikezeléssel (a bejelentkezés után a kliens a sütivel azonosít).</summary>
    public HttpClient CreateCookieClient() => CreateClient(new WebApplicationFactoryClientOptions
    {
        BaseAddress = new Uri("https://localhost"),
        AllowAutoRedirect = false,
        HandleCookies = true
    });

    /// <summary>Közvetlen adatbázis-hozzáférés tesztadatok létrehozásához és ellenőrzéséhez.</summary>
    public T UseDb<T>(Func<AppDbContext, T> action)
    {
        using var scope = Services.CreateScope();
        return action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    public void UseDb(Action<AppDbContext> action) => UseDb(db =>
    {
        action(db);
        return 0;
    });

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            _connection.Dispose();
        }
    }
}
