namespace SmartFridge.Api.Models;

public class ShoppingListItem
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public int IngredientId { get; set; }
    public Ingredient Ingredient { get; set; } = null!;

    public double Quantity { get; set; }
    public string Unit { get; set; } = "g";
    public bool IsChecked { get; set; }
}