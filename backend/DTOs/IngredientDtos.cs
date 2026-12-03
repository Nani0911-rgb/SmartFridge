namespace SmartFridge.Api.DTOs;

public class CreateIngredientRequestDto
{
    public string? Name { get; set; }
    public string? DefaultUnit { get; set; }
    public double CaloriesPer100 { get; set; }
}

public class IngredientResponseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string DefaultUnit { get; set; } = "g";
    public double CaloriesPer100 { get; set; }
}
