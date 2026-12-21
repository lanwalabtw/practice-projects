using RoastAndCraftStore.CQRS.Abstractions;
using RoastAndCraftStore.Data;
using RoastAndCraftStore.Models.Entities;

namespace RoastAndCraftStore.CQRS.Commands;

// --- 1. Добавить в корзину ---
public record CartSummaryResult(bool Success, string Message, int TotalCount, decimal TotalPrice);
public record AddToCartCommand(string OwnerKey, int ProductId, int Quantity = 1) : ICommand<CartSummaryResult>;

public class AddToCartCommandHandler : ICommandHandler<AddToCartCommand, CartSummaryResult>
{
    private readonly MockDatabase _db;
    public AddToCartCommandHandler(MockDatabase db) => _db = db;

    public CartSummaryResult Handle(AddToCartCommand command)
    {
        lock (_db.SyncLock)
        {
            var product = _db.Products.FirstOrDefault(p => p.Id == command.ProductId);
            if (product == null)
                return new CartSummaryResult(false, "Товар не найден", 0, 0);

            if (product.StockQuantity <= 0)
                return new CartSummaryResult(false, "Товар закончился на складе", GetTotalCount(command.OwnerKey), GetTotalPrice(command.OwnerKey));

            var existing = _db.CartItems.FirstOrDefault(c => c.OwnerKey == command.OwnerKey && c.ProductId == command.ProductId);
            if (existing != null)
            {
                if (existing.Quantity + command.Quantity > product.StockQuantity)
                    return new CartSummaryResult(false, $"На складе осталось только {product.StockQuantity} шт.", GetTotalCount(command.OwnerKey), GetTotalPrice(command.OwnerKey));

                existing.Quantity += command.Quantity;
            }
            else
            {
                _db.CartItems.Add(new CartItem
                {
                    OwnerKey = command.OwnerKey,
                    ProductId = command.ProductId,
                    Quantity = Math.Min(command.Quantity, product.StockQuantity)
                });
            }

            return new CartSummaryResult(true, $"«{product.Name}» добавлен в корзину", GetTotalCount(command.OwnerKey), GetTotalPrice(command.OwnerKey));
        }
    }

    private int GetTotalCount(string ownerKey) =>
        _db.CartItems.Where(c => c.OwnerKey == ownerKey).Sum(c => c.Quantity);

    private decimal GetTotalPrice(string ownerKey) =>
        _db.CartItems.Where(c => c.OwnerKey == ownerKey)
            .Sum(c => (_db.Products.FirstOrDefault(p => p.Id == c.ProductId)?.FinalPrice ?? 0) * c.Quantity);
}

// --- 2. Изменить количество или удалить из корзины ---
public record UpdateCartItemCommand(string OwnerKey, int ProductId, int Delta) : ICommand<CartSummaryResult>;

public class UpdateCartItemCommandHandler : ICommandHandler<UpdateCartItemCommand, CartSummaryResult>
{
    private readonly MockDatabase _db;
    public UpdateCartItemCommandHandler(MockDatabase db) => _db = db;

    public CartSummaryResult Handle(UpdateCartItemCommand command)
    {
        lock (_db.SyncLock)
        {
            var item = _db.CartItems.FirstOrDefault(c => c.OwnerKey == command.OwnerKey && c.ProductId == command.ProductId);
            if (item == null)
                return new CartSummaryResult(false, "Позиция не найдена", 0, 0);

            var product = _db.Products.FirstOrDefault(p => p.Id == command.ProductId);
            var newQty = item.Quantity + command.Delta;

            if (newQty <= 0)
            {
                _db.CartItems.Remove(item);
            }
            else if (product != null && newQty <= product.StockQuantity)
            {
                item.Quantity = newQty;
            }
            else
            {
                return new CartSummaryResult(false, "Превышен остаток на складе", GetTotalCount(command.OwnerKey), GetTotalPrice(command.OwnerKey));
            }

            return new CartSummaryResult(true, "Корзина обновлена", GetTotalCount(command.OwnerKey), GetTotalPrice(command.OwnerKey));
        }
    }

    private int GetTotalCount(string ownerKey) =>
        _db.CartItems.Where(c => c.OwnerKey == ownerKey).Sum(c => c.Quantity);

    private decimal GetTotalPrice(string ownerKey) =>
        _db.CartItems.Where(c => c.OwnerKey == ownerKey)
            .Sum(c => (_db.Products.FirstOrDefault(p => p.Id == c.ProductId)?.FinalPrice ?? 0) * c.Quantity);
}

