using RoastAndCraftStore.CQRS.Abstractions;
using RoastAndCraftStore.Data;
using RoastAndCraftStore.Models.DTOs;

namespace RoastAndCraftStore.CQRS.Queries;

// --- 1. Список товаров с фильтрацией по категории и поиску ---
public record GetProductsQuery(int? CategoryId, string? Search, string? CurrentUserId) : IQuery<ProductListDto>;

public class GetProductsQueryHandler : IQueryHandler<GetProductsQuery, ProductListDto>
{
    private readonly MockDatabase _db;
    public GetProductsQueryHandler(MockDatabase db) => _db = db;

    public ProductListDto Handle(GetProductsQuery query)
    {
        lock (_db.SyncLock)
        {
            var categories = _db.Categories.Select(c => new CategoryDto
            {
                Id = c.Id,
                Name = c.Name,
                Description = c.Description,
                ProductCount = _db.Products.Count(p => p.CategoryId == c.Id)
            }).ToList();

            var productsQuery = _db.Products.AsEnumerable();

            if (query.CategoryId.HasValue && query.CategoryId.Value > 0)
            {
                productsQuery = productsQuery.Where(p => p.CategoryId == query.CategoryId.Value);
            }

            if (!string.IsNullOrWhiteSpace(query.Search))
            {
                var term = query.Search.Trim().ToLowerInvariant();
                productsQuery = productsQuery.Where(p =>
                    p.Name.ToLowerInvariant().Contains(term) ||
                    p.FlavorNotes.ToLowerInvariant().Contains(term) ||
                    p.Origin.ToLowerInvariant().Contains(term));
            }

            var productDtos = productsQuery.Select(p => MapToDto(p, query.CurrentUserId)).ToList();

            return new ProductListDto
            {
                Products = productDtos,
                Categories = categories,
                SelectedCategoryId = query.CategoryId,
                SearchQuery = query.Search
            };
        }
    }

    private ProductDto MapToDto(Models.Entities.Product p, string? userId)
    {
        var cat = _db.Categories.FirstOrDefault(c => c.Id == p.CategoryId);
        return new ProductDto
        {
            Id = p.Id,
            Name = p.Name,
            ShortDescription = p.ShortDescription,
            FullDescription = p.FullDescription,
            BasePrice = p.BasePrice,
            FinalPrice = p.FinalPrice,
            HasLowStockDiscount = p.HasLowStockDiscount,
            StockQuantity = p.StockQuantity,
            ImageUrl = p.ImageUrl,
            CategoryId = p.CategoryId,
            CategoryName = cat?.Name ?? "Кофе",
            Origin = p.Origin,
            RoastLevel = p.RoastLevel,
            FlavorNotes = p.FlavorNotes,
            WeightOrVolume = p.WeightOrVolume,
            AcidityScore = p.AcidityScore,
            BodyScore = p.BodyScore,
            LikesCount = p.LikedByUserIds.Count,
            IsLikedByCurrentUser = !string.IsNullOrEmpty(userId) && p.LikedByUserIds.Contains(userId),
            ReviewsCount = _db.Reviews.Count(r => r.ProductId == p.Id)
        };
    }
}

// --- 2. Детали товара ---
public record GetProductDetailsQuery(int ProductId, string? CurrentUserId) : IQuery<ProductDetailsDto?>;

public class GetProductDetailsQueryHandler : IQueryHandler<GetProductDetailsQuery, ProductDetailsDto?>
{
    private readonly MockDatabase _db;
    public GetProductDetailsQueryHandler(MockDatabase db) => _db = db;

    public ProductDetailsDto? Handle(GetProductDetailsQuery query)
    {
        lock (_db.SyncLock)
        {
            var p = _db.Products.FirstOrDefault(x => x.Id == query.ProductId);
            if (p == null) return null;

            var cat = _db.Categories.FirstOrDefault(c => c.Id == p.CategoryId);
            var reviews = _db.Reviews
                .Where(r => r.ProductId == p.Id)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new ReviewDto
                {
                    Id = r.Id,
                    AuthorName = r.AuthorName,
                    Rating = r.Rating,
                    Text = r.Text,
                    CreatedAt = r.CreatedAt,
                    ModeratorReply = r.ModeratorReply,
                    ModeratorName = r.ModeratorName,
                    RepliedAt = r.RepliedAt
                }).ToList();

            return new ProductDetailsDto
            {
                Product = new ProductDto
                {
                    Id = p.Id,
                    Name = p.Name,
                    ShortDescription = p.ShortDescription,
                    FullDescription = p.FullDescription,
                    BasePrice = p.BasePrice,
                    FinalPrice = p.FinalPrice,
                    HasLowStockDiscount = p.HasLowStockDiscount,
                    StockQuantity = p.StockQuantity,
                    ImageUrl = p.ImageUrl,
                    CategoryId = p.CategoryId,
                    CategoryName = cat?.Name ?? "Кофе",
                    Origin = p.Origin,
                    RoastLevel = p.RoastLevel,
                    FlavorNotes = p.FlavorNotes,
                    WeightOrVolume = p.WeightOrVolume,
                    AcidityScore = p.AcidityScore,
                    BodyScore = p.BodyScore,
                    LikesCount = p.LikedByUserIds.Count,
                    IsLikedByCurrentUser = !string.IsNullOrEmpty(query.CurrentUserId) && p.LikedByUserIds.Contains(query.CurrentUserId),
                    ReviewsCount = reviews.Count
                },
                Reviews = reviews
            };
        }
    }
}

