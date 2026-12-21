using Microsoft.AspNetCore.Authentication.Cookies;
using RoastAndCraftStore.CQRS.Abstractions;
using RoastAndCraftStore.CQRS.Commands;
using RoastAndCraftStore.CQRS.Queries;
using RoastAndCraftStore.Data;
using RoastAndCraftStore.Hubs;
using RoastAndCraftStore.Models.DTOs;
using RoastAndCraftStore.Models.Entities;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllersWithViews();
builder.Services.AddSignalR();

// Cookie Authentication (без БД, поверх Mock-хранилища)
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.LoginPath = "/Account/Login";
        options.AccessDeniedPath = "/Account/Login";
        options.ExpireTimeSpan = TimeSpan.FromHours(12);
    });

builder.Services.AddAuthorization();

// In-Memory Mock Database (Singleton)
builder.Services.AddSingleton<MockDatabase>();

// CQRS Query Handlers
builder.Services.AddScoped<IQueryHandler<GetProductsQuery, ProductListDto>, GetProductsQueryHandler>();
builder.Services.AddScoped<IQueryHandler<GetProductDetailsQuery, ProductDetailsDto?>, GetProductDetailsQueryHandler>();
builder.Services.AddScoped<IQueryHandler<GetCartQuery, CartDto>, GetCartQueryHandler>();
builder.Services.AddScoped<IQueryHandler<GetOrdersQuery, List<OrderDto>>, GetOrdersQueryHandler>();
builder.Services.AddScoped<IQueryHandler<GetOrderDetailsQuery, OrderDto?>, GetOrderDetailsQueryHandler>();
builder.Services.AddScoped<IQueryHandler<GetCompareProductsQuery, List<ProductDto>>, GetCompareProductsQueryHandler>();

// CQRS Command Handlers
builder.Services.AddScoped<ICommandHandler<AddToCartCommand, CartSummaryResult>, AddToCartCommandHandler>();
builder.Services.AddScoped<ICommandHandler<UpdateCartItemCommand, CartSummaryResult>, UpdateCartItemCommandHandler>();
builder.Services.AddScoped<ICommandHandler<ToggleLikeCommand, LikeResult>, ToggleLikeCommandHandler>();
builder.Services.AddScoped<ICommandHandler<AddReviewCommand, OperationResult>, AddReviewCommandHandler>();
builder.Services.AddScoped<ICommandHandler<ReplyReviewCommand, OperationResult>, ReplyReviewCommandHandler>();
builder.Services.AddScoped<ICommandHandler<CreateOrderCommand, CreateOrderResult>, CreateOrderCommandHandler>();
builder.Services.AddScoped<ICommandHandler<UpdateOrderCommand, OperationResult>, UpdateOrderCommandHandler>();
builder.Services.AddScoped<ICommandHandler<DeleteOrderCommand, OperationResult>, DeleteOrderCommandHandler>();
builder.Services.AddScoped<ICommandHandler<UpdateProductStockCommand, OperationResult>, UpdateProductStockCommandHandler>();
builder.Services.AddScoped<ICommandHandler<ChangeUserRoleCommand, OperationResult>, ChangeUserRoleCommandHandler>();
builder.Services.AddScoped<ICommandHandler<MarkNotificationReadCommand, OperationResult>, MarkNotificationReadCommandHandler>();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();

app.UseRouting();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Store}/{action=Index}/{id?}");

app.MapHub<ChatHub>("/chatHub");

app.Run();
