using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartFridge.Api.Data;
using SmartFridge.Api.DTOs;
using SmartFridge.Api.Models;
using SmartFridge.Api.Services;

namespace SmartFridge.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class IngredientsController : ControllerBase
{
    private readonly AppDbContext _db;

    public IngredientsController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> GetIngredients([FromQuery] string? search)
    {
        var query = _db.Ingredients.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(i => i.Name.ToLower().Contains(term));
        }

        var ingredients = await query
            .OrderBy(i => i.Name)
            .ToListAsync();

        return Ok(ingredients.Select(ToResponseDto));
    }

    // A lista nyilvános, alapanyagot létrehozni csak bejelentkezve lehet.
    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateIngredient([FromBody] CreateIngredientRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest(new { message = "Az alapanyag neve kötelező." });
        }

        if (!UnitConverter.IsSupportedUnit(request.DefaultUnit))
        {
            return BadRequest(new { message = UnitConverter.InvalidUnitMessage });
        }

        if (request.CaloriesPer100 < 0)
        {
            return BadRequest(new { message = "A kalóriaérték nem lehet negatív." });
        }

        var defaultUnit = UnitConverter.Normalize(request.DefaultUnit);
        var isCountUnit = UnitConverter.GetUnitCategory(defaultUnit) == "count";
        if (isCountUnit && (request.GramsPerPiece is not > 0))
        {
            return BadRequest(new { message = "Darabos alapanyagnál meg kell adni egy darab tömegét grammban." });
        }

        var trimmedName = request.Name.Trim();
        var normalizedName = trimmedName.ToLowerInvariant();

        var exists = await _db.Ingredients.AnyAsync(i => i.Name.ToLower() == normalizedName);
        if (exists)
        {
            return Conflict(new { message = "Ez az alapanyag már létezik." });
        }

        var ingredient = new Ingredient
        {
            Name = trimmedName,
            DefaultUnit = defaultUnit,
            CaloriesPer100 = request.CaloriesPer100,
            // Csak darabos alapanyagnál értelmes; másnál nem tároljuk.
            GramsPerPiece = isCountUnit ? request.GramsPerPiece : null
        };

        _db.Ingredients.Add(ingredient);
        await _db.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, ToResponseDto(ingredient));
    }

    private static IngredientResponseDto ToResponseDto(Ingredient ingredient) => new()
    {
        Id = ingredient.Id,
        Name = ingredient.Name,
        DefaultUnit = ingredient.DefaultUnit,
        CaloriesPer100 = ingredient.CaloriesPer100,
        GramsPerPiece = ingredient.GramsPerPiece
    };
}
