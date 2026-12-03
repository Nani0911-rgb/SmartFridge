namespace SmartFridge.Api.DTOs;

public class NotificationResponseDto
{
    public int Id { get; set; }
    public int? FoodItemId { get; set; }
    public string? FoodItemName { get; set; }
    /// <summary>A lejárati dátum, amelyre az értesítés szól (#45).</summary>
    public DateOnly? ExpirationDate { get; set; }
    /// <summary>A tétel aktuális lejárati dátumából és a mai napból számolt szöveg; törölt tételnél a tárolt szöveg.</summary>
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}
