namespace SmartFridge.Api.DTOs;

public class NotificationResponseDto
{
    public int Id { get; set; }
    public int? FoodItemId { get; set; }
    public string? FoodItemName { get; set; }
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}
