const state = {
  user: { role: 'guest', username: 'Гость' },
  category: 'Все',
  currentVideo: null,
  demoTimer: null,
};

const categories = ['Все', 'Обучение', 'Путешествия', 'Творчество', 'Технологии', 'Игры', 'Разное'];
const restrictionLabels = {
  none: 'Без ограничений',
  warning: '⚠ Предупреждение',
  age_18: '🔞 18+',
  comments_disabled: '💬 Комментарии выкл.',
  blocked: '⛔ Заблокировано',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
const fmtDur = (sec) => {
  if (!sec) return 'HD';
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

function toast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast' + (isError ? ' error' : '');
  clearTimeout(window.__cwToast);
  window.__cwToast = setTimeout(() => el.classList.add('hidden'), 3200);
}

function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
window.closeModal = (id) => {
  document.getElementById(id).classList.add('hidden');
  if (id === 'watchModal') {
    clearInterval(state.demoTimer);
    document.getElementById('wPlayerWrap').innerHTML = '';
  }
};

async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Ошибка ${res.status}`);
  return data;
}

function updateUserUI() {
  const u = state.user;
  document.getElementById('userName').textContent = u.username;
  document.getElementById('userRole').textContent = u.role === 'admin' ? 'админ' : (u.role === 'user' ? 'пользователь' : 'гость');
  document.getElementById('roleDot').className = `role-dot ${u.role}`;
  const loggedIn = u.role !== 'guest';
  document.getElementById('authBtn').classList.toggle('hidden', loggedIn);
  document.getElementById('logoutBtn').classList.toggle('hidden', !loggedIn);
  document.getElementById('openUploadBtn').classList.toggle('hidden', !loggedIn);
  document.getElementById('navAdminBtn').classList.toggle('hidden', u.role !== 'admin');
}

function renderCategories() {
  document.getElementById('categoryChips').innerHTML = categories.map((c) =>
    `<button class="chip ${c === state.category ? 'active' : ''}" onclick="pickCategory('${c}')">${c}</button>`
  ).join('');
}
window.pickCategory = (c) => { state.category = c; renderCategories(); loadVideos(); };

async function loadMe() {
  const data = await api('/api/auth/me');
  state.user = data.user;
  updateUserUI();
}

async function loadVideos() {
  const q = document.getElementById('searchInput').value.trim();
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (state.category !== 'Все') params.set('category', state.category);
  const { videos } = await api(`/api/videos?${params}`);
  const grid = document.getElementById('videoGrid');
  if (!videos.length) {
    grid.innerHTML = '<p class="muted">Видеоролики не найдены.</p>';
    return;
  }
  grid.innerHTML = videos.map((v) => `
    <article class="video-card" onclick="watchVideo(${v.id})">
      <div class="thumb theme-${esc(v.demo_theme || 'ocean')}">
        ${v.restriction_type !== 'none' ? `<span class="r-pill badge ${v.restriction_type}">${restrictionLabels[v.restriction_type]}</span>` : ''}
        <div class="play-circle">▶</div>
        <span class="dur">${v.has_file ? 'MP4' : fmtDur(v.duration_sec)}</span>
      </div>
      <div class="card-info">
        <div class="card-title">${esc(v.title)}</div>
        <div class="card-meta">
          <span>${esc(v.author_name)} • ${esc(v.category)}</span>
          <span>👍 ${v.likes} • 💬 ${v.comments_count}</span>
        </div>
      </div>
    </article>
  `).join('');
}

window.watchVideo = async (id) => {
  try {
    const { video, comments } = await api(`/api/videos/${id}`);
    state.currentVideo = video;
    document.getElementById('wTitle').textContent = video.title;
    document.getElementById('wMeta').textContent = `${video.author_name} • ${video.category} • ${video.views} просм.`;
    document.getElementById('wDesc').textContent = video.description || 'Без описания.';

    const banner = document.getElementById('wRestrictionBanner');
    if (video.restriction_type !== 'none') {
      banner.className = 'restriction-banner' + (video.restriction_type === 'blocked' ? ' blocked' : '');
      banner.textContent = `${restrictionLabels[video.restriction_type]}${video.restriction_reason ? ' — ' + video.restriction_reason : ''}`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }

    const wrap = document.getElementById('wPlayerWrap');
    clearInterval(state.demoTimer);
    if (video.has_file) {
      wrap.innerHTML = `<video controls autoplay src="/api/videos/${video.id}/stream"></video>`;
    } else {
      let pct = 0, playing = false;
      wrap.innerHTML = `
        <div class="demo-player theme-${esc(video.demo_theme || 'ocean')}">
          <button class="demo-play-btn" id="demoPlayBtn">▶</button>
          <div><strong>${esc(video.title)}</strong><div class="muted sm">Демо-плеер (загрузите свой .mp4/.webm для потокового воспроизведения)</div></div>
          <div class="demo-progress"><div id="demoBar"></div></div>
        </div>`;
      document.getElementById('demoPlayBtn').onclick = (e) => {
        playing = !playing;
        e.target.textContent = playing ? '⏸' : '▶';
        clearInterval(state.demoTimer);
        if (playing) {
          state.demoTimer = setInterval(() => {
            pct = (pct + 2) % 102;
            const bar = document.getElementById('demoBar');
            if (bar) bar.style.width = `${Math.min(100, pct)}%`;
          }, 220);
        }
      };
    }

    updateReactionButtons(video);
    const canDel = state.user.role === 'admin' || state.user.id === video.author_id;
    document.getElementById('deleteVideoBtn').classList.toggle('hidden', !canDel);

    renderComments(comments, video);
    openModal('watchModal');
  } catch (err) {
    toast(err.message, true);
  }
};

function updateReactionButtons(v) {
  document.getElementById('likeCount').textContent = v.likes;
  document.getElementById('dislikeCount').textContent = v.dislikes;
  document.getElementById('likeBtn').classList.toggle('active', v.my_reaction === 1);
  document.getElementById('dislikeBtn').classList.toggle('active', v.my_reaction === -1);
}

function renderComments(comments, video) {
  document.getElementById('wCommentsCount').textContent = comments.length;
  const form = document.getElementById('commentForm');
  const notice = document.getElementById('commentNotice');
  if (state.user.role === 'guest') {
    form.classList.add('hidden');
    notice.textContent = 'Войдите в аккаунт, чтобы оставлять комментарии.';
    notice.classList.remove('hidden');
  } else if (video.restriction_type === 'comments_disabled' && state.user.role !== 'admin') {
    form.classList.add('hidden');
    notice.textContent = 'Комментарии отключены администратором.';
    notice.classList.remove('hidden');
  } else {
    form.classList.remove('hidden');
    notice.classList.add('hidden');
  }
  document.getElementById('commentsList').innerHTML = comments.length
    ? comments.map((c) => {
        const canDel = state.user.role === 'admin' || state.user.id === c.user_id;
        return `<div class="comment-item">
          <div>
            <div class="comment-author">${esc(c.author_name)} <span class="muted sm">${esc(c.created_at)}</span></div>
            <div class="comment-text">${esc(c.text)}</div>
          </div>
          ${canDel ? `<button class="btn danger sm" onclick="deleteComment(${c.id})">Удал.</button>` : ''}
        </div>`;
      }).join('')
    : '<p class="muted sm">Комментариев пока нет. Станьте первым!</p>';
}

window.deleteComment = async (cid) => {
  try {
    await api(`/api/comments/${cid}`, { method: 'DELETE' });
    toast('Комментарий удалён');
    watchVideo(state.currentVideo.id);
  } catch (err) { toast(err.message, true); }
};

async function react(value) {
  if (!state.currentVideo) return;
  try {
    const { video } = await api(`/api/videos/${state.currentVideo.id}/reaction`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value }),
    });
    state.currentVideo = video;
    updateReactionButtons(video);
    loadVideos();
  } catch (err) { toast(err.message, true); }
}

document.getElementById('likeBtn').onclick = () => react(1);
document.getElementById('dislikeBtn').onclick = () => react(-1);

document.getElementById('deleteVideoBtn').onclick = async () => {
  if (!state.currentVideo || !confirm('Удалить этот видеоролик?')) return;
  try {
    await api(`/api/videos/${state.currentVideo.id}`, { method: 'DELETE' });
    toast('Видео удалено');
    closeModal('watchModal');
    loadVideos();
    if (!document.getElementById('adminView').classList.contains('hidden')) loadAdmin();
  } catch (err) { toast(err.message, true); }
};

document.getElementById('commentForm').onsubmit = async (e) => {
  e.preventDefault();
  const input = document.getElementById('commentInput');
  const text = input.value.trim();
  if (!text) return;
  try {
    await api(`/api/videos/${state.currentVideo.id}/comments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
    });
    input.value = '';
    toast('Комментарий добавлен');
    watchVideo(state.currentVideo.id);
    loadVideos();
  } catch (err) { toast(err.message, true); }
};

