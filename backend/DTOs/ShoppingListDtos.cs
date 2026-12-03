namespace SmartFridge.Api.DTOs;

public class CreateShoppingListItemRequestDto
{
    public int? IngredientId { get; set; }
    public string? IngredientName { get; set; }
    public double Quantity { get; set; }
    public string? Unit { get; set; }
}

public class UpdateShoppingListItemRequestDto
{
    public double Quantity { get; set; }
    public string? Unit { get; set; }
    public bool IsChecked { get; set; }
}

public class ShoppingListItemResponseDto
{
    public int Id { get; set; }
    public int IngredientId { get; set; }
    public string IngredientName { get; set; } = string.Empty;
    public double Quantity { get; set; }
    public string Unit { get; set; } = "g";
    public bool IsChecked { get; set; }
}
