namespace RoastAndCraftStore.Models.Entities;

public class AppUser
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty; // В Mock-режиме храним просто строкой для удобства тестов
    public string Role { get; set; } = "User"; // User, Moderator, Admin
    public int BonusPoints { get; set; } = 150;
    public string LoyaltyTier { get; set; } = "Coffee Lover";
}
