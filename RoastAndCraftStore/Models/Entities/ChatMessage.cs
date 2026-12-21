namespace RoastAndCraftStore.Models.Entities;

public class ChatMessage
{
    public int Id { get; set; }
    public string Room { get; set; } = "community"; // "community" или "support"
    public string SenderName { get; set; } = string.Empty;
    public string SenderRole { get; set; } = "User";
    public string Text { get; set; } = string.Empty;
    public string? AttachedOrderNumber { get; set; }
    public string? AttachedOrderSummary { get; set; }
    public DateTime SentAt { get; set; } = DateTime.Now;
}