// Auth modal
document.getElementById('authBtn').onclick = () => openModal('authModal');
document.querySelectorAll('[data-auth]').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('[data-auth]').forEach((b) => b.classList.toggle('active', b === btn));
    document.getElementById('loginForm').classList.toggle('hidden', btn.dataset.auth !== 'login');
    document.getElementById('registerForm').classList.toggle('hidden', btn.dataset.auth !== 'register');
  };
});
window.fillLogin = (email, password) => {
  const f = document.getElementById('loginForm');
  f.email.value = email;
  f.password.value = password;
};
document.getElementById('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const { user } = await api('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(fd)),
    });
    state.user = user;
    updateUserUI();
    closeModal('authModal');
    toast(`Добро пожаловать, ${user.username}!`);
    loadVideos();
  } catch (err) { toast(err.message, true); }
};
document.getElementById('registerForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const { user } = await api('/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(fd)),
    });
    state.user = user;
    updateUserUI();
    closeModal('authModal');
    toast('Аккаунт создан! Вы вошли в систему.');
    loadVideos();
  } catch (err) { toast(err.message, true); }
};
document.getElementById('logoutBtn').onclick = async () => {
  await api('/api/auth/logout', { method: 'POST' });
  state.user = { role: 'guest', username: 'Гость' };
  updateUserUI();
  showFeed();
  loadVideos();
  toast('Вы вышли из аккаунта');
};

