/* =========================================================
   Malines — Concept A · SAND ARCHIVE
   Interactive prototype: a daylight paper dossier for all 8 screens
   ========================================================= */
(() => {
  'use strict';

  window.__variant = 'a';
  const M = window.M;
  const { esc, fmt, clamp, signed, signedMoney, statusOf } = M;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const roundMoney = (n) => Math.round(n * 10) / 10;
  const bind = (root, sel, ev, fn) => $$(sel, root).forEach((el) => el.addEventListener(ev, fn));
  const initials = (name) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const body = document.body;
  const params = new URLSearchParams(location.search);
  const view = $('#view');
  const device = $('#device');
  const toastEl = $('#toast');
  const modalScrim = $('#modalScrim');
  const modalSheet = $('#modalSheet');

  if (params.get('plain') === '1') body.classList.add('plain');
  if (params.get('instant') === '1') body.classList.add('instant');

  /* ================= Session state ================= */
  const app = {
    screen: 'home',
    treasury: M.meta.treasury,
    stability: M.meta.stability,
    unrest: M.meta.unrest,
  };

  /* ================= Toast ================= */
  let toastTimer = 0;
  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  /* ================= Device fitting + fullscreen ================= */
  const OUTER_W = 862;
  const OUTER_H = 408;

  function immersive() {
    return body.classList.contains('plain') || body.classList.contains('full') || !!document.fullscreenElement;
  }

  function fit() {
    if (immersive()) {
      device.style.transform = '';
      return;
    }
    const margin = 44;
    const s = Math.min((window.innerWidth - margin) / OUTER_W, (window.innerHeight - margin) / OUTER_H, 1);
    device.style.transform = `scale(${Math.max(0.3, s)})`;
  }
  fit();
  window.addEventListener('resize', fit);

  const fullBtn = $('#fullBtn');
  function updateFullBtn() {
    const on = body.classList.contains('full') || !!document.fullscreenElement;
    fullBtn.setAttribute('aria-pressed', String(on));
    fullBtn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
    fullBtn.title = on ? 'Exit fullscreen' : 'Fullscreen';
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

  /* ================= HUD ================= */
  function updateHud() {
    const t = $('#hudTreasury');
    const s = $('#hudStability');
    if (t) t.textContent = `$${app.treasury.toFixed(1)}M`;
    if (s) s.textContent = `${Math.round(app.stability)}%`;
  }

  /* ================= Modal sheet ================= */
  let modalOpen = false;
  let lastFocus = null;

  function openModal(html, opts = {}) {
    lastFocus = opts.returnFocus || document.activeElement;
    modalSheet.innerHTML = html;
    modalSheet.classList.add('is-open');
    modalScrim.classList.add('is-open');
    modalSheet.setAttribute('aria-hidden', 'false');
    modalScrim.setAttribute('aria-hidden', 'false');
    modalOpen = true;
    bind(modalSheet, '[data-close]', 'click', () => closeModal());
    const target = modalSheet.querySelector('[data-autofocus]') || modalSheet.querySelector('button, [href], input, select, textarea');
    const focusIt = () => { try { (target || modalSheet).focus({ preventScroll: true }); } catch (_) { (target || modalSheet).focus(); } };
    if (opts.silent) focusIt(); else setTimeout(focusIt, 20);
  }

  function closeModal(after) {
    if (!modalOpen) return;
    modalOpen = false;
    modalScrim.classList.remove('is-open');
    modalSheet.classList.remove('is-open');
    modalSheet.setAttribute('aria-hidden', 'true');
    modalScrim.setAttribute('aria-hidden', 'true');
    modalSheet.innerHTML = '';
    if (typeof after === 'function') after();
    const back = lastFocus;
    lastFocus = null;
    if (back && back.isConnected) {
      try { back.focus({ preventScroll: true }); } catch (_) { back.focus(); }
    }
  }

  modalScrim.addEventListener('click', () => closeModal());
  document.addEventListener('keydown', (e) => {
    if (!modalOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = $$('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]', modalSheet)
      .filter((el) => el.getClientRects().length > 0);
    if (!items.length) { e.preventDefault(); modalSheet.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === modalSheet || !modalSheet.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !modalSheet.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  });

  /* ================= Shared view shell ================= */
  function viewShell({ kicker, title, meta, body: inner }) {
    return `<div class="a-view">
      <div class="ph">
        <span class="ph-kicker">${kicker}</span>
        <h1 class="ph-title">${title}</h1>
        <span class="ph-meta">${meta}</span>
      </div>
      <div class="a-body">${inner}</div>
    </div>`;
  }

  /* ================= Home ================= */
  const INDEX_ITEMS = [
    { note: 'Front desk' }, { note: 'Oath & onboarding' }, { note: 'Nine cities' }, { note: 'State ledger' },
    { note: 'Diplomatic wire' }, { note: 'Riyadh districts' }, { note: 'Roster & divisions' }, { note: 'Interior control' },
  ];

  function renderHome() {
    view.innerHTML = viewShell({
      kicker: 'Classified Dossier · 1958',
      title: 'Front Desk',
      meta: 'Riyadh · <b>14 March 1958</b>',
      body: `<div class="home-grid">
        <div class="home-left">
          <div class="home-overline">Alternate History · Kingdom of Saudi Arabia</div>
          <div class="home-logo">Malines</div>
          <div class="home-sub">A Game of Alternate History</div>
          <p class="home-quote">“History is not a single line. It is a corridor of doors.”</p>
          <p class="home-para">Riyadh, spring 1958. The oil is flowing, the tribes are watching, and every ministry keeps its own ledger.</p>
          <div class="home-actions">
            <button class="btn btn-ink" type="button" id="homeContinue">Continue Campaign</button>
            <button class="btn btn-line" type="button" id="homeNew">New Campaign</button>
            <button class="btn btn-line" type="button" id="homeBrief">Briefing</button>
          </div>
          <div class="home-stats">
            <div class="h-stat"><span>Treasury</span><b>$${app.treasury.toFixed(1)}M</b></div>
            <div class="h-stat"><span>Stability</span><b>${Math.round(app.stability)}%</b></div>
            <div class="h-stat"><span>Unrest</span><b>${app.unrest}%</b></div>
            <div class="h-stat"><span>Garrison</span><b>${fmt(M.totalGarrison(M.provinces))}</b></div>
          </div>
          <div class="home-stamp" aria-hidden="true">Top Secret<br>Riyadh 1958</div>
        </div>
        <div class="home-right">
          <div class="index-title"><span>Campaign Dossier</span><span>08 Files</span></div>
          <div class="index-list">
            ${M.screens.map((s, i) => `<button class="index-item" type="button" data-go="${s.id}"><b>${s.num}</b><strong>${esc(s.label)}</strong><em>${esc(INDEX_ITEMS[i].note)}</em></button>`).join('')}
          </div>
        </div>
      </div>`,
    });

    $('#homeContinue').addEventListener('click', () => go('state'));
    $('#homeNew').addEventListener('click', () => go('welcome'));
    $('#homeBrief').addEventListener('click', (e) => openBriefing(e.currentTarget));
    bind(view, '.index-item', 'click', (e) => go(e.currentTarget.dataset.go));
  }

  function openBriefing(trigger) {
    const totalGarrison = fmt(M.totalGarrison(M.provinces));
    const html = `
      <div class="modal-head">
        <div><div class="modal-kicker">Royal Cabinet · 14 March 1958</div><h2 class="modal-title" id="modalTitle">Campaign Briefing</h2></div>
        <button class="modal-x" type="button" data-close aria-label="Close briefing">✕</button>
      </div>
      <div class="tiles">
        <div class="tile"><b>$${app.treasury.toFixed(1)}M</b><span>Treasury</span></div>
        <div class="tile"><b>${Math.round(app.stability)}%</b><span>Stability</span></div>
        <div class="tile"><b>${app.unrest}%</b><span>Unrest</span></div>
        <div class="tile"><b>${totalGarrison}</b><span>Garrison</span></div>
      </div>
      <p class="modal-copy">Three files sit on the desk this evening: a tense frontier in Najran, a restive Hejaz, and a treasury that must choose between grain and oil. Open State Control to act before dawn, or take the map city by city.</p>
      <div class="modal-foot">
        <span class="modal-note">Signed, Ministry of the Interior</span>
        <button class="btn btn-ink btn-sm" type="button" data-close>Return to Front Desk</button>
      </div>`;
    openModal(html, { returnFocus: trigger });
  }

  /* ================= Welcome ================= */
  function renderWelcome() {
    const S = { tab: 'new', name: '', code: '' };

    view.innerHTML = viewShell({
      kicker: 'Onboarding',
      title: 'Welcome to the Court',
      meta: 'New reign · <b>14 March 1958</b>',
      body: `<div class="welcome-grid">
        <div class="w-left">
          <div class="w-mark">Office of the Royal Chamberlain</div>
          <p class="w-quote">“Before you sign a single decree, tell the court who you are.”</p>
          <p class="w-body">The seal is pressed in wax, the ministers are seated, and the coffee is still warm. Every dossier opened tonight carries your name to the provinces.</p>
          <div class="w-sign">— Riyadh · 14 March 1958</div>
        </div>
        <div class="w-right">
          <div class="w-tabs" role="tablist" aria-label="Welcome options">
            <button class="w-tab is-active" type="button" role="tab" aria-selected="true" data-wtab="new">New Reign</button>
            <button class="w-tab" type="button" role="tab" aria-selected="false" data-wtab="resume">Resume</button>
            <button class="w-tab" type="button" role="tab" aria-selected="false" data-wtab="dispatches">Dispatches</button>
          </div>
          <div class="w-card" id="wCard" role="tabpanel"></div>
        </div>
      </div>`,
    });

    function paintTabs() {
      $$('[data-wtab]', view).forEach((b) => {
        const on = b.dataset.wtab === S.tab;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
      });
    }

    function paintCard(focusSel) {
      const card = $('#wCard');
      if (S.tab === 'new') {
        card.innerHTML = `<h3>Open a New Dossier</h3>
          <form class="w-form" id="wForm" novalidate>
            <div class="field"><label for="wName">Sovereign Name</label><input id="wName" type="text" maxlength="28" placeholder="e.g. Faisal Al-Saud" autocomplete="off" value="${esc(S.name)}" /></div>
            <div class="field"><label for="wCode">Archive Seal</label><input id="wCode" type="text" maxlength="12" placeholder="At least 3 characters" autocomplete="off" value="${esc(S.code)}" /></div>
            <p class="w-msg" id="wMsg" role="alert"></p>
            <button class="btn btn-ink" type="submit">Take the Oath</button>
          </form>
          <p class="w-note">Your seal is kept in the palace archive. Nothing leaves Riyadh.</p>`;
        const form = $('#wForm', card);
        const nameEl = $('#wName', card);
        const codeEl = $('#wCode', card);
        const msg = $('#wMsg', card);
        nameEl.addEventListener('input', () => { S.name = nameEl.value; });
        codeEl.addEventListener('input', () => { S.code = codeEl.value; });
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = nameEl.value.trim();
          const code = codeEl.value.trim();
          if (name.length < 2) {
            msg.textContent = 'Please give the court a name.';
            msg.classList.remove('ok');
            nameEl.focus();
            return;
          }
          if (code.length < 3) {
            msg.textContent = 'Your archive seal needs at least three characters.';
            msg.classList.remove('ok');
            codeEl.focus();
            return;
          }
          S.name = name;
          S.code = code;
          msg.textContent = 'Seal accepted. The doors of the palace open.';
          msg.classList.add('ok');
          toast(`Welcome, ${name} · Campaign opened`);
          setTimeout(() => { if (app.screen === 'welcome' && !modalOpen) go('map'); }, 320);
        });
        if (focusSel) { const el = $(focusSel, card); if (el) { try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } } }
      } else if (S.tab === 'resume') {
        card.innerHTML = `<h3>Resume a Dossier</h3>
          <form class="w-form" id="wForm" novalidate>
            <div class="field"><label for="wSeal">Archive Seal</label><input id="wSeal" type="text" maxlength="12" placeholder="Enter seal to reopen" autocomplete="off" /></div>
            <p class="w-msg" id="wMsg" role="alert"></p>
            <button class="btn btn-ink" type="submit">Resume Campaign</button>
          </form>
          <p class="w-note">Hint: the sample dossier is sealed <b>NAJD</b>.</p>`;
        const form = $('#wForm', card);
        const sealEl = $('#wSeal', card);
        const msg = $('#wMsg', card);
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          if (sealEl.value.trim().toUpperCase() === 'NAJD') {
            msg.textContent = 'Seal matches file 08 — Interior control.';
            msg.classList.add('ok');
            toast('Dossier reopened · State Control');
            setTimeout(() => { if (app.screen === 'welcome' && !modalOpen) go('state'); }, 320);
          } else {
            msg.textContent = 'No dossier matches that seal.';
            msg.classList.remove('ok');
            sealEl.focus();
          }
        });
        if (focusSel) { const el = $(focusSel, card); if (el) el.focus(); }
      } else {
        card.innerHTML = `<h3>Dispatches from the Court</h3>
          <div class="w-dispatches">
            <div class="w-dispatch"><span>14 March · Riyadh</span><b>Oil revenue lifts treasury to $48.2M</b><p>Aramco's fourth pipeline reaches the coast ahead of schedule.</p></div>
            <div class="w-dispatch"><span>13 March · Jeddah</span><b>Hijazi notables petition for a port board</b><p>Merchants ask for a seat at the customs table.</p></div>
            <div class="w-dispatch"><span>12 March · Najran</span><b>Frontier garrison reports rising unrest</b><p>Only 300 men hold the southern approaches.</p></div>
          </div>
          <button class="btn btn-ink" type="button" id="wOpenWire" style="margin-top:8px">Open the Diplomatic Wire</button>`;
        $('#wOpenWire', card).addEventListener('click', () => go('chat'));
      }
    }

    bind(view, '[data-wtab]', 'click', (e) => {
      const tab = e.currentTarget.dataset.wtab;
      if (S.tab === tab) return;
      S.tab = tab;
      paintTabs();
      paintCard();
    });
    $$('[data-wtab]', view).forEach((btn) => btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const order = ['new', 'resume', 'dispatches'];
      const i = order.indexOf(S.tab);
      S.tab = order[(i + (e.key === 'ArrowRight' ? 1 : order.length - 1)) % order.length];
      paintTabs();
      paintCard();
      const next = view.querySelector(`[data-wtab="${S.tab}"]`);
      if (next) next.focus();
    }));
    paintTabs();
    paintCard();
  }

  /* ================= Map ================= */
  const PENINSULA = 'M 92,24 L 128,20 L 160,22 L 188,28 L 214,34 L 236,46 L 250,60 L 262,74 L 274,84 L 282,98 L 280,112 L 268,124 L 258,138 L 246,150 L 238,166 L 218,178 L 196,188 L 174,184 L 150,176 L 126,168 L 104,154 L 88,138 L 74,122 L 62,104 L 56,86 L 62,68 L 70,52 L 80,38 Z';
  const CITY_POS = (c) => ({ x: +(c.x * 3.8).toFixed(1), y: +(c.y * 2).toFixed(1) });

  function mapScreenSvg() {
    const pins = M.cities.map((c) => {
      const p = CITY_POS(c);
      const end = c.id === 'dammam';
      return `<g class="map-pin${c.capital ? ' is-capital' : ''}" data-city="${c.id}" transform="translate(${p.x} ${p.y})" role="button" tabindex="0" aria-label="${esc(c.name)}${c.capital ? ', capital' : ''}" aria-pressed="false">
        <circle class="pin-halo" r="6.6"></circle>
        <circle class="pin-dot" r="${c.capital ? 3.8 : 3.2}"></circle>
        <text class="pin-label" x="${end ? -6.5 : 6.5}" y="2.3"${end ? ' text-anchor="end"' : ''}>${esc(c.name)}</text>
      </g>`;
    }).join('');

    return `<svg class="paper-map" viewBox="0 0 380 200" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Map of the Kingdom, 1958">
      <defs>
        <clipPath id="aMapClip"><path d="${PENINSULA}"/></clipPath>
        <pattern id="aMapDots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.5" fill="#24382b" opacity="0.28"/></pattern>
        <pattern id="aSeaHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(62)"><line x1="0" y1="0" x2="0" y2="7" stroke="#24382b" stroke-width="0.5" opacity="0.16"/></pattern>
      </defs>
      <rect width="380" height="200" fill="#f1e8d4"/>
      <rect width="380" height="200" fill="url(#aSeaHatch)"/>
      <g stroke="#24382b" stroke-width="0.4" opacity="0.16">
        ${Array.from({ length: 18 }, (_, i) => `<path d="M${(i + 1) * 20} 0 V200"/>`).join('')}
        ${Array.from({ length: 9 }, (_, i) => `<path d="M0 ${(i + 1) * 20} H380"/>`).join('')}
      </g>
      <!-- engraved peninsula -->
      <path d="${PENINSULA}" fill="#d9cba8" stroke="#24382b" stroke-width="1.5" stroke-linejoin="round"/>
      <g clip-path="url(#aMapClip)">
        <rect width="380" height="200" fill="url(#aMapDots)"/>
        <path d="M74 70 C120 58 160 62 214 70" fill="none" stroke="#24382b" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.42"/>
        <path d="M88 138 C130 126 180 140 232 130" fill="none" stroke="#24382b" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.42"/>
        <path d="M150 38 C170 70 166 110 180 150 C186 166 190 178 196 188" fill="none" stroke="#24382b" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.36"/>
        <path d="M236 80 C228 106 244 132 238 160" fill="none" stroke="#24382b" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.36"/>
        <text x="212" y="122" font-family="Cinzel, serif" font-size="7.5" font-weight="700" letter-spacing="2.4" fill="#6b6552" opacity="0.75">NAJD</text>
        <text x="90" y="156" font-family="Cinzel, serif" font-size="6.4" font-weight="700" letter-spacing="1.8" fill="#6b6552" opacity="0.75">HEJAZ</text>
      </g>
      <!-- roads from the capital -->
      <g fill="none" stroke="#24382b" stroke-width="0.8" stroke-dasharray="2 2.6" opacity="0.55">
        <path d="M205 94 Q170 100 118 120"/>
        <path d="M205 94 Q230 100 256 110 Q264 102 266 88"/>
        <path d="M205 94 Q178 78 152 48"/>
        <path d="M205 94 Q190 80 186 68"/>
        <path d="M205 94 Q176 128 152 154"/>
        <path d="M205 94 Q200 130 198 164"/>
        <path d="M205 94 Q150 100 144 92"/>
      </g>
      <!-- sea labels -->
      <text x="18" y="104" transform="rotate(66 18 104)" font-family="Cinzel, serif" font-size="7.5" font-weight="700" letter-spacing="2.2" fill="#7a6b52" opacity="0.85">RED SEA</text>
      <text x="300" y="70" transform="rotate(72 300 70)" font-family="Cinzel, serif" font-size="7.5" font-weight="700" letter-spacing="2.2" fill="#7a6b52" opacity="0.85">ARABIAN GULF</text>
      <!-- compass -->
      <g transform="translate(347 42)" opacity="0.9">
        <circle r="11" fill="none" stroke="#24382b" stroke-width="0.7" opacity="0.5"/>
        <circle r="7.4" fill="none" stroke="#24382b" stroke-width="0.5" opacity="0.32"/>
        <path d="M0 -10 L2 -2 L10 0 L2 2 L0 10 L-2 2 L-10 0 L-2 -2 Z" fill="#24382b" opacity="0.62"/>
        <path d="M0 -10 L2 -2 L0 0 Z" fill="#f6efe0"/>
        <text x="0" y="-14.5" text-anchor="middle" font-family="Cinzel, serif" font-size="7" font-weight="700" letter-spacing="1" fill="#24382b">N</text>
      </g>
      <!-- scale -->
      <g transform="translate(292 187)" stroke="#24382b" stroke-width="0.8" font-family="Cinzel, serif" font-size="5.4" font-weight="700" fill="#24382b">
        <path d="M0 0 H40 M0 -3 V3 M20 -2 V2 M40 -3 V3"/>
        <text x="44" y="2" stroke="none" letter-spacing="1">200 KM</text>
      </g>
      ${pins}
    </svg>`;
  }

  function renderMap() {
    const S = { cityId: 'riyadh', funded: new Set() };

    view.innerHTML = viewShell({
      kicker: 'Kingdom Survey',
      title: 'Map of the Kingdom',
      meta: `Nine cities · Treasury <b id="mapTreasury">$${app.treasury.toFixed(1)}M</b>`,
      body: `<div class="map-layout">
        <div class="map-wrap">
          <div class="map-note">Arabian Peninsula · 1958</div>
          ${mapScreenSvg()}
          <div class="map-legend"><span><i></i>City</span><span><i class="cap"></i>Capital</span><span>— — Road</span></div>
        </div>
        <div class="map-side">
          <div class="report" id="mapReport" aria-live="polite"></div>
          <div class="dec-head"><span>Royal Decisions</span><span id="decTreasury">$${app.treasury.toFixed(1)}M</span></div>
          <div class="dec-list" id="decList"></div>
        </div>
      </div>`,
    });

    const report = $('#mapReport');
    const decList = $('#decList');

    function paintTreasury() {
      const a = $('#mapTreasury');
      const b = $('#decTreasury');
      if (a) a.textContent = `$${app.treasury.toFixed(1)}M`;
      if (b) b.textContent = `$${app.treasury.toFixed(1)}M`;
      updateHud();
    }

    function paintPins() {
      $$('.map-pin', view).forEach((pin) => {
        const on = pin.dataset.city === S.cityId;
        pin.classList.toggle('is-active', on);
        pin.setAttribute('aria-pressed', String(on));
      });
    }

    function paintReport() {
      const c = M.cities.find((x) => x.id === S.cityId) || M.cities[0];
      const gov = c.governor.startsWith('Gov.') || c.governor.startsWith('King') ? c.governor : `Gov. ${c.governor}`;
      const st = statusOf(c.unrest);
      report.innerHTML = `<div class="report-kicker"><span>City Dossier</span><span>${esc(c.region)}</span></div>
        <h2 class="report-name">${esc(c.name)}</h2>
        <p class="report-note">${esc(c.note)} · ${esc(gov)}</p>
        <div class="report-facts">
          <div class="rf"><span>Loyalty</span><b>${c.loyalty}%</b></div>
          <div class="rf"><span>Unrest</span><b>${c.unrest}%</b></div>
          <div class="rf"><span>Garrison</span><b>${fmt(c.garrison)}</b></div>
          <div class="rf"><span>Status</span><b>${st.label}</b></div>
        </div>`;
    }

    function selectCity(id) {
      const c = M.cities.find((x) => x.id === id);
      if (!c) return;
      if (S.cityId === id) return;
      S.cityId = id;
      paintPins();
      paintReport();
      toast(`${c.name} selected · ${c.loyalty}% loyalty`);
    }

    function paintDecisions() {
      decList.innerHTML = M.decisions.map((d) => {
        const on = S.funded.has(d.id);
        return `<div class="dec-row${on ? ' is-funded' : ''}" data-dec="${d.id}">
          <div class="dec-info"><div class="dec-title">${esc(d.title)}</div><div class="dec-meta"><b>$${d.cost.toFixed(1)}M</b> · ${esc(d.effect)}</div></div>
          <button class="btn btn-sm ${on ? 'btn-ink' : 'btn-line'}" type="button" data-fund="${d.id}" aria-pressed="${on}">${on ? 'Funded' : 'Fund'}</button>
        </div>`;
      }).join('');
      bind(decList, '[data-fund]', 'click', (e) => {
        const btn = e.currentTarget;
        const d = M.decisions.find((x) => x.id === btn.dataset.fund);
        if (!d) return;
        if (S.funded.has(d.id)) {
          S.funded.delete(d.id);
          app.treasury = roundMoney(app.treasury + d.cost);
          toast(`Withdrawn: ${d.title}`);
        } else {
          if (app.treasury < d.cost) { toast('Treasury cannot cover that decision'); return; }
          S.funded.add(d.id);
          app.treasury = roundMoney(app.treasury - d.cost);
          toast(`Funded: ${d.title} · $${d.cost.toFixed(1)}M`);
        }
        paintTreasury();
        paintDecisions();
        const again = decList.querySelector(`[data-fund="${d.id}"]`);
        if (again) { try { again.focus({ preventScroll: true }); } catch (_) { again.focus(); } }
      });
    }

    bind(view, '.map-pin', 'click', (e) => selectCity(e.currentTarget.dataset.city));
    bind(view, '.map-pin', 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectCity(e.currentTarget.dataset.city);
      }
    });

    paintPins();
    paintReport();
    paintDecisions();
  }

  /* ================= Companies ================= */
  function renderCompanies() {
    const C = { sector: 'energy', scale: 'small', companies: M.clone(M.companies) };
    const sectorOf = (id) => M.sectors.find((s) => s.id === id) || M.sectors[0];
    const scaleOf = (id) => M.scales.find((s) => s.id === id) || M.scales[0];

    view.innerHTML = viewShell({
      kicker: 'Ministry of Finance',
      title: 'Companies',
      meta: `State holdings · Capital <b id="coCapital">$${app.treasury.toFixed(1)}M</b>`,
      body: `<div class="co-grid">
        <div class="co-left">
          <div class="ledger-summary"><span>Holdings <b id="ledgerCount">${C.companies.length}</b></span><span class="sp">Revenue <b id="ledgerRev">$0.0M</b></span></div>
          <div class="ledger" id="ledger"></div>
        </div>
        <div class="co-form">
          <h3>Found a State Company <span>Ministry Charter</span></h3>
          <div class="field"><label for="coName">Company Name</label><input id="coName" type="text" maxlength="34" placeholder="e.g. Saudi Shipping Lines" autocomplete="off" /></div>
          <div class="field"><label id="sectorLbl">Sector</label>
            <div class="sector-grid" role="group" aria-labelledby="sectorLbl">
              ${M.sectors.map((s) => `<button class="sector-btn" type="button" data-sector="${s.id}" aria-pressed="false"><b>${esc(s.name)}</b><span>${esc(s.blurb)}</span></button>`).join('')}
            </div>
          </div>
          <div class="field"><label id="scaleLbl">Scale</label>
            <div class="scale-row" role="group" aria-labelledby="scaleLbl">
              ${M.scales.map((s) => `<button class="scale-btn" type="button" data-scale="${s.id}" aria-pressed="false"><b>${esc(s.name)}</b><span>$${s.cost.toFixed(1)}M · ${esc(s.jobs)}</span></button>`).join('')}
            </div>
          </div>
          <div class="co-form-foot"><p class="co-form-note" id="coEstimate"></p><button class="btn btn-ink" id="coFound" type="button">Found Company</button></div>
        </div>
      </div>`,
    });

    const ledger = $('#ledger');
    const nameEl = $('#coName');

    function paintLedger() {
      const total = C.companies.reduce((a, c) => a + Number(c.revenue || 0), 0);
      $('#ledgerCount').textContent = String(C.companies.length);
      $('#ledgerRev').textContent = `$${total.toFixed(1)}M`;
      ledger.innerHTML = C.companies.map((c) => `<button class="co-row" type="button" data-co="${esc(c.id)}" aria-haspopup="dialog" aria-label="${esc(c.name)}, ${esc(c.sector)}, revenue ${Number(c.revenue).toFixed(1)} million">
        <span class="co-name-wrap"><span class="co-name">${esc(c.name)}</span><span class="co-sub">Est. ${c.est} · ${esc(c.tag || 'State-owned')}</span></span>
        <span class="co-sector">${esc(c.sector)}</span>
        <span class="co-rev">$${Number(c.revenue).toFixed(1)}M</span>
      </button>`).join('');
      bind(ledger, '.co-row', 'click', (e) => {
        const c = C.companies.find((x) => x.id === e.currentTarget.dataset.co);
        if (c) openCompany(c, e.currentTarget);
      });
    }

    function paintForm() {
      const s = sectorOf(C.sector);
      const sc = scaleOf(C.scale);
      $$('[data-sector]', view).forEach((b) => {
        const on = b.dataset.sector === C.sector;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      $$('[data-scale]', view).forEach((b) => {
        const on = b.dataset.scale === C.scale;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      $('#coEstimate').textContent = `${sc.name} · $${sc.cost.toFixed(1)}M capital · ${sc.jobs} jobs in ${s.name.toLowerCase()}`;
    }

    bind(view, '[data-sector]', 'click', (e) => {
      C.sector = e.currentTarget.dataset.sector;
      paintForm();
    });
    bind(view, '[data-scale]', 'click', (e) => {
      C.scale = e.currentTarget.dataset.scale;
      paintForm();
    });

    $('#coFound').addEventListener('click', () => {
      const name = nameEl.value.trim();
      const s = sectorOf(C.sector);
      const sc = scaleOf(C.scale);
      if (name.length < 3) {
        toast('Name your company first (3+ characters)');
        nameEl.focus();
        return;
      }
      if (C.companies.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        toast('A company with that name is already chartered');
        nameEl.focus();
        return;
      }
      if (app.treasury < sc.cost) {
        toast(`Treasury cannot cover the $${sc.cost.toFixed(1)}M charter`);
        return;
      }
      app.treasury = roundMoney(app.treasury - sc.cost);
      C.companies.unshift({
        id: `co-${Date.now()}`, name, sector: s.name, est: 1958, revenue: sc.output,
        note: `${sc.jobs} jobs · ${s.blurb}`, tag: 'State-owned',
      });
      nameEl.value = '';
      $('#coCapital').textContent = `$${app.treasury.toFixed(1)}M`;
      updateHud();
      paintLedger();
      paintForm();
      toast(`Founded ${name} · $${sc.cost.toFixed(1)}M from the treasury`);
      nameEl.focus();
    });

    function openCompany(c, trigger) {
      const html = `
        <div class="modal-head">
          <div><div class="modal-kicker">State Ledger · Company File</div><h2 class="modal-title" id="modalTitle">${esc(c.name)}</h2></div>
          <button class="modal-x" type="button" data-close aria-label="Close company file">✕</button>
        </div>
        <div class="tiles">
          <div class="tile"><b>${esc(c.sector)}</b><span>Sector</span></div>
          <div class="tile"><b>${c.est}</b><span>Founded</span></div>
          <div class="tile"><b>$${Number(c.revenue).toFixed(1)}M</b><span>Revenue</span></div>
          <div class="tile"><b>${esc(String(c.tag || 'State-owned').replace('State-owned', 'State'))}</b><span>Ownership</span></div>
        </div>
        <p class="modal-copy">${esc(c.note)}. The charter is held in the Ministry of Finance vault and reviewed each quarter by the Royal Court.</p>
        <div class="modal-foot">
          <span class="modal-note">Listed under state oversight · Riyadh</span>
          <button class="btn btn-ink btn-sm" type="button" data-close>Close File</button>
        </div>`;
      openModal(html, { returnFocus: trigger });
    }

    paintLedger();
    paintForm();
  }

  /* ================= Chat ================= */
  function renderChat() {
    const C = { chats: M.clone(M.chats), active: 'world' };
    const activeChat = () => C.chats.find((c) => c.id === C.active) || C.chats[0];

    view.innerHTML = viewShell({
      kicker: 'Diplomatic Wire',
      title: 'Chat',
      meta: 'Four channels open · <b>Riyadh 21:41</b>',
      body: `<div class="chat-grid">
        <div class="chat-side"><div class="conv-list" id="convList" role="tablist" aria-label="Conversations"></div></div>
        <div class="chat-thread" id="thread"></div>
      </div>`,
    });

    function paint() {
      const chat = activeChat();
      $('#convList').innerHTML = C.chats.map((c) => {
        const on = c.id === C.active;
        const last = c.messages[c.messages.length - 1];
        const prev = last ? last.text : c.preview;
        return `<button class="conv${on ? ' is-active' : ''}" type="button" role="tab" aria-selected="${on}" data-chat="${c.id}">
          <span class="conv-av" aria-hidden="true">${esc(c.initials)}${c.online ? '<i></i>' : ''}</span>
          <span class="conv-body">
            <span class="conv-top"><span class="conv-name">${esc(c.name)}</span><span class="conv-time">${esc(c.time)}</span></span>
            <span class="conv-prev">${esc(prev)}</span>
          </span>
        </button>`;
      }).join('');

      $('#thread').innerHTML = `<div class="thread-head">
          <div class="thread-av" aria-hidden="true">${esc(chat.initials)}</div>
          <div class="thread-id"><div class="thread-name">${esc(chat.name)}</div><div class="thread-role"><b>●</b> ${esc(chat.role)}</div></div>
          <span class="stamp thread-stamp">${chat.group ? 'Open Wire' : 'Private Line'}</span>
        </div>
        <div class="messages" id="messages" role="log" aria-live="polite" aria-label="Messages with ${esc(chat.name)}">
          ${chat.messages.map((m) => `<div class="msg${m.from === 'me' ? ' me' : ''}">
            <div class="msg-who">${m.from === 'me' ? 'You · Riyadh' : esc(m.who)}</div>
            <div class="msg-text">${esc(m.text)}</div>
            <div class="msg-time">${esc(m.time)}</div>
          </div>`).join('')}
        </div>
        <form class="composer" id="composer">
          <input id="chatInput" type="text" maxlength="180" placeholder="Write to ${esc(chat.name)}…" autocomplete="off" aria-label="Message ${esc(chat.name)}" />
          <button class="btn btn-ink" type="submit">Send</button>
        </form>`;

      bind(view, '[data-chat]', 'click', (e) => {
        const id = e.currentTarget.dataset.chat;
        if (C.active === id) return;
        C.active = id;
        paint();
        const next = view.querySelector(`[data-chat="${id}"]`);
        if (next) { try { next.focus({ preventScroll: true }); } catch (_) { next.focus(); } }
      });

      const form = $('#composer');
      const input = $('#chatInput');
      const messages = $('#messages');
      messages.scrollTop = messages.scrollHeight;
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) { input.focus(); return; }
        const c = activeChat();
        c.messages.push({ from: 'me', who: 'You', initials: 'SA', time: '21:41', text });
        c.preview = text;
        c.time = '21:41';
        paint();
        const newInput = $('#chatInput');
        if (newInput) newInput.focus();
        toast(`Sent to ${c.name}`);
      });
    }

    paint();
  }

  /* ================= Cities ================= */
  function renderCities() {
    const TIERS = [
      { id: 'low', label: 'Low', mult: 0.6, approval: -2, unrest: 2 },
      { id: 'standard', label: 'Standard', mult: 1, approval: 2, unrest: -1 },
      { id: 'high', label: 'High', mult: 1.6, approval: 5, unrest: -3 },
    ];
    const CT = { distId: 'olaya', tier: 'standard', districts: M.clone(M.districts) };
    const selected = () => CT.districts.find((d) => d.id === CT.distId) || CT.districts[0];
    const tierOf = (id) => TIERS.find((t) => t.id === id) || TIERS[1];
    const costOf = (d, t) => Math.round(d.baseCost * t.mult * 10) / 10;
    const posOf = (d) => (d.id === 'malaz' ? { x: 78.5, y: 58, w: 19.5, h: 13.5 } : { x: d.x, y: d.y, w: d.w, h: d.h });

    view.innerHTML = viewShell({
      kicker: 'Riyadh Municipality',
      title: 'Cities',
      meta: `Riyadh plan · 5 districts · Treasury <b id="cityTreasury">$${app.treasury.toFixed(1)}M</b>`,
      body: `<div class="city-grid">
        <div class="city-left">
          <div class="plan" id="plan"><div class="plan-north">N ↑</div></div>
          <div class="plan-legend" id="planLegend"></div>
        </div>
        <div class="city-right" id="cityRight" aria-live="polite"></div>
      </div>`,
    });

    const plan = $('#plan');
    const legend = $('#planLegend');
    const right = $('#cityRight');

    function paintPlan() {
      const blocks = CT.districts.map((d) => {
        const p = posOf(d);
        const on = d.id === CT.distId;
        return `<button class="dist-block t-${d.tone}${on ? ' is-active' : ''}" type="button" data-dist="${d.id}" aria-pressed="${on}" style="left:${p.x}%;top:${p.y}%;width:${p.w}%;height:${p.h}%">
          <b>${esc(d.name)}</b><span>${d.approval}% · ${Math.round(d.pop / 1000)}K</span>
        </button>`;
      }).join('');
      const north = plan.querySelector('.plan-north');
      plan.innerHTML = '';
      plan.appendChild(north);
      plan.insertAdjacentHTML('beforeend', blocks);
      bind(plan, '.dist-block', 'click', (e) => {
        const id = e.currentTarget.dataset.dist;
        if (CT.distId === id) return;
        CT.distId = id;
        paintPlan();
        paintDetail();
        const next = plan.querySelector(`[data-dist="${id}"]`);
        if (next) { try { next.focus({ preventScroll: true }); } catch (_) { next.focus(); } }
      });

      const pop = CT.districts.reduce((a, d) => a + d.pop, 0);
      legend.innerHTML = `<span>City Plan · ${CT.districts.length} districts</span><span>Population ${fmt(pop)}</span>`;
    }

    function paintDetail(focusSel) {
      const d = selected();
      const tier = tierOf(CT.tier);
      const cost = costOf(d, tier);
      const idx = CT.districts.indexOf(d);
      const c = M.citizens.find((x) => x.district === d.name) || M.citizens[idx % M.citizens.length];
      right.innerHTML = `
        <div class="city-stats-row">
          <div class="cs-box"><span>Approval</span><b>${d.approval}%</b></div>
          <div class="cs-box"><span>Unrest</span><b>${d.unrest}%</b></div>
          <div class="cs-box"><span>Population</span><b>${fmt(d.pop)}</b></div>
        </div>
        <div class="dist-card">
          <div class="dist-card-head"><h2 class="dist-card-name">${esc(d.name)}</h2><span class="dist-card-kind">${esc(d.kind)} · ${esc(d.sub)}</span><span class="dist-card-pop">${fmt(d.pop)}</span></div>
          <div class="dist-bars">
            <div class="db"><div class="db-top"><span>Approval</span><b>${d.approval}%</b></div><div class="bar"><i style="width:${d.approval}%"></i></div></div>
            <div class="db"><div class="db-top"><span>Unrest</span><b>${d.unrest}%</b></div><div class="bar rust"><i style="width:${d.unrest}%"></i></div></div>
          </div>
          <div class="budget-row"><span class="budget-lab">Budget Tier</span>
            <div class="seg" role="group" aria-label="Budget tier">
              ${TIERS.map((t) => `<button class="seg-btn${t.id === CT.tier ? ' is-active' : ''}" type="button" data-tier="${t.id}" aria-pressed="${t.id === CT.tier}">${t.label}</button>`).join('')}
            </div>
          </div>
          <div class="city-apply-row"><span class="city-cost">Cost $${cost.toFixed(1)}M · Approval ${signed(tier.approval)} · Unrest ${signed(tier.unrest)}</span><button class="btn btn-ink" id="applyBudget" type="button">Apply Budget</button></div>
        </div>
        <div class="citizen">
          <div class="citizen-av" aria-hidden="true">${esc(initials(c.name))}</div>
          <div class="citizen-body"><div class="citizen-quote">“${esc(c.quote)}”</div><div class="citizen-meta">${esc(c.name)} · ${esc(c.job)} · ${esc(c.district)}</div></div>
          <button class="btn btn-line btn-sm" id="hearBtn" type="button">Hear</button>
        </div>`;

      bind(right, '[data-tier]', 'click', (e) => {
        CT.tier = e.currentTarget.dataset.tier;
        paintDetail(`[data-tier="${CT.tier}"]`);
      });

      $('#applyBudget', right).addEventListener('click', () => {
        const t = tierOf(CT.tier);
        const dd = selected();
        const amount = costOf(dd, t);
        if (app.treasury < amount) {
          toast(`Treasury cannot cover the $${amount.toFixed(1)}M budget`);
          return;
        }
        app.treasury = roundMoney(app.treasury - amount);
        dd.approval = clamp(dd.approval + t.approval, 0, 100);
        dd.unrest = clamp(dd.unrest + t.unrest, 0, 100);
        updateHud();
        const cap = $('#cityTreasury');
        if (cap) cap.textContent = `$${app.treasury.toFixed(1)}M`;
        paintPlan();
        paintDetail();
        toast(`${dd.name} · ${t.label} budget applied · $${amount.toFixed(1)}M`);
        const again = $('#applyBudget', right);
        if (again) { try { again.focus({ preventScroll: true }); } catch (_) { again.focus(); } }
      });

      $('#hearBtn', right).addEventListener('click', () => {
        toast(`Petition heard from ${c.name} · ${c.district}`);
      });

      if (focusSel) {
        const el = $(focusSel, right);
        if (el) { try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } }
      }
      legend.scrollLeft = 0;
    }

    paintPlan();
    paintDetail();
  }

  /* ================= Army ================= */
  function rankFor(level) {
    if (level >= 50) return { rank: 'Command Sergeant Major', chev: 5 };
    if (level >= 40) return { rank: 'First Sergeant', chev: 4 };
    if (level >= 30) return { rank: 'Master Sergeant', chev: 3 };
    if (level >= 20) return { rank: 'Sergeant First Class', chev: 2 };
    if (level >= 10) return { rank: 'Staff Sergeant', chev: 2 };
    return { rank: 'Sergeant', chev: 1 };
  }

  function micSvg(off) {
    return `<svg class="ar-mic${off ? ' off' : ''}" viewBox="0 0 8 8" fill="currentColor" aria-hidden="true"><path d="M4 1a1.25 1.25 0 0 1 1.25 1.25V4.2a1.25 1.25 0 0 1-2.5 0V2.25A1.25 1.25 0 0 1 4 1Zm-2.3 3.1h.7a1.6 1.6 0 0 0 3.2 0h.7a2.3 2.3 0 0 1-1.95 2.27V7.3H5v.65H3v-.65h1.65V6.37A2.3 2.3 0 0 1 1.7 4.1Z"/>${off ? '<path d="M1.2 1.2 6.8 6.8" stroke="currentColor" stroke-width="0.9" stroke-linecap="round"/>' : ''}</svg>`;
  }

  const MEDAL_SVG = `<svg viewBox="0 0 32 28" aria-hidden="true"><path d="M16 1.6 19.1 9l8 .6-6.1 5.1 1.9 7.7L16 18.5 9.1 22.4l1.9-7.7L4.9 9.6l8-.6Z" fill="currentColor"/><path d="M8.5 24.7 16 27l7.5-2.3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  const DIV_SVG = `<svg viewBox="0 0 32 28" aria-hidden="true"><path d="M8 3h16v10c0 5-3.4 8.6-8 11-4.6-2.4-8-6-8-11V3Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 11.5 16 15l4-3.5M12 16.5 16 20l4-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const divStatus = (r) => (r >= 80 ? 'Ready' : r >= 60 ? 'Steady' : 'Strained');

  function renderArmy(focusSel) {
    const A = {
      tab: 'roster',
      solId: 'khalid',
      divId: 'royal',
      soldiers: M.clone(M.soldiers),
      divisions: M.clone(M.divisions),
      drills: 0,
    };

    function listHtml() {
      if (A.tab === 'roster') {
        return A.soldiers.map((s) => {
          const on = s.id === A.solId;
          return `<button class="army-row${on ? ' is-active' : ''}" type="button" data-sol="${s.id}" aria-pressed="${on}" title="${esc(s.name)} — ${esc(s.rank)}">
            <span class="ar-lvl">${s.level}</span>
            <span class="ar-name">${esc(s.name)}</span>
            <span class="ar-tag">${esc(s.tag)}</span>
            ${micSvg(s.muted)}
          </button>`;
        }).join('');
      }
      return A.divisions.map((d) => {
        const on = d.id === A.divId;
        return `<button class="division-row${on ? ' is-active' : ''}" type="button" data-div="${d.id}" aria-pressed="${on}">
          <span class="div-top"><span class="div-name">${esc(d.name)}</span><span class="div-troops">${fmt(d.troops)}</span><span class="div-pct">${d.readiness}%</span></span>
          <span class="div-sub"><span class="bar" style="flex:1"><i style="width:${d.readiness}%"></i></span><span>${esc(d.sector)}</span></span>
        </button>`;
      }).join('');
    }

    function rightHtml() {
      if (A.tab === 'roster') {
        const sol = A.soldiers.find((s) => s.id === A.solId) || A.soldiers[0];
        const match = A.divisions.find((d) => d.sector.startsWith(sol.division));
        const div = match || A.divisions[0];
        const pct = clamp(Math.round((sol.xp / sol.xpMax) * 100), 0, 100);
        return `<div class="profile-card">
            <div class="medal" aria-hidden="true">${MEDAL_SVG}</div>
            <div class="profile-id">
              <h2 class="profile-name">${esc(sol.name)}</h2>
              <div class="profile-sub">${esc(sol.role)} · ${esc(sol.division)} Sector</div>
              <div class="profile-rank">${esc(sol.rank)} · ${sol.chev} chevrons</div>
            </div>
            <div class="profile-lvl"><span>Level</span><b>${sol.level}</b></div>
          </div>
          <div class="xp-row"><span>Experience</span><div class="bar sage"><i style="width:${pct}%"></i></div><b>${fmt(sol.xp)} / ${fmt(sol.xpMax)}</b></div>
          <div class="stat-grid">
            <div class="stat-cell"><b>${sol.kills}</b><span>Kills</span></div>
            <div class="stat-cell"><b>${sol.deaths}</b><span>Deaths</span></div>
            <div class="stat-cell"><b>${sol.kdr.toFixed(2)}</b><span>K / D</span></div>
            <div class="stat-cell"><b>${sol.spm}</b><span>SPM</span></div>
            <div class="stat-cell"><b>${sol.wins}</b><span>Wins</span></div>
            <div class="stat-cell"><b>${sol.matches}</b><span>Matches</span></div>
          </div>
          <div class="report">
            <div class="report-kicker"><span>${match ? 'Assigned Division' : 'Support Command'}</span><span>${esc(div.sector)}</span></div>
            <h3 class="report-name">${esc(div.name)}</h3>
            <p class="report-note">${fmt(div.troops)} troops · Readiness ${div.readiness}% · ${divStatus(div.readiness)}</p>
            <div class="bar" style="height:4px"><i style="width:${div.readiness}%"></i></div>
          </div>
          <div class="army-actions">
            <button class="btn btn-line" type="button" id="micBtn" aria-pressed="${sol.muted}">${sol.muted ? 'Unmute Soldier' : 'Mute Soldier'}</button>
            <span class="army-note">${sol.muted ? 'Voice channel muted' : 'Voice channel open'}</span>
            <span class="spacer"></span>
            <button class="btn btn-ink" type="button" id="commendBtn">Commend +500 XP</button>
          </div>`;
      }
      const div = A.divisions.find((d) => d.id === A.divId) || A.divisions[0];
      return `<div class="profile-card">
          <div class="medal" aria-hidden="true">${DIV_SVG}</div>
          <div class="profile-id">
            <h2 class="profile-name">${esc(div.name)}</h2>
            <div class="profile-sub">${esc(div.sector)} · ${fmt(div.troops)} troops</div>
            <div class="profile-rank">${divStatus(div.readiness)} · readiness ${div.readiness}%</div>
          </div>
          <div class="profile-lvl"><span>Readiness</span><b>${div.readiness}%</b></div>
        </div>
        <div class="xp-row"><span>Readiness</span><div class="bar ${div.readiness >= 80 ? 'sage' : 'rust'}"><i style="width:${div.readiness}%"></i></div><b>${div.readiness} / 100</b></div>
        <div class="stat-grid">
          <div class="stat-cell"><b>${fmt(div.troops)}</b><span>Troops</span></div>
          <div class="stat-cell"><b>${div.readiness}%</b><span>Readiness</span></div>
          <div class="stat-cell"><b>${esc(div.sector.replace(' Sector', ''))}</b><span>Sector</span></div>
          <div class="stat-cell"><b>${divStatus(div.readiness)}</b><span>Status</span></div>
          <div class="stat-cell"><b>${A.drills}</b><span>Drills</span></div>
          <div class="stat-cell"><b>${A.divisions.length}</b><span>Brigades</span></div>
        </div>
        <p class="army-note" style="margin:6px 0 0">Readiness is reviewed at dusk. A drill costs $0.3M from the state treasury and lifts readiness by four points.</p>
        <div class="army-actions">
          <button class="btn btn-line" type="button" id="inspectBtn">Inspect Ranks</button>
          <span class="spacer"></span>
          <button class="btn btn-ink" type="button" id="drillBtn">Order Drill · $0.3M</button>
        </div>`;
    }

    function paint(focus) {
      view.innerHTML = viewShell({
        kicker: 'Ministry of Defence',
        title: 'Army',
        meta: `24,600 men · Treasury <b>$${app.treasury.toFixed(1)}M</b>`,
        body: `<div class="army-grid">
          <div class="army-left">
            <div class="army-tabs" role="tablist" aria-label="Army views">
              <button class="army-tab${A.tab === 'roster' ? ' is-active' : ''}" type="button" id="tabRoster" role="tab" aria-selected="${A.tab === 'roster'}" data-atab="roster">Roster</button>
              <button class="army-tab${A.tab === 'divisions' ? ' is-active' : ''}" type="button" id="tabDivs" role="tab" aria-selected="${A.tab === 'divisions'}" data-atab="divisions">Divisions</button>
            </div>
            <div class="army-list" id="armyList" role="tabpanel">${listHtml()}</div>
          </div>
          <div class="army-right" id="armyRight">${rightHtml()}</div>
        </div>`,
      });

      bind(view, '[data-atab]', 'click', (e) => {
        const tab = e.currentTarget.dataset.atab;
        if (A.tab === tab) return;
        A.tab = tab;
        paint(tab === 'roster' ? '#tabRoster' : '#tabDivs');
      });

      if (A.tab === 'roster') {
        bind(view, '[data-sol]', 'click', (e) => {
          A.solId = e.currentTarget.dataset.sol;
          paint(`[data-sol="${A.solId}"]`);
        });
        const sol = A.soldiers.find((s) => s.id === A.solId) || A.soldiers[0];
        const micBtn = $('#micBtn', view);
        if (micBtn) micBtn.addEventListener('click', () => {
          sol.muted = !sol.muted;
          paint('#micBtn');
          toast(`${sol.name} ${sol.muted ? 'muted' : 'unmuted'}`);
        });
        const commendBtn = $('#commendBtn', view);
        if (commendBtn) commendBtn.addEventListener('click', () => {
          sol.xp += 500;
          let leveled = false;
          while (sol.xp >= sol.xpMax) {
            sol.xp -= sol.xpMax;
            sol.level += 1;
            sol.xpMax = Math.round(sol.xpMax * 1.14);
            const r = rankFor(sol.level);
            sol.rank = r.rank;
            sol.chev = r.chev;
            leveled = true;
          }
          paint('#commendBtn');
          toast(leveled ? `Level up · ${sol.name} is now Level ${sol.level}` : `${sol.name} commended · +500 XP`);
        });
      } else {
        bind(view, '[data-div]', 'click', (e) => {
          A.divId = e.currentTarget.dataset.div;
          paint(`[data-div="${A.divId}"]`);
        });
        const div = A.divisions.find((d) => d.id === A.divId) || A.divisions[0];
        const drillBtn = $('#drillBtn', view);
        if (drillBtn) drillBtn.addEventListener('click', () => {
          if (div.readiness >= 100) { toast(`${div.name} is already at full readiness`); return; }
          if (app.treasury < 0.3) { toast('Treasury cannot cover the $0.3M drill'); return; }
          app.treasury = roundMoney(app.treasury - 0.3);
          div.readiness = clamp(div.readiness + 4, 0, 100);
          A.drills += 1;
          updateHud();
          paint('#drillBtn');
          toast(`${div.name} drill complete · Readiness ${div.readiness}%`);
        });
        const inspectBtn = $('#inspectBtn', view);
        if (inspectBtn) inspectBtn.addEventListener('click', () => {
          toast(`${div.name} inspected · ${divStatus(div.readiness)} at ${div.readiness}%`);
        });
      }

      if (focus) {
        const el = $(focus, view);
        if (el) { try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } }
      }
    }

    paint(focusSel);
  }

  /* ================= State Control ================= */
  const PROV_LABEL = {
    riyadh: { dx: 0, dy: 16, anchor: 'middle' },
    qassim: { dx: -8, dy: 3.2, anchor: 'end' },
    tabuk: { dx: 0, dy: -13, anchor: 'middle' },
    hail: { dx: 9, dy: 3.2, anchor: 'start' },
    eastern: { dx: 9, dy: 3.2, anchor: 'start' },
    hejaz: { dx: -8, dy: 3.2, anchor: 'end' },
    asir: { dx: -8, dy: 3.2, anchor: 'end' },
    najran: { dx: -8, dy: 3.2, anchor: 'end' },
  };

  function stateMapSvg(provinces, selectedId) {
    const nodes = provinces.map((p) => {
      const on = p.id === selectedId;
      const px = (p.x / 100) * 360;
      const py = (p.y / 100) * 300;
      const lb = PROV_LABEL[p.id] || { dx: 8, dy: 3.2, anchor: 'start' };
      return `<g class="st-pin${on ? ' is-active' : ''}" data-prov="${p.id}" transform="translate(${px.toFixed(1)} ${py.toFixed(1)})" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(p.name)}: loyalty ${p.loyalty}%, unrest ${p.unrest}%, garrison ${fmt(p.garrison)}">
        <circle class="halo" r="11"></circle>
        <circle class="dot" r="${on ? 5.6 : 4.8}"></circle>
        <text x="${lb.dx}" y="${lb.dy}" text-anchor="${lb.anchor}">${esc(p.short)}</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 360 300" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Province map of the Kingdom">
      <defs>
        <clipPath id="aStClip"><path d="M46 52 L100 44 L150 40 L190 52 L225 66 L252 84 L262 96 L270 120 L282 146 L288 168 L276 182 L250 196 L220 196 L200 210 L180 232 L160 250 L138 262 L116 254 L100 238 L88 212 L74 184 L64 156 L56 126 L46 96 L40 72 Z"/></clipPath>
        <pattern id="aStDots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1.4" cy="1.4" r="0.55" fill="#24382b" opacity="0.24"/></pattern>
      </defs>
      <g fill="none" stroke="#24382b" stroke-width="0.7" opacity="0.32">
        <circle cx="194" cy="156" r="62" stroke-dasharray="2 5"/>
        <circle cx="194" cy="156" r="96" opacity="0.5"/>
        <path d="M194 34 V278 M72 156 H322" opacity="0.6"/>
      </g>
      <text x="22" y="24" font-family="Cinzel, serif" font-size="9.5" font-weight="700" letter-spacing="1.5" fill="#7a6b52">ARABIAN PENINSULA · 1958</text>
      <text x="14" y="118" transform="rotate(68 14 118)" font-family="Cinzel, serif" font-size="8" font-weight="700" letter-spacing="2" fill="#7a6b52" opacity="0.8">RED SEA</text>
      <text x="300" y="92" transform="rotate(68 300 92)" font-family="Cinzel, serif" font-size="8" font-weight="700" letter-spacing="2" fill="#7a6b52" opacity="0.8">ARABIAN GULF</text>
      <path d="M46 52 L100 44 L150 40 L190 52 L225 66 L252 84 L262 96 L270 120 L282 146 L288 168 L276 182 L250 196 L220 196 L200 210 L180 232 L160 250 L138 262 L116 254 L100 238 L88 212 L74 184 L64 156 L56 126 L46 96 L40 72 Z" fill="#d9cba8" stroke="#24382b" stroke-width="1.7" stroke-linejoin="round"/>
      <g clip-path="url(#aStClip)">
        <rect x="30" y="30" width="280" height="250" fill="url(#aStDots)"/>
        <g fill="none" stroke="#24382b" stroke-width="0.8" stroke-dasharray="2.2 2.6" opacity="0.42">
          <path d="M72 64 L92 78 L92 98 L80 116 L74 138"/>
          <path d="M98 54 L112 70 L128 80 L134 96"/>
          <path d="M134 96 L150 108 L164 122 L170 134"/>
          <path d="M92 98 L118 110 L140 128 L160 144 L176 168"/>
          <path d="M134 96 L160 100 L192 108 L226 104 L248 100"/>
          <path d="M228 84 L232 110 L236 138 L230 162 L222 186"/>
          <path d="M170 134 L192 132 L212 136 L236 138"/>
          <path d="M160 144 L166 170 L176 196 L168 220"/>
          <path d="M100 238 L112 214 L136 200 L160 190 L176 196"/>
        </g>
        <text x="214" y="128" font-family="Cinzel, serif" font-size="9" font-weight="700" letter-spacing="2" fill="#6b6552" opacity="0.7">NAJD</text>
        <text x="92" y="196" font-family="Cinzel, serif" font-size="8" font-weight="700" letter-spacing="1.6" fill="#6b6552" opacity="0.7">HEJAZ</text>
      </g>
      <g fill="none" stroke="#24382b" stroke-width="0.9" stroke-dasharray="2 2.8" opacity="0.55">
        <path d="M194 156 Q140 148 86 166"/>
        <path d="M194 156 Q150 196 120 224"/>
        <path d="M194 156 Q224 144 256 142"/>
        <path d="M194 156 Q176 140 158 128"/>
        <path d="M194 156 Q158 122 124 100"/>
        <path d="M194 156 Q160 92 118 60"/>
        <path d="M194 156 Q128 100 64 78"/>
      </g>
      <g fill="none" stroke="#24382b" opacity="0.6">
        <circle cx="194" cy="156" r="11" stroke-width="0.8" stroke-dasharray="2 3"/>
        <circle cx="194" cy="156" r="18" stroke-width="0.6"/>
      </g>
      <g transform="translate(304 176)" fill="none" stroke="#24382b" stroke-width="1.1" opacity="0.66" stroke-linecap="round">
        <path d="M0 16 L4.5 0 L9 16 M1.8 10.5 H7.2 M3.2 5.2 H5.8 M4.5 0 V-6 M4.5 -3.6 L9 -7"/>
      </g>
      <g transform="translate(328 54)" opacity="0.85">
        <circle r="13" fill="none" stroke="#24382b" stroke-width="0.7" opacity="0.55"/>
        <circle r="8.6" fill="none" stroke="#24382b" stroke-width="0.5" opacity="0.32"/>
        <path d="M0 -11.5 L2.3 -2.3 L11.5 0 L2.3 2.3 L0 11.5 L-2.3 2.3 L-11.5 0 L-2.3 -2.3 Z" fill="#24382b" opacity="0.6"/>
        <path d="M0 -11.5 L2.3 -2.3 L0 0 Z" fill="#f6efe0"/>
        <text x="0" y="-16" text-anchor="middle" font-family="Cinzel, serif" font-size="8" font-weight="700" fill="#24382b">N</text>
      </g>
      ${nodes}
    </svg>`;
  }

  function renderState() {
    const state = {
      provinces: M.clone(M.provinces),
      factions: M.clone(M.factions),
      selectedId: 'riyadh',
      tab: 'provinces',
      factionId: 'court',
      policies: new Set(),
      stability: app.stability,
      treasury: app.treasury,
    };
    const DIRECTIVES = M.directives;

    const selected = () => state.provinces.find((p) => p.id === state.selectedId) || state.provinces[0];
    const avg = (key) => Math.round(state.provinces.reduce((a, p) => a + p[key], 0) / state.provinces.length);
    const totalGarrison = () => state.provinces.reduce((a, p) => a + p.garrison, 0);

    function pendingSums() {
      const sums = { stability: 0, unrest: 0, treasury: 0, loyalty: 0 };
      for (const d of DIRECTIVES) {
        if (!state.policies.has(d.id)) continue;
        sums.stability += d.stability;
        sums.unrest += d.unrest;
        sums.treasury += d.treasury;
        sums.loyalty += d.loyalty || 0;
      }
      return sums;
    }

    const moneySigned = (v) => (!v ? '0.0M' : `${v > 0 ? '+' : '−'}$${Math.abs(v).toFixed(1)}M`);

    function fxLine(d) {
      let out = `Stability ${signed(d.stability)} · Unrest ${signed(d.unrest)} · ${moneySigned(d.treasury)}`;
      if (d.loyalty) out += ` · Loyalty ${signed(d.loyalty)}`;
      return out;
    }

    function shiftClass(value, goodWhenPositive) {
      if (!value) return '';
      const good = goodWhenPositive ? value > 0 : value < 0;
      return good ? 'good' : 'bad';
    }

    function html() {
      const sel = selected();
      const selSt = statusOf(sel.unrest);
      const count = state.policies.size;
      const sums = pendingSums();
      const unstable = avg('unrest');
      const plist = state.tab === 'provinces'
        ? state.provinces.map((p) => {
            const st = statusOf(p.unrest);
            const on = p.id === state.selectedId;
            return `<button class="prov-row${on ? ' is-active' : ''}" type="button" data-prov="${p.id}" aria-pressed="${on}">
              <span class="st-dot is-${st.key}" aria-hidden="true"></span>
              <span class="prov-nm">${esc(p.name)}</span>
              <span class="prov-bar" aria-hidden="true"><i style="width:${p.loyalty}%"></i></span>
              <span class="prov-pct">${p.loyalty}%</span>
            </button>`;
          }).join('')
        : state.factions.map((f) => {
            const on = f.id === state.factionId;
            return `<button class="fac-row${on ? ' is-active' : ''}" type="button" data-fac="${f.id}" aria-pressed="${on}">
              <span class="fac-top"><span class="fac-nm">${esc(f.name)}</span><span class="fac-pct">${f.support}%</span></span>
              <span class="fac-sub">${esc(f.leader)} · ${esc(f.stance)}</span>
            </button>`;
          }).join('');

      return `<div class="st-grid">
        <div class="st-list">
          <div class="army-tabs" role="tablist" aria-label="State lists">
            <button class="army-tab${state.tab === 'provinces' ? ' is-active' : ''}" type="button" id="stTabProvinces" role="tab" data-sttab="provinces" aria-selected="${state.tab === 'provinces'}" tabindex="${state.tab === 'provinces' ? 0 : -1}">Provinces</button>
            <button class="army-tab${state.tab === 'factions' ? ' is-active' : ''}" type="button" id="stTabFactions" role="tab" data-sttab="factions" aria-selected="${state.tab === 'factions'}" tabindex="${state.tab === 'factions' ? 0 : -1}">Factions</button>
          </div>
          <div class="a-list" role="tabpanel" aria-label="${state.tab === 'provinces' ? 'Provinces' : 'Factions'}">${plist}</div>
        </div>
        <div class="st-map-col">
          <div class="st-map">${stateMapSvg(state.provinces, state.selectedId)}</div>
          <div class="dossier" aria-live="polite">
            <div class="dossier-id">
              <div class="dossier-name"><span class="st-dot is-${selSt.key}" style="display:inline-block;margin-right:5px;vertical-align:1px" aria-hidden="true"></span>${esc(sel.name)}</div>
              <div class="dossier-gov">Gov. ${esc(sel.gov)}</div>
            </div>
            <div class="dossier-stats">
              <div class="dstat"><span>Loyalty</span><b>${sel.loyalty}%</b></div>
              <div class="dstat"><span>Unrest</span><b>${sel.unrest}%</b></div>
              <div class="dstat"><span>Garrison</span><b>${fmt(sel.garrison)}</b></div>
            </div>
          </div>
        </div>
        <div class="st-dir">
          <div class="dir-head"><span>Royal Directives</span><span class="dir-pending" id="dirPending"${count ? '' : ' hidden'}>Pending · ${count}</span></div>
          <div class="dir-list">
            ${DIRECTIVES.map((d) => {
              const on = state.policies.has(d.id);
              return `<button class="dir-row${on ? ' is-on' : ''}" type="button" data-dir="${d.id}" aria-pressed="${on}">
                <span class="dir-check" aria-hidden="true">${on ? '✓' : ''}</span>
                <span class="dir-txt"><span class="dir-nm">${esc(d.name)}</span><span class="dir-fx">${esc(fxLine(d))}</span></span>
              </button>`;
            }).join('')}
          </div>
          <div class="shift-box" aria-live="polite">
            <span class="shift-title">Projected Shift</span>
            <div class="shift-grid">
              <div class="shift-item"><span>Stability</span><b class="${shiftClass(sums.stability, true)}">${signed(sums.stability)}</b></div>
              <div class="shift-item"><span>Unrest</span><b class="${shiftClass(sums.unrest, false)}">${signed(sums.unrest)}</b></div>
              <div class="shift-item"><span>Treasury</span><b class="${shiftClass(sums.treasury, true)}">${signedMoney(sums.treasury)}</b></div>
            </div>
          </div>
          <button class="btn btn-ink dir-apply" id="applyBtn" type="button"${count ? '' : ' disabled'}>Enforce Directives</button>
        </div>
        <div class="st-foot">
          <button class="btn btn-line btn-sm" type="button" id="deployBtn">Deploy Guard</button>
          <button class="btn btn-line btn-sm" type="button" id="broadcastBtn">Broadcast Address</button>
          <span class="army-note">Guard $0.4M · Broadcast $0.2M</span>
          <span class="spacer"></span>
          <button class="btn btn-ink btn-sm" type="button" id="overviewBtn" aria-haspopup="dialog">Overview</button>
        </div>
      </div>`;
    }

    function openOverview(trigger) {
      const rows = state.provinces.map((p) => {
        const st = statusOf(p.unrest);
        return `<div class="tbl-row"><span>${esc(p.name)}</span><span class="soft">${esc(p.gov)}</span><span>${st.label}</span><span class="num">${p.loyalty}%</span></div>`;
      }).join('');
      const htmlStr = `
        <div class="modal-head">
          <div><div class="modal-kicker">Ministry of Interior · Bulletin 14/03</div><h2 class="modal-title" id="modalTitle">Internal Security Overview</h2></div>
          <button class="modal-x" type="button" data-close aria-label="Close overview">✕</button>
        </div>
        <div class="tiles">
          <div class="tile"><b>${state.provinces.length}</b><span>Provinces</span></div>
          <div class="tile"><b>${avg('loyalty')}%</b><span>Avg Loyalty</span></div>
          <div class="tile"><b>${avg('unrest')}%</b><span>Avg Unrest</span></div>
          <div class="tile"><b>${fmt(totalGarrison())}</b><span>Total Garrison</span></div>
        </div>
        <div class="tbl tbl-ov">
          <div class="tbl-head"><span>Province</span><span>Governor</span><span>Status</span><span class="num">Loyalty</span></div>
          ${rows}
        </div>
        <div class="modal-foot">
          <span class="modal-note">Average across all eight provinces · reviewed at dawn.</span>
          <button class="btn btn-ink btn-sm" type="button" id="ovDone">Return to Control</button>
        </div>`;
      openModal(htmlStr, { returnFocus: trigger });
      const done = $('#ovDone', modalSheet);
      if (done) done.addEventListener('click', () => closeModal(() => toast('Returned to State Control')));
      const x = $('.modal-x', modalSheet);
      if (x) x.addEventListener('click', () => toast('Overview closed'));
    }

    function paint(focusSel) {
      view.innerHTML = html();
      updateHud();
      // roster rows are rendered dynamically; bind fresh
      bind(view, '[data-sttab]', 'click', (e) => {
        const tab = e.currentTarget.dataset.sttab;
        if (state.tab === tab) return;
        state.tab = tab;
        paint(tab === 'provinces' ? '#stTabProvinces' : '#stTabFactions');
      });
      bind(view, '[data-sttab]', 'keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = state.tab === 'provinces' ? 'factions' : 'provinces';
        state.tab = next;
        paint(next === 'provinces' ? '#stTabProvinces' : '#stTabFactions');
      });
      bind(view, '.fac-row', 'click', (e) => {
        const f = state.factions.find((x) => x.id === e.currentTarget.dataset.fac);
        if (!f) return;
        state.factionId = f.id;
        paint(`.fac-row[data-fac="${f.id}"]`);
        toast(`${f.name} · ${f.stance} · ${f.support}% support`);
      });
      bind(view, '.dir-row', 'click', (e) => {
        const id = e.currentTarget.dataset.dir;
        if (state.policies.has(id)) state.policies.delete(id); else state.policies.add(id);
        paint(`.dir-row[data-dir="${id}"]`);
      });

      const selectProvince = (id, opts = {}) => {
        const p = state.provinces.find((x) => x.id === id);
        if (!p) return;
        state.selectedId = id;
        paint(opts.focus || `.prov-row[data-prov="${id}"]`);
        if (opts.toast) toast(`${p.name} selected · ${p.loyalty}% loyalty`);
      };
      bind(view, '.prov-row', 'click', (e) => selectProvince(e.currentTarget.dataset.prov, { toast: true }));
      bind(view, '.st-pin', 'click', (e) => selectProvince(e.currentTarget.dataset.prov, { toast: true, focus: `.st-pin[data-prov="${e.currentTarget.dataset.prov}"]` }));
      bind(view, '.st-pin', 'keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectProvince(e.currentTarget.dataset.prov, { toast: true, focus: `.st-pin[data-prov="${e.currentTarget.dataset.prov}"]` });
        }
      });

      const applyBtn = $('#applyBtn', view);
      applyBtn.addEventListener('click', () => {
        if (!state.policies.size) return;
        const sums = pendingSums();
        if (state.treasury + sums.treasury < 0) {
          toast('Treasury cannot cover these directives');
          return;
        }
        const n = state.policies.size;
        state.stability = clamp(state.stability + sums.stability, 0, 100);
        state.treasury = Math.max(0, roundMoney(state.treasury + sums.treasury));
        for (const p of state.provinces) {
          p.unrest = clamp(p.unrest + sums.unrest, 0, 100);
          p.loyalty = clamp(p.loyalty + sums.loyalty, 0, 100);
        }
        state.policies.clear();
        app.stability = state.stability;
        app.treasury = state.treasury;
        app.unrest = avg('unrest');
        paint();
        toast(`${n} directive${n > 1 ? 's' : ''} enforced · Stability ${state.stability}%`);
      });

      $('#deployBtn', view).addEventListener('click', () => {
        const p = selected();
        if (state.treasury < 0.4) { toast('Treasury insufficient for deployment'); return; }
        state.treasury = Math.max(0, roundMoney(state.treasury - 0.4));
        p.garrison += 500;
        p.loyalty = clamp(p.loyalty + 1, 0, 100);
        p.unrest = clamp(p.unrest - 2, 0, 100);
        app.treasury = state.treasury;
        app.unrest = avg('unrest');
        paint('#deployBtn');
        toast(`500 guards deployed to ${p.name}`);
      });

      $('#broadcastBtn', view).addEventListener('click', () => {
        if (state.treasury < 0.2) { toast('Treasury insufficient for broadcast'); return; }
        state.treasury = Math.max(0, roundMoney(state.treasury - 0.2));
        state.stability = clamp(state.stability + 2, 0, 100);
        for (const p of state.provinces) p.unrest = clamp(p.unrest - 1, 0, 100);
        app.stability = state.stability;
        app.treasury = state.treasury;
        app.unrest = avg('unrest');
        paint('#broadcastBtn');
        toast(`Royal address broadcast · Stability ${state.stability}%`);
      });

      $('#overviewBtn', view).addEventListener('click', (e) => openOverview(e.currentTarget));

      if (focusSel) {
        const el = $(focusSel, view);
        if (el) { try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } }
      }
    }

    paint();
  }

  /* ================= Rail + router ================= */
  const renderers = {
    home: renderHome,
    welcome: renderWelcome,
    map: renderMap,
    companies: renderCompanies,
    chat: renderChat,
    cities: renderCities,
    army: renderArmy,
    state: renderState,
  };
  const SCREEN_IDS = M.screens.map((s) => s.id);

  function initRail() {
    const rail = $('#rail');
    rail.innerHTML = M.screens.map((s) => `<button class="rail-btn" type="button" data-go="${s.id}" aria-label="${esc(s.label)} file"><b>${s.num}</b><span>${esc(s.label)}</span></button>`).join('');
    rail.addEventListener('click', (e) => {
      const btn = e.target.closest('.rail-btn');
      if (btn) go(btn.dataset.go);
    });
  }

  function hashScreen() {
    const raw = location.hash.replace(/^#\/?/, '').split('?')[0];
    return renderers[raw] ? raw : null;
  }

  function show(id) {
    if (modalOpen) closeModal();
    if (!renderers[id]) id = 'home';
    app.screen = id;
    $$('#rail .rail-btn').forEach((b) => {
      const on = b.dataset.go === id;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    const meta = M.screens.find((s) => s.id === id) || M.screens[0];
    $('#fileNo').textContent = meta.num;
    $('#fileTitle').textContent = meta.label;
    document.title = `Malines — Concept A · ${meta.label}`;
    renderers[id]();
    updateHud();
  }

  function go(id, opts = {}) {
    if (!renderers[id]) id = 'home';
    const target = `#/${id}`;
    if (location.hash === target) {
      show(id);
    } else if (opts.replace) {
      history.replaceState(null, '', location.pathname + location.search + target);
      show(id);
    } else {
      location.hash = target;
    }
  }

  window.addEventListener('hashchange', () => {
    const id = hashScreen() || 'home';
    if (id !== app.screen) show(id);
  });

  initRail();
  const initial = hashScreen() || (SCREEN_IDS.includes(params.get('screen')) ? params.get('screen') : 'home');
  go(initial, { replace: true });

  const toastParam = params.get('toast');
  if (toastParam) {
    if (body.classList.contains('instant')) toast(toastParam);
    else setTimeout(() => toast(toastParam), 180);
  }
})();
