using RoastAndCraftStore.Models.Entities;

namespace RoastAndCraftStore.Data;

/// <summary>
/// Потокобезопасное In-Memory Mock-хранилище, заменяющее БД.
/// Регистрируется как Singleton в DI.
/// </summary>
public class MockDatabase
{
    public object SyncLock { get; } = new();

    public List<Category> Categories { get; } = new();
    public List<Product> Products { get; } = new();
    public List<Review> Reviews { get; } = new();
    public List<AppUser> Users { get; } = new();
    public List<CartItem> CartItems { get; } = new();
    public List<Order> Orders { get; } = new();
    public List<AppNotification> Notifications { get; } = new();
    public List<ChatMessage> ChatMessages { get; } = new();

    private int _nextOrderId = 1003;
    private int _nextReviewId = 4;
    private int _nextNotificationId = 5;
    private int _nextChatId = 4;

    public int GetNextOrderId() => Interlocked.Increment(ref _nextOrderId);
    public int GetNextReviewId() => Interlocked.Increment(ref _nextReviewId);
    public int GetNextNotificationId() => Interlocked.Increment(ref _nextNotificationId);
    public int GetNextChatId() => Interlocked.Increment(ref _nextChatId);

    public MockDatabase()
    {
        SeedData();
    }

    private void SeedData()
    {
        // 1. Пользователи для быстрой проверки ролей
        var admin = new AppUser
        {
            Id = "u-admin",
            Email = "admin@coffee.ru",
            FullName = "Александр (Администратор)",
            Phone = "+7 (999) 111-22-33",
            Password = "123",
            Role = "Admin",
            BonusPoints = 1200,
            LoyaltyTier = "Roast Master"
        };

        var mod = new AppUser
        {
            Id = "u-mod",
            Email = "mod@coffee.ru",
            FullName = "Елена (Шеф-бариста / Модератор)",
            Phone = "+7 (999) 444-55-66",
            Password = "123",
            Role = "Moderator",
            BonusPoints = 650,
            LoyaltyTier = "Barista Pro"
        };

        var user = new AppUser
        {
            Id = "u-user",
            Email = "user@coffee.ru",
            FullName = "Дмитрий Кофейный",
            Phone = "+7 (999) 777-88-99",
            Password = "123",
            Role = "User",
            BonusPoints = 320,
            LoyaltyTier = "Coffee Lover"
        };

        Users.AddRange(new[] { admin, mod, user });

        // 2. Категории кофейни
        Categories.AddRange(new[]
        {
            new Category { Id = 1, Name = "Зерновой кофе", Slug = "beans", Description = "Свежая обжарка спешелти-лотов со всего мира" },
            new Category { Id = 2, Name = "Дрип-пакеты", Slug = "drip", Description = "Идеальный фильтр-кофе в чашке за 2 минуты" },
            new Category { Id = 3, Name = "Аксессуары", Slug = "gear", Description = "Воронки, весы, чайники и кофемолки" },
            new Category { Id = 4, Name = "Сиропы и матча", Slug = "syrups", Description = "Натуральные сиропы ручной работы и церемониальная матча" }
        });

        // 3. Товары (обратите внимание на StockQuantity < 3 для демонстрации скидки 30%)
        Products.AddRange(new[]
        {
            new Product
            {
                Id = 1,
                CategoryId = 1,
                Name = "Эфиопия Иргачефф Ворка",
                ShortDescription = "Цветочный аромат, ноты бергамота, белого персика и жасмина.",
                FullDescription = "Мытый лот с высокогорных плантаций региона Гедео (2150 м). Светлая обжарка под фильтр и альтернативные методы заваривания. Раскрывается чистой цитрусовой кислотностью и шелковистым послевкусием.",
                BasePrice = 1450m,
                StockQuantity = 2, // МЕНЬШЕ 3 -> Сразу активна скидка 30%!
                ImageUrl = "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=800&q=80",
                Origin = "Эфиопия, Гедео",
                RoastLevel = "Светлая (Фильтр)",
                FlavorNotes = "Бергамот, жасмин, персик",
                WeightOrVolume = "250 г",
                AcidityScore = 5,
                BodyScore = 2,
                LikedByUserIds = new List<string> { "u-user", "u-mod" }
            },
            new Product
            {
                Id = 2,
                CategoryId = 1,
                Name = "Бразилия Можиана Эспрессо",
                ShortDescription = "Плотный, сладкий кофе с нотами жареного фундука, какао и карамели.",
                FullDescription = "Классическая натуральная обработка из региона Можиана. Средняя обжарка создана специально для эспрессо-машин, турки и гейзерной кофеварки. Отлично сочетается с молоком.",
                BasePrice = 1190m,
                StockQuantity = 14,
                ImageUrl = "https://images.unsplash.com/photo-1611854779393-1b2da9d400fe?auto=format&fit=crop&w=800&q=80",
                Origin = "Бразилия, Можиана",
                RoastLevel = "Средняя (Эспрессо)",
                FlavorNotes = "Фундук, тёмный шоколад, карамель",
                WeightOrVolume = "250 г",
                AcidityScore = 2,
                BodyScore = 5,
                LikedByUserIds = new List<string> { "u-admin" }
            },
            new Product
            {
                Id = 3,
                CategoryId = 1,
                Name = "Колумбия Уила Супремо",
                ShortDescription = "Сбалансированный вкус красного яблока, тростникового сахара и какао.",
                FullDescription = "Универсальный сорт, который одинаково ярко звучит как в пуровере, так и в автоматической кофемашине. Выращен мелкими фермерами департамента Уила на вулканических почвах.",
                BasePrice = 1350m,
                StockQuantity = 8,
                ImageUrl = "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80",
                Origin = "Колумбия, Уила",
                RoastLevel = "Средне-светлая",
                FlavorNotes = "Красное яблоко, какао, тростниковый сахар",
                WeightOrVolume = "250 г",
                AcidityScore = 3,
                BodyScore = 4,
                LikedByUserIds = new List<string>()
            },
            new Product
            {
                Id = 4,
                CategoryId = 2,
                Name = "Дегустационный сет дрип-пакетов (10 шт)",
                ShortDescription = "5 сортов спешелти кофе в индивидуальных дрипах с азотной средой.",
                FullDescription = "В наборе: Кения, Эфиопия, Колумбия, Коста-Рика и Гватемала. Каждый пакет герметично запаян с добавлением азота, что сохраняет аромат свежемолотого зерна до 6 месяцев.",
                BasePrice = 990m,
                StockQuantity = 2, // МЕНЬШЕ 3 -> Сразу активна скидка 30%!
                ImageUrl = "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80",
                Origin = "Микс (Африка / Латинская Америка)",
                RoastLevel = "Светлая",
                FlavorNotes = "Ягоды, цитрусы, шоколад",
                WeightOrVolume = "10 × 11.5 г",
                AcidityScore = 4,
                BodyScore = 3,
                LikedByUserIds = new List<string> { "u-user" }
            },
            new Product
            {
                Id = 5,
                CategoryId = 3,
                Name = "Керамическая воронка V60-02",
                ShortDescription = "Классический пуровер со спиральными рёбрами для равномерной экстракции.",
                FullDescription = "Изготовлена из высокоплотной японской керамики, которая превосходно удерживает температуру воды во время пролива. Рассчитана на приготовление 1–4 чашек кофе.",
                BasePrice = 2490m,
                StockQuantity = 5,
                ImageUrl = "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80",
                Origin = "Япония",
                RoastLevel = "Аксессуар",
                FlavorNotes = "Чистая чашка без взвеси",
                WeightOrVolume = "Размер 02",
                AcidityScore = 4,
                BodyScore = 2,
                LikedByUserIds = new List<string>()
            },
            new Product
            {
                Id = 6,
                CategoryId = 4,
                Name = "Церемониальная Матча Удзи",
                ShortDescription = "Ярко-зелёный японский порошковый чай первого весеннего сбора.",
                FullDescription = "Выращена в тени в префектуре Киото и перемолота на каменных жерновах. Обладает сладковатым вкусом умами без горечи — идеально для матча-латте и традиционного заваривания.",
                BasePrice = 1890m,
                StockQuantity = 6,
                ImageUrl = "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=80",
                Origin = "Япония, Киото",
                RoastLevel = "Первый сбор",
                FlavorNotes = "Сладкий умами, молодые побеги, сливки",
                WeightOrVolume = "50 г",
                AcidityScore = 1,
                BodyScore = 4,
                LikedByUserIds = new List<string> { "u-mod" }
            }
        });

        // 4. Отзывы с ответом модератора
        Reviews.AddRange(new[]
        {
            new Review
            {
                Id = 1,
                ProductId = 1,
                UserId = "u-user",
                AuthorName = "Дмитрий Кофейный",
                Rating = 5,
                Text = "Потрясающая Эфиопия! В воронке V60 бергамот раскрывается просто невероятно ярко.",
                CreatedAt = DateTime.Now.AddDays(-2),
                ModeratorReply = "Дмитрий, спасибо за отзыв! Попробуйте заваривать на воде с минерализацией 75–90 ppm — персиковая сладость станет ещё ярче.",
                ModeratorName = "Елена (Шеф-бариста)",
                RepliedAt = DateTime.Now.AddDays(-1)
            },
            new Review
            {
                Id = 2,
                ProductId = 2,
                UserId = "u-admin",
                AuthorName = "Александр",
                Rating = 5,
                Text = "Беру уже третью пачку для домашней рожковой кофеварки. Крема плотная, в капучино вкус как ореховый десерт.",
                CreatedAt = DateTime.Now.AddDays(-4)
            }
        });

        // 5. Тестовый заказ для пользователя u-user (чтобы можно было проверить историю и прикрепить к чату поддержки)
        Orders.Add(new Order
        {
            Id = 1001,
            OrderNumber = "RC-1001",
            UserId = "u-user",
            CustomerName = "Дмитрий Кофейный",
            Phone = "+7 (999) 777-88-99",
            DeliveryAddress = "г. Москва, ул. Тверская, д. 12, кв. 45",
            PaymentMethod = "Картой онлайн",
            Comment = "Домофон 45К, оставьте у двери, пожалуйста",
            Status = "Доставлен",
            TotalAmount = 2640m,
            CreatedAt = DateTime.Now.AddDays(-3),
            Items = new List<OrderItem>
            {
                new() { ProductId = 1, ProductName = "Эфиопия Иргачефф Ворка", Quantity = 1, UnitPrice = 1450m },
                new() { ProductId = 2, ProductName = "Бразилия Можиана Эспрессо", Quantity = 1, UnitPrice = 1190m }
            }
        });

        Orders.Add(new Order
        {
            Id = 1002,
            OrderNumber = "RC-1002",
            UserId = "u-user",
            CustomerName = "Дмитрий Кофейный",
            Phone = "+7 (999) 777-88-99",
            DeliveryAddress = "г. Москва, ул. Тверская, д. 12, кв. 45",
            PaymentMethod = "СБП (QR-код)",
            Comment = "Помол под фильтр (воронку)",
            Status = "Готовится",
            TotalAmount = 693m,
            CreatedAt = DateTime.Now.AddHours(-2),
            Items = new List<OrderItem>
            {
                new() { ProductId = 4, ProductName = "Дегустационный сет дрип-пакетов (10 шт)", Quantity = 1, UnitPrice = 693m }
            }
        });

        // 6. Уведомления
        Notifications.AddRange(new[]
        {
            new AppNotification
            {
                Id = 1,
                UserId = "u-user",
                Title = "Заказ RC-1002 передан обжарщику",
                Message = "Мы уже собираем ваш дегустационный сет дрип-пакетов. Ожидаемое время отправки — сегодня до 18:00.",
                IsRead = false,
                CreatedAt = DateTime.Now.AddHours(-1)
            },
            new AppNotification
            {
                Id = 2,
                UserId = "u-user",
                Title = "Ответ бариста на ваш отзыв",
                Message = "Елена ответила на ваш отзыв к лоту «Эфиопия Иргачефф Ворка».",
                IsRead = false,
                CreatedAt = DateTime.Now.AddDays(-1)
            },
            new AppNotification
            {
                Id = 3,
                UserId = "u-user",
                Title = "Начислено +150 бонусных баллов",
                Message = "Спасибо за заказ RC-1001! Бонусы доступны в личном кабинете.",
                IsRead = true,
                CreatedAt = DateTime.Now.AddDays(-3)
            }
        });

        // 7. Начальные сообщения в чате
        ChatMessages.AddRange(new[]
        {
            new ChatMessage
            {
                Id = 1,
                Room = "community",
                SenderName = "Елена (Шеф-бариста)",
                SenderRole = "Moderator",
                Text = "Добро пожаловать в кофейный клуб ROAST & CRAFT! Делитесь рецептами заваривания или задавайте вопросы.",
                SentAt = DateTime.Now.AddMinutes(-25)
            },
            new ChatMessage
            {
                Id = 2,
                Room = "community",
                SenderName = "Дмитрий Кофейный",
                SenderRole = "User",
                Text = "Всем привет! Только что попробовал новую Эфиопию на 93 градусах — аромат космос.",
                SentAt = DateTime.Now.AddMinutes(-12)
            }
        });
    }
}
