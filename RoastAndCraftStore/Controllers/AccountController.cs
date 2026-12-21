using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RoastAndCraftStore.CQRS.Abstractions;
using RoastAndCraftStore.CQRS.Commands;
using RoastAndCraftStore.CQRS.Queries;
using RoastAndCraftStore.Data;
using RoastAndCraftStore.Models.DTOs;
using RoastAndCraftStore.Models.Entities;
using RoastAndCraftStore.Models.ViewModels;

namespace RoastAndCraftStore.Controllers;

public class AccountController : BaseStoreController
{
    private readonly MockDatabase _db;
    private readonly IQueryHandler<GetOrdersQuery, List<OrderDto>> _ordersQuery;
    private readonly IQueryHandler<GetProductsQuery, ProductListDto> _productsQuery;
    private readonly ICommandHandler<UpdateOrderCommand, OperationResult> _updateOrderCommand;
    private readonly ICommandHandler<DeleteOrderCommand, OperationResult> _deleteOrderCommand;
    private readonly ICommandHandler<UpdateProductStockCommand, OperationResult> _updateStockCommand;
    private readonly ICommandHandler<ChangeUserRoleCommand, OperationResult> _changeRoleCommand;
    private readonly ICommandHandler<MarkNotificationReadCommand, OperationResult> _markNotifCommand;

    public AccountController(
        MockDatabase db,
        IQueryHandler<GetOrdersQuery, List<OrderDto>> ordersQuery,
        IQueryHandler<GetProductsQuery, ProductListDto> productsQuery,
        ICommandHandler<UpdateOrderCommand, OperationResult> updateOrderCommand,
        ICommandHandler<DeleteOrderCommand, OperationResult> deleteOrderCommand,
        ICommandHandler<UpdateProductStockCommand, OperationResult> updateStockCommand,
        ICommandHandler<ChangeUserRoleCommand, OperationResult> changeRoleCommand,
        ICommandHandler<MarkNotificationReadCommand, OperationResult> markNotifCommand)
    {
        _db = db;
        _ordersQuery = ordersQuery;
        _productsQuery = productsQuery;
        _updateOrderCommand = updateOrderCommand;
        _deleteOrderCommand = deleteOrderCommand;
        _updateStockCommand = updateStockCommand;
        _changeRoleCommand = changeRoleCommand;
        _markNotifCommand = markNotifCommand;
    }

    [HttpGet]
    public IActionResult Login() => View(new LoginViewModel());

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Login(LoginViewModel model)
    {
        if (!ModelState.IsValid) return View(model);

        AppUser? user;
        lock (_db.SyncLock)
        {
            user = _db.Users.FirstOrDefault(u =>
                u.Email.Equals(model.Email.Trim(), StringComparison.OrdinalIgnoreCase) &&
                u.Password == model.Password);
        }

        if (user == null)
        {
            ModelState.AddModelError(string.Empty, "Неверный Email или пароль.");
            return View(model);
        }

        await SignInUserAsync(user);
        TempData["Success"] = $"С возвращением, {user.FullName}!";
        return RedirectToAction("Index", "Store");
    }

    // Быстрый демо-вход в 1 клик (удобно при показе ролей преподавателю)
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> QuickDemoLogin(string email)
    {
        AppUser? user;
        lock (_db.SyncLock)
        {
            user = _db.Users.FirstOrDefault(u => u.Email.Equals(email, StringComparison.OrdinalIgnoreCase));
        }

        if (user != null)
        {
            await SignInUserAsync(user);
            TempData["Success"] = $"Вы вошли как: {user.FullName} (Роль: {user.Role})";
        }
        return RedirectToAction("Index", "Store");
    }

    [HttpGet]
    public IActionResult Register() => View(new RegisterViewModel());

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Register(RegisterViewModel model)
    {
        if (!ModelState.IsValid) return View(model);

        AppUser newUser;
        lock (_db.SyncLock)
        {
            if (_db.Users.Any(u => u.Email.Equals(model.Email.Trim(), StringComparison.OrdinalIgnoreCase)))
            {
                ModelState.AddModelError("Email", "Пользователь с таким Email уже зарегистрирован.");
                return View(model);
            }

            newUser = new AppUser
            {
                Email = model.Email.Trim(),
                FullName = model.FullName.Trim(),
                Phone = model.Phone.Trim(),
                Password = model.Password,
                Role = "User",
                BonusPoints = 200,
                LoyaltyTier = "Coffee Lover"
            };
            _db.Users.Add(newUser);
            _db.Notifications.Add(new AppNotification
            {
                Id = _db.GetNextNotificationId(),
                UserId = newUser.Id,
                Title = "Добро пожаловать в ROAST & CRAFT!",
                Message = "Мы подарили вам +200 приветственных бонусов на первый заказ.",
                IsRead = false,
                CreatedAt = DateTime.Now
            });
        }

        await SignInUserAsync(newUser);
        TempData["Success"] = "Регистрация завершена! Вам начислено 200 бонусов.";
        return RedirectToAction("Index", "Store");
    }