// --- 3. Лайк товара через AJAX ---
public record LikeResult(bool Success, bool IsLiked, int LikesCount, string Message);
public record ToggleLikeCommand(string UserId, int ProductId) : ICommand<LikeResult>;

public class ToggleLikeCommandHandler : ICommandHandler<ToggleLikeCommand, LikeResult>
{
    private readonly MockDatabase _db;
    public ToggleLikeCommandHandler(MockDatabase db) => _db = db;

    public LikeResult Handle(ToggleLikeCommand command)
    {
        lock (_db.SyncLock)
        {
            var product = _db.Products.FirstOrDefault(p => p.Id == command.ProductId);
            if (product == null)
                return new LikeResult(false, false, 0, "Товар не найден");

            bool isLiked;
            if (product.LikedByUserIds.Contains(command.UserId))
            {
                product.LikedByUserIds.Remove(command.UserId);
                isLiked = false;
            }
            else
            {
                product.LikedByUserIds.Add(command.UserId);
                isLiked = true;
            }

            return new LikeResult(true, isLiked, product.LikedByUserIds.Count, isLiked ? "Добавлено в избранное" : "Лайк снят");
        }
    }
}

// --- 4. Отзыв на товар ---
public record AddReviewCommand(int ProductId, string UserId, string AuthorName, int Rating, string Text) : ICommand<OperationResult>;

public class AddReviewCommandHandler : ICommandHandler<AddReviewCommand, OperationResult>
{
    private readonly MockDatabase _db;
    public AddReviewCommandHandler(MockDatabase db) => _db = db;

    public OperationResult Handle(AddReviewCommand command)
    {
        if (string.IsNullOrWhiteSpace(command.Text))
            return new OperationResult(false, "Текст отзыва не может быть пустым");

        lock (_db.SyncLock)
        {
            var product = _db.Products.FirstOrDefault(p => p.Id == command.ProductId);
            if (product == null)
                return new OperationResult(false, "Товар не найден");

            _db.Reviews.Add(new Review
            {
                Id = _db.GetNextReviewId(),
                ProductId = command.ProductId,
                UserId = command.UserId,
                AuthorName = command.AuthorName,
                Rating = Math.Clamp(command.Rating, 1, 5),
                Text = command.Text.Trim(),
                CreatedAt = DateTime.Now
            });

            return new OperationResult(true, "Спасибо! Ваш отзыв опубликован.");
        }
    }
}

// --- 5. Ответ модератора на отзыв ---
public record ReplyReviewCommand(int ReviewId, string ModeratorName, string ReplyText) : ICommand<OperationResult>;

public class ReplyReviewCommandHandler : ICommandHandler<ReplyReviewCommand, OperationResult>
{
    private readonly MockDatabase _db;
    public ReplyReviewCommandHandler(MockDatabase db) => _db = db;

    public OperationResult Handle(ReplyReviewCommand command)
    {
        if (string.IsNullOrWhiteSpace(command.ReplyText))
            return new OperationResult(false, "Введите текст ответа");

        lock (_db.SyncLock)
        {
            var review = _db.Reviews.FirstOrDefault(r => r.Id == command.ReviewId);
            if (review == null)
                return new OperationResult(false, "Отзыв не найден");

            review.ModeratorReply = command.ReplyText.Trim();
            review.ModeratorName = command.ModeratorName;
            review.RepliedAt = DateTime.Now;

            // Создаём уведомление автору отзыва
            if (!string.IsNullOrEmpty(review.UserId))
            {
                var prod = _db.Products.FirstOrDefault(p => p.Id == review.ProductId);
                _db.Notifications.Add(new AppNotification
                {
                    Id = _db.GetNextNotificationId(),
                    UserId = review.UserId,
                    Title = "Ответ модератора на ваш отзыв",
                    Message = $"{command.ModeratorName} ответил(а) на ваш отзыв к товару «{prod?.Name ?? "Кофе"}».",
                    IsRead = false,
                    CreatedAt = DateTime.Now
                });
            }

            return new OperationResult(true, "Ответ модератора сохранён");
        }
    }
}

