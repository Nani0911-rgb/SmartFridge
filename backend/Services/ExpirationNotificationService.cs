using Microsoft.EntityFrameworkCore;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Models;

namespace SmartFridge.Api.Services;

/// <summary>
/// A lejárati értesítések egyetlen helye: ezt használja a <c>GET /api/notifications</c> és a Quartz
/// <c>ExpirationNotificationJob</c> is (#45, #11).
/// <list type="bullet">
/// <item>Egy tételre és egy lejárati dátumra legfeljebb egy értesítés készül; az elvetett is számít,
/// így az sem jön vissza.</item>
/// <item>Ha a tétel lejárati dátumát módosítják, a régi értesítés elavul (nem jelenik meg), és ha az új
/// dátum is 3 napon belül van, arra új értesítés készül.</item>
/// <item>A szöveg megjelenítéskor számolódik a tétel aktuális dátumából és a mai napból.</item>
/// </list>
/// A „ma” a <see cref="TimeProvider"/> szerinti UTC dátum (a tesztekben léptethető).
/// </summary>
public class ExpirationNotificationService
{
    /// <summary>Ennyi napon belül lejáró (vagy már lejárt) tételhez készül értesítés.</summary>
    public const int WarningDays = 3;

    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public ExpirationNotificationService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public DateOnly Today => DateOnly.FromDateTime(_timeProvider.GetUtcNow().UtcDateTime);

    /// <summary>
    /// Értesítés minden 3 napon belül lejáró vagy lejárt tételhez, amelynek az aktuális lejárati dátumára
    /// még nincs (elvetett sem). <paramref name="userId"/> nélkül minden felhasználóra (Quartz).
    /// </summary>
    /// <returns>A létrehozott értesítések száma.</returns>
    public async Task<int> CreateDueNotificationsAsync(int? userId = null, CancellationToken cancellationToken = default)
    {
        var today = Today;
        var warningLimit = today.AddDays(WarningDays);

        var expiringItems = await _db.FoodItems
            .AsNoTracking()
            .Where(f => f.UserId != null && f.ExpirationDate <= warningLimit)
            .Where(f => userId == null || f.UserId == userId)
            .ToListAsync(cancellationToken);
        if (expiringItems.Count == 0)
        {
            return 0;
        }

        var itemIds = expiringItems.Select(f => f.Id).ToList();
        var existing = (await _db.Notifications
                .AsNoTracking()
                .Where(n => n.FoodItemId != null && itemIds.Contains(n.FoodItemId.Value))
                .Select(n => new { FoodItemId = n.FoodItemId!.Value, n.ExpirationDate })
                .ToListAsync(cancellationToken))
            .Select(n => (n.FoodItemId, n.ExpirationDate))
            .ToHashSet();

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var created = expiringItems
            .Where(item => !existing.Contains((item.Id, item.ExpirationDate)))
            .Select(item => new Notification
            {
                UserId = item.UserId!.Value,
                FoodItemId = item.Id,
                ExpirationDate = item.ExpirationDate,
                Message = BuildMessage(item.Name, item.ExpirationDate, today),
                IsRead = false,
                CreatedAt = now
            })
            .ToList();

        if (created.Count > 0)
        {
            _db.Notifications.AddRange(created);
            await _db.SaveChangesAsync(cancellationToken);
        }

        return created.Count;
    }

    /// <summary>
    /// A felhasználó megjelenítendő értesítései, legújabb elöl: el nem vetett és aktuális (a tétel lejárati
    /// dátuma azonos az értesítésével, vagy a tétel már nem létezik).
    /// </summary>
    public async Task<List<NotificationResponseDto>> GetVisibleAsync(int userId, CancellationToken cancellationToken = default)
    {
        var notifications = await _db.Notifications
            .AsNoTracking()
            .Include(n => n.FoodItem)
            .Where(n => n.UserId == userId && !n.IsDismissed)
            .Where(n => n.FoodItem == null || n.FoodItem.ExpirationDate == n.ExpirationDate)
            .OrderByDescending(n => n.CreatedAt)
            .ThenByDescending(n => n.Id)
            .ToListAsync(cancellationToken);

        return notifications.Select(ToResponseDto).ToList();
    }

    /// <summary>A válasz, a tétel aktuális állapotából számolt szöveggel (a FoodItem legyen betöltve).</summary>
    public NotificationResponseDto ToResponseDto(Notification notification) => new()
    {
        Id = notification.Id,
        FoodItemId = notification.FoodItemId,
        FoodItemName = notification.FoodItem?.Name,
        ExpirationDate = notification.ExpirationDate,
        Message = notification.FoodItem is { } item
            ? BuildMessage(item.Name, item.ExpirationDate, Today)
            : notification.Message,
        IsRead = notification.IsRead,
        CreatedAt = notification.CreatedAt
    };

    /// <summary>„A(z) Tej lejárt!”, „A(z) Tej ma lejár!”, „A(z) Tej 2 nap múlva lejár.”</summary>
    public static string BuildMessage(string itemName, DateOnly expirationDate, DateOnly today)
    {
        var daysLeft = expirationDate.DayNumber - today.DayNumber;
        return daysLeft switch
        {
            < 0 => $"A(z) {itemName} lejárt!",
            0 => $"A(z) {itemName} ma lejár!",
            _ => $"A(z) {itemName} {daysLeft} nap múlva lejár."
        };
    }
}
