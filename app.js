(() => {
  'use strict';

  let engineReadyPromise = null;
  function ensureEngine() {
    if (!engineReadyPromise) {
      engineReadyPromise = Promise.all([
        fetch('./data/banks.json').then(r => { if (!r.ok) throw new Error('Не удалось загрузить banks.json'); return r.json(); }),
        fetch('./data/cities.json').then(r => { if (!r.ok) throw new Error('Не удалось загрузить cities.json'); return r.json(); }),
      ]).then(([banks, cities]) => {
        window.ZnakEngine.init(banks, cities);
        return window.ZnakEngine;
      });
    }
    return engineReadyPromise;
  }

  function userSeed(extra = '') {
    const uid = tg?.initDataUnsafe?.user?.id;
    const base = uid ? String(uid) : 'guest';
    return extra ? base + '|' + extra : base;
  }

  const SIGNS = [
    ['aries', '♈', 'Овен'],
    ['taurus', '♉', 'Телец'],
    ['gemini', '♊', 'Близнецы'],
    ['cancer', '♋', 'Рак'],
    ['leo', '♌', 'Лев'],
    ['virgo', '♍', 'Дева'],
    ['libra', '♎', 'Весы'],
    ['scorpio', '♏', 'Скорпион'],
    ['sagittarius', '♐', 'Стрелец'],
    ['capricorn', '♑', 'Козерог'],
    ['aquarius', '♒', 'Водолей'],
    ['pisces', '♓', 'Рыбы'],
  ];

  const TAROT_ICONS = [
    '🃏','🪄','🌙','👑','🏛️','🔑','💞','🛞','🦁','🕯️','☸️',
    '⚖️','🙃','🦋','🏺','⛓️','⚡','⭐','🌔','☀️','🎺','🌍'
  ];

  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
    try {
      tg.setHeaderColor('#070914');
      tg.setBackgroundColor('#070914');
    } catch (_) {}
  }

  function haptic(type = 'light') {
    try {
      if (type === 'selection') tg?.HapticFeedback?.selectionChanged();
      else tg?.HapticFeedback?.impactOccurred(type);
    } catch (_) {}
  }

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function apiGet(path) {
    const E = await ensureEngine();
    const u = new URL(path, 'https://local.invalid');
    if (u.pathname === '/api/today') {
      return E.buildToday(u.searchParams.get('sign') || 'aries', u.searchParams.get('date') || '', u.searchParams.get('birth') || '');
    }
    if (u.pathname === '/api/tarot') {
      return E.buildTarot(
        u.searchParams.get('mode') || 'one',
        userSeed(u.searchParams.get('seed') || ''),
        u.searchParams.get('q') || ''
      );
    }
    if (u.pathname === '/api/cities') {
      return { cities: E.searchCities(u.searchParams.get('q') || '') };
    }
    throw new Error('Unknown route: ' + u.pathname);
  }

  async function apiPost(path, body) {
    const E = await ensureEngine();
    if (path === '/api/natal') return E.buildNatal(body || {});
    if (path === '/api/compat') return E.buildCompat(body || {});
    throw new Error('Unknown route: ' + path);
  }

  // ==================== DETAIL BOTTOM SHEET ====================
  const sheetBackdrop = document.getElementById('sheet-backdrop');
  const detailSheet = document.getElementById('detail-sheet');
  const sheetIcon = document.getElementById('sheet-icon');
  const sheetTitle = document.getElementById('sheet-title');
  const sheetSub = document.getElementById('sheet-sub');
  const sheetBody = document.getElementById('sheet-body');
  const sheetCloseBtn = document.getElementById('sheet-close');
  const sheetDragZone = document.getElementById('sheet-drag-zone');

  function openDetailSheet(detail) {
    if (!detail) return;
    haptic('light');
    sheetIcon.textContent = detail.icon || '✨';
    sheetTitle.textContent = detail.title || 'Подробный разбор';
    sheetSub.textContent = detail.subtitle || '';

    const sectionsHtml = (detail.sections || []).filter(s => s && s.text).map(s => `
      <div class="sheet-section">
        <div class="sheet-section-label">${esc(s.label)}</div>
        <p class="sheet-section-text">${esc(s.text)}</p>
      </div>
    `).join('');

    const calloutsHtml = (detail.support || detail.avoid) ? `
      <div class="sheet-callouts">
        ${detail.support ? `
          <div class="sheet-callout support">
            <div class="sheet-callout-k">✓ На что опереться</div>
            <div>${esc(detail.support)}</div>
          </div>
        ` : ''}
        ${detail.avoid ? `
          <div class="sheet-callout avoid">
            <div class="sheet-callout-k">✕ Чего избегать</div>
            <div>${esc(detail.avoid)}</div>
          </div>
        ` : ''}
      </div>
    ` : '';

    const ctaHtml = (detail.cta && detail.cta.tab) ? `
      <button type="button" class="btn-gold full" id="sheet-cta-btn" data-cta-tab="${esc(detail.cta.tab)}">
        ${esc(detail.cta.label)} →
      </button>
    ` : '';

    const sheetImageHtml = detail.image ? `
      <div class="sheet-card-thumb ${detail.image_reversed ? 'reversed' : ''}">
        <img src="${esc(detail.image)}" alt="${esc(detail.image_alt || '')}" decoding="async" onerror="this.parentElement.classList.add('hidden')">
      </div>
    ` : '';

    sheetBody.innerHTML = `
      ${sheetImageHtml}
      ${detail.badge ? `<div class="sheet-badge">${esc(detail.badge)}</div>` : ''}
      ${detail.summary ? `<p class="sheet-summary">${esc(detail.summary)}</p>` : ''}
      ${sectionsHtml}
      ${calloutsHtml}
      ${ctaHtml}
    `;

    const ctaBtn = document.getElementById('sheet-cta-btn');
    if (ctaBtn) {
      ctaBtn.addEventListener('click', () => {
        const target = ctaBtn.dataset.ctaTab;
        closeDetailSheet();
        if (target) switchTab(target);
      });
    }

    sheetBody.scrollTop = 0;
    detailSheet.style.transform = '';
    sheetBackdrop.classList.add('open');
    detailSheet.classList.add('open');
    sheetBackdrop.setAttribute('aria-hidden', 'false');
    detailSheet.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sheet-open');
    if (activeTab !== 'palmistry' && typeof stopPalmCamera === 'function') stopPalmCamera();
    syncBackButton();
  }

  function closeDetailSheet() {
    sheetBackdrop.classList.remove('open');
    detailSheet.classList.remove('open');
    detailSheet.classList.remove('dragging');
    detailSheet.style.transform = '';
    sheetBackdrop.setAttribute('aria-hidden', 'true');
    detailSheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('sheet-open');
    syncBackButton();
  }

  sheetBackdrop.addEventListener('click', closeDetailSheet);
  sheetCloseBtn.addEventListener('click', closeDetailSheet);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && detailSheet.classList.contains('open')) closeDetailSheet();
  });

  // Swipe-down to close on drag handle
  let dragStartY = 0;
  let dragDeltaY = 0;
  sheetDragZone.addEventListener('touchstart', (e) => {
    if (!detailSheet.classList.contains('open')) return;
    dragStartY = e.touches[0].clientY;
    dragDeltaY = 0;
    detailSheet.classList.add('dragging');
  }, { passive: true });

  sheetDragZone.addEventListener('touchmove', (e) => {
    if (!detailSheet.classList.contains('dragging')) return;
    dragDeltaY = Math.max(0, e.touches[0].clientY - dragStartY);
    detailSheet.style.transform = `translate(-50%, ${dragDeltaY}px)`;
  }, { passive: true });

  sheetDragZone.addEventListener('touchend', () => {
    if (!detailSheet.classList.contains('dragging')) return;
    detailSheet.classList.remove('dragging');
    if (dragDeltaY > 90) closeDetailSheet();
    else detailSheet.style.transform = '';
  });

  function bindTileClick(el, handler) {
    if (!el) return;
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.addEventListener('click', handler);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handler(e);
      }
    });
  }

  // ==================== STARFIELD ====================
  function initStarfield() {
    const canvas = document.getElementById('starfield');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, stars = [];

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      const count = Math.min(85, Math.floor((w * h) / 11000));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.3 + 0.35,
        a: Math.random() * 0.65 + 0.2,
        s: (Math.random() * 0.014 + 0.004) * (Math.random() < 0.5 ? 1 : -1),
      }));
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        if (!reduced) {
          st.a += st.s;
          if (st.a > 0.9 || st.a < 0.15) st.s *= -1;
        }
        ctx.fillStyle = `rgba(235, 232, 255, ${st.a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduced) requestAnimationFrame(draw);
    }

    resize();
    draw();
    window.addEventListener('resize', resize);
  }

  // ==================== NAVIGATION & STARTAPP DEEP-LINKING ====================
  const VALID_TABS = new Set(['hub', 'today', 'tarot', 'natal', 'compat', 'totem', 'numerology', 'palmistry']);
  const TAB_TITLES = {
    today: '🌙 Прогноз на сегодня',
    tarot: '🃏 Таро',
    natal: '🌌 Натальная карта',
    compat: '💫 Союз и совместимость',
    totem: '🐾 Тотем и судьба',
    numerology: '🔢 Числа и Пифагор',
    palmistry: '✋ Сканер ладони',
  };
  let activeTab = 'hub';
  const loadedTabs = { today: false, tarot: false, natal: false, compat: false, totem: false, numerology: false, palmistry: false };

  function resolveInitialTab() {
    const params = new URLSearchParams(window.location.search);
    const raw =
      tg?.initDataUnsafe?.start_param ||
      params.get('startapp') ||
      params.get('tab') ||
      '';
    const norm = String(raw).trim().toLowerCase();
    if (norm === 'mystic' || norm === 'totem' || norm === 'soul') return 'totem';
    if (norm === 'numerology' || norm === 'numbers') return 'numerology';
    if (norm === 'palmistry' || norm === 'palm') return 'palmistry';
    return VALID_TABS.has(norm) ? norm : 'hub';
  }

  function syncBackButton() {
    const sheetOpen = detailSheet && detailSheet.classList.contains('open');
    const backbar = document.getElementById('nav-backbar');
    const backTitle = document.getElementById('nav-back-title');
    if (backbar) {
      backbar.classList.toggle('hidden', activeTab === 'hub');
      if (backTitle && activeTab !== 'hub') backTitle.textContent = TAB_TITLES[activeTab] || '';
    }
    if (tg && tg.BackButton) {
      if (sheetOpen || activeTab !== 'hub') tg.BackButton.show();
      else tg.BackButton.hide();
    }
  }

  function handleBackNav() {
    if (detailSheet && detailSheet.classList.contains('open')) {
      closeDetailSheet();
      return;
    }
    if (activeTab !== 'hub') {
      switchTab('hub');
    }
  }

  if (tg && tg.BackButton && typeof tg.BackButton.onClick === 'function') {
    tg.BackButton.onClick(handleBackNav);
  }

  const navBackBtn = document.getElementById('nav-back-btn');
  if (navBackBtn) {
    navBackBtn.addEventListener('click', () => {
      haptic('light');
      switchTab('hub');
    });
  }

  document.querySelectorAll('[data-hub-go]').forEach(el => {
    el.addEventListener('click', () => {
      haptic('light');
      switchTab(el.dataset.hubGo);
    });
  });

  function switchTab(tab, silent = false) {
    if (!VALID_TABS.has(tab)) tab = 'hub';
    const changed = activeTab !== tab;
    activeTab = tab;
    if (changed && !silent) haptic('light');
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.dataset.tab === tab));
    window.scrollTo({ top: 0, behavior: 'instant' });
    syncBackButton();
    if (!loadedTabs.today && (tab === 'today' || tab === 'hub')) {
      loadedTabs.today = true;
      loadToday(currentSign);
    }
    if (tab === 'tarot' && !loadedTabs.tarot) {
      loadedTabs.tarot = true;
      preloadTarotImages();
      loadTarot(currentTarotMode);
    }
    if (tab === 'natal' && !loadedTabs.natal) {
      loadedTabs.natal = true;
      loadCities('');
    }
    if (tab === 'totem' && !loadedTabs.totem) {
      loadedTabs.totem = true;
      initTotemTab();
    }
    if (tab === 'numerology' && !loadedTabs.numerology) {
      loadedTabs.numerology = true;
      initNumerologyTab();
    }
    if (tab === 'palmistry' && !loadedTabs.palmistry) {
      loadedTabs.palmistry = true;
      initPalmistryTab();
    }
  }


  // ==================== TAB 1: СЕГОДНЯ ====================
  let currentSign = localStorage.getItem('znak_sign') || 'aries';
  let lastTodayData = null;

  document.getElementById('topbar-moon').addEventListener('click', () => {
    if (lastTodayData) {
      openDetailSheet(window.ZnakEngine.getTodayDetail('moon', lastTodayData));
    }
  });

  function initSignStrip() {
    const strip = document.getElementById('today-signs');
    strip.innerHTML = SIGNS.map(([key, glyph, ru]) => `
      <button type="button" class="sign-pill ${key === currentSign ? 'active' : ''}" data-sign="${key}">
        <span class="g">${glyph}</span><span>${ru}</span>
      </button>
    `).join('');

    strip.querySelectorAll('.sign-pill').forEach(btn => {
      btn.addEventListener('click', () => selectSign(btn.dataset.sign));
    });
  }

  function selectSign(sign) {
    currentSign = sign;
    localStorage.setItem('znak_sign', sign);
    haptic('selection');
    document.querySelectorAll('.sign-pill').forEach(b => {
      const on = b.dataset.sign === sign;
      b.classList.toggle('active', on);
      if (on) b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    loadToday(sign);
  }

  function gaugeSvg(percent, text, label, lg = false, clickableAttr = '') {
    const r = 30;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - Math.max(0, Math.min(100, percent)) / 100);
    return `
      <div class="gauge-wrap ${lg ? 'lg' : ''} ${clickableAttr ? 'clickable-gauge' : ''}" ${clickableAttr}>
        <svg class="gauge-svg" viewBox="0 0 74 74">
          <defs>
            <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#9f85ff"/>
              <stop offset="100%" stop-color="#f5c97a"/>
            </linearGradient>
          </defs>
          <circle class="gauge-track" cx="37" cy="37" r="${r}"/>
          <circle class="gauge-fill" cx="37" cy="37" r="${r}"
            stroke-dasharray="${circ.toFixed(1)}"
            stroke-dashoffset="${offset.toFixed(1)}"/>
        </svg>
        <div class="gauge-center">
          <div class="gauge-num">${esc(text)}</div>
          <div class="gauge-label">${esc(label)}</div>
        </div>
      </div>
    `;
  }

  function renderHubHero(d) {
    if (!d) return;
    const signEl = document.getElementById('hub-today-sign');
    const luckEl = document.getElementById('hub-today-luck');
    const dateEl = document.getElementById('hub-today-date');
    const moonEl = document.getElementById('hub-today-moon');
    if (signEl) signEl.textContent = `${d.sign.glyph} ${d.sign.ru}`;
    if (luckEl) luckEl.textContent = `✨ ${Math.round(Number(d.luck) * 10)}%`;
    if (dateEl) dateEl.textContent = `${d.weekday_ru}, ${d.date_ru}`;
    if (moonEl) moonEl.textContent = `🌙 ${d.moon.phase_name}`;
  }

  async function loadToday(sign) {
    const box = document.getElementById('today-content');
    box.innerHTML = '<div class="skeleton-card"></div><div class="skeleton-card short"></div>';
    try {
      const birth = localStorage.getItem('znak_birth') || '';
      const qs = new URLSearchParams({ sign });
      if (birth) qs.set('birth', birth);
      const d = await apiGet('/api/today?' + qs.toString());
      lastTodayData = d;
      loadedTabs.today = true;

      document.getElementById('topbar-date').textContent = `${d.weekday_ru}, ${d.date_ru}`;
      document.getElementById('topbar-moon').textContent = `🌙 ${d.moon.lunar_day} л.д.`;
      renderHubHero(d);

      const mercBlock = d.mercury_retro
        ? `<div class="block-item taboo clickable-tile" data-today-detail="mercury">
             <div class="block-head"><span>☿ Ретроградный Меркурий</span><span class="tile-cue">подробнее <span class="chev">›</span></span></div>
             <p class="block-text">${esc(d.mercury_note)}</p>
           </div>`
        : '';

      const skyNewsHtml = (d.sky_news || []).map(line => `<div>${esc(line)}</div>`).join('');

      const rankHtml = (d.ranking || []).slice(0, 12).map(item => `
        <div class="rank-row ${item.key === d.sign.key ? 'active' : ''}" data-pick-sign="${item.key}">
          <div class="rank-pos">${item.rank === 1 ? '👑' : item.rank}</div>
          <div class="rank-name">${item.glyph} ${esc(item.ru)}</div>
          <div class="rank-bar"><i style="width:${item.luck * 10}%"></i></div>
          <div class="rank-val">${item.luck}/10</div>
        </div>
      `).join('');

      box.innerHTML = `
        <div class="glass-card hero-card">
          <div class="hero-top">
            <div class="hero-sign-title hero-click-zone" data-today-detail="sign">
              <div class="hero-glyph">${d.sign.glyph}</div>
              <div>
                <div class="hero-name">${esc(d.sign.ru)} <span style="color:var(--gold);font-size:15px">›</span></div>
                <div class="hero-cls">${esc(d.sign.cls)}</div>
              </div>
            </div>
            ${gaugeSvg(d.luck * 10, d.luck + '/10', 'удача', false, 'data-today-detail="luck"')}
          </div>
          <div class="hero-click-zone" data-today-detail="sign">
            <div class="hero-meta">Стихия: ${esc(d.sign.element_ru)} · Управитель: ${esc(d.sign.ruler)} · ${esc(d.luck_note)}</div>
            <p class="hero-headline">${esc(d.headline)}</p>
          </div>
        </div>

        <div class="metrics-grid">
          <div class="metric-card clickable-tile" data-today-detail="moon">
            <div class="metric-top-row">
              <div class="metric-k">🌙 Луна сегодня</div>
              <span class="tile-cue"><span class="chev">›</span></span>
            </div>
            <div class="metric-v">${esc(d.moon.phase_name)}</div>
            <div class="metric-sub">${d.moon.lunar_day}-й лунный день · в ${esc(d.moon.sign_prep)} (${esc(d.moon.aspect_name)})</div>
          </div>
          <div class="metric-card clickable-tile" data-today-detail="day_number">
            <div class="metric-top-row">
              <div class="metric-k">🔢 Число дня ${d.day_number_personal ? '(личное)' : ''}</div>
              <span class="tile-cue"><span class="chev">›</span></span>
            </div>
            <div class="metric-v">Число ${d.day_number}</div>
            <div class="metric-sub">${esc(d.day_number_text || d.moon.quip)}</div>
          </div>
        </div>

        <div class="glass-card compact clickable-tile" data-today-detail="moon_aspect">
          <div class="block-head"><span>🌙 Луна к вашему знаку</span><span class="tile-cue">разбор <span class="chev">›</span></span></div>
          <p class="block-text">${esc(d.moon.aspect_line)}</p>
        </div>

        ${mercBlock}

        <div class="blocks-list">
          <div class="block-item clickable-tile" data-today-detail="block:quest">
            <div class="block-head"><span>⚔️ Задача дня</span><span class="tile-cue">подробнее <span class="chev">›</span></span></div>
            <p class="block-text">${esc(d.blocks.quest)}</p>
          </div>
          <div class="block-item clickable-tile" data-today-detail="block:buff">
            <div class="block-head"><span>✨ Фон дня</span><span class="tile-cue">подробнее <span class="chev">›</span></span></div>
            <p class="block-text">${esc(d.blocks.buff)}</p>
          </div>
          <div class="block-item clickable-tile" data-today-detail="block:love">
            <div class="block-head"><span>💬 Любовь и общение</span><span class="tile-cue">подробнее <span class="chev">›</span></span></div>
            <p class="block-text">${esc(d.blocks.love)}</p>
          </div>
          <div class="block-item clickable-tile" data-today-detail="block:money">
            <div class="block-head"><span>💰 Финансы</span><span class="tile-cue">подробнее <span class="chev">›</span></span></div>
            <p class="block-text">${esc(d.blocks.money)}</p>
          </div>
          <div class="block-item taboo clickable-tile" data-today-detail="block:taboo">
            <div class="block-head"><span>🚫 Запрет дня</span><span class="tile-cue">подробнее <span class="chev">›</span></span></div>
            <p class="block-text">${esc(d.blocks.taboo)}</p>
          </div>
        </div>

        <div class="glass-card clickable-tile" data-today-detail="transit">
          <div class="section-title">
            <span>🪐 Небо и транзит дня</span>
            <span class="tile-cue">подробнее <span class="chev">›</span></span>
          </div>
          <p class="block-text">${esc(d.transit)}</p>
          <div class="sky-list">
            <div>${esc(d.sky_line)}</div>
            ${skyNewsHtml}
          </div>
        </div>

        <div class="glass-card">
          <div class="section-title">
            <span>🏆 Знак дня · Рейтинг удачи</span>
            <span class="pill">Нажмите на знак</span>
          </div>
          <div class="rank-list">${rankHtml}</div>
        </div>
      `;

      box.querySelectorAll('[data-today-detail]').forEach(el => {
        bindTileClick(el, () => {
          const detail = window.ZnakEngine.getTodayDetail(el.dataset.todayDetail, d);
          openDetailSheet(detail);
        });
      });

      box.querySelectorAll('[data-pick-sign]').forEach(row => {
        row.addEventListener('click', () => selectSign(row.dataset.pickSign));
      });
    } catch (err) {
      box.innerHTML = `<div class="glass-card"><div class="form-error">Не удалось загрузить прогноз: ${esc(err.message)}</div></div>`;
    }
  }

  // ==================== TAB 2: ТАРО ====================
  let currentTarotMode = 'one';

  document.querySelectorAll('#tarot-modes .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTarotMode = btn.dataset.mode;
      haptic('selection');
      document.querySelectorAll('#tarot-modes .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('tarot-yn-form').classList.toggle('hidden', currentTarotMode !== 'yn');
      loadTarot(currentTarotMode);
    });
  });

  document.getElementById('yn-ask-btn').addEventListener('click', () => {
    haptic('medium');
    loadTarot('yn', document.getElementById('yn-question').value.trim(), String(Date.now()));
  });

  function tarotImageSrc(n) {
    return './cards/' + String(n).padStart(2, '0') + '.webp';
  }

  function renderTarotCard(card, idAttr = '') {
    const icon = TAROT_ICONS[card.n] || '✦';
    return `
      <div class="tarot-card-scene" ${idAttr}>
        <div class="tarot-card-inner">
          <div class="tarot-face tarot-back">
            <div class="tarot-back-sigil">✦</div>
            <div class="tarot-back-cap">Коснитесь карты</div>
          </div>
          <div class="tarot-face tarot-front ${card.reversed ? 'reversed' : ''}">
            <div class="tarot-roman">${esc(card.roman)}</div>
            <div class="tarot-art">
              <img class="tarot-art-img" src="${tarotImageSrc(card.n)}" alt="Карта Таро «${esc(card.name)}»" decoding="async"
                   onerror="this.closest('.tarot-art').classList.add('no-img')">
              <div class="tarot-emblem tarot-fallback" aria-hidden="true">${icon}</div>
            </div>
            <div class="tarot-caption">
              <div class="tarot-name">${esc(card.name)}</div>
              <span class="tarot-pos-badge ${card.reversed ? 'rev' : ''}">${esc(card.position_ru)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  let tarotPreloaded = false;
  function preloadTarotImages() {
    if (tarotPreloaded) return;
    tarotPreloaded = true;
    const run = () => {
      for (let n = 0; n < 22; n++) {
        const img = new Image();
        img.decoding = 'async';
        img.src = tarotImageSrc(n);
      }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 2500 });
    else setTimeout(run, 800);
  }

  async function loadTarot(mode, question = '', extraSeed = '') {
    const stage = document.getElementById('tarot-stage');
    stage.innerHTML = '<div class="skeleton-card"></div>';
    try {
      const qs = new URLSearchParams({ mode });
      if (question) qs.set('q', question);
      if (extraSeed) qs.set('seed', extraSeed);
      const d = await apiGet('/api/tarot?' + qs.toString());

      if (mode === 'one') {
        const c = d.card;
        stage.innerHTML = `
          <div class="tarot-single-wrap">
            <p class="tarot-hint">Нажмите на карту, чтобы открыть аркан дня (${esc(d.date_ru)})</p>
            ${renderTarotCard(c, 'id="tarot-main-card"')}
            <div class="glass-card hidden clickable-tile" id="tarot-one-details" style="width:100%">
              <div class="section-title">
                <span>${esc(c.roman)} · ${esc(c.name)} (${esc(c.position_ru)})</span>
                <span class="tile-cue">разбор <span class="chev">›</span></span>
              </div>
              <p class="block-text">${esc(c.meaning)}</p>
              ${c.about ? `<p class="muted-note">${esc(c.about)}</p>` : ''}
              ${d.tip ? `<div class="block-item" style="margin-top:12px"><div class="block-head">💡 Совет дня</div><p class="block-text">${esc(d.tip)}</p></div>` : ''}
            </div>
          </div>
        `;
        const cardEl = document.getElementById('tarot-main-card');
        const detEl = document.getElementById('tarot-one-details');
        cardEl.addEventListener('click', () => {
          if (!cardEl.classList.contains('flipped')) {
            haptic('medium');
            cardEl.classList.add('flipped');
            detEl.classList.remove('hidden');
          } else {
            openDetailSheet(window.ZnakEngine.getTarotDetail(c, { tip: d.tip, date_ru: d.date_ru }));
          }
        });
        bindTileClick(detEl, () => {
          openDetailSheet(window.ZnakEngine.getTarotDetail(c, { tip: d.tip, date_ru: d.date_ru }));
        });
      } else if (mode === 'three') {
        const cards = d.cards || [];
        stage.innerHTML = `
          <p class="tarot-hint">Откройте карты по очереди, затем нажмите на любую для подробного разбора</p>
          <div class="tarot-three-grid">
            ${cards.map((c, idx) => `
              <div class="tarot-three-col">
                <div class="tarot-pos-label">${esc(c.label)}</div>
                ${renderTarotCard(c, `data-three-idx="${idx}"`)}
              </div>
            `).join('')}
          </div>
          <div style="text-align:center;margin-bottom:12px">
            <button type="button" class="btn-ghost" id="flip-all-btn">Перевернуть все 3 карты</button>
          </div>
          <div id="tarot-three-details"></div>
        `;
        const opened = new Set();
        const detailsEl = document.getElementById('tarot-three-details');
        function renderDetails() {
          const list = cards.map((c, i) => ({ c, i })).filter(x => opened.has(x.i));
          detailsEl.innerHTML = list.map(({ c, i }) => `
            <div class="glass-card compact clickable-tile" data-three-detail="${i}">
              <div class="section-title">
                <span>${esc(c.label)} · ${esc(c.name)}</span>
                <span class="tile-cue">${esc(c.position_ru)} <span class="chev">›</span></span>
              </div>
              <p class="block-text">${esc(c.meaning)}</p>
              ${c.frame ? `<p class="muted-note">${esc(c.frame)}</p>` : ''}
            </div>
          `).join('');
          detailsEl.querySelectorAll('[data-three-detail]').forEach(el => {
            const c = cards[Number(el.dataset.threeDetail)];
            bindTileClick(el, () => openDetailSheet(window.ZnakEngine.getTarotDetail(c, { label: c.label, frame: c.frame, date_ru: d.date_ru })));
          });
        }
        stage.querySelectorAll('[data-three-idx]').forEach(el => {
          el.addEventListener('click', () => {
            const idx = Number(el.dataset.threeIdx);
            if (!el.classList.contains('flipped')) {
              haptic('medium');
              el.classList.add('flipped');
              opened.add(idx);
              renderDetails();
            } else {
              const c = cards[idx];
              openDetailSheet(window.ZnakEngine.getTarotDetail(c, { label: c.label, frame: c.frame, date_ru: d.date_ru }));
            }
          });
        });
        document.getElementById('flip-all-btn').addEventListener('click', () => {
          haptic('medium');
          stage.querySelectorAll('[data-three-idx]').forEach((el, idx) => {
            setTimeout(() => {
              el.classList.add('flipped');
              opened.add(idx);
              renderDetails();
            }, idx * 140);
          });
        });
      } else {
        const c = d.card;
        stage.innerHTML = `
          <div class="tarot-single-wrap">
            <p class="tarot-hint">Мысленно сформулируйте вопрос и нажмите на карту</p>
            ${renderTarotCard(c, 'id="tarot-yn-card"')}
            <div class="glass-card hidden clickable-tile" id="tarot-yn-details" style="width:100%;text-align:center">
              <div class="verdict-pill ${esc(d.verdict_key)}">${esc(d.verdict)}</div>
              <p class="block-text" style="margin-bottom:8px">${esc(d.verdict_line)}</p>
              <p class="muted-note">Аркан: <b>${esc(c.name)}</b> (${esc(c.position_ru)}). ${esc(c.meaning)}</p>
              <div style="margin-top:8px"><span class="tile-cue">подробный разбор аркана <span class="chev">›</span></span></div>
            </div>
          </div>
        `;
        const cardEl = document.getElementById('tarot-yn-card');
        const detEl = document.getElementById('tarot-yn-details');
        cardEl.addEventListener('click', () => {
          if (!cardEl.classList.contains('flipped')) {
            haptic('heavy');
            cardEl.classList.add('flipped');
            detEl.classList.remove('hidden');
          } else {
            openDetailSheet(window.ZnakEngine.getTarotDetail(c, { verdict: d.verdict, verdict_line: d.verdict_line, date_ru: d.date_ru }));
          }
        });
        bindTileClick(detEl, () => {
          openDetailSheet(window.ZnakEngine.getTarotDetail(c, { verdict: d.verdict, verdict_line: d.verdict_line, date_ru: d.date_ru }));
        });
      }
    } catch (err) {
      stage.innerHTML = `<div class="glass-card"><div class="form-error">Ошибка Таро: ${esc(err.message)}</div></div>`;
    }
  }

  // ==================== TAB 3: НАТАЛ ====================
  const natalBirthInput = document.getElementById('natal-birth');
  const natalTimeInput = document.getElementById('natal-time');
  const natalUnknownChk = document.getElementById('natal-unknown-time');
  const natalCityInput = document.getElementById('natal-city');

  if (localStorage.getItem('znak_birth')) natalBirthInput.value = localStorage.getItem('znak_birth');
  if (localStorage.getItem('znak_time')) natalTimeInput.value = localStorage.getItem('znak_time');
  if (localStorage.getItem('znak_city')) natalCityInput.value = localStorage.getItem('znak_city');

  natalUnknownChk.addEventListener('change', () => {
    natalTimeInput.disabled = natalUnknownChk.checked;
  });

  const cityDropdown = document.getElementById('city-dropdown');
  const cityGeoNote = document.getElementById('city-geo-note');
  let selectedGeo = null;
  try {
    const savedGeo = localStorage.getItem('znak_city_geo');
    if (savedGeo) selectedGeo = JSON.parse(savedGeo);
  } catch (_) {}

  function showGeoNote(geo) {
    if (!geo) {
      cityGeoNote.classList.add('hidden');
      cityGeoNote.textContent = '';
      return;
    }
    const tzSign = geo.tz >= 0 ? '+' : '';
    cityGeoNote.textContent = `📍 ${geo.label}: ${Number(geo.lat).toFixed(2)}°, ${Number(geo.lon).toFixed(2)}° · UTC${tzSign}${geo.tz}`;
    cityGeoNote.classList.remove('hidden');
  }

  if (selectedGeo && selectedGeo.label === natalCityInput.value.trim()) {
    showGeoNote(selectedGeo);
  }

  function tzOffsetFromIana(ianaTz, birthStr, fallbackLon) {
    if (!ianaTz) return Math.round((fallbackLon || 0) / 15);
    try {
      const refDate = (birthStr && /^\d{4}-\d{2}-\d{2}$/.test(birthStr))
        ? new Date(birthStr + 'T12:00:00Z')
        : new Date();
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: ianaTz,
        timeZoneName: 'shortOffset',
      }).formatToParts(refDate);
      const tzPart = parts.find(p => p.type === 'timeZoneName')?.value || '';
      const m = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
      if (m) {
        const sign = m[1] === '-' ? -1 : 1;
        const hrs = parseInt(m[2], 10) + (m[3] ? parseInt(m[3], 10) / 60 : 0);
        return Math.round(sign * hrs * 2) / 2;
      }
      if (tzPart === 'GMT' || tzPart === 'UTC') return 0;
    } catch (_) {}
    return Math.round((fallbackLon || 0) / 15);
  }

  function hideCityDropdown() {
    cityDropdown.classList.add('hidden');
  }

  let onlineReqId = 0;
  async function searchOnlineCities(q) {
    const reqId = ++onlineReqId;
    cityDropdown.innerHTML = '<div class="city-status">🌐 Ищем населённый пункт онлайн…</div>';
    cityDropdown.classList.remove('hidden');
    try {
      const url = 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&count=6&language=ru&format=json';
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      if (reqId !== onlineReqId) return;
      const list = Array.isArray(data.results) ? data.results : [];
      if (!list.length) {
        cityDropdown.innerHTML = '<div class="city-status">Ничего не найдено. Проверьте написание или выберите ближайший крупный город.</div>';
        return;
      }
      const birthStr = natalBirthInput.value;
      const items = list.map(it => {
        const tz = tzOffsetFromIana(it.timezone, birthStr, it.longitude);
        const sub = [it.admin1, it.country].filter(Boolean).join(', ');
        return {
          label: it.name,
          sub,
          lat: Number(it.latitude),
          lon: Number(it.longitude),
          tz,
          ru: it.country_code === 'RU' ? 1 : 0,
        };
      });
      cityDropdown.innerHTML = items.map((it, idx) => {
        const tzSign = it.tz >= 0 ? '+' : '';
        return `
          <button type="button" class="city-opt" data-online-idx="${idx}">
            <span class="city-opt-name">🌐 ${esc(it.label)}</span>
            <span class="city-opt-sub">${esc(it.sub || 'Онлайн-поиск')} · UTC${tzSign}${it.tz}</span>
          </button>
        `;
      }).join('');
      cityDropdown.querySelectorAll('[data-online-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          const picked = items[Number(btn.dataset.onlineIdx)];
          natalCityInput.value = picked.label;
          selectedGeo = picked;
          try { localStorage.setItem('znak_city_geo', JSON.stringify(picked)); } catch (_) {}
          showGeoNote(picked);
          hideCityDropdown();
          haptic('selection');
        });
      });
    } catch (_) {
      if (reqId !== onlineReqId) return;
      cityDropdown.innerHTML = '<div class="city-status">Онлайн-поиск временно недоступен. Выберите ближайший город из локальной базы.</div>';
    }
  }

  let cityTimer = null;
  async function loadCities(q, allowDropdown = false) {
    try {
      const d = await apiGet('/api/cities?q=' + encodeURIComponent(q));
      const local = d.cities || [];
      if (!allowDropdown) return;

      if (local.length === 0 && q.length >= 3) {
        clearTimeout(cityTimer);
        cityTimer = setTimeout(() => searchOnlineCities(q), 350);
        cityDropdown.innerHTML = '<div class="city-status">В локальной базе не найдено — ищем онлайн…</div>';
        cityDropdown.classList.remove('hidden');
        return;
      }

      if (local.length === 0) {
        hideCityDropdown();
        return;
      }

      let html = local.map(c => `
        <button type="button" class="city-opt" data-local-city="${esc(c)}">
          <span class="city-opt-name">${esc(c)}</span>
          <span class="city-opt-sub">Локальная база</span>
        </button>
      `).join('');

      if (q.length >= 3 && local.length < 3) {
        html += `
          <button type="button" class="city-opt online-trigger" id="city-online-btn">
            <span class="city-opt-name">🌐 Найти «${esc(q)}» онлайн</span>
            <span class="city-opt-sub">Поиск посёлков и малых городов по всему миру</span>
          </button>
        `;
      }

      cityDropdown.innerHTML = html;
      cityDropdown.classList.remove('hidden');

      cityDropdown.querySelectorAll('[data-local-city]').forEach(btn => {
        btn.addEventListener('click', () => {
          natalCityInput.value = btn.dataset.localCity;
          selectedGeo = null;
          localStorage.removeItem('znak_city_geo');
          showGeoNote(null);
          hideCityDropdown();
          haptic('selection');
        });
      });

      const onlineBtn = document.getElementById('city-online-btn');
      if (onlineBtn) {
        onlineBtn.addEventListener('click', () => searchOnlineCities(q));
      }
    } catch (_) {}
  }

  document.querySelectorAll('#city-chips .chip').forEach(ch => {
    ch.addEventListener('click', () => {
      natalCityInput.value = ch.dataset.city;
      selectedGeo = null;
      localStorage.removeItem('znak_city_geo');
      showGeoNote(null);
      hideCityDropdown();
      haptic('selection');
    });
  });

  natalCityInput.addEventListener('input', () => {
    selectedGeo = null;
    showGeoNote(null);
    clearTimeout(cityTimer);
    const q = natalCityInput.value.trim();
    if (!q) { hideCityDropdown(); return; }
    loadCities(q, true);
  });

  natalCityInput.addEventListener('focus', () => {
    const q = natalCityInput.value.trim();
    if (q.length >= 2) loadCities(q, true);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.city-combo')) hideCityDropdown();
  });

  function renderNatalWheel(data) {
    const cx = 170, cy = 170, rOuter = 152, rZodInner = 122, rPlanet = 98, rInner = 74;
    const ascLon = data.asc ? data.asc.lon : 0;
    const toSvgRad = (lon) => ((180 - (lon - ascLon)) * Math.PI) / 180;
    const pt = (r, lon) => {
      const a = toSvgRad(lon);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };

    const elColors = ['rgba(255,126,103,0.16)', 'rgba(110,214,158,0.14)', 'rgba(128,196,255,0.15)', 'rgba(159,133,255,0.17)'];
    let segs = '';
    for (let i = 0; i < 12; i++) {
      const lon1 = i * 30, lon2 = (i + 1) * 30;
      const [x1, y1] = pt(rOuter, lon1);
      const [x2, y2] = pt(rOuter, lon2);
      const [x3, y3] = pt(rZodInner, lon2);
      const [x4, y4] = pt(rZodInner, lon1);
      const dPath = `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOuter} ${rOuter} 0 0 0 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rZodInner} ${rZodInner} 0 0 1 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
      const [gx, gy] = pt((rOuter + rZodInner) / 2, lon1 + 15);
      segs += `<path d="${dPath}" fill="${elColors[i % 4]}" stroke="rgba(245,201,122,0.25)" stroke-width="0.8"/>`;
      segs += `<text x="${gx.toFixed(1)}" y="${gy.toFixed(1)}" fill="#f5c97a" font-size="14" text-anchor="middle" dominant-baseline="central">${SIGNS[i][1]}</text>`;
    }

    const aspColor = { trine: '#5ee6b3', sextile: '#67d8ff', conjunction: '#f5c97a', square: '#ff7a9e', opposition: '#ff7a9e' };
    const bodyMap = Object.fromEntries(data.bodies.map(b => [b.id, b]));
    let aspLines = '';
    for (const a of (data.aspects || []).slice(0, 10)) {
      const b1 = bodyMap[a.a], b2 = bodyMap[a.b];
      if (!b1 || !b2) continue;
      const [x1, y1] = pt(rInner, b1.lon);
      const [x2, y2] = pt(rInner, b2.lon);
      const col = aspColor[a.type] || '#9f85ff';
      const dash = (a.type === 'square' || a.type === 'opposition') ? 'stroke-dasharray="4 3"' : '';
      aspLines += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-opacity="0.6" stroke-width="1.2" ${dash}/>`;
    }

    const sorted = [...data.bodies].sort((a, b) => a.lon - b.lon);
    const placedLon = {};
    for (let i = 0; i < sorted.length; i++) {
      let l = sorted[i].lon;
      if (i > 0) {
        const prev = placedLon[sorted[i - 1].id];
        if (l - prev < 13) l = prev + 13;
      }
      placedLon[sorted[i].id] = l;
    }

    let planetsSvg = '';
    for (const b of data.bodies) {
      const [tx, ty] = pt(rZodInner, b.lon);
      const [px, py] = pt(rPlanet, placedLon[b.id]);
      planetsSvg += `
        <line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="rgba(245,201,122,0.45)" stroke-width="1"/>
        <g class="planet-dot" data-body-id="${b.id}">
          <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="13" fill="#151b38" stroke="#f5c97a" stroke-width="1.3"/>
          <text x="${px.toFixed(1)}" y="${py.toFixed(1)}" fill="#fff" font-size="13.5" text-anchor="middle" dominant-baseline="central">${b.glyph}</text>
        </g>
      `;
    }

    let ascLine = '';
    if (data.asc) {
      const [ax1, ay1] = pt(rOuter + 6, data.asc.lon);
      const [ax2, ay2] = pt(rOuter + 6, (data.asc.lon + 180) % 360);
      ascLine = `
        <line x1="${ax1.toFixed(1)}" y1="${ay1.toFixed(1)}" x2="${ax2.toFixed(1)}" y2="${ay2.toFixed(1)}" stroke="#f5c97a" stroke-width="1.4" stroke-dasharray="3 3" opacity="0.7"/>
        <text x="${(ax1 + 12).toFixed(1)}" y="${(ay1 - 7).toFixed(1)}" fill="#f5c97a" font-size="10" font-weight="700">ASC</text>
      `;
    }

    return `
      <svg class="natal-svg" viewBox="0 0 340 340" role="img" aria-label="Колесо натальной карты">
        <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="rgba(11,16,36,0.9)" stroke="rgba(245,201,122,0.45)" stroke-width="1.4"/>
        ${segs}
        <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="rgba(9,12,26,0.85)" stroke="rgba(159,133,255,0.3)" stroke-width="1"/>
        ${ascLine}
        ${aspLines}
        ${planetsSvg}
      </svg>
    `;
  }

  document.getElementById('natal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('natal-error');
    const resEl = document.getElementById('natal-result');
    const btn = document.getElementById('natal-submit');
    errEl.classList.add('hidden');

    const birth = natalBirthInput.value;
    const time = natalUnknownChk.checked ? '' : natalTimeInput.value;
    const city = natalCityInput.value.trim();

    localStorage.setItem('znak_birth', birth);
    if (time) localStorage.setItem('znak_time', time);
    if (city) localStorage.setItem('znak_city', city);

    btn.disabled = true;
    btn.textContent = 'Считаем положения планет…';
    resEl.innerHTML = '<div class="skeleton-card"></div>';
    haptic('medium');

    try {
      const natalPayload = { birth, time, city };
      if (selectedGeo && selectedGeo.label.toLowerCase() === city.toLowerCase()) {
        natalPayload.lat = selectedGeo.lat;
        natalPayload.lon = selectedGeo.lon;
        natalPayload.tz = selectedGeo.tz;
        natalPayload.ru = selectedGeo.ru;
      }
      const d = await apiPost('/api/natal', natalPayload);

      const ascHtml = d.asc ? `
        <div class="body-card clickable-tile" data-natal-asc="1">
          <div class="body-top">
            <div class="body-title">⬆️ Асцендент в ${esc(d.asc.sign_prep)} ${d.asc.sign_glyph}</div>
            <div class="body-deg">${esc(d.asc.deg_str)} <span style="color:var(--gold)">›</span></div>
          </div>
          <p class="body-text">${esc(d.asc.text)}</p>
          ${d.mc ? `<p class="body-sub">Середина неба (MC): ${esc(d.mc.sign_ru)} ${d.mc.sign_glyph}, ${esc(d.mc.deg_str)}</p>` : ''}
        </div>
      ` : '';

      const bodiesHtml = d.bodies.map((b, idx) => `
        <div class="body-card clickable-tile" id="body-card-${b.id}" data-natal-body="${idx}">
          <div class="body-top">
            <div class="body-title">${b.glyph} ${esc(b.ru)} в ${esc(b.sign_prep)} ${b.sign_glyph}${b.retro ? ' ℞' : ''}</div>
            <div class="body-deg">${esc(b.deg_str)}${b.house ? ` · ${b.house} дом` : ''} <span style="color:var(--gold)">›</span></div>
          </div>
          <p class="body-text">${esc(b.text)}</p>
          ${b.house_text ? `<p class="body-sub">${esc(b.house_text)}</p>` : ''}
        </div>
      `).join('');

      const elOrder = ['fire', 'earth', 'air', 'water'];
      const elHtml = elOrder.map(k => `
        <div class="el-pill clickable-tile" data-natal-el="${k}">
          <div class="n">${d.elements.counts[k]}</div>
          <div class="l">${esc(d.elements.names[k])}</div>
        </div>
      `).join('');

      const aspectsHtml = (d.aspects || []).map((a, idx) => `
        <div class="body-card clickable-tile" data-natal-asp="${idx}">
          <div class="body-top">
            <div class="body-title">${a.a_glyph}${a.b_glyph} ${esc(a.a_ru)} — ${esc(a.type_ru)} — ${esc(a.b_ru)}</div>
            <div class="body-deg">орб ${a.orb}° <span style="color:var(--gold)">›</span></div>
          </div>
          <p class="body-text">${esc(a.text)}</p>
        </div>
      `).join('');

      resEl.innerHTML = `
        <div class="glass-card wheel-wrap">
          <div class="section-title" style="width:100%">
            <span>${esc(d.input.birth_ru)}${d.input.known_time ? ', ' + esc(d.input.time) : ''}</span>
            <span class="pill">${esc(d.input.city)}</span>
          </div>
          ${renderNatalWheel(d)}
          <p class="muted-note" style="text-align:center">Нажмите на планету, стихию или аспект для подробного разбора</p>
        </div>

        <div class="glass-card">
          <div class="section-title"><span>🔥 Баланс стихий</span><span class="tile-cue">нажмите на стихию <span class="chev">›</span></span></div>
          <div class="elements-grid">${elHtml}</div>
          <p class="block-text">${esc(d.elements.dominant.text)}</p>
          ${d.elements.lacking ? `<p class="muted-note">${esc(d.elements.lacking.text)}</p>` : ''}
        </div>

        <div class="glass-card">
          <div class="section-title"><span>✨ Положения планет</span><span class="tile-cue">подробнее <span class="chev">›</span></span></div>
          ${ascHtml}
          ${bodiesHtml}
        </div>

        ${aspectsHtml ? `
          <div class="glass-card">
            <div class="section-title"><span>🔭 Главные аспекты</span><span class="tile-cue">подробнее <span class="chev">›</span></span></div>
            ${aspectsHtml}
          </div>
        ` : ''}

        <p class="muted-note" style="padding:0 4px">${esc(d.disclaimer)}</p>
      `;

      // Bind wheel planet clicks -> open detail sheet directly!
      resEl.querySelectorAll('.planet-dot').forEach(dot => {
        dot.addEventListener('click', () => {
          const b = d.bodies.find(x => x.id === dot.dataset.bodyId);
          if (b) openDetailSheet(window.ZnakEngine.getNatalDetail('body', b, d));
        });
      });

      const ascEl = resEl.querySelector('[data-natal-asc]');
      if (ascEl) bindTileClick(ascEl, () => openDetailSheet(window.ZnakEngine.getNatalDetail('asc', d.asc, d)));

      resEl.querySelectorAll('[data-natal-body]').forEach(el => {
        const b = d.bodies[Number(el.dataset.natalBody)];
        bindTileClick(el, () => openDetailSheet(window.ZnakEngine.getNatalDetail('body', b, d)));
      });

      resEl.querySelectorAll('[data-natal-el]').forEach(el => {
        bindTileClick(el, () => openDetailSheet(window.ZnakEngine.getNatalDetail('element', { key: el.dataset.natalEl }, d)));
      });

      resEl.querySelectorAll('[data-natal-asp]').forEach(el => {
        const a = d.aspects[Number(el.dataset.natalAsp)];
        bindTileClick(el, () => openDetailSheet(window.ZnakEngine.getNatalDetail('aspect', a, d)));
      });
    } catch (err) {
      resEl.innerHTML = '';
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Построить натальную карту';
    }
  });

  // ==================== TAB 4: СОЮЗ ====================
  let compatMode = 'dates';

  function initCompatSelects() {
    const opts = SIGNS.map(([k, g, ru]) => `<option value="${k}">${g} ${ru}</option>`).join('');
    document.getElementById('compat-sign1').innerHTML = opts;
    document.getElementById('compat-sign2').innerHTML = opts;
    document.getElementById('compat-sign1').value = currentSign;
    document.getElementById('compat-sign2').value = 'leo';
    if (localStorage.getItem('znak_birth')) {
      document.getElementById('compat-birth1').value = localStorage.getItem('znak_birth');
    }
  }

  document.querySelectorAll('#compat-modes .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      compatMode = btn.dataset.cmode;
      haptic('selection');
      document.querySelectorAll('#compat-modes .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('compat-dates-fields').classList.toggle('hidden', compatMode !== 'dates');
      document.getElementById('compat-signs-fields').classList.toggle('hidden', compatMode !== 'signs');
    });
  });

  document.getElementById('compat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('compat-error');
    const resEl = document.getElementById('compat-result');
    const btn = document.getElementById('compat-submit');
    errEl.classList.add('hidden');

    const payload = compatMode === 'dates'
      ? {
          birth1: document.getElementById('compat-birth1').value,
          birth2: document.getElementById('compat-birth2').value,
        }
      : {
          sign1: document.getElementById('compat-sign1').value,
          sign2: document.getElementById('compat-sign2').value,
        };

    btn.disabled = true;
    btn.textContent = 'Считаем синастрию…';
    resEl.innerHTML = '<div class="skeleton-card"></div>';
    haptic('medium');

    try {
      const d = await apiPost('/api/compat', payload);

      const pairHeader = d.mode === 'dates'
        ? `<span>${d.person1.sun.glyph} ${esc(d.person1.sun.ru)}</span><span style="color:var(--gold)">✦</span><span>${d.person2.sun.glyph} ${esc(d.person2.sun.ru)}</span>`
        : `<span>${d.sign1.glyph} ${esc(d.sign1.ru)}</span><span style="color:var(--gold)">✦</span><span>${d.sign2.glyph} ${esc(d.sign2.ru)}</span>`;

      const factorsHtml = (d.factors || []).map((f, idx) => {
        const bar = (typeof f.score === 'number' && f.max_score)
          ? `<div class="factor-bar"><i style="width:${Math.round((f.score / f.max_score) * 100)}%"></i></div>`
          : '';
        const meta = f.pair ? `${esc(f.pair)}${f.aspect ? ' · ' + esc(f.aspect) : ''}` : '';
        return `
          <div class="factor-card clickable-tile" data-compat-factor="${idx}">
            <div class="factor-head">
              <div class="factor-title">${f.icon || '✨'} ${esc(f.title)}</div>
              <div class="factor-meta">${meta} <span style="color:var(--gold)">›</span></div>
            </div>
            ${bar}
            <p class="block-text">${esc(f.text)}</p>
          </div>
        `;
      }).join('');

      resEl.innerHTML = `
        <div class="glass-card hero-card compat-hero clickable-tile" data-compat-score="1">
          <div class="compat-pair-badges">${pairHeader}</div>
          ${gaugeSvg(d.score, d.score + '%', 'союз', true)}
          <p class="compat-verdict">${esc(d.verdict)}</p>
          <div style="margin-top:8px"><span class="tile-cue">общий разбор союза <span class="chev">›</span></span></div>
        </div>
        ${factorsHtml}
        <p class="muted-note" style="padding:0 4px">${esc(d.disclaimer)}</p>
      `;

      bindTileClick(resEl.querySelector('[data-compat-score]'), () => {
        openDetailSheet(window.ZnakEngine.getCompatDetail('score', null, d));
      });
      resEl.querySelectorAll('[data-compat-factor]').forEach(el => {
        const f = d.factors[Number(el.dataset.compatFactor)];
        bindTileClick(el, () => openDetailSheet(window.ZnakEngine.getCompatDetail('factor', f, d)));
      });
    } catch (err) {
      resEl.innerHTML = '';
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Рассчитать совместимость';
    }
  });


  // ==================== TABS 5, 6, 7: ТОТЕМ / ЧИСЛА / ЛАДОНЬ (СКАНЕР) ====================
  const totemBirthInput = document.getElementById('totem-birth');
  const totemNameInput = document.getElementById('totem-name');
  const numBirthInput = document.getElementById('num-birth');
  const numNameInput = document.getElementById('num-name');

  function syncPersonInputs(birth, name) {
    if (birth) {
      localStorage.setItem('znak_birth', birth);
      if (totemBirthInput) totemBirthInput.value = birth;
      if (numBirthInput) numBirthInput.value = birth;
      const nb = document.getElementById('natal-birth');
      if (nb) nb.value = birth;
    }
    if (typeof name === 'string') {
      localStorage.setItem('znak_name', name);
      if (totemNameInput) totemNameInput.value = name;
      if (numNameInput) numNameInput.value = name;
    }
  }

  function loadPersonInputsFromStorage() {
    const b = localStorage.getItem('znak_birth');
    const n = localStorage.getItem('znak_name');
    if (b) {
      if (totemBirthInput) totemBirthInput.value = b;
      if (numBirthInput) numBirthInput.value = b;
    }
    if (n !== null) {
      if (totemNameInput) totemNameInput.value = n;
      if (numNameInput) numNameInput.value = n;
    }
  }

  // ---- TAB 5: ТОТЕМ ----
  function renderTotem() {
    const errEl = document.getElementById('totem-error');
    errEl.classList.add('hidden');
    const M = window.ZnakMystic;
    if (!M) return;
    const birth = totemBirthInput.value;
    const name = totemNameInput.value.trim();
    syncPersonInputs(birth, name);
    try {
      const d = M.buildDestiny(birth, name);
      const box = document.getElementById('totem-result');
      const winHtml = d.future.windows.map((w, idx) => `
        <div class="block-item clickable-tile" data-dest-win="${idx}">
          <div class="block-head"><span>${w.icon} ${esc(w.period)}</span><span class="tile-cue">разбор <span class="chev">›</span></span></div>
          <p class="block-text"><b>${esc(w.title)}.</b> ${esc(w.focus)}</p>
        </div>
      `).join('');

      box.innerHTML = `
        <div class="glass-card hero-card clickable-tile" data-dest-kind="totem">
          <div class="hero-top">
            <div class="hero-sign-title">
              <div class="hero-glyph">${d.totem.icon}</div>
              <div>
                <div class="hero-name">Тотем: ${esc(d.totem.name)} <span style="color:var(--gold);font-size:15px">›</span></div>
                <div class="hero-cls">Стихия: ${esc(d.totem.element)}</div>
              </div>
            </div>
            <span class="pill">Тотем</span>
          </div>
          <p class="hero-headline">${esc(d.totem.gift)}</p>
          <p class="muted-note">Совет дня: ${esc(d.totem.daily)}</p>
        </div>

        <div class="glass-card clickable-tile" data-dest-kind="past">
          <div class="section-title">
            <span>${d.past.icon} Прошлая жизнь · ${esc(d.past.role)}</span>
            <span class="tile-cue">подробнее <span class="chev">›</span></span>
          </div>
          <div class="muted-note" style="margin:0 0 6px">${esc(d.past.era)}</div>
          <p class="block-text">${esc(d.past.talent)}</p>
          <p class="muted-note">Урок этой жизни: ${esc(d.past.lesson)}</p>
        </div>

        <div class="glass-card clickable-tile" data-dest-kind="wave">
          <div class="section-title">
            <span>🧭 Вектор будущего · ${esc(d.future.wave_title)}</span>
            <span class="tile-cue">год ${d.future.personal_year} <span class="chev">›</span></span>
          </div>
          <p class="block-text">${esc(d.future.wave_text)}</p>
        </div>

        <div class="blocks-list">${winHtml}</div>
      `;

      box.querySelectorAll('[data-dest-kind]').forEach(el => {
        bindTileClick(el, () => openDetailSheet(M.getDestinyDetail(el.dataset.destKind, null, d)));
      });
      box.querySelectorAll('[data-dest-win]').forEach(el => {
        const w = d.future.windows[Number(el.dataset.destWin)];
        bindTileClick(el, () => openDetailSheet(M.getDestinyDetail('window', w, d)));
      });
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  }

  function initTotemTab() {
    loadPersonInputsFromStorage();
    const form = document.getElementById('totem-form');
    if (form && !form.dataset.bound) {
      form.dataset.bound = '1';
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        haptic('medium');
        renderTotem();
      });
    }
    renderTotem();
  }

  // ---- TAB 6: ЧИСЛА ----
  function renderNumerology() {
    const errEl = document.getElementById('num-error');
    errEl.classList.add('hidden');
    const M = window.ZnakMystic;
    if (!M) return;
    const birth = numBirthInput.value;
    const name = numNameInput.value.trim();
    syncPersonInputs(birth, name);
    try {
      const d = M.buildNumerology(birth, name);
      const box = document.getElementById('num-result');
      const mainCardsHtml = d.cards.map((c, idx) => `
        <div class="num-card clickable-tile" data-num-card="${idx}">
          <div class="num-card-top">
            <span class="metric-k">${c.icon} ${esc(c.label)}</span>
            <span class="tile-cue"><span class="chev">›</span></span>
          </div>
          <div class="num-big">${c.value}</div>
          <div class="metric-sub">${esc(c.title)}</div>
        </div>
      `).join('');

      const cyclesHtml = d.cycles.map((c, idx) => `
        <div class="block-item clickable-tile" data-num-cycle="${idx}">
          <div class="block-head"><span>${c.icon} ${esc(c.label)} · ${c.value}</span><span class="tile-cue">разбор <span class="chev">›</span></span></div>
          <p class="block-text"><b>${esc(c.title)}.</b> ${esc(c.text)}</p>
        </div>
      `).join('');

      const pythHtml = d.pythagoras.cells.map((cell, idx) => `
        <div class="pyth-cell clickable-tile ${cell.count >= 3 ? 'strong' : ''}" data-pyth-idx="${idx}">
          <div class="pyth-digits">${esc(cell.display)}</div>
          <div class="pyth-title">${esc(cell.title)}</div>
          <div class="pyth-lvl">${esc(cell.level)} ›</div>
        </div>
      `).join('');

      box.innerHTML = `
        <div class="num-grid">${mainCardsHtml}</div>
        ${!d.input.name ? '<p class="muted-note" style="margin:-4px 4px 12px">Укажите имя выше, чтобы дополнительно посчитать числа Судьбы, Души и Личности.</p>' : ''}
        <div class="glass-card">
          <div class="section-title">
            <span>📐 Квадрат Пифагора (3×3)</span>
            <span class="tile-cue">нажмите на ячейку <span class="chev">›</span></span>
          </div>
          <div class="pyth-grid">${pythHtml}</div>
          <p class="muted-note">Дополнительные числа: ${d.pythagoras.working.join(' · ')}</p>
        </div>
        <div class="blocks-list">${cyclesHtml}</div>
      `;

      box.querySelectorAll('[data-num-card]').forEach(el => {
        const item = d.cards[Number(el.dataset.numCard)];
        bindTileClick(el, () => openDetailSheet(M.getNumerologyDetail('number', item, d)));
      });
      box.querySelectorAll('[data-num-cycle]').forEach(el => {
        const item = d.cycles[Number(el.dataset.numCycle)];
        bindTileClick(el, () => openDetailSheet(M.getNumerologyDetail('number', item, d)));
      });
      box.querySelectorAll('[data-pyth-idx]').forEach(el => {
        const cell = d.pythagoras.cells[Number(el.dataset.pythIdx)];
        bindTileClick(el, () => openDetailSheet(M.getNumerologyDetail('cell', cell, d)));
      });
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  }

  function initNumerologyTab() {
    loadPersonInputsFromStorage();
    const form = document.getElementById('num-form');
    if (form && !form.dataset.bound) {
      form.dataset.bound = '1';
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        haptic('medium');
        renderNumerology();
      });
    }
    renderNumerology();
  }

  // ---- TAB 7: ЛАДОНЬ (ВСТРОЕННЫЙ СКАНЕР + АВТО-РАСПОЗНАВАНИЕ ЛИНИЙ) ----
  const palmState = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('znak_palm') || 'null');
      if (saved && typeof saved === 'object') return saved;
    } catch (_) {}
    return { hand: 'air', life: 'long', head: 'long', heart: 'curved', fate: 'long' };
  })();

  let palmStream = null;
  let lastPalmImage = null;
  let lastPalmScan = null;
  let showPalmOverlay = true;

  function drawPalmCanvas() {
    const canvas = document.getElementById('palm-result-canvas');
    if (!canvas || !lastPalmImage) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Cover-fit source image
    const iw = lastPalmImage.videoWidth || lastPalmImage.naturalWidth || lastPalmImage.width || W;
    const ih = lastPalmImage.videoHeight || lastPalmImage.naturalHeight || lastPalmImage.height || H;
    const scale = Math.max(W / iw, H / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(lastPalmImage, (W - dw) / 2, (H - dh) / 2, dw, dh);

    if (!showPalmOverlay || !lastPalmScan) return;

    ctx.fillStyle = 'rgba(7, 10, 22, 0.20)';
    ctx.fillRect(0, 0, W, H);

    const palette = {
      heart: { color: '#ff7a9e', label: 'Сердце' },
      head:  { color: '#67d8ff', label: 'Ум' },
      life:  { color: '#5ee6b3', label: 'Жизнь' },
      fate:  { color: '#f5c97a', label: 'Судьба' },
    };

    const labelJobs = [];
    const thumbLeft = lastPalmScan.thumbOnLeft !== false;

    for (const key of ['heart', 'head', 'life', 'fate']) {
      const det = lastPalmScan.lines[key];
      if (!det || !det.points || det.points.length < 2) continue;
      const style = palette[key];
      ctx.save();
      ctx.strokeStyle = style.color;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 9;
      if (key === 'fate') ctx.setLineDash([6, 4]);

      // Smooth quadratic curve through midpoints
      const pts = det.points.map(p => ({ x: p.x * W, y: p.y * H }));
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.stroke();
      ctx.restore();

      // Distinct anatomical anchor per label so labels naturally spread out
      let anchor;
      let dx = 0, dy = -14;
      if (key === 'heart') {
        anchor = pts[Math.floor(pts.length * 0.25)];
        dx = thumbLeft ? 10 : -52;
        dy = -16;
      } else if (key === 'head') {
        anchor = pts[pts.length - 2];
        dx = thumbLeft ? 6 : -34;
        dy = -8;
      } else if (key === 'life') {
        anchor = pts[Math.floor(pts.length * 0.65)];
        dx = thumbLeft ? -52 : 8;
        dy = 8;
      } else {
        anchor = pts[1];
        dx = thumbLeft ? 10 : -54;
        dy = 12;
      }
      labelJobs.push({ key, label: style.label, color: style.color, x: anchor.x + dx, y: anchor.y + dy });
    }

    // 2D bounding-box collision resolver: guarantees ZERO overlapping labels
    ctx.save();
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    const placed = [];
    const padX = 6, boxH = 18;
    for (const job of labelJobs) {
      const tw = ctx.measureText(job.label).width;
      const boxW = tw + padX * 2;
      let bx = Math.max(8, Math.min(W - boxW - 8, job.x));
      let by = Math.max(8, Math.min(H - boxH - 8, job.y - boxH + 4));

      for (let attempt = 0; attempt < 18; attempt++) {
        const hit = placed.find(p =>
          bx < p.x + p.w + 4 && bx + boxW + 4 > p.x &&
          by < p.y + p.h + 4 && by + boxH + 4 > p.y
        );
        if (!hit) break;
        const shift = (attempt % 2 === 0 ? 1 : -1) * (boxH + 6) * (Math.floor(attempt / 2) + 1);
        by = Math.max(8, Math.min(H - boxH - 8, by + shift));
      }

      placed.push({ x: bx, y: by, w: boxW, h: boxH });
      ctx.fillStyle = 'rgba(10, 14, 28, 0.86)';
      ctx.strokeStyle = job.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, boxW, boxH, 6);
      else ctx.rect(bx, by, boxW, boxH);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = job.color;
      ctx.fillText(job.label, bx + padX, by + 13);
    }
    ctx.restore();
  }

  function runPalmScanOnSource(sourceEl) {
    const M = window.ZnakMystic;
    if (!M || typeof M.analyzePalmPixels !== 'function') return;

    const canvas = document.getElementById('palm-result-canvas');
    const wrap = document.getElementById('palm-result-wrap');
    const laser = document.getElementById('palm-laser');
    const statusEl = document.getElementById('palm-scan-status');
    const badgeEl = document.getElementById('palm-scan-badge');
    const errEl = document.getElementById('palm-error');
    errEl.classList.add('hidden');

    lastPalmImage = sourceEl;
    lastPalmScan = null;
    wrap.classList.remove('hidden');
    drawPalmCanvas();

    laser.classList.remove('hidden');
    statusEl.textContent = '✨ Идёт сканирование линий ладони…';
    haptic('light');

    setTimeout(() => {
      try {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const scan = M.analyzePalmPixels(imgData.data, canvas.width, canvas.height);
        lastPalmScan = scan;
        Object.assign(palmState, scan.config);
        showPalmOverlay = true;
        const tBtn = document.getElementById('palm-toggle-overlay');
        if (tBtn) tBtn.textContent = '👁 Скрыть разметку линий';
        laser.classList.add('hidden');
        drawPalmCanvas();

        const pct = Math.round(scan.confidence * 100);
        statusEl.textContent = '✅ Распознаны 4 главные линии и форма ладони (точность ' + pct + '%)';
        if (badgeEl) badgeEl.textContent = 'Скан ' + pct + '%';
        haptic('medium');
        renderPalmistry();
      } catch (err) {
        laser.classList.add('hidden');
        errEl.textContent = 'Не удалось обработать изображение: ' + err.message;
        errEl.classList.remove('hidden');
      }
    }, 750);
  }

  function renderPalmistry() {
    const M = window.ZnakMystic;
    if (!M) return;
    try { localStorage.setItem('znak_palm', JSON.stringify(palmState)); } catch (_) {}

    const ctrlBox = document.getElementById('palm-controls');
    const handPills = Object.entries(M.HAND_ELEMENTS).map(([k, v]) => `
      <button type="button" class="pick-pill ${palmState.hand === k ? 'active' : ''}" data-palm-hand="${k}">${v.icon} ${esc(v.name.replace('Рука ', ''))}</button>
    `).join('');

    const lineGroups = ['life', 'head', 'heart', 'fate'].map(id => {
      const meta = M.PALM_LINES[id];
      const pills = M.PALM_OPTIONS.map(o => `
        <button type="button" class="pick-pill ${palmState[id] === o.key ? 'active' : ''}" data-palm-set="${id}:${o.key}">${esc(o.label)}</button>
      `).join('');
      return `
        <div class="palm-group" id="palm-group-${id}">
          <div class="palm-group-title">${meta.icon} ${esc(meta.title)}</div>
          <div class="pill-picker">${pills}</div>
        </div>
      `;
    }).join('');

    ctrlBox.innerHTML = `
      <div class="palm-group">
        <div class="palm-group-title">✋ Форма ладони (стихия руки)</div>
        <div class="pill-picker">${handPills}</div>
      </div>
      ${lineGroups}
    `;

    ctrlBox.querySelectorAll('[data-palm-hand]').forEach(btn => {
      btn.addEventListener('click', () => {
        palmState.hand = btn.dataset.palmHand;
        haptic('selection');
        renderPalmistry();
      });
    });

    ctrlBox.querySelectorAll('[data-palm-set]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [lid, opt] = btn.dataset.palmSet.split(':');
        palmState[lid] = opt;
        haptic('selection');
        renderPalmistry();
      });
    });

    const d = M.buildPalmistry(palmState);
    const readBox = document.getElementById('palm-reading');
    const linesHtml = d.lines.map((l, idx) => `
      <div class="block-item clickable-tile" data-palm-read="${idx}">
        <div class="block-head"><span>${l.icon} ${esc(l.title)} · ${esc(l.optLabel)}</span><span class="tile-cue">разбор <span class="chev">›</span></span></div>
        <p class="block-text">${esc(l.text)}</p>
      </div>
    `).join('');

    readBox.innerHTML = `
      <div class="glass-card hero-card clickable-tile" data-palm-kind="hand">
        <div class="section-title">
          <span>${d.hand.icon} ${esc(d.hand.name)}</span>
          <span class="tile-cue">подробнее <span class="chev">›</span></span>
        </div>
        <div class="muted-note" style="margin:0 0 6px">${esc(d.hand.desc)}</div>
        <p class="block-text">${esc(d.hand.summary)}</p>
      </div>
      <div class="glass-card compact clickable-tile" data-palm-kind="synthesis">
        <div class="block-head"><span>✨ Сводный разбор ладони</span><span class="tile-cue">весь портрет <span class="chev">›</span></span></div>
        <p class="block-text">${esc(d.synthesis)}</p>
      </div>
      <div class="blocks-list">${linesHtml}</div>
    `;

    readBox.querySelectorAll('[data-palm-kind]').forEach(el => {
      bindTileClick(el, () => openDetailSheet(M.getPalmistryDetail(el.dataset.palmKind, null, d)));
    });
    readBox.querySelectorAll('[data-palm-read]').forEach(el => {
      const l = d.lines[Number(el.dataset.palmRead)];
      bindTileClick(el, () => openDetailSheet(M.getPalmistryDetail('line', l, d)));
    });
  }

  function decodeAndDownscaleFile(file) {
    return new Promise((resolve, reject) => {
      const finishBitmap = (src, w, h, cleanup) => {
        try {
          const maxDim = 900;
          const scale = Math.min(1, maxDim / Math.max(w || 1, h || 1));
          const c = document.createElement('canvas');
          c.width = Math.max(64, Math.round((w || 320) * scale));
          c.height = Math.max(64, Math.round((h || 400) * scale));
          c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
          if (cleanup) cleanup();
          resolve(c);
        } catch (err) {
          if (cleanup) cleanup();
          reject(err);
        }
      };

      if (typeof createImageBitmap === 'function') {
        createImageBitmap(file)
          .then(bmp => finishBitmap(bmp, bmp.width, bmp.height, () => { try { bmp.close(); } catch (_) {} }))
          .catch(() => fallbackFileReader());
      } else {
        fallbackFileReader();
      }

      function fallbackFileReader() {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => finishBitmap(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
          img.onerror = () => reject(new Error('Не удалось декодировать изображение.'));
          img.src = reader.result;
        };
        reader.onerror = () => reject(new Error('Не удалось прочитать файл.'));
        reader.readAsDataURL(file);
      }
    });
  }

  let palmCamWatchdog = null;

  function stopPalmCamera() {
    if (palmCamWatchdog) { clearTimeout(palmCamWatchdog); palmCamWatchdog = null; }
    if (palmStream) {
      palmStream.getTracks().forEach(t => t.stop());
      palmStream = null;
    }
    const videoEl = document.getElementById('palm-video');
    if (videoEl) videoEl.srcObject = null;
    const camBox = document.getElementById('palm-camera-box');
    if (camBox) camBox.classList.add('hidden');
  }

  function initPalmistryTab() {
    const photoInput = document.getElementById('palm-photo-input');
    const liveCamBtn = document.getElementById('palm-live-cam-btn');
    const camBox = document.getElementById('palm-camera-box');
    const videoEl = document.getElementById('palm-video');
    const shutterBtn = document.getElementById('palm-shutter-btn');
    const cancelBtn = document.getElementById('palm-cam-cancel');
    const toggleBtn = document.getElementById('palm-toggle-overlay');
    const rescanBtn = document.getElementById('palm-rescan-btn');
    const errEl = document.getElementById('palm-error');

    const camUnsupportedMsg = 'Telegram на этом телефоне не отдаёт живой видеопоток камеры — снимите ладонь обычной камерой и загрузите кнопкой выше.';

    async function handlePalmFile(inputEl) {
      const file = inputEl.files && inputEl.files[0];
      inputEl.value = '';
      if (!file) return;
      errEl.classList.add('hidden');
      stopPalmCamera();
      try {
        const scaledCanvas = await decodeAndDownscaleFile(file);
        runPalmScanOnSource(scaledCanvas);
      } catch (err) {
        errEl.textContent = err.message || 'Не удалось обработать фото ладони.';
        errEl.classList.remove('hidden');
      }
    }

    if (photoInput && !photoInput.dataset.bound) {
      photoInput.dataset.bound = '1';
      photoInput.addEventListener('change', () => handlePalmFile(photoInput));

      liveCamBtn.addEventListener('click', async () => {
        errEl.classList.add('hidden');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          errEl.textContent = camUnsupportedMsg;
          errEl.classList.remove('hidden');
          return;
        }
        try {
          stopPalmCamera();
          try {
            palmStream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: 'environment' } },
              audio: false,
            });
          } catch (_) {
            palmStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          }
          videoEl.setAttribute('playsinline', '');
          videoEl.setAttribute('webkit-playsinline', '');
          videoEl.muted = true;
          videoEl.srcObject = palmStream;
          camBox.classList.remove('hidden');
          document.getElementById('palm-result-wrap').classList.add('hidden');
          try { await videoEl.play(); } catch (_) {}
          haptic('light');

          // 3-second watchdog: if Telegram WebView stalls stream (videoWidth === 0), close cleanly & inform user
          palmCamWatchdog = setTimeout(() => {
            if (!videoEl.videoWidth || !videoEl.videoHeight) {
              stopPalmCamera();
              errEl.textContent = camUnsupportedMsg;
              errEl.classList.remove('hidden');
            }
          }, 3000);
        } catch (_) {
          stopPalmCamera();
          errEl.textContent = camUnsupportedMsg;
          errEl.classList.remove('hidden');
        }
      });

      shutterBtn.addEventListener('click', () => {
        if (!videoEl.videoWidth || !videoEl.videoHeight) {
          stopPalmCamera();
          errEl.textContent = camUnsupportedMsg;
          errEl.classList.remove('hidden');
          return;
        }
        const snap = document.createElement('canvas');
        snap.width = videoEl.videoWidth;
        snap.height = videoEl.videoHeight;
        snap.getContext('2d').drawImage(videoEl, 0, 0);
        stopPalmCamera();
        runPalmScanOnSource(snap);
      });

      cancelBtn.addEventListener('click', () => stopPalmCamera());

      toggleBtn.addEventListener('click', () => {
        showPalmOverlay = !showPalmOverlay;
        toggleBtn.textContent = showPalmOverlay ? '👁 Скрыть разметку линий' : '👁 Показать разметку линий';
        drawPalmCanvas();
        haptic('selection');
      });

      rescanBtn.addEventListener('click', () => {
        document.getElementById('palm-result-wrap').classList.add('hidden');
        lastPalmImage = null;
        lastPalmScan = null;
        document.getElementById('palm-scan-badge').textContent = 'Авто-распознавание';
        haptic('light');
      });
    }

    renderPalmistry();
  }

  // ==================== BOOT ====================
  initStarfield();
  initSignStrip();
  initCompatSelects();
  loadedTabs.today = true;
  loadToday(currentSign);
  const startTab = resolveInitialTab();
  switchTab(startTab, true);
})();