// --- 3. Корзина ---
public record GetCartQuery(string OwnerKey) : IQuery<CartDto>;

public class GetCartQueryHandler : IQueryHandler<GetCartQuery, CartDto>
{
    private readonly MockDatabase _db;
    public GetCartQueryHandler(MockDatabase db) => _db = db;

    public CartDto Handle(GetCartQuery query)
    {
        lock (_db.SyncLock)
        {
            var items = new List<CartItemDto>();
            foreach (var ci in _db.CartItems.Where(c => c.OwnerKey == query.OwnerKey))
            {
                var p = _db.Products.FirstOrDefault(x => x.Id == ci.ProductId);
                if (p == null || p.StockQuantity <= 0) continue;

                var safeQty = Math.Min(ci.Quantity, p.StockQuantity);
                items.Add(new CartItemDto
                {
                    ProductId = p.Id,
                    ProductName = p.Name,
                    ImageUrl = p.ImageUrl,
                    UnitPrice = p.FinalPrice,
                    BasePrice = p.BasePrice,
                    HasDiscount = p.HasLowStockDiscount,
                    Quantity = safeQty,
                    MaxStock = p.StockQuantity
                });
            }
            return new CartDto { Items = items };
        }
    }
}

// --- 4. Заказы ---
public record GetOrdersQuery(string? UserId = null) : IQuery<List<OrderDto>>;

public class GetOrdersQueryHandler : IQueryHandler<GetOrdersQuery, List<OrderDto>>
{
    private readonly MockDatabase _db;
    public GetOrdersQueryHandler(MockDatabase db) => _db = db;

    public List<OrderDto> Handle(GetOrdersQuery query)
    {
        lock (_db.SyncLock)
        {
            var src = _db.Orders.AsEnumerable();
            if (!string.IsNullOrEmpty(query.UserId))
            {
                src = src.Where(o => o.UserId == query.UserId);
            }

            return src.OrderByDescending(o => o.CreatedAt)
                .Select(o => new OrderDto
                {
                    Id = o.Id,
                    OrderNumber = o.OrderNumber,
                    UserId = o.UserId,
                    CustomerName = o.CustomerName,
                    Phone = o.Phone,
                    DeliveryAddress = o.DeliveryAddress,
                    PaymentMethod = o.PaymentMethod,
                    Comment = o.Comment,
                    Status = o.Status,
                    TotalAmount = o.TotalAmount,
                    CreatedAt = o.CreatedAt,
                    Items = o.Items.Select(i => new OrderItemDto
                    {
                        ProductName = i.ProductName,
                        Quantity = i.Quantity,
                        UnitPrice = i.UnitPrice
                    }).ToList()
                }).ToList();
        }
    }
}

// --- 5. Детали конкретного заказа ---
public record GetOrderDetailsQuery(int OrderId) : IQuery<OrderDto?>;

public class GetOrderDetailsQueryHandler : IQueryHandler<GetOrderDetailsQuery, OrderDto?>
{
    private readonly MockDatabase _db;
    public GetOrderDetailsQueryHandler(MockDatabase db) => _db = db;

    public OrderDto? Handle(GetOrderDetailsQuery query)
    {
        lock (_db.SyncLock)
        {
            var o = _db.Orders.FirstOrDefault(x => x.Id == query.OrderId);
            if (o == null) return null;

            return new OrderDto
            {
                Id = o.Id,
                OrderNumber = o.OrderNumber,
                UserId = o.UserId,
                CustomerName = o.CustomerName,
                Phone = o.Phone,
                DeliveryAddress = o.DeliveryAddress,
                PaymentMethod = o.PaymentMethod,
                Comment = o.Comment,
                Status = o.Status,
                TotalAmount = o.TotalAmount,
                CreatedAt = o.CreatedAt,
                Items = o.Items.Select(i => new OrderItemDto
                {
                    ProductName = i.ProductName,
                    Quantity = i.Quantity,
                    UnitPrice = i.UnitPrice
                }).ToList()
            };
        }
    }
}

// --- 6. Сравнение товаров ---
public record GetCompareProductsQuery(List<int> ProductIds, string? CurrentUserId) : IQuery<List<ProductDto>>;

public class GetCompareProductsQueryHandler : IQueryHandler<GetCompareProductsQuery, List<ProductDto>>
{
    private readonly MockDatabase _db;
    public GetCompareProductsQueryHandler(MockDatabase db) => _db = db;

    public List<ProductDto> Handle(GetCompareProductsQuery query)
    {
        lock (_db.SyncLock)
        {
            return _db.Products
                .Where(p => query.ProductIds.Contains(p.Id))
                .Select(p =>
                {
                    var cat = _db.Categories.FirstOrDefault(c => c.Id == p.CategoryId);
                    return new ProductDto
                    {
                        Id = p.Id,
                        Name = p.Name,
                        ShortDescription = p.ShortDescription,
                        BasePrice = p.BasePrice,
                        FinalPrice = p.FinalPrice,
                        HasLowStockDiscount = p.HasLowStockDiscount,
                        StockQuantity = p.StockQuantity,
                        ImageUrl = p.ImageUrl,
                        CategoryName = cat?.Name ?? "Кофе",
                        Origin = p.Origin,
                        RoastLevel = p.RoastLevel,
                        FlavorNotes = p.FlavorNotes,
                        WeightOrVolume = p.WeightOrVolume,
                        AcidityScore = p.AcidityScore,
                        BodyScore = p.BodyScore,
                        LikesCount = p.LikedByUserIds.Count
                    };
                }).ToList();
        }
    }
}
