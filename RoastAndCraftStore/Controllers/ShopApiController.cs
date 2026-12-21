using Microsoft.AspNetCore.Mvc;
using RoastAndCraftStore.CQRS.Abstractions;
using RoastAndCraftStore.CQRS.Commands;
using RoastAndCraftStore.CQRS.Queries;
using RoastAndCraftStore.Models.DTOs;

namespace RoastAndCraftStore.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ShopApiController : BaseStoreController
{
    private readonly ICommandHandler<AddToCartCommand, CartSummaryResult> _addToCart;
    private readonly ICommandHandler<UpdateCartItemCommand, CartSummaryResult> _updateCart;
    private readonly ICommandHandler<ToggleLikeCommand, LikeResult> _toggleLike;
    private readonly IQueryHandler<GetCartQuery, CartDto> _getCart;

    public ShopApiController(
        ICommandHandler<AddToCartCommand, CartSummaryResult> addToCart,
        ICommandHandler<UpdateCartItemCommand, CartSummaryResult> updateCart,
        ICommandHandler<ToggleLikeCommand, LikeResult> toggleLike,
        IQueryHandler<GetCartQuery, CartDto> getCart)
    {
        _addToCart = addToCart;
        _updateCart = updateCart;
        _toggleLike = toggleLike;
        _getCart = getCart;
    }

    [HttpGet("cart")]
    public IActionResult GetCartSummary()
    {
        var ownerKey = GetOrCreateOwnerKey();
        var cart = _getCart.Handle(new GetCartQuery(ownerKey));
        return Ok(new { totalCount = cart.TotalCount, totalPrice = cart.TotalPrice, items = cart.Items });
    }

    [HttpPost("cart/add")]
    public IActionResult AddToCart([FromBody] CartActionRequest req)
    {
        var ownerKey = GetOrCreateOwnerKey();
        var res = _addToCart.Handle(new AddToCartCommand(ownerKey, req.ProductId, req.Quantity > 0 ? req.Quantity : 1));
        return Ok(new
        {
            success = res.Success,
            message = res.Message,
            totalCount = res.TotalCount,
            totalPrice = res.TotalPrice
        });
    }

    [HttpPost("cart/update")]
    public IActionResult UpdateCart([FromBody] CartUpdateRequest req)
    {
        var ownerKey = GetOrCreateOwnerKey();
        var res = _updateCart.Handle(new UpdateCartItemCommand(ownerKey, req.ProductId, req.Delta));
        var cart = _getCart.Handle(new GetCartQuery(ownerKey));
        return Ok(new
        {
            success = res.Success,
            message = res.Message,
            totalCount = cart.TotalCount,
            totalPrice = cart.TotalPrice,
            items = cart.Items
        });
    }

    [HttpPost("like/{productId:int}")]
    public IActionResult ToggleLike(int productId)
    {
        var userKey = CurrentUserId ?? GetOrCreateOwnerKey();
        var res = _toggleLike.Handle(new ToggleLikeCommand(userKey, productId));
        return Ok(new
        {
            success = res.Success,
            isLiked = res.IsLiked,
            likesCount = res.LikesCount,
            message = res.Message
        });
    }

    [HttpPost("compare/{productId:int}")]
    public IActionResult ToggleCompare(int productId)
    {
        var ids = GetCompareIds();
        bool added;
        if (ids.Contains(productId))
        {
            ids.Remove(productId);
            added = false;
        }
        else
        {
            if (ids.Count >= 4)
                return Ok(new { success = false, count = ids.Count, message = "Можно сравнивать не более 4 товаров" });

            ids.Add(productId);
            added = true;
        }

        Response.Cookies.Append("CompareIds", string.Join(",", ids), new CookieOptions
        {
            Expires = DateTimeOffset.UtcNow.AddDays(3)
        });

        return Ok(new
        {
            success = true,
            added,
            count = ids.Count,
            message = added ? "Добавлено к сравнению" : "Убрано из сравнения"
        });
    }
}

public record CartActionRequest(int ProductId, int Quantity = 1);
public record CartUpdateRequest(int ProductId, int Delta);
