# Информационная система «КомфортОтдых» — База данных и REST API

Реализована реляционная база данных (SQLite) и полнофункциональный **REST API** с веб-панелью администратора и интерактивным тестером запросов для туристической компании **«КомфортОтдых»**.

## Быстрый запуск

Требуется только Node.js 22.5+ (установлен v26.15.0). **Внешние зависимости (`npm install`) не нужны.**

```powershell
cd D:\project\comfort-otdyh-api
node server.js
```

После запуска откройте:
- Веб-панель администратора и REST-тестер: `http://localhost:3002`
- OpenAPI 3.0 спецификация: `http://localhost:3002/openapi.json`
- Коллекция для Postman: `postman_collection.json`

## ER-диаграмма базы данных (`schema.sql`)

```mermaid
erDiagram
    COUNTRIES ||--o{ TOURS : "включает"
    CLIENTS ||--o{ BOOKINGS : "оформляет"
    TOURS ||--o{ BOOKINGS : "бронируется"

    COUNTRIES {
        int id PK
        string name UK
        string code UK
        int visa_required
        string currency
        string capital
        string description
        datetime created_at
    }

    CLIENTS {
        int id PK
        string full_name
        string email UK
        string phone
        string passport_number UK
        date birth_date
        string address
        string notes
        datetime created_at
    }

    TOURS {
        int id PK
        string title
        int country_id FK
        string city
        real price
        int duration_days
        date start_date
        date end_date
        int max_participants
        int available_spots
        string hotel_name
        string meal_plan
        string status
        string description
        datetime created_at
    }

    BOOKINGS {
        int id PK
        int client_id FK
        int tour_id FK
        int people_count
        real total_price
        string status
        string comment
        datetime booked_at
    }
```

## Основные REST API эндпоинты

| Метод | Путь | Назначение |
| --- | --- | --- |
| `GET` | `/api/health` | Проверка работы сервиса |
| `GET` | `/api/stats` | Сводная статистика и топ стран |
| `GET/POST` | `/api/countries` | Список (с поиском `?q=&visa_required=`) / создание страны |
| `GET/PUT/PATCH/DELETE` | `/api/countries/:id` | Просмотр с турами / изменение / удаление |
| `GET/POST` | `/api/clients` | Список (`?q=`) / добавление клиента |
| `GET/PUT/PATCH/DELETE` | `/api/clients/:id` | Карточка с историей броней / изменение / удаление |
| `GET/POST` | `/api/tours` | Список (`?country_id=&status=&min_price=&max_price=&sort=`) / создание |
| `GET/PUT/PATCH/DELETE` | `/api/tours/:id` | Карточка тура с бронями / изменение / удаление |
| `GET/POST` | `/api/bookings` | Список / бронирование (атомарное обновление `available_spots`) |
| `PATCH/DELETE` | `/api/bookings/:id` | Смена статуса / удаление с возвратом свободных мест |

## Файлы проекта
- `schema.sql` — DDL-схема БД с внешними ключами, ограничениями `CHECK` и индексами
- `seed.sql` — начальные демонстрационные данные (8 стран, 6 клиентов, 8 туров, 4 бронирования)
- `server.js` — HTTP-сервер и REST API (встроенные `node:http` и `node:sqlite`)
- `openapi.json` — спецификация OpenAPI 3.0.3
- `postman_collection.json` — коллекция запросов для Postman
- `public/` — адаптивная панель администратора и встроенный REST-тестер
