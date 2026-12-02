namespace SmartFridge.Api.Models;

public class Ingredient
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string DefaultUnit { get; set; } = "g";
    public double CaloriesPer100 { get; set; }

    public List<FridgeItem> FoodItems { get; set; } = [];
    public List<ShoppingListItem> ShoppingListItems { get; set; } = [];
    public List<RecipeIngredient> RecipeIngredients { get; set; } = [];
}