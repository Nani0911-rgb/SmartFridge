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
        if (quantity <= 0)
        {
            return BadRequest(new { message = "A mennyiségnek nagyobbnak kell lennie 0-nál." });
        }

        // Ugyanúgy normalizálunk, mint mentéskor (pl. „ Liter ” → „l”), és a válaszban is ez szerepel.
        var normalizedUnit = UnitConverter.Normalize(unit);
        if (!UnitConverter.IsSupportedUnit(normalizedUnit))
        {
            return BadRequest(new { message = UnitConverter.InvalidUnitMessage });
        }

        var converted = UnitConverter.ToBaseUnit(quantity, normalizedUnit);
        return Ok(new { quantity, unit = normalizedUnit, converted });
    }

    [HttpPost]
    public async Task<IActionResult> AddItem([FromBody] FridgeItemRequestDto request)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var (error, ingredient) = await ValidateItemAsync(request);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        var newItem = new FridgeItem
        {
            Name = request.Name!.Trim(),
            Quantity = request.Quantity,
            Unit = UnitConverter.Normalize(request.Unit),
            ExpirationDate = request.ExpirationDate,
            CaloriesPer100 = request.CaloriesPer100,
            UserId = userId.Value,
            IngredientId = ingredient?.Id
        };

        _db.FoodItems.Add(newItem);
        await _db.SaveChangesAsync();

        // Mint a többi létrehozó végpontnál (alapanyag, bevásárlólista): 201 Created (#44).
        return StatusCode(StatusCodes.Status201Created, ToResponseDto(newItem));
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

        var (error, ingredient) = await ValidateItemAsync(request);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        existing.Name = request.Name!.Trim();
        existing.Quantity = request.Quantity;
        existing.Unit = UnitConverter.Normalize(request.Unit);
        existing.ExpirationDate = request.ExpirationDate;
        existing.CaloriesPer100 = request.CaloriesPer100;
        existing.IngredientId = ingredient?.Id;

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

    /// <summary>
    /// A kérés ellenőrzése; hiba esetén a 400-as üzenet. A tételhez tartozó alapanyag (azonosító, ennek
    /// hiányában név szerint) is itt dől el: a megadott egység kategóriájának illenie kell hozzá.
    /// </summary>
    private async Task<(string? Error, Ingredient? Ingredient)> ValidateItemAsync(FridgeItemRequestDto item)
    {
        if (string.IsNullOrWhiteSpace(item.Name))
        {
            return ("Az élelmiszer neve kötelező.", null);
        }

        if (item.Quantity <= 0)
        {
            return ("A mennyiségnek nagyobbnak kell lennie 0-nál.", null);
        }

        if (!UnitConverter.IsSupportedUnit(item.Unit))
        {
            return (UnitConverter.InvalidUnitMessage, null);
        }

        if (item.CaloriesPer100 < 0)
        {
            return ("A kalóriaérték nem lehet negatív.", null);
        }

        Ingredient? ingredient;
        if (item.IngredientId.HasValue)
        {
            ingredient = await _db.Ingredients.AsNoTracking().FirstOrDefaultAsync(i => i.Id == item.IngredientId.Value);
            if (ingredient is null)
            {
                return ("A megadott alapanyag nem található.", null);
            }
        }
        else
        {
            var normalizedName = item.Name.Trim().ToLowerInvariant();
            ingredient = await _db.Ingredients
                .AsNoTracking()
                .FirstOrDefaultAsync(i => i.Name.ToLower() == normalizedName);
        }

        if (ingredient is not null)
        {
            var unitError = UnitConverter.GetIngredientUnitError(item.Unit, ingredient.Name, ingredient.DefaultUnit);
            if (unitError is not null)
            {
                return (unitError, null);
            }
        }

        return (null, ingredient);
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
