using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RoastAndCraftStore.CQRS.Abstractions;
using RoastAndCraftStore.CQRS.Commands;
using RoastAndCraftStore.CQRS.Queries;
using RoastAndCraftStore.Data;
using RoastAndCraftStore.Models.DTOs;
using RoastAndCraftStore.Models.ViewModels;

namespace RoastAndCraftStore.Controllers;

public class StoreController : BaseStoreController
{
    private readonly IQueryHandler<GetProductsQuery, ProductListDto> _productsQuery;
    private readonly IQueryHandler<GetProductDetailsQuery, ProductDetailsDto?> _detailsQuery;
    private readonly IQueryHandler<GetCartQuery, CartDto> _cartQuery;
    private readonly IQueryHandler<GetCompareProductsQuery, List<ProductDto>> _compareQuery;
    private readonly IQueryHandler<GetOrdersQuery, List<OrderDto>> _ordersQuery;
    private readonly ICommandHandler<AddReviewCommand, OperationResult> _addReviewCommand;
    private readonly ICommandHandler<ReplyReviewCommand, OperationResult> _replyReviewCommand;
    private readonly ICommandHandler<CreateOrderCommand, CreateOrderResult> _createOrderCommand;
    private readonly MockDatabase _db;

    public StoreController(
        IQueryHandler<GetProductsQuery, ProductListDto> productsQuery,
        IQueryHandler<GetProductDetailsQuery, ProductDetailsDto?> detailsQuery,
        IQueryHandler<GetCartQuery, CartDto> cartQuery,
        IQueryHandler<GetCompareProductsQuery, List<ProductDto>> compareQuery,
        IQueryHandler<GetOrdersQuery, List<OrderDto>> ordersQuery,
        ICommandHandler<AddReviewCommand, OperationResult> addReviewCommand,
        ICommandHandler<ReplyReviewCommand, OperationResult> replyReviewCommand,
        ICommandHandler<CreateOrderCommand, CreateOrderResult> createOrderCommand,
        MockDatabase db)
    {
        _productsQuery = productsQuery;
        _detailsQuery = detailsQuery;
        _cartQuery = cartQuery;
        _compareQuery = compareQuery;
        _ordersQuery = ordersQuery;
        _addReviewCommand = addReviewCommand;
        _replyReviewCommand = replyReviewCommand;
        _createOrderCommand = createOrderCommand;
        _db = db;
    }

    public IActionResult Index(int? categoryId, string? search)
    {
        GetOrCreateOwnerKey();
        var model = _productsQuery.Handle(new GetProductsQuery(categoryId, search, CurrentUserId));
        ViewBag.CompareIds = GetCompareIds();
        return View(model);
    }

    public IActionResult Details(int id)
    {
        var dto = _detailsQuery.Handle(new GetProductDetailsQuery(id, CurrentUserId));
        if (dto == null) return NotFound();
        return View(dto);
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public IActionResult AddReview(int productId, int rating, string text)
    {
        var result = _addReviewCommand.Handle(new AddReviewCommand(productId, CurrentUserId!, CurrentUserName, rating, text));
        TempData[result.Success ? "Success" : "Error"] = result.Message;
        return RedirectToAction(nameof(Details), new { id = productId });
    }

    [HttpPost]
    [Authorize(Roles = "Moderator,Admin")]
    [ValidateAntiForgeryToken]
    public IActionResult ReplyReview(int productId, int reviewId, string replyText)
    {
        var result = _replyReviewCommand.Handle(new ReplyReviewCommand(reviewId, CurrentUserName, replyText));
        TempData[result.Success ? "Success" : "Error"] = result.Message;
        return RedirectToAction(nameof(Details), new { id = productId });
    }

    public IActionResult Cart()
    {
        var ownerKey = GetOrCreateOwnerKey();
        var cart = _cartQuery.Handle(new GetCartQuery(ownerKey));
        return View(cart);
    }

    [HttpGet]
    public IActionResult Checkout()
    {
        var ownerKey = GetOrCreateOwnerKey();
        var cart = _cartQuery.Handle(new GetCartQuery(ownerKey));
        if (!cart.Items.Any())
        {
            TempData["Error"] = "Добавьте товары в корзину перед оформлением заказа.";
            return RedirectToAction(nameof(Index));
        }

        var vm = new CheckoutViewModel { Cart = cart };
        if (!string.IsNullOrEmpty(CurrentUserId))
        {
            var user = _db.Users.FirstOrDefault(u => u.Id == CurrentUserId);
            if (user != null)
            {
                vm.CustomerName = user.FullName;
                vm.Phone = user.Phone;
            }
        }
        return View(vm);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Checkout(CheckoutViewModel model)
    {
        var ownerKey = GetOrCreateOwnerKey();
        model.Cart = _cartQuery.Handle(new GetCartQuery(ownerKey));

        if (!ModelState.IsValid)
            return View(model);

        var result = _createOrderCommand.Handle(new CreateOrderCommand(
            ownerKey,
            CurrentUserId ?? ownerKey,
            model.CustomerName,
            model.Phone,
            model.DeliveryAddress,
            model.PaymentMethod,
            model.Comment));

        if (!result.Success)
        {
            TempData["Error"] = result.Message;
            return View(model);
        }

        TempData["Success"] = $"{result.Message} Корзина автоматически очищена.";
        return RedirectToAction(nameof(OrderSuccess), new { orderNumber = result.OrderNumber });
    }

    public IActionResult OrderSuccess(string orderNumber)
    {
        ViewBag.OrderNumber = orderNumber;
        return View();
    }

    public IActionResult Compare()
    {
        var ids = GetCompareIds();
        var products = _compareQuery.Handle(new GetCompareProductsQuery(ids, CurrentUserId));
        return View(products);
    }

    public IActionResult Chat()
    {
        var userOrders = !string.IsNullOrEmpty(CurrentUserId)
            ? _ordersQuery.Handle(new GetOrdersQuery(CurrentUserId))
            : new List<OrderDto>();

        ViewBag.UserOrders = userOrders;
        lock (_db.SyncLock)
        {
            ViewBag.CommunityMessages = _db.ChatMessages.Where(m => m.Room == "community").TakeLast(40).ToList();
            ViewBag.SupportMessages = _db.ChatMessages.Where(m => m.Room == "support").TakeLast(40).ToList();
        }
        return View();
    }
}