// --- 6. АТОМАРНОЕ создание заказа, списание со склада (с авто-скидкой 30% при < 3) и очистка корзины ---
public record CreateOrderResult(bool Success, string Message, string? OrderNumber);
public record CreateOrderCommand(
    string OwnerKey,
    string UserId,
    string CustomerName,
    string Phone,
    string DeliveryAddress,
    string PaymentMethod,
    string? Comment) : ICommand<CreateOrderResult>;

public class CreateOrderCommandHandler : ICommandHandler<CreateOrderCommand, CreateOrderResult>
{
    private readonly MockDatabase _db;
    public CreateOrderCommandHandler(MockDatabase db) => _db = db;

    public CreateOrderResult Handle(CreateOrderCommand command)
    {
        // Атомарная блокировка: либо выполняются все шаги (проверка остатков, списание, создание заказа, очистка корзины), либо откат
        lock (_db.SyncLock)
        {
            var cartItems = _db.CartItems.Where(c => c.OwnerKey == command.OwnerKey).ToList();
            if (!cartItems.Any())
                return new CreateOrderResult(false, "Корзина пуста", null);

            // Шаг 1: Валидация остатков перед любыми изменениями
            var preparedItems = new List<(Product Product, int Qty, decimal Price)>();
            foreach (var ci in cartItems)
            {
                var product = _db.Products.FirstOrDefault(p => p.Id == ci.ProductId);
                if (product == null || product.StockQuantity < ci.Quantity)
                {
                    return new CreateOrderResult(false, $"Недостаточно товара «{product?.Name ?? "Неизвестно"}» на складе.", null);
                }
                preparedItems.Add((product, ci.Quantity, product.FinalPrice));
            }

            // Шаг 2: Списание остатков со склада (при остатке < 3 автоматически сработает HasLowStockDiscount = true!)
            var orderItems = new List<OrderItem>();
            decimal total = 0;

            foreach (var entry in preparedItems)
            {
                entry.Product.StockQuantity -= entry.Qty;
                total += entry.Price * entry.Qty;

                orderItems.Add(new OrderItem
                {
                    ProductId = entry.Product.Id,
                    ProductName = entry.Product.Name,
                    Quantity = entry.Qty,
                    UnitPrice = entry.Price
                });
            }

            // Шаг 3: Создание заказа
            var orderId = _db.GetNextOrderId();
            var orderNumber = $"RC-{orderId}";

            var order = new Order
            {
                Id = orderId,
                OrderNumber = orderNumber,
                UserId = command.UserId,
                CustomerName = command.CustomerName.Trim(),
                Phone = command.Phone.Trim(),
                DeliveryAddress = command.DeliveryAddress.Trim(),
                PaymentMethod = command.PaymentMethod,
                Comment = command.Comment?.Trim(),
                Status = "Новый",
                TotalAmount = total,
                CreatedAt = DateTime.Now,
                Items = orderItems
            };
            _db.Orders.Add(order);

            // Шаг 4: Атомарная очистка корзины
            _db.CartItems.RemoveAll(c => c.OwnerKey == command.OwnerKey);

            // Шаг 5: Начисление бонусов и уведомление пользователю
            var user = _db.Users.FirstOrDefault(u => u.Id == command.UserId);
            if (user != null)
            {
                int earned = (int)Math.Round(total * 0.05m);
                user.BonusPoints += earned;
                _db.Notifications.Add(new AppNotification
                {
                    Id = _db.GetNextNotificationId(),
                    UserId = user.Id,
                    Title = $"Заказ {orderNumber} оформлен!",
                    Message = $"Сумма заказа: {total:N0} ₽. Начислено +{earned} бонусных баллов.",
                    IsRead = false,
                    CreatedAt = DateTime.Now
                });
            }

            return new CreateOrderResult(true, $"Заказ {orderNumber} успешно оформлен!", orderNumber);
        }
    }
}

// --- 7. Изменение заказа модератором ---
public record UpdateOrderCommand(int OrderId, string Status, string DeliveryAddress, string? Comment) : ICommand<OperationResult>;

public class UpdateOrderCommandHandler : ICommandHandler<UpdateOrderCommand, OperationResult>
{
    private readonly MockDatabase _db;
    public UpdateOrderCommandHandler(MockDatabase db) => _db = db;

