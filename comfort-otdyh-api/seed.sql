-- Тестовые данные для туристической компании «КомфортОтдых»

INSERT OR IGNORE INTO countries (name, code, visa_required, currency, capital, description) VALUES
('Турция', 'TR', 0, 'TRY', 'Анкара', 'Популярное направление для пляжного и семейного отдыха по системе All Inclusive.'),
('Египет', 'EG', 0, 'EGP', 'Каир', 'Круглогодичный дайвинг на Красном море и экскурсии к древним пирамидам.'),
('Таиланд', 'TH', 0, 'THB', 'Бангкок', 'Тропические острова, экзотическая кухня, буддийские храмы и яркая ночная жизнь.'),
('ОАЭ', 'AE', 0, 'AED', 'Абу-Даби', 'Ультрасовременные небоскрёбы Дубая, роскошные пляжи и восточное гостеприимство.'),
('Италия', 'IT', 1, 'EUR', 'Рим', 'Богатое культурное наследие, альпийские пейзажи и гастрономические туры.'),
('Япония', 'JP', 1, 'JPY', 'Токио', 'Уникальное сочетание древних традиций, цветения сакуры и высоких технологий.'),
('Мальдивы', 'MV', 0, 'MVR', 'Мале', 'Уединённые виллы над водой, белоснежный песок и бирюзовые лагуны.'),
('Грузия', 'GE', 0, 'GEL', 'Тбилиси', 'Горы Кавказа, гостеприимные винодельни и колоритная архитектура.');

INSERT OR IGNORE INTO clients (full_name, email, phone, passport_number, birth_date, address, notes) VALUES
('Иванова Анна Сергеевна', 'anna.ivanova@example.ru', '+7 (916) 111-22-33', '75 1234567', '1992-05-14', 'г. Москва, ул. Тверская, д. 12', 'Предпочитает 5* отели у первой линии'),
('Петров Дмитрий Алексеевич', 'd.petrov@example.ru', '+7 (925) 234-56-78', '75 2345678', '1988-11-02', 'г. Санкт-Петербург, Невский пр., д. 45', 'Часто путешествует с семьёй'),
('Сидорова Мария Ивановна', 'm.sidorova@example.ru', '+7 (903) 345-67-89', '75 3456789', '1995-03-21', 'г. Казань, ул. Баумана, д. 18', 'Интересуют экскурсионные туры'),
('Козлов Артём Викторович', 'artem.kozlov@example.ru', '+7 (985) 456-78-90', '75 4567890', '1985-08-30', 'г. Екатеринбург, ул. Ленина, д. 77', 'VIP-клиент, дайвер'),
('Новикова Елена Павловна', 'elena.novikova@example.ru', '+7 (911) 567-89-01', '75 5678901', '1990-01-19', 'г. Новосибирск, Красный пр., д. 10', 'Безвизовые направления'),
('Морозов Кирилл Олегович', 'k.morozov@example.ru', '+7 (926) 678-90-12', '75 6789012', '1998-07-08', 'г. Краснодар, ул. Красная, д. 101', 'Любит активный отдых');

INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
SELECT 'Средиземноморская сказка в Анталье', c.id, 'Анталья', 89500, 7, '2027-06-10', '2027-06-17', 20, 16, 'Royal Holiday Palace 5*', 'Ultra All Inclusive', 'active', 'Семейный отдых на первой береговой линии с аквапарком, спа и анимацией.'
FROM countries c WHERE c.code = 'TR'
AND NOT EXISTS (SELECT 1 FROM tours WHERE title = 'Средиземноморская сказка в Анталье');

INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
SELECT 'Тайны Красного моря и дайвинг', c.id, 'Шарм-эль-Шейх', 74900, 8, '2027-04-05', '2027-04-13', 16, 14, 'Rixos Sharm El Sheikh 5*', 'All Inclusive', 'active', 'Погружения к коралловым рифам, вечерняя программа и экскурсия в пустыню.'
FROM countries c WHERE c.code = 'EG'
AND NOT EXISTS (SELECT 1 FROM tours WHERE title = 'Тайны Красного моря и дайвинг');

INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
SELECT 'Пхукет: тропический рай', c.id, 'Пхукет', 138000, 10, '2027-02-14', '2027-02-24', 14, 12, 'Katathani Phuket Beach 5*', 'BB (Завтраки)', 'active', 'Пляж Ката Ной, морская прогулка на острова Пхи-Пхи и тайский спа.'
FROM countries c WHERE c.code = 'TH'
AND NOT EXISTS (SELECT 1 FROM tours WHERE title = 'Пхукет: тропический рай');

INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
SELECT 'Роскошный Дубай и сафари', c.id, 'Дубай', 162000, 6, '2027-03-18', '2027-03-24', 12, 10, 'Atlantis The Palm 5*', 'HB (Полупансион)', 'active', 'Бурдж-Халифа, джип-сафари по дюнам и ужин на яхте в Дубай Марине.'
FROM countries c WHERE c.code = 'AE'
AND NOT EXISTS (SELECT 1 FROM tours WHERE title = 'Роскошный Дубай и сафари');

INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
SELECT 'Классическая Италия: Рим — Флоренция', c.id, 'Рим', 194000, 9, '2027-05-03', '2027-05-12', 15, 13, 'Hotel Artemide 4*', 'BB (Завтраки)', 'active', 'Насыщенный культурный маршрут по главным музеям, галереям и винодельням Тосканы.'
FROM countries c WHERE c.code = 'IT'
AND NOT EXISTS (SELECT 1 FROM tours WHERE title = 'Классическая Италия: Рим — Флоренция');

INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
SELECT 'Цветение сакуры в Токио и Киото', c.id, 'Токио', 289000, 11, '2027-04-01', '2027-04-12', 10, 9, 'Park Hotel Tokyo 4*', 'BB (Завтраки)', 'active', 'Весенний тур по древним святилищам Киото, горе Фудзи и мегаполису Токио.'
FROM countries c WHERE c.code = 'JP'
AND NOT EXISTS (SELECT 1 FROM tours WHERE title = 'Цветение сакуры в Токио и Киото');

INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
SELECT 'Уикенд на атолле Мале', c.id, 'Мале', 310000, 7, '2027-07-02', '2027-07-09', 8, 6, 'Sun Siyam Iru Fushi 5*', 'All Inclusive', 'active', 'Водная вилла с собственным бассейном, снорклинг с мантами и закатный круиз.'
FROM countries c WHERE c.code = 'MV'
AND NOT EXISTS (SELECT 1 FROM tours WHERE title = 'Уикенд на атолле Мале');

INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
SELECT 'Гастрономический тур по Грузии', c.id, 'Тбилиси', 64500, 5, '2027-09-12', '2027-09-17', 18, 18, 'Rooms Hotel Tbilisi 4*', 'BB (Завтраки)', 'active', 'Дегустация вин в Кахетии, прогулки по старому Тбилиси и виды Казбега.'
FROM countries c WHERE c.code = 'GE'
AND NOT EXISTS (SELECT 1 FROM tours WHERE title = 'Гастрономический тур по Грузии');

-- Начальные бронирования (добавляются только если таблица пуста)
INSERT INTO bookings (client_id, tour_id, people_count, total_price, status, comment)
SELECT cl.id, t.id, 2, t.price * 2, 'paid', 'Оплата по безналичному расчёту'
FROM clients cl, tours t
WHERE cl.email = 'anna.ivanova@example.ru' AND t.title = 'Средиземноморская сказка в Анталье'
AND NOT EXISTS (SELECT 1 FROM bookings);

INSERT INTO bookings (client_id, tour_id, people_count, total_price, status, comment)
SELECT cl.id, t.id, 2, t.price * 2, 'confirmed', 'Нужен трансфер из аэропорта'
FROM clients cl, tours t
WHERE cl.email = 'd.petrov@example.ru' AND t.title = 'Тайны Красного моря и дайвинг'
AND (SELECT COUNT(*) FROM bookings) = 1;

INSERT INTO bookings (client_id, tour_id, people_count, total_price, status, comment)
SELECT cl.id, t.id, 2, t.price * 2, 'paid', 'Номер с видом на океан'
FROM clients cl, tours t
WHERE cl.email = 'artem.kozlov@example.ru' AND t.title = 'Уикенд на атолле Мале'
AND (SELECT COUNT(*) FROM bookings) = 2;

INSERT INTO bookings (client_id, tour_id, people_count, total_price, status, comment)
SELECT cl.id, t.id, 2, t.price * 2, 'pending', 'Ожидает подтверждения визы'
FROM clients cl, tours t
WHERE cl.email = 'm.sidorova@example.ru' AND t.title = 'Классическая Италия: Рим — Флоренция'
AND (SELECT COUNT(*) FROM bookings) = 3;
