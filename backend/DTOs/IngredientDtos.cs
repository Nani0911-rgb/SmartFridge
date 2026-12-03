namespace SmartFridge.Api.DTOs;

public class CreateIngredientRequestDto
{
    public string? Name { get; set; }
    public string? DefaultUnit { get; set; }
    public double CaloriesPer100 { get; set; }
    /// <summary>Egy darab tömege grammban; darabos (db) alapanyagnál kötelező, másnál figyelmen kívül marad.</summary>
    public double? GramsPerPiece { get; set; }
}

public class IngredientResponseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string DefaultUnit { get; set; } = "g";
    public double CaloriesPer100 { get; set; }
    public double? GramsPerPiece { get; set; }
}