    public OperationResult Handle(UpdateOrderCommand command)
    {
        lock (_db.SyncLock)
        {
            var order = _db.Orders.FirstOrDefault(o => o.Id == command.OrderId);
            if (order == null)
                return new OperationResult(false, "Заказ не найден");

            order.Status = command.Status;
            if (!string.IsNullOrWhiteSpace(command.DeliveryAddress))
                order.DeliveryAddress = command.DeliveryAddress.Trim();
            order.Comment = command.Comment?.Trim();

            if (!string.IsNullOrEmpty(order.UserId))
            {
                _db.Notifications.Add(new AppNotification
                {
                    Id = _db.GetNextNotificationId(),
                    UserId = order.UserId,
                    Title = $"Статус заказа {order.OrderNumber} обновлён",
                    Message = $"Новый статус вашего заказа: «{order.Status}».",
                    IsRead = false,
                    CreatedAt = DateTime.Now
                });
            }

            return new OperationResult(true, $"Заказ {order.OrderNumber} обновлён");
        }
    }
}

// --- 8. Удаление заказа модератором ---
public record DeleteOrderCommand(int OrderId) : ICommand<OperationResult>;

public class DeleteOrderCommandHandler : ICommandHandler<DeleteOrderCommand, OperationResult>
{
    private readonly MockDatabase _db;
    public DeleteOrderCommandHandler(MockDatabase db) => _db = db;

    public OperationResult Handle(DeleteOrderCommand command)
    {
        lock (_db.SyncLock)
        {
            var order = _db.Orders.FirstOrDefault(o => o.Id == command.OrderId);
            if (order == null)
                return new OperationResult(false, "Заказ не найден");

            _db.Orders.Remove(order);
            return new OperationResult(true, $"Заказ {order.OrderNumber} удалён");
        }
    }
}

// --- 9. Обновление остатка товара на складе (для демонстрации порога < 3 и скидки 30%) ---
public record UpdateProductStockCommand(int ProductId, int NewStock) : ICommand<OperationResult>;

public class UpdateProductStockCommandHandler : ICommandHandler<UpdateProductStockCommand, OperationResult>
{
    private readonly MockDatabase _db;
    public UpdateProductStockCommandHandler(MockDatabase db) => _db = db;

    public OperationResult Handle(UpdateProductStockCommand command)
    {
        lock (_db.SyncLock)
        {
            var product = _db.Products.FirstOrDefault(p => p.Id == command.ProductId);
            if (product == null)
                return new OperationResult(false, "Товар не найден");

            product.StockQuantity = Math.Max(0, command.NewStock);
            var discountNote = product.HasLowStockDiscount ? " (Автоматически активирована скидка 30%!)" : "";
            return new OperationResult(true, $"Остаток «{product.Name}»: {product.StockQuantity} шт.{discountNote}");
        }
    }
}

// --- 10. Управление ролями пользователей (только Admin) ---
public record ChangeUserRoleCommand(string TargetUserId, string NewRole) : ICommand<OperationResult>;

public class ChangeUserRoleCommandHandler : ICommandHandler<ChangeUserRoleCommand, OperationResult>
{
    private readonly MockDatabase _db;
    public ChangeUserRoleCommandHandler(MockDatabase db) => _db = db;

    public OperationResult Handle(ChangeUserRoleCommand command)
    {
        var allowedRoles = new[] { "User", "Moderator", "Admin" };
        if (!allowedRoles.Contains(command.NewRole))
            return new OperationResult(false, "Недопустимая роль");

        lock (_db.SyncLock)
        {
            var user = _db.Users.FirstOrDefault(u => u.Id == command.TargetUserId);
            if (user == null)
                return new OperationResult(false, "Пользователь не найден");

            user.Role = command.NewRole;
            return new OperationResult(true, $"Роль пользователя {user.FullName} изменена на {command.NewRole}");
        }
    }
}

// --- 11. Прочитать одно уведомление ---
public record MarkNotificationReadCommand(int NotificationId, string UserId) : ICommand<OperationResult>;

public class MarkNotificationReadCommandHandler : ICommandHandler<MarkNotificationReadCommand, OperationResult>
{
    private readonly MockDatabase _db;
    public MarkNotificationReadCommandHandler(MockDatabase db) => _db = db;

    public OperationResult Handle(MarkNotificationReadCommand command)
    {
        lock (_db.SyncLock)
        {
            var notif = _db.Notifications.FirstOrDefault(n => n.Id == command.NotificationId && n.UserId == command.UserId);
            if (notif == null)
                return new OperationResult(false, "Уведомление не найдено");

            notif.IsRead = true;
            return new OperationResult(true, "Уведомление отмечено прочитанным");
        }
    }
}
