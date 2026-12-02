using Microsoft.EntityFrameworkCore;
using Quartz;
using SmartFridge.Api.Data;
using SmartFridge.Api.Models;

namespace SmartFridge.Api.Jobs;

[DisallowConcurrentExecution]
public class ExpirationNotificationJob : IJob
{
    private readonly AppDbContext _context;
    private readonly ILogger<ExpirationNotificationJob> _logger;

    public ExpirationNotificationJob(
        AppDbContext context,
        ILogger<ExpirationNotificationJob> logger)
    {
        _context = context;
        _logger = logger;
    }

    public async Task Execute(IJobExecutionContext context)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var warningLimit = today.AddDays(3);
        var todayStartUtc = DateTime.SpecifyKind(DateTime.UtcNow.Date, DateTimeKind.Utc);

        var expiringItems = await _context.FoodItems
            .Where(f => f.UserId != null && f.ExpirationDate <= warningLimit)
            .ToListAsync(context.CancellationToken);

        if (expiringItems.Count == 0)
        {
            _logger.LogInformation("Quartz: Nincs 3 napon belül lejáró élelmiszer.");
            return;
        }

        var alreadyNotifiedIds = (await _context.Notifications
            .Where(n => n.FoodItemId != null && n.CreatedAt >= todayStartUtc)
            .Select(n => n.FoodItemId!.Value)
            .ToListAsync(context.CancellationToken))
            .ToHashSet();

        var newNotifications = new List<Notification>();

        foreach (var item in expiringItems)
        {
            if (alreadyNotifiedIds.Contains(item.Id))
            {
                continue;
            }

            string message;
            if (item.ExpirationDate < today)
            {
                message = $"A(z) {item.Name} lejárt ({item.ExpirationDate:yyyy.MM.dd})!";
            }
            else if (item.ExpirationDate == today)
            {
                message = $"A(z) {item.Name} ma jár le ({item.ExpirationDate:yyyy.MM.dd})!";
            }
            else
            {
                var daysLeft = item.ExpirationDate.DayNumber - today.DayNumber;
                message = $"A(z) {item.Name} {daysLeft} nap múlva lejár ({item.ExpirationDate:yyyy.MM.dd})!";
            }

            newNotifications.Add(new Notification
            {
                UserId = item.UserId!.Value,
                FoodItemId = item.Id,
                Message = message,
                IsRead = false,
                CreatedAt = DateTime.UtcNow
            });
        }

        if (newNotifications.Count > 0)
        {
            _context.Notifications.AddRange(newNotifications);
            await _context.SaveChangesAsync(context.CancellationToken);
            _logger.LogInformation("Quartz: {Count} új lejárati értesítés létrehozva.", newNotifications.Count);
        }
        else
        {
            _logger.LogInformation("Quartz: Minden lejáró tételhez már létezik mai értesítés.");
        }
    }
}