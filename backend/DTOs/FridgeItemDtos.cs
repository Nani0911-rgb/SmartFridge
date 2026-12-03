namespace SmartFridge.Api.DTOs;

public class FridgeItemRequestDto
{
    public string? Name { get; set; }
    public double Quantity { get; set; }
    public string? Unit { get; set; }
    public DateOnly ExpirationDate { get; set; }
    public double CaloriesPer100 { get; set; }
    public int? UserId { get; set; }
    public int? IngredientId { get; set; }
}

public class FridgeItemResponseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public double Quantity { get; set; }
    public string Unit { get; set; } = "g";
    public DateOnly ExpirationDate { get; set; }
    public double CaloriesPer100 { get; set; }
    public int? UserId { get; set; }
    public int? IngredientId { get; set; }
}
