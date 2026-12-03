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
[Route("api/[controller]")]
public class RecipesController : ControllerBase
{
    private readonly AppDbContext _db;

    public RecipesController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> GetRecipes()
    {
        var recipes = await _db.Recipes
            .AsNoTracking()
            .Include(r => r.RecipeIngredients)
                .ThenInclude(ri => ri.Ingredient)
            .OrderBy(r => r.Id)
            .ToListAsync();

        var userId = User.GetUserId();
        var fridgeItems = userId.HasValue
            ? await _db.FoodItems.AsNoTracking().Where(f => f.UserId == userId.Value).ToListAsync()
            : null;

        return Ok(recipes.Select(r => ToResponseDto(r, fridgeItems)));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetRecipe(int id)
    {
        var recipe = await _db.Recipes
            .AsNoTracking()
            .Include(r => r.RecipeIngredients)
                .ThenInclude(ri => ri.Ingredient)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (recipe is null)
        {
            return NotFound(new { message = "A keresett recept nem található." });
        }

        var userId = User.GetUserId();
        var fridgeItems = userId.HasValue
            ? await _db.FoodItems.AsNoTracking().Where(f => f.UserId == userId.Value).ToListAsync()
            : null;

        return Ok(ToResponseDto(recipe, fridgeItems));
    }

    [Authorize]
    [HttpPost("{id}/add-missing-to-shopping-list")]
    public async Task<IActionResult> AddMissingToShoppingList(int id)
    {
        var userId = User.GetUserId();
        if (!userId.HasValue)
        {
            return Unauthorized(new { message = "Bejelentkezés szükséges." });
        }

        var recipe = await _db.Recipes
            .AsNoTracking()
            .Include(r => r.RecipeIngredients)
                .ThenInclude(ri => ri.Ingredient)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (recipe is null)
        {
            return NotFound(new { message = "A keresett recept nem található." });
        }

        var fridgeItems = await _db.FoodItems
            .AsNoTracking()
            .Where(f => f.UserId == userId.Value)
            .ToListAsync();

        var (_, missingIngredients) = EvaluateFridgeMatch(recipe, fridgeItems);

        if (missingIngredients.Count == 0)
        {
            return Ok(Array.Empty<ShoppingListItemResponseDto>());
        }

        var uncheckedItems = await _db.ShoppingListItems
            .Include(s => s.Ingredient)
            .Where(s => s.UserId == userId.Value && !s.IsChecked)
            .ToListAsync();

        var affectedItems = new List<(ShoppingListItem Item, string IngredientName)>();

        foreach (var missing in missingIngredients)
        {
            var normalizedMissingUnit = missing.Unit.Trim().ToLowerInvariant();
            var canConvertMissing = UnitConverter.IsSupportedUnit(normalizedMissingUnit);
            var missingCategory = canConvertMissing ? UnitConverter.GetUnitCategory(normalizedMissingUnit) : null;

            var matchingUnchecked = uncheckedItems
                .Where(s =>
                    s.IngredientId == missing.IngredientId &&
                    canConvertMissing &&
                    UnitConverter.IsSupportedUnit(s.Unit) &&
                    UnitConverter.GetUnitCategory(s.Unit) == missingCategory)
                .ToList();

            if (matchingUnchecked.Count > 0)
            {
                var existingBase = matchingUnchecked.Sum(s => UnitConverter.ToBaseUnit(s.Quantity, s.Unit));
                var missingBase = UnitConverter.ToBaseUnit(missing.MissingQuantity, normalizedMissingUnit);
                var differenceBase = missingBase - existingBase;

                if (differenceBase > 1e-9)
                {
                    var existing = matchingUnchecked[0];
                    var addedQuantity = UnitConverter.FromBaseUnit(differenceBase, existing.Unit);
                    existing.Quantity = Math.Round(existing.Quantity + addedQuantity, 4);

                    if (affectedItems.All(a => a.Item != existing))
                    {
                        var name = existing.Ingredient?.Name ?? missing.IngredientName;
                        affectedItems.Add((existing, name));
                    }
                }
            }
            else
            {
                var newItem = new ShoppingListItem
                {
                    UserId = userId.Value,
                    IngredientId = missing.IngredientId,
                    Quantity = missing.MissingQuantity,
                    Unit = normalizedMissingUnit,
                    IsChecked = false
                };

                _db.ShoppingListItems.Add(newItem);
                uncheckedItems.Add(newItem);
                affectedItems.Add((newItem, missing.IngredientName));
            }
        }

        if (affectedItems.Count > 0)
        {
            await _db.SaveChangesAsync();
        }

        var result = affectedItems.Select(x => new ShoppingListItemResponseDto
        {
            Id = x.Item.Id,
            IngredientId = x.Item.IngredientId,
            IngredientName = x.IngredientName,
            Quantity = x.Item.Quantity,
            Unit = x.Item.Unit,
            IsChecked = x.Item.IsChecked
        });

        return Ok(result);
    }

    private static RecipeResponseDto ToResponseDto(Recipe recipe, List<FridgeItem>? fridgeItems)
    {
        var totalCalories = Math.Round(recipe.RecipeIngredients.Sum(CalculateIngredientCalories), 2);
        var caloriesPerServing = recipe.Servings > 0
            ? Math.Round(totalCalories / recipe.Servings, 2)
            : totalCalories;

        bool? canMake = null;
        int? matchedCount = null;
        List<MissingIngredientDto>? missingIngredients = null;

        if (fridgeItems is not null)
        {
            var (matched, missing) = EvaluateFridgeMatch(recipe, fridgeItems);
            matchedCount = matched;
            missingIngredients = missing;
            canMake = missing.Count == 0;
        }

        return new RecipeResponseDto
        {
            Id = recipe.Id,
            Title = recipe.Title,
            Description = recipe.Description,
            Instructions = recipe.Instructions,
            Servings = recipe.Servings,
            Ingredients = recipe.RecipeIngredients.Select(ri => new RecipeIngredientDto
            {
                IngredientId = ri.IngredientId,
                Name = ri.Ingredient.Name,
                Quantity = ri.Quantity,
                Unit = ri.Unit
            }).ToList(),
            TotalCalories = totalCalories,
            CaloriesPerServing = caloriesPerServing,
            CanMake = canMake,
            MatchedIngredientsCount = matchedCount,
            TotalIngredientsCount = recipe.RecipeIngredients.Count,
            MissingIngredients = missingIngredients
        };
    }

    private static double CalculateIngredientCalories(RecipeIngredient ri)
    {
        if (!UnitConverter.IsSupportedUnit(ri.Unit))
        {
            return 0;
        }

        var category = UnitConverter.GetUnitCategory(ri.Unit);
        if (category == "count")
        {
            return ri.Quantity * ri.Ingredient.CaloriesPer100;
        }

        return (UnitConverter.ToBaseUnit(ri.Quantity, ri.Unit) / 100.0) * ri.Ingredient.CaloriesPer100;
    }

    private static (int MatchedCount, List<MissingIngredientDto> Missing) EvaluateFridgeMatch(
        Recipe recipe,
        List<FridgeItem> fridgeItems)
    {
        var matchedCount = 0;
        var missing = new List<MissingIngredientDto>();

        foreach (var ri in recipe.RecipeIngredients)
        {
            var ingredientNameLower = ri.Ingredient.Name.Trim().ToLowerInvariant();
            var matchingFridgeItems = fridgeItems.Where(f =>
                f.IngredientId == ri.IngredientId ||
                f.Name.Trim().ToLowerInvariant() == ingredientNameLower);

            if (!UnitConverter.IsSupportedUnit(ri.Unit))
            {
                missing.Add(new MissingIngredientDto
                {
                    IngredientId = ri.IngredientId,
                    IngredientName = ri.Ingredient.Name,
                    MissingQuantity = ri.Quantity,
                    Unit = ri.Unit
                });
                continue;
            }

            var recipeCategory = UnitConverter.GetUnitCategory(ri.Unit);
            var availableBase = matchingFridgeItems
                .Where(f => UnitConverter.IsSupportedUnit(f.Unit) && UnitConverter.GetUnitCategory(f.Unit) == recipeCategory)
                .Sum(f => UnitConverter.ToBaseUnit(f.Quantity, f.Unit));

            var requiredBase = UnitConverter.ToBaseUnit(ri.Quantity, ri.Unit);
            var missingBase = requiredBase - availableBase;

            if (missingBase <= 1e-9)
            {
                matchedCount++;
            }
            else
            {
                missing.Add(new MissingIngredientDto
                {
                    IngredientId = ri.IngredientId,
                    IngredientName = ri.Ingredient.Name,
                    MissingQuantity = Math.Round(UnitConverter.FromBaseUnit(missingBase, ri.Unit), 4),
                    Unit = ri.Unit
                });
            }
        }

        return (matchedCount, missing);
    }
}
