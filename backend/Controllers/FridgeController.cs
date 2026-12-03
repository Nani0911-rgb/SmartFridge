using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Extensions;
using SmartFridge.Api.Models;
using SmartFridge.Api.Services;

namespace SmartFridge.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class FridgeController : ControllerBase
{
    private readonly AppDbContext _db;

    public FridgeController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> GetItems()
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var items = await _db.FoodItems
            .AsNoTracking()
            .Where(x => x.UserId == userId.Value)
            .OrderBy(x => x.Id)
            .ToListAsync();

        return Ok(items.Select(ToResponseDto));
    }

    // Csak egységátváltás, felhasználói adat nélkül: bejelentkezés nélkül is elérhető.
    [AllowAnonymous]
    [HttpGet("convert")]
    public IActionResult Convert(double quantity, string? unit)
    {
        try
        {
            var normalizedUnit = unit?.Trim() ?? string.Empty;
            var converted = UnitConverter.ToBaseUnit(quantity, normalizedUnit);
            return Ok(new { quantity, unit = normalizedUnit, converted });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost]
    public async Task<IActionResult> AddItem([FromBody] FridgeItemRequestDto request)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var error = await ValidateItemAsync(request);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        var ingredientId = await ResolveIngredientIdAsync(request.IngredientId, request.Name!);

        var newItem = new FridgeItem
        {
            Name = request.Name!.Trim(),
            Quantity = request.Quantity,
            Unit = request.Unit!.Trim().ToLowerInvariant(),
            ExpirationDate = request.ExpirationDate,
            CaloriesPer100 = request.CaloriesPer100,
            UserId = userId.Value,
            IngredientId = ingredientId
        };

        _db.FoodItems.Add(newItem);
        await _db.SaveChangesAsync();

        return Ok(ToResponseDto(newItem));
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateItem(int id, [FromBody] FridgeItemRequestDto request)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var existing = await _db.FoodItems.FindAsync(id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett élelmiszer nem található." });
        }

        if (existing.UserId != userId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez a tételhez." });
        }

        var error = await ValidateItemAsync(request);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        var ingredientId = await ResolveIngredientIdAsync(request.IngredientId, request.Name!);

        existing.Name = request.Name!.Trim();
        existing.Quantity = request.Quantity;
        existing.Unit = request.Unit!.Trim().ToLowerInvariant();
        existing.ExpirationDate = request.ExpirationDate;
        existing.CaloriesPer100 = request.CaloriesPer100;
        existing.IngredientId = ingredientId;

        await _db.SaveChangesAsync();

        return Ok(ToResponseDto(existing));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteItem(int id)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var existing = await _db.FoodItems.FindAsync(id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett élelmiszer nem található." });
        }

        if (existing.UserId != userId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez a tételhez." });
        }

        _db.FoodItems.Remove(existing);
        await _db.SaveChangesAsync();

        return NoContent();
    }

    private async Task<string?> ValidateItemAsync(FridgeItemRequestDto item)
    {
        if (string.IsNullOrWhiteSpace(item.Name))
        {
            return "Az élelmiszer neve kötelező.";
        }

        if (item.Quantity <= 0)
        {
            return "A mennyiségnek nagyobbnak kell lennie 0-nál.";
        }

        if (!UnitConverter.IsSupportedUnit(item.Unit))
        {
            return UnitConverter.InvalidUnitMessage;
        }

        if (item.CaloriesPer100 < 0)
        {
            return "A kalóriaérték nem lehet negatív.";
        }

        if (item.IngredientId.HasValue && !await _db.Ingredients.AnyAsync(i => i.Id == item.IngredientId.Value))
        {
            return "A megadott alapanyag nem található.";
        }

        return null;
    }

    private async Task<int?> ResolveIngredientIdAsync(int? requestedIngredientId, string name)
    {
        if (requestedIngredientId.HasValue)
        {
            return requestedIngredientId.Value;
        }

        var normalizedName = name.Trim().ToLowerInvariant();
        return await _db.Ingredients
            .AsNoTracking()
            .Where(i => i.Name.ToLower() == normalizedName)
            .Select(i => (int?)i.Id)
            .FirstOrDefaultAsync();
    }

    private static FridgeItemResponseDto ToResponseDto(FridgeItem item) => new()
    {
        Id = item.Id,
        Name = item.Name,
        Quantity = item.Quantity,
        Unit = item.Unit,
        ExpirationDate = item.ExpirationDate,
        CaloriesPer100 = item.CaloriesPer100,
        UserId = item.UserId,
        IngredientId = item.IngredientId
    };
}
