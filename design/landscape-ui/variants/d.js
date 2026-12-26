/* =========================================================
   Malines — Variant D · DESERT ARCADE
   Single-page shell, routing, state and renderers for 8 screens
   ========================================================= */
(() => {
  'use strict';

  window.__variant = 'd';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const M = window.M;
  const esc = M.esc;
  const fmt = M.fmt;
  const signed = M.signed;
  const signedMoney = M.signedMoney;
  const clamp = M.clamp;
  const clone = M.clone;

  const body = document.body;
  const view = $('#view');
  const dock = $('#dock');
  const toastEl = $('#toast');
  const device = $('#device');
  const fullBtn = $('#fullBtn');
  const params = new URLSearchParams(location.search);

  const SCREEN_IDS = ['home', 'welcome', 'map', 'companies', 'chat', 'cities', 'army', 'state'];
  const SCREEN_META = {};
  M.screens.forEach((s) => { SCREEN_META[s.id] = s; });

  const C = { cobalt: '#1f43d9', terra: '#e9552d', teal: '#159a86', sun: '#f4b83e' };
  const AV_TONES = [C.cobalt, C.terra, C.teal, C.sun];

  /* ================= URL preview params ================= */

  if (params.get('plain') === '1') body.classList.add('plain');
  if (params.get('instant') === '1') body.classList.add('instant');

  /* ================= Toast ================= */

  let toastTimer = 0;
  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  /* ================= Device fitting & fullscreen ================= */

  const OUTER_W = 862;
  const OUTER_H = 408;

  function immersive() {
    return body.classList.contains('plain') || body.classList.contains('full') || !!document.fullscreenElement;
  }

  function fit() {
    if (immersive()) { device.style.transform = ''; return; }
    const margin = 44;
    const s = Math.min((window.innerWidth - margin) / OUTER_W, (window.innerHeight - margin) / OUTER_H, 1);
    device.style.transform = `scale(${Math.max(0.3, s)})`;
  }

  function updateFullBtn() {
    const on = body.classList.contains('full') || !!document.fullscreenElement;
    fullBtn.classList.toggle('is-on', on);
    fullBtn.setAttribute('aria-pressed', String(on));
    fullBtn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
    fullBtn.title = on ? 'Exit fullscreen' : 'Fullscreen';
  }

  async function toggleFull() {
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch (_) { /* noop */ }
      return;
    }
    if (body.classList.contains('full') && !document.fullscreenElement) {
      body.classList.remove('full');
      updateFullBtn();
      fit();
      toast('Windowed');
      return;
    }
    try {
      if (!document.documentElement.requestFullscreen) throw new Error('unsupported');
      await document.documentElement.requestFullscreen();
    } catch (_) {
      body.classList.add('full');
      updateFullBtn();
      fit();
      toast('Fullscreen');
    }
  }

  fullBtn.addEventListener('click', toggleFull);
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      body.classList.add('full');
      toast('Fullscreen · press Esc to exit');
    } else {
      body.classList.remove('full');
    }
    updateFullBtn();
    fit();
  });
  updateFullBtn();
  fit();
  window.addEventListener('resize', fit);

  /* ================= Small helpers ================= */

  const ic = (name, cls = '') => `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const money = (n) => `${(Math.round(n * 10) / 10).toFixed(1)}M`;
  const pct = (n) => `${Math.round(n)}%`;
  const initials = (name) => String(name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'SA';
  const two = (n) => String(n).padStart(2, '0');
  const clockStr = (mins) => `${two(Math.floor(mins / 60) % 24)}:${two(mins % 60)}`;
  const signedPct = (n) => (!n ? '±0' : (n > 0 ? '+' : '−') + Math.abs(n));

  const SECTOR_ICONS = {
    energy: 'energy', industry: 'industry', agri: 'agri', infra: 'infra', trade: 'trade', finance: 'finance',
    Energy: 'energy', Transport: 'trade', Industry: 'industry',
  };

  const BUDGETS = {
    low: { label: 'Low', cost: 0.4, approval: -6, unrest: 5 },
    standard: { label: 'Standard', cost: 0.8, approval: 0, unrest: 0 },
    high: { label: 'High', cost: 1.4, approval: 7, unrest: -4 },
  };

  const CITIZEN_ACTIONS = {
    'Al-Olaya': 'Road repair review',
    'Al-Batha': 'Water mains briefing',
    'Al-Sinaiyah': 'Wage subsidy hearing',
  };

  const LABEL_POS = { riyadh: 'bottom', jeddah: 'bottom', medina: 'bottom', dammam: 'top', buraydah: 'right', tabuk: 'top', hail: 'right', abha: 'bottom', najran: 'bottom' };
  const P_NODE = {
    tabuk:   { x: 27.10, y: 18.60, lab: 'left' },
    hail:    { x: 47.74, y: 15.50, lab: 'right' },
    qassim:  { x: 42.58, y: 34.11, lab: 'left' },
    eastern: { x: 74.84, y: 35.66, lab: 'bottom' },
    hejaz:   { x: 21.94, y: 51.16, lab: 'bottom' },
    riyadh:  { x: 52.90, y: 51.16, lab: 'bottom' },
    asir:    { x: 34.84, y: 79.84, lab: 'left' },
    najran:  { x: 61.94, y: 80.62, lab: 'right' },
  };

  const BLOCK_RECT = {
    olaya:    { left: 60.00, top: 29.00, w: 27.00, h: 20.00 },
    sinaiyah: { left: 55.00, top: 72.50, w: 26.00, h: 19.00 },
    batha:    { left: 38.50, top: 47.00, w: 19.00, h: 20.50 },
    malaz:    { left: 76.00, top: 51.00, w: 18.00, h: 19.00 },
    hukm:     { left: 18.50, top: 44.00, w: 17.00, h: 24.00 },
  };

  function rankFor(level) {
    if (level >= 50) return 'Command Sergeant Major';
    if (level >= 40) return 'First Sergeant';
    if (level >= 30) return 'Master Sergeant';
    if (level >= 20) return 'Sergeant First Class';
    if (level >= 10) return 'Staff Sergeant';
    return 'Sergeant';
  }

  function rankShort(s) {
    return `${s.rank} · ${s.role}`;
  }

  /* ================= Screen state ================= */

  function initScreen(id) {
    switch (id) {
      case 'welcome':
        return { step: 0, name: 'Faisal', dynasty: 'Al-Saud', code: '', err: '', errMsg: '' };
      case 'map':
        return { cityId: 'riyadh', treasury: M.meta.treasury, decisions: clone(M.decisions) };
      case 'companies':
        return { treasury: M.meta.treasury, companies: clone(M.companies), selectedId: M.companies[0].id, coName: '', sectorId: 'energy', scaleId: 'small', err: '', nextId: 1, scrollListTop: false };
      case 'chat':
        return { chatId: M.chats[0].id, chats: clone(M.chats), draft: '', clock: 21 * 60 + 41 };
      case 'cities':
        return { districtId: 'olaya', districts: clone(M.districts), tier: 'standard', treasury: M.meta.treasury, flash: '' };
      case 'army':
        return { tab: 'roster', soldiers: clone(M.soldiers), divisions: clone(M.divisions), soldierId: 'khalid', divisionId: 'royal', treasury: M.meta.treasury, deployed: new Set(), flagId: null };
      case 'state':
        return { tab: 'provinces', provinceId: 'riyadh', factionId: 'court', selected: new Set(), provinces: clone(M.provinces), stability: M.meta.stability, treasury: M.meta.treasury, overviewOpen: false };
      default:
        return {};
    }
  }

  let SCREEN = 'home';
  let S = initScreen('home');
  let pendingFocus = null;
  let enterAnim = true;

  /* ================= HUD + routing ================= */

  function hudFor(id) {
    if (id === 'map' || id === 'companies' || id === 'army') return { treasury: S.treasury };
    if (id === 'cities') {
      const avg = S.districts.reduce((a, d) => a + d.unrest, 0) / S.districts.length;
      return { treasury: S.treasury, unrest: avg };
    }
    if (id === 'state') return { treasury: S.treasury, stability: S.stability, unrest: M.nationalUnrest(S.provinces) };
    return {};
  }

  function paintHud(v = {}) {
    $('#hudTreasury').textContent = money(v.treasury ?? M.meta.treasury);
    $('#hudStability').textContent = pct(v.stability ?? M.meta.stability);
    $('#hudUnrest').textContent = pct(v.unrest ?? M.meta.unrest);
  }

  function syncDock() {
    $$('.dock-btn', dock).forEach((b) => {
      const on = b.dataset.screen === SCREEN;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  function screenFromHash() {
    const m = (location.hash || '').match(/^#\/?([a-z]+)/i);
    if (!m) return null;
    const id = m[1].toLowerCase();
    return SCREEN_IDS.includes(id) ? id : null;
  }

  function showScreen(id, opts = {}) {
    if (!SCREEN_IDS.includes(id)) return;
    const changed = id !== SCREEN;
    if (changed) {
      SCREEN = id;
      S = initScreen(id);
      pendingFocus = null;
      enterAnim = !body.classList.contains('instant');
    }
    if (opts.reset) { S = initScreen(id); enterAnim = false; }
    render();
    if (opts.hash !== false) {
      const want = '#/' + id;
      if (location.hash !== want) {
        if (opts.replace) history.replaceState(null, '', location.pathname + location.search + want);
        else location.hash = want;
      }
    }
  }

  function go(id, msg) {
    if (!SCREEN_IDS.includes(id)) return;
    if (id === SCREEN) {
      if (msg) toast(msg);
      return;
    }
    showScreen(id);
    if (msg) toast(msg);
  }

  /* ================= Render pipeline ================= */

  function render() {
    const meta = SCREEN_META[SCREEN];
    $('#hudKicker').textContent = meta ? meta.kicker : 'Malines';
    $('#hudScreen').textContent = meta ? meta.label : 'Home';
    const fn = RENDER[SCREEN];
    view.innerHTML = fn ? fn() : '';
    paintHud(hudFor(SCREEN));
    syncDock();
    view.classList.remove('enter');
    if (enterAnim) {
      void view.offsetWidth;
      view.classList.add('enter');
      enterAnim = false;
    }
    postRender();
  }

  function postRender() {
    if (pendingFocus) {
      const key = pendingFocus;
      pendingFocus = null;
      const el = view.querySelector(`[data-key="${key}"]`);
      if (el) {
        try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
      }
    }
    if (SCREEN === 'chat') {
      const m = view.querySelector('.msgs');
      if (m) m.scrollTop = m.scrollHeight;
    }
    if (SCREEN === 'companies' && S.scrollListTop) {
      const l = view.querySelector('.co-list');
      S.scrollListTop = false;
      if (l) l.scrollTop = 0;
    }
    if (SCREEN === 'state' && S.overviewOpen) {
      const dlg = view.querySelector('.ov-sheet');
      if (dlg) dlg.focus({ preventScroll: true });
    }
  }

  function setToastLater(msg) {
    if (!msg) return;
    if (body.classList.contains('instant')) { toast(msg); return; }
    setTimeout(() => toast(msg), 140);
  }

  /* ================= Shared inline art ================= */

  function homeArt() {
    return `<svg viewBox="0 0 304 184" aria-hidden="true" focusable="false">
      <g stroke="#f4b83e" stroke-width="4" stroke-linecap="round">
        <path d="M212 3v8M212 107v8M157 58h8M259 58h8M173 19l5 6M246 91l5 6M251 19l-5 6M178 91l-5 6"/>
      </g>
      <circle cx="212" cy="58" r="44" fill="#f4b83e" stroke="#17161a" stroke-width="3.2"/>
      <circle cx="212" cy="58" r="32" fill="none" stroke="#17161a" stroke-width="2.2" stroke-dasharray="1.5 7" stroke-linecap="round"/>
      <path d="M48 184C88 134 140 128 184 150c38-22 84-18 122 10v24z" fill="#f4b83e" stroke="#17161a" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M138 184c32-28 84-32 118-16 24-10 44-6 56 4v12z" fill="#e9552d" stroke="#17161a" stroke-width="3.2" stroke-linejoin="round"/>
      <g fill="none" stroke="#17161a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M96 149 118 78l22 71M103 123h30M108 106h20M113 89h10"/>
        <path d="M104 137l20-15M132 137l-20-15" stroke-width="2.4"/>
      </g>
      <circle cx="118" cy="76" r="5" fill="#e9552d" stroke="#17161a" stroke-width="2.6"/>
      <g fill="none" stroke="#17161a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M276 150c-2-18-1-34 4-48"/>
        <path d="M280 102c-12-9-23-8-32 2 10 1 19 5 26 11M280 102c3-13 13-20 27-19-4 10-11 17-20 21M280 102c-10-11-21-13-33-7 9 4 16 9 22 16M280 102c8-11 19-15 32-9-8 7-15 12-24 15"/>
      </g>
      <path d="M66 60l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff3df"/>
      <path d="M262 28l2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4 6-2.4z" fill="#f4b83e"/>
      <circle cx="34" cy="116" r="4" fill="#fff3df"/>
      <circle cx="164" cy="32" r="3" fill="#f4b83e"/>
    </svg>`;
  }

  function welCrownArt() {
    return `<svg viewBox="0 0 64 52" aria-hidden="true" focusable="false">
      <path d="M8 18l12 11L32 8l12 21 12-11-4 26H12z" fill="#f4b83e" stroke="#17161a" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M13 44h38" stroke="#17161a" stroke-width="3.4" stroke-linecap="round"/>
      <circle cx="8" cy="17" r="3.8" fill="#e9552d" stroke="#17161a" stroke-width="2.6"/>
      <circle cx="32" cy="7" r="3.8" fill="#e9552d" stroke="#17161a" stroke-width="2.6"/>
      <circle cx="56" cy="17" r="3.8" fill="#e9552d" stroke="#17161a" stroke-width="2.6"/>
    </svg>`;
  }

  /* ================= RENDER: Home ================= */

  function renderHome() {
    const m = M.meta;
    const stats = [
      { label: 'Treasury', value: money(m.treasury), icon: 'coin', dot: 'coin', go: 'companies', aria: `Treasury ${money(m.treasury)} — open Companies` },
      { label: 'Stability', value: pct(m.stability), icon: 'shield', dot: 'shield', go: 'state', aria: `Stability ${pct(m.stability)} — open State` },
      { label: 'Unrest', value: pct(m.unrest), icon: 'flame', dot: 'flame', go: 'state', aria: `Unrest ${pct(m.unrest)} — open State` },
    ];
    const tiles = [
      { id: 'map', label: 'Map', icon: 'map', tone: 'cobalt' },
      { id: 'companies', label: 'Companies', icon: 'company', tone: 'terra' },
      { id: 'chat', label: 'Chat', icon: 'chat', tone: 'teal' },
      { id: 'cities', label: 'Cities', icon: 'city', tone: 'sun' },
      { id: 'army', label: 'Army', icon: 'army', tone: 'terra' },
      { id: 'state', label: 'State', icon: 'state', tone: 'cobalt' },
      { id: 'welcome', label: 'Welcome', icon: 'welcome', tone: 'teal' },
    ];
    const tileMsg = {
      map: 'Kingdom map opened · 9 cities',
      companies: 'Companies ledger opened',
      chat: 'Crown Comms opened · 4 envoys online',
      cities: 'Riyadh city plan opened',
      army: 'Royal Armed Forces opened',
      state: 'Internal security opened',
      welcome: 'Welcome · found your dynasty',
    };

    return `<section class="scr home-scr" aria-label="Home">
      <div class="marquee card">
        <div class="mq-art">${homeArt()}</div>
        <div class="mq-copy">
          <span class="mq-kicker">${ic('star')} A Game of Alternate History</span>
          <h2 class="mq-word" aria-label="Malines">Malines</h2>
          <p class="mq-flavor flavor">“${esc(m.quote)}”</p>
          <div class="mq-meta">
            <span class="mq-chip">${ic('star')} ${esc(m.date)}</span>
            <span class="mq-chip line">Kingdom of Saudi Arabia</span>
          </div>
          <div class="mq-actions">
            <button class="btn" type="button" data-act="go" data-id="map" data-msg="Campaign resumed · 14 March 1958 · Riyadh">
              ${ic('play')}<span>Continue</span><span class="sub">14 MAR</span>
            </button>
            <button class="btn terra" type="button" data-act="go" data-id="welcome" data-msg="New campaign · found your dynasty">
              <span>New Campaign</span>${ic('arrow')}
            </button>
          </div>
        </div>
      </div>

      <div class="home-side">
        <div class="stat-row" aria-label="Kingdom at a glance">
          ${stats.map((s) => `<button class="stat-sticker" type="button" data-act="go" data-id="${s.go}" aria-label="${esc(s.aria)}">
            <span class="stat-top"><span class="stat-dot ${s.dot}">${ic(s.icon)}</span><span class="lab">${s.label}</span></span>
            <span class="stat-val">${s.value}</span>
          </button>`).join('')}
        </div>
        <div class="quick-grid" aria-label="Quick navigation">
          ${tiles.map((t) => `<button class="qtile ${t.tone}" type="button" data-act="go" data-id="${t.id}" data-msg="${esc(tileMsg[t.id] || '')}" aria-label="${t.label}">
            <span class="qtile-ico">${ic(t.icon)}</span><span>${t.label}</span>
          </button>`).join('')}
          <a class="qtile sun" href="index.html" aria-label="Concepts gallery">
            <span class="qtile-ico">${ic('star')}</span><span>Gallery</span>
          </a>
        </div>
        <div class="home-quote">
          <span class="hq-star">${ic('star')}</span>
          <div class="hq-txt">
            <span class="flavor">“${esc(m.quote)}”</span>
            <span class="lab">Riyadh · ${esc(m.shortDate)} · v${esc(m.version)}</span>
          </div>
        </div>
      </div>
    </section>`;
  }

  /* ================= RENDER: Welcome ================= */

  const WEL_STEPS = [
    { short: 'Ruler', label: 'Choose your ruler', question: 'Who takes the throne?' },
    { short: 'Seal', label: 'Seal the charter', question: 'Seal the court charter' },
    { short: 'Oath', label: 'Take the oath', question: 'The oath of office' },
  ];
  const HOUSES = ['Al-Saud', 'Al-Rashid', 'Al-Jiluwi'];

  function welMsgHtml() {
    if (!S.errMsg) return '';
    return `${ic('info')}<span>${esc(S.errMsg)}</span>`;
  }

  function renderWelcome() {
    const step = S.step;
    const ws = WEL_STEPS[step];
    const errCls = (key) => (S.err === key ? ' has-err' : '');
    let bodyHtml = '';

    if (step === 0) {
      bodyHtml = `
        <div class="form-grid">
          <div class="field">
            <label class="lab" for="welName">${ic('pen')} Ruler name</label>
            <input class="inp${errCls('name')}" id="welName" data-key="welName" data-model="name" type="text" maxlength="24" autocomplete="off" spellcheck="false" placeholder="e.g. Faisal" value="${esc(S.name)}" aria-invalid="${S.err === 'name'}" aria-describedby="welMsg" />
          </div>
          <div class="field">
            <label class="lab" for="welDyn">${ic('crown')} Dynasty</label>
            <input class="inp${errCls('dynasty')}" id="welDyn" data-key="welDyn" data-model="dynasty" type="text" maxlength="24" autocomplete="off" spellcheck="false" placeholder="e.g. Al-Saud" value="${esc(S.dynasty)}" aria-invalid="${S.err === 'dynasty'}" aria-describedby="welMsg" />
          </div>
        </div>
        <div class="house-row">
          <span class="lab">Great houses</span>
          ${HOUSES.map((h, i) => `<button class="chip-btn${S.dynasty === h ? ' is-on' : ''}" type="button" data-act="wel-house" data-house="${esc(h)}" data-key="house-${i}" aria-pressed="${S.dynasty === h}">${esc(h)}</button>`).join('')}
        </div>
        <div class="form-msg" id="welMsg" role="status" aria-live="polite">${welMsgHtml()}</div>
        <p class="wel-hint"><span class="flavor">“${esc(M.meta.quote)}”</span> — every reign starts with a name. Your court will address you as <b>Emir ${esc(S.name.trim() || '…')} of House ${esc(S.dynasty.trim() || '…')}</b>.</p>`;
    } else if (step === 1) {
      bodyHtml = `
        <div class="code-wrap">
          <div class="field">
            <label class="lab" for="welCode">${ic('lock')} Seal code</label>
            <input class="inp code${errCls('code')}" id="welCode" data-key="welCode" data-model="code" type="text" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••" value="${esc(S.code)}" aria-invalid="${S.err === 'code'}" aria-describedby="welMsg" />
          </div>
          <div class="code-side">
            <button class="chip-btn" type="button" data-act="wel-stamp">Stamp 1958</button>
            <p class="flavor">Every charter is sealed with a four-digit year. The court notary whispers: 1958.</p>
          </div>
        </div>
        <div class="form-msg" id="welMsg" role="status" aria-live="polite">${welMsgHtml()}</div>
        <p class="wel-hint">The seal binds House <b>${esc(S.dynasty.trim() || '…')}</b> to the charter and unlocks the treasury for <b>Emir ${esc(S.name.trim() || '…')}</b>. Four digits, no letters.</p>`;
    } else {
      bodyHtml = `
        <div class="oath-card">
          <div class="oath-av" aria-hidden="true">${esc(initials(S.name))}</div>
          <div class="oath-txt">
            <span class="lab">Emir-elect · Riyadh · ${esc(M.meta.date)}</span>
            <span class="oath-name">${esc(S.name)} of House ${esc(S.dynasty)}</span>
            <span class="oath-meta">Charter sealed ${'•'.repeat(S.code.length || 4)} · Treasury ${money(M.meta.treasury)} · Stability ${pct(M.meta.stability)}</span>
          </div>
          <span class="sticker cobalt" style="margin-left:auto;transform:rotate(3deg)">Ready</span>
        </div>
        <p class="oath-quote flavor">“I swear before God and the people to guard the Kingdom, its faith, and its oil — and to write this chapter of history <span>my own way</span>.”</p>
        <p class="wel-hint">Taking the oath opens the <b>Kingdom Map</b> with nine cities, three royal decisions, and your first treasury of <b>${money(M.meta.treasury)}</b>.</p>`;
    }

    const nextLabel = step === 0 ? `Continue ${ic('arrow')}` : step === 1 ? `Review oath ${ic('arrow')}` : `Begin reign ${ic('arrow')}`;

    return `<section class="scr welcome-scr" aria-label="Welcome onboarding">
      <aside class="wel-aside card">
        <div class="wel-top">
          <div>
            <div class="wel-word" aria-label="Malines">Malines</div>
            <div class="wel-sub">Kingdom of Saudi Arabia</div>
          </div>
          <span class="wel-crown" aria-hidden="true">${welCrownArt()}</span>
        </div>
        <p class="wel-quote flavor">“${esc(M.meta.quote)}”</p>
        <ol class="wel-steps" aria-label="Onboarding steps">
          ${WEL_STEPS.map((st, i) => {
            const cls = i === step ? ' is-current' : i < step ? ' is-done' : '';
            return `<li><button class="wel-step${cls}" type="button" data-act="wel-step" data-step="${i}" ${i === step ? 'aria-current="step"' : ''}>
              <span class="n">${i < step ? '✓' : i + 1}</span><span>${esc(st.label)}</span>
              <span class="st">${i < step ? 'Done' : i === step ? 'Now' : `0${i + 1}`}</span>
            </button></li>`;
          }).join('')}
        </ol>
      </aside>

      <form class="wel-main card" data-form="welcome" novalidate>
        <header class="wel-head">
          <span class="step-chip">Step ${step + 1} of 3 · ${esc(ws.short)}</span>
          <h2 class="wel-q">${esc(ws.question)}</h2>
          <span class="lab wel-date">${esc(M.meta.shortDate)}</span>
        </header>
        <div class="wel-body">${bodyHtml}</div>
        <footer class="wel-foot">
          <button class="btn ghost sm" type="button" data-act="wel-back" ${step === 0 ? 'disabled' : ''}>${ic('back')} Back</button>
          ${step < 2 ? `<button class="skip" type="button" data-act="go" data-id="home">Skip intro</button>` : ''}
          <span class="spacer"></span>
          <button class="btn ${step === 2 ? 'terra' : 'blue'} big" type="submit" data-key="welNext">${nextLabel}</button>
        </footer>
      </form>
    </section>`;
  }

  /* ================= RENDER: Map ================= */

  function mapSvg() {
    return `<svg class="map-svg" viewBox="0 0 438 253" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="d-seaDots" width="11" height="11" patternUnits="userSpaceOnUse">
          <circle cx="2.2" cy="2.2" r="1.2" fill="#ffffff" opacity="0.42"/>
        </pattern>
      </defs>
      <rect width="438" height="253" fill="#9fe0d6"/>
      <rect width="438" height="253" fill="url(#d-seaDots)"/>
      <g fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.85">
        <path d="M16 148q7-7 14 0t14 0M48 128q6-6 12 0t12 0M356 122q6-6 12 0t12 0M398 182q7-7 14 0t14 0M20 62q6-6 12 0t12 0M372 26q6-6 12 0t12 0M70 206q6-6 12 0t12 0"/>
      </g>
      <path d="M0 194C28 184 52 190 70 213C80 227 96 240 110 253H0Z" fill="#f8e3bd" stroke="#17161a" stroke-width="3" stroke-linejoin="round"/>
      <path d="M16 214q7-9 14 0M34 224q7-9 14 0M14 238q6-8 12 0" fill="none" stroke="#d9a441" stroke-width="2.4" stroke-linecap="round"/>
      <text x="24" y="208" font-family="Cairo, sans-serif" font-weight="800" font-size="8.5" letter-spacing="1.4" fill="#8a6f4a">EGYPT</text>
      <path d="M100 80c-2-26 22-46 52-52 28-8 58-8 82 0 20 6 34 18 52 24 16-8 42 0 56 18 12 16 10 32 2 46-10 14 8 26 8 44 0 18-16 32-26 46-12 16-32 28-56 34-16 6-32 4-46 0-18 6-40 2-56-10-14-12-16-32-24-48-14-14-36-28-36-52 0-20-8-30-8-50z" fill="#ffd98a" stroke="#17161a" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M160 112c26 6 54 4 78-8M176 138c24 4 44 2 62-6M154 160c22 10 46 16 72 16" fill="none" stroke="#f2b655" stroke-width="3" stroke-linecap="round"/>
      <g fill="none" stroke="#d99a3c" stroke-width="2.6" stroke-linecap="round">
        <path d="M252 172q10-10 20 0M274 168q10-10 20 0M300 174q10-10 20 0M262 184q10-10 20 0M286 188q10-10 20 0"/>
      </g>
      <text x="262" y="204" font-family="Cairo, sans-serif" font-weight="800" font-size="8" letter-spacing="1.2" fill="#a4702a" transform="rotate(-4 262 204)">RUB' AL KHALI</text>
      <g transform="translate(294 144)" fill="none" stroke="#17161a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M0 20c0-10 1-18 4-25"/>
        <path d="M4-5c-6-5-12-4-17 1 5 1 10 3 14 6M4-5c2-7 7-10 14-9-2 5-6 8-10 10M4-5c-5-6-11-7-17-3 5 2 9 5 12 8M4-5c5-6 10-7 16-4-4 4-8 6-13 7"/>
      </g>
      <g transform="translate(346 190)" fill="none" stroke="#17161a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 26 0 26 4 6h10l4 20h-9M2 26 11 4M16 26 7 4M5 18h8M6.5 12h5"/>
      </g>
      <g transform="translate(70 160)" stroke="#17161a" stroke-linecap="round" stroke-linejoin="round">
        <path d="M-18 14h36l-7 10h-22z" fill="#e9552d" stroke-width="2.6"/>
        <path d="M0 14V-16" fill="none" stroke-width="2.4"/>
        <path d="M2-15c11 0 17 6 19 15 0 6-2 10-6 14H2z" fill="#fff3df" stroke-width="2.6"/>
        <path d="M-2-6c-7 2-11 8-12 16h12z" fill="#fff3df" stroke-width="2.6"/>
      </g>
      <text x="84" y="144" font-family="Cairo, sans-serif" font-weight="800" font-size="9" letter-spacing="2.4" fill="#1f6b63" transform="rotate(-72 84 144)">RED SEA</text>
      <text x="392" y="122" font-family="Cairo, sans-serif" font-weight="800" font-size="9" letter-spacing="2.2" fill="#1f6b63" transform="rotate(68 392 122)">ARABIAN GULF</text>
      <g transform="translate(404 34)">
        <circle r="15" fill="#fffaf0" stroke="#17161a" stroke-width="2.4"/>
        <path d="M0-10 4 3H-4Z" fill="#e9552d" stroke="#17161a" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M0 10V4" stroke="#17161a" stroke-width="2.4" stroke-linecap="round"/>
        <text x="0" y="-18" text-anchor="middle" font-family="Cairo, sans-serif" font-weight="800" font-size="8.5" fill="#17161a">N</text>
      </g>
    </svg>`;
  }

  function cityPin(c) {
    const on = c.id === S.cityId;
    return `<button class="pin lp-${LABEL_POS[c.id] || 'bottom'}${c.capital ? ' is-capital' : ''}${on ? ' is-on' : ''}" type="button" data-act="map-city" data-id="${c.id}" data-key="pin-${c.id}" style="left:${c.x}%;top:${c.y}%" aria-pressed="${on}" aria-label="${esc(c.name)} — ${esc(c.region)}, ${c.capital ? 'capital, ' : ''}loyalty ${c.loyalty}%, garrison ${fmt(c.garrison)}" title="${esc(c.name)} · ${esc(c.note)}">
      <span class="pin-core">${c.capital ? ic('star') : '<i class="pin-dot"></i>'}</span>
      <span class="pin-lab">${esc(c.name)}</span>
    </button>`;
  }

  function renderMap() {
    const c = M.cities.find((x) => x.id === S.cityId) || M.cities[0];
    const funded = S.decisions.filter((d) => d.funded).length;

    const decisions = S.decisions.map((d) => {
      const btn = d.funded
        ? `${ic('check')}<span>Funded</span>`
        : `${ic('plus')}<span>Fund ${d.cost.toFixed(1)}M</span>`;
      return `<div class="dec-row${d.funded ? ' is-on' : ''}">
        <div class="dec-info">
          <span class="dec-name" title="${esc(d.title)}">${esc(d.title)}</span>
          <span class="dec-fx">${esc(d.cat)} · ${esc(d.effect)}</span>
        </div>
        <button class="dec-btn${d.funded ? ' is-on' : ''}" type="button" data-act="map-decide" data-id="${d.id}" data-key="dec-${d.id}" aria-pressed="${d.funded}" aria-label="${esc(d.title)} — ${d.funded ? 'funded, withdraw funding' : 'fund for ' + d.cost.toFixed(1) + ' million'}" title="${d.funded ? 'Withdraw funding' : `Fund for ${d.cost.toFixed(1)}M`}">${btn}</button>
      </div>`;
    }).join('');

    return `<section class="scr map-scr" aria-label="Kingdom map">
      <div class="map-card card">
        ${mapSvg()}
        <div class="map-pins">
          ${M.cities.map(cityPin).join('')}
        </div>
        <span class="sticker map-badge">${ic('map')} Arabian Peninsula · 9 cities</span>
        <span class="map-key">${ic('star')} Capital · tap a pin</span>
      </div>

      <div class="map-side">
        <article class="dossier card" aria-live="polite" aria-label="City dossier">
          <div class="dos-head">
            <div class="dos-id">
              <span class="sticker cobalt">${esc(c.region)}</span>
              ${c.capital ? `<span class="sticker">${ic('star')} Capital</span>` : ''}
              <h2 class="dos-name" data-key="dosName">${esc(c.name)}</h2>
            </div>
            <div class="dos-pop"><span class="lab">Population</span><b>${esc(c.popShort)}</b></div>
          </div>
          <div class="dos-row">
            <div class="dos-loy">
              <div class="dos-loy-top"><span class="lab">Loyalty</span><b>${pct(c.loyalty)}</b></div>
              <div class="bar teal" role="img" aria-label="Loyalty ${pct(c.loyalty)}"><i style="width:${c.loyalty}%"></i></div>
            </div>
            <div class="dos-garr"><span class="lab">Garrison</span><b>${fmt(c.garrison)}</b></div>
          </div>
          <div class="dos-foot">
            <span class="dos-gov"><span class="lab">Governor</span> ${esc(c.governor)}</span>
            <span class="dos-note flavor" title="${esc(c.note)}">“${esc(c.note)}”</span>
          </div>
        </article>

        <div class="decisions card">
          <div class="dec-head">
            <span class="dec-title">Royal Decisions</span>
            <span class="sticker ${funded ? 'teal' : 'cream'}">${funded} of ${S.decisions.length} funded</span>
          </div>
          <div class="dec-list">${decisions}</div>
        </div>
      </div>
    </section>`;
  }

  /* ================= RENDER: Companies ================= */

  function coIcon(co) {
    const sec = M.sectors.find((s) => s.name === co.sector || s.id === co.sector);
    return SECTOR_ICONS[co.sector] || (sec && SECTOR_ICONS[sec.id]) || 'company';
  }

  function renderCompanies() {
    const totalRev = S.companies.reduce((a, c) => a + c.revenue, 0);
    const active = S.companies.find((c) => c.id === S.selectedId) || S.companies[0];
    const sector = M.sectors.find((s) => s.id === S.sectorId) || M.sectors[0];
    const scale = M.scales.find((s) => s.id === S.scaleId) || M.scales[0];

    const rows = S.companies.map((co) => {
      const on = co.id === active.id;
      const tag = co.est === 1958 ? co.tag : co.tag;
      return `<button class="co-row${on ? ' is-on' : ''}" type="button" data-act="co-select" data-id="${co.id}" data-key="co-${co.id}" aria-pressed="${on}">
        <span class="co-ico">${ic(coIcon(co))}</span>
        <span class="co-info">
          <span class="co-name">${esc(co.name)}</span>
          <span class="co-meta">${esc(co.sector)} · Est. ${esc(String(co.est))} · ${esc(tag)}</span>
        </span>
        <span class="co-rev"><small>Revenue</small>${co.revenue.toFixed(1)}M</span>
      </button>`;
    }).join('');

    return `<section class="scr comp-scr" aria-label="Companies">
      <div class="ledger card">
        <div class="ledger-head">
          <div class="ledger-title"><span class="lab">Commerce · 14 March 1958</span><h2>Kingdom Holdings</h2></div>
          <div class="ledger-sums" aria-live="polite">
            <span class="sum-pill cobalt"><span class="lab">Treasury</span><b>${money(S.treasury)}</b></span>
            <span class="sum-pill teal"><span class="lab">Companies</span><b>${S.companies.length}</b></span>
            <span class="sum-pill sun"><span class="lab">Revenue</span><b>${totalRev.toFixed(1)}M</b></span>
          </div>
        </div>
        <div class="co-list no-scrollbar" role="group" aria-label="Company ledger">${rows}</div>
        <div class="co-detail" aria-live="polite">
          <span class="cd-ico">${ic(coIcon(active))}</span>
          <div class="cd-main">
            <span class="cd-name">${esc(active.name)}</span>
            <span class="cd-tags">${esc(active.tag)} · ${esc(active.sector)} · Est. ${esc(String(active.est))}</span>
            <span class="cd-note">“${esc(active.note)}”</span>
          </div>
          <div class="cd-rev"><b>${active.revenue.toFixed(1)}M</b><span class="lab">Revenue / yr</span></div>
        </div>
      </div>

      <form class="found card" data-form="company" novalidate>
        <div class="found-head"><h2>Found a Company</h2><span class="sticker terra">New venture</span></div>
        <div class="found-field">
          <label class="lab" for="coName">Company name</label>
          <input class="inp${S.err ? ' has-err' : ''}" id="coName" data-key="coName" data-model="coName" type="text" maxlength="28" autocomplete="off" spellcheck="false" placeholder="e.g. Riyadh Electric" value="${esc(S.coName)}" aria-invalid="${S.err ? 'true' : 'false'}" aria-describedby="coMsg" />
        </div>
        <div class="form-msg found-msg" id="coMsg" role="status" aria-live="polite">${S.errMsg ? `${ic('info')}<span>${esc(S.errMsg)}</span>` : ''}</div>
        <div>
          <span class="lab" id="coSectorLab">Sector · ${esc(sector.blurb)}</span>
          <div class="sec-grid" role="group" aria-labelledby="coSectorLab" style="margin-top:2px">
            ${M.sectors.map((s) => `<button class="sec-btn${s.id === S.sectorId ? ' is-on' : ''}" type="button" data-act="co-sector" data-id="${s.id}" data-key="sec-${s.id}" aria-pressed="${s.id === S.sectorId}" title="${esc(s.name)} — ${esc(s.blurb)}">${ic(SECTOR_ICONS[s.id])}<span>${esc(s.name)}</span></button>`).join('')}
          </div>
        </div>
        <div>
          <span class="lab" id="coScaleLab">Scale · output ${signedMoney(scale.output).replace('+', '+')} · jobs ${esc(scale.jobs)}</span>
          <div class="scale-row" role="group" aria-labelledby="coScaleLab" style="margin-top:2px">
            ${M.scales.map((sc) => `<button class="scale-btn${sc.id === S.scaleId ? ' is-on' : ''}" type="button" data-act="co-scale" data-id="${sc.id}" data-key="scale-${sc.id}" aria-pressed="${sc.id === S.scaleId}" title="${esc(sc.name)} scale · cost ${money(sc.cost)} · output +${sc.output.toFixed(1)}M · jobs ${esc(sc.jobs)} · unrest ${signed(sc.unrest)}">
            <b>${esc(sc.name)} · ${sc.cost.toFixed(1)}M</b><span>Output +${sc.output.toFixed(1)}M</span>
          </button>`).join('')}
          </div>
        </div>
        <div class="found-foot">
          <div class="found-sum"><b>${esc(scale.name)} scale · ${money(scale.cost)}</b><span>Output +${scale.output.toFixed(1)}M · Jobs ${esc(scale.jobs)} · Unrest ${signed(scale.unrest)}</span></div>
          <button class="btn blue" type="submit" data-key="foundBtn">${ic('plus')} Found</button>
        </div>
      </form>
    </section>`;
  }

  /* ================= RENDER: Chat ================= */

  function renderChat() {
    const chat = S.chats.find((c) => c.id === S.chatId) || S.chats[0];
    const idx = S.chats.findIndex((c) => c.id === chat.id);
    const bg = CHAT_COLORS[idx % CHAT_COLORS.length];
    const sunAv = bg === C.sun;

    const rows = S.chats.map((c, i) => {
      const on = c.id === chat.id;
      const av = CHAT_COLORS[i % CHAT_COLORS.length];
      return `<button class="conv-row${on ? ' is-on' : ''}" type="button" data-act="chat-open" data-id="${c.id}" data-key="conv-${c.id}" aria-pressed="${on}" aria-label="${esc(c.name)} — ${esc(c.role)}, ${c.messages.length} messages">
        <span class="conv-av${av === C.sun ? ' av-sun' : ''}" style="background:${av}">${esc(c.initials)}${c.online ? '<i class="on"></i>' : ''}</span>
        <span class="conv-txt">
          <span class="conv-top"><span class="conv-name">${esc(c.name)}</span><span class="conv-time">${esc(c.time)}</span></span>
          <span class="conv-role">${esc(c.role)}</span>
          <span class="conv-prev">${esc(c.preview)}</span>
        </span>
      </button>`;
    }).join('');

    const msgs = chat.messages.map((m) => {
      const me = m.from === 'me';
      return `<div class="msg ${me ? 'me' : 'them'}">
        <div class="msg-who"><b>${esc(me ? 'You' : m.who)}</b><span>${esc(m.time)}</span></div>
        <div class="bub">${esc(m.text)}</div>
      </div>`;
    }).join('');

    return `<section class="scr chat-scr" aria-label="Chat">
      <aside class="conv card">
        <div class="conv-head"><span class="lab">Crown Comms</span><span class="live"><i></i>4 online</span></div>
        <div class="conv-list" role="group" aria-label="Conversations">${rows}</div>
      </aside>

      <div class="thread card">
        <div class="thread-head">
          <span class="conv-av thread-av${sunAv ? ' av-sun' : ''}" style="background:${bg}" aria-hidden="true">${esc(chat.initials)}${chat.online ? '<i class="on"></i>' : ''}</span>
          <div class="thread-id">
            <span class="thread-name">${esc(chat.name)}</span>
            <span class="thread-role">${esc(chat.role)} · ${chat.messages.length} messages</span>
          </div>
          <span class="sticker teal">${ic('lock')} Secure line</span>
        </div>
        <div class="msgs no-scrollbar" id="dMsgs" tabindex="0" role="log" aria-label="Messages with ${esc(chat.name)}">${msgs}</div>
        <form class="composer" data-form="chat" autocomplete="off">
          <input class="inp" id="chatInput" data-key="chatInput" data-model="draft" type="text" maxlength="240" placeholder="Write to ${esc(chat.name)}…" value="${esc(S.draft)}" aria-label="Message ${esc(chat.name)}" />
          <button class="send-btn" type="submit" data-key="sendBtn">${ic('send')} Send</button>
        </form>
      </div>
    </section>`;
  }

  const CHAT_COLORS = [C.cobalt, C.terra, C.teal, C.sun];

  /* ================= RENDER: Cities ================= */

  function planSvg() {
    const roads = 'M60 6C53 70 53 160 67 248M0 150C80 142 130 134 200 130C270 126 332 112 410 98M240 0C240 60 242 130 252 200C258 226 264 240 270 256M368 0C360 50 358 120 380 180C390 206 396 224 400 250';
    return `<svg class="plan-svg" viewBox="0 0 404 253" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="d-planDots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#17161a" opacity="0.11"/></pattern>
      </defs>
      <rect width="404" height="253" fill="#ffe2b0"/>
      <rect width="404" height="253" fill="url(#d-planDots)"/>
      <path d="M-10 236C40 214 70 230 112 218C150 206 172 224 208 234C244 244 266 226 304 232C340 238 374 222 420 230" fill="none" stroke="#6fc7b3" stroke-width="15" stroke-linecap="round" opacity="0.9"/>
      <path d="M-10 236C40 214 70 230 112 218C150 206 172 224 208 234C244 244 266 226 304 232C340 238 374 222 420 230" fill="none" stroke="#17161a" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 10"/>
      <path d="${roads}" fill="none" stroke="#17161a" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${roads}" fill="none" stroke="#fff7e6" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${roads}" fill="none" stroke="#f4b83e" stroke-width="2" stroke-linecap="round" stroke-dasharray="7 7"/>
      <g fill="#7fd0a6" stroke="#17161a" stroke-width="2.2">
        <circle cx="34" cy="62" r="9"/><circle cx="48" cy="48" r="6"/><circle cx="330" cy="206" r="8"/><circle cx="360" cy="36" r="7"/>
      </g>
      <g fill="#159a86" stroke="#17161a" stroke-width="2.2">
        <circle cx="34" cy="62" r="3.4"/><circle cx="48" cy="48" r="2.4"/><circle cx="330" cy="206" r="3"/><circle cx="360" cy="36" r="2.6"/>
      </g>
      <g transform="translate(357 121)" fill="none" stroke="#17161a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M0 14c0-7 1-12 3-17"/>
        <path d="M3-3c-4-4-9-3-13 1 4 0 8 2 11 4M3-3c1-5 5-7 11-6-2 4-5 6-8 7M3-3c-4-4-8-5-13-2 4 1 7 3 10 5"/>
      </g>
    </svg>`;
  }

  function renderCities() {
    const d = S.districts.find((x) => x.id === S.districtId) || S.districts[0];
    const cur = BUDGETS[d.budget] || BUDGETS.standard;
    const next = BUDGETS[S.tier] || BUDGETS.standard;
    const dA = next.approval - cur.approval;
    const dU = next.unrest - cur.unrest;
    const changed = S.tier !== d.budget;

    const blocks = S.districts.map((x) => {
      const on = x.id === d.id;
      const r = BLOCK_RECT[x.id] || { left: x.x * 0.84 + 5, top: x.y * 0.80 + 7, w: x.w * 0.84 - 2, h: x.h * 0.80 - 2 };
      const icon = { Business: 'company', Industrial: 'industry', 'Souq & Trade': 'trade', Residential: 'home', Government: 'state' }[x.kind] || 'city';
      return `<button class="block tone-${x.tone}${on ? ' is-on' : ''}" type="button" data-act="city-pick" data-id="${x.id}" data-key="blk-${x.id}" style="left:${r.left.toFixed(2)}%;top:${r.top.toFixed(2)}%;width:${r.w.toFixed(2)}%;height:${r.h.toFixed(2)}%" aria-pressed="${on}" aria-label="${esc(x.name)} — ${esc(x.kind)}, approval ${x.approval}%, unrest ${x.unrest}%">
        <span class="blk-ico">${ic(icon)}</span>
        <span class="blk-label"><span class="blk-name">${esc(x.name)}</span><span class="blk-sub">${x.approval}% approve</span></span>
      </button>`;
    }).join('');

    let fxHtml;
    if (changed) {
      const aCls = dA > 0 ? 'good' : dA < 0 ? 'bad' : '';
      const uCls = dU < 0 ? 'good' : dU > 0 ? 'bad' : '';
      fxHtml = `<b>Next: Approval <span class="${aCls}">${signed(dA)}</span> · Unrest <span class="${uCls}">${signed(dU)}</span></b>`;
    } else {
      fxHtml = `<b>Same tier as current budget · no change</b>`;
    }

    const tiers = Object.keys(BUDGETS).map((id) => {
      const b = BUDGETS[id];
      return `<button class="tier-btn${S.tier === id ? ' is-on' : ''}" type="button" data-act="city-tier" data-id="${id}" data-key="tier-${id}" aria-pressed="${S.tier === id}" title="${b.label} budget · costs ${b.cost.toFixed(1)}M · approval ${signed(b.approval)} · unrest ${signed(b.unrest)}">
        <b>${b.label}</b><small>${b.cost.toFixed(1)}M</small>
      </button>`;
    }).join('');

    const citizens = M.citizens.map((cz, i) => {
      const bg = [C.cobalt, C.terra, C.teal][i % 3];
      const on = cz.district === d.name;
      const dId = (M.districts.find((x) => x.name === cz.district) || {}).id || '';
      return `<button class="citizen${on ? ' is-on' : ''}" type="button" data-act="city-citizen" data-district="${esc(cz.district)}" data-key="cit-${dId}" aria-pressed="${on}" title="${esc(cz.name)} — “${esc(cz.quote)}”">
        <span class="cit-top">
          <span class="cit-av" style="background:${bg}">${esc(initials(cz.name))}</span>
          <span class="cit-id"><span class="cit-name">${esc(cz.name)}</span><span class="cit-job">${esc(cz.job)}</span></span>
        </span>
        <span class="cit-addr">${ic('map')} Lives in ${esc(cz.district)}</span>
        <span class="cit-next">${ic('arrow')} Next · ${esc(CITIZEN_ACTIONS[cz.district] || 'Listening tour')}</span>
      </button>`;
    }).join('');

    const apCls = d.approval >= 70 ? 'teal' : d.approval >= 60 ? 'sun' : 'terra';
    const unCls = d.unrest >= 32 ? 'terra' : d.unrest >= 20 ? 'sun' : 'teal';

    return `<section class="scr cities-scr" aria-label="Cities">
      <div class="plan card">
        ${planSvg()}
        <div class="plan-blocks">${blocks}</div>
        <span class="sticker map-badge plan-badge">${ic('city')} Riyadh · City Plan 1958</span>
      </div>

      <div class="city-side">
        <article class="district card" aria-live="polite">
          <div class="dist-head">
            <div class="dist-id">
              <h2 class="dist-name">${esc(d.name)}</h2>
              <span class="sticker cobalt">${esc(d.kind)}</span>
              <span class="dist-sub">${esc(d.sub)}</span>
            </div>
            <div class="dist-pop"><span class="lab">Population</span><b>${fmt(d.pop)}</b></div>
          </div>
          <div class="dist-bars">
            <div class="sbar">
              <div class="sbar-top"><span class="lab">Approval</span><b>${pct(d.approval)}</b></div>
              <div class="bar ${apCls}" role="img" aria-label="Approval ${pct(d.approval)}"><i style="width:${d.approval}%"></i></div>
            </div>
            <div class="sbar">
              <div class="sbar-top"><span class="lab">Unrest</span><b>${pct(d.unrest)}</b></div>
              <div class="bar ${unCls}" role="img" aria-label="Unrest ${pct(d.unrest)}"><i style="width:${d.unrest}%"></i></div>
            </div>
          </div>
          <div class="budget-row" role="group" aria-label="Budget tier">
            <span class="budget-lab"><span class="lab">Budget</span><span>tier</span></span>
            ${tiers}
          </div>
          <div class="apply-row">
            <div class="apply-fx">${fxHtml}<span>Costs ${money(next.cost)} from treasury · current: ${cur.label}</span></div>
            <button class="btn blue" type="button" data-act="city-apply" data-key="cityApply">${ic('check')} Apply Budget</button>
          </div>
        </article>

        <div class="citizens" aria-label="Citizens of Riyadh">${citizens}</div>
      </div>
    </section>`;
  }

  /* ================= RENDER: Army ================= */

  function renderArmy() {
    const isRoster = S.tab === 'roster';
    const s = S.soldiers.find((x) => x.id === S.soldierId) || S.soldiers[0];
    const dv = S.divisions.find((x) => x.id === S.divisionId) || S.divisions[0];

    return `<section class="scr army-scr" aria-label="Army">
      <div class="army-list card">
        <div class="army-top">
          <div class="seg-tabs" role="tablist" aria-label="Army views">
            <button class="seg-tab${isRoster ? ' is-on' : ''}" type="button" role="tab" id="dTabRoster" aria-selected="${isRoster}" aria-controls="dArmyPanel" data-act="army-tab" data-tab="roster" data-key="atab-roster">Roster <span class="count">${S.soldiers.length}</span></button>
            <button class="seg-tab${!isRoster ? ' is-on' : ''}" type="button" role="tab" id="dTabDiv" aria-selected="${!isRoster}" aria-controls="dArmyPanel" data-act="army-tab" data-tab="divisions" data-key="atab-divisions">Divisions <span class="count">${S.divisions.length}</span></button>
          </div>
          <span class="sticker">${ic('helmet')} ${fmt(M.meta.troops)} troops</span>
        </div>
        <div id="dArmyPanel" role="tabpanel" aria-labelledby="${isRoster ? 'dTabRoster' : 'dTabDiv'}" style="display:flex;flex-direction:column;flex:1;min-height:0">
          ${isRoster ? rosterListHtml(s) : divisionsListHtml(dv)}
        </div>
      </div>
      <aside class="army-prof card" aria-live="polite">${isRoster ? soldierProfileHtml(s) : divisionProfileHtml(dv)}</aside>
    </section>`;
  }

  function rosterListHtml(sel) {
    const rows = S.soldiers.map((x) => {
      const on = x.id === sel.id;
      return `<button class="roster-row${on ? ' is-on' : ''}" type="button" data-act="army-soldier" data-id="${x.id}" data-key="sol-${x.id}" aria-pressed="${on}" aria-label="${esc(x.name)}, level ${x.level}, ${esc(x.role)}, ${esc(x.tag)}${x.muted ? ', muted' : ''}">
        <span class="lvl">${x.level}</span>
        <span class="r-name">${esc(x.name)}</span>
        <span class="r-tag">${esc(x.tag)}</span>
        <span class="r-mic${x.muted ? ' is-muted' : ''}" aria-hidden="true">${ic(x.muted ? 'mic-off' : 'mic')}</span>
      </button>`;
    }).join('');
    return `<div class="roster-grid no-scrollbar" role="group" aria-label="Soldier roster">${rows}</div>`;
  }

  function soldierProfileHtml(s) {
    const xpPct = clamp((s.xp / s.xpMax) * 100, 0, 100);
    return `<div class="prof-top">
        <span class="medal${s.level >= 50 ? ' medal-blue' : ''}" aria-hidden="true">${esc(initials(s.name))}<span class="medal-star">${ic('star')}</span></span>
        <div class="prof-id">
          <h2 class="prof-name">${esc(s.name)}</h2>
          <span class="prof-rank">${esc(s.rank)} · ${esc(s.role)}</span>
          <div class="prof-chips"><span class="sticker cobalt">Lvl ${s.level}</span><span class="sticker cream">${esc(s.division)} Div.</span><span class="sticker cream">${esc(s.tag)}</span></div>
        </div>
      </div>
      <div class="xp-block">
        <div class="xp-top"><span class="lab">Experience · Level ${s.level}</span><b>${fmt(s.xp)} / ${fmt(s.xpMax)} XP</b></div>
        <div class="bar sun" role="img" aria-label="XP ${fmt(s.xp)} of ${fmt(s.xpMax)}"><i style="width:${xpPct.toFixed(1)}%"></i></div>
      </div>
      <div class="stat-grid" role="group" aria-label="Service record">
        <div class="scell"><span>Kills</span><b>${fmt(s.kills)}</b></div>
        <div class="scell"><span>Deaths</span><b>${fmt(s.deaths)}</b></div>
        <div class="scell hot"><span>K / D</span><b>${Number(s.kdr).toFixed(2)}</b></div>
        <div class="scell"><span>SPM</span><b>${fmt(s.spm)}</b></div>
        <div class="scell"><span>Wins</span><b>${fmt(s.wins)}</b></div>
        <div class="scell"><span>Matches</span><b>${fmt(s.matches)}</b></div>
      </div>
      <div class="prof-actions">
        <button class="btn cream${s.muted ? ' is-muted' : ''}" type="button" data-act="army-mute" data-key="armyMute" aria-pressed="${s.muted}" title="${s.muted ? 'Unmute' : 'Mute'} ${esc(s.name)}">${ic(s.muted ? 'mic-off' : 'mic')} ${s.muted ? 'Unmute' : 'Mute'}</button>
        <button class="btn terra" type="button" data-act="army-commend" data-key="armyCommend">${ic('star')} Commend · +250 XP</button>
      </div>`;
  }

  function divisionsListHtml(sel) {
    const rows = S.divisions.map((d) => {
      const on = d.id === sel.id;
      return `<button class="div-row${on ? ' is-on' : ''}" type="button" data-act="army-division" data-id="${d.id}" data-key="div-${d.id}" aria-pressed="${on}" aria-label="${esc(d.name)} — ${esc(d.sector)}, ${fmt(d.troops)} troops, readiness ${d.readiness}%">
        <span class="dv-badge">${ic('army')}</span>
        <span class="dv-info"><span class="dv-name">${esc(d.name)}</span><span class="dv-sector">${esc(d.sector)} · ${fmt(d.troops)} troops</span></span>
        ${S.deployed.has(d.id) ? '<span class="dv-flag">Deployed</span>' : ''}
        <span class="dv-bar">
          <span class="dv-bar-top"><span>Ready</span><b>${d.readiness}%</b></span>
          <span class="bar" role="img" aria-label="Readiness ${d.readiness}%"><i style="width:${d.readiness}%"></i></span>
        </span>
      </button>`;
    }).join('');
    return `<div class="div-list" role="group" aria-label="Divisions">${rows}</div>`;
  }

  function divisionProfileHtml(dv) {
    const deployed = S.deployed.has(dv.id);
    const label = dv.readiness >= 80 ? 'Battle ready' : dv.readiness >= 60 ? 'Field ready' : dv.readiness >= 40 ? 'Needs drill' : 'Exhausted';
    const note = dv.id === 'royal' ? 'Sworn to the capital and the House of Saud.'
      : dv.id === 'najd' ? 'Fast columns for the heartland and the northern roads.'
      : dv.id === 'hejaz' ? 'Keeps the holy cities and the Red Sea coast secure.'
      : 'Guards the oil ports and the Gulf approaches.';
    return `<div class="prof-top">
        <span class="div-badge-big" aria-hidden="true">${ic('army')}</span>
        <div class="prof-id">
          <h2 class="prof-name">${esc(dv.name)}</h2>
          <span class="prof-rank" style="color:var(--cobalt)">${esc(dv.sector)}</span>
          <div class="prof-chips"><span class="sticker cobalt">${fmt(dv.troops)} troops</span>${deployed ? '<span class="sticker terra">On manoeuvre</span>' : `<span class="sticker teal">${label}</span>`}</div>
        </div>
      </div>
      <div class="ready-box">
        <div class="ready-top"><span class="lab">Readiness</span><b>${dv.readiness}%<small>${label}</small></b></div>
        <div class="bar" role="img" aria-label="Readiness ${dv.readiness}%"><i style="width:${dv.readiness}%"></i></div>
      </div>
      <div class="stat-grid" role="group" aria-label="Division summary">
        <div class="scell"><span>Troops</span><b>${fmt(dv.troops)}</b></div>
        <div class="scell"><span>Sector</span><b style="font-size:12px">${esc(dv.sector.replace(' Sector', ''))}</b></div>
        <div class="scell hot"><span>Readiness</span><b>${dv.readiness}%</b></div>
      </div>
      <p class="prof-note">“${note}”</p>
      <div class="prof-actions">
        <button class="btn cream" type="button" data-act="army-drill" data-key="armyDrill" title="Readiness drill: +6 readiness for 0.3M">${ic('crosshair')} Drill · −0.3M</button>
        <button class="btn terra" type="button" data-act="army-deploy" data-key="armyDeploy" title="Deploy division: −4 readiness, +1 stability">${ic('arrow')} Deploy</button>
      </div>`;
  }

  /* ================= RENDER: State ================= */

  function stMapSvg() {
    return `<svg class="pmap-svg" viewBox="0 0 360 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="d-pmapDots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#ffffff" opacity="0.42"/></pattern>
      </defs>
      <rect width="360" height="300" rx="16" fill="#9fe0d6"/>
      <rect width="360" height="300" rx="16" fill="url(#d-pmapDots)"/>
      <g fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.85">
        <path d="M28 90q9-9 18 0t18 0M296 208q9-9 18 0t18 0M20 236q8-8 16 0t16 0M306 40q8-8 16 0t16 0"/>
      </g>
      <path d="M62 78c8-36 48-56 98-58 46-2 88 10 116 32 16 14 24 34 16 56-10 22 20 32 24 58 4 24-14 46-28 66-16 22-42 42-80 50-32 6-66 0-90-18-22-16-26-42-38-64-14-24-36-44-36-74 0-18 12-30 18-48z" fill="#ffd98a" stroke="#17161a" stroke-width="6" stroke-linejoin="round"/>
      <g fill="none" stroke="#d99a3c" stroke-width="4" stroke-linecap="round">
        <path d="M196 214q10-10 20 0M220 208q10-10 20 0M244 218q10-10 20 0M214 228q10-10 20 0"/>
      </g>
      <path d="M110 140c22 8 48 8 70 0M124 176c20 8 44 12 66 12M150 98c20 6 42 6 60 0" fill="none" stroke="#f2b655" stroke-width="5" stroke-linecap="round"/>
    </svg>`;
  }

  function renderState() {
    const prov = S.provinces.find((p) => p.id === S.provinceId) || S.provinces[0];
    const fac = M.factions.find((f) => f.id === S.factionId) || M.factions[0];
    const isProv = S.tab === 'provinces';
    const st = M.statusOf(prov.unrest);

    let listHtml;
    if (isProv) {
      listHtml = `<div class="prov-list" role="group" aria-label="Provinces">${S.provinces.map((p) => {
        const ps = M.statusOf(p.unrest);
        const on = p.id === prov.id;
        return `<button class="prov-row${on ? ' is-on' : ''}" type="button" data-act="state-prov" data-id="${p.id}" data-src="row" data-key="sp-row-${p.id}" aria-pressed="${on}" aria-label="${esc(p.name)} — loyalty ${p.loyalty}%, unrest ${p.unrest}%, ${ps.label}">
          <span class="sdot ${ps.key}" aria-hidden="true"></span>
          <span class="prow-name">${esc(p.short)}</span>
          <span class="prow-pct">${p.loyalty}%</span>
        </button>`;
      }).join('')}</div>`;
    } else {
      listHtml = `<div class="fac-list" role="group" aria-label="Factions">${M.factions.map((f) => {
        const on = f.id === fac.id;
        return `<button class="fac-row${on ? ' is-on' : ''}" type="button" data-act="state-fac" data-id="${f.id}" data-key="sf-${f.id}" aria-pressed="${on}" aria-label="${esc(f.name)} — ${f.support}% support, ${esc(f.leader)}, ${esc(f.stance)}">
          <span class="fac-top"><span class="fac-name">${esc(f.name)}</span><span class="fac-pct">${f.support}%</span></span>
          <span class="bar" role="img" aria-label="${f.support}% support"><i style="width:${f.support}%"></i></span>
          <span class="fac-sub">${esc(f.leader)} · ${esc(f.stance)}</span>
        </button>`;
      }).join('')}</div>
      <div class="fac-detail" title="${esc(fac.leader)} · ${esc(fac.stance)} · ${fac.support}% support"><b>${esc(fac.leader)}</b><span class="sticker">${esc(fac.stance)}</span></div>`;
    }

    const counts = { calm: 0, watch: 0, tense: 0 };
    S.provinces.forEach((p) => { counts[M.statusOf(p.unrest).key] += 1; });

    const nodes = S.provinces.map((p) => {
      const ps = M.statusOf(p.unrest);
      const on = p.id === prov.id;
      const pos = P_NODE[p.id] || { x: (p.x / 360) * 100, y: (p.y / 300) * 100, lab: 'bottom' };
      return `<button class="pnode ${ps.key}${on ? ' is-on' : ''} lab-${pos.lab}" type="button" data-act="state-prov" data-id="${p.id}" data-src="node" data-key="sp-node-${p.id}" style="left:${pos.x.toFixed(2)}%;top:${pos.y.toFixed(2)}%" aria-pressed="${on}" aria-label="${esc(p.name)} on map — loyalty ${p.loyalty}%, unrest ${p.unrest}%" title="${esc(p.name)} · ${p.unrest}% unrest">
        <span aria-hidden="true">${esc(p.short.slice(0, 2))}</span>
        <span class="pnode-lab">${esc(p.short)}</span>
      </button>`;
    }).join('');

    const sums = { stability: 0, unrest: 0, treasury: 0, loyalty: 0 };
    S.selected.forEach((id) => {
      const d = M.directives.find((x) => x.id === id);
      if (!d) return;
      sums.stability += d.stability; sums.unrest += d.unrest; sums.treasury += d.treasury; sums.loyalty += d.loyalty;
    });
    const n = S.selected.size;

    const dirCards = M.directives.map((d) => {
      const on = S.selected.has(d.id);
      const sCls = d.stability > 0 ? 'good' : d.stability < 0 ? 'bad' : '';
      const uCls = d.unrest < 0 ? 'good' : d.unrest > 0 ? 'bad' : '';
      const tCls = d.treasury > 0 ? 'good' : d.treasury < 0 ? 'bad' : '';
      return `<button class="dir-card${on ? ' is-on' : ''}" type="button" data-act="state-dir" data-id="${d.id}" data-key="dir-${d.id}" aria-pressed="${on}" title="${esc(d.name)} — ${esc(d.blurb)}">
        <span class="dir-check" aria-hidden="true">${ic('check')}</span>
        <span class="dir-name">${esc(d.name)}</span>
        <span class="dir-fx">
          <span class="dfx"><i>Stab</i><b class="${sCls}">${signed(d.stability)}</b></span>
          <span class="dfx"><i>Unr</i><b class="${uCls}">${signed(d.unrest)}</b></span>
          ${d.loyalty ? `<span class="dfx"><i>Loy</i><b class="good">${signed(d.loyalty)}</b></span>` : ''}
          <span class="dfx"><b class="${tCls}">${signedMoney(d.treasury)}</b></span>
        </span>
      </button>`;
    }).join('');

    const sCls2 = sums.stability > 0 ? 'good' : sums.stability < 0 ? 'bad' : '';
    const uCls2 = sums.unrest < 0 ? 'good' : sums.unrest > 0 ? 'bad' : '';
    const tCls2 = sums.treasury > 0 ? 'good' : sums.treasury < 0 ? 'bad' : '';

    return `<section class="scr state-scr" aria-label="State">
      <aside class="panel card" aria-label="Provinces and factions">
        <div class="st-tabs" role="tablist" aria-label="State view">
          <button class="seg-tab${isProv ? ' is-on' : ''}" type="button" role="tab" aria-selected="${isProv}" data-act="state-tab" data-tab="provinces" data-key="stab-provinces">Provinces</button>
          <button class="seg-tab${!isProv ? ' is-on' : ''}" type="button" role="tab" aria-selected="${!isProv}" data-act="state-tab" data-tab="factions" data-key="stab-factions">Factions</button>
        </div>
        ${listHtml}
      </aside>

      <div class="st-mapcol">
        <div class="st-mapcard card">
          <div class="pmap-wrap">
            ${stMapSvg()}
            ${nodes}
          </div>
          <div class="pmap-side">
            <span class="lab">Security</span>
            <span class="leg-row"><i class="sdot calm"></i>Calm <b>${counts.calm}</b></span>
            <span class="leg-row"><i class="sdot watch"></i>Watch <b>${counts.watch}</b></span>
            <span class="leg-row"><i class="sdot tense"></i>Tense <b>${counts.tense}</b></span>
            <button class="ov-btn" type="button" data-act="overview-open" data-key="overviewBtn" aria-haspopup="dialog" aria-expanded="${S.overviewOpen}">${ic('eye')} Overview</button>
          </div>
        </div>

        <article class="st-dossier card" aria-live="polite" aria-label="Province dossier">
          <div class="sd-head">
            <h2 class="sd-name">${esc(prov.name)}</h2>
            <span class="sticker ${st.key === 'calm' ? 'teal' : st.key === 'watch' ? '' : 'terra'}">${st.label}</span>
          </div>
          <div class="sd-gov">Governor · <b>${esc(prov.gov)}</b></div>
          <div class="sd-stats">
            <div class="sd-stat"><span>Loyalty</span><b class="${prov.loyalty >= 60 ? 'good' : 'bad'}">${prov.loyalty}%</b></div>
            <div class="sd-stat"><span>Unrest</span><b class="${prov.unrest >= 32 ? 'bad' : prov.unrest < 20 ? 'good' : ''}">${prov.unrest}%</b></div>
            <div class="sd-stat"><span>Garrison</span><b>${fmt(prov.garrison)}</b></div>
          </div>
          <div class="sd-actions">
            <button class="btn teal" type="button" data-act="state-deploy" data-key="stateDeploy" title="Send 500 guards to ${esc(prov.name)}: +500 garrison, +1 loyalty, −2 unrest · costs 0.4M">${ic('helmet')} Deploy Guard <small>−0.4M</small></button>
            <button class="btn" type="button" data-act="state-broadcast" data-key="stateBroadcast" title="Royal address: +2 stability and −1 unrest in every province · costs 0.2M">${ic('radio')} Broadcast <small>−0.2M</small></button>
          </div>
        </article>
      </div>

      <div class="st-directives card">
        <div class="st-dirhead">
          <h2>Royal Directives</h2>
          <span class="sticker cream">${ic('crown')} 4 decrees</span>
        </div>
        <div class="dir-list" role="group" aria-label="Directives">${dirCards}</div>
        <div class="shift-panel" aria-live="polite">
          <div class="shift-top"><span class="lab">Projected shift</span><span class="pending${n ? '' : ' is-zero'}">${n ? `Pending · ${n}` : 'Pending · none'}</span></div>
          <div class="shift-vals">
            <span class="sv">${ic('shield')}Stability <b class="${sCls2}">${signed(sums.stability)}</b></span>
            <span class="sv">${ic('flame')}Unrest <b class="${uCls2}">${signed(sums.unrest)}</b></span>
            <span class="sv">${ic('coin')}Treasury <b class="${tCls2}">${signedMoney(sums.treasury)}</b></span>
          </div>
        </div>
        <button class="btn blue apply-btn" type="button" data-act="state-apply" data-key="stateApply" ${n ? '' : 'disabled'}>${ic('check')} ${n ? `Enforce ${n} Directive${n > 1 ? 's' : ''}` : 'Select directives to enforce'}</button>
      </div>

      ${S.overviewOpen ? overviewHtml() : ''}
    </section>`;
  }

  function overviewHtml() {
    const avgL = M.avgLoyalty(S.provinces);
    const avgU = M.nationalUnrest(S.provinces);
    const gar = M.totalGarrison(S.provinces);
    const rowHtml = (p) => {
      const st = M.statusOf(p.unrest);
      return `<div class="ov-row">
        <i class="sdot ${st.key}" aria-hidden="true"></i>
        <span class="ov-pname">${esc(p.name)}</span>
        <span class="ov-gov">${esc(p.gov)}</span>
        <span class="ov-num">${p.loyalty}%</span>
        <span class="ov-num">${p.unrest}%</span>
        <span class="ov-status is-${st.key}">${st.label}</span>
      </div>`;
    };
    const head = `<div class="ov-headrow" aria-hidden="true"><span></span><span>Province</span><span>Governor</span><span style="text-align:right;padding-right:3px">Loyal</span><span style="text-align:right;padding-right:3px">Unrest</span><span style="text-align:right">Status</span></div>`;
    const half = Math.ceil(S.provinces.length / 2);
    const colA = S.provinces.slice(0, half).map(rowHtml).join('');
    const colB = S.provinces.slice(half).map(rowHtml).join('');

    return `<div class="ov-scrim" data-act="ov-scrim">
      <div class="ov-sheet" role="dialog" aria-modal="true" aria-labelledby="ovTitle" tabindex="-1">
        <div class="ov-head">
          <span class="sticker terra" style="transform:rotate(-1.6deg)">Classified</span>
          <h2 class="ov-title" id="ovTitle">Internal Security Overview</h2>
          <span class="sticker cream">${esc(M.meta.shortDate)} · 21:41</span>
          <button class="ov-close" type="button" data-act="ov-close" data-key="ovClose" aria-label="Close internal security overview">${ic('x')}</button>
        </div>
        <div class="ov-tiles">
          <div class="ov-tile"><span class="ov-ico">${ic('map')}</span><span class="ov-tile-txt"><span>Provinces</span><b>${S.provinces.length}</b></span></div>
          <div class="ov-tile teal"><span class="ov-ico">${ic('shield')}</span><span class="ov-tile-txt"><span>Avg loyalty</span><b>${avgL}%</b></span></div>
          <div class="ov-tile terra"><span class="ov-ico">${ic('flame')}</span><span class="ov-tile-txt"><span>Avg unrest</span><b>${avgU}%</b></span></div>
          <div class="ov-tile cobalt"><span class="ov-ico">${ic('helmet')}</span><span class="ov-tile-txt"><span>Total garrison</span><b>${fmt(gar)}</b></span></div>
        </div>
        <div class="ov-tablewrap">
          <div class="ov-cols">
            <div class="ov-col">${head}${colA}</div>
            <div class="ov-col">${head}${colB}</div>
          </div>
        </div>
        <div class="ov-foot">
          <span class="ov-note">“History is not a single line.” — Eyes of the Diwan, compiled 21:41</span>
          <button class="btn blue" type="button" data-act="ov-return" data-key="ovReturn">Return to Control</button>
        </div>
      </div>
    </div>`;
  }

  /* ================= ACTIONS ================= */

  const round2 = (n) => Math.round(n * 100) / 100;
  const shortOf = (cost) => S.treasury + 1e-9 < cost;

  function closeOverview() {
    if (!S.overviewOpen) return;
    S.overviewOpen = false;
    pendingFocus = 'overviewBtn';
    render();
  }

  function activeDistrict() {
    return S.districts.find((d) => d.id === S.districtId) || S.districts[0];
  }

  const ACT = {
    go(el) {
      go(el.dataset.id, el.dataset.msg || '');
    },

    'wel-house'(el) {
      const h = el.dataset.house || '';
      S.dynasty = h;
      S.err = '';
      S.errMsg = '';
      pendingFocus = `house-${HOUSES.indexOf(h)}`;
      render();
    },

    'wel-stamp'() {
      S.code = '1958';
      S.err = '';
      S.errMsg = '';
      pendingFocus = 'welCode';
      render();
      toast('Charter year stamped · 1958');
    },

    'wel-step'(el) {
      const step = clamp(Number(el.dataset.step) || 0, 0, 2);
      if (step === S.step && !S.err) return;
      S.step = step;
      S.err = '';
      S.errMsg = '';
      pendingFocus = step === 0 ? 'welName' : step === 1 ? 'welCode' : 'welNext';
      render();
    },

    'wel-back'() {
      if (S.step <= 0) return;
      S.step -= 1;
      S.err = '';
      S.errMsg = '';
      pendingFocus = S.step === 0 ? 'welName' : S.step === 1 ? 'welCode' : 'welNext';
      render();
    },

    'map-city'(el) {
      const id = el.dataset.id;
      if (!M.cities.some((c) => c.id === id)) return;
      S.cityId = id;
      pendingFocus = `pin-${id}`;
      render();
    },

    'map-decide'(el) {
      const d = S.decisions.find((x) => x.id === el.dataset.id);
      if (!d) return;
      if (!d.funded) {
        if (shortOf(d.cost)) {
          toast(`Treasury short · ${d.title} needs ${d.cost.toFixed(1)}M`);
          return;
        }
        S.treasury = round2(S.treasury - d.cost);
        d.funded = true;
        toast(`${d.title} funded · −${d.cost.toFixed(1)}M`);
      } else {
        S.treasury = round2(S.treasury + d.cost);
        d.funded = false;
        toast(`${d.title} · funding withdrawn · +${d.cost.toFixed(1)}M`);
      }
      pendingFocus = `dec-${d.id}`;
      render();
    },

    'co-select'(el) {
      const id = el.dataset.id;
      if (!S.companies.some((c) => c.id === id)) return;
      S.selectedId = id;
      pendingFocus = `co-${id}`;
      render();
    },

    'co-sector'(el) {
      const id = el.dataset.id;
      if (!M.sectors.some((s) => s.id === id)) return;
      S.sectorId = id;
      pendingFocus = `sec-${id}`;
      render();
    },

    'co-scale'(el) {
      const id = el.dataset.id;
      if (!M.scales.some((s) => s.id === id)) return;
      S.scaleId = id;
      pendingFocus = `scale-${id}`;
      render();
    },

    'chat-open'(el) {
      const id = el.dataset.id;
      if (!S.chats.some((c) => c.id === id)) return;
      S.chatId = id;
      pendingFocus = `conv-${id}`;
      render();
    },

    'city-pick'(el) {
      const d = S.districts.find((x) => x.id === el.dataset.id);
      if (!d) return;
      S.districtId = d.id;
      S.tier = BUDGETS[d.budget] ? d.budget : 'standard';
      pendingFocus = `blk-${d.id}`;
      render();
    },

    'city-tier'(el) {
      const id = el.dataset.id;
      if (!BUDGETS[id]) return;
      S.tier = id;
      pendingFocus = `tier-${id}`;
      render();
    },

    'city-citizen'(el) {
      const name = el.dataset.district;
      const d = S.districts.find((x) => x.name === name);
      if (!d) return;
      S.districtId = d.id;
      S.tier = BUDGETS[d.budget] ? d.budget : 'standard';
      pendingFocus = `cit-${d.id}`;
      render();
      toast(`${name} · ${CITIZEN_ACTIONS[name] || 'District briefing'}`);
    },

    'city-apply'() {
      const d = activeDistrict();
      const cur = BUDGETS[d.budget] || BUDGETS.standard;
      const next = BUDGETS[S.tier] || BUDGETS.standard;
      if (S.tier === d.budget) {
        toast(`${d.name} already funded at ${next.label} tier`);
        return;
      }
      if (shortOf(next.cost)) {
        toast(`Treasury short · ${next.label} budget needs ${next.cost.toFixed(1)}M`);
        return;
      }
      const dA = next.approval - cur.approval;
      const dU = next.unrest - cur.unrest;
      d.approval = clamp(d.approval + dA, 0, 100);
      d.unrest = clamp(d.unrest + dU, 0, 100);
      d.budget = S.tier;
      S.treasury = round2(S.treasury - next.cost);
      toast(`${d.name} · ${next.label} budget set · approval ${signed(dA)} · unrest ${signed(dU)}`);
      pendingFocus = 'cityApply';
      render();
    },

    'army-tab'(el) {
      const tab = el.dataset.tab;
      if (tab !== 'roster' && tab !== 'divisions') return;
      S.tab = tab;
      pendingFocus = `atab-${tab}`;
      render();
    },

    'army-soldier'(el) {
      const id = el.dataset.id;
      if (!S.soldiers.some((s) => s.id === id)) return;
      S.soldierId = id;
      pendingFocus = `sol-${id}`;
      render();
    },

    'army-mute'() {
      const s = S.soldiers.find((x) => x.id === S.soldierId);
      if (!s) return;
      s.muted = !s.muted;
      toast(`${s.name} ${s.muted ? 'muted' : 'unmuted'}`);
      pendingFocus = 'armyMute';
      render();
    },

    'army-commend'() {
      const s = S.soldiers.find((x) => x.id === S.soldierId);
      if (!s) return;
      s.xp += 250;
      let leveled = 0;
      while (s.xp >= s.xpMax) {
        s.xp -= s.xpMax;
        s.level += 1;
        s.xpMax += 3500;
        leveled += 1;
      }
      s.rank = rankFor(s.level);
      toast(leveled ? `Level up! ${s.name} is now Level ${s.level} · ${s.rank}` : `${s.name} commended · +250 XP`);
      pendingFocus = 'armyCommend';
      render();
    },

    'army-division'(el) {
      const id = el.dataset.id;
      if (!S.divisions.some((d) => d.id === id)) return;
      S.divisionId = id;
      pendingFocus = `div-${id}`;
      render();
    },

    'army-drill'() {
      const dv = S.divisions.find((d) => d.id === S.divisionId);
      if (!dv) return;
      if (shortOf(0.3)) {
        toast('Treasury short · drill needs 0.3M');
        return;
      }
      S.treasury = round2(S.treasury - 0.3);
      dv.readiness = clamp(dv.readiness + 6, 0, 100);
      toast(`${dv.name} drill complete · readiness +6 · −0.3M`);
      pendingFocus = 'armyDrill';
      render();
    },

    'army-deploy'() {
      const dv = S.divisions.find((d) => d.id === S.divisionId);
      if (!dv) return;
      dv.readiness = clamp(dv.readiness - 4, 0, 100);
      S.deployed.add(dv.id);
      toast(`${dv.name} deployed to the field · readiness −4`);
      pendingFocus = 'armyDeploy';
      render();
    },

    'state-prov'(el) {
      const id = el.dataset.id;
      if (!S.provinces.some((p) => p.id === id)) return;
      S.provinceId = id;
      const src = el.dataset.src || 'row';
      pendingFocus = src === 'node' ? `sp-node-${id}` : `sp-row-${id}`;
      render();
    },

    'state-fac'(el) {
      const id = el.dataset.id;
      if (!M.factions.some((f) => f.id === id)) return;
      S.factionId = id;
      pendingFocus = `sf-${id}`;
      render();
    },

    'state-tab'(el) {
      const tab = el.dataset.tab;
      if (tab !== 'provinces' && tab !== 'factions') return;
      S.tab = tab;
      pendingFocus = `stab-${tab}`;
      render();
    },

    'state-dir'(el) {
      const id = el.dataset.id;
      if (!M.directives.some((d) => d.id === id)) return;
      if (S.selected.has(id)) S.selected.delete(id);
      else S.selected.add(id);
      pendingFocus = `dir-${id}`;
      render();
    },

    'state-apply'() {
      const n = S.selected.size;
      if (!n) return;
      const sums = { stability: 0, unrest: 0, treasury: 0, loyalty: 0 };
      S.selected.forEach((id) => {
        const d = M.directives.find((x) => x.id === id);
        if (!d) return;
        sums.stability += d.stability;
        sums.unrest += d.unrest;
        sums.treasury += d.treasury;
        sums.loyalty += d.loyalty;
      });
      S.stability = clamp(S.stability + sums.stability, 0, 100);
      S.treasury = Math.max(0, round2(S.treasury + sums.treasury));
      S.provinces.forEach((p) => {
        p.loyalty = clamp(p.loyalty + sums.loyalty, 0, 100);
        p.unrest = clamp(p.unrest + sums.unrest, 0, 100);
      });
      S.selected.clear();
      toast(`${n} directive${n > 1 ? 's' : ''} enforced · stability ${signed(sums.stability)} · treasury ${signedMoney(sums.treasury)}`);
      pendingFocus = 'stateApply';
      render();
    },

    'state-deploy'() {
      const p = S.provinces.find((x) => x.id === S.provinceId);
      if (!p) return;
      if (shortOf(0.4)) {
        toast('Treasury short · Deploy Guard needs 0.4M');
        return;
      }
      S.treasury = round2(S.treasury - 0.4);
      p.garrison += 500;
      p.loyalty = clamp(p.loyalty + 1, 0, 100);
      p.unrest = clamp(p.unrest - 2, 0, 100);
      toast(`500 guards deployed to ${p.name} · loyalty +1 · unrest −2 · −0.4M`);
      pendingFocus = 'stateDeploy';
      render();
    },

    'state-broadcast'() {
      if (shortOf(0.2)) {
        toast('Treasury short · Broadcast needs 0.2M');
        return;
      }
      S.treasury = round2(S.treasury - 0.2);
      S.stability = clamp(S.stability + 2, 0, 100);
      S.provinces.forEach((p) => { p.unrest = clamp(p.unrest - 1, 0, 100); });
      toast('Royal broadcast aired · stability +2 · unrest −1 nationwide · −0.2M');
      pendingFocus = 'stateBroadcast';
      render();
    },

    'overview-open'() {
      if (S.overviewOpen) return;
      S.overviewOpen = true;
      pendingFocus = null;
      render();
    },

    'ov-close'() { closeOverview(); },
    'ov-return'() { closeOverview(); },

    'ov-scrim'(el, e) {
      if (e.target === el) closeOverview();
    },
  };

  /* ================= FORMS ================= */

  function failField(key, msg, focusKey) {
    S.err = key;
    S.errMsg = msg;
    pendingFocus = focusKey;
    render();
  }

  function submitWelcome() {
    if (S.step === 0) {
      const name = S.name.trim();
      const dynasty = S.dynasty.trim();
      if (!name) return failField('name', 'Give your ruler a name before continuing.', 'welName');
      if (name.length < 2) return failField('name', 'A ruler needs at least two letters to their name.', 'welName');
      if (!dynasty) return failField('dynasty', 'Name the house your ruler leads.', 'welDyn');
      if (dynasty.length < 2) return failField('dynasty', 'A house name needs at least two letters.', 'welDyn');
      S.name = name;
      S.dynasty = dynasty;
      S.err = '';
      S.errMsg = '';
      S.step = 1;
      pendingFocus = 'welCode';
      render();
      return;
    }
    if (S.step === 1) {
      if (!/^\d{4}$/.test(S.code)) return failField('code', 'Enter the four-digit seal year — try 1958.', 'welCode');
      S.err = '';
      S.errMsg = '';
      S.step = 2;
      pendingFocus = 'welNext';
      render();
      return;
    }
    go('map', `Reign begins · ${S.name.trim() || 'Emir'} of House ${S.dynasty.trim() || 'Al-Saud'} · 14 March 1958`);
  }

  function submitCompany() {
    const name = S.coName.trim().replace(/\s+/g, ' ');
    const sector = M.sectors.find((s) => s.id === S.sectorId) || M.sectors[0];
    const scale = M.scales.find((s) => s.id === S.scaleId) || M.scales[0];
    if (name.length < 3) return failField('name', 'Company names need at least 3 characters.', 'coName');
    if (S.companies.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      return failField('name', `“${name}” already exists in the ledger — choose another name.`, 'coName');
    }
    if (shortOf(scale.cost)) {
      return failField('name', `Treasury short by ${(scale.cost - S.treasury).toFixed(1)}M for a ${scale.name} venture.`, 'coName');
    }
    const co = {
      id: `co-${S.nextId}`,
      name,
      sector: sector.name,
      est: 1958,
      revenue: scale.output,
      note: `${sector.blurb} · ${scale.name} scale · ${scale.jobs} jobs`,
      tag: 'Royal charter',
    };
    S.nextId += 1;
    S.treasury = round2(S.treasury - scale.cost);
    S.companies.unshift(co);
    S.selectedId = co.id;
    S.coName = '';
    S.err = '';
    S.scrollListTop = true;
    pendingFocus = 'coName';
    render();
    toast(`${name} founded · ${scale.name} venture · −${scale.cost.toFixed(1)}M`);
  }

  function submitChat() {
    const text = S.draft.trim();
    if (!text) return;
    const chat = S.chats.find((c) => c.id === S.chatId) || S.chats[0];
    S.clock += 1;
    const time = clockStr(S.clock);
    chat.messages.push({ from: 'me', who: 'You', initials: 'SA', time, text });
    chat.preview = `You: ${text}`;
    chat.time = time;
    S.draft = '';
    pendingFocus = 'chatInput';
    render();
  }

  document.addEventListener('submit', (e) => {
    const form = e.target.closest ? e.target.closest('form[data-form]') : null;
    if (!form) return;
    e.preventDefault();
    const kind = form.dataset.form;
    if (kind === 'welcome') submitWelcome();
    else if (kind === 'company') submitCompany();
    else if (kind === 'chat') submitChat();
  });

  /* ================= INPUTS ================= */

  function clearFieldError(el, model) {
    el.classList.remove('has-err');
    el.setAttribute('aria-invalid', 'false');
    const form = el.closest('form');
    const hasKeyed = S.err && (S.err === model || (SCREEN === 'companies' && S.err === 'name'));
    if (hasKeyed) {
      S.err = '';
      S.errMsg = '';
      const msg = form && form.querySelector('.form-msg');
      if (msg) msg.innerHTML = '';
    }
  }

  document.addEventListener('input', (e) => {
    const el = e.target.closest ? e.target.closest('[data-model]') : null;
    if (!el) return;
    const model = el.dataset.model;
    let val = el.value;
    if (model === 'code') {
      val = val.replace(/\D/g, '').slice(0, 4);
      if (el.value !== val) el.value = val;
    }
    if (!(model in S)) return;
    S[model] = val;
    clearFieldError(el, model);
  });

  /* ================= KEYBOARD (modal, Esc) ================= */

  function modalFocusables() {
    const sheet = view.querySelector('.ov-sheet');
    if (!sheet) return null;
    const list = $$('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])', sheet);
    return { sheet, list };
  }

  document.addEventListener('keydown', (e) => {
    if (SCREEN === 'state' && S.overviewOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeOverview();
        return;
      }
      if (e.key === 'Tab') {
        const info = modalFocusables();
        if (!info || !info.list.length) {
          e.preventDefault();
          return;
        }
        const { sheet, list } = info;
        const first = list[0];
        const last = list[list.length - 1];
        const active = document.activeElement;
        if (!sheet.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && (active === first || active === sheet)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (e.key === 'Escape' && body.classList.contains('full') && !document.fullscreenElement) {
      body.classList.remove('full');
      updateFullBtn();
      fit();
    }
  });

  /* ================= DELEGATED CLICKS: ACT ================= */

  document.addEventListener('click', (e) => {
    const el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    if (el.tagName === 'A' || el.closest('a[href]')) return;
    const fn = ACT[el.dataset.act];
    if (fn && !el.disabled) fn(el, e);
  });

  /* ================= SHELL BINDINGS ================= */

  $('#brandBtn').addEventListener('click', () => go('home'));
  $$('#hud [data-hud-go]').forEach((b) => {
    b.addEventListener('click', () => go(b.dataset.hudGo));
  });
  dock.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('.dock-btn') : null;
    if (!b) return;
    go(b.dataset.screen);
  });

  window.addEventListener('hashchange', () => {
    const id = screenFromHash();
    if (id && id !== SCREEN) showScreen(id);
  });

  /* ================= RENDER REGISTRY ================= */

  const RENDER = {
    home: renderHome,
    welcome: renderWelcome,
    map: renderMap,
    companies: renderCompanies,
    chat: renderChat,
    cities: renderCities,
    army: renderArmy,
    state: renderState,
  };

  /* ================= BOOT ================= */

  (function boot() {
    const q = (params.get('screen') || '').trim().toLowerCase();
    const fromHash = screenFromHash();
    const start = SCREEN_IDS.includes(q) ? q : (fromHash || 'home');
    SCREEN = start;
    S = initScreen(start);
    enterAnim = !body.classList.contains('instant');
    render();

    const want = '#/' + SCREEN;
    if (location.hash !== want) {
      try { history.replaceState(null, '', location.pathname + location.search + want); }
      catch (_) { location.hash = want; }
    }

    const tm = params.get('toast');
    if (tm) setToastLater(tm);

    updateFullBtn();
    fit();
  })();
})();
