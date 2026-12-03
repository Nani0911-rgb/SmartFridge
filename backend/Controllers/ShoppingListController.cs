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
public class ShoppingListController : ControllerBase
{
    private readonly AppDbContext _db;

    public ShoppingListController(AppDbContext db)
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

        var items = await _db.ShoppingListItems
            .AsNoTracking()
            .Include(s => s.Ingredient)
            .Where(s => s.UserId == userId.Value)
            .OrderBy(s => s.IsChecked)
            .ThenBy(s => s.Id)
            .ToListAsync();

        return Ok(items.Select(s => ToResponseDto(s, s.Ingredient.Name)));
    }

    [HttpPost]
    public async Task<IActionResult> AddItem([FromBody] CreateShoppingListItemRequestDto request)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var validationError = ValidateQuantityAndUnit(request.Quantity, request.Unit);
        if (validationError is not null)
        {
            return BadRequest(new { message = validationError });
        }

        Ingredient? ingredient;
        if (request.IngredientId.HasValue)
        {
            ingredient = await _db.Ingredients.FindAsync(request.IngredientId.Value);
            if (ingredient is null)
            {
                return BadRequest(new { message = "A megadott alapanyag nem található." });
            }

            var unitError = UnitConverter.GetIngredientUnitError(request.Unit, ingredient.Name, ingredient.DefaultUnit);
            if (unitError is not null)
            {
                return BadRequest(new { message = unitError });
            }
        }
        else if (!string.IsNullOrWhiteSpace(request.IngredientName))
        {
            var trimmedName = request.IngredientName.Trim();
            var normalizedName = trimmedName.ToLowerInvariant();
            ingredient = await _db.Ingredients.FirstOrDefaultAsync(i => i.Name.ToLower() == normalizedName);

            if (ingredient is not null)
            {
                var unitError = UnitConverter.GetIngredientUnitError(request.Unit, ingredient.Name, ingredient.DefaultUnit);
                if (unitError is not null)
                {
                    return BadRequest(new { message = unitError });
                }
            }
            else
            {
                // Az új alapanyag alapegysége a kért egység kategóriájáé (tömeg → g, térfogat → ml, darab → db).
                ingredient = new Ingredient
                {
                    Name = trimmedName,
                    DefaultUnit = UnitConverter.GetBaseUnit(UnitConverter.GetUnitCategory(request.Unit!)),
                    CaloriesPer100 = 0
                };
                _db.Ingredients.Add(ingredient);
                await _db.SaveChangesAsync();
            }
        }
        else
        {
            return BadRequest(new { message = "Az alapanyag azonosítója vagy neve kötelező." });
        }

        var item = new ShoppingListItem
        {
            UserId = userId.Value,
            IngredientId = ingredient.Id,
            Quantity = request.Quantity,
            Unit = UnitConverter.Normalize(request.Unit),
            IsChecked = false
        };

        _db.ShoppingListItems.Add(item);
        await _db.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, ToResponseDto(item, ingredient.Name));
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateItem(int id, [FromBody] UpdateShoppingListItemRequestDto request)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var existing = await _db.ShoppingListItems
            .Include(s => s.Ingredient)
            .FirstOrDefaultAsync(s => s.Id == id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett bevásárlólista-tétel nem található." });
        }

        if (existing.UserId != userId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez a tételhez." });
        }

        var validationError = ValidateQuantityAndUnit(request.Quantity, request.Unit)
            ?? UnitConverter.GetIngredientUnitError(request.Unit, existing.Ingredient.Name, existing.Ingredient.DefaultUnit);
        if (validationError is not null)
        {
            return BadRequest(new { message = validationError });
        }

        existing.Quantity = request.Quantity;
        existing.Unit = UnitConverter.Normalize(request.Unit);
        existing.IsChecked = request.IsChecked;

        await _db.SaveChangesAsync();

        return Ok(ToResponseDto(existing, existing.Ingredient.Name));
    }

    [HttpPatch("{id}/toggle")]
    public async Task<IActionResult> ToggleItem(int id)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var existing = await _db.ShoppingListItems
            .Include(s => s.Ingredient)
            .FirstOrDefaultAsync(s => s.Id == id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett bevásárlólista-tétel nem található." });
        }

        if (existing.UserId != userId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez a tételhez." });
        }

        existing.IsChecked = !existing.IsChecked;
        await _db.SaveChangesAsync();

        return Ok(ToResponseDto(existing, existing.Ingredient.Name));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteItem(int id)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var existing = await _db.ShoppingListItems.FindAsync(id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett bevásárlólista-tétel nem található." });
        }

        if (existing.UserId != userId.Value)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Nincs jogosultságod ehhez a tételhez." });
        }

        _db.ShoppingListItems.Remove(existing);
        await _db.SaveChangesAsync();

        return NoContent();
    }

    private static string? ValidateQuantityAndUnit(double quantity, string? unit)
    {
        if (quantity <= 0)
        {
            return "A mennyiségnek nagyobbnak kell lennie 0-nál.";
        }

        if (!UnitConverter.IsSupportedUnit(unit))
        {
            return UnitConverter.InvalidUnitMessage;
        }

        return null;
    }

    private static ShoppingListItemResponseDto ToResponseDto(ShoppingListItem item, string ingredientName) => new()
    {
        Id = item.Id,
        IngredientId = item.IngredientId,
        IngredientName = ingredientName,
        Quantity = item.Quantity,
        Unit = item.Unit,
        IsChecked = item.IsChecked
    };
}
