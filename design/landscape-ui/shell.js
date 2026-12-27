/* =========================================================
   Malines — Unified interactive shell
   Adds the command menu, cross-screen navigation, settings,
   quit dialog, trade-offer dialog and a small shared save.
   Works on every approved screen without changing its logic.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const scriptEl = document.currentScript;
  const ROOT = new URL('.', scriptEl ? scriptEl.src : location.href);
  const params = new URLSearchParams(location.search);
  const KEY = 'malines.play.v1';
  const ACCOUNTS_KEY = 'malines.accounts.v1';

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));

  const HUB_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.2" height="6.2" rx="1.4"/><rect x="13.8" y="4" width="6.2" height="6.2" rx="1.4"/><rect x="4" y="13.8" width="6.2" height="6.2" rx="1.4"/><rect x="13.8" y="13.8" width="6.2" height="6.2" rx="1.4"/></svg>';
  const X_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  const SCREENS = [
    {
      id: 'home', path: 'index.html', num: '01',
      kicker: 'Title Screen', title: 'Home',
      desc: 'New campaign, continue or settings',
      icon: '<path d="M4 11l8-6 8 6v8H4z"/><path d="M9.5 19v-5h5v5"/>',
    },
    {
      id: 'welcome', path: 'welcome.html', num: '02',
      kicker: 'Royal Account', title: 'Welcome',
      desc: 'Create an account or log in',
      icon: '<circle cx="10" cy="8" r="3"/><path d="M4.5 19c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><path d="M18 8v5M15.5 10.5h5"/>',
    },
    {
      id: 'map', path: 'mapview/', num: '03',
      kicker: 'Kingdom of Saudi Arabia', title: 'World Map',
      desc: 'Provinces, cities and royal decisions',
      icon: '<path d="M3.5 6.5l6-2.5 5 2.5 6-2.5v13l-6 2.5-5-2.5-6 2.5z"/><path d="M9.5 4v13M14.5 6.5v13"/>',
    },
    {
      id: 'companies', path: 'companies/', num: '04',
      kicker: 'Ministry of Commerce', title: 'Companies',
      desc: 'State portfolio and new enterprises',
      icon: '<path d="M4 20V8l6-4v16M10 20V4h8v16M3 20h18"/><path d="M13 8h2M13 12h2M13 16h2M6.5 10h1M6.5 14h1"/>',
    },
    {
      id: 'chat', path: 'chat/', num: '05',
      kicker: 'Player Communications', title: 'Chat',
      desc: 'Diplomacy, trade offers and dispatches',
      icon: '<path d="M4 5.5h16v10.5H9l-5 3.5V5.5z"/><path d="M8 10h8M8 12.5h5"/>',
    },
    {
      id: 'cities', path: 'cities/', num: '06',
      kicker: 'City Administration', title: 'Riyadh',
      desc: 'Districts, budgets and citizens',
      icon: '<path d="M4 20V10h5v10M9 20V4h6v16M15 20V8h5v12M3 20h18"/><path d="M11.5 8h1M11.5 12h1M11.5 16h1M6 13h1M17 11h1M17 15h1"/>',
    },
    {
      id: 'army', path: 'army/', num: '07',
      kicker: 'Ministry of Defence', title: 'Army',
      desc: 'Field command, roster and readiness',
      icon: '<path d="M12 3l7 3v6c0 4.4-3 7.5-7 9-4-1.5-7-4.6-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
    },
    {
      id: 'state', path: 'state/', num: '08',
      kicker: 'Ministry of Interior', title: 'State',
      desc: 'Provinces, factions and directives',
      icon: '<path d="M4 9l4-4 4 3 4-3 4 4-2 2v8H6v-8z"/><path d="M9.5 19v-5h5v5"/>',
    },
  ];

  function defaultCity() {
    return { name: 'Riyadh', districts: {} };
  }

  function defaultState() {
    return { stability: 68, selectedId: 'riyadh', factionId: 'court', tab: 'provinces', policies: [], provinces: {} };
  }

  function defaultArmy() {
    return { muted: null, selected: null, tab: null };
  }

  function defaultChat() {
    return { active: null, sent: {} };
  }

  function defaultStore() {
    return {
      started: false,
      profile: { created: false, signedIn: false, name: 'King Saud', email: '', id: '', createdAt: '' },
      visited: [],
      last: null,
      claimed: [],
      treasury: 48.2,
      companies: [],
      companyEdits: {},
      city: defaultCity(),
      army: defaultArmy(),
      state: defaultState(),
      chat: defaultChat(),
      decisions: [],
      speed: 1,
      soundOn: true,
    };
  }

  function normalizeStore(raw) {
    const base = defaultStore();
    const s = Object.assign(base, raw && typeof raw === 'object' ? raw : {});
    s.profile = Object.assign({ created: false, signedIn: false, name: 'King Saud', email: '', id: '', createdAt: '' }, s.profile || {});
    if (typeof s.profile.signedIn !== 'boolean') s.profile.signedIn = !!s.profile.id;
    if (!Array.isArray(s.visited)) s.visited = [];
    if (!Array.isArray(s.claimed)) s.claimed = [];
    if (!Array.isArray(s.companies)) s.companies = [];
    if (!Array.isArray(s.decisions)) s.decisions = [];
    if (!s.companyEdits || typeof s.companyEdits !== 'object' || Array.isArray(s.companyEdits)) s.companyEdits = {};
    if (typeof s.treasury !== 'number' || !Number.isFinite(s.treasury)) s.treasury = 48.2;
    if (!s.city || typeof s.city !== 'object') s.city = defaultCity();
    if (!s.city.districts || typeof s.city.districts !== 'object') s.city.districts = {};
    if (!s.city.name) s.city.name = 'Riyadh';
    if (!s.army || typeof s.army !== 'object') s.army = defaultArmy();
    if (s.army.muted != null && !Array.isArray(s.army.muted)) s.army.muted = null;
    if (!s.state || typeof s.state !== 'object') s.state = defaultState();
    if (!s.state.provinces || typeof s.state.provinces !== 'object') s.state.provinces = {};
    if (!Number.isFinite(s.state.stability)) s.state.stability = 68;
    if (!s.state.selectedId) s.state.selectedId = 'riyadh';
    if (!s.state.factionId) s.state.factionId = 'court';
    if (s.state.tab !== 'factions') s.state.tab = 'provinces';
    if (!Array.isArray(s.state.policies)) s.state.policies = [];
    if (!s.chat || typeof s.chat !== 'object') s.chat = defaultChat();
    if (!s.chat.sent || typeof s.chat.sent !== 'object' || Array.isArray(s.chat.sent)) s.chat.sent = {};
    if (!Number.isFinite(s.speed)) s.speed = 1;
    if (typeof s.soundOn !== 'boolean') s.soundOn = true;
    return s;
  }

  let store = defaultStore();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) store = normalizeStore(JSON.parse(raw));
  } catch (_) { /* storage unavailable */ }

  function resetCampaignData() {
    const fresh = defaultStore();
    store.started = false;
    store.profile = Object.assign({}, fresh.profile);
    store.claimed = fresh.claimed;
    store.treasury = fresh.treasury;
    store.companies = fresh.companies;
    store.companyEdits = fresh.companyEdits;
    store.city = fresh.city;
    store.army = fresh.army;
    store.state = fresh.state;
    store.chat = fresh.chat;
    store.decisions = fresh.decisions;
    store.speed = fresh.speed;
    store.soundOn = fresh.soundOn;
    store.last = null;
  }

  function saveStore() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (_) { /* noop */ }
  }

  function detectScreen() {
    const p = location.pathname;
    if (/welcome\.html$/i.test(p)) return 'welcome';
    if (/\/mapview(\/index\.html)?\/?$/i.test(p)) return 'map';
    if (/\/companies(\/index\.html)?\/?$/i.test(p)) return 'companies';
    if (/\/chat(\/index\.html)?\/?$/i.test(p)) return 'chat';
    if (/\/cities(\/index\.html)?\/?$/i.test(p)) return 'cities';
    if (/\/army(\/index\.html)?\/?$/i.test(p)) return 'army';
    if (/\/state(\/index\.html)?\/?$/i.test(p) || /\/state\.html$/i.test(p)) return 'state';
    return 'home';
  }

  const current = detectScreen();

  function buildUrl(id, opts = {}) {
    const s = SCREENS.find((x) => x.id === id) || SCREENS[0];
    const url = new URL(s.path, ROOT);
    if (params.get('plain') === '1') url.searchParams.set('plain', '1');
    if (params.get('instant') === '1') url.searchParams.set('instant', '1');
    if (opts.toast) url.searchParams.set('toast', opts.toast);
    if (opts.query) {
      Object.keys(opts.query).forEach((k) => {
        if (opts.query[k] != null) url.searchParams.set(k, opts.query[k]);
      });
    }
    return url.href;
  }

  function go(id, opts = {}) {
    location.href = buildUrl(id, opts);
  }

  function toast(msg) {
    const el = $('#toast');
    if (!el || !msg) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2300);
  }

  /* ================= Shared save actions ================= */

  function newGame() {
    resetCampaignData();
    saveStore();
    go('welcome', { toast: 'New campaign · Create your account' });
  }

  /* ================= Local simulated accounts ================= */

  function hashSecret(value) {
    const text = String(value);
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ code, 0x01000193);
      h2 = Math.imul(h2 ^ (code + i * 17), 0x85ebca6b);
    }
    return `${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`;
  }

  function publicAccount(account) {
    return {
      id: account.id,
      name: account.name,
      email: account.email,
      createdAt: account.createdAt,
      lastLogin: account.lastLogin,
    };
  }

  function loadAccounts() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        return list.filter((a) => a && typeof a === 'object' && a.email && a.pass && a.name);
      }
    } catch (_) { /* storage unavailable */ }
    return [];
  }

  function saveAccounts(list) {
    try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list)); } catch (_) { /* noop */ }
  }

  function validEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email);
  }

  function listAccounts() {
    return loadAccounts().map(publicAccount);
  }

  function signUp(data) {
    const name = String((data && data.name) || '').trim().replace(/\s+/g, ' ');
    const email = String((data && data.email) || '').trim().toLowerCase();
    const password = String((data && data.password) || '');
    if (name.length < 2) {
      return { ok: false, field: 'name', error: 'Enter your full name (at least 2 characters).' };
    }
    if (!validEmail(email)) {
      return { ok: false, field: 'email', error: 'Enter a valid email address.' };
    }
    if (password.length < 6) {
      return { ok: false, field: 'password', error: 'Password must be at least 6 characters.' };
    }
    const accounts = loadAccounts();
    if (accounts.some((a) => a.email === email)) {
      return { ok: false, field: 'email', error: 'A royal account already exists for this email.' };
    }
    const now = new Date().toISOString();
    const account = {
      id: `acc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      name,
      email,
      pass: hashSecret(`${email}:${password}`),
      createdAt: now,
      lastLogin: now,
    };
    accounts.push(account);
    saveAccounts(accounts);
    store.profile = {
      created: true,
      signedIn: true,
      name: account.name,
      email: account.email,
      id: account.id,
      createdAt: account.createdAt,
    };
    store.started = true;
    saveStore();
    return { ok: true, account: publicAccount(account) };
  }

  function signIn(data) {
    const email = String((data && data.email) || '').trim().toLowerCase();
    const password = String((data && data.password) || '');
    if (!validEmail(email)) {
      return { ok: false, field: 'email', error: 'Enter a valid email address.' };
    }
    if (!password) {
      return { ok: false, field: 'password', error: 'Enter your password.' };
    }
    const accounts = loadAccounts();
    const account = accounts.find((a) => a.email === email);
    if (!account) {
      return { ok: false, field: 'email', error: 'No royal account found for this email. Create one first.' };
    }
    if (account.pass !== hashSecret(`${email}:${password}`)) {
      return { ok: false, field: 'password', error: 'Incorrect password. Try again.' };
    }
    const now = new Date().toISOString();
    account.lastLogin = now;
    saveAccounts(accounts);
    store.profile = {
      created: true,
      signedIn: true,
      name: account.name,
      email: account.email,
      id: account.id,
      createdAt: account.createdAt,
    };
    store.started = true;
    saveStore();
    return { ok: true, account: publicAccount(account) };
  }

  function signOut() {
    store.profile = { created: false, signedIn: false, name: 'King Saud', email: '', id: '', createdAt: '' };
    saveStore();
    return { ok: true };
  }

  function startAccount(kind, credentials) {
    if (credentials && typeof credentials === 'object') {
      return kind === 'login' ? signIn(credentials) : signUp(credentials);
    }
    go('welcome', { query: { auth: kind === 'login' ? 'login' : 'create' } });
    return { ok: false, opened: true };
  }

  function resume() {
    if (!store.started) {
      toast('No saved game yet · Start a New Game');
      return false;
    }
    go('map', { toast: 'Campaign restored · 14 March 1958' });
    return true;
  }

  function refreshHome() {
    if (current !== 'home') return;
    const meta = $('.menu-item[data-action="continue"] .meta');
    if (meta) meta.textContent = store.started ? 'Campaign · 14 Mar 1958' : 'No save found';
  }

  /* ================= Overlay helpers ================= */

  let hubEl = null;
  let modalEl = null;
  let modalLastFocus = null;
  let hubLastFocus = null;

  function focusables(root) {
    return $$('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', root)
      .filter((el) => el.getClientRects().length > 0 && !el.hasAttribute('hidden'));
  }

  function trapFocus(root, e) {
    if (e.key !== 'Tab') return;
    const list = focusables(root);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) {
      e.preventDefault();
      first.focus();
    }
  }

  function restoreFocus(el) {
    if (el && el.isConnected) {
      try { el.focus({ preventScroll: true }); } catch (_) { /* noop */ }
    }
  }

  function screenRoot() {
    return $('#screen') || document.body;
  }

  /* ================= Hub trigger ================= */

  function mountTrigger() {
    let btn = null;
    const utils = $('.home-utils');
    if (utils) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'util-btn mln-hub-trigger';
      btn.setAttribute('aria-label', 'Open command menu');
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.setAttribute('aria-expanded', 'false');
      btn.title = 'All screens · Command menu';
      btn.innerHTML = HUB_ICON;
      utils.insertBefore(btn, utils.firstChild);
    } else {
      const right = $('.hud-right');
      if (right) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'round-btn glass mln-hub-trigger';
        btn.setAttribute('aria-label', 'Open command menu');
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.setAttribute('aria-expanded', 'false');
        btn.title = 'All screens · Command menu';
        btn.innerHTML = HUB_ICON;
        const full = $('#fullBtn');
        if (full && full.parentElement === right) right.insertBefore(btn, full);
        else right.appendChild(btn);
      }
    }
    if (btn) btn.addEventListener('click', openHub);
  }

  /* ================= Command menu ================= */

  function mountHub() {
    hubEl = document.createElement('div');
    hubEl.id = 'mlnHub';
    hubEl.className = 'mln-overlay mln-hub';
    hubEl.hidden = true;
    hubEl.innerHTML = `
      <div class="mln-hub-sheet" role="dialog" aria-modal="true" aria-labelledby="mlnHubTitle">
        <div class="mln-hub-top">
          <div>
            <div class="mln-kicker">Kingdom of Saudi Arabia <i></i> 14 March 1958</div>
            <h2 class="mln-hub-title" id="mlnHubTitle">Command Menu</h2>
          </div>
          <button class="mln-close" type="button" data-mln-close aria-label="Close command menu" title="Close">${X_ICON}</button>
        </div>
        <p class="mln-hub-sub">Move between the Crown’s ministries, cities and field commands.</p>
        <nav class="mln-hub-grid" aria-label="All screens">
          ${SCREENS.map((s) => {
            const cur = s.id === current;
            return `
              <button class="mln-scr-card${cur ? ' is-current' : ''}" type="button" data-mln-go="${s.id}"${cur ? ' aria-current="page"' : ''}>
                <span class="mln-scr-top">
                  <span class="mln-scr-ico"><svg viewBox="0 0 24 24" aria-hidden="true">${s.icon}</svg></span>
                  <span class="mln-scr-num${cur ? ' is-badge' : ''}">${cur ? 'Current' : s.num}</span>
                </span>
                <span class="mln-scr-kicker">${esc(s.kicker)}</span>
                <span class="mln-scr-title">${esc(s.title)}</span>
                <span class="mln-scr-desc">${esc(s.desc)}</span>
              </button>`;
          }).join('')}
        </nav>
        <div class="mln-hub-foot">
          <span><kbd>Esc</kbd> to close</span>
          <span class="mln-hub-foot-right">
            <button class="mln-hub-tool" type="button" id="mlnHubSettings">Settings</button>
            <span class="mln-foot-brand">Malines <i></i> Prototype 0.1.0</span>
          </span>
        </div>
      </div>`;
    screenRoot().appendChild(hubEl);

    hubEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-mln-close]')) {
        closeHub();
        return;
      }
      if (e.target.closest('#mlnHubSettings')) {
        closeHub();
        openSettings();
        return;
      }
      const card = e.target.closest('[data-mln-go]');
      if (!card) return;
      const id = card.dataset.mlnGo;
      if (id === current) {
        closeHub();
      } else {
        go(id);
      }
    });
  }

  function setTriggerExpanded(on) {
    const trigger = $('.mln-hub-trigger');
    if (trigger) trigger.setAttribute('aria-expanded', String(on));
  }

  function openHub() {
    if (!hubEl) return;
    closeModal();
    hubLastFocus = document.activeElement;
    hubEl.hidden = false;
    setTriggerExpanded(true);
    const target = $('.is-current', hubEl) || $('button', hubEl);
    setTimeout(() => {
      try { target.focus({ preventScroll: true }); } catch (_) { /* noop */ }
    }, 30);
  }

  function closeHub() {
    if (!hubEl || hubEl.hidden) return;
    hubEl.hidden = true;
    setTriggerExpanded(false);
    restoreFocus(hubLastFocus);
    hubLastFocus = null;
  }

  /* ================= Modal helper ================= */

  function openModal(innerHtml) {
    closeModal();
    if (hubEl && !hubEl.hidden) {
      hubEl.hidden = true;
      setTriggerExpanded(false);
    }
    modalLastFocus = document.activeElement;
    modalEl = document.createElement('div');
    modalEl.className = 'mln-overlay mln-layer';
    modalEl.innerHTML = `<div class="mln-scrim" data-mln-close></div>${innerHtml}`;
    screenRoot().appendChild(modalEl);
    modalEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-mln-close]')) closeModal();
    });
    const focusTarget = modalEl.querySelector('[data-autofocus]') || modalEl.querySelector('button');
    if (focusTarget) {
      setTimeout(() => {
        try { focusTarget.focus({ preventScroll: true }); } catch (_) { /* noop */ }
      }, 25);
    }
    return modalEl;
  }

  function closeModal() {
    if (!modalEl) return;
    const prev = modalLastFocus;
    modalEl.remove();
    modalEl = null;
    modalLastFocus = null;
    restoreFocus(prev);
  }

  /* ================= Settings ================= */

  function soundLabel() {
    const sb = $('#soundBtn');
    const on = sb ? !sb.classList.contains('muted') : store.soundOn !== false;
    return on ? 'Sound on' : 'Sound off';
  }

  function fullLabel() {
    return (document.body.classList.contains('full') || !!document.fullscreenElement) ? 'Exit fullscreen' : 'Enter fullscreen';
  }

  function openSettings() {
    const wrap = openModal(`
      <div class="mln-modal" role="dialog" aria-modal="true" aria-labelledby="mlnSetTitle">
        <div class="mln-modal-head">
          <div>
            <div class="mln-kicker">Preferences</div>
            <h2 class="mln-modal-title" id="mlnSetTitle">Settings</h2>
          </div>
          <button class="mln-close" type="button" data-mln-close aria-label="Close settings" title="Close">${X_ICON}</button>
        </div>
        <div class="mln-set-list">
          <div class="mln-set-row">
            <div><div class="mln-set-name">Sound</div><div class="mln-set-desc">Background music and interface alerts</div></div>
            <button class="mln-pill-btn" type="button" id="mlnSetSound">${soundLabel()}</button>
          </div>
          <div class="mln-set-row">
            <div><div class="mln-set-name">Display</div><div class="mln-set-desc">Fill the screen with the device view</div></div>
            <button class="mln-pill-btn" type="button" id="mlnSetFull">${fullLabel()}</button>
          </div>
          ${store.profile && store.profile.signedIn ? `
          <div class="mln-set-row">
            <div><div class="mln-set-name">${esc(store.profile.name)}</div><div class="mln-set-desc">${esc(store.profile.email)} · Royal account</div></div>
            <button class="mln-pill-btn" type="button" id="mlnSetSignOut">Log Out</button>
          </div>` : `
          <div class="mln-set-row">
            <div><div class="mln-set-name">Royal Account</div><div class="mln-set-desc">No active account on this device</div></div>
            <button class="mln-pill-btn" type="button" id="mlnSetAccount">Sign In</button>
          </div>`}
          <div class="mln-set-row">
            <div><div class="mln-set-name">Campaign</div><div class="mln-set-desc">Begin again from the account screen</div></div>
            <button class="mln-pill-btn" type="button" id="mlnSetRestart">New Campaign</button>
          </div>
        </div>
        <div class="mln-modal-foot">Preferences are stored in this browser.</div>
      </div>`);

    const soundBtn = $('#mlnSetSound', wrap);
    const fullBtn = $('#mlnSetFull', wrap);
    const restartBtn = $('#mlnSetRestart', wrap);
    const signOutBtn = $('#mlnSetSignOut', wrap);
    const accountBtn = $('#mlnSetAccount', wrap);

    soundBtn.addEventListener('click', () => {
      const sb = $('#soundBtn');
      if (sb) {
        sb.click();
        store.soundOn = !sb.classList.contains('muted');
      } else {
        store.soundOn = store.soundOn === false;
        toast(store.soundOn ? 'Sound on' : 'Sound muted');
        applyMusicState();
      }
      saveStore();
      soundBtn.textContent = soundLabel();
    });

    fullBtn.addEventListener('click', () => {
      const fb = $('#fullBtn');
      if (fb) fb.click();
      setTimeout(() => {
        if (modalEl === wrap) fullBtn.textContent = fullLabel();
      }, 160);
    });

    if (signOutBtn) {
      signOutBtn.addEventListener('click', () => {
        closeModal();
        signOut();
        go('welcome', { query: { auth: 'login' }, toast: 'Signed out · Royal account stays on this device' });
      });
    }

    if (accountBtn) {
      accountBtn.addEventListener('click', () => {
        closeModal();
        go('welcome', { query: { auth: 'login' } });
      });
    }

    restartBtn.addEventListener('click', () => {
      closeModal();
      resetCampaignData();
      saveStore();
      go('welcome', { toast: 'New campaign · Create your account' });
    });
  }

  /* ================= Quit ================= */

  function confirmQuit() {
    const wrap = openModal(`
      <div class="mln-modal" role="dialog" aria-modal="true" aria-labelledby="mlnQuitTitle">
        <div class="mln-modal-head">
          <div>
            <div class="mln-kicker">Leave Campaign</div>
            <h2 class="mln-modal-title" id="mlnQuitTitle">Quit Malines?</h2>
          </div>
          <button class="mln-close" type="button" data-mln-close aria-label="Close quit dialog" title="Close">${X_ICON}</button>
        </div>
        <p class="mln-modal-copy">Your campaign stays saved in this browser. You can return at any time with Continue.</p>
        <div class="mln-actions">
          <button class="mln-pill-btn" type="button" data-mln-close>Stay</button>
          <button class="mln-pill-btn is-primary" type="button" id="mlnQuitConfirm" data-autofocus>Save &amp; Return to Title</button>
        </div>
      </div>`);

    $('#mlnQuitConfirm', wrap).addEventListener('click', () => {
      const wasHome = current === 'home';
      closeModal();
      if (wasHome) toast('Campaign saved · Return any time');
      else go('home', { toast: 'Campaign saved · Return any time' });
    });
  }

  /* ================= Trade offer ================= */

  function tradeOffer(name, onSend) {
    const offers = [
      { id: 'oil', label: 'Oil shipment', detail: '1.2M / quarter · 2 quarters' },
      { id: 'grain', label: 'Grain shipment', detail: '0.7M / quarter · 1 quarter' },
      { id: 'transit', label: 'Railway tariff', detail: 'Shared access · 1.2M contribution' },
      { id: 'arms', label: 'Arms shipment', detail: '0.9M · immediate delivery' },
    ];
    let chosen = null;

    const wrap = openModal(`
      <div class="mln-modal mln-modal-trade" role="dialog" aria-modal="true" aria-labelledby="mlnTradeTitle">
        <div class="mln-modal-head">
          <div>
            <div class="mln-kicker">Diplomatic Dispatch</div>
            <h2 class="mln-modal-title" id="mlnTradeTitle">Trade Offer · ${esc(name)}</h2>
          </div>
          <button class="mln-close" type="button" data-mln-close aria-label="Close trade offer" title="Close">${X_ICON}</button>
        </div>
        <p class="mln-modal-copy">Choose the terms to propose. A copy of the offer is placed in the conversation.</p>
        <div class="mln-offer-list" role="radiogroup" aria-label="Offer terms">
          ${offers.map((o) => `
            <button class="mln-offer-opt" type="button" role="radio" aria-checked="false" data-offer="${o.id}">
              <span class="mln-offer-name">${esc(o.label)}</span>
              <span class="mln-offer-detail">${esc(o.detail)}</span>
            </button>`).join('')}
        </div>
        <div class="mln-actions">
          <button class="mln-pill-btn" type="button" data-mln-close>Cancel</button>
          <button class="mln-pill-btn is-primary" type="button" id="mlnOfferSend" disabled>Send Offer</button>
        </div>
      </div>`);

    const sendBtn = $('#mlnOfferSend', wrap);
    wrap.addEventListener('click', (e) => {
      const opt = e.target.closest('.mln-offer-opt');
      if (!opt) return;
      chosen = offers.find((o) => o.id === opt.dataset.offer) || null;
      $$('.mln-offer-opt', wrap).forEach((b) => {
        const on = b === opt;
        b.classList.toggle('is-selected', on);
        b.setAttribute('aria-checked', String(on));
      });
      sendBtn.disabled = !chosen;
    });

    sendBtn.addEventListener('click', () => {
      if (!chosen) return;
      const text = `${chosen.label} — ${chosen.detail}`;
      closeModal();
      onSend(text);
    });
  }

  /* ================= Company dossier ================= */

  function companySheet(info, opts = {}) {
    const cost = typeof opts.cost === 'number' ? opts.cost : 3.0;
    const canInvest = typeof opts.onInvest === 'function';
    const fullyExpanded = Number(info.meter) >= 100;
    const treasury = Number(store.treasury) || 0;
    const affordable = treasury + 0.0001 >= cost;
    const meter = Math.max(0, Math.min(100, Number(info.meter) || 0));
    const investDisabled = !canInvest || fullyExpanded || !affordable;
    const investLabel = fullyExpanded
      ? 'Fully expanded'
      : !affordable
        ? 'Treasury insufficient'
        : `Invest ${cost.toFixed(1)}M · Expand`;

    const wrap = openModal(`
      <div class="mln-modal mln-modal-company" role="dialog" aria-modal="true" aria-labelledby="mlnCompanyTitle">
        <div class="mln-modal-head">
          <div>
            <div class="mln-kicker">State Portfolio</div>
            <h2 class="mln-modal-title" id="mlnCompanyTitle">${esc(info.name || 'Company')}</h2>
          </div>
          <button class="mln-close" type="button" data-mln-close aria-label="Close company dossier" title="Close">${X_ICON}</button>
        </div>
        <div class="mln-co-sub">${esc(info.meta || '')}</div>
        <p class="mln-modal-copy">${esc(info.note || 'A state enterprise returning revenue to the national treasury each quarter.')}</p>
        <div class="mln-co-grid">
          <div class="mln-co-cell"><span>Annual revenue</span><b>${esc(info.revenueLabel || '—')}</b></div>
          <div class="mln-co-cell"><span>Sector</span><b>${esc(info.sector || '—')}</b></div>
          <div class="mln-co-cell"><span>Scale</span><b>${esc(info.scale || '—')}</b></div>
          <div class="mln-co-cell"><span>Status</span><b>${esc(info.status || 'Operating')}</b></div>
        </div>
        <div class="mln-co-meter" aria-label="Output capacity ${meter}%">
          <div class="mln-co-meter-top"><span>Output capacity</span><b>${meter}%</b></div>
          <div class="mln-co-meter-track"><i style="width:${meter}%"></i></div>
        </div>
        <div class="mln-actions">
          <button class="mln-pill-btn" type="button" data-mln-close>Close</button>
          <button class="mln-pill-btn is-primary" type="button" id="mlnCoInvest"${investDisabled ? ' disabled' : ''}>${esc(investLabel)}</button>
        </div>
        <div class="mln-modal-foot">Treasury available: ${treasury.toFixed(1)}M</div>
      </div>`);

    const investBtn = $('#mlnCoInvest', wrap);
    if (investBtn && canInvest && !investDisabled) {
      investBtn.addEventListener('click', () => {
        const result = opts.onInvest();
        if (result !== false) closeModal();
      });
    }
  }

  /* ================= Global keys ================= */

  document.addEventListener('keydown', (e) => {
    if (modalEl) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
        return;
      }
      trapFocus(modalEl, e);
      return;
    }
    if (hubEl && !hubEl.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeHub();
        return;
      }
      trapFocus(hubEl, e);
    }
  }, true);

  /* ================= HUD resource shortcuts (all screens) ================= */

  const CHIP_TARGETS = {
    Treasury: ['companies', 'Companies'],
    'National treasury': ['companies', 'Companies'],
    'Companies founded': ['companies', 'Companies'],
    Manpower: ['army', 'Army Command'],
    'Active troops': ['army', 'Army Command'],
    'Army readiness': ['army', 'Army Command'],
    Stability: ['state', 'State Control'],
    Legitimacy: ['state', 'State Control'],
    'National stability': ['state', 'State Control'],
    'National unrest': ['state', 'State Control'],
    'City population': ['cities', 'Riyadh'],
    'Public approval': ['cities', 'Riyadh'],
    'Players online': ['chat', 'Chat'],
  };

  function decorateResourceChips() {
    $$('.res-chip').forEach((chip) => {
      const title = (chip.getAttribute('title') || '').trim();
      const info = CHIP_TARGETS[title];
      if (!info) return;
      const [id, label] = info;
      chip.dataset.mlnChip = id;
      chip.setAttribute('role', 'link');
      chip.setAttribute('tabindex', '0');
      const same = id === current;
      chip.setAttribute('aria-label', same
        ? `${title} · current value`
        : `${title} · open ${label}`);
      const valueEl = chip.querySelector('.res-value');
      const jump = () => {
        if (same) {
          const value = valueEl ? valueEl.textContent.trim() : '';
          toast(value ? `${title} · ${value}` : title);
        } else {
          go(id);
        }
      };
      chip.addEventListener('click', jump);
      chip.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          jump();
        }
      });
    });
  }

  /* ================= Background music ================= */
  const MUSIC_SRC = new URL('assets/music01.mp3', ROOT).href;
  const MUSIC_KEY = 'malines.music.pos.v1';
  const MUSIC_VOLUME = 0.42;
  let music = null;
  let musicFadeTimer = 0;
  let musicSavedAt = 0;
  let musicIntentionalPause = false;
  let musicUnlockInstalled = false;
  let musicUnlockCleanup = null;

  function musicEnabled() {
    const sb = $('#soundBtn');
    if (sb) return !sb.classList.contains('muted');
    return store.soundOn !== false;
  }

  function setMusicVolume(value) {
    if (!music) return;
    try { music.volume = Math.max(0, Math.min(1, value)); } catch (_) { /* noop */ }
  }

  function cancelMusicFade() {
    if (musicFadeTimer) {
      clearInterval(musicFadeTimer);
      musicFadeTimer = 0;
    }
  }

  function fadeMusic(target, ms, done) {
    if (!music) { if (done) done(); return; }
    cancelMusicFade();
    const from = music.volume;
    const started = performance.now();
    const duration = Math.max(1, ms);
    musicFadeTimer = setInterval(() => {
      if (!music) { cancelMusicFade(); return; }
      const t = Math.min(1, (performance.now() - started) / duration);
      setMusicVolume(from + (target - from) * t);
      if (t >= 1) {
        cancelMusicFade();
        if (done) done();
      }
    }, 30);
  }

  function saveMusicPosition() {
    if (!music) return;
    try {
      if (music.currentTime > 0.05) {
        sessionStorage.setItem(MUSIC_KEY, String(music.currentTime));
      }
    } catch (_) { /* noop */ }
  }

  function restoreMusicPosition() {
    if (!music) return;
    try {
      const saved = Number(sessionStorage.getItem(MUSIC_KEY) || '0');
      const duration = Number.isFinite(music.duration) && music.duration > 0 ? music.duration : 53.5;
      if (Number.isFinite(saved) && saved > 1 && saved < duration - 0.5) {
        music.currentTime = saved;
      }
    } catch (_) { /* noop */ }
  }

  function unbindMusicUnlock() {
    if (musicUnlockCleanup) {
      musicUnlockCleanup();
      musicUnlockCleanup = null;
    }
    musicUnlockInstalled = false;
  }

  function bindMusicUnlock() {
    if (musicUnlockInstalled) return;
    musicUnlockInstalled = true;
    const handler = (e) => {
      if (e.type === 'pointerdown' && e.target && e.target.closest && e.target.closest('#soundBtn')) return;
      unbindMusicUnlock();
      if (musicEnabled()) startMusic();
    };
    document.addEventListener('pointerdown', handler, true);
    document.addEventListener('keydown', handler, true);
    document.addEventListener('touchstart', handler, true);
    musicUnlockCleanup = () => {
      document.removeEventListener('pointerdown', handler, true);
      document.removeEventListener('keydown', handler, true);
      document.removeEventListener('touchstart', handler, true);
    };
  }

  function startMusic() {
    if (!music || !musicEnabled()) return;
    cancelMusicFade();
    musicIntentionalPause = false;
    if (music.paused) {
      // Start audible immediately so browser autoplay policies can decide;
      // muted autoplay that is later unmuted gets paused by Firefox.
      setMusicVolume(MUSIC_VOLUME);
      try {
        const playing = music.play();
        if (playing && typeof playing.then === 'function') {
          playing.then(() => {
            if (!musicEnabled()) {
              stopMusic(true);
              return;
            }
            unbindMusicUnlock();
          }).catch(() => {
            setMusicVolume(0);
            bindMusicUnlock();
          });
        } else {
          unbindMusicUnlock();
        }
      } catch (_) {
        setMusicVolume(0);
        bindMusicUnlock();
      }
    } else if (music.volume < MUSIC_VOLUME - 0.005) {
      fadeMusic(MUSIC_VOLUME, 260);
    }
  }

  function stopMusic(immediate = false) {
    if (!music) return;
    musicIntentionalPause = true;
    if (immediate) {
      cancelMusicFade();
      setMusicVolume(0);
      try { music.pause(); } catch (_) { /* noop */ }
      return;
    }
    if (music.paused) {
      cancelMusicFade();
      setMusicVolume(0);
      return;
    }
    fadeMusic(0, 260, () => {
      musicIntentionalPause = true;
      try { music.pause(); } catch (_) { /* noop */ }
    });
  }

  function applyMusicState() {
    if (!music) return;
    const sb = $('#soundBtn');
    const on = sb ? !sb.classList.contains('muted') : store.soundOn !== false;
    if (store.soundOn !== on) {
      store.soundOn = on;
      saveStore();
    }
    if (on) startMusic();
    else stopMusic(false);
  }

  function setupMusic() {
    try {
      music = new Audio(MUSIC_SRC);
      music.loop = true;
      music.preload = 'auto';
      music.volume = 0;
      music.addEventListener('loadedmetadata', restoreMusicPosition);
      if (music.readyState >= 1) restoreMusicPosition();
      music.addEventListener('timeupdate', () => {
        const now = performance.now();
        if (now - musicSavedAt > 900) {
          musicSavedAt = now;
          saveMusicPosition();
        }
      });
      music.addEventListener('pause', () => {
        if (musicIntentionalPause || !musicEnabled()) return;
        saveMusicPosition();
        bindMusicUnlock();
      });
      window.addEventListener('pagehide', saveMusicPosition);
      window.addEventListener('beforeunload', saveMusicPosition);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') saveMusicPosition();
      });
    } catch (_) {
      music = null;
      return;
    }
    const sb = $('#soundBtn');
    if (sb) sb.addEventListener('click', applyMusicState);
    applyMusicState();
  }

  function syncSoundButton() {
    const sb = $('#soundBtn');
    if (!sb) return;
    sb.addEventListener('click', () => {
      store.soundOn = !sb.classList.contains('muted');
      saveStore();
    });
    if (store.soundOn === false) sb.classList.add('muted');
    else sb.classList.remove('muted');
    const muted = sb.classList.contains('muted');
    sb.setAttribute('aria-pressed', String(muted));
    sb.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    sb.title = muted ? 'Unmute sound' : 'Sound';
  }

  function syncSharedHud() {
    const treasuryEl = $('.res-chip[title="Treasury"] .res-value');
    if (treasuryEl && Number.isFinite(store.treasury)) {
      treasuryEl.textContent = `${store.treasury.toFixed(1)}M`;
    }
    const stabilityEl = $('.res-chip[title="Stability"] .res-value');
    if (stabilityEl && store.state && Number.isFinite(store.state.stability)) {
      stabilityEl.textContent = `${store.state.stability}%`;
    }
  }

  /* ================= Init ================= */

  function init() {
    if (!store.visited.includes(current)) store.visited.push(current);
    store.last = current;
    saveStore();

    mountTrigger();
    mountHub();
    decorateResourceChips();
    syncSoundButton();
    setupMusic();
    syncSharedHud();
    refreshHome();
  }

  window.Malines = {
    current,
    screens: SCREENS,
    store,
    saveStore,
    buildUrl,
    go,
    newGame,
    startAccount,
    signUp,
    signIn,
    signOut,
    listAccounts,
    resume,
    hasSave: () => !!store.started,
    openHub,
    closeHub,
    openSettings,
    confirmQuit,
    tradeOffer,
    companySheet,
    resetCampaignData,
    toast,
    music: {
      get audio() { return music; },
      get enabled() { return musicEnabled(); },
      play: startMusic,
      pause: () => stopMusic(false),
      sync: applyMusicState,
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
