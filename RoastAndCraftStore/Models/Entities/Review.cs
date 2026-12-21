namespace RoastAndCraftStore.Models.Entities;

public class Review
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string AuthorName { get; set; } = string.Empty;
    public int Rating { get; set; } = 5;
    public string Text { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.Now;

    // Ответ модератора / администратора
    public string? ModeratorReply { get; set; }
    public string? ModeratorName { get; set; }
    public DateTime? RepliedAt { get; set; }
}
