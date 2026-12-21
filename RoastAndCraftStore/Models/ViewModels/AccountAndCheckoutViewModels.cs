using System.ComponentModel.DataAnnotations;
using RoastAndCraftStore.Models.DTOs;
using RoastAndCraftStore.Models.Entities;

namespace RoastAndCraftStore.Models.ViewModels;

public class LoginViewModel
{
    [Required(ErrorMessage = "Введите Email")]
    [EmailAddress(ErrorMessage = "Некорректный формат Email")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Введите пароль")]
    public string Password { get; set; } = string.Empty;
}

public class RegisterViewModel
{
    [Required(ErrorMessage = "Укажите ваше имя")]
    [StringLength(60, MinimumLength = 2, ErrorMessage = "Имя должно быть от 2 до 60 символов")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Введите Email")]
    [EmailAddress(ErrorMessage = "Некорректный формат Email")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите телефон")]
    [Phone(ErrorMessage = "Некорректный номер телефона")]
    public string Phone { get; set; } = string.Empty;

    [Required(ErrorMessage = "Придумайте пароль")]
    [MinLength(4, ErrorMessage = "Пароль должен содержать минимум 4 символа")]
    public string Password { get; set; } = string.Empty;
}

public class ForgotPasswordViewModel
{
    [Required(ErrorMessage = "Введите Email от аккаунта")]
    [EmailAddress(ErrorMessage = "Некорректный Email")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Введите новый пароль")]
    [MinLength(4, ErrorMessage = "Минимум 4 символа")]
    public string NewPassword { get; set; } = string.Empty;
}

public class CheckoutViewModel
{
    [Required(ErrorMessage = "Введите имя получателя")]
    [StringLength(60, MinimumLength = 2, ErrorMessage = "Имя от 2 до 60 символов")]
    public string CustomerName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите контактный телефон")]
    [RegularExpression(@"^[\+\d\s\-\(\)]{7,20}$", ErrorMessage = "Введите корректный номер телефона")]
    public string Phone { get; set; } = string.Empty;

    [Required(ErrorMessage = "Укажите адрес доставки")]
    [StringLength(200, MinimumLength = 5, ErrorMessage = "Укажите полный адрес доставки")]
    public string DeliveryAddress { get; set; } = string.Empty;

    [Required(ErrorMessage = "Выберите способ оплаты")]
    public string PaymentMethod { get; set; } = "Картой онлайн";

    [StringLength(300, ErrorMessage = "Комментарий не должен превышать 300 символов")]
    public string? Comment { get; set; }

    public CartDto Cart { get; set; } = new();
}

public class ProfileViewModel
{
    public AppUser User { get; set; } = new();
    public List<OrderDto> Orders { get; set; } = new();
    public List<AppNotification> Notifications { get; set; } = new();
}

public class AdminDashboardViewModel
{
    public List<OrderDto> Orders { get; set; } = new();
    public List<AppUser> Users { get; set; } = new();
    public List<ProductDto> Products { get; set; } = new();
}
