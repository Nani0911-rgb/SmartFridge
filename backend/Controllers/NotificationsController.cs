using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Extensions;
using SmartFridge.Api.Models;

namespace SmartFridge.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class NotificationsController : ControllerBase
{
    private const string DismissedMarker = "__DISMISSED__";
    private readonly AppDbContext _db;

    public NotificationsController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> GetNotifications()
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var threshold = today.AddDays(3);

        var expiringItems = await _db.FoodItems
            .AsNoTracking()
            .Where(f => f.UserId == userId.Value && f.ExpirationDate <= threshold)
            .ToListAsync();

        if (expiringItems.Count > 0)
        {
            var existingFoodItemIds = (await _db.Notifications
                .AsNoTracking()
                .Where(n => n.UserId == userId.Value && n.FoodItemId.HasValue)
                .Select(n => n.FoodItemId!.Value)
                .ToListAsync())
                .ToHashSet();

            var createdAny = false;
            foreach (var item in expiringItems)
            {
                if (existingFoodItemIds.Contains(item.Id))
                {
                    continue;
                }

                var daysLeft = item.ExpirationDate.DayNumber - today.DayNumber;
                var message = daysLeft switch
                {
                    < 0 => $"A(z) {item.Name} lejárt!",
                    0 => $"A(z) {item.Name} ma lejár!",
                    _ => $"A(z) {item.Name} {daysLeft} nap múlva lejár."
                };

                _db.Notifications.Add(new Notification
                {
                    UserId = userId.Value,
                    FoodItemId = item.Id,
                    Message = message,
                    IsRead = false,
                    CreatedAt = DateTime.UtcNow
                });
                createdAny = true;
            }

            if (createdAny)
            {
                await _db.SaveChangesAsync();
            }
        }

        var notifications = await _db.Notifications
            .AsNoTracking()
            .Include(n => n.FoodItem)
            .Where(n => n.UserId == userId.Value && n.Message != DismissedMarker)
            .OrderByDescending(n => n.CreatedAt)
            .ThenByDescending(n => n.Id)
            .ToListAsync();

        return Ok(notifications.Select(ToResponseDto));
    }

    [HttpPatch("{id}/read")]
    public async Task<IActionResult> MarkAsRead(int id)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var notification = await _db.Notifications
            .Include(n => n.FoodItem)
            .FirstOrDefaultAsync(n => n.Id == id && n.Message != DismissedMarker);

        if (notification is null)
        {
            return NotFound(new { message = "A keresett értesítés nem található." });
        }

        if (notification.UserId != userId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez az értesítéshez." });
        }

        notification.IsRead = true;
        await _db.SaveChangesAsync();

        return Ok(ToResponseDto(notification));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteNotification(int id)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var notification = await _db.Notifications.FindAsync(id);
        if (notification is null || notification.Message == DismissedMarker)
        {
            return NotFound(new { message = "A keresett értesítés nem található." });
        }

        if (notification.UserId != userId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez az értesítéshez." });
        }

        notification.Message = DismissedMarker;
        notification.IsRead = true;
        await _db.SaveChangesAsync();

        return NoContent();
    }

    private static NotificationResponseDto ToResponseDto(Notification notification) => new()
    {
        Id = notification.Id,
        FoodItemId = notification.FoodItemId,
        FoodItemName = notification.FoodItem?.Name,
        Message = notification.Message,
        IsRead = notification.IsRead,
        CreatedAt = notification.CreatedAt
    };
}
