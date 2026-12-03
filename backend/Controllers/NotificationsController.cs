using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Extensions;
using SmartFridge.Api.Services;

namespace SmartFridge.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class NotificationsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ExpirationNotificationService _notifications;

    public NotificationsController(AppDbContext db, ExpirationNotificationService notifications)
    {
        _db = db;
        _notifications = notifications;
    }

    [HttpGet]
    public async Task<IActionResult> GetNotifications()
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        // Ugyanaz a logika, mint a Quartz-jobban: a hiányzó értesítések létrehozása, majd a látható lista.
        await _notifications.CreateDueNotificationsAsync(userId.Value);

        return Ok(await _notifications.GetVisibleAsync(userId.Value));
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
            .FirstOrDefaultAsync(n => n.Id == id && !n.IsDismissed);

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

        return Ok(_notifications.ToResponseDto(notification));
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
        if (notification is null || notification.IsDismissed)
        {
            return NotFound(new { message = "A keresett értesítés nem található." });
        }

        if (notification.UserId != userId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez az értesítéshez." });
        }

        // Nem töröljük: az elvetett sor megmarad, így ugyanarra a tételre és dátumra nem jön létre újra (#11).
        notification.IsDismissed = true;
        notification.IsRead = true;
        await _db.SaveChangesAsync();

        return NoContent();
    }
}
