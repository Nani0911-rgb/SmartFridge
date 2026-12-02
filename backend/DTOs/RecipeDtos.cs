namespace SmartFridge.Api.DTOs;

public class RecipeIngredientDto
{
    public int IngredientId { get; set; }
    public string Name { get; set; } = string.Empty;
    public double Quantity { get; set; }
    public string Unit { get; set; } = "g";
}

public class MissingIngredientDto
{
    public int IngredientId { get; set; }
    public string IngredientName { get; set; } = string.Empty;
    public double MissingQuantity { get; set; }
    public string Unit { get; set; } = "g";
}

public class RecipeResponseDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Instructions { get; set; } = string.Empty;
    public int Servings { get; set; }
    public List<RecipeIngredientDto> Ingredients { get; set; } = [];
    public double TotalCalories { get; set; }
    public double CaloriesPerServing { get; set; }
    public bool? CanMake { get; set; }
    public int? MatchedIngredientsCount { get; set; }
    public int TotalIngredientsCount { get; set; }
    public List<MissingIngredientDto>? MissingIngredients { get; set; }
}