    [HttpGet]
    public IActionResult ForgotPassword() => View(new ForgotPasswordViewModel());

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult ForgotPassword(ForgotPasswordViewModel model)
    {
        if (!ModelState.IsValid) return View(model);

        lock (_db.SyncLock)
        {
            var user = _db.Users.FirstOrDefault(u => u.Email.Equals(model.Email.Trim(), StringComparison.OrdinalIgnoreCase));
            if (user == null)
            {
                ModelState.AddModelError("Email", "Аккаунт с таким Email не найден.");
                return View(model);
            }

            user.Password = model.NewPassword;
        }

        TempData["Success"] = "Пароль успешно изменён! Войдите с новым паролем.";
        return RedirectToAction(nameof(Login));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return RedirectToAction("Index", "Store");
    }

    [Authorize]
    public IActionResult Profile()
    {
        AppUser? user;
        List<AppNotification> notifications;
        lock (_db.SyncLock)
        {
            user = _db.Users.FirstOrDefault(u => u.Id == CurrentUserId);
            notifications = _db.Notifications
                .Where(n => n.UserId == CurrentUserId)
                .OrderByDescending(n => n.CreatedAt)
                .ToList();
        }

        if (user == null) return RedirectToAction(nameof(Login));

        var vm = new ProfileViewModel
        {
            User = user,
            Orders = _ordersQuery.Handle(new GetOrdersQuery(user.Id)),
            Notifications = notifications
        };
        return View(vm);
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public IActionResult ReadNotification(int id)
    {
        _markNotifCommand.Handle(new MarkNotificationReadCommand(id, CurrentUserId!));
        return RedirectToAction(nameof(Profile));
    }

    // Панель модератора и администратора
    [Authorize(Roles = "Moderator,Admin")]
    public IActionResult AdminPanel()
    {
        List<AppUser> users;
        lock (_db.SyncLock)
        {
            users = _db.Users.ToList();
        }

        var vm = new AdminDashboardViewModel
        {
            Orders = _ordersQuery.Handle(new GetOrdersQuery()),
            Users = users,
            Products = _productsQuery.Handle(new GetProductsQuery(null, null, CurrentUserId)).Products
        };
        return View(vm);
    }

    [HttpPost]
    [Authorize(Roles = "Moderator,Admin")]
    [ValidateAntiForgeryToken]
    public IActionResult UpdateOrder(int orderId, string status, string deliveryAddress, string? comment)
    {
        var res = _updateOrderCommand.Handle(new UpdateOrderCommand(orderId, status, deliveryAddress, comment));
        TempData[res.Success ? "Success" : "Error"] = res.Message;
        return RedirectToAction(nameof(AdminPanel));
    }

    [HttpPost]
    [Authorize(Roles = "Moderator,Admin")]
    [ValidateAntiForgeryToken]
    public IActionResult DeleteOrder(int orderId)
    {
        var res = _deleteOrderCommand.Handle(new DeleteOrderCommand(orderId));
        TempData[res.Success ? "Success" : "Error"] = res.Message;
        return RedirectToAction(nameof(AdminPanel));
    }

    [HttpPost]
    [Authorize(Roles = "Moderator,Admin")]
    [ValidateAntiForgeryToken]
    public IActionResult UpdateStock(int productId, int newStock)
    {
        var res = _updateStockCommand.Handle(new UpdateProductStockCommand(productId, newStock));
        TempData[res.Success ? "Success" : "Error"] = res.Message;
        return RedirectToAction(nameof(AdminPanel));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    [ValidateAntiForgeryToken]
    public IActionResult ChangeRole(string targetUserId, string newRole)
    {
        var res = _changeRoleCommand.Handle(new ChangeUserRoleCommand(targetUserId, newRole));
        TempData[res.Success ? "Success" : "Error"] = res.Message;
        return RedirectToAction(nameof(AdminPanel));
    }

    private async Task SignInUserAsync(AppUser user)
    {
        // Переносим гостевую корзину в корзину авторизованного пользователя
        if (Request.Cookies.TryGetValue("GuestCartId", out var guestId) && !string.IsNullOrEmpty(guestId))
        {
            lock (_db.SyncLock)
            {
                var guestItems = _db.CartItems.Where(c => c.OwnerKey == guestId).ToList();
                foreach (var gi in guestItems)
                {
                    var existing = _db.CartItems.FirstOrDefault(c => c.OwnerKey == user.Id && c.ProductId == gi.ProductId);
                    if (existing != null) existing.Quantity += gi.Quantity;
                    else gi.OwnerKey = user.Id;
                }
                _db.CartItems.RemoveAll(c => c.OwnerKey == guestId);
            }
        }

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Role, user.Role)
        };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity));
    }
}
