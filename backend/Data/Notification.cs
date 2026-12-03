namespace SmartFridge.Api.Models;

public class Notification
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public int? FoodItemId { get; set; }
    public FridgeItem? FoodItem { get; set; }

    /// <summary>
    /// Melyik lejárati dátumra szól (#45). Ha a tétel dátumát azóta módosították, az értesítés elavult:
    /// nem jelenik meg, és az új dátumra új értesítés készülhet.
    /// </summary>
    public DateOnly? ExpirationDate { get; set; }

    /// <summary>
    /// A létrehozáskor összeállított szöveg. Megjelenítéskor csak akkor használjuk, ha a tétel már nem létezik;
    /// egyébként a szöveg a tétel aktuális lejárati dátumából és a mai napból számolódik (#45).
    /// </summary>
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }

    /// <summary>Elvetett értesítés (#11): nem jelenik meg, és ugyanarra a tételre és dátumra nem jön létre újra.</summary>
    public bool IsDismissed { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}