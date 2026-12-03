namespace SmartFridge.Api.Models;

public class Recipe
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Instructions { get; set; } = string.Empty;
    public int Servings { get; set; } = 1;

    public List<RecipeIngredient> RecipeIngredients { get; set; } = [];
}