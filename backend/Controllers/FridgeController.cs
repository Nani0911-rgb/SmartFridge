using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Extensions;
using SmartFridge.Api.Models;
using SmartFridge.Api.Services;

namespace SmartFridge.Api.Controllers;

[ApiController]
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
        var currentUserId = User.GetUserId();
        var query = _db.FoodItems.AsNoTracking();

        if (currentUserId.HasValue)
        {
            query = query.Where(x => x.UserId == currentUserId.Value);
        }

        var items = await query
            .OrderBy(x => x.Id)
            .ToListAsync();

        return Ok(items.Select(ToResponseDto));
    }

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
        var currentUserId = User.GetUserId();
        var error = await ValidateItemAsync(request, validateUserId: !currentUserId.HasValue);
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
            UserId = currentUserId ?? request.UserId,
            IngredientId = ingredientId
        };

        _db.FoodItems.Add(newItem);
        await _db.SaveChangesAsync();

        return Ok(ToResponseDto(newItem));
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateItem(int id, [FromBody] FridgeItemRequestDto request)
    {
        var existing = await _db.FoodItems.FindAsync(id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett élelmiszer nem található." });
        }

        var currentUserId = User.GetUserId();
        if (currentUserId.HasValue && existing.UserId != currentUserId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez a tételhez." });
        }

        var error = await ValidateItemAsync(request, validateUserId: !currentUserId.HasValue);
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
        existing.UserId = currentUserId ?? request.UserId;
        existing.IngredientId = ingredientId;

        await _db.SaveChangesAsync();

        return Ok(ToResponseDto(existing));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteItem(int id)
    {
        var existing = await _db.FoodItems.FindAsync(id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett élelmiszer nem található." });
        }

        var currentUserId = User.GetUserId();
        if (currentUserId.HasValue && existing.UserId != currentUserId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez a tételhez." });
        }

        _db.FoodItems.Remove(existing);
        await _db.SaveChangesAsync();

        return NoContent();
    }

    private async Task<string?> ValidateItemAsync(FridgeItemRequestDto item, bool validateUserId)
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

        if (validateUserId && item.UserId.HasValue && !await _db.Users.AnyAsync(u => u.Id == item.UserId.Value))
        {
            return "A megadott felhasználó nem található.";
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
