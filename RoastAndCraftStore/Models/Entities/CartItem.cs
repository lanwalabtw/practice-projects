namespace RoastAndCraftStore.Models.Entities;

public class CartItem
{
    public string OwnerKey { get; set; } = string.Empty; // UserId или GuestId из cookie
    public int ProductId { get; set; }
    public int Quantity { get; set; }
}
