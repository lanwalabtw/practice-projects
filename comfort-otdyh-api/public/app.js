const state = {
  tab: 'dashboard',
  countries: [],
  clients: [],
  tours: [],
};

const fmtMoney = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(Number(n || 0))) + ' ₽';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));

const statusLabels = {
  active: ['Активен', 'ok'],
  sold_out: ['Мест нет', 'danger'],
  draft: ['Черновик', 'neutral'],
  archived: ['Архив', 'neutral'],
  pending: ['Ожидает', 'warn'],
  confirmed: ['Подтверждено', 'info'],
  paid: ['Оплачено', 'ok'],
  cancelled: ['Отменено', 'danger'],
};

function toast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast' + (isError ? ' error' : '');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Ошибка ${res.status}`);
  return data;
}

const tabMeta = {
  dashboard: ['Сводная панель управления', 'Учёт стран, клиентов, туров и бронирований туристической компании', ''],
  tours: ['Управление турами', 'CRUD-операции, фильтрация по странам и статусам, контроль свободных мест', '<button class="btn primary" onclick="openTourModal()">+ Добавить тур</button>'],
  countries: ['Справочник стран', 'Направления компании, визовый режим и валюта', '<button class="btn primary" onclick="openCountryModal()">+ Добавить страну</button>'],
  clients: ['База клиентов', 'Персональные данные, паспорта и история бронирований', '<button class="btn primary" onclick="openClientModal()">+ Добавить клиента</button>'],
  bookings: ['Бронирования туров', 'Резервирование мест и учёт оплат', '<button class="btn primary" onclick="openBookingModal()">+ Новое бронирование</button>'],
  api: ['Интерактивный тестер REST API', 'Проверка всех эндпоинтов в реальном времени', '<a class="btn" href="/openapi.json" target="_blank">Открыть OpenAPI JSON</a>'],
};

function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
  const [title, sub, actions] = tabMeta[tab];
  document.getElementById('pageTitle').textContent = title;
  document.getElementById('pageSub').textContent = sub;
  document.getElementById('topbarActions').innerHTML = actions;
  if (tab === 'dashboard') loadDashboard();
  if (tab === 'tours') loadTours();
  if (tab === 'countries') loadCountries();
  if (tab === 'clients') loadClients();
  if (tab === 'bookings') loadBookings();
}

async function ensureRefs() {
  const [cRes, clRes, tRes] = await Promise.all([
    api('/api/countries?limit=100'),
    api('/api/clients?limit=100'),
    api('/api/tours?limit=100'),
  ]);
  state.countries = cRes.data;
  state.clients = clRes.data;
  state.tours = tRes.data;
  const sel = document.getElementById('tourCountryFilter');
  const current = sel.value;
  sel.innerHTML = '<option value="">Все страны</option>' + state.countries.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  sel.value = current;
}

async function loadDashboard() {
  const [stats, bookings] = await Promise.all([api('/api/stats'), api('/api/bookings?limit=5')]);
  const c = stats.counts;
  document.getElementById('kpiGrid').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Страны</div><div class="kpi-val">${c.countries}</div><div class="kpi-sub">Активных направлений</div></div>
    <div class="kpi-card"><div class="kpi-label">Клиенты</div><div class="kpi-val">${c.clients}</div><div class="kpi-sub">В базе компании</div></div>
    <div class="kpi-card"><div class="kpi-label">Туры</div><div class="kpi-val">${c.tours}</div><div class="kpi-sub">Активных: ${c.active_tours}</div></div>
    <div class="kpi-card"><div class="kpi-label">Оплаченная выручка</div><div class="kpi-val">${fmtMoney(c.paid_revenue)}</div><div class="kpi-sub">Ожидаемая: ${fmtMoney(c.expected_revenue)}</div></div>
  `;
  document.querySelector('#topCountriesTable tbody').innerHTML = stats.top_countries.map((row) => `
    <tr>
      <td><strong>${esc(row.name)}</strong></td>
      <td><span class="badge neutral">${esc(row.code)}</span></td>
      <td>${row.tours_count}</td>
      <td>${row.bookings_count}</td>
      <td><strong>${fmtMoney(row.revenue)}</strong></td>
    </tr>
  `).join('');
  document.getElementById('recentBookings').innerHTML = bookings.data.length
    ? bookings.data.map((b) => {
        const [label, cls] = statusLabels[b.status] || [b.status, 'neutral'];
        return `<div class="recent-item">
          <div>
            <strong>${esc(b.client_name)}</strong>
            <div class="cell-sub">${esc(b.tour_title)} • ${esc(b.country_name)} (${b.people_count} чел.)</div>
          </div>
          <div style="text-align:right">
            <div><strong>${fmtMoney(b.total_price)}</strong></div>
            <span class="badge ${cls}">${label}</span>
          </div>
        </div>`;
      }).join('')
    : '<p class="cell-sub">Пока нет бронирований.</p>';
}

async function loadTours() {
  await ensureRefs();
  const params = new URLSearchParams();
  const q = document.getElementById('tourSearch').value.trim();
  const country_id = document.getElementById('tourCountryFilter').value;
  const status = document.getElementById('tourStatusFilter').value;
  const sort = document.getElementById('tourSort').value;
  if (q) params.set('q', q);
  if (country_id) params.set('country_id', country_id);
  if (status) params.set('status', status);
  if (sort) params.set('sort', sort);
  const res = await api(`/api/tours?${params}`);
  document.querySelector('#toursTable tbody').innerHTML = res.data.map((t) => {
    const [lbl, cls] = statusLabels[t.status] || [t.status, 'neutral'];
    return `<tr>
      <td>${t.id}</td>
      <td><strong>${esc(t.title)}</strong><div class="cell-sub">${esc(t.city)} • ${esc(t.hotel_name)}</div></td>
      <td>${esc(t.country_name)} <span class="badge neutral">${esc(t.country_code)}</span></td>
      <td>${esc(t.start_date)}<div class="cell-sub">по ${esc(t.end_date)}</div></td>
      <td>${t.duration_days}</td>
      <td><strong>${fmtMoney(t.price)}</strong></td>
      <td>${t.available_spots} / ${t.max_participants}</td>
      <td><span class="badge ${cls}">${lbl}</span></td>
      <td class="actions">
        <button class="btn sm" onclick='openTourModal(${JSON.stringify(t)})'>Изм.</button>
        <button class="btn sm danger" onclick="deleteItem('/api/tours/${t.id}', loadTours)">Удал.</button>
      </td>
    </tr>`;
  }).join('') || '<tr><td colspan="9">Ничего не найдено</td></tr>';
}

async function loadCountries() {
  const params = new URLSearchParams();
  const q = document.getElementById('countrySearch').value.trim();
  const visa = document.getElementById('countryVisaFilter').value;
  if (q) params.set('q', q);
  if (visa !== '') params.set('visa_required', visa);
  const res = await api(`/api/countries?${params}`);
  document.querySelector('#countriesTable tbody').innerHTML = res.data.map((c) => `
    <tr>
      <td>${c.id}</td>
      <td><strong>${esc(c.name)}</strong><div class="cell-sub">${esc(c.description)}</div></td>
      <td><span class="badge info">${esc(c.code)}</span></td>
      <td>${esc(c.capital)}</td>
      <td>${esc(c.currency)}</td>
      <td>${c.visa_required ? '<span class="badge warn">Нужна виза</span>' : '<span class="badge ok">Без визы</span>'}</td>
      <td>${c.tours_count}</td>
      <td class="actions">
        <button class="btn sm" onclick='openCountryModal(${JSON.stringify(c)})'>Изм.</button>
        <button class="btn sm danger" onclick="deleteItem('/api/countries/${c.id}', loadCountries)">Удал.</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="8">Ничего не найдено</td></tr>';
}

