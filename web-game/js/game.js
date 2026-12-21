(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI refs
  const scoreVal = document.getElementById('scoreVal');
  const bestVal = document.getElementById('bestVal');
  const comboVal = document.getElementById('comboVal');
  const waveVal = document.getElementById('waveVal');
  const hpBar = document.getElementById('hpBar');
  const powerBadges = document.getElementById('powerBadges');
  const waveBanner = document.getElementById('waveBanner');
  const waveBannerText = document.getElementById('waveBannerText');
  const bossBar = document.getElementById('bossBar');
  const bossLabel = document.getElementById('bossLabel');
  const bossFill = document.getElementById('bossFill');

  const startOverlay = document.getElementById('startOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');

  const autoFireBtn = document.getElementById('autoFireBtn');
  const soundBtn = document.getElementById('soundBtn');
  const pauseBtn = document.getElementById('pauseBtn');

  const STORAGE_KEY = 'neon_orbit_scores_v1';
  let W = 800, H = 600, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || (window.innerHeight - 60);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // Leaderboard helpers
  function loadScores() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
  }
  function saveScore(score, wave) {
    const list = loadScores();
    list.push({ score, wave, date: new Date().toLocaleDateString('ru-RU') });
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, 5);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed)); } catch {}
    return trimmed;
  }
  function renderBoards() {
    const list = loadScores();
    const best = list[0]?.score || 0;
    bestVal.textContent = best;
    const html = list.length
      ? list.map((it, i) => `<li><span>#${i + 1} • Волна ${it.wave} (${it.date})</span><strong>${it.score}</strong></li>`).join('')
      : '<li><span>Пока нет рекордов — будь первым!</span><strong>—</strong></li>';
    document.getElementById('startBoard').innerHTML = html;
    document.getElementById('goBoard').innerHTML = html;
  }
  renderBoards();

  // Input state
  const keys = {};
  let pointerActive = false;
  let pointerX = 0, pointerY = 0;
  let autoFire = true;
  autoFireBtn.classList.add('on');

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    if ((e.code === 'KeyP' || e.code === 'Escape') && (state.mode === 'playing' || state.mode === 'paused')) togglePause();
    if (e.code === 'KeyM') toggleSound();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  canvas.addEventListener('pointerdown', (e) => {
    window.sfx.unlock();
    pointerActive = true;
    const r = canvas.getBoundingClientRect();
    pointerX = e.clientX - r.left;
    pointerY = e.clientY - r.top;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointerActive) return;
    const r = canvas.getBoundingClientRect();
    pointerX = e.clientX - r.left;
    pointerY = e.clientY - r.top;
  });
  window.addEventListener('pointerup', () => { pointerActive = false; });

  function toggleSound() {
    const m = window.sfx.toggle();
    soundBtn.textContent = m ? '🔇' : '🔊';
  }
  soundBtn.onclick = () => { window.sfx.unlock(); toggleSound(); };
  autoFireBtn.onclick = () => { autoFire = !autoFire; autoFireBtn.classList.toggle('on', autoFire); };
  pauseBtn.onclick = () => { if (state.mode === 'playing' || state.mode === 'paused') togglePause(); };

  // Starfield
  const stars = Array.from({ length: 110 }, (_, i) => ({
    x: Math.random() * W,
    y: Math.random() * H,
    s: (i % 3) * 0.65 + 0.6,
    sp: (i % 3) * 28 + 18,
    alpha: 0.25 + Math.random() * 0.65,
  }));

  // Game state
  const state = {
    mode: 'menu', // menu | playing | paused | gameover
    score: 0,
    kills: 0,
    wave: 1,
    combo: 1,
    maxCombo: 1,
    comboTimer: 0,
    waveTimer: 0,
    enemiesToSpawn: 0,
    spawnCooldown: 0,
    shake: 0,
    player: null,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    particles: [],
    powerups: [],
    popups: [],
    boss: null,
  };

  function makePlayer() {
    return {
      x: W / 2, y: H - 90, vx: 0, vy: 0,
      r: 16, hp: 5, maxHp: 5,
      invuln: 0, fireCd: 0,
      spread: 0, rapid: 0, shield: 0, slow: 0,
    };
  }

  function showWaveBanner(text) {
    waveBannerText.textContent = text;
    waveBanner.classList.remove('hidden');
    waveBanner.style.animation = 'none';
    waveBanner.offsetHeight; // reflow
    waveBanner.style.animation = '';
    setTimeout(() => waveBanner.classList.add('hidden'), 1850);
  }

  function startWave(num) {
    state.wave = num;
    waveVal.textContent = num;
    window.sfx.waveUp();
    if (num % 5 === 0) {
      showWaveBanner(`БОСС • ВОЛНА ${num}`);
      spawnBoss(num);
      state.enemiesToSpawn = 0;
    } else {
      showWaveBanner(`ВОЛНА ${num}`);
      state.enemiesToSpawn = 6 + num * 3;
      state.spawnCooldown = 0.6;
    }
  }

  function spawnBoss(waveNum) {
    const maxHp = 85 + waveNum * 38;
    state.boss = {
      x: W / 2, y: -70, targetY: 105, r: 46,
      hp: maxHp, maxHp,
      vx: 110, fireCd: 1.0, phase: 0, flash: 0,
    };
    bossLabel.textContent = `КРЕЙСЕР «ОРБИТА-${waveNum / 5}»`;
    bossBar.classList.remove('hidden');
    bossFill.style.width = '100%';
  }

  function spawnEnemy() {
    const roll = Math.random();
    let type = 'scout';
    if (state.wave >= 2 && roll > 0.58) type = 'zigzag';
    if (state.wave >= 3 && roll > 0.80) type = 'heavy';
    if (roll < 0.16) type = 'asteroid';

    const cfg = {
      scout: { r: 15, hp: 1 + Math.floor(state.wave / 4), vy: 115 + state.wave * 9, pts: 100, color: '#f43f8e' },
      zigzag: { r: 17, hp: 2 + Math.floor(state.wave / 4), vy: 105 + state.wave * 8, pts: 160, color: '#a855f7' },
      heavy: { r: 24, hp: 5 + Math.floor(state.wave / 2), vy: 62 + state.wave * 4, pts: 300, color: '#fb923c' },
      asteroid: { r: 20 + Math.random() * 10, hp: 3, vy: 85 + Math.random() * 45, pts: 120, color: '#94a3b8' },
    }[type];

    state.enemies.push({
      type,
      x: 40 + Math.random() * Math.max(40, W - 80),
      y: -40,
      baseX: 0,
      age: Math.random() * 6,
      r: cfg.r,
      hp: cfg.hp,
      maxHp: cfg.hp,
      vy: cfg.vy,
      pts: cfg.pts,
      color: cfg.color,
      fireCd: 1.0 + Math.random() * 1.4,
      flash: 0,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 2.5,
    });
    state.enemies[state.enemies.length - 1].baseX = state.enemies[state.enemies.length - 1].x;
  }

  function spawnPowerup(x, y) {
    const types = [
      { kind: 'spread', label: 'ТРОЙНОЙ', color: '#22d3ee' },
      { kind: 'rapid', label: 'УСКОР.', color: '#fbbf24' },
      { kind: 'shield', label: 'ЩИТ', color: '#34d399' },
      { kind: 'heal', label: '+БРОНЯ', color: '#f43f8e' },
      { kind: 'slow', label: 'ЗАМЕДЛ.', color: '#a78bfa' },
    ];
    const p = types[Math.floor(Math.random() * types.length)];
    state.powerups.push({ x, y, vy: 95, r: 14, ...p, age: 0 });
  }

  function burst(x, y, color, count = 16, speed = 170) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * speed;
      state.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.35, maxLife: 0.7,
        size: 2 + Math.random() * 3.5, color,
      });
    }
  }

  function popup(x, y, text, color = '#fff') {
    state.popups.push({ x, y, text, color, life: 0.8 });
  }

  function addScore(base, x, y) {
    const pts = Math.round(base * state.combo);
    state.score += pts;
    state.combo = Math.min(12, state.combo + 1);
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.comboTimer = 2.8;
    scoreVal.textContent = state.score;
    comboVal.textContent = `x${state.combo}`;
    popup(x, y, `+${pts}`, state.combo >= 4 ? '#fbbf24' : '#7dd3fc');
  }

  function updateHud() {
    const p = state.player;
    hpBar.innerHTML = Array.from({ length: p.maxHp }, (_, i) =>
      `<span class="heart ${i < p.hp ? '' : 'lost'}">♥</span>`
    ).join('');
    const badges = [];
    if (p.spread > 0) badges.push(`<span class="p-badge" style="color:#22d3ee">3X ${p.spread.toFixed(0)}с</span>`);
    if (p.rapid > 0) badges.push(`<span class="p-badge" style="color:#fbbf24">⚡ ${p.rapid.toFixed(0)}с</span>`);
    if (p.shield > 0) badges.push(`<span class="p-badge" style="color:#34d399">🛡 ${p.shield.toFixed(0)}с</span>`);
    if (p.slow > 0) badges.push(`<span class="p-badge" style="color:#a78bfa">⏳ ${p.slow.toFixed(0)}с</span>`);
    powerBadges.innerHTML = badges.join('');
  }

  function startGame() {
    window.sfx.unlock();
    state.mode = 'playing';
    state.score = 0;
    state.kills = 0;
    state.combo = 1;
    state.maxCombo = 1;
    state.comboTimer = 0;
    state.shake = 0;
    state.player = makePlayer();
    state.bullets = [];
    state.enemyBullets = [];
    state.enemies = [];
    state.particles = [];
    state.powerups = [];
    state.popups = [];
    state.boss = null;
    scoreVal.textContent = '0';
    comboVal.textContent = 'x1';
    bossBar.classList.add('hidden');
    startOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    updateHud();
    startWave(1);
  }

  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      pauseOverlay.classList.remove('hidden');
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      pauseOverlay.classList.add('hidden');
    }
  }

  function gameOver() {
    state.mode = 'gameover';
    window.sfx.explode(true);
    saveScore(state.score, state.wave);
    renderBoards();
    document.getElementById('goScore').textContent = state.score;
    document.getElementById('goWave').textContent = state.wave;
    document.getElementById('goKills').textContent = state.kills;
    document.getElementById('goCombo').textContent = `x${state.maxCombo}`;
    bossBar.classList.add('hidden');
    gameOverOverlay.classList.remove('hidden');
  }

  document.getElementById('startBtn').onclick = startGame;
  document.getElementById('retryBtn').onclick = startGame;
  document.getElementById('resumeBtn').onclick = togglePause;
  document.getElementById('restartFromPauseBtn').onclick = startGame;

  function damagePlayer() {
    const p = state.player;
    if (p.invuln > 0) return;
    if (p.shield > 0) {
      p.shield = 0;
      p.invuln = 0.8;
      burst(p.x, p.y, '#34d399', 22, 200);
      popup(p.x, p.y - 20, 'ЩИТ ПОГЛОТИЛ УДАР', '#34d399');
      window.sfx.enemyHit();
      return;
    }
    p.hp -= 1;
    p.invuln = 1.3;
    state.combo = 1;
    comboVal.textContent = 'x1';
    state.shake = 12;
    burst(p.x, p.y, '#f43f8e', 24, 210);
    window.sfx.playerHit();
    updateHud();
    if (p.hp <= 0) gameOver();
  }

  // Update loop
  function update(dt) {
    // Stars always scroll smoothly
    const starSpeedMul = state.player?.slow > 0 ? 0.4 : 1;
    for (const s of stars) {
      s.y += s.sp * dt * starSpeedMul;
      if (s.y > H) { s.y = -2; s.x = Math.random() * W; }
    }

    if (state.mode !== 'playing') return;
    const p = state.player;
    const slowMul = p.slow > 0 ? 0.48 : 1;

    // Timers
    p.invuln = Math.max(0, p.invuln - dt);
    p.spread = Math.max(0, p.spread - dt);
    p.rapid = Math.max(0, p.rapid - dt);
    p.shield = Math.max(0, p.shield - dt);
    p.slow = Math.max(0, p.slow - dt);
    state.shake = Math.max(0, state.shake - dt * 28);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
        comboVal.textContent = 'x1';
      }
    }

    // Player movement
    let dx = 0, dy = 0;
    if (keys.ArrowLeft || keys.KeyA) dx -= 1;
    if (keys.ArrowRight || keys.KeyD) dx += 1;
    if (keys.ArrowUp || keys.KeyW) dy -= 1;
    if (keys.ArrowDown || keys.KeyS) dy += 1;

    const maxSpeed = 390;
    if (pointerActive) {
      p.x += (pointerX - p.x) * Math.min(1, dt * 14);
      p.y += (pointerY - 26 - p.y) * Math.min(1, dt * 14);
    } else {
      const len = Math.hypot(dx, dy) || 1;
      const tvx = (dx / len) * maxSpeed;
      const tvy = (dy / len) * maxSpeed;
      p.vx += (tvx - p.vx) * Math.min(1, dt * 14);
      p.vy += (tvy - p.vy) * Math.min(1, dt * 14);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    p.x = Math.max(p.r + 8, Math.min(W - p.r - 8, p.x));
    p.y = Math.max(p.r + 12, Math.min(H - p.r - 12, p.y));

    // Player firing
    p.fireCd -= dt;
    const wantsFire = autoFire || keys.Space || pointerActive;
    if (wantsFire && p.fireCd <= 0) {
      p.fireCd = p.rapid > 0 ? 0.085 : 0.16;
      const shots = p.spread > 0 ? [-0.22, 0, 0.22] : [0];
      for (const ang of shots) {
        state.bullets.push({
          x: p.x + Math.sin(ang) * 14,
          y: p.y - 18,
          vx: Math.sin(ang) * 560,
          vy: -Math.cos(ang) * 680,
          r: 4,
        });
      }
      window.sfx.laser();
    }

    // Spawner
    if (state.enemiesToSpawn > 0) {
      state.spawnCooldown -= dt * slowMul;
      if (state.spawnCooldown <= 0) {
        spawnEnemy();
        state.enemiesToSpawn -= 1;
        state.spawnCooldown = Math.max(0.35, 1.05 - state.wave * 0.06);
      }
    } else if (!state.boss && state.enemies.length === 0) {
      startWave(state.wave + 1);
    }

    // Player bullets
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > W + 20) state.bullets.splice(i, 1);
    }

    // Enemy bullets
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt * slowMul;
      b.y += b.vy * dt * slowMul;
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r - 3) {
        state.enemyBullets.splice(i, 1);
        damagePlayer();
        continue;
      }
      if (b.y > H + 30 || b.y < -30 || b.x < -30 || b.x > W + 30) state.enemyBullets.splice(i, 1);
    }

    // Enemies
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      e.age += dt * slowMul;
      e.flash = Math.max(0, e.flash - dt * 6);
      e.y += e.vy * dt * slowMul;
      e.rot += e.vrot * dt * slowMul;
      if (e.type === 'zigzag') {
        e.x = e.baseX + Math.sin(e.age * 3.4) * 75;
        e.x = Math.max(30, Math.min(W - 30, e.x));
      }

      if (e.type === 'heavy' || e.type === 'zigzag') {
        e.fireCd -= dt * slowMul;
        if (e.fireCd <= 0 && e.y > 20 && e.y < H - 140) {
          e.fireCd = e.type === 'heavy' ? 1.55 : 2.1;
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          state.enemyBullets.push({ x: e.x, y: e.y + e.r, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230, r: 5, color: e.color });
        }
      }

      // Bullet collision
      let dead = false;
      for (let j = state.bullets.length - 1; j >= 0; j--) {
        const b = state.bullets[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
          state.bullets.splice(j, 1);
          e.hp -= 1;
          e.flash = 1;
          if (e.hp <= 0) {
            dead = true;
            state.kills += 1;
            state.shake = Math.max(state.shake, e.type === 'heavy' ? 7 : 3);
            burst(e.x, e.y, e.color, e.type === 'heavy' ? 24 : 14);
            window.sfx.explode(e.type === 'heavy');
            addScore(e.pts, e.x, e.y);
            if (Math.random() < (e.type === 'heavy' ? 0.55 : 0.14)) spawnPowerup(e.x, e.y);
          } else {
            window.sfx.enemyHit();
            burst(b.x, b.y, '#fff', 4, 80);
          }
          break;
        }
      }

      if (!dead && Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r - 4) {
        dead = true;
        burst(e.x, e.y, e.color, 16);
        damagePlayer();
      }

      if (dead || e.y > H + 50) state.enemies.splice(i, 1);
    }

    // Boss
    if (state.boss) {
      const b = state.boss;
      b.flash = Math.max(0, b.flash - dt * 6);
      if (b.y < b.targetY) {
        b.y += 90 * dt;
      } else {
        b.x += b.vx * dt * slowMul;
        if (b.x < b.r + 30 || b.x > W - b.r - 30) b.vx *= -1;
        b.fireCd -= dt * slowMul;
        if (b.fireCd <= 0) {
          b.phase += 1;
          b.fireCd = 0.95;
          const count = 5;
          for (let k = 0; k < count; k++) {
            const ang = Math.PI / 2 + (k - 2) * 0.25 + (b.phase % 2 ? 0.1 : -0.1);
            state.enemyBullets.push({ x: b.x, y: b.y + b.r * 0.6, vx: Math.cos(ang) * 240, vy: Math.sin(ang) * 240, r: 6, color: '#fbbf24' });
          }
        }
      }
      for (let j = state.bullets.length - 1; j >= 0; j--) {
        const bl = state.bullets[j];
        if (Math.hypot(bl.x - b.x, bl.y - b.y) < b.r + bl.r) {
          state.bullets.splice(j, 1);
          b.hp -= 1;
          b.flash = 1;
          burst(bl.x, bl.y, '#fbbf24', 4, 90);
          bossFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
          if (b.hp <= 0) {
            state.shake = 16;
            burst(b.x, b.y, '#f43f8e', 55, 300);
            burst(b.x, b.y, '#fbbf24', 35, 240);
            window.sfx.explode(true);
            addScore(1500 + state.wave * 200, b.x, b.y);
            spawnPowerup(b.x - 24, b.y);
            spawnPowerup(b.x + 24, b.y);
            state.boss = null;
            bossBar.classList.add('hidden');
            state.kills += 1;
            break;
          }
        }
      }
    }

    // Powerups
    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const pw = state.powerups[i];
      pw.age += dt;
      pw.y += pw.vy * dt;
      if (Math.hypot(pw.x - p.x, pw.y - p.y) < pw.r + p.r + 6) {
        window.sfx.powerup();
        if (pw.kind === 'spread') p.spread = 9;
        if (pw.kind === 'rapid') p.rapid = 8;
        if (pw.kind === 'shield') p.shield = 10;
        if (pw.kind === 'slow') p.slow = 6;
        if (pw.kind === 'heal') p.hp = Math.min(p.maxHp, p.hp + 1);
        popup(pw.x, pw.y, pw.label, pw.color);
        burst(pw.x, pw.y, pw.color, 12, 120);
        state.powerups.splice(i, 1);
        continue;
      }
      if (pw.y > H + 30) state.powerups.splice(i, 1);
    }

    // Particles & popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pp = state.popups[i];
      pp.y -= 42 * dt;
      pp.life -= dt;
      if (pp.life <= 0) state.popups.splice(i, 1);
    }

    updateHud();
  }

  // Render loop
  function draw() {
    ctx.save();
    if (state.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    // Background clear
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.4, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    grad.addColorStop(0, '#0f1b42');
    grad.addColorStop(1, '#050814');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (const s of stars) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.s > 1.5 ? '#bae6fd' : '#ffffff';
      ctx.fillRect(s.x, s.y, s.s, s.s * 1.4);
    }
    ctx.globalAlpha = 1;

    // Powerups
    for (const pw of state.powerups) {
      ctx.save();
      ctx.translate(pw.x, pw.y);
      const pulse = 1 + Math.sin(pw.age * 8) * 0.12;
      ctx.scale(pulse, pulse);
      ctx.shadowBlur = 14; ctx.shadowColor = pw.color;
      ctx.strokeStyle = pw.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, pw.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = pw.color; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pw.kind[0].toUpperCase(), 0, 1);
      ctx.restore();
    }

    // Player bullets
    ctx.shadowBlur = 10; ctx.shadowColor = '#22d3ee';
    ctx.fillStyle = '#a5f3fc';
    for (const b of state.bullets) {
      ctx.beginPath();
      ctx.roundRect(b.x - 2.5, b.y - 9, 5, 18, 3);
      ctx.fill();
    }

    // Enemy bullets
    for (const b of state.enemyBullets) {
      ctx.shadowBlur = 10; ctx.shadowColor = b.color;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Enemies
    for (const e of state.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.shadowBlur = 12; ctx.shadowColor = e.color;
      const col = e.flash > 0.3 ? '#ffffff' : e.color;
      if (e.type === 'asteroid') {
        ctx.rotate(e.rot);
        ctx.strokeStyle = col; ctx.fillStyle = '#1e293b'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          const rr = e.r * (k % 2 === 0 ? 1 : 0.78);
          k === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (e.type === 'heavy') {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, e.r); ctx.lineTo(e.r, -e.r * 0.4); ctx.lineTo(e.r * 0.4, -e.r);
        ctx.lineTo(-e.r * 0.4, -e.r); ctx.lineTo(-e.r, -e.r * 0.4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, e.r); ctx.lineTo(e.r * 0.9, -e.r * 0.8); ctx.lineTo(0, -e.r * 0.3); ctx.lineTo(-e.r * 0.9, -e.r * 0.8);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // Boss
    if (state.boss) {
      const b = state.boss;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.shadowBlur = 24; ctx.shadowColor = '#f43f8e';
      ctx.fillStyle = b.flash > 0.3 ? '#fff' : '#f43f8e';
      ctx.beginPath();
      ctx.moveTo(0, b.r); ctx.lineTo(b.r * 1.15, 0); ctx.lineTo(b.r * 0.7, -b.r * 0.75);
      ctx.lineTo(-b.r * 0.7, -b.r * 0.75); ctx.lineTo(-b.r * 1.15, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#090d1f';
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Player ship
    if (state.player && state.mode !== 'gameover') {
      const p = state.player;
      const blink = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
      if (!blink) {
        ctx.save();
        ctx.translate(p.x, p.y);
        // Engine flame
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(-6, 14); ctx.lineTo(0, 26 + Math.random() * 10); ctx.lineTo(6, 14);
        ctx.closePath(); ctx.fill();
        // Hull
        ctx.shadowBlur = 16; ctx.shadowColor = '#22d3ee';
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(0, -22); ctx.lineTo(18, 15); ctx.lineTo(6, 9); ctx.lineTo(0, 15); ctx.lineTo(-6, 9); ctx.lineTo(-18, 15);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ecfeff';
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(5, 5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
        if (p.shield > 0) {
          ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, p.r + 12, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score popups
    ctx.font = '800 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const pp of state.popups) {
      ctx.globalAlpha = Math.max(0, pp.life / 0.8);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
