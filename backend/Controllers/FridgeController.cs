using Microsoft.AspNetCore.Mvc;
using SmartFridge.Api.Models;
using SmartFridge.Api.Services;

namespace SmartFridge.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FridgeController : ControllerBase
{
    private static readonly string[] AllowedUnits = ["kg", "dkg", "g", "liter", "l", "dl", "cl", "ml"];

    private static readonly List<FridgeItem> _items =
    [
        new FridgeItem { Id = 1, Name = "Tej", Quantity = 1, Unit = "liter" },
        new FridgeItem { Id = 2, Name = "Csirkemell", Quantity = 500, Unit = "g" }
    ];

    [HttpGet]
    public IActionResult GetItems()
    {
        return Ok(_items);
    }

    [HttpGet("convert")]
    public IActionResult Convert(double quantity, string unit)
    {
        try
        {
            var converted = UnitConverter.ToBaseUnit(quantity, unit);
            return Ok(new { quantity, unit, converted });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost]
    public IActionResult AddItem([FromBody] FridgeItem newItem)
    {
        var error = ValidateItem(newItem);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        newItem.Name = newItem.Name.Trim();
        newItem.Unit = newItem.Unit.Trim().ToLowerInvariant();
        newItem.Id = _items.Count > 0 ? _items.Max(x => x.Id) + 1 : 1;
        _items.Add(newItem);

        return Ok(newItem);
    }

    [HttpPut("{id}")]
    public IActionResult UpdateItem(int id, [FromBody] FridgeItem updatedItem)
    {
        var existing = _items.FirstOrDefault(x => x.Id == id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett élelmiszer nem található." });
        }

        var error = ValidateItem(updatedItem);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        existing.Name = updatedItem.Name.Trim();
        existing.Quantity = updatedItem.Quantity;
        existing.Unit = updatedItem.Unit.Trim().ToLowerInvariant();
        existing.ExpirationDate = updatedItem.ExpirationDate;
        existing.CaloriesPer100 = updatedItem.CaloriesPer100;

        return Ok(existing);
    }

    [HttpDelete("{id}")]
    public IActionResult DeleteItem(int id)
    {
        var existing = _items.FirstOrDefault(x => x.Id == id);
        if (existing is null)
        {
            return NotFound(new { message = "A keresett élelmiszer nem található." });
        }

        _items.Remove(existing);
        return NoContent();
    }

    private static string? ValidateItem(FridgeItem item)
    {
        if (string.IsNullOrWhiteSpace(item.Name))
        {
            return "Az élelmiszer neve kötelező.";
        }

        if (item.Quantity <= 0)
        {
            return "A mennyiségnek nagyobbnak kell lennie 0-nál.";
        }

        if (string.IsNullOrWhiteSpace(item.Unit) ||
            !AllowedUnits.Contains(item.Unit.Trim().ToLowerInvariant()))
        {
            return "Érvénytelen mértékegység. Engedélyezett: kg, dkg, g, liter, dl, cl.";
        }

        return null;
    }
}