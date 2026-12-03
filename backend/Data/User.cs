namespace SmartFridge.Api.Models;

public class User
{
    public int Id { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<FridgeItem> FoodItems { get; set; } = [];
    public List<ShoppingListItem> ShoppingListItems { get; set; } = [];
    public List<Notification> Notifications { get; set; } = [];
}