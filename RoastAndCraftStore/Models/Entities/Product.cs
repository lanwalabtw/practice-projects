namespace RoastAndCraftStore.Models.Entities;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string ShortDescription { get; set; } = string.Empty;
    public string FullDescription { get; set; } = string.Empty;
    public decimal BasePrice { get; set; }
    public int StockQuantity { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public int CategoryId { get; set; }

    // Характеристики для сравнения товаров
    public string Origin { get; set; } = string.Empty;
    public string RoastLevel { get; set; } = string.Empty;
    public string FlavorNotes { get; set; } = string.Empty;
    public string WeightOrVolume { get; set; } = string.Empty;
    public int AcidityScore { get; set; } // 1..5
    public int BodyScore { get; set; }    // 1..5

    public List<string> LikedByUserIds { get; set; } = new();

    // Бизнес-правило: как только на складе < 3 товаров, включается скидка 30%
    public bool HasLowStockDiscount => StockQuantity > 0 && StockQuantity < 3;
    public decimal FinalPrice => HasLowStockDiscount ? Math.Round(BasePrice * 0.70m, 0) : BasePrice;
}