async function loadClients() {
  const q = document.getElementById('clientSearch').value.trim();
  const res = await api(`/api/clients${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  document.querySelector('#clientsTable tbody').innerHTML = res.data.map((cl) => `
    <tr>
      <td>${cl.id}</td>
      <td><strong>${esc(cl.full_name)}</strong><div class="cell-sub">${esc(cl.notes)}</div></td>
      <td>${esc(cl.email)}<div class="cell-sub">${esc(cl.phone)}</div></td>
      <td>${esc(cl.passport_number)}</td>
      <td>${cl.bookings_count}</td>
      <td><strong>${fmtMoney(cl.total_spent)}</strong></td>
      <td class="actions">
        <button class="btn sm" onclick='openClientModal(${JSON.stringify(cl)})'>Изм.</button>
        <button class="btn sm danger" onclick="deleteItem('/api/clients/${cl.id}', loadClients)">Удал.</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="7">Ничего не найдено</td></tr>';
}

async function loadBookings() {
  await ensureRefs();
  const status = document.getElementById('bookingStatusFilter').value;
  const res = await api(`/api/bookings${status ? `?status=${encodeURIComponent(status)}` : ''}`);
  document.querySelector('#bookingsTable tbody').innerHTML = res.data.map((b) => {
    const [lbl, cls] = statusLabels[b.status] || [b.status, 'neutral'];
    return `<tr>
      <td>${b.id}</td>
      <td><strong>${esc(b.client_name)}</strong><div class="cell-sub">${esc(b.client_email)}</div></td>
      <td>${esc(b.tour_title)}</td>
      <td>${esc(b.country_name)}</td>
      <td>${b.people_count}</td>
      <td><strong>${fmtMoney(b.total_price)}</strong></td>
      <td>
        <select onchange="updateBookingStatus(${b.id}, this.value)" style="padding:4px 8px;border-radius:8px;border:1px solid var(--border);font-size:12px;">
          ${['pending','confirmed','paid','cancelled'].map((s) => `<option value="${s}" ${b.status===s?'selected':''}>${statusLabels[s][0]}</option>`).join('')}
        </select>
        <span class="badge ${cls}" style="display:none">${lbl}</span>
      </td>
      <td class="cell-sub">${esc(b.booked_at)}</td>
      <td><button class="btn sm danger" onclick="deleteItem('/api/bookings/${b.id}', loadBookings)">Удал.</button></td>
    </tr>`;
  }).join('') || '<tr><td colspan="9">Нет бронирований</td></tr>';
}

async function updateBookingStatus(id, status) {
  try {
    await api(`/api/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    toast('Статус бронирования обновлён');
    loadBookings();
  } catch (e) { toast(e.message, true); loadBookings(); }
}

async function deleteItem(url, reload) {
  if (!confirm('Удалить запись?')) return;
  try {
    await api(url, { method: 'DELETE' });
    toast('Запись удалена');
    reload();
  } catch (e) { toast(e.message, true); }
}

// Modal helpers
function openModal(title, html, onSubmit) {
  document.getElementById('modalTitle').textContent = title;
  const form = document.getElementById('modalForm');
  form.innerHTML = html + `<div class="modal-actions"><button type="button" class="btn" onclick="closeModal()">Отмена</button><button type="submit" class="btn primary">Сохранить</button></div>`;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const data = Object.fromEntries(fd.entries());
    try {
      await onSubmit(data, form);
      closeModal();
    } catch (err) {
      toast(err.message, true);
    }
  };
  document.getElementById('modalBackdrop').classList.remove('hidden');
}
function closeModal() { document.getElementById('modalBackdrop').classList.add('hidden'); }
document.getElementById('modalClose').onclick = closeModal;

function openCountryModal(item = null) {
  openModal(item ? 'Редактировать страну' : 'Добавить страну', `
    <div class="form-row">
      <div class="form-group"><label>Название *</label><input name="name" required value="${esc(item?.name || '')}" /></div>
      <div class="form-group"><label>Код ISO *</label><input name="code" required maxlength="3" placeholder="ES" value="${esc(item?.code || '')}" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Столица</label><input name="capital" value="${esc(item?.capital || '')}" /></div>
      <div class="form-group"><label>Валюта</label><input name="currency" value="${esc(item?.currency || 'EUR')}" /></div>
    </div>
    <div class="form-group"><label><input type="checkbox" name="visa_required" ${item?.visa_required ? 'checked' : ''} /> Требуется виза</label></div>
    <div class="form-group"><label>Описание</label><textarea name="description" rows="3">${esc(item?.description || '')}</textarea></div>
  `, async (data, form) => {
    data.visa_required = form.querySelector('[name=visa_required]').checked;
    await api(item ? `/api/countries/${item.id}` : '/api/countries', { method: item ? 'PUT' : 'POST', body: JSON.stringify(data) });
    toast(item ? 'Страна обновлена' : 'Страна добавлена');
    loadCountries();
  });
}

function openClientModal(item = null) {
  openModal(item ? 'Редактировать клиента' : 'Добавить клиента', `
    <div class="form-group"><label>ФИО *</label><input name="full_name" required value="${esc(item?.full_name || '')}" /></div>
    <div class="form-row">
      <div class="form-group"><label>Email *</label><input type="email" name="email" required value="${esc(item?.email || '')}" /></div>
      <div class="form-group"><label>Телефон *</label><input name="phone" required value="${esc(item?.phone || '')}" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Паспорт *</label><input name="passport_number" required value="${esc(item?.passport_number || '')}" /></div>
      <div class="form-group"><label>Дата рождения</label><input type="date" name="birth_date" value="${esc(item?.birth_date || '')}" /></div>
    </div>
    <div class="form-group"><label>Адрес</label><input name="address" value="${esc(item?.address || '')}" /></div>
    <div class="form-group"><label>Примечания</label><textarea name="notes" rows="2">${esc(item?.notes || '')}</textarea></div>
  `, async (data) => {
    await api(item ? `/api/clients/${item.id}` : '/api/clients', { method: item ? 'PUT' : 'POST', body: JSON.stringify(data) });
    toast(item ? 'Клиент обновлён' : 'Клиент добавлен');
    loadClients();
  });
}

async function openTourModal(item = null) {
  await ensureRefs();
  openModal(item ? 'Редактировать тур' : 'Добавить тур', `
    <div class="form-group"><label>Название тура *</label><input name="title" required value="${esc(item?.title || '')}" /></div>
    <div class="form-row">
      <div class="form-group"><label>Страна *</label><select name="country_id" required>${state.countries.map((c) => `<option value="${c.id}" ${item?.country_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="form-group"><label>Город / курорт</label><input name="city" value="${esc(item?.city || '')}" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Цена (₽) *</label><input type="number" name="price" min="0" required value="${item?.price ?? 85000}" /></div>
      <div class="form-group"><label>Длительность (дней) *</label><input type="number" name="duration_days" min="1" required value="${item?.duration_days ?? 7}" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Дата начала *</label><input type="date" name="start_date" required value="${esc(item?.start_date || '2027-07-01')}" /></div>
      <div class="form-group"><label>Дата окончания *</label><input type="date" name="end_date" required value="${esc(item?.end_date || '2027-07-08')}" /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Макс. мест</label><input type="number" name="max_participants" min="1" value="${item?.max_participants ?? 20}" /></div>
      <div class="form-group"><label>Статус</label><select name="status">${['active','sold_out','draft','archived'].map((s) => `<option value="${s}" ${item?.status===s?'selected':''}>${statusLabels[s][0]}</option>`).join('')}</select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Отель</label><input name="hotel_name" value="${esc(item?.hotel_name || '')}" /></div>
      <div class="form-group"><label>Питание</label><input name="meal_plan" value="${esc(item?.meal_plan || 'All Inclusive')}" /></div>
    </div>
    <div class="form-group"><label>Описание</label><textarea name="description" rows="2">${esc(item?.description || '')}</textarea></div>
  `, async (data) => {
    data.country_id = Number(data.country_id);
    data.price = Number(data.price);
    data.duration_days = Number(data.duration_days);
    data.max_participants = Number(data.max_participants);
    await api(item ? `/api/tours/${item.id}` : '/api/tours', { method: item ? 'PUT' : 'POST', body: JSON.stringify(data) });
    toast(item ? 'Тур обновлён' : 'Тур добавлен');
    loadTours();
  });
}

async function openBookingModal() {
  await ensureRefs();
  openModal('Новое бронирование', `
    <div class="form-group"><label>Клиент *</label><select name="client_id" required>${state.clients.map((c) => `<option value="${c.id}">${esc(c.full_name)}</option>`).join('')}</select></div>
    <div class="form-group"><label>Тур *</label><select name="tour_id" required>${state.tours.map((t) => `<option value="${t.id}">${esc(t.title)} — ${fmtMoney(t.price)} (свободно: ${t.available_spots})</option>`).join('')}</select></div>
    <div class="form-row">
      <div class="form-group"><label>Кол-во человек *</label><input type="number" name="people_count" min="1" value="2" required /></div>
      <div class="form-group"><label>Статус</label><select name="status"><option value="pending">Ожидает</option><option value="confirmed">Подтверждено</option><option value="paid">Оплачено</option></select></div>
    </div>
    <div class="form-group"><label>Комментарий</label><textarea name="comment" rows="2"></textarea></div>
  `, async (data) => {
    data.client_id = Number(data.client_id);
    data.tour_id = Number(data.tour_id);
    data.people_count = Number(data.people_count);
    await api('/api/bookings', { method: 'POST', body: JSON.stringify(data) });
    toast('Бронирование создано');
    loadBookings();
  });
}

// REST API Tester presets
const endpoints = [
  { method: 'GET', path: '/api/health', label: 'Статус сервиса' },
  { method: 'GET', path: '/api/stats', label: 'Сводная статистика' },
  { method: 'GET', path: '/api/countries', label: 'Все страны' },
  { method: 'GET', path: '/api/countries/1', label: 'Страна #1 и её туры' },
  { method: 'POST', path: '/api/countries', label: 'Создать страну', body: { name: 'Греция', code: 'GR', visa_required: true, currency: 'EUR', capital: 'Афины', description: 'Острова Эгейского моря.' } },
  { method: 'GET', path: '/api/clients', label: 'Все клиенты' },
  { method: 'GET', path: '/api/clients/1', label: 'Карточка клиента #1' },
  { method: 'GET', path: '/api/tours?sort=price_asc', label: 'Туры (сорт. по цене)' },
  { method: 'GET', path: '/api/tours?max_price=150000', label: 'Туры до 150 000 ₽' },
  { method: 'GET', path: '/api/bookings', label: 'Все бронирования' },
  { method: 'POST', path: '/api/bookings', label: 'Создать бронирование', body: { client_id: 1, tour_id: 8, people_count: 2, status: 'confirmed', comment: 'Тест из API-консоли' } },
];

document.getElementById('endpointList').innerHTML = endpoints.map((e, i) => `
  <button class="endpoint-btn" onclick="pickEndpoint(${i})">
    <span class="method ${e.method}">${e.method}</span>
    <span><strong>${e.path}</strong><br><small style="color:var(--muted)">${e.label}</small></span>
  </button>
`).join('');

window.pickEndpoint = (i) => {
  const e = endpoints[i];
  document.getElementById('apiMethod').value = e.method;
  document.getElementById('apiPath').value = e.path;
  document.getElementById('apiBody').value = e.body ? JSON.stringify(e.body, null, 2) : '';
};

document.getElementById('apiSendBtn').onclick = async () => {
  const method = document.getElementById('apiMethod').value;
  const path = document.getElementById('apiPath').value.trim();
  const rawBody = document.getElementById('apiBody').value.trim();
  const badge = document.getElementById('apiStatusBadge');
  const out = document.getElementById('apiResponse');
  try {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (['POST','PUT','PATCH'].includes(method) && rawBody) opts.body = rawBody;
    const res = await fetch(path, opts);
    badge.textContent = `${res.status} ${res.statusText}`;
    badge.className = 'badge ' + (res.ok ? 'ok' : 'danger');
    out.textContent = res.status === 204 ? '(204 No Content)' : JSON.stringify(await res.json(), null, 2);
  } catch (err) {
    badge.textContent = 'ERR';
    badge.className = 'badge danger';
    out.textContent = err.message;
  }
};

// Event wiring
document.querySelectorAll('.nav-btn').forEach((b) => b.onclick = () => switchTab(b.dataset.tab));
['tourSearch','tourCountryFilter','tourStatusFilter','tourSort'].forEach((id) => document.getElementById(id).addEventListener('input', loadTours));
['countrySearch','countryVisaFilter'].forEach((id) => document.getElementById(id).addEventListener('input', loadCountries));
document.getElementById('clientSearch').addEventListener('input', loadClients);
document.getElementById('bookingStatusFilter').addEventListener('change', loadBookings);

// Initial load
loadDashboard();
