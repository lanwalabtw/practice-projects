const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { URL } = require('node:url');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT || 3001);
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const DB_PATH = path.join(ROOT, 'videohost.db');
const MAX_UPLOAD_BYTES = 120 * 1024 * 1024; // 120 MB

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Password & Session helpers
// ---------------------------------------------------------------------------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived);
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    out[k] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Database initialization & seed
// ---------------------------------------------------------------------------
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Разное',
  author_id INTEGER NOT NULL,
  filename TEXT,
  mime_type TEXT NOT NULL DEFAULT 'video/mp4',
  duration_sec INTEGER NOT NULL DEFAULT 120,
  views INTEGER NOT NULL DEFAULT 0,
  restriction_type TEXT NOT NULL DEFAULT 'none' CHECK (restriction_type IN ('none', 'warning', 'age_18', 'comments_disabled', 'blocked')),
  restriction_reason TEXT NOT NULL DEFAULT '',
  restricted_at TEXT,
  demo_theme TEXT NOT NULL DEFAULT 'ocean',
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  video_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  value INTEGER NOT NULL CHECK (value IN (1, -1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(video_id, user_id),
  FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  video_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
`);

// Seed default users
if (!db.prepare('SELECT id FROM users WHERE email = ?').get('admin@clipwave.local')) {
  db.prepare('INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
    'Администратор', 'admin@clipwave.local', hashPassword('admin123'), 'admin'
  );
}
if (!db.prepare('SELECT id FROM users WHERE email = ?').get('user@clipwave.local')) {
  db.prepare('INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
    'Алексей Смирнов', 'user@clipwave.local', hashPassword('user123'), 'user'
  );
}

// Seed sample videos if empty
if (db.prepare('SELECT COUNT(*) AS c FROM videos').get().c === 0) {
  const userId = db.prepare('SELECT id FROM users WHERE email = ?').get('user@clipwave.local').id;
  const adminId = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@clipwave.local').id;
  const ins = db.prepare(`
    INSERT INTO videos (title, description, category, author_id, filename, duration_sec, views, restriction_type, restriction_reason, demo_theme)
    VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)
  `);
  const v1 = ins.run(
    'Закат над Балтийским морем — 4K таймлапс',
    'Атмосферный вечерний ролик с побережья: мягкий свет, волны и звуки прибоя.',
    'Путешествия', userId, 185, 1420, 'none', '', 'sunset'
  ).lastInsertRowid;
  const v2 = ins.run(
    'Основы веб-разработки за 10 минут',
    'Краткий обзор HTML5, CSS Grid, REST API и работы с базами данных для начинающих.',
    'Обучение', adminId, 612, 3290, 'none', '', 'cyber'
  ).lastInsertRowid;
  const v3 = ins.run(
    'Ночной город: неон и отражения после дождя',
    'Кинематографическая прогулка по мегаполису. Используется яркое стробирующее освещение.',
    'Творчество', userId, 240, 890, 'warning', 'Содержит яркие мигающие вспышки света', 'neon'
  ).lastInsertRowid;
  const v4 = ins.run(
    'Секреты студийного света для портретной съёмки',
    'Показываем классические схемы освещения с софтбоксом и отражателем.',
    'Обучение', userId, 420, 610, 'comments_disabled', 'Комментарии временно отключены администратором', 'gold'
  ).lastInsertRowid;
  ins.run(
    'Экстремальный обзор заброшенного объекта',
    'Видеоролик ограничен модератором до уточнения возрастной маркировки.',
    'Разное', userId, 315, 245, 'age_18', 'Контент 18+: требуются предупреждения', 'violet'
  );

  // Sample comments & reactions
  db.prepare('INSERT INTO comments (video_id, user_id, text) VALUES (?, ?, ?)').run(v1, adminId, 'Отличная цветокоррекция и атмосфера!');
  db.prepare('INSERT INTO comments (video_id, user_id, text) VALUES (?, ?, ?)').run(v2, userId, 'Очень понятно объяснили, спасибо!');
  db.prepare('INSERT INTO reactions (video_id, user_id, value) VALUES (?, ?, ?)').run(v1, adminId, 1);
  db.prepare('INSERT INTO reactions (video_id, user_id, value) VALUES (?, ?, ?)').run(v2, userId, 1);
  db.prepare('INSERT INTO reactions (video_id, user_id, value) VALUES (?, ?, ?)').run(v3, adminId, 1);
  db.prepare('INSERT INTO reactions (video_id, user_id, value) VALUES (?, ?, ?)').run(v4, adminId, 1);
}

// ---------------------------------------------------------------------------
// HTTP Helpers
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function getAuthUser(req) {
  let token = null;
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) token = auth.slice(7).trim();
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies.cw_session || null;
  }
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.id, u.username, u.email, u.role, u.created_at, s.token
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token);
  return row || null;
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > 2 * 1024 * 1024) {
        reject(Object.assign(new Error('Слишком большой запрос'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(Object.assign(new Error('Некорректный JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function enrichVideoRow(row, user) {
  const likes = db.prepare('SELECT COUNT(*) AS c FROM reactions WHERE video_id = ? AND value = 1').get(row.id).c;
  const dislikes = db.prepare('SELECT COUNT(*) AS c FROM reactions WHERE video_id = ? AND value = -1').get(row.id).c;
  const comments_count = db.prepare('SELECT COUNT(*) AS c FROM comments WHERE video_id = ?').get(row.id).c;
  let my_reaction = 0;
  if (user) {
    const r = db.prepare('SELECT value FROM reactions WHERE video_id = ? AND user_id = ?').get(row.id, user.id);
    my_reaction = r ? r.value : 0;
  }
  return {
    ...row,
    has_file: Boolean(row.filename && fs.existsSync(path.join(UPLOAD_DIR, row.filename))),
    likes,
    dislikes,
    comments_count,
    my_reaction,
  };
}

// ---------------------------------------------------------------------------
// API Router
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const method = req.method;
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const parts = pathname.split('/').filter(Boolean);
  const user = getAuthUser(req);

  // --- AUTH ---
  if (pathname === '/api/auth/me' && method === 'GET') {
    if (!user) return sendJson(res, 200, { user: { role: 'guest', username: 'Гость' } });
    return sendJson(res, 200, { user: { id: user.id, username: user.username, email: user.email, role: user.role } });
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const body = await parseJsonBody(req);
    const username = String(body.username || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (username.length < 2) return sendJson(res, 400, { error: 'Имя пользователя должно содержать минимум 2 символа' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: 'Введите корректный email' });
    if (password.length < 6) return sendJson(res, 400, { error: 'Пароль должен быть не короче 6 символов' });
    try {
      const result = db.prepare('INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
        username, email, hashPassword(password), 'user'
      );
      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, result.lastInsertRowid);
      return sendJson(res, 201, {
        token,
        user: { id: Number(result.lastInsertRowid), username, email, role: 'user' },
      }, { 'Set-Cookie': `cw_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800` });
    } catch (err) {
      return sendJson(res, 409, { error: 'Пользователь с таким email или именем уже существует' });
    }
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await parseJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const found = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!found || !verifyPassword(password, found.password_hash)) {
      return sendJson(res, 401, { error: 'Неверный email или пароль' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, found.id);
    return sendJson(res, 200, {
      token,
      user: { id: found.id, username: found.username, email: found.email, role: found.role },
    }, { 'Set-Cookie': `cw_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800` });
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    if (user?.token) db.prepare('DELETE FROM sessions WHERE token = ?').run(user.token);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'cw_session=; HttpOnly; Path=/; Max-Age=0' });
  }

  // --- VIDEOS LIST (public, excludes blocked unless admin or author) ---
  if (pathname === '/api/videos' && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim();
    const category = (url.searchParams.get('category') || '').trim();
    const where = [];
    const params = [];
    if (!user || user.role !== 'admin') {
      if (user) {
        where.push("(v.restriction_type != 'blocked' OR v.author_id = ?)");
        params.push(user.id);
      } else {
        where.push("v.restriction_type != 'blocked'");
      }
    }
    if (q) {
      where.push('(v.title LIKE ? OR v.description LIKE ? OR u.username LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    if (category && category !== 'Все') {
      where.push('v.category = ?');
      params.push(category);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT v.*, u.username AS author_name, u.role AS author_role
      FROM videos v JOIN users u ON u.id = v.author_id
      ${clause}
      ORDER BY v.id DESC
    `).all(...params);
    return sendJson(res, 200, { videos: rows.map((r) => enrichVideoRow(r, user)) });
  }

  // --- VIDEO UPLOAD (raw binary streaming, auth required) ---
  if (pathname === '/api/videos/upload' && method === 'POST') {
    if (!user) return sendJson(res, 401, { error: 'Для загрузки видео необходимо войти в аккаунт' });
    const title = decodeURIComponent(req.headers['x-video-title'] || url.searchParams.get('title') || '').trim();
    const description = decodeURIComponent(req.headers['x-video-description'] || url.searchParams.get('description') || '').trim();
    const category = decodeURIComponent(req.headers['x-video-category'] || url.searchParams.get('category') || 'Разное').trim();
    const origName = decodeURIComponent(req.headers['x-video-filename'] || url.searchParams.get('filename') || 'video.mp4');
    const demoMode = url.searchParams.get('demo') === '1';

    if (!title) return sendJson(res, 400, { error: 'Укажите название видеоролика' });

    const themes = ['ocean', 'sunset', 'cyber', 'neon', 'gold', 'violet'];
    const theme = themes[Math.floor(Math.random() * themes.length)];

    if (demoMode) {
      const result = db.prepare(`
        INSERT INTO videos (title, description, category, author_id, filename, mime_type, duration_sec, demo_theme)
        VALUES (?, ?, ?, ?, NULL, 'video/mp4', ?, ?)
      `).run(title, description, category || 'Разное', user.id, 90 + Math.floor(Math.random() * 260), theme);
      const created = db.prepare('SELECT v.*, u.username AS author_name FROM videos v JOIN users u ON u.id = v.author_id WHERE v.id = ?').get(result.lastInsertRowid);
      return sendJson(res, 201, { video: enrichVideoRow(created, user) });
    }

    const ext = path.extname(origName).toLowerCase();
    const allowedExt = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogg']);
    if (!allowedExt.has(ext)) {
      return sendJson(res, 400, { error: 'Поддерживаются только видеофайлы: .mp4, .webm, .mov, .m4v, .ogg' });
    }

    const savedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const fullPath = path.join(UPLOAD_DIR, savedName);
    const mime = MIME[ext] || req.headers['content-type'] || 'video/mp4';

    await new Promise((resolve, reject) => {
      let bytes = 0;
      const ws = fs.createWriteStream(fullPath);
      req.on('data', (chunk) => {
        bytes += chunk.length;
        if (bytes > MAX_UPLOAD_BYTES) {
          ws.destroy();
          fs.unlink(fullPath, () => {});
          reject(Object.assign(new Error('Файл превышает лимит 120 МБ'), { status: 413 }));
          req.destroy();
        }
      });
      req.pipe(ws);
      ws.on('finish', resolve);
      ws.on('error', reject);
      req.on('error', reject);
    });

    const stat = fs.statSync(fullPath);
    if (stat.size === 0) {
      fs.unlinkSync(fullPath);
      return sendJson(res, 400, { error: 'Загруженный файл пуст' });
    }

    const result = db.prepare(`
      INSERT INTO videos (title, description, category, author_id, filename, mime_type, duration_sec, demo_theme)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `).run(title, description, category || 'Разное', user.id, savedName, mime, theme);
    const created = db.prepare('SELECT v.*, u.username AS author_name FROM videos v JOIN users u ON u.id = v.author_id WHERE v.id = ?').get(result.lastInsertRowid);
    return sendJson(res, 201, { video: enrichVideoRow(created, user) });
  }

  // --- SINGLE VIDEO DETAILS / STREAM / DELETE ---
  if (parts[0] === 'api' && parts[1] === 'videos' && parts[2]) {
    const id = Number(parts[2]);
    if (!Number.isInteger(id) || id <= 0) return sendJson(res, 400, { error: 'Некорректный ID видео' });

    const video = db.prepare('SELECT v.*, u.username AS author_name, u.role AS author_role FROM videos v JOIN users u ON u.id = v.author_id WHERE v.id = ?').get(id);
    if (!video) return sendJson(res, 404, { error: 'Видео не найдено' });

    // Stream file with HTTP Range support
    if (parts[3] === 'stream' && method === 'GET') {
      if (video.restriction_type === 'blocked' && (!user || (user.role !== 'admin' && user.id !== video.author_id))) {
        return sendJson(res, 403, { error: 'Видео заблокировано администратором' });
      }
      if (!video.filename) return sendJson(res, 404, { error: 'Демо-ролик не содержит бинарного файла' });
      const filePath = path.join(UPLOAD_DIR, video.filename);
      if (!fs.existsSync(filePath)) return sendJson(res, 404, { error: 'Файл не найден на диске' });
      const stat = fs.statSync(filePath);
      const range = req.headers.range;
      if (range) {
        const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
        const start = parseInt(startStr, 10);
        const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': video.mime_type || 'video/mp4',
        });
        return fs.createReadStream(filePath, { start, end }).pipe(res);
      }
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': video.mime_type || 'video/mp4',
        'Accept-Ranges': 'bytes',
      });
      return fs.createReadStream(filePath).pipe(res);
    }

    // Reaction (like / dislike)
    if (parts[3] === 'reaction' && method === 'POST') {
      if (!user) return sendJson(res, 401, { error: 'Войдите, чтобы оценивать видеоролики' });
      const body = await parseJsonBody(req);
      const val = Number(body.value);
      if (val !== 1 && val !== -1) return sendJson(res, 400, { error: 'value должно быть 1 (лайк) или -1 (дизлайк)' });
      const existing = db.prepare('SELECT value FROM reactions WHERE video_id = ? AND user_id = ?').get(id, user.id);
      if (existing && existing.value === val) {
        db.prepare('DELETE FROM reactions WHERE video_id = ? AND user_id = ?').run(id, user.id);
      } else if (existing) {
        db.prepare('UPDATE reactions SET value = ? WHERE video_id = ? AND user_id = ?').run(val, id, user.id);
      } else {
        db.prepare('INSERT INTO reactions (video_id, user_id, value) VALUES (?, ?, ?)').run(id, user.id, val);
      }
      const updated = db.prepare('SELECT v.*, u.username AS author_name FROM videos v JOIN users u ON u.id = v.author_id WHERE v.id = ?').get(id);
      return sendJson(res, 200, { video: enrichVideoRow(updated, user) });
    }

    // Comments
    if (parts[3] === 'comments' && method === 'POST') {
      if (!user) return sendJson(res, 401, { error: 'Войдите, чтобы оставлять комментарии' });
      if (video.restriction_type === 'comments_disabled' && user.role !== 'admin') {
        return sendJson(res, 403, { error: 'Администратор отключил комментарии к этому видео' });
      }
      if (video.restriction_type === 'blocked' && user.role !== 'admin') {
        return sendJson(res, 403, { error: 'Нельзя комментировать заблокированное видео' });
      }
      const body = await parseJsonBody(req);
      const text = String(body.text || '').trim();
      if (!text) return sendJson(res, 400, { error: 'Текст комментария не может быть пустым' });
      const result = db.prepare('INSERT INTO comments (video_id, user_id, text) VALUES (?, ?, ?)').run(id, user.id, text.slice(0, 1000));
      const comment = db.prepare(`
        SELECT c.*, u.username AS author_name, u.role AS author_role
        FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?
      `).get(result.lastInsertRowid);
      return sendJson(res, 201, { comment });
    }

    // GET video details + comments
    if (!parts[3] && method === 'GET') {
      if (video.restriction_type === 'blocked' && (!user || (user.role !== 'admin' && user.id !== video.author_id))) {
        return sendJson(res, 403, { error: 'Видео заблокировано администратором', reason: video.restriction_reason });
      }
      db.prepare('UPDATE videos SET views = views + 1 WHERE id = ?').run(id);
      video.views += 1;
      const comments = db.prepare(`
        SELECT c.*, u.username AS author_name, u.role AS author_role
        FROM comments c JOIN users u ON u.id = c.user_id
        WHERE c.video_id = ?
        ORDER BY c.id DESC
      `).all(id);
      return sendJson(res, 200, { video: enrichVideoRow(video, user), comments });
    }

    // DELETE video (author or admin)
    if (!parts[3] && method === 'DELETE') {
      if (!user) return sendJson(res, 401, { error: 'Необходима авторизация' });
      if (user.role !== 'admin' && user.id !== video.author_id) {
        return sendJson(res, 403, { error: 'Нет прав для удаления этого видео' });
      }
      if (video.filename) {
        const fp = path.join(UPLOAD_DIR, video.filename);
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      }
      db.prepare('DELETE FROM videos WHERE id = ?').run(id);
      return sendJson(res, 200, { ok: true });
    }
  }

  // Delete comment (author or admin)
  if (parts[0] === 'api' && parts[1] === 'comments' && parts[2] && method === 'DELETE') {
    if (!user) return sendJson(res, 401, { error: 'Необходима авторизация' });
    const cid = Number(parts[2]);
    const c = db.prepare('SELECT * FROM comments WHERE id = ?').get(cid);
    if (!c) return sendJson(res, 404, { error: 'Комментарий не найден' });
    if (user.role !== 'admin' && user.id !== c.user_id) {
      return sendJson(res, 403, { error: 'Недостаточно прав' });
    }
    db.prepare('DELETE FROM comments WHERE id = ?').run(cid);
    return sendJson(res, 200, { ok: true });
  }

  // --- ADMIN ROUTES ---
  if (pathname.startsWith('/api/admin/')) {
    if (!user) return sendJson(res, 401, { error: 'Требуется вход под учётной записью администратора' });
    if (user.role !== 'admin') return sendJson(res, 403, { error: 'Доступ разрешён только администраторам' });

    if (pathname === '/api/admin/videos' && method === 'GET') {
      const rows = db.prepare(`
        SELECT v.*, u.username AS author_name, u.email AS author_email
        FROM videos v JOIN users u ON u.id = v.author_id
        ORDER BY v.id DESC
      `).all();
      const usersCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
      const commentsCount = db.prepare('SELECT COUNT(*) AS c FROM comments').get().c;
      return sendJson(res, 200, {
        stats: {
          total_videos: rows.length,
          restricted_videos: rows.filter((r) => r.restriction_type !== 'none').length,
          blocked_videos: rows.filter((r) => r.restriction_type === 'blocked').length,
          total_users: usersCount,
          total_comments: commentsCount,
        },
        videos: rows.map((r) => enrichVideoRow(r, user)),
      });
    }

    if (parts[2] === 'videos' && parts[3] && parts[4] === 'restriction' && method === 'PATCH') {
      const id = Number(parts[3]);
      const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(id);
      if (!video) return sendJson(res, 404, { error: 'Видео не найдено' });
      const body = await parseJsonBody(req);
      const allowed = new Set(['none', 'warning', 'age_18', 'comments_disabled', 'blocked']);
      const type = String(body.restriction_type || 'none');
      if (!allowed.has(type)) return sendJson(res, 400, { error: 'Некорректный тип ограничения' });
      const reason = type === 'none' ? '' : String(body.restriction_reason || '').trim();
      const restrictedAt = type === 'none' ? null : new Date().toISOString();
      db.prepare('UPDATE videos SET restriction_type = ?, restriction_reason = ?, restricted_at = ? WHERE id = ?')
        .run(type, reason, restrictedAt, id);
      const updated = db.prepare('SELECT v.*, u.username AS author_name, u.email AS author_email FROM videos v JOIN users u ON u.id = v.author_id WHERE v.id = ?').get(id);
      return sendJson(res, 200, { video: enrichVideoRow(updated, user) });
    }
  }

  return sendJson(res, 404, { error: 'API маршрут не найден' });
}

// ---------------------------------------------------------------------------
// HTTP Server
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }
    const reqPath = url.pathname === '/' ? '/index.html' : url.pathname;
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(PUBLIC_DIR, safePath);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(PUBLIC_DIR, 'index.html')));
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('[VIDEOHOST ERROR]', err);
    sendJson(res, err.status || 500, { error: err.message || 'Ошибка сервера' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n🎬  ClipWave Видеохостинг запущен: http://localhost:${PORT}`);
  console.log(`👤  Администратор: admin@clipwave.local / admin123`);
  console.log(`👤  Пользователь:  user@clipwave.local / user123\n`);
});
