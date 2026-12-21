-- =============================================================================
-- База данных туристической компании «КомфортОтдых»
-- Диалект: SQLite 3 (легко адаптируется под PostgreSQL / MySQL)
-- =============================================================================

PRAGMA foreign_keys = ON;

-- 1. Страны
CREATE TABLE IF NOT EXISTS countries (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT    NOT NULL UNIQUE,
    code            TEXT    NOT NULL UNIQUE, -- ISO 3166-1 alpha-2 (e.g. TR, EG, TH)
    visa_required   INTEGER NOT NULL DEFAULT 0 CHECK (visa_required IN (0, 1)),
    currency        TEXT    NOT NULL DEFAULT 'USD',
    capital         TEXT    NOT NULL DEFAULT '',
    description     TEXT    NOT NULL DEFAULT '',
    created_at      TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 2. Клиенты
CREATE TABLE IF NOT EXISTS clients (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name       TEXT    NOT NULL,
    email           TEXT    NOT NULL UNIQUE,
    phone           TEXT    NOT NULL,
    passport_number TEXT    NOT NULL UNIQUE,
    birth_date      TEXT,
    address         TEXT    NOT NULL DEFAULT '',
    notes           TEXT    NOT NULL DEFAULT '',
    created_at      TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 3. Туры
CREATE TABLE IF NOT EXISTS tours (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    title            TEXT    NOT NULL,
    country_id       INTEGER NOT NULL,
    city             TEXT    NOT NULL DEFAULT '',
    price            REAL    NOT NULL CHECK (price >= 0),
    duration_days    INTEGER NOT NULL CHECK (duration_days > 0),
    start_date       TEXT    NOT NULL,
    end_date         TEXT    NOT NULL,
    max_participants INTEGER NOT NULL DEFAULT 20 CHECK (max_participants > 0),
    available_spots  INTEGER NOT NULL DEFAULT 20 CHECK (available_spots >= 0),
    hotel_name       TEXT    NOT NULL DEFAULT '',
    meal_plan        TEXT    NOT NULL DEFAULT 'All Inclusive',
    status           TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sold_out', 'archived', 'draft')),
    description      TEXT    NOT NULL DEFAULT '',
    created_at       TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE RESTRICT
);

-- 4. Бронирования (связь клиентов и туров)
CREATE TABLE IF NOT EXISTS bookings (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id       INTEGER NOT NULL,
    tour_id         INTEGER NOT NULL,
    people_count    INTEGER NOT NULL DEFAULT 1 CHECK (people_count > 0),
    total_price     REAL    NOT NULL CHECK (total_price >= 0),
    status          TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'paid', 'cancelled')),
    comment         TEXT    NOT NULL DEFAULT '',
    booked_at       TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
    FOREIGN KEY (tour_id)   REFERENCES tours(id)   ON DELETE RESTRICT
);

-- Индексы для ускорения поиска и фильтрации
CREATE INDEX IF NOT EXISTS idx_tours_country_id   ON tours(country_id);
CREATE INDEX IF NOT EXISTS idx_tours_status       ON tours(status);
CREATE INDEX IF NOT EXISTS idx_bookings_client_id ON bookings(client_id);
CREATE INDEX IF NOT EXISTS idx_bookings_tour_id   ON bookings(tour_id);
CREATE INDEX IF NOT EXISTS idx_clients_email      ON clients(email);
