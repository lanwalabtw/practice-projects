import React, { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, INITIAL_HABITS, INITIAL_TASKS, WEEK_DAYS } from './data/seed.js';
import { IconCheck, IconHabits, IconHome, IconPlus, IconStats, IconTasks, IconTrash } from './components/Icons.jsx';

const STORAGE_KEY = 'daypulse_state_v1';
const PRIORITY_LABEL = { high: 'Высокий', medium: 'Средний', low: 'Низкий' };

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.tasks) && Array.isArray(saved.habits)) return saved;
  } catch {}
  return { tasks: INITIAL_TASKS, habits: INITIAL_HABITS, theme: 'light' };
}

function ProgressRing({ percent }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const offset = c - (c * Math.max(0, Math.min(100, percent))) / 100;
  return (
    <div className="ring-wrap">
      <svg width="88" height="88" viewBox="0 0 88 88">
        <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="8" />
        <circle
          cx="44" cy="44" r={r} fill="none" stroke="#ffffff" strokeWidth="8"
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset}
          transform="rotate(-90 44 44)"
          style={{ transition: 'stroke-dashoffset 0.45s ease' }}
        />
      </svg>
      <div className="ring-text">{percent}%</div>
    </div>
  );
}

export default function App() {
  const initial = useMemo(loadState, []);
  const [tasks, setTasks] = useState(initial.tasks);
  const [habits, setHabits] = useState(initial.habits);
  const [theme, setTheme] = useState(initial.theme || 'light');
  const [tab, setTab] = useState('home');
  const [fullscreen, setFullscreen] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | done
  const [catFilter, setCatFilter] = useState('Все');

  // Bottom sheets
  const [sheet, setSheet] = useState(null); // 'task' | 'habit' | null
  const [taskDraft, setTaskDraft] = useState({ title: '', category: 'Учёба', priority: 'medium', time: '14:00', note: '' });
  const [habitDraft, setHabitDraft] = useState({ title: '', icon: '✨' });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ tasks, habits, theme }));
    } catch {}
  }, [tasks, habits, theme]);

  const doneCount = tasks.filter((t) => t.done).length;
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const maxStreak = habits.reduce((m, h) => Math.max(m, h.streak), 0);

  const filteredTasks = tasks.filter((t) => {
    if (statusFilter === 'active' && t.done) return false;
    if (statusFilter === 'done' && !t.done) return false;
    if (catFilter !== 'Все' && t.category !== catFilter) return false;
    if (search.trim() && !`${t.title} ${t.note} ${t.category}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const weekActivity = WEEK_DAYS.map((day, idx) => {
    const done = habits.filter((h) => h.week[idx]).length;
    const pct = habits.length ? Math.round((done / habits.length) * 100) : 0;
    return { day, done, pct };
  });

  function toggleTask(id) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }

  function deleteTask(id) {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }

  function submitTask(e) {
    e.preventDefault();
    if (!taskDraft.title.trim()) return;
    setTasks((prev) => [
      { id: 't' + Date.now(), ...taskDraft, title: taskDraft.title.trim(), note: taskDraft.note.trim(), done: false },
      ...prev,
    ]);
    setTaskDraft({ title: '', category: 'Учёба', priority: 'medium', time: '14:00', note: '' });
    setSheet(null);
    setTab('tasks');
  }

  function toggleHabitDay(id, dayIdx) {
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const week = h.week.map((v, i) => (i === dayIdx ? !v : v));
        const streak = week.filter(Boolean).length;
        return { ...h, week, streak };
      })
    );
  }

  function submitHabit(e) {
    e.preventDefault();
    if (!habitDraft.title.trim()) return;
    setHabits((prev) => [
      ...prev,
      { id: 'h' + Date.now(), title: habitDraft.title.trim(), icon: habitDraft.icon || '✨', streak: 0, week: [false, false, false, false, false, false, false] },
    ]);
    setHabitDraft({ title: '', icon: '✨' });
    setSheet(null);
  }

  function deleteHabit(id) {
    setHabits((prev) => prev.filter((h) => h.id !== id));
  }

  function resetDemo() {
    setTasks(INITIAL_TASKS);
    setHabits(INITIAL_HABITS);
  }

  const nowTime = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className={`viewport ${fullscreen ? 'fullscreen' : ''}`}>
      <button className="frame-toggle" onClick={() => setFullscreen((f) => !f)}>
        {fullscreen ? '📱 Показать рамку смартфона' : '⤢ Полный экран'}
      </button>

      <div className="phone" data-theme={theme}>
        <div className="status-bar">
          <span>{nowTime}</span>
          <div className="notch" />
          <span>5G 100%</span>
        </div>

        <div className="screen-scroll">
          {/* ============ HOME ============ */}
          {tab === 'home' && (
            <>
              <header className="app-head">
                <div>
                  <div className="sub">Привет! Сегодня отличное время</div>
                  <h1>DayPulse</h1>
                </div>
                <button className="icon-pill" onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))} title="Сменить тему">
                  {theme === 'light' ? '🌙' : '☀️'}
                </button>
              </header>

              <section className="hero-card">
                <div>
                  <h2>Прогресс дня</h2>
                  <p>Выполнено {doneCount} из {tasks.length} задач. Продолжай в том же духе!</p>
                  <button className="hero-btn" onClick={() => setTab('tasks')}>Открыть задачи →</button>
                </div>
                <ProgressRing percent={percent} />
              </section>

              <div className="kpi-row">
                <div className="kpi"><strong>{doneCount}</strong><span>Готово</span></div>
                <div className="kpi"><strong>{tasks.length - doneCount}</strong><span>Осталось</span></div>
                <div className="kpi"><strong>🔥 {maxStreak}</strong><span>Лучший стрик</span></div>
              </div>

              <div className="sec-head">
                <h3>Приоритет на сегодня</h3>
                <button className="link-btn" onClick={() => setTab('tasks')}>Все</button>
              </div>

              <div className="list">
                {tasks.slice(0, 3).map((t) => (
                  <article key={t.id} className={`task-card ${t.done ? 'done' : ''}`}>
                    <button className={`check-btn ${t.done ? 'checked' : ''}`} onClick={() => toggleTask(t.id)}>
                      {t.done && <IconCheck />}
                    </button>
                    <div className="task-main">
                      <div className="task-title">{t.title}</div>
                      <div className="task-meta">
                        <span className="pill">{t.category}</span>
                        <span className={`pill ${t.priority}`}>{PRIORITY_LABEL[t.priority]}</span>
                        <span className="sub">⏰ {t.time}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              <div className="sec-head">
                <h3>Привычки дня</h3>
                <button className="link-btn" onClick={() => setTab('habits')}>Трекер</button>
              </div>

              <div className="list">
                {habits.slice(0, 2).map((h) => (
                  <div key={h.id} className="habit-card">
                    <div className="habit-top">
                      <div className="habit-info">
                        <div className="habit-emoji">{h.icon}</div>
                        <div>
                          <div className="habit-title">{h.title}</div>
                          <div className="streak">🔥 Серия: {h.streak} дн.</div>
                        </div>
                      </div>
                      <button
                        className={`check-btn ${h.week[6] ? 'checked' : ''}`}
                        onClick={() => toggleHabitDay(h.id, 6)}
                        title="Отметить сегодня"
                      >
                        {h.week[6] && <IconCheck />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ============ TASKS ============ */}
          {tab === 'tasks' && (
            <>
              <header className="app-head">
                <div>
                  <h1>Мои задачи</h1>
                  <div className="sub">{filteredTasks.length} показано из {tasks.length}</div>
                </div>
                <button className="btn-sm" onClick={() => setSheet('task')}>+ Новая</button>
              </header>

              <input
                className="search-input"
                placeholder="Поиск по задачам..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <div className="chip-row">
                {[['all', 'Все'], ['active', 'Активные'], ['done', 'Готово']].map(([k, lbl]) => (
                  <button key={k} className={`chip ${statusFilter === k ? 'active' : ''}`} onClick={() => setStatusFilter(k)}>
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="chip-row">
                {['Все', ...CATEGORIES].map((cat) => (
                  <button key={cat} className={`chip ${catFilter === cat ? 'active' : ''}`} onClick={() => setCatFilter(cat)}>
                    {cat}
                  </button>
                ))}
              </div>

              <div className="list">
                {filteredTasks.length ? filteredTasks.map((t) => (
                  <article key={t.id} className={`task-card ${t.done ? 'done' : ''}`}>
                    <button className={`check-btn ${t.done ? 'checked' : ''}`} onClick={() => toggleTask(t.id)}>
                      {t.done && <IconCheck />}
                    </button>
                    <div className="task-main">
                      <div className="task-title">{t.title}</div>
                      {t.note && <div className="task-note">{t.note}</div>}
                      <div className="task-meta">
                        <span className="pill">{t.category}</span>
                        <span className={`pill ${t.priority}`}>{PRIORITY_LABEL[t.priority]}</span>
                        <span className="sub">⏰ {t.time}</span>
                      </div>
                    </div>
                    <button className="del-btn" onClick={() => deleteTask(t.id)} title="Удалить">
                      <IconTrash />
                    </button>
                  </article>
                )) : <div className="empty">По выбранному фильтру задач нет.</div>}
              </div>
            </>
          )}

          {/* ============ HABITS ============ */}
          {tab === 'habits' && (
            <>
              <header className="app-head">
                <div>
                  <h1>Привычки</h1>
                  <div className="sub">Отмечайте выполнение по дням недели</div>
                </div>
                <button className="btn-sm" onClick={() => setSheet('habit')}>+ Добавить</button>
              </header>

              <div className="list">
                {habits.map((h) => (
                  <div key={h.id} className="habit-card">
                    <div className="habit-top">
                      <div className="habit-info">
                        <div className="habit-emoji">{h.icon}</div>
                        <div>
                          <div className="habit-title">{h.title}</div>
                          <div className="streak">🔥 Серия: {h.streak} / 7</div>
                        </div>
                      </div>
                      <button className="del-btn" onClick={() => deleteHabit(h.id)} title="Удалить привычку">
                        <IconTrash />
                      </button>
                    </div>
                    <div className="week-grid">
                      {WEEK_DAYS.map((day, idx) => (
                        <button
                          key={day}
                          className={`day-btn ${h.week[idx] ? 'on' : ''}`}
                          onClick={() => toggleHabitDay(h.id, idx)}
                        >
                          <span>{day}</span>
                          <span>{h.week[idx] ? '✓' : '·'}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ============ STATS & SETTINGS ============ */}
          {tab === 'stats' && (
            <>
              <header className="app-head">
                <div>
                  <h1>Прогресс</h1>
                  <div className="sub">Аналитика активности и настройки</div>
                </div>
              </header>

              <div className="card">
                <h3>Активность привычек за неделю</h3>
                <div className="bar-chart">
                  {weekActivity.map((item) => (
                    <div key={item.day} className="bar-col">
                      <div className="bar-track">
                        <div className="bar-fill" style={{ height: `${item.pct}%` }} />
                      </div>
                      <span className="bar-lbl">{item.day}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <h3>Выполнение по категориям</h3>
                <div className="cat-progress">
                  {CATEGORIES.map((cat) => {
                    const list = tasks.filter((t) => t.category === cat);
                    const done = list.filter((t) => t.done).length;
                    const p = list.length ? Math.round((done / list.length) * 100) : 0;
                    return (
                      <div key={cat} className="cp-row">
                        <div className="cp-head"><span>{cat}</span><span>{done}/{list.length} ({p}%)</span></div>
                        <div className="cp-track"><div className="cp-fill" style={{ width: `${p}%` }} /></div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <h3>Достижения</h3>
                <div className="badges-grid">
                  <div className={`ach ${doneCount >= 1 ? 'unlocked' : ''}`}><span>🎯</span>Первый шаг</div>
                  <div className={`ach ${maxStreak >= 5 ? 'unlocked' : ''}`}><span>🔥</span>Серия 5+</div>
                  <div className={`ach ${percent === 100 && tasks.length > 0 ? 'unlocked' : ''}`}><span>🏆</span>100% дня</div>
                </div>
              </div>

              <div className="card">
                <h3>Настройки приложения</h3>
                <div className="setting-row">
                  <span>Тема оформления</span>
                  <button className="btn-sm" onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>
                    {theme === 'light' ? '🌙 Тёмная' : '☀️ Светлая'}
                  </button>
                </div>
                <div className="setting-row">
                  <span>Данные (localStorage)</span>
                  <button className="btn-sm danger" onClick={resetDemo}>Сбросить демо</button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* FAB */}
        <button
          className="fab"
          onClick={() => setSheet(tab === 'habits' ? 'habit' : 'task')}
          aria-label="Добавить запись"
        >
          <IconPlus />
        </button>

        {/* Bottom Navigation */}
        <nav className="tab-bar" aria-label="Нижняя навигация">
          <button className={`tab-btn ${tab === 'home' ? 'active' : ''}`} onClick={() => setTab('home')}>
            <IconHome /><span>Главная</span>
          </button>
          <button className={`tab-btn ${tab === 'tasks' ? 'active' : ''}`} onClick={() => setTab('tasks')}>
            <IconTasks /><span>Задачи</span>
          </button>
          <button className={`tab-btn ${tab === 'habits' ? 'active' : ''}`} onClick={() => setTab('habits')}>
            <IconHabits /><span>Привычки</span>
          </button>
          <button className={`tab-btn ${tab === 'stats' ? 'active' : ''}`} onClick={() => setTab('stats')}>
            <IconStats /><span>Прогресс</span>
          </button>
        </nav>

        {/* Bottom Sheets */}
        {sheet === 'task' && (
          <div className="sheet-backdrop" onClick={() => setSheet(null)}>
            <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={submitTask}>
              <div className="sheet-grab" />
              <h3>Новая задача</h3>
              <input
                autoFocus required placeholder="Что нужно сделать?"
                value={taskDraft.title}
                onChange={(e) => setTaskDraft({ ...taskDraft, title: e.target.value })}
              />
              <div className="sheet-row">
                <select value={taskDraft.category} onChange={(e) => setTaskDraft({ ...taskDraft, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <select value={taskDraft.priority} onChange={(e) => setTaskDraft({ ...taskDraft, priority: e.target.value })}>
                  <option value="high">Высокий</option>
                  <option value="medium">Средний</option>
                  <option value="low">Низкий</option>
                </select>
              </div>
              <input
                type="time" value={taskDraft.time}
                onChange={(e) => setTaskDraft({ ...taskDraft, time: e.target.value })}
              />
              <textarea
                rows="2" placeholder="Заметка (необязательно)"
                value={taskDraft.note}
                onChange={(e) => setTaskDraft({ ...taskDraft, note: e.target.value })}
              />
              <button className="primary-btn" type="submit">Добавить задачу</button>
            </form>
          </div>
        )}

        {sheet === 'habit' && (
          <div className="sheet-backdrop" onClick={() => setSheet(null)}>
            <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={submitHabit}>
              <div className="sheet-grab" />
              <h3>Новая привычка</h3>
              <input
                autoFocus required placeholder="Например: Медитация 10 минут"
                value={habitDraft.title}
                onChange={(e) => setHabitDraft({ ...habitDraft, title: e.target.value })}
              />
              <div className="chip-row">
                {['✨', '💧', '🏃', '📚', '💻', '🧘', '🌿', '🍎'].map((em) => (
                  <button
                    key={em} type="button"
                    className={`chip ${habitDraft.icon === em ? 'active' : ''}`}
                    onClick={() => setHabitDraft({ ...habitDraft, icon: em })}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <button className="primary-btn" type="submit">Сохранить привычку</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
