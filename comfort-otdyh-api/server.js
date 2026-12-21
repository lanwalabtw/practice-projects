const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { URL } = require('node:url');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT || 3002);
const ROOT = __dirname;
const DB_PATH = path.join(ROOT, 'comfort_otdyh.db');
const PUBLIC_DIR = path.join(ROOT, 'public');

// ---------------------------------------------------------------------------
// Database initialization
// ---------------------------------------------------------------------------
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec(fs.readFileSync(path.join(ROOT, 'schema.sql'), 'utf8'));
db.exec(fs.readFileSync(path.join(ROOT, 'seed.sql'), 'utf8'));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  const payload = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(payload);
}

function sendNoContent(res) {
  res.writeHead(204, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end();
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(Object.assign(new Error('Размер тела запроса превышает 2 МБ'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Некорректный JSON в теле запроса'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function parsePagination(searchParams) {
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit')) || 50));
  return { page, limit, offset: (page - 1) * limit };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function handleSqliteError(res, err) {
  const msg = String(err?.message || err);
  if (msg.includes('UNIQUE constraint failed')) {
    return sendJson(res, 409, { error: 'Конфликт уникальности', details: msg });
  }
  if (msg.includes('FOREIGN KEY constraint failed')) {
    return sendJson(res, 409, { error: 'Невозможно выполнить операцию: есть связанные записи или указан несуществующий внешний ключ', details: msg });
  }
  if (msg.includes('CHECK constraint failed')) {
    return sendJson(res, 400, { error: 'Ошибка ограничения данных (CHECK)', details: msg });
  }
  console.error('[DB ERROR]', err);
  return sendJson(res, 500, { error: 'Внутренняя ошибка сервера', details: msg });
}

function paginateResponse(rows, total, page, limit) {
  return {
    data: rows,
    meta: {
      total,
      page,
      limit,
      total_pages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

// ---------------------------------------------------------------------------
// API Router
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const method = req.method;
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const parts = pathname.split('/').filter(Boolean); // ['api', resource, id?]
  const sp = url.searchParams;

  // Health
  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, {
      status: 'ok',
      service: 'КомфортОтдых REST API',
      version: '1.0.0',
      database: 'SQLite (built-in node:sqlite)',
      timestamp: new Date().toISOString(),
    });
  }

  // Stats
  if (pathname === '/api/stats' && method === 'GET') {
    const counts = {
      countries: db.prepare('SELECT COUNT(*) AS c FROM countries').get().c,
      clients: db.prepare('SELECT COUNT(*) AS c FROM clients').get().c,
      tours: db.prepare('SELECT COUNT(*) AS c FROM tours').get().c,
      active_tours: db.prepare("SELECT COUNT(*) AS c FROM tours WHERE status = 'active'").get().c,
      bookings: db.prepare('SELECT COUNT(*) AS c FROM bookings').get().c,
      paid_revenue: db.prepare("SELECT COALESCE(SUM(total_price), 0) AS s FROM bookings WHERE status = 'paid'").get().s,
      expected_revenue: db.prepare("SELECT COALESCE(SUM(total_price), 0) AS s FROM bookings WHERE status IN ('pending', 'confirmed', 'paid')").get().s,
    };
    const topCountries = db.prepare(`
      SELECT c.id, c.name, c.code,
             COUNT(DISTINCT t.id) AS tours_count,
             COUNT(b.id) AS bookings_count,
             COALESCE(SUM(CASE WHEN b.status != 'cancelled' THEN b.total_price ELSE 0 END), 0) AS revenue
      FROM countries c
      LEFT JOIN tours t ON t.country_id = c.id
      LEFT JOIN bookings b ON b.tour_id = t.id
      GROUP BY c.id
      ORDER BY revenue DESC, tours_count DESC
      LIMIT 6
    `).all();
    return sendJson(res, 200, { counts, top_countries: topCountries });
  }

  // ============================ COUNTRIES ===================================
  if (parts[0] === 'api' && parts[1] === 'countries') {
    const id = parts[2] ? parseId(parts[2]) : null;
    if (parts[2] && !id) return sendJson(res, 400, { error: 'Некорректный ID страны' });

    if (method === 'GET' && !id) {
      const { page, limit, offset } = parsePagination(sp);
      const q = (sp.get('q') || '').trim();
      const visa = sp.get('visa_required');
      const where = [];
      const params = [];
      if (q) {
        where.push('(c.name LIKE ? OR c.code LIKE ? OR c.capital LIKE ? OR c.description LIKE ?)');
        const like = `%${q}%`;
        params.push(like, like, like, like);
      }
      if (visa === '0' || visa === '1') {
        where.push('c.visa_required = ?');
        params.push(Number(visa));
      }
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) AS c FROM countries c ${clause}`).get(...params).c;
      const rows = db.prepare(`
        SELECT c.*, (SELECT COUNT(*) FROM tours t WHERE t.country_id = c.id) AS tours_count
        FROM countries c
        ${clause}
        ORDER BY c.name ASC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);
      return sendJson(res, 200, paginateResponse(rows, total, page, limit));
    }

    if (method === 'GET' && id) {
      const country = db.prepare('SELECT * FROM countries WHERE id = ?').get(id);
      if (!country) return sendJson(res, 404, { error: 'Страна не найдена' });
      const tours = db.prepare('SELECT * FROM tours WHERE country_id = ? ORDER BY start_date ASC').all(id);
      return sendJson(res, 200, { ...country, tours });
    }

    if (method === 'POST' && !id) {
      const body = await parseBody(req);
      const name = String(body.name || '').trim();
      const code = String(body.code || '').trim().toUpperCase();
      if (!name || !code || code.length < 2 || code.length > 3) {
        return sendJson(res, 400, { error: 'Поля name (название) и code (2–3 латинские буквы) обязательны' });
      }
      try {
        const result = db.prepare(`
          INSERT INTO countries (name, code, visa_required, currency, capital, description)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          name,
          code,
          body.visa_required ? 1 : 0,
          String(body.currency || 'USD').trim().toUpperCase(),
          String(body.capital || '').trim(),
          String(body.description || '').trim()
        );
        const created = db.prepare('SELECT * FROM countries WHERE id = ?').get(result.lastInsertRowid);
        return sendJson(res, 201, created);
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }

    if ((method === 'PUT' || method === 'PATCH') && id) {
      const existing = db.prepare('SELECT * FROM countries WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Страна не найдена' });
      const body = await parseBody(req);
      const name = body.name !== undefined ? String(body.name).trim() : existing.name;
      const code = body.code !== undefined ? String(body.code).trim().toUpperCase() : existing.code;
      if (!name || !code || code.length < 2 || code.length > 3) {
        return sendJson(res, 400, { error: 'Некорректные значения name или code' });
      }
      try {
        db.prepare(`
          UPDATE countries
          SET name = ?, code = ?, visa_required = ?, currency = ?, capital = ?, description = ?
          WHERE id = ?
        `).run(
          name,
          code,
          body.visa_required !== undefined ? (body.visa_required ? 1 : 0) : existing.visa_required,
          body.currency !== undefined ? String(body.currency).trim().toUpperCase() : existing.currency,
          body.capital !== undefined ? String(body.capital).trim() : existing.capital,
          body.description !== undefined ? String(body.description).trim() : existing.description,
          id
        );
        return sendJson(res, 200, db.prepare('SELECT * FROM countries WHERE id = ?').get(id));
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }

    if (method === 'DELETE' && id) {
      const existing = db.prepare('SELECT * FROM countries WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Страна не найдена' });
      try {
        db.prepare('DELETE FROM countries WHERE id = ?').run(id);
        return sendNoContent(res);
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }
  }

  // ============================ CLIENTS =====================================
  if (parts[0] === 'api' && parts[1] === 'clients') {
    const id = parts[2] ? parseId(parts[2]) : null;
    if (parts[2] && !id) return sendJson(res, 400, { error: 'Некорректный ID клиента' });

    if (method === 'GET' && !id) {
      const { page, limit, offset } = parsePagination(sp);
      const q = (sp.get('q') || '').trim();
      const where = q ? 'WHERE cl.full_name LIKE ? OR cl.email LIKE ? OR cl.phone LIKE ? OR cl.passport_number LIKE ?' : '';
      const like = `%${q}%`;
      const params = q ? [like, like, like, like] : [];
      const total = db.prepare(`SELECT COUNT(*) AS c FROM clients cl ${where}`).get(...params).c;
      const rows = db.prepare(`
        SELECT cl.*,
               (SELECT COUNT(*) FROM bookings b WHERE b.client_id = cl.id) AS bookings_count,
               (SELECT COALESCE(SUM(b.total_price), 0) FROM bookings b WHERE b.client_id = cl.id AND b.status != 'cancelled') AS total_spent
        FROM clients cl
        ${where}
        ORDER BY cl.id DESC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);
      return sendJson(res, 200, paginateResponse(rows, total, page, limit));
    }

    if (method === 'GET' && id) {
      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
      if (!client) return sendJson(res, 404, { error: 'Клиент не найден' });
      const bookings = db.prepare(`
        SELECT b.*, t.title AS tour_title, c.name AS country_name, t.start_date, t.end_date
        FROM bookings b
        JOIN tours t ON t.id = b.tour_id
        JOIN countries c ON c.id = t.country_id
        WHERE b.client_id = ?
        ORDER BY b.booked_at DESC
      `).all(id);
      return sendJson(res, 200, { ...client, bookings });
    }

    if (method === 'POST' && !id) {
      const body = await parseBody(req);
      const full_name = String(body.full_name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();
      const passport_number = String(body.passport_number || '').trim();
      if (!full_name || !isValidEmail(email) || !phone || !passport_number) {
        return sendJson(res, 400, { error: 'Поля full_name, email (валидный), phone и passport_number обязательны' });
      }
      try {
        const result = db.prepare(`
          INSERT INTO clients (full_name, email, phone, passport_number, birth_date, address, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          full_name,
          email,
          phone,
          passport_number,
          body.birth_date || null,
          String(body.address || '').trim(),
          String(body.notes || '').trim()
        );
        return sendJson(res, 201, db.prepare('SELECT * FROM clients WHERE id = ?').get(result.lastInsertRowid));
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }

    if ((method === 'PUT' || method === 'PATCH') && id) {
      const existing = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Клиент не найден' });
      const body = await parseBody(req);
      const full_name = body.full_name !== undefined ? String(body.full_name).trim() : existing.full_name;
      const email = body.email !== undefined ? String(body.email).trim().toLowerCase() : existing.email;
      const phone = body.phone !== undefined ? String(body.phone).trim() : existing.phone;
      const passport_number = body.passport_number !== undefined ? String(body.passport_number).trim() : existing.passport_number;
      if (!full_name || !isValidEmail(email) || !phone || !passport_number) {
        return sendJson(res, 400, { error: 'Проверьте корректность полей full_name, email, phone, passport_number' });
      }
      try {
        db.prepare(`
          UPDATE clients
          SET full_name = ?, email = ?, phone = ?, passport_number = ?, birth_date = ?, address = ?, notes = ?
          WHERE id = ?
        `).run(
          full_name,
          email,
          phone,
          passport_number,
          body.birth_date !== undefined ? body.birth_date || null : existing.birth_date,
          body.address !== undefined ? String(body.address).trim() : existing.address,
          body.notes !== undefined ? String(body.notes).trim() : existing.notes,
          id
        );
        return sendJson(res, 200, db.prepare('SELECT * FROM clients WHERE id = ?').get(id));
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }

    if (method === 'DELETE' && id) {
      const existing = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Клиент не найден' });
      try {
        // Return spots for active bookings before cascade delete
        const activeBookings = db.prepare("SELECT tour_id, people_count FROM bookings WHERE client_id = ? AND status != 'cancelled'").all(id);
        for (const b of activeBookings) {
          db.prepare("UPDATE tours SET available_spots = MIN(max_participants, available_spots + ?), status = CASE WHEN status = 'sold_out' THEN 'active' ELSE status END WHERE id = ?").run(b.people_count, b.tour_id);
        }
        db.prepare('DELETE FROM clients WHERE id = ?').run(id);
        return sendNoContent(res);
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }
  }

  // ============================ TOURS =======================================
  if (parts[0] === 'api' && parts[1] === 'tours') {
    const id = parts[2] ? parseId(parts[2]) : null;
    if (parts[2] && !id) return sendJson(res, 400, { error: 'Некорректный ID тура' });

    if (method === 'GET' && !id) {
      const { page, limit, offset } = parsePagination(sp);
      const where = [];
      const params = [];
      const q = (sp.get('q') || '').trim();
      if (q) {
        where.push('(t.title LIKE ? OR t.city LIKE ? OR c.name LIKE ? OR t.hotel_name LIKE ?)');
        const like = `%${q}%`;
        params.push(like, like, like, like);
      }
      if (sp.get('country_id')) {
        where.push('t.country_id = ?');
        params.push(Number(sp.get('country_id')));
      }
      if (sp.get('status')) {
        where.push('t.status = ?');
        params.push(sp.get('status'));
      }
      if (sp.get('min_price')) {
        where.push('t.price >= ?');
        params.push(Number(sp.get('min_price')));
      }
      if (sp.get('max_price')) {
        where.push('t.price <= ?');
        params.push(Number(sp.get('max_price')));
      }
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const sortMap = {
        price_asc: 't.price ASC',
        price_desc: 't.price DESC',
        date_asc: 't.start_date ASC',
        date_desc: 't.start_date DESC',
        newest: 't.id DESC',
      };
      const orderBy = sortMap[sp.get('sort')] || 't.start_date ASC';

      const total = db.prepare(`SELECT COUNT(*) AS c FROM tours t JOIN countries c ON c.id = t.country_id ${clause}`).get(...params).c;
      const rows = db.prepare(`
        SELECT t.*, c.name AS country_name, c.code AS country_code, c.visa_required
        FROM tours t
        JOIN countries c ON c.id = t.country_id
        ${clause}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);
      return sendJson(res, 200, paginateResponse(rows, total, page, limit));
    }

    if (method === 'GET' && id) {
      const tour = db.prepare(`
        SELECT t.*, c.name AS country_name, c.code AS country_code, c.visa_required
        FROM tours t JOIN countries c ON c.id = t.country_id
        WHERE t.id = ?
      `).get(id);
      if (!tour) return sendJson(res, 404, { error: 'Тур не найден' });
      const bookings = db.prepare(`
        SELECT b.*, cl.full_name AS client_name, cl.email AS client_email, cl.phone AS client_phone
        FROM bookings b JOIN clients cl ON cl.id = b.client_id
        WHERE b.tour_id = ?
        ORDER BY b.booked_at DESC
      `).all(id);
      return sendJson(res, 200, { ...tour, bookings });
    }

    if (method === 'POST' && !id) {
      const body = await parseBody(req);
      const title = String(body.title || '').trim();
      const country_id = Number(body.country_id);
      const price = Number(body.price);
      const duration_days = Number(body.duration_days);
      const start_date = String(body.start_date || '').trim();
      const end_date = String(body.end_date || '').trim();
      const max_participants = Number(body.max_participants || 20);
      const available_spots = body.available_spots !== undefined ? Number(body.available_spots) : max_participants;
      if (!title || !country_id || !Number.isFinite(price) || price < 0 || !duration_days || !start_date || !end_date) {
        return sendJson(res, 400, { error: 'Поля title, country_id, price, duration_days, start_date и end_date обязательны' });
      }
      try {
        const result = db.prepare(`
          INSERT INTO tours (title, country_id, city, price, duration_days, start_date, end_date, max_participants, available_spots, hotel_name, meal_plan, status, description)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          title,
          country_id,
          String(body.city || '').trim(),
          price,
          duration_days,
          start_date,
          end_date,
          max_participants,
          Math.max(0, Math.min(max_participants, available_spots)),
          String(body.hotel_name || '').trim(),
          String(body.meal_plan || 'All Inclusive').trim(),
          String(body.status || 'active'),
          String(body.description || '').trim()
        );
        const created = db.prepare(`
          SELECT t.*, c.name AS country_name, c.code AS country_code
          FROM tours t JOIN countries c ON c.id = t.country_id WHERE t.id = ?
        `).get(result.lastInsertRowid);
        return sendJson(res, 201, created);
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }

    if ((method === 'PUT' || method === 'PATCH') && id) {
      const existing = db.prepare('SELECT * FROM tours WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Тур не найден' });
      const body = await parseBody(req);
      try {
        db.prepare(`
          UPDATE tours
          SET title = ?, country_id = ?, city = ?, price = ?, duration_days = ?, start_date = ?, end_date = ?,
              max_participants = ?, available_spots = ?, hotel_name = ?, meal_plan = ?, status = ?, description = ?
          WHERE id = ?
        `).run(
          body.title !== undefined ? String(body.title).trim() : existing.title,
          body.country_id !== undefined ? Number(body.country_id) : existing.country_id,
          body.city !== undefined ? String(body.city).trim() : existing.city,
          body.price !== undefined ? Number(body.price) : existing.price,
          body.duration_days !== undefined ? Number(body.duration_days) : existing.duration_days,
          body.start_date !== undefined ? String(body.start_date).trim() : existing.start_date,
          body.end_date !== undefined ? String(body.end_date).trim() : existing.end_date,
          body.max_participants !== undefined ? Number(body.max_participants) : existing.max_participants,
          body.available_spots !== undefined ? Number(body.available_spots) : existing.available_spots,
          body.hotel_name !== undefined ? String(body.hotel_name).trim() : existing.hotel_name,
          body.meal_plan !== undefined ? String(body.meal_plan).trim() : existing.meal_plan,
          body.status !== undefined ? String(body.status) : existing.status,
          body.description !== undefined ? String(body.description).trim() : existing.description,
          id
        );
        const updated = db.prepare(`
          SELECT t.*, c.name AS country_name, c.code AS country_code
          FROM tours t JOIN countries c ON c.id = t.country_id WHERE t.id = ?
        `).get(id);
        return sendJson(res, 200, updated);
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }

    if (method === 'DELETE' && id) {
      const existing = db.prepare('SELECT * FROM tours WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Тур не найден' });
      try {
        db.prepare('DELETE FROM tours WHERE id = ?').run(id);
        return sendNoContent(res);
      } catch (err) {
        return handleSqliteError(res, err);
      }
    }
  }

  // ============================ BOOKINGS ====================================
  if (parts[0] === 'api' && parts[1] === 'bookings') {
    const id = parts[2] ? parseId(parts[2]) : null;
    if (parts[2] && !id) return sendJson(res, 400, { error: 'Некорректный ID бронирования' });

    if (method === 'GET' && !id) {
      const { page, limit, offset } = parsePagination(sp);
      const status = sp.get('status');
      const where = status ? 'WHERE b.status = ?' : '';
      const params = status ? [status] : [];
      const total = db.prepare(`SELECT COUNT(*) AS c FROM bookings b ${where}`).get(...params).c;
      const rows = db.prepare(`
        SELECT b.*, cl.full_name AS client_name, cl.email AS client_email,
               t.title AS tour_title, t.start_date, c.name AS country_name
        FROM bookings b
        JOIN clients cl ON cl.id = b.client_id
        JOIN tours t ON t.id = b.tour_id
        JOIN countries c ON c.id = t.country_id
        ${where}
        ORDER BY b.id DESC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset);
      return sendJson(res, 200, paginateResponse(rows, total, page, limit));
    }

    if (method === 'GET' && id) {
      const row = db.prepare(`
        SELECT b.*, cl.full_name AS client_name, cl.email AS client_email,
               t.title AS tour_title, t.price AS unit_price, c.name AS country_name
        FROM bookings b
        JOIN clients cl ON cl.id = b.client_id
        JOIN tours t ON t.id = b.tour_id
        JOIN countries c ON c.id = t.country_id
        WHERE b.id = ?
      `).get(id);
      if (!row) return sendJson(res, 404, { error: 'Бронирование не найдено' });
      return sendJson(res, 200, row);
    }

    if (method === 'POST' && !id) {
      const body = await parseBody(req);
      const client_id = Number(body.client_id);
      const tour_id = Number(body.tour_id);
      const people_count = Number(body.people_count || 1);
      const status = String(body.status || 'pending');
      if (!client_id || !tour_id || !Number.isInteger(people_count) || people_count < 1) {
        return sendJson(res, 400, { error: 'Поля client_id, tour_id и people_count (>= 1) обязательны' });
      }
      const tour = db.prepare('SELECT * FROM tours WHERE id = ?').get(tour_id);
      if (!tour) return sendJson(res, 404, { error: 'Указанный тур не найден' });
      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(client_id);
      if (!client) return sendJson(res, 404, { error: 'Указанный клиент не найден' });
      if (status !== 'cancelled' && tour.available_spots < people_count) {
        return sendJson(res, 409, { error: `Недостаточно свободных мест: доступно ${tour.available_spots}` });
      }
      const total_price = tour.price * people_count;
      try {
        db.exec('BEGIN');
        const result = db.prepare(`
          INSERT INTO bookings (client_id, tour_id, people_count, total_price, status, comment)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(client_id, tour_id, people_count, total_price, status, String(body.comment || '').trim());
        if (status !== 'cancelled') {
          const left = tour.available_spots - people_count;
          db.prepare("UPDATE tours SET available_spots = ?, status = ? WHERE id = ?").run(left, left === 0 ? 'sold_out' : tour.status, tour_id);
        }
        db.exec('COMMIT');
        const created = db.prepare(`
          SELECT b.*, cl.full_name AS client_name, t.title AS tour_title, c.name AS country_name
          FROM bookings b
          JOIN clients cl ON cl.id = b.client_id
          JOIN tours t ON t.id = b.tour_id
          JOIN countries c ON c.id = t.country_id
          WHERE b.id = ?
        `).get(result.lastInsertRowid);
        return sendJson(res, 201, created);
      } catch (err) {
        db.exec('ROLLBACK');
        return handleSqliteError(res, err);
      }
    }

    if ((method === 'PUT' || method === 'PATCH') && id) {
      const existing = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Бронирование не найдено' });
      const body = await parseBody(req);
      const nextStatus = body.status !== undefined ? String(body.status) : existing.status;
      const nextCount = body.people_count !== undefined ? Number(body.people_count) : existing.people_count;
      const comment = body.comment !== undefined ? String(body.comment).trim() : existing.comment;
      const tour = db.prepare('SELECT * FROM tours WHERE id = ?').get(existing.tour_id);
      try {
        db.exec('BEGIN');
        // Compute delta of reserved seats
        const prevReserved = existing.status === 'cancelled' ? 0 : existing.people_count;
        const nextReserved = nextStatus === 'cancelled' ? 0 : nextCount;
        const delta = nextReserved - prevReserved; // >0 takes more seats
        if (delta > 0 && tour.available_spots < delta) {
          db.exec('ROLLBACK');
          return sendJson(res, 409, { error: `Недостаточно свободных мест: доступно ${tour.available_spots}` });
        }
        const newSpots = Math.min(tour.max_participants, tour.available_spots - delta);
        const newTourStatus = newSpots === 0 ? 'sold_out' : (tour.status === 'sold_out' ? 'active' : tour.status);
        db.prepare('UPDATE tours SET available_spots = ?, status = ? WHERE id = ?').run(newSpots, newTourStatus, tour.id);
        db.prepare('UPDATE bookings SET people_count = ?, total_price = ?, status = ?, comment = ? WHERE id = ?')
          .run(nextCount, tour.price * nextCount, nextStatus, comment, id);
        db.exec('COMMIT');
        const updated = db.prepare(`
          SELECT b.*, cl.full_name AS client_name, t.title AS tour_title, c.name AS country_name
          FROM bookings b
          JOIN clients cl ON cl.id = b.client_id
          JOIN tours t ON t.id = b.tour_id
          JOIN countries c ON c.id = t.country_id
          WHERE b.id = ?
        `).get(id);
        return sendJson(res, 200, updated);
      } catch (err) {
        db.exec('ROLLBACK');
        return handleSqliteError(res, err);
      }
    }

    if (method === 'DELETE' && id) {
      const existing = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
      if (!existing) return sendJson(res, 404, { error: 'Бронирование не найдено' });
      try {
        db.exec('BEGIN');
        if (existing.status !== 'cancelled') {
          db.prepare("UPDATE tours SET available_spots = MIN(max_participants, available_spots + ?), status = CASE WHEN status = 'sold_out' THEN 'active' ELSE status END WHERE id = ?")
            .run(existing.people_count, existing.tour_id);
        }
        db.prepare('DELETE FROM bookings WHERE id = ?').run(id);
        db.exec('COMMIT');
        return sendNoContent(res);
      } catch (err) {
        db.exec('ROLLBACK');
        return handleSqliteError(res, err);
      }
    }
  }

  return sendJson(res, 404, { error: 'API endpoint не найден', path: pathname });
}

// ---------------------------------------------------------------------------
// HTTP Server
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
      return res.end();
    }

    if (url.pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }

    if (url.pathname === '/openapi.json') {
      const spec = fs.readFileSync(path.join(ROOT, 'openapi.json'), 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
      return res.end(spec);
    }

    // Static files
    const reqPath = url.pathname === '/' ? '/index.html' : url.pathname;
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(PUBLIC_DIR, safePath);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(fallback));
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('[SERVER ERROR]', err);
    sendJson(res, err.status || 500, { error: err.message || 'Внутренняя ошибка сервера' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n✈️  КомфортОтдых REST API запущен: http://localhost:${PORT}`);
  console.log(`📘  OpenAPI спецификация:           http://localhost:${PORT}/openapi.json`);
  console.log(`🗄️  База данных SQLite:             ${DB_PATH}\n`);
});
