/* =========================================================
   Malines — Variant B · MIDNIGHT GLASS
   Nocturnal glass command deck · all 8 screens in #view
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const M = window.M;
  const { esc, fmt, signed, signedMoney, clamp, clone, statusOf, nationalUnrest, avgLoyalty, totalGarrison } = M;
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const view = $('#view');
  const device = $('#device');
  const toastEl = $('#toast');
  const modalRoot = $('#modalRoot');
  window.__variant = 'b';

  const r1 = (n) => Math.round(n * 10) / 10;
  const money = (n) => `${n.toFixed(1)}M`;
  const initials = (name) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '??';

  /* ================= Icons ================= */
  const ICONS = {
    home: '<path d="M3 18h18l-1.6-10-4.6 3.6L12 4.5 9.2 11.6 4.6 8 3 18z"/>',
    welcome: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 4v3M5.2 8.6l2 2M18.8 8.6l-2 2"/>',
    map: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.6" r="2.6"/>',
    companies: '<path d="M4 20v-8M9.5 20V5M15 20V9M20 20v-6M2.5 20h19"/>',
    chat: '<path d="M20 15a2 2 0 0 1-2 2H9l-5 3V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9z"/>',
    cities: '<path d="M3 21h18M5 21V9h5v12M10 21V4h5v17M15 21v-9h4v9M7 12h1M7 15h1M12 8h1M12 12h1M17 15h1"/>',
    army: '<path d="M12 3l7 3v5.2c0 4.4-2.9 7.9-7 9.8-4.1-1.9-7-5.4-7-9.8V6l7-3z"/><path d="M9 12l2.2 2.2 4-4.4"/>',
    state: '<path d="M3 21h18M4 10h16M12 3L3 8h18l-9-5zM6 10v8M10 10v8M14 10v8M18 10v8"/>',
    crown: '<path d="M3 18h18l-1.6-10-4.6 3.6L12 4.5 9.2 11.6 4.6 8 3 18z"/>',
    arrow: '<path d="M5 12h13M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H6M11 6l-6 6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    send: '<path d="M4 12l16-8-6 16-2.5-6.5L4 12z"/>',
    mic: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
    micOff: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6M4 4l16 16"/>',
    calendar: '<path d="M5 6h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM4 10h16M8 3v5M16 3v5"/>',
    shield: '<path d="M12 3l7 3v5.2c0 4.4-2.9 7.9-7 9.8-4.1-1.9-7-5.4-7-9.8V6l7-3z"/>',
    table: '<path d="M4 5h16v14H4zM4 10h16M4 15h16M10 5v14"/>',
    drop: '<path d="M12 3s6 6.4 6 10.5a6 6 0 0 1-12 0C6 9.4 12 3 12 3z"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/>',
    energy: '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>',
    industry: '<path d="M3 21V11l5 3v-3l5 3V8l5 3V5h3v16H3z"/>',
    agri: '<path d="M12 21v-8M12 13c0-4 3-7 7-7 0 4-3 7-7 7zM12 15c0-3-2.5-6-6-6 0 3 2.5 6 6 6z"/>',
    infra: '<path d="M5 21L8 3M19 21l-3-18M12 5v3M12 11v3M12 17v3"/>',
    trade: '<path d="M3 8l9-4 9 4v8l-9 4-9-4V8zM3 8l9 4 9-4M12 12v8"/>',
    finance: '<path d="M3 21h18M4 10h16M12 3L3 8h18l-9-5zM6 10v8M10 10v8M14 10v8M18 10v8"/>',
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4 1.3 6L12 16.4 6.6 19.3l1.3-6-4.5-4 6-.7L12 3z" fill="currentColor" stroke="none"/>',
    coins: '<path d="M12 3v18M8 7.5h6.2a2.8 2.8 0 0 1 0 5.6H9.8a2.8 2.8 0 0 0 0 5.6H16"/>',
    users: '<path d="M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M17 14a5 5 0 0 1 5 6"/>',
  };
  function ico(name, cls = '') {
    return `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
  }

  /* ================= Shared session state ================= */
  const DOCTRINES = {
    oil: { name: 'Oil Concessions', ico: 'drop', blurb: 'Sell the future carefully; let the desert pay for the throne.', treasury: 6.0, stability: 2, unrest: 0 },
    garrison: { name: 'Garrison State', ico: 'shield', blurb: 'Order before plenty. Steel first, and the tribes will follow.', treasury: -1.5, stability: 4, unrest: -4 },
    reform: { name: 'Radiant Reform', ico: 'spark', blurb: 'Schools and clinics before palaces; win the towns.', treasury: -2.5, stability: 5, unrest: -2 },
  };
  const DOCTRINE_ORDER = ['oil', 'garrison', 'reform'];
  const BUDGETS = {
    low: { label: 'Low', mult: 0.5, approval: -6, unrest: 5, short: 'LOW' },
    standard: { label: 'Standard', mult: 1.0, approval: 2, unrest: -1, short: 'STD' },
    high: { label: 'High', mult: 1.6, approval: 7, unrest: -5, short: 'HIGH' },
  };
  const BUDGET_ORDER = ['low', 'standard', 'high'];
  const tierCost = (d, tier) => r1(d.baseCost * BUDGETS[tier].mult);

  function rankFor(level) {
    if (level >= 50) return 'Command Sergeant Major';
    if (level >= 40) return 'First Sergeant';
    if (level >= 30) return 'Master Sergeant';
    if (level >= 20) return 'Sergeant First Class';
    if (level >= 10) return 'Staff Sergeant';
    return 'Sergeant';
  }

  const S = {
    screen: 'home',
    treasury: M.meta.treasury,
    stability: M.meta.stability,
    unrest: M.meta.unrest,
    doctrineApplied: false,
    chats: clone(M.chats).map((c) => ({ ...c, unread: (c.id === 'nasser' || c.id === 'reza') ? 1 : 0 })),
    chatId: 'world',
    companies: clone(M.companies),
    companyId: 'aramco',
    companySeq: 1,
    decisions: clone(M.decisions),
    mapCityId: 'riyadh',
    districts: clone(M.districts),
    districtId: 'olaya',
    pendingTier: {},
    citizens: clone(M.citizens).map((c, i) => ({ ...c, action: ['Road survey', 'Water pipeline', 'Wage support'][i] || 'Ward visit' })),
    provinces: clone(M.provinces),
    provinceId: 'riyadh',
    factionId: 'court',
    stateTab: 'provinces',
    factions: clone(M.factions),
    directives: clone(M.directives),
    policies: new Set(),
    soldiers: clone(M.soldiers),
    soldierId: 'khalid',
    armyTab: 'roster',
    divisionId: 'royal',
    divisions: clone(M.divisions),
    wel: { step: 1, ruler: 'King Saud', house: 'House of Saud', capital: 'Riyadh', doctrine: 'oil', errors: {}, msg: '', msgType: '', focusId: null },
    coForm: { name: '', sector: 'industry', scale: 'medium', error: '' },
    citiesMsg: '',
    overviewOpen: false,
  };
  S.districts.forEach((d) => { S.pendingTier[d.id] = d.budget; });

  /* ================= Toast ================= */
  let toastTimer = 0;
  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  /* ================= Fit / fullscreen ================= */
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
    const btn = $('#fullBtn');
    const on = body.classList.contains('full') || !!document.fullscreenElement;
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
    btn.title = on ? 'Exit fullscreen' : 'Fullscreen';
  }
  async function toggleFull() {
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch (_) { /* noop */ }
      return;
    }
    if (body.classList.contains('full')) {
      body.classList.remove('full');
      updateFullBtn();
      fit();
      toast('Windowed');
      return;
    }
    try {
      if (!document.documentElement.requestFullscreen) throw new Error('unsupported');
      await document.documentElement.requestFullscreen();
      nativeFs = true;
      body.classList.add('full');
      updateFullBtn();
      fit();
      toast('Fullscreen');
    } catch (_) {
      body.classList.add('full');
      updateFullBtn();
      fit();
      toast('Fullscreen');
    }
  }

  /* ================= HUD ================= */
  function paintHud(flash) {
    $('#chipTreasuryVal').textContent = money(S.treasury);
    $('#chipStabilityVal').textContent = `${S.stability}%`;
    $('#chipUnrestVal').textContent = `${S.unrest}%`;
    if (flash) {
      const list = Array.isArray(flash) ? flash : [flash];
      list.forEach((key) => {
        const id = { treasury: '#chipTreasury', stability: '#chipStability', unrest: '#chipUnrest' }[key];
        const c = id && $(id);
        if (c) { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
      });
    }
  }

  /* ================= Dock ================= */
  function buildDock() {
    $('#dock').innerHTML = M.screens.map((s) =>
      `<button class="dock-btn" type="button" data-screen="${s.id}" aria-label="${esc(s.label)} — ${esc(s.kicker)}" title="${esc(s.label)}">${ico(s.id)}<span>${esc(s.label)}</span></button>`
    ).join('');
    $$('.dock-btn').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.screen !== S.screen) showScreen(b.dataset.screen);
    }));
  }
  function paintDock() {
    $$('.dock-btn').forEach((b) => {
      const on = b.dataset.screen === S.screen;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  /* ================= Routing ================= */
  const SCREEN_MAP = {
    home: () => renderHome(), welcome: () => renderWelcome(), map: () => renderMap(), companies: () => renderCompanies(),
    chat: () => renderChat(), cities: () => renderCities(), army: () => renderArmy(), state: () => renderState(),
  };
  const SCREENS = Object.fromEntries(M.screens.map((s) => [s.id, s]));

  function resetTransient(id) {
    if (id === 'welcome') {
      S.wel = { step: 1, ruler: 'King Saud', house: 'House of Saud', capital: 'Riyadh', doctrine: 'oil', errors: {}, msg: '', msgType: '', focusId: null };
    } else if (id === 'companies') {
      S.coForm = { name: '', sector: 'industry', scale: 'medium', error: '' };
      S.companyId = S.companies[0] ? S.companies[0].id : '';
    } else if (id === 'map') {
      S.mapCityId = S.decisions ? 'riyadh' : 'riyadh';
    } else if (id === 'chat') {
      S.chatId = 'world';
    } else if (id === 'cities') {
      S.districtId = 'olaya';
      S.citiesMsg = '';
      S.districts.forEach((d) => { S.pendingTier[d.id] = d.budget; });
    } else if (id === 'army') {
      S.armyTab = 'roster';
      S.soldierId = S.soldiers[0] ? S.soldiers[0].id : 'khalid';
      S.divisionId = 'royal';
    } else if (id === 'state') {
      S.stateTab = 'provinces';
      S.provinceId = 'riyadh';
      S.factionId = 'court';
      S.policies.clear();
      if (S.overviewOpen) closeOverview({ silent: true, noFocus: true });
    }
  }

  function showScreen(id, opts = {}) {
    if (!SCREEN_MAP[id]) id = 'home';
    if (S.screen !== id) resetTransient(S.screen);
    if (S.overviewOpen) closeOverview({ silent: true, noFocus: true });
    S.screen = id;
    const meta = SCREENS[id];
    document.title = `Malines — ${meta.label} · Midnight Glass`;
    $('#sectionTitle').textContent = meta.label;
    $('#sectionSub').textContent = `${meta.kicker} · ${M.meta.date}`;
    paintDock();
    view.innerHTML = SCREEN_MAP[id]();
    bindScreen(id);
    paintHud();
    if (!opts.fromHash) {
      const hash = `#/${id}`;
      if (location.hash !== hash) {
        try { history.replaceState(null, '', `${location.pathname}${location.search}${hash}`); }
        catch (_) { location.hash = hash; }
      }
    }
  }

  function bindScreen(id) {
    if (id === 'home') {
      $$('#view [data-go]').forEach((b) => b.addEventListener('click', () => showScreen(b.dataset.go)));
    }
    else if (id === 'welcome') bindWelcome();
    else if (id === 'map') bindMap();
    else if (id === 'companies') bindCompanies();
    else if (id === 'chat') bindChat();
    else if (id === 'cities') bindCities();
    else if (id === 'army') bindArmy();
    else if (id === 'state') bindState();
  }

  /* ================= HOME ================= */
  function renderHome() {
    const stab = S.stability;
    const avgU = nationalUnrest(S.provinces);
    const R = 62;
    const CIRC = 2 * Math.PI * R;
    const arc = CIRC * clamp(stab, 0, 100) / 100;
    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const a = (i * 6 * Math.PI) / 180;
      const r1 = 70; const r2 = i % 5 === 0 ? 79 : 75;
      ticks += `<line x1="${(90 + Math.sin(a) * r1).toFixed(1)}" y1="${(90 - Math.cos(a) * r1).toFixed(1)}" x2="${(90 + Math.sin(a) * r2).toFixed(1)}" y2="${(90 - Math.cos(a) * r2).toFixed(1)}" stroke="rgba(160,232,224,${i % 5 === 0 ? 0.55 : 0.22})" stroke-width="${i % 5 === 0 ? 1.6 : 1}"/>`;
    }
    return `<section class="scr home" aria-label="Command deck">
      <div class="home-cine" aria-hidden="true">
        <img class="home-photo" src="../assets/atrium.jpg" alt="" />
        <span class="home-grade"></span>
        <span class="home-fog"></span>
      </div>
      <div class="home-copy">
        <div class="hero-crown">${ico('crown')}<span>Kingdom of Saudi Arabia · Night Watch</span></div>
        <h1 class="wordmark">Malines</h1>
        <p class="hero-tagline">History is not a single line.</p>
        <div class="hero-kicker">A Game of Alternate History <i></i> 14 March 1958 <i></i> Riyadh</div>
        <div class="hero-actions">
          <button class="btn primary" type="button" data-go="state">${ico('arrow')} Continue</button>
          <button class="btn ghost" type="button" data-go="welcome">${ico('plus')} New Campaign</button>
        </div>
      </div>
      <div class="hero-dial" role="img" aria-label="Stability ${stab} percent, national unrest ${avgU} percent">
        <svg class="dial" viewBox="0 0 180 180" aria-hidden="true">
          <defs>
            <linearGradient id="dialGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#b9fbf1"/><stop offset="0.55" stop-color="#7fe6d6"/><stop offset="1" stop-color="#3fb5a6"/>
            </linearGradient>
          </defs>
          <g class="dial-outer">${ticks}<circle cx="90" cy="90" r="86" fill="none" stroke="rgba(127,230,214,.3)" stroke-width="1" stroke-dasharray="2 8"/></g>
          <circle cx="90" cy="90" r="68" fill="rgba(6,28,36,.42)" stroke="rgba(160,232,224,.14)" stroke-width="1"/>
          <circle cx="90" cy="90" r="${R}" fill="none" stroke="rgba(140,220,215,.13)" stroke-width="7"/>
          <circle class="dial-prog" cx="90" cy="90" r="${R}" fill="none" stroke="url(#dialGrad)" stroke-width="7" stroke-linecap="round"
            stroke-dasharray="${CIRC.toFixed(1)}" stroke-dashoffset="${(CIRC - arc).toFixed(1)}" transform="rotate(-90 90 90)"/>
          <g class="dial-orbit"><circle cx="90" cy="28" r="2.6" fill="#d8fffa"/><circle cx="90" cy="28" r="6" fill="none" stroke="rgba(127,230,214,.4)" stroke-width="1"/></g>
        </svg>
        <div class="dial-center">
          <b>${stab}%</b>
          <span>Stability</span>
          <i></i>
          <em>Unrest ${avgU}%</em>
        </div>
      </div>
    </section>`;
  }

  /* ================= WELCOME ================= */
  function welcomeSummary() {
    const w = S.wel;
    const d = DOCTRINES[w.doctrine] || DOCTRINES.oil;
    const fx = [];
    if (d.treasury) fx.push(`<span class="tag ${d.treasury < 0 ? 'coral' : 'mint'}">${signedMoney(d.treasury)} treasury</span>`);
    if (d.stability) fx.push(`<span class="tag mint">${signed(d.stability)} stability</span>`);
    if (d.unrest) fx.push(`<span class="tag ${d.unrest > 0 ? 'coral' : 'mint'}">${signed(d.unrest)} unrest</span>`);
    return `<div class="wel-summary">
      <div class="sum-row"><span class="sum-k">Sovereign</span><span class="sum-v">${esc(w.ruler.trim() || '—')}</span></div>
      <div class="sum-row"><span class="sum-k">Royal House</span><span class="sum-v">${esc(w.house.trim() || '—')}</span></div>
      <div class="sum-row"><span class="sum-k">Capital</span><span class="sum-v">${esc(w.capital)}</span></div>
      <div class="sum-row"><span class="sum-k">Doctrine</span><span class="sum-v aqua">${esc(d.name)}</span></div>
      <div class="sum-row wide"><span class="sum-k">Founding Effect</span><span class="sum-v" style="display:flex;gap:4px;flex-wrap:wrap">${fx.join('')}</span></div>
    </div>
    <p class="wel-summary-note">“${esc(d.blurb)}” — Your first decree awaits in the Divan. Every choice rewrites the line of history.</p>`;
  }

  function renderWelcome() {
    const w = S.wel;
    const err = w.errors || {};
    const steps = [
      { n: 1, name: 'Sovereign', sub: 'Name the throne' },
      { n: 2, name: 'Doctrine', sub: 'Choose a founding path' },
      { n: 3, name: 'Dispatch', sub: 'Review and enter' },
    ];
    const stepHead = [
      { eye: 'Step 1 of 3 · Sovereign', h: 'Who takes the throne?' },
      { eye: 'Step 2 of 3 · Doctrine', h: 'What is the founding bet?' },
      { eye: 'Step 3 of 3 · Dispatch', h: 'Sign the royal charter' },
    ][w.step - 1];
    let bodyHtml = '';
    if (w.step === 1) {
      bodyHtml = `<div class="wel-grid">
        <label class="field${err.ruler ? ' is-invalid' : ''}">
          <span>Sovereign name</span>
          <input id="welRuler" type="text" maxlength="28" value="${esc(w.ruler)}" placeholder="e.g. King Saud" autocomplete="off" aria-invalid="${err.ruler ? 'true' : 'false'}" aria-describedby="welErrRuler" />
          <span class="field-err" id="welErrRuler">${esc(err.ruler || '')}</span>
        </label>
        <label class="field${err.house ? ' is-invalid' : ''}">
          <span>Royal house</span>
          <input id="welHouse" type="text" maxlength="28" value="${esc(w.house)}" placeholder="e.g. House of Saud" autocomplete="off" aria-invalid="${err.house ? 'true' : 'false'}" aria-describedby="welErrHouse" />
          <span class="field-err" id="welErrHouse">${esc(err.house || '')}</span>
        </label>
        <label class="field">
          <span>Capital of the realm</span>
          <select id="welCapital" aria-label="Capital of the realm">
            ${['Riyadh', 'Jeddah', 'Medina', 'Dammam'].map((c) => `<option value="${c}"${w.capital === c ? ' selected' : ''}>${c}</option>`).join('')}
          </select>
          <span class="field-err"></span>
        </label>
        <div class="field">
          <span>Starting era</span>
          <div class="wel-era">${ico('calendar')} 14 March 1958 · Night Watch</div>
          <span class="field-err"></span>
        </div>
      </div>
      <p class="wel-hint">Your name will be etched into the glass of the command deck. Both names need at least 2 letters.</p>`;
    } else if (w.step === 2) {
      bodyHtml = `<div class="doc-grid" role="radiogroup" aria-label="Founding doctrine">
        ${DOCTRINE_ORDER.map((id) => {
          const d = DOCTRINES[id];
          const on = w.doctrine === id;
          const fx = [];
          if (d.treasury) fx.push(`<span class="${d.treasury < 0 ? 'bad' : ''}">${signedMoney(d.treasury)}</span>`);
          if (d.stability) fx.push(`<span>${signed(d.stability)} stability</span>`);
          if (d.unrest) fx.push(`<span class="${d.unrest > 0 ? 'bad' : ''}">${signed(d.unrest)} unrest</span>`);
          return `<button class="doc-card${on ? ' is-on' : ''}" type="button" role="radio" aria-checked="${on}" data-doctrine="${id}">
            <span class="doc-check">${ico('check')}</span>
            <span class="doc-ico">${ico(d.ico)}</span>
            <b class="doc-name">${esc(d.name)}</b>
            <span class="doc-blurb">${esc(d.blurb)}</span>
            <span class="doc-fx">${fx.join('')}</span>
          </button>`;
        }).join('')}
      </div>
      <p class="wel-hint">Doctrine sets your opening treasury and public mood. You can steer again later through Royal Directives in State Control.</p>`;
    } else {
      bodyHtml = welcomeSummary();
    }
    return `<section class="scr welcome" aria-label="New campaign onboarding">
      <aside class="card wel-steps">
        <div class="eyebrow">Foundation</div>
        <h2 class="h2" style="font-size:14px;margin-top:2px">Shape the Kingdom</h2>
        <p class="serif">Three quiet decisions before the first decree.</p>
        <div class="stepper" role="tablist" aria-label="Onboarding steps">
          ${steps.map((s) => `<button class="step-btn${w.step === s.n ? ' is-active' : ''}${w.step > s.n ? ' is-done' : ''}" type="button" role="tab" aria-selected="${w.step === s.n}" data-step="${s.n}">
            <span class="step-num">${w.step > s.n ? ico('check') : `0${s.n}`}</span>
            <span class="step-txt"><b>${s.name}</b><span>${s.sub}</span></span>
          </button>`).join('')}
        </div>
        <div class="wel-note"><b>Malines · 1958</b>“History is not a single line. Yours begins tonight.”</div>
      </aside>
      <div class="card wel-main">
        <form class="wel-form" id="welForm" novalidate autocomplete="off">
          <div class="wel-head">
            <div><div class="eyebrow">${stepHead.eye}</div><h2 class="h2">${stepHead.h}</h2></div>
            <span class="tag mint">Onboarding</span>
          </div>
          <div class="wel-body">${bodyHtml}</div>
          <div class="wel-foot">
            <div class="wel-msg${w.msgType ? ` ${w.msgType}` : ''}" role="status" aria-live="polite">${esc(w.msg || '')}</div>
            <div class="wel-btns">
              ${w.step > 1 ? `<button class="btn ghost" type="button" data-wel="back">${ico('arrowLeft')} Back</button>` : ''}
              ${w.step < 3
    ? `<button class="btn primary" type="submit">${w.step === 1 ? 'Continue' : 'Review Charter'} ${ico('arrow')}</button>`
    : `<button class="btn ghost" type="button" data-finish="home">Command Deck</button><button class="btn primary" type="button" data-finish="map">${ico('crown')} Enter the Kingdom</button>`}
            </div>
          </div>
        </form>
      </div>
    </section>`;
  }

  function validateWel() {
    const w = S.wel;
    const errors = {};
    w.ruler = w.ruler.trim();
    w.house = w.house.trim();
    if (w.ruler.length < 2) errors.ruler = 'Enter at least 2 characters for the sovereign.';
    else if (!/[A-Za-z]/.test(w.ruler)) errors.ruler = 'Use letters for the sovereign name.';
    if (w.house.length < 2) errors.house = 'Enter at least 2 characters for the royal house.';
    else if (!/[A-Za-z]/.test(w.house)) errors.house = 'Use letters for the royal house.';
    w.errors = errors;
    if (Object.keys(errors).length) {
      w.focusId = errors.ruler ? 'welRuler' : 'welHouse';
      w.msg = 'Please correct the highlighted fields.';
      w.msgType = 'err';
      return false;
    }
    w.focusId = null;
    return true;
  }

  function openWelcome() {
    view.innerHTML = renderWelcome();
    bindWelcome();
  }

  function finishWelcome(dest) {
    const w = S.wel;
    if (!S.doctrineApplied) {
      const d = DOCTRINES[w.doctrine] || DOCTRINES.oil;
      S.doctrineApplied = true;
      S.treasury = Math.max(0, r1(S.treasury + d.treasury));
      S.stability = clamp(S.stability + d.stability, 0, 100);
      if (d.unrest) {
        S.provinces.forEach((p) => { p.unrest = clamp(p.unrest + d.unrest, 0, 100); });
        S.unrest = nationalUnrest(S.provinces);
      }
      toast(`${w.ruler} takes the helm · ${d.name}`);
    } else {
      toast(dest === 'map' ? `${w.ruler} · the Kingdom awaits` : `Campaign of ${w.ruler} held in session`);
    }
    showScreen(dest);
  }

  function bindWelcome() {
    const form = $('#welForm');
    if (!form) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const w = S.wel;
      if (w.step === 1) {
        if (validateWel()) {
          w.step = 2; w.msg = 'Sovereign recorded · choose a founding doctrine.'; w.msgType = 'ok';
          openWelcome();
        } else openWelcome();
      } else if (w.step === 2) {
        w.step = 3; w.msg = 'Review the charter, then enter the Kingdom.'; w.msgType = 'ok';
        openWelcome();
      }
    });
    $$('.wel-steps [data-step]').forEach((b) => b.addEventListener('click', () => {
      const target = Number(b.dataset.step);
      const w = S.wel;
      if (target === w.step) return;
      if (target > 1 && !validateWel()) { openWelcome(); return; }
      w.step = target; w.msg = ''; w.msgType = ''; w.errors = {};
      openWelcome();
    }));
    const back = $('#welForm [data-wel="back"]');
    if (back) back.addEventListener('click', () => {
      const w = S.wel;
      w.step = Math.max(1, w.step - 1); w.msg = ''; w.msgType = ''; w.errors = {};
      openWelcome();
    });
    $$('#welForm [data-finish]').forEach((b) => b.addEventListener('click', () => finishWelcome(b.dataset.finish)));
    $$('#welForm [data-doctrine]').forEach((b) => b.addEventListener('click', () => {
      S.wel.doctrine = b.dataset.doctrine;
      $$('#welForm [data-doctrine]').forEach((x) => {
        const on = x === b;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-checked', String(on));
      });
    }));
    const ruler = $('#welRuler');
    const house = $('#welHouse');
    if (ruler) ruler.addEventListener('input', () => {
      S.wel.ruler = ruler.value;
      S.wel.errors = S.wel.errors || {}; delete S.wel.errors.ruler;
      const f = ruler.closest('.field'); if (f) { f.classList.remove('is-invalid'); const er = f.querySelector('.field-err'); if (er) er.textContent = ''; }
      ruler.setAttribute('aria-invalid', 'false');
      const m = $('#welForm .wel-msg'); if (m && S.wel.msgType === 'err') { m.textContent = ''; m.className = 'wel-msg'; S.wel.msg = ''; S.wel.msgType = ''; }
    });
    if (house) house.addEventListener('input', () => {
      S.wel.house = house.value;
      S.wel.errors = S.wel.errors || {}; delete S.wel.errors.house;
      const f = house.closest('.field'); if (f) { f.classList.remove('is-invalid'); const er = f.querySelector('.field-err'); if (er) er.textContent = ''; }
      house.setAttribute('aria-invalid', 'false');
      const m = $('#welForm .wel-msg'); if (m && S.wel.msgType === 'err') { m.textContent = ''; m.className = 'wel-msg'; S.wel.msg = ''; S.wel.msgType = ''; }
    });
    const cap = $('#welCapital');
    if (cap) cap.addEventListener('change', () => { S.wel.capital = cap.value; });
    if (S.wel.focusId) {
      const f = $('#' + S.wel.focusId);
      if (f) { try { f.focus({ preventScroll: true }); } catch (_) { f.focus(); } }
    }
  }

  /* ================= MAP ================= */
  const cityById = (id) => M.cities.find((c) => c.id === id) || M.cities[0];

  function mapDossierHtml(c) {
    return `<div class="dos-head">
        <div>
          <div class="eyebrow">City Dossier · ${esc(c.region)}</div>
          <div class="dos-title-row"><h2 class="dos-name">${esc(c.name)}</h2>${c.capital ? '<span class="tag gold">Capital</span>' : ''}</div>
        </div>
        <div class="dos-loyalty"><b>${c.loyalty}%</b><span>Loyal</span></div>
      </div>
      <p class="serif dos-note">${esc(c.note)}</p>
      <div class="dos-grid">
        <div class="dos-cell"><span class="dos-k">Population</span><b class="dos-v">${fmt(c.pop)}</b></div>
        <div class="dos-cell"><span class="dos-k">Garrison</span><b class="dos-v">${fmt(c.garrison)}</b></div>
        <div class="dos-cell wide"><span class="dos-k">Governor</span><b class="dos-v small">${esc(c.governor)}</b></div>
      </div>`;
  }

  function mapDecisionsHtml() {
    const funded = S.decisions.filter((d) => d.funded).length;
    return `<div class="dec-head"><div class="eyebrow">Royal Decisions</div><span class="tag mint">${funded} / ${S.decisions.length} funded</span></div>
      <div class="dec-list">
        ${S.decisions.map((d) => `<div class="dec-row">
          <div class="dec-info"><div class="dec-title">${esc(d.title)}</div><div class="dec-fx">${esc(d.cat)} · ${esc(d.effect)}</div></div>
          <div class="dec-side"><span class="dec-cost">${money(d.cost)}</span><button class="dec-btn${d.funded ? ' is-funded' : ''}" type="button" data-fund="${esc(d.id)}" aria-pressed="${d.funded}" aria-label="${d.funded ? 'Unfund' : 'Fund'} ${esc(d.title)}">${d.funded ? 'Unfund' : 'Fund'}</button></div>
        </div>`).join('')}
      </div>`;
  }

  const MAP_POS = {
    riyadh: [52.43, 51.44], jeddah: [38.52, 65.31], medina: [39.32, 52.41],
    dammam: [58.66, 43.74], buraydah: [47.37, 44.18], tabuk: [33.72, 34.97],
    hail: [43.16, 38.87], abha: [44.67, 79.18], najran: [47.65, 82.0],
  };

  function renderMap() {
    const c = cityById(S.mapCityId);
    const leftIds = new Set(['medina', 'tabuk', 'hail', 'abha']);
    const pins = M.cities.map((x) => {
      const pos = MAP_POS[x.id] || [x.x, x.y];
      return `<button class="pin${x.capital ? ' capital' : ''}${x.id === S.mapCityId ? ' is-sel' : ''}${leftIds.has(x.id) ? ' label-left' : ''}" type="button" data-city="${x.id}" style="left:${pos[0]}%;top:${pos[1]}%" aria-pressed="${x.id === S.mapCityId}" aria-label="${esc(x.name)}, ${esc(x.region)}${x.capital ? ', capital' : ''}">
        <span class="pin-dot"></span><span class="pin-label">${esc(x.name)}${x.capital ? ' <span aria-hidden="true">★</span>' : ''}</span>
      </button>`;
    }).join('');
    const funded = S.decisions.filter((d) => d.funded).length;
    return `<section class="scr map" aria-label="Kingdom atlas">
      <div class="card map-stage">
        <div class="map-top">
          <div class="eyebrow">Kingdom Atlas · Arabian Peninsula</div>
          <div class="map-legend"><span class="lg"><i style="background:#ffe0a3"></i>Capital</span><span class="lg"><i style="background:#7fe6d6"></i>City</span><span class="lg"><i style="background:rgba(160,232,224,.35)"></i>Neighbour</span></div>
        </div>
        <div class="map-canvas" id="mapCanvas">
          <img class="map-art" src="b-map.svg" alt="" aria-hidden="true" />
          <span class="map-glow" aria-hidden="true"></span>
          <div class="map-sweep" aria-hidden="true"></div>
          ${pins}
        </div>
        <div class="map-foot">
          <span><b>9</b> cities · Capital <b>Riyadh</b> · 8 provinces</span>
          <span id="mapFoot">Treasury <b>${money(S.treasury)}</b> · <b>${funded}</b> of ${S.decisions.length} decisions funded</span>
        </div>
      </div>
      <div class="map-side">
        <div class="card map-dossier" id="mapDossier" aria-live="polite">${mapDossierHtml(c)}</div>
        <div class="card map-decisions" id="mapDecisions">${mapDecisionsHtml()}</div>
      </div>
    </section>`;
  }

  function paintMapSide() {
    const c = cityById(S.mapCityId);
    const dos = $('#mapDossier');
    if (dos) dos.innerHTML = mapDossierHtml(c);
    const dec = $('#mapDecisions');
    if (dec) dec.innerHTML = mapDecisionsHtml();
    const foot = $('#mapFoot');
    if (foot) {
      const funded = S.decisions.filter((d) => d.funded).length;
      foot.innerHTML = `Treasury <b>${money(S.treasury)}</b> · <b>${funded}</b> of ${S.decisions.length} decisions funded`;
    }
  }

  function selectCity(id, opts = {}) {
    const c = cityById(id);
    S.mapCityId = c.id;
    $$('#mapCanvas .pin').forEach((p) => {
      const on = p.dataset.city === c.id;
      p.classList.toggle('is-sel', on);
      p.setAttribute('aria-pressed', String(on));
    });
    const dos = $('#mapDossier');
    if (dos) dos.innerHTML = mapDossierHtml(c);
    if (!opts.silent) toast(`${c.name} selected · ${c.region} · ${c.loyalty}% loyal`);
  }

  function bindMap() {
    $$('#mapCanvas .pin').forEach((p) => p.addEventListener('click', () => selectCity(p.dataset.city)));
    const dec = $('#mapDecisions');
    if (!dec) return;
    dec.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fund]');
      if (!btn) return;
      const d = S.decisions.find((x) => x.id === btn.dataset.fund);
      if (!d) return;
      if (d.funded) {
        d.funded = false;
        S.treasury = r1(S.treasury + d.cost);
        toast(`Unfunded · ${d.title} · ${money(d.cost)} returned`);
      } else {
        if (S.treasury + 1e-9 < d.cost) {
          toast(`Treasury cannot cover ${d.title} (${money(d.cost)})`);
          return;
        }
        S.treasury = Math.max(0, r1(S.treasury - d.cost));
        d.funded = true;
        toast(`Funded · ${d.title} · ${money(d.cost)} committed`);
      }
      paintMapSide();
      paintHud('treasury');
      const next = $(`#mapDecisions [data-fund="${d.id}"]`);
      if (next) { try { next.focus({ preventScroll: true }); } catch (_) { next.focus(); } }
    });
  }

  /* ================= COMPANIES ================= */
  const SECTOR_ICON = { energy: 'energy', industry: 'industry', agri: 'agri', infra: 'infra', trade: 'trade', finance: 'finance' };
  function sectorIcon(company) {
    const map = { Energy: 'energy', Transport: 'trade', Trade: 'trade', Industry: 'industry', Infrastructure: 'infra', Agriculture: 'agri', Finance: 'finance' };
    return map[company.sector] || 'companies';
  }
  const CO_MAX = 9;

  function coSummary() {
    return { count: S.companies.length, rev: S.companies.reduce((a, c) => a + c.revenue, 0) };
  }
  function currentCompany() {
    return S.companies.find((c) => c.id === S.companyId) || S.companies[0];
  }
  function coListHtml() {
    return S.companies.map((c) => {
      const on = c.id === S.companyId;
      return `<button class="co-row${on ? ' is-sel' : ''}" type="button" data-id="${esc(c.id)}" aria-pressed="${on}">
        <span class="co-badge">${ico(sectorIcon(c))}</span>
        <span class="co-main"><span class="co-name">${esc(c.name)}</span><span class="co-meta">${esc(c.sector)} · Est. ${c.est} · ${esc(c.tag)}</span></span>
        <span class="co-rev">${money(c.revenue)}</span>
      </button>`;
    }).join('');
  }
  function coDetailHtml() {
    const c = currentCompany();
    if (!c) return '<span class="mut">No enterprise on the ledger.</span>';
    return `<div class="cod-row">
        <div class="cod-main">
          <div class="cod-name">${esc(c.name)}</div>
          <div class="cod-meta">${esc(c.sector)} sector · Founded ${c.est} · ${esc(c.tag)}${c.scale ? ` · ${esc(c.scale)} scale` : ''}${c.jobs ? ` · Jobs ${esc(c.jobs)}` : ''}</div>
          <div class="cod-note">${esc(c.note)}</div>
        </div>
        <div class="cod-rev"><b>${money(c.revenue)}</b><span>Revenue</span></div>
      </div>`;
  }
  function coPreviewHtml() {
    const f = S.coForm;
    const sc = M.scales.find((s) => s.id === f.scale) || M.scales[1];
    return `<span>Capital <b class="cap">${money(sc.cost)}</b></span><span>Output <b>+${money(sc.output)}</b></span><span>Jobs <b>${esc(sc.jobs)}</b></span><span>Unrest <b>${signed(sc.unrest)}</b></span>`;
  }
  function paintCoPreview() {
    const el = $('#coPreview');
    if (el) el.innerHTML = coPreviewHtml();
  }
  function paintCompanies(opts = {}) {
    const sum = coSummary();
    const cnt = $('#coCount'); const rev = $('#coRev');
    if (cnt) cnt.textContent = String(sum.count);
    if (rev) rev.textContent = `${sum.rev.toFixed(1)}M revenue`;
    const list = $('#coList'); const detail = $('#coDetail');
    if (list) list.innerHTML = coListHtml();
    if (detail) detail.innerHTML = coDetailHtml();
    paintCoPreview();
    const msg = $('#coMsg');
    if (msg) { msg.textContent = S.coForm.error || ''; msg.classList.toggle('err', !!S.coForm.error); }
    if (list && opts.scrollBottom) list.scrollTop = list.scrollHeight;
    if (opts.refocusRow) {
      const row = $('#coList .co-row.is-sel');
      if (row) { try { row.focus({ preventScroll: true }); } catch (_) { row.focus(); } }
    }
  }

  function renderCompanies() {
    const sum = coSummary();
    const f = S.coForm;
    const sc = M.scales.find((s) => s.id === f.scale) || M.scales[1];
    return `<section class="scr companies" aria-label="Companies ledger">
      <div class="card co-ledger">
        <div class="co-head">
          <div><div class="eyebrow">State Portfolio</div><h2 class="h2">Royal Ledger</h2></div>
          <div class="co-total"><b><i id="coCount">${sum.count}</i><span style="font-size:11px;color:var(--muted);font-weight:600"> / ${CO_MAX}</span></b><span>Enterprises</span><em id="coRev">${sum.rev.toFixed(1)}M revenue</em></div>
        </div>
        <div class="co-list scroll-thin" id="coList">${coListHtml()}</div>
        <div class="co-detail" id="coDetail" aria-live="polite">${coDetailHtml()}</div>
      </div>
      <div class="card co-form">
        <div class="co-form-head">
          <div><div class="eyebrow">Charter Office</div><h2 class="h2">Found a Company</h2></div>
          <span class="tag mint">Capital ${money(sc.cost)}</span>
        </div>
        <form id="coForm" novalidate autocomplete="off">
          <label class="field">
            <span>Company name</span>
            <input id="coName" type="text" maxlength="34" value="${esc(f.name)}" placeholder="e.g. Saudi Ports Authority" aria-describedby="coMsg" aria-invalid="${f.error ? 'true' : 'false'}" />
          </label>
          <div>
            <div class="sector-label"><span>Sector</span><b id="coSectorPick">${esc((M.sectors.find((s) => s.id === f.sector) || M.sectors[0]).name)}</b></div>
            <div class="sector-grid" id="coSectors" role="group" aria-label="Sector" style="margin-top:3px">
              ${M.sectors.map((s) => `<button class="sector-btn${f.sector === s.id ? ' is-on' : ''}" type="button" data-sector="${s.id}" aria-pressed="${f.sector === s.id}" title="${esc(s.blurb)}">${ico(SECTOR_ICON[s.id] || 'companies')}<span>${esc(s.name)}</span></button>`).join('')}
            </div>
          </div>
          <div>
            <div class="sector-label"><span>Scale of charter</span><b id="coScalePick">${esc((M.scales.find((s) => s.id === f.scale) || M.scales[1]).name)}</b></div>
            <div class="scale-row" id="coScales" role="group" aria-label="Scale" style="margin-top:3px">
              ${M.scales.map((s) => `<button class="scale-btn${f.scale === s.id ? ' is-on' : ''}" type="button" data-scale="${s.id}" aria-pressed="${f.scale === s.id}"><b>${esc(s.name)}</b><span>${money(s.cost)} · +${money(s.output)}</span></button>`).join('')}
            </div>
          </div>
          <div class="co-preview" id="coPreview" aria-live="polite">${coPreviewHtml()}</div>
          <div class="co-msg" id="coMsg" role="alert">${esc(f.error || '')}</div>
          <button class="btn primary co-submit" id="coFound" type="submit">${ico('plus')} Found Company</button>
        </form>
      </div>
    </section>`;
  }

  function foundCompany() {
    const f = S.coForm;
    const input = $('#coName');
    if (input) f.name = input.value;
    const name = String(f.name || '').trim().replace(/\s+/g, ' ');
    const sc = M.scales.find((s) => s.id === f.scale) || M.scales[1];
    const sector = M.sectors.find((s) => s.id === f.sector) || M.sectors[0];
    const fail = (msg) => {
      f.error = msg;
      const msgEl = $('#coMsg'); const inp = $('#coName');
      if (msgEl) { msgEl.textContent = msg; msgEl.classList.add('err'); }
      if (inp) {
        inp.setAttribute('aria-invalid', 'true');
        inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake');
        inp.focus();
      }
      toast(msg);
    };
    if (name.length < 2) return fail('Name your company with at least 2 letters.');
    if (!/[A-Za-z]/.test(name)) return fail('Company name needs at least one letter.');
    if (S.companies.length >= CO_MAX) return fail(`Charter limit reached · ${CO_MAX} enterprises on the ledger.`);
    if (S.companies.some((c) => c.name.toLowerCase() === name.toLowerCase())) return fail('A company with that name already holds a charter.');
    if (S.treasury + 1e-9 < sc.cost) return fail(`Treasury cannot cover capital of ${money(sc.cost)}.`);
    S.treasury = Math.max(0, r1(S.treasury - sc.cost));
    const co = { id: `new-${S.companySeq++}`, name, sector: sector.name, est: 1958, revenue: sc.output, note: sector.blurb, tag: 'New · Royal Charter', scale: sc.name, jobs: sc.jobs };
    S.companies.push(co);
    S.companyId = co.id;
    f.name = ''; f.error = '';
    const inp = $('#coName');
    if (inp) { inp.value = ''; inp.setAttribute('aria-invalid', 'false'); }
    paintCompanies({ scrollBottom: true });
    paintHud('treasury');
    toast(`${name} founded · ${money(sc.cost)} committed`);
    if (inp) inp.focus();
  }

  function bindCompanies() {
    const list = $('#coList');
    if (list) list.addEventListener('click', (e) => {
      const row = e.target.closest('.co-row');
      if (!row) return;
      S.companyId = row.dataset.id;
      paintCompanies({ refocusRow: true });
      const c = currentCompany();
      if (c) toast(`${c.name} · ${money(c.revenue)} revenue`);
    });
    $$('#coSectors .sector-btn').forEach((b) => b.addEventListener('click', () => {
      S.coForm.sector = b.dataset.sector;
      $$('#coSectors .sector-btn').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
      const sec = M.sectors.find((s) => s.id === S.coForm.sector);
      const pick = $('#coSectorPick'); if (pick && sec) pick.textContent = sec.name;
    }));
    $$('#coScales .scale-btn').forEach((b) => b.addEventListener('click', () => {
      S.coForm.scale = b.dataset.scale;
      $$('#coScales .scale-btn').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
      const sc = M.scales.find((s) => s.id === S.coForm.scale);
      const pick = $('#coScalePick'); if (pick && sc) pick.textContent = sc.name;
      const tag = $('.co-form-head .tag'); if (tag && sc) tag.textContent = `Capital ${money(sc.cost)}`;
      paintCoPreview();
      if (S.coForm.error) { S.coForm.error = ''; const m = $('#coMsg'); if (m) { m.textContent = ''; m.classList.remove('err'); } const inp = $('#coName'); if (inp) inp.setAttribute('aria-invalid', 'false'); }
    }));
    const form = $('#coForm');
    if (form) form.addEventListener('submit', (e) => { e.preventDefault(); foundCompany(); });
    const nameInput = $('#coName');
    if (nameInput) nameInput.addEventListener('input', () => {
      S.coForm.name = nameInput.value;
      if (S.coForm.error) {
        S.coForm.error = '';
        const m = $('#coMsg'); if (m) { m.textContent = ''; m.classList.remove('err'); }
        nameInput.setAttribute('aria-invalid', 'false');
      }
    });
  }

  /* ================= CHAT ================= */
  function currentChat() { return S.chats.find((c) => c.id === S.chatId) || S.chats[0]; }
  function convListHtml() {
    return S.chats.map((c) => {
      const on = c.id === S.chatId;
      return `<button class="conv${on ? ' is-sel' : ''}" type="button" role="tab" aria-selected="${on}" data-chat="${esc(c.id)}">
        <span class="conv-av">${esc(c.initials)}<i aria-hidden="true"></i></span>
        <span class="conv-main">
          <span class="conv-top"><span class="conv-name">${esc(c.name)}</span><span class="conv-time">${esc(c.time)}</span></span>
          <span class="conv-role">${esc(c.role)}</span>
          <span class="conv-preview${c.unread && !on ? ' unread' : ''}">${esc(c.preview)}</span>
        </span>
      </button>`;
    }).join('');
  }
  function msgsHtml(chat) {
    return chat.messages.map((m) => `<div class="msg${m.from === 'me' ? ' me' : ''}">
      <div class="msg-who">${esc(m.from === 'me' ? 'You' : m.who)} <i>${esc(m.time)}</i></div>
      <div class="msg-text">${esc(m.text)}</div>
    </div>`).join('');
  }
  function chatRoomHtml(chat) {
    return `<div class="room-head">
        <div class="avatar" aria-hidden="true">${esc(chat.initials)}</div>
        <div class="room-id"><b id="roomName">${esc(chat.name)}</b><span id="roomMeta">${esc(chat.role)} · Encrypted channel</span></div>
        <span class="tag mint">${chat.group ? 'Council' : 'Direct Line'}</span>
      </div>
      <div class="msgs scroll-thin" id="msgs" role="log" aria-live="polite" aria-label="Messages with ${esc(chat.name)}">${msgsHtml(chat)}</div>
      <form class="composer" id="composer" autocomplete="off">
        <input id="msgInput" type="text" maxlength="180" placeholder="Message ${esc(chat.name)}..." aria-label="Message ${esc(chat.name)}" />
        <button class="send-btn" type="submit" aria-label="Send message" title="Send">${ico('send')}</button>
      </form>`;
  }
  function paintConvList(focusSelected) {
    const el = $('#convList');
    if (!el) return;
    el.innerHTML = convListHtml();
    if (focusSelected) {
      const sel = $('#convList .conv.is-sel');
      if (sel) { try { sel.focus({ preventScroll: true }); } catch (_) { sel.focus(); } }
    }
  }
  function bindComposer() {
    const form = $('#composer');
    if (!form || form.dataset.bound) return;
    form.dataset.bound = '1';
    form.addEventListener('submit', (e) => { e.preventDefault(); sendMessage(); });
  }
  function paintChatRoom() {
    const room = $('#chatRoom');
    if (!room) return;
    const chat = currentChat();
    room.innerHTML = chatRoomHtml(chat);
    bindComposer();
    const msgs = $('#msgs');
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }
  function selectChat(id, opts = {}) {
    const chat = S.chats.find((c) => c.id === id);
    if (!chat) return;
    S.chatId = chat.id;
    chat.unread = 0;
    paintConvList(!!opts.refocus);
    paintChatRoom();
    if (!opts.silent) toast(`${chat.name} · ${chat.messages.length} messages`);
    if (opts.focusInput) { const inp = $('#msgInput'); if (inp) inp.focus(); }
  }
  function sendMessage() {
    const input = $('#msgInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) {
      toast('Write a message first');
      input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
      input.focus();
      return;
    }
    const chat = currentChat();
    const time = M.meta.time;
    chat.messages.push({ from: 'me', who: 'You', initials: 'SA', time, text });
    chat.preview = `You: ${text}`;
    chat.time = time;
    chat.unread = 0;
    input.value = '';
    paintConvList(false);
    const msgs = $('#msgs');
    if (msgs) { msgs.innerHTML = msgsHtml(chat); msgs.scrollTop = msgs.scrollHeight; }
    input.focus();
    toast(`Message sent · ${chat.name}`);
  }
  function renderChat() {
    const chat = currentChat();
    return `<section class="scr chat" aria-label="Diplomatic channels">
      <div class="card chat-list">
        <div class="chat-list-head"><div class="eyebrow">Diplomatic Channels</div><span class="tag mint">${S.chats.length} open</span></div>
        <div class="conv-list scroll-thin" id="convList" role="tablist" aria-label="Conversations">${convListHtml()}</div>
      </div>
      <div class="card chat-room" id="chatRoom">${chatRoomHtml(chat)}</div>
    </section>`;
  }
  function bindChat() {
    const list = $('#convList');
    if (list) list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-chat]');
      if (b) selectChat(b.dataset.chat, { refocus: true, focusInput: false });
    });
    bindComposer();
    const msgs = $('#msgs');
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }

  /* ================= CITIES ================= */
  const PLAN_K = 0.94;
  const districtById = (id) => S.districts.find((d) => d.id === id) || S.districts[0];

  const PLAN_ADJUST = { sinaiyah: { y: 82.5, h: 22.5 } };
  function planBlocksHtml() {
    return S.districts.map((d) => {
      const on = d.id === S.districtId;
      const adj = PLAN_ADJUST[d.id] || {};
      const bx = d.x; const by = adj.y != null ? adj.y : d.y; const bh = adj.h != null ? adj.h : d.h;
      return `<button class="block tone-${esc(d.tone)}${on ? ' is-sel' : ''}" type="button" data-district="${d.id}" aria-pressed="${on}"
          style="left:${(bx * PLAN_K).toFixed(2)}%;top:${(by * PLAN_K).toFixed(2)}%;width:${(d.w * PLAN_K).toFixed(2)}%;height:${(bh * PLAN_K).toFixed(2)}%"
          aria-label="${esc(d.name)}, ${esc(d.kind)}, approval ${d.approval} percent, unrest ${d.unrest} percent, ${BUDGETS[d.budget].label} budget">
        <span class="block-tier">${BUDGETS[d.budget].short}</span>
        <span class="block-name">${esc(d.name)}</span>
        <span class="block-kind">${esc(d.kind)}</span>
      </button>`;
    }).join('');
  }
  function distDetailHtml() {
    const d = districtById(S.districtId);
    const tier = S.pendingTier[d.id] || d.budget;
    const B = BUDGETS[tier];
    const cost = tierCost(d, tier);
    return `<div class="dd-title">
        <div><div class="eyebrow">District Dossier</div><h2 class="dd-name">${esc(d.name)}</h2><div class="dd-sub">${esc(d.sub)} · ${fmt(d.pop)} residents</div></div>
        <span class="tag mint">${esc(d.kind)}</span>
      </div>
      <div class="dd-bars">
        <div><div class="dd-bar-top"><span>Approval</span><b>${d.approval}%</b></div><div class="bar" role="img" aria-label="Approval ${d.approval} percent"><i style="width:${d.approval}%"></i></div></div>
        <div><div class="dd-bar-top"><span>Unrest</span><b class="coral">${d.unrest}%</b></div><div class="bar coral" role="img" aria-label="Unrest ${d.unrest} percent"><i style="width:${d.unrest}%"></i></div></div>
      </div>
      <div class="dd-budget">
        <div class="dd-budget-top"><span>Budget Tier</span><span>Applied: <b>${BUDGETS[d.budget].label}</b></span></div>
        <div class="dd-seg" role="group" aria-label="Budget tier for ${esc(d.name)}" style="margin-top:3px">
          ${BUDGET_ORDER.map((id) => `<button class="dd-tier${tier === id ? ' is-on' : ''}" type="button" data-tier="${id}" aria-pressed="${tier === id}"><b>${BUDGETS[id].label}</b><span>${money(tierCost(d, id))}</span></button>`).join('')}
        </div>
      </div>
      <div class="dd-fx"><span>Projected</span><b class="${B.approval >= 0 ? 'good' : 'bad'}">Approval ${signed(B.approval)}</b><b class="${B.unrest <= 0 ? 'good' : 'bad'}">Unrest ${signed(B.unrest)}</b><b>Cost ${money(cost)}</b></div>
      <button class="btn primary dd-apply" type="button" data-apply="1">${ico('check')} Apply ${B.label} Budget · ${money(cost)}</button>
      <div class="dd-msg" role="status" aria-live="polite">${esc(S.citiesMsg || '')}</div>`;
  }
  function paintPlan(refocusId) {
    const wrap = $('#planBlocks');
    if (wrap) wrap.innerHTML = planBlocksHtml();
    const d = districtById(S.districtId);
    const legend = $('.plan-legend');
    if (legend) legend.innerHTML = `<span>Approval <b>${d.approval}%</b></span><span>Unrest <b style="color:var(--coral)">${d.unrest}%</b></span>`;
    if (refocusId) {
      const b = $(`#planBlocks .block[data-district="${refocusId}"]`);
      if (b) { try { b.focus({ preventScroll: true }); } catch (_) { b.focus(); } }
    }
  }
  function paintDetail() {
    const el = $('#distDetail');
    if (el) el.innerHTML = distDetailHtml();
  }
  function selectDistrict(id, opts = {}) {
    const d = districtById(id);
    S.districtId = d.id;
    S.citiesMsg = '';
    paintPlan(opts.refocusBlock ? d.id : null);
    paintDetail();
    if (!opts.silent) toast(`${d.name} selected · approval ${d.approval}% · unrest ${d.unrest}%`);
  }
  function applyBudget() {
    const d = districtById(S.districtId);
    const tier = S.pendingTier[d.id] || d.budget;
    const B = BUDGETS[tier];
    const cost = tierCost(d, tier);
    if (S.treasury + 1e-9 < cost) {
      S.citiesMsg = `Treasury cannot cover ${money(cost)} for ${d.name}.`;
      paintDetail();
      toast(S.citiesMsg);
      return;
    }
    S.treasury = Math.max(0, r1(S.treasury - cost));
    d.approval = clamp(d.approval + B.approval, 0, 100);
    d.unrest = clamp(d.unrest + B.unrest, 0, 100);
    d.budget = tier;
    S.citiesMsg = '';
    paintPlan();
    paintDetail();
    paintHud('treasury');
    toast(`${d.name} · ${B.label} budget applied · ${money(cost)}`);
    const btn = $('#distDetail [data-apply]');
    if (btn) { try { btn.focus({ preventScroll: true }); } catch (_) { btn.focus(); } }
  }
  function renderCities() {
    const d = districtById(S.districtId);
    return `<section class="scr cities" aria-label="City of Riyadh">
      <div class="card city-plan-card">
        <img class="city-art" src="b-city.svg" alt="" aria-hidden="true" />
        <div class="city-head">
          <div><div class="eyebrow">Riyadh · Municipal Plan</div><h2 class="h2">City of Riyadh</h2></div>
          <div class="plan-legend"><span>Approval <b>${d.approval}%</b></span><span>Unrest <b style="color:var(--coral)">${d.unrest}%</b></span></div>
        </div>
        <div class="plan" id="plan">
          <span class="plan-scan" aria-hidden="true"></span>
          <div id="planBlocks" style="position:absolute;inset:0">${planBlocksHtml()}</div>
        </div>
        <div class="citizens" aria-label="Citizens of Riyadh">
          ${S.citizens.map((c, i) => `<button class="citizen" type="button" data-citizen="${i}" title="${esc(c.quote)} — trust ${c.trust}%, needs ${c.needs}%">
            <span class="cit-av" aria-hidden="true">${esc(initials(c.name))}</span>
            <span class="cit-main">
              <span class="cit-name">${esc(c.name)}</span>
              <span class="cit-addr">${esc(c.district)} · ${esc(c.job)}</span>
              <span class="cit-next">Next: ${esc(c.action)}</span>
            </span>
          </button>`).join('')}
        </div>
      </div>
      <div class="card dist-detail" id="distDetail" aria-live="polite">${distDetailHtml()}</div>
    </section>`;
  }
  function bindCities() {
    const plan = $('#planBlocks');
    if (plan) plan.addEventListener('click', (e) => {
      const b = e.target.closest('[data-district]');
      if (b) selectDistrict(b.dataset.district, { refocusBlock: true });
    });
    $$('.citizens [data-citizen]').forEach((b) => b.addEventListener('click', () => {
      const c = S.citizens[Number(b.dataset.citizen)];
      if (!c) return;
      const d = S.districts.find((x) => x.name === c.district);
      if (d) selectDistrict(d.id, { silent: true });
      if (c) toast(`${c.name} · ${c.district} · next: ${c.action}`);
    }));
    const detail = $('#distDetail');
    if (detail) detail.addEventListener('click', (e) => {
      const tierBtn = e.target.closest('[data-tier]');
      if (tierBtn) {
        const d = districtById(S.districtId);
        S.pendingTier[d.id] = tierBtn.dataset.tier;
        S.citiesMsg = '';
        paintDetail();
        const next = $(`#distDetail [data-tier="${tierBtn.dataset.tier}"]`);
        if (next) { try { next.focus({ preventScroll: true }); } catch (_) { next.focus(); } }
        return;
      }
      if (e.target.closest('[data-apply]')) applyBudget();
    });
  }

  /* ================= ARMY ================= */
  const DIVISION_BLURB = {
    royal: 'The Crown’s own guard; first to the palace and last to leave the field.',
    najd: 'Bedouin levies and motorised infantry drawn from the heartland.',
    hejaz: 'Red Sea garrison; holds the ports and the holy cities.',
    east: 'Oilfield defence and Gulf coast watch along the eastern shore.',
  };
  const soldierById = (id) => S.soldiers.find((s) => s.id === id) || S.soldiers[0];
  const divisionById = (id) => S.divisions.find((d) => d.id === id) || S.divisions[0];

  function rosterListHtml() {
    return S.soldiers.map((s) => {
      const on = s.id === S.soldierId;
      return `<button class="sold-row${on ? ' is-sel' : ''}" type="button" data-soldier="${s.id}" aria-pressed="${on}">
        <span class="sold-lv" title="Level ${s.level}">${s.level}</span>
        <span class="sold-main"><span class="sold-name">${esc(s.name)}</span><span class="sold-meta">${esc(s.tag)} · ${esc(s.role)}</span></span>
        ${ico(s.muted ? 'micOff' : 'mic', `sold-mic${s.muted ? ' muted' : ''}`)}
      </button>`;
    }).join('');
  }
  function divisionsListHtml() {
    return S.divisions.map((d) => {
      const on = d.id === S.divisionId;
      return `<button class="div-row${on ? ' is-sel' : ''}" type="button" data-division="${d.id}" aria-pressed="${on}">
        <span class="div-top"><span class="div-name">${esc(d.name)}</span><span class="div-troops">${fmt(d.troops)} troops</span></span>
        <span class="div-meta">${esc(d.sector)}</span>
        <span class="div-ready"><span class="bar"><i style="width:${d.readiness}%"></i></span><b>${d.readiness}%</b></span>
      </button>`;
    }).join('');
  }
  function profileHtml(s) {
    const pct = Math.round((s.xp / s.xpMax) * 100);
    const kdr = Number.isFinite(s.kdr) ? s.kdr : (s.kills / Math.max(1, s.deaths));
    const stats = [
      ['Kills', fmt(s.kills), ''],
      ['Deaths', fmt(s.deaths), ' hl-coral'],
      ['K/D', kdr.toFixed(2), ' hl'],
      ['SPM', fmt(s.spm), ''],
      ['Wins', fmt(s.wins), ''],
      ['Matches', fmt(s.matches), ''],
    ];
    return `<div class="prof-head">
        <div class="medal" aria-hidden="true"><span class="medal-ribbon"></span><span class="medal-init">${initials(s.name)}</span><span class="medal-star">★</span></div>
        <div class="prof-id">
          <div class="eyebrow">Service Record · ${esc(s.division)} Sector</div>
          <div class="prof-name">${esc(s.name)}</div>
          <div class="prof-rank">${esc(s.rank)}</div>
          <div class="prof-div">${esc(s.division)} Division · ${esc(s.role)}</div>
        </div>
        <div class="prof-side">
          <span class="lvl-pill">Level ${s.level}</span>
          <div class="prof-actions">
            <button class="icon-btn" type="button" data-act="mute" aria-pressed="${s.muted}" aria-label="${s.muted ? 'Unmute' : 'Mute'} ${esc(s.name)}" title="${s.muted ? 'Unmute soldier' : 'Mute soldier'}">${ico(s.muted ? 'micOff' : 'mic')}</button>
            <button class="btn primary sm" type="button" data-act="commend">${ico('star')} Commend +500 XP</button>
          </div>
        </div>
      </div>
      <div class="xp-block">
        <div class="xp-top"><span>Experience</span><b>${fmt(s.xp)} / ${fmt(s.xpMax)} XP</b></div>
        <div class="bar xp-bar" role="img" aria-label="Level progress ${pct} percent"><i style="width:${pct}%"></i></div>
      </div>
      <div class="stats">
        ${stats.map(([k, v, cls]) => `<div class="stat${cls}"><span class="stat-k">${k}</span><span class="stat-v">${v}</span></div>`).join('')}
      </div>
      <div class="prof-tags">
        <span class="ptag">Division <b>${esc(s.division)}</b></span>
        <span class="ptag">Tag <b>${esc(s.tag)}</b></span>
        <span class="ptag">Role <b>${esc(s.role)}</b></span>
        <span class="ptag">Comms <b>${s.muted ? 'Muted' : 'Open'}</b></span>
      </div>
      <p class="prof-note">Commendations add +500 XP and may trigger a promotion. Promotions raise rank automatically; mutes persist for this session.</p>`;
  }
  function divisionDetailHtml(d) {
    const stateLabel = d.readiness >= 80 ? 'High readiness' : d.readiness >= 55 ? 'Ready' : d.readiness >= 40 ? 'Strained' : 'Depleted';
    const stateShort = d.readiness >= 80 ? 'High' : d.readiness >= 55 ? 'Ready' : d.readiness >= 40 ? 'Strained' : 'Depleted';
    const cls = d.readiness >= 80 ? 'mint' : d.readiness >= 55 ? 'mint' : 'coral';
    const R = 56; const C = 2 * Math.PI * R;
    const arc = C * clamp(d.readiness, 0, 100) / 100;
    const note = `${d.name} musters ${fmt(d.troops)} men across ${d.sector}. Readiness stands at ${d.readiness}% — ${d.readiness >= 70 ? 'fit for immediate deployment' : d.readiness >= 50 ? 'steady, though a drill would sharpen it' : 'thin; schedule a drill before the next deployment'}.`;
    return `<div class="dv-detail">
      <div class="eyebrow">Division Dossier · ${esc(d.sector)}</div>
      <div class="dv-head">
        <div><h2 class="dv-name">${esc(d.name)}</h2><p class="serif dv-desc">“${esc(DIVISION_BLURB[d.id] || 'A formation of the Royal Army.')}”</p></div>
        <span class="tag ${cls}">${stateLabel}</span>
      </div>
      <div class="dv-body">
        <div class="dv-gauge" role="img" aria-label="Readiness ${d.readiness} percent">
          <svg viewBox="0 0 132 132" aria-hidden="true">
            <defs><linearGradient id="dvGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9fbf1"/><stop offset="1" stop-color="#3fb5a6"/></linearGradient></defs>
            <circle cx="66" cy="66" r="${R}" fill="rgba(6,28,36,.45)" stroke="rgba(140,220,215,.13)" stroke-width="7"/>
            <circle cx="66" cy="66" r="${R}" fill="none" stroke="url(#dvGrad)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C - arc).toFixed(1)}" transform="rotate(-90 66 66)" style="filter:drop-shadow(0 0 5px rgba(127,230,214,.6)); transition:stroke-dashoffset .5s var(--ease)"/>
            <circle cx="66" cy="66" r="44" fill="none" stroke="rgba(160,232,224,.18)" stroke-dasharray="2 5"/>
          </svg>
          <div class="dv-gauge-c"><b>${d.readiness}%</b><span>Readiness</span></div>
        </div>
        <div class="dv-info">
          <div class="dv-stats">
            <div class="dv-stat"><span>Troops</span><b>${fmt(d.troops)}</b></div>
            <div class="dv-stat"><span>Sector</span><b style="font-size:10.5px">${esc(d.sector)}</b></div>
            <div class="dv-stat"><span>Status</span><b class="${cls === 'coral' ? 'coral' : 'aqua'}">${stateShort}</b></div>
          </div>
          <p class="dv-note">${esc(note)}</p>
          <div class="dv-actions">
            <button class="btn primary sm" type="button" data-div-act="drill"${d.readiness >= 100 ? ' disabled' : ''}>${ico('plus')} Readiness Drill · +6 · −0.3M</button>
            <button class="btn sm" type="button" data-div-act="deploy">${ico('shield')} Deploy · −8</button>
          </div>
        </div>
      </div>
    </div>`;
  }
  function renderArmy() {
    const tab = S.armyTab;
    return `<section class="scr army" aria-label="Armed forces">
      <div class="card army-side">
        <div class="seg-tabs" role="tablist" aria-label="Army views">
          <button class="seg-tab${tab === 'roster' ? ' is-on' : ''}" type="button" role="tab" id="tabRoster" aria-selected="${tab === 'roster'}" tabindex="${tab === 'roster' ? 0 : -1}" data-atab="roster">Roster · 12</button>
          <button class="seg-tab${tab === 'divisions' ? ' is-on' : ''}" type="button" role="tab" id="tabDivisions" aria-selected="${tab === 'divisions'}" tabindex="${tab === 'divisions' ? 0 : -1}" data-atab="divisions">Divisions · 4</button>
        </div>
        <div class="army-list scroll-thin" id="armyList" role="tabpanel" aria-labelledby="${tab === 'roster' ? 'tabRoster' : 'tabDivisions'}">${tab === 'roster' ? rosterListHtml() : divisionsListHtml()}</div>
      </div>
      <div class="card army-main" id="armyMain" data-tab="${tab}" aria-live="polite">
        <img class="army-art" src="b-army.svg" alt="" aria-hidden="true" />
        <div class="army-shade" aria-hidden="true"></div>
        <div class="army-inner">${tab === 'roster' ? profileHtml(soldierById(S.soldierId)) : divisionDetailHtml(divisionById(S.divisionId))}</div>
      </div>
    </section>`;
  }
  function paintArmyList(refocusSel) {
    const list = $('#armyList');
    if (!list) return;
    const top = list.scrollTop;
    list.innerHTML = S.armyTab === 'roster' ? rosterListHtml() : divisionsListHtml();
    list.scrollTop = top;
    if (refocusSel) {
      const el = $(refocusSel, list);
      if (el) { try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } }
    }
  }
  function paintArmyMain(refocusSel) {
    const main = $('#armyMain');
    if (!main) return;
    main.dataset.tab = S.armyTab;
    main.innerHTML = `<img class="army-art" src="b-army.svg" alt="" aria-hidden="true" /><div class="army-shade" aria-hidden="true"></div><div class="army-inner">${S.armyTab === 'roster' ? profileHtml(soldierById(S.soldierId)) : divisionDetailHtml(divisionById(S.divisionId))}</div>`;
    if (refocusSel) {
      const el = $(refocusSel, main);
      if (el) { try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } }
    }
  }
  function selectSoldier(id) {
    const s = soldierById(id);
    S.soldierId = s.id;
    paintArmyList(`[data-soldier="${s.id}"]`);
    paintArmyMain();
    toast(`${s.name} · ${s.rank}`);
  }
  function selectDivision(id) {
    const d = divisionById(id);
    S.divisionId = d.id;
    paintArmyList(`[data-division="${d.id}"]`);
    paintArmyMain();
    toast(`${d.name} · readiness ${d.readiness}%`);
  }
  function toggleMute() {
    const s = soldierById(S.soldierId);
    s.muted = !s.muted;
    paintArmyList();
    paintArmyMain('[data-act="mute"]');
    toast(s.muted ? `${s.name} muted` : `${s.name} unmuted`);
  }
  function commendSoldier() {
    const s = soldierById(S.soldierId);
    s.xp += 500;
    let promoted = false;
    while (s.xp >= s.xpMax) {
      s.xp -= s.xpMax;
      s.level += 1;
      s.xpMax += 2500;
      promoted = true;
    }
    if (promoted) s.rank = rankFor(s.level);
    paintArmyList();
    paintArmyMain('[data-act="commend"]');
    toast(promoted ? `Promoted · ${s.name} · Level ${s.level} ${s.rank}` : `Commendation · ${s.name} +500 XP`);
  }
  function drillDivision() {
    const d = divisionById(S.divisionId);
    if (d.readiness >= 100) return;
    if (S.treasury + 1e-9 < 0.3) { toast('Treasury cannot cover the 0.3M readiness drill'); return; }
    S.treasury = Math.max(0, r1(S.treasury - 0.3));
    d.readiness = clamp(d.readiness + 6, 0, 100);
    paintArmyList(`[data-division="${d.id}"]`);
    paintArmyMain(d.readiness >= 100 ? '[data-div-act="deploy"]' : '[data-div-act="drill"]');
    paintHud('treasury');
    toast(`${d.name} drill complete · readiness ${d.readiness}% · −0.3M`);
  }
  function deployDivision() {
    const d = divisionById(S.divisionId);
    if (d.readiness < 40) {
      toast(`${d.name} is not ready to deploy · readiness ${d.readiness}% (need 40%)`);
      return;
    }
    d.readiness = clamp(d.readiness - 8, 0, 100);
    paintArmyList(`[data-division="${d.id}"]`);
    paintArmyMain('[data-div-act="deploy"]');
    toast(`${d.name} deployed to ${d.sector} · readiness ${d.readiness}%`);
  }
  function setArmyTab(tab, opts = {}) {
    S.armyTab = tab === 'divisions' ? 'divisions' : 'roster';
    const roster = S.armyTab === 'roster';
    const tR = $('#tabRoster'); const tD = $('#tabDivisions');
    if (tR) { tR.classList.toggle('is-on', roster); tR.setAttribute('aria-selected', String(roster)); tR.tabIndex = roster ? 0 : -1; }
    if (tD) { tD.classList.toggle('is-on', !roster); tD.setAttribute('aria-selected', String(!roster)); tD.tabIndex = roster ? -1 : 0; }
    const list = $('#armyList');
    if (list) {
      list.setAttribute('aria-labelledby', roster ? 'tabRoster' : 'tabDivisions');
      list.innerHTML = roster ? rosterListHtml() : divisionsListHtml();
      list.scrollTop = 0;
    }
    paintArmyMain();
    if (opts.focusTab) { const t = roster ? tR : tD; if (t) t.focus(); }
    if (!opts.silent) toast(roster ? 'Roster · 12 soldiers' : 'Divisions · 4 formations');
  }
  function bindArmy() {
    const tabs = $$('.army-tabs .seg-tab, .army-side [data-atab]');
    tabs.forEach((t) => {
      t.addEventListener('click', () => { if ((t.dataset.atab === 'divisions') !== (S.armyTab === 'divisions')) setArmyTab(t.dataset.atab); });
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        setArmyTab(S.armyTab === 'roster' ? 'divisions' : 'roster', { focusTab: true, silent: true });
      });
    });
    const list = $('#armyList');
    if (list) list.addEventListener('click', (e) => {
      const sr = e.target.closest('[data-soldier]');
      if (sr) { selectSoldier(sr.dataset.soldier); return; }
      const dr = e.target.closest('[data-division]');
      if (dr) selectDivision(dr.dataset.division);
    });
    const main = $('#armyMain');
    if (main) main.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act],[data-div-act]');
      if (!btn) return;
      if (btn.dataset.act === 'mute') toggleMute();
      else if (btn.dataset.act === 'commend') commendSoldier();
      else if (btn.dataset.divAct === 'drill') drillDivision();
      else if (btn.dataset.divAct === 'deploy') deployDivision();
    });
  }

  /* ================= STATE ================= */
  const FACTION_DOT = { court: 'calm', merchants: 'watch', sheikhs: 'watch', notables: 'watch', labor: 'tense' };
  const FACTION_BLURB = {
    court: 'The palace circle around the King; custodians of royal authority and the inner court.',
    merchants: 'Najd trading houses whose capital funds the state and expects a voice in it.',
    sheikhs: 'Tribal leaders whose levies and loyalty hold the desert routes together.',
    notables: 'Hijazi merchant families and scholars pressing for reform and representation.',
    labor: 'Oil workers and guilds beginning to organise along the eastern coast.',
  };
  const PROV_LABEL_OFFSETS = {
    riyadh:  { dx: -10, dy: 5, a: 'end' },
    qassim:  { dx: -10, dy: -5, a: 'end' },
    eastern: { dx: 11, dy: 5, a: 'start' },
    hejaz:   { dx: -10, dy: 5, a: 'end' },
    asir:    { dx: -10, dy: 6, a: 'end' },
    tabuk:   { dx: -10, dy: 2, a: 'end' },
    hail:    { dx: 10, dy: -7, a: 'start' },
    najran:  { dx: 10, dy: 12, a: 'start' },
  };
  const provinceById = (id) => S.provinces.find((p) => p.id === id) || S.provinces[0];
  const factionById = (id) => S.factions.find((f) => f.id === id) || S.factions[0];
  const selectedDirs = () => S.directives.filter((d) => S.policies.has(d.id));
  function sumDirs(list) {
    return list.reduce((a, d) => ({
      stability: a.stability + d.stability,
      unrest: a.unrest + d.unrest,
      treasury: r1(a.treasury + d.treasury),
      loyalty: a.loyalty + (d.loyalty || 0),
    }), { stability: 0, unrest: 0, treasury: 0, loyalty: 0 });
  }
  const fxCls = (v) => (!v ? 'fx-flat' : v > 0 ? 'fx-good' : 'fx-bad');
  const shiftCls = (v, invert) => {
    if (!v) return '';
    const good = invert ? v < 0 : v > 0;
    return good ? ' good' : ' bad';
  };

  function stTabsHtml() {
    const tab = S.stateTab;
    return `<div class="seg-tabs" role="tablist" aria-label="State views">
      <button class="seg-tab${tab === 'provinces' ? ' is-on' : ''}" type="button" role="tab" id="tabProvinces" data-stab="provinces" aria-selected="${tab === 'provinces'}" tabindex="${tab === 'provinces' ? 0 : -1}">Provinces</button>
      <button class="seg-tab${tab === 'factions' ? ' is-on' : ''}" type="button" role="tab" id="tabFactions" data-stab="factions" aria-selected="${tab === 'factions'}" tabindex="${tab === 'factions' ? 0 : -1}">Factions</button>
    </div>`;
  }
  function stListHtml() {
    if (S.stateTab === 'factions') {
      return S.factions.map((f) => {
        const on = f.id === S.factionId;
        return `<button class="fac-row${on ? ' is-sel' : ''}" type="button" data-fac="${f.id}" aria-pressed="${on}" aria-label="${esc(f.name)}, ${f.support} percent support, ${esc(f.stance)}">
          <span class="fac-top"><span class="fac-name">${esc(f.name)}</span><span class="fac-pct">${f.support}%</span></span>
          <span class="fac-sub">${esc(f.leader)} · ${esc(f.stance)}</span>
          <span class="bar"><i style="width:${f.support}%"></i></span>
        </button>`;
      }).join('');
    }
    return S.provinces.map((p) => {
      const st = M.statusOf(p.unrest);
      const on = p.id === S.provinceId;
      return `<button class="prov-row${on ? ' is-sel' : ''}" type="button" data-prov="${p.id}" aria-pressed="${on}" aria-label="${esc(p.name)}, loyalty ${p.loyalty} percent, ${st.label}">
        <span class="prov-dot dot-${st.key}"></span>
        <span class="prov-name">${esc(p.short)}</span>
        <span class="prov-bar"><i style="width:${p.loyalty}%"></i></span>
        <span class="prov-pct">${p.loyalty}%</span>
      </button>`;
    }).join('');
  }

  function stateMapHtml() {
    const nodes = S.provinces.map((p) => {
      const st = M.statusOf(p.unrest);
      const off = PROV_LABEL_OFFSETS[p.id] || { dx: 10, dy: 4, a: 'start' };
      const on = p.id === S.provinceId;
      const x = (p.x * 3.6).toFixed(1);
      const y = (p.y * 3.0).toFixed(1);
      return `<g class="p-node is-${st.key}${on ? ' is-sel' : ''}" data-map-prov="${p.id}" transform="translate(${x} ${y})" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(p.name)}: ${st.label}, loyalty ${p.loyalty} percent, unrest ${p.unrest} percent">
        <circle class="p-node-hit" r="18"></circle>
        <circle class="p-node-ring" r="9"></circle>
        <circle class="p-node-dot" r="4.2"></circle>
        <text class="p-node-lab" x="${off.dx}" y="${off.dy}" text-anchor="${off.a}">${esc(p.short)}</text>
      </g>`;
    }).join('');
    return `<img class="st-art" src="b-state.svg" alt="" aria-hidden="true" />
      <span class="st-vignette" aria-hidden="true"></span>
      <svg class="st-svg" viewBox="0 0 360 300" preserveAspectRatio="none" role="group" aria-label="Province map of the Kingdom">${nodes}</svg>`;
  }

  function stDossierHtml() {
    if (S.stateTab === 'factions') {
      const f = factionById(S.factionId);
      const dot = FACTION_DOT[f.id] || 'watch';
      return `<div class="sd-head">
          <div class="sd-title"><i class="dot-${dot}"></i><b>${esc(f.name)}</b></div>
          <span class="sd-status dot-${dot}">${esc(f.stance)}</span>
        </div>
        <div class="sd-gov">Leader <b>${esc(f.leader)}</b></div>
        <div class="sd-bar">
          <div class="sd-bar-top"><span>Support</span><b>${f.support}%</b></div>
          <div class="bar"><i style="width:${f.support}%"></i></div>
        </div>
        <p class="sd-blurb">${esc(FACTION_BLURB[f.id] || 'A faction at the court of Riyadh.')}</p>
        <div class="sd-foot"><span>Court Standing</span><b>${f.support >= 30 ? 'Pivotal' : f.support >= 15 ? 'Influential' : 'Watchful'}</b></div>`;
    }
    const p = provinceById(S.provinceId);
    const st = M.statusOf(p.unrest);
    return `<div class="sd-head">
        <div class="sd-title"><i class="dot-${st.key}"></i><b>${esc(p.name)}</b></div>
        <span class="sd-status dot-${st.key}">${st.label}</span>
      </div>
      <div class="sd-gov">Governor <b>${esc(p.gov)}</b></div>
      <div class="sd-bar">
        <div class="sd-bar-top"><span>Loyalty</span><b>${p.loyalty}%</b></div>
        <div class="bar"><i style="width:${p.loyalty}%"></i></div>
      </div>
      <div class="sd-bar">
        <div class="sd-bar-top"><span>Unrest</span><b class="${p.unrest >= 32 ? 'coral' : ''}">${p.unrest}%</b></div>
        <div class="bar ${p.unrest >= 32 ? 'coral' : p.unrest >= 20 ? 'gold' : ''}"><i style="width:${p.unrest}%"></i></div>
      </div>
      <div class="sd-foot"><span>Garrison</span><b>${fmt(p.garrison)} troops</b></div>`;
  }

  function directivesInnerHtml() {
    const sel = selectedDirs();
    const sum = sumDirs(sel);
    return `<div class="st-dir-head">
        <div><div class="eyebrow">Royal Directives</div><div class="st-dir-sub">Choose decrees, then enforce them nationwide.</div></div>
        <span class="tag${sel.length ? ' on' : ''}" id="stPending">Pending · ${sel.length}</span>
      </div>
      <div class="dir-grid" id="dirGrid">
        ${S.directives.map((d) => {
          const on = S.policies.has(d.id);
          const tip = `${d.name}: stability ${signed(d.stability)}, unrest ${signed(d.unrest)}, treasury ${signedMoney(d.treasury)}${d.loyalty ? `, loyalty ${signed(d.loyalty)} to every province` : ''}`;
          return `<button class="dir-card${on ? ' is-on' : ''}" type="button" data-dir="${d.id}" aria-pressed="${on}" title="${esc(tip)}">
            <span class="dir-check">${ico('check')}</span>
            <span class="dir-txt">
              <span class="dir-name">${esc(d.name)}</span>
              <span class="dir-blurb">${esc(d.blurb)}</span>
              <span class="dir-fx">
                <b class="${fxCls(d.stability)}">${signed(d.stability)} stab</b>
                <b class="${fxCls(-d.unrest)}">${signed(d.unrest)} unrest</b>
                <b class="${fxCls(d.treasury)}">${signedMoney(d.treasury)}</b>
              </span>
            </span>
          </button>`;
        }).join('')}
      </div>
      <div class="shift-row" id="shiftRow">
        <span class="shift-k">Projected Shift</span>
        <span class="shift-chip${shiftCls(sum.stability)}" title="Stability"><em>Stability</em><b>${signed(sum.stability)}</b></span>
        <span class="shift-chip${shiftCls(sum.unrest, true)}" title="National unrest"><em>Unrest</em><b>${signed(sum.unrest)}</b></span>
        <span class="shift-chip${shiftCls(sum.treasury)}" title="Treasury"><em>Treasury</em><b>${signedMoney(sum.treasury)}</b></span>
      </div>
      <div class="st-apply-row">
        <span class="st-hint" id="stHint">${sel.length ? `${sel.length} selected · applies to all 8 provinces.` : 'Select directives to project a shift.'}</span>
        <button class="btn primary" id="enforceBtn" type="button" data-enforce="1"${sel.length ? '' : ' disabled'}>${ico('check')} Enforce Directives</button>
      </div>`;
  }

  function renderState() {
    return `<section class="scr state" aria-label="Interior control">
      <div class="card st-list">
        ${stTabsHtml()}
        <div class="st-list-body scroll-thin" id="stList" role="tabpanel" aria-labelledby="${S.stateTab === 'factions' ? 'tabFactions' : 'tabProvinces'}">${stListHtml()}</div>
      </div>
      <div class="card st-atlas">
        <div class="st-map" id="stMap">${stateMapHtml()}</div>
        <div class="st-dossier" id="stDossier" aria-live="polite">${stDossierHtml()}</div>
      </div>
      <div class="st-right">
        <div class="card st-directives" id="stDirectives">${directivesInnerHtml()}</div>
        <div class="st-actions">
          <button class="action-btn" type="button" data-action="deploy" title="Deploy Guard · +500 garrison, +1 loyalty, −2 unrest to the selected province, −0.4M">
            ${ico('shield')}<span class="action-txt"><b>Deploy Guard</b><em>+500 · −0.4M</em></span>
          </button>
          <button class="action-btn" type="button" data-action="broadcast" title="Broadcast Address · +2 stability, −1 unrest in every province, −0.2M">
            ${ico('spark')}<span class="action-txt"><b>Broadcast</b><em>Stab +2 · Unrest −1</em></span>
          </button>
          <button class="action-btn" id="overviewBtn" type="button" data-action="overview" aria-haspopup="dialog" aria-label="Open Internal Security Overview">
            ${ico('table')}<span class="action-txt"><b>Overview</b><em>Security table</em></span>
          </button>
        </div>
      </div>
    </section>`;
  }

  function paintStTabs() {
    const tab = S.stateTab;
    $$('#view [data-stab]').forEach((b) => {
      const on = b.dataset.stab === tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    const list = $('#stList');
    if (list) list.setAttribute('aria-labelledby', tab === 'factions' ? 'tabFactions' : 'tabProvinces');
  }
  function paintStList(refocusSel) {
    const el = $('#stList');
    if (!el) return;
    el.innerHTML = stListHtml();
    if (refocusSel) {
      const target = $(refocusSel, el);
      if (target) { try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); } }
    }
  }
  function paintStMap(refocusSel) {
    const el = $('#stMap');
    if (!el) return;
    el.innerHTML = stateMapHtml();
    if (refocusSel) {
      const target = $(refocusSel, el);
      if (target) { try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); } }
    }
  }
  function paintStDossier() {
    const el = $('#stDossier');
    if (el) el.innerHTML = stDossierHtml();
  }
  function paintDirectives(refocusId) {
    const el = $('#stDirectives');
    if (!el) return;
    el.innerHTML = directivesInnerHtml();
    if (refocusId) {
      const btn = $(`[data-dir="${refocusId}"]`, el);
      if (btn) { try { btn.focus({ preventScroll: true }); } catch (_) { btn.focus(); } }
    }
  }
  function syncProvinceSelection() {
    $$('#stList [data-prov]').forEach((b) => {
      const on = b.dataset.prov === S.provinceId;
      b.classList.toggle('is-sel', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $$('#stMap [data-map-prov]').forEach((g) => {
      const on = g.dataset.mapProv === S.provinceId;
      g.classList.toggle('is-sel', on);
      g.setAttribute('aria-pressed', String(on));
    });
    paintStDossier();
  }
  function syncFactionSelection() {
    $$('#stList [data-fac]').forEach((b) => {
      const on = b.dataset.fac === S.factionId;
      b.classList.toggle('is-sel', on);
      b.setAttribute('aria-pressed', String(on));
    });
    paintStDossier();
  }
  function selectProvince(id, opts = {}) {
    const p = provinceById(id);
    if (!p) return;
    const switched = S.stateTab !== 'provinces';
    S.stateTab = 'provinces';
    S.provinceId = p.id;
    if (switched) {
      paintStTabs();
      paintStList(!opts.fromMap && opts.refocus ? `[data-prov="${p.id}"]` : null);
      paintStMap(opts.fromMap && opts.refocus ? `[data-map-prov="${p.id}"]` : null);
      paintStDossier();
    } else if (opts.fromMap) {
      // list rows rebuilt would lose focus, so update selection in place and refocus map node after re-render
      $$('#stList [data-prov]').forEach((b) => {
        const on = b.dataset.prov === p.id;
        b.classList.toggle('is-sel', on);
        b.setAttribute('aria-pressed', String(on));
      });
      paintStMap(opts.refocus ? `[data-map-prov="${p.id}"]` : null);
      paintStDossier();
    } else {
      syncProvinceSelection();
    }
    if (opts.refocus && !opts.fromMap && !switched) {
      const row = $(`#stList [data-prov="${p.id}"]`);
      if (row) { try { row.focus({ preventScroll: true }); } catch (_) { row.focus(); } }
    }
    if (!opts.silent) {
      const st = M.statusOf(p.unrest);
      toast(`${p.name} · loyalty ${p.loyalty}% · ${st.label.toLowerCase()}`);
    }
  }
  function selectFaction(id, opts = {}) {
    const f = factionById(id);
    if (!f) return;
    const switched = S.stateTab !== 'factions';
    S.stateTab = 'factions';
    S.factionId = f.id;
    if (switched) {
      paintStTabs();
      paintStList(opts.refocus ? `[data-fac="${f.id}"]` : null);
      paintStMap();
      paintStDossier();
    } else {
      syncFactionSelection();
      if (opts.refocus) {
        const row = $(`#stList [data-fac="${f.id}"]`);
        if (row) { try { row.focus({ preventScroll: true }); } catch (_) { row.focus(); } }
      }
    }
    if (!opts.silent) toast(`${f.name} · ${f.support}% support · ${f.stance}`);
  }
  function setStateTab(tab, opts = {}) {
    const next = tab === 'factions' ? 'factions' : 'provinces';
    if (S.stateTab === next && !opts.force) {
      if (opts.focusTab) { const t = $(next === 'factions' ? '#tabFactions' : '#tabProvinces'); if (t) t.focus(); }
      return;
    }
    S.stateTab = next;
    paintStTabs();
    paintStList();
    paintStMap();
    paintStDossier();
    if (opts.focusTab) { const t = $(next === 'factions' ? '#tabFactions' : '#tabProvinces'); if (t) t.focus(); }
    if (!opts.silent) toast(next === 'factions' ? 'Factions · 5 blocs at court' : 'Provinces · 8 under the Crown');
  }
  function toggleDirective(id, opts = {}) {
    if (S.policies.has(id)) S.policies.delete(id); else S.policies.add(id);
    paintDirectives(opts.refocus ? id : null);
  }
  function refreshState(focusSel) {
    if (S.screen !== 'state') return;
    if (S.overviewOpen) closeOverview({ silent: true, noFocus: true });
    view.innerHTML = renderState();
    bindState();
    if (focusSel) {
      const el = $(focusSel);
      if (el) { try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } }
    }
  }
  function applyDirectives() {
    const sel = selectedDirs();
    if (!sel.length) { toast('Select at least one directive first'); return; }
    const sum = sumDirs(sel);
    if (S.treasury + sum.treasury < -1e-9) {
      toast(`Treasury cannot sustain these directives (${signedMoney(sum.treasury)})`);
      return;
    }
    const n = sel.length;
    S.treasury = Math.max(0, r1(S.treasury + sum.treasury));
    S.stability = clamp(S.stability + sum.stability, 0, 100);
    S.provinces.forEach((p) => {
      p.unrest = clamp(p.unrest + sum.unrest, 0, 100);
      p.loyalty = clamp(p.loyalty + sum.loyalty, 0, 100);
    });
    S.unrest = nationalUnrest(S.provinces);
    S.policies.clear();
    refreshState();
    paintHud(['treasury', 'stability', 'unrest']);
    const p = provinceById(S.provinceId);
    toast(`${n} directive${n > 1 ? 's' : ''} enforced · stability ${S.stability}% · unrest ${S.unrest}%`);
  }
  function deployGuard() {
    const p = provinceById(S.provinceId);
    if (S.treasury + 1e-9 < 0.4) { toast('Treasury cannot cover the 0.4M guard deployment'); return; }
    S.treasury = Math.max(0, r1(S.treasury - 0.4));
    p.garrison += 500;
    p.loyalty = clamp(p.loyalty + 1, 0, 100);
    p.unrest = clamp(p.unrest - 2, 0, 100);
    S.unrest = nationalUnrest(S.provinces);
    refreshState('[data-action="deploy"]');
    paintHud(['treasury', 'unrest']);
    toast(`Guard deployed to ${p.name} · +500 garrison · +1 loyalty · −2 unrest · −0.4M`);
  }
  function broadcastAddress() {
    if (S.treasury + 1e-9 < 0.2) { toast('Treasury cannot cover the 0.2M broadcast'); return; }
    S.treasury = Math.max(0, r1(S.treasury - 0.2));
    S.stability = clamp(S.stability + 2, 0, 100);
    S.provinces.forEach((p) => { p.unrest = clamp(p.unrest - 1, 0, 100); });
    S.unrest = nationalUnrest(S.provinces);
    refreshState('[data-action="broadcast"]');
    paintHud(['treasury', 'stability', 'unrest']);
    toast(`Royal address broadcast · stability ${S.stability}% · unrest −1 nationwide · −0.2M`);
  }

  function overviewHtml() {
    const avgL = avgLoyalty(S.provinces);
    const avgU = nationalUnrest(S.provinces);
    const totalG = totalGarrison(S.provinces);
    const rows = S.provinces.map((p) => {
      const st = M.statusOf(p.unrest);
      return `<div class="ov-row ov-tr" role="row">
        <span class="ov-name" role="cell"><i class="dot-${st.key}"></i>${esc(p.name)}</span>
        <span class="ov-gov" role="cell">${esc(p.gov)}</span>
        <span class="ov-num" role="cell">${p.loyalty}%</span>
        <span class="ov-num${p.unrest >= 32 ? ' coral' : ''}" role="cell">${p.unrest}%</span>
        <span class="ov-num" role="cell">${fmt(p.garrison)}</span>
        <span class="ov-status dot-${st.key}" role="cell">${st.label}</span>
      </div>`;
    }).join('');
    return `<div class="modal-scrim" data-close="1"></div>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="ovTitle" aria-describedby="ovSub" tabindex="-1">
        <div class="modal-head">
          <div><h2 class="modal-title" id="ovTitle">Internal Security Overview</h2><p class="modal-sub" id="ovSub">Eight provinces under the Crown's watch · ${esc(M.meta.date)}</p></div>
          <button class="modal-close" type="button" data-close="1" aria-label="Close overview" title="Close">${ico('x')}</button>
        </div>
        <div class="ov-stats">
          <div class="ov-tile ink"><span class="ov-k">Provinces</span><b class="ov-v">${S.provinces.length}</b></div>
          <div class="ov-tile"><span class="ov-k">Avg Loyalty</span><b class="ov-v">${avgL}%</b></div>
          <div class="ov-tile${avgU >= 32 ? ' coral' : ''}"><span class="ov-k">Avg Unrest</span><b class="ov-v">${avgU}%</b></div>
          <div class="ov-tile ink"><span class="ov-k">Total Garrison</span><b class="ov-v">${fmt(totalG)}</b></div>
        </div>
        <div class="ov-table" role="table" aria-label="Province security table">
          <div class="ov-row ov-thead" role="row">
            <span role="columnheader">Province</span><span role="columnheader">Governor</span><span role="columnheader" style="text-align:right">Loyalty</span><span role="columnheader" style="text-align:right">Unrest</span><span role="columnheader" style="text-align:right">Garrison</span><span role="columnheader" style="text-align:right">Status</span>
          </div>
          ${rows}
        </div>
        <div class="modal-foot">
          <p class="modal-foot-note">“A crown is only as steady as the provinces beneath it.”</p>
          <button class="btn primary" type="button" data-close="1">Return to Control</button>
        </div>
      </div>`;
  }

  let modalPrevFocus = null;
  function modalFocusables() {
    const modal = $('.modal', modalRoot);
    if (!modal) return [];
    return $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', modal)
      .filter((el) => !el.disabled && el.getClientRects().length > 0);
  }
  function openOverview() {
    if (S.overviewOpen || S.screen !== 'state') return;
    S.overviewOpen = true;
    modalPrevFocus = document.activeElement && typeof document.activeElement.focus === 'function' ? document.activeElement : null;
    modalRoot.classList.remove('is-hidden');
    modalRoot.innerHTML = overviewHtml();
    void modalRoot.offsetWidth;
    const scrim = $('.modal-scrim', modalRoot);
    const modal = $('.modal', modalRoot);
    if (scrim) scrim.classList.add('is-open');
    if (modal) modal.classList.add('is-open');
    const closeBtn = $('.modal-close', modalRoot);
    if (closeBtn) { try { closeBtn.focus({ preventScroll: true }); } catch (_) { closeBtn.focus(); } }
  }
  function closeOverview(opts = {}) {
    if (!S.overviewOpen) return;
    S.overviewOpen = false;
    const scrim = $('.modal-scrim', modalRoot);
    const modal = $('.modal', modalRoot);
    if (scrim) scrim.classList.remove('is-open');
    if (modal) modal.classList.remove('is-open');
    const finish = () => {
      if (S.overviewOpen) return;
      modalRoot.innerHTML = '';
      modalRoot.classList.add('is-hidden');
    };
    const reduced = body.classList.contains('instant') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced) finish(); else setTimeout(finish, 210);
    const prev = modalPrevFocus;
    modalPrevFocus = null;
    if (!opts.noFocus) {
      const target = prev && document.contains(prev) && !prev.disabled ? prev : $('#overviewBtn');
      if (target) { try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); } }
    }
    if (!opts.silent) toast('Returned to State Control');
  }

  function bindState() {
    const tabs = $$('#view [data-stab]');
    tabs.forEach((t) => {
      t.addEventListener('click', () => setStateTab(t.dataset.stab, { silent: true }));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        setStateTab(S.stateTab === 'provinces' ? 'factions' : 'provinces', { focusTab: true, silent: true });
      });
    });
    const list = $('#stList');
    if (list) list.addEventListener('click', (e) => {
      const pb = e.target.closest('[data-prov]');
      if (pb) { selectProvince(pb.dataset.prov, { refocus: true }); return; }
      const fb = e.target.closest('[data-fac]');
      if (fb) selectFaction(fb.dataset.fac, { refocus: true });
    });
    const map = $('#stMap');
    if (map) {
      map.addEventListener('click', (e) => {
        const node = e.target.closest('[data-map-prov]');
        if (node) selectProvince(node.dataset.mapProv, { fromMap: true });
      });
      map.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const node = e.target.closest('[data-map-prov]');
        if (!node) return;
        e.preventDefault();
        selectProvince(node.dataset.mapProv, { fromMap: true, refocus: true });
      });
    }
    const dirWrap = $('#stDirectives');
    if (dirWrap) dirWrap.addEventListener('click', (e) => {
      const dir = e.target.closest('[data-dir]');
      if (dir) { toggleDirective(dir.dataset.dir, { refocus: true }); return; }
      if (e.target.closest('[data-enforce]')) applyDirectives();
    });
    const actions = $('.st-actions');
    if (actions) actions.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'deploy') deployGuard();
      else if (btn.dataset.action === 'broadcast') broadcastAddress();
      else if (btn.dataset.action === 'overview') openOverview();
    });
  }

  /* ================= Modal global input ================= */
  modalRoot.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('[data-close]')) closeOverview();
  });
  document.addEventListener('keydown', (e) => {
    if (!S.overviewOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); closeOverview(); return; }
    if (e.key !== 'Tab') return;
    const modal = $('.modal', modalRoot);
    if (!modal) return;
    const f = modalFocusables();
    if (!f.length) { e.preventDefault(); modal.focus(); return; }
    const first = f[0];
    const last = f[f.length - 1];
    const active = document.activeElement;
    if (!modal.contains(active)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
    if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  });

  /* ================= Boot ================= */
  let nativeFs = false;
  function boot() {
    if (params.get('plain') === '1') body.classList.add('plain');
    if (params.get('instant') === '1') body.classList.add('instant');
    modalRoot.classList.add('is-hidden');

    const valid = (id) => !!SCREEN_MAP[id];
    const hashId = location.hash.replace(/^#\/?/, '').split(/[?&]/)[0];
    let initial = params.get('screen');
    if (!valid(initial)) initial = valid(hashId) ? hashId : 'home';

    const prov = params.get('province');
    if (prov && S.provinces.some((p) => p.id === prov)) S.provinceId = prov;
    const tab = params.get('tab');
    if (tab === 'factions' || tab === 'provinces') S.stateTab = tab;
    const chatParam = params.get('chat');
    if (chatParam && S.chats.some((c) => c.id === chatParam)) S.chatId = chatParam;
    const soldierParam = params.get('soldier');
    if (soldierParam && S.soldiers.some((s) => s.id === soldierParam)) S.soldierId = soldierParam;
    const coParam = params.get('company');
    if (coParam && S.companies.some((c) => c.id === coParam)) S.companyId = coParam;
    const districtParam = params.get('district');
    if (districtParam && S.districts.some((d) => d.id === districtParam)) S.districtId = districtParam;

    buildDock();
    paintHud();
    updateFullBtn();
    fit();
    showScreen(initial);

    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', fit);
    $('#fullBtn').addEventListener('click', toggleFull);
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement) {
        body.classList.add('full');
        nativeFs = true;
      } else if (nativeFs) {
        body.classList.remove('full');
        nativeFs = false;
      }
      updateFullBtn();
      fit();
    });
    window.addEventListener('hashchange', () => {
      const id = location.hash.replace(/^#\/?/, '').split(/[?&]/)[0];
      if (valid(id)) {
        if (id !== S.screen) showScreen(id, { fromHash: true });
      } else {
        showScreen('home');
      }
    });
    const tmsg = params.get('toast');
    if (tmsg) setTimeout(() => toast(tmsg), 120);
  }
  boot();
})();
