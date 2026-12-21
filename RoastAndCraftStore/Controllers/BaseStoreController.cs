using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;

namespace RoastAndCraftStore.Controllers;

public abstract class BaseStoreController : Controller
{
    protected string? CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);
    protected string CurrentUserName => User.Identity?.Name ?? "Гость";
    protected string CurrentUserRole => User.FindFirstValue(ClaimTypes.Role) ?? "Guest";

    protected string GetOrCreateOwnerKey()
    {
        if (!string.IsNullOrEmpty(CurrentUserId))
            return CurrentUserId;

        if (Request.Cookies.TryGetValue("GuestCartId", out var guestId) && !string.IsNullOrEmpty(guestId))
            return guestId;

        var newGuestId = "guest-" + Guid.NewGuid().ToString("N")[..12];
        Response.Cookies.Append("GuestCartId", newGuestId, new CookieOptions
        {
            HttpOnly = true,
            Expires = DateTimeOffset.UtcNow.AddDays(7)
        });
        return newGuestId;
    }

    protected List<int> GetCompareIds()
    {
        if (!Request.Cookies.TryGetValue("CompareIds", out var raw) || string.IsNullOrWhiteSpace(raw))
            return new List<int>();

        return raw.Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => int.TryParse(s, out var id) ? id : 0)
            .Where(id => id > 0)
            .Distinct()
            .Take(4)
            .ToList();
    }
}