// Upload
document.getElementById('openUploadBtn').onclick = () => openModal('uploadModal');
document.getElementById('uploadForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const title = String(fd.get('title') || '').trim();
  const description = String(fd.get('description') || '').trim();
  const category = String(fd.get('category') || 'Разное');
  const file = document.getElementById('videoFileInput').files[0];
  const btn = document.getElementById('uploadSubmitBtn');
  btn.disabled = true; btn.textContent = 'Загрузка...';
  try {
    if (file) {
      await api('/api/videos/upload', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-Video-Title': encodeURIComponent(title),
          'X-Video-Description': encodeURIComponent(description),
          'X-Video-Category': encodeURIComponent(category),
          'X-Video-Filename': encodeURIComponent(file.name),
        },
        body: file,
      });
    } else {
      await api(`/api/videos/upload?demo=1&title=${encodeURIComponent(title)}&description=${encodeURIComponent(description)}&category=${encodeURIComponent(category)}`, { method: 'POST' });
    }
    e.target.reset();
    closeModal('uploadModal');
    toast('Видеоролик успешно опубликован!');
    loadVideos();
  } catch (err) {
    toast(err.message, true);
  } finally {
    btn.disabled = false; btn.textContent = 'Опубликовать видео';
  }
};

// Admin panel
function showFeed() {
  document.getElementById('feedView').classList.remove('hidden');
  document.getElementById('adminView').classList.add('hidden');
}
async function loadAdmin() {
  try {
    const { stats, videos } = await api('/api/admin/videos');
    document.getElementById('feedView').classList.add('hidden');
    document.getElementById('adminView').classList.remove('hidden');
    document.getElementById('adminStats').innerHTML = `
      <div class="kpi"><span>Всего видео</span><strong>${stats.total_videos}</strong></div>
      <div class="kpi"><span>С ограничениями</span><strong>${stats.restricted_videos}</strong></div>
      <div class="kpi"><span>Заблокировано</span><strong>${stats.blocked_videos}</strong></div>
      <div class="kpi"><span>Пользователей</span><strong>${stats.total_users}</strong></div>
      <div class="kpi"><span>Комментариев</span><strong>${stats.total_comments}</strong></div>
    `;
    document.querySelector('#adminTable tbody').innerHTML = videos.map((v) => `
      <tr>
        <td>${v.id}</td>
        <td><strong>${esc(v.title)}</strong><div class="muted sm">${esc(v.category)} • ${v.has_file ? 'Загружен файл' : 'Демо'}</div></td>
        <td>${esc(v.author_name)}<div class="muted sm">${esc(v.author_email)}</div></td>
        <td>${v.views} просм.<div class="muted sm">👍 ${v.likes} / 👎 ${v.dislikes}</div></td>
        <td>${v.comments_count}</td>
        <td>
          <span class="badge ${v.restriction_type}">${restrictionLabels[v.restriction_type]}</span>
          ${v.restriction_reason ? `<div class="muted sm" style="margin-top:4px">${esc(v.restriction_reason)}</div>` : ''}
        </td>
        <td>
          <button class="btn sm" onclick='openRestrictModal(${JSON.stringify({ id: v.id, title: v.title, restriction_type: v.restriction_type, restriction_reason: v.restriction_reason })})'>Ограничить</button>
          <button class="btn sm ghost" onclick="watchVideo(${v.id})">Открыть</button>
        </td>
      </tr>
    `).join('');
  } catch (err) { toast(err.message, true); }
}

window.openRestrictModal = (v) => {
  const f = document.getElementById('restrictForm');
  f.video_id.value = v.id;
  f.restriction_type.value = v.restriction_type;
  f.restriction_reason.value = v.restriction_reason || '';
  document.getElementById('restrictVideoTitle').textContent = `Видео: «${v.title}»`;
  openModal('restrictModal');
};
document.getElementById('restrictForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const id = fd.get('video_id');
  try {
    await api(`/api/admin/videos/${id}/restriction`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        restriction_type: fd.get('restriction_type'),
        restriction_reason: fd.get('restriction_reason'),
      }),
    });
    toast('Ограничение сохранено');
    closeModal('restrictModal');
    loadAdmin();
    loadVideos();
  } catch (err) { toast(err.message, true); }
};

document.getElementById('navAdminBtn').onclick = loadAdmin;
document.getElementById('backToFeedBtn').onclick = showFeed;
document.getElementById('logoBtn').onclick = () => { showFeed(); loadVideos(); };
document.getElementById('searchBtn').onclick = loadVideos;
document.getElementById('searchInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadVideos(); });

// Boot
(async () => {
  renderCategories();
  await loadMe();
  await loadVideos();
})();
