/* =========================================================
   C · ROYAL BROADSHEET — Malines alternate-history UI logic
   All 8 screens render into #view via SCREENS[id](api).
   ========================================================= */
(() => {
  'use strict';

  window.__variant = 'c';
  const M = window.M;
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const view = document.getElementById('view');
  const device = document.getElementById('device');
  const toastEl = document.getElementById('toast');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = M.esc, fmt = M.fmt, signed = M.signed, signedMoney = M.signedMoney, clamp = M.clamp, clone = M.clone;

  if (params.get('plain') === '1') body.classList.add('plain');
  if (params.get('instant') === '1') body.classList.add('instant');

  /* ================= toast ================= */
  let toastTimer = 0;
  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  /* ================= device fit + fullscreen ================= */
  const OUTER_W = 862, OUTER_H = 408;
  function immersive() {
    return body.classList.contains('plain') || body.classList.contains('full') || !!document.fullscreenElement;
  }
  function fit() {
    if (immersive()) { device.style.transform = ''; return; }
    const margin = 44;
    const s = Math.min((window.innerWidth - margin) / OUTER_W, (window.innerHeight - margin) / OUTER_H, 1);
    device.style.transform = `scale(${Math.max(0.3, s)})`;
  }
  fit();
  window.addEventListener('resize', fit);

  function updateFullButtons() {
    const on = body.classList.contains('full') || !!document.fullscreenElement;
    $$('[data-full]').forEach((b) => {
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
      b.title = on ? 'Exit fullscreen' : 'Fullscreen';
    });
  }
  async function toggleFull() {
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch (_) { /* noop */ }
      return;
    }
    if (body.classList.contains('full')) {
      body.classList.remove('full');
      updateFullButtons(); fit(); toast('Windowed');
      return;
    }
    try {
      if (!document.documentElement.requestFullscreen) throw new Error('unsupported');
      await document.documentElement.requestFullscreen();
      body.classList.add('full');
    } catch (_) {
      body.classList.add('full');
      toast('Fullscreen');
    }
    updateFullButtons(); fit();
  }
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      body.classList.add('full');
      toast('Fullscreen · press Esc to exit');
    } else {
      body.classList.remove('full');
    }
    updateFullButtons(); fit();
  });

  /* ================= shared bits ================= */
  const ICO = (name, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#${name}"/></svg>`;
  const FOLIO_WORD = { home: 'FRONT', welcome: 'LETTER', map: 'SURVEY', companies: 'LEDGER', chat: 'CABLES', cities: 'PLAN', army: 'ARMY', state: 'DESK' };
  const FLASH = '__flash';

  function masthead(active) {
    const links = M.screens.map((s) =>
      `<a class="nav-link${s.id === active ? ' is-active' : ''}" href="#/${s.id}" data-go="${s.id}"${s.id === active ? ' aria-current="page"' : ''}>${esc(s.label)}</a>`
    ).join('');
    return `<header class="masthead">
      <div class="mast-top">
        <div class="mast-flank"><b>Riyadh Gazette</b>14 March 1958 · Evening Edition</div>
        <a class="wordmark" href="#/home" data-go="home" aria-label="Malines — front page">Malines</a>
        <div class="mast-flank right"><b>10 Fils · No. 144</b>A Game of Alternate History</div>
      </div>
      <div class="rule-double" aria-hidden="true"></div>
      <nav class="section-nav" aria-label="Edition sections">
        ${links}
        <span class="nav-fill" aria-hidden="true">All the Kingdom's News · Fit to Print</span>
        <span class="nav-tools">
          <a class="nav-gallery" href="index.html" title="Back to all four concepts">Concepts <i>↗</i></a>
          <button class="full-btn" type="button" data-full aria-label="Enter fullscreen" aria-pressed="false" title="Fullscreen">${ICO('ico-full')}</button>
        </span>
      </nav>
    </header>`;
  }

  function pageShell(id, bodyHtml) {
    const s = M.screens.find((x) => x.id === id);
    return `<div class="page" data-screen="${id}">${masthead(id)}
      <main class="spread ${id}">
        <span class="folio" aria-hidden="true"><b>No. ${s.num}</b>${FOLIO_WORD[id]}</span>
        <span class="gutter-mark" aria-hidden="true">Malines · Riyadh · 1958</span>
        ${bodyHtml}
      </main>
    </div>`;
  }

  /* ================= router ================= */
  const SCREENS = {};
  const SCREEN_IDS = M.screens.map((s) => s.id);
  let current = null;
  let cleanup = null;

  function hashScreen() {
    const h = (location.hash || '').replace(/^#\/?/, '').split(/[?&]/)[0].toLowerCase();
    return SCREEN_IDS.includes(h) ? h : '';
  }
  function syncHash(id) {
    try { history.replaceState(null, '', location.pathname + location.search + '#/' + id); }
    catch (_) { if (location.hash !== '#/' + id) location.hash = '#/' + id; }
  }
  function renderScreen(id) {
    if (!SCREEN_IDS.includes(id)) id = 'home';
    if (cleanup) { try { cleanup(); } catch (_) { /* noop */ } cleanup = null; }
    current = id;
    const ac = new AbortController();
    view.innerHTML = '';
    let ret;
    try { ret = SCREENS[id]({ signal: ac.signal, toast, go, params }); }
    catch (err) { console.error(err); }
    cleanup = () => { try { if (typeof ret === 'function') ret(); } catch (_) { /* noop */ } ac.abort(); };
    const scr = M.screens.find((s) => s.id === id);
    document.title = `Malines — ${scr.label} · Royal Broadsheet`;
    updateFullButtons();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }
  function go(id, opts = {}) {
    if (!SCREEN_IDS.includes(id)) id = 'home';
    renderScreen(id);
    syncHash(id);
    if (opts.toast) toast(opts.toast);
  }
  view.addEventListener('click', (e) => {
    const full = e.target.closest('[data-full]');
    if (full) { e.preventDefault(); toggleFull(); return; }
    const g = e.target.closest('[data-go]');
    if (!g) return;
    e.preventDefault();
    go(g.dataset.go, { toast: g.dataset.toast || '' });
  });
  window.addEventListener('hashchange', () => {
    const id = hashScreen();
    if (id && id !== current) renderScreen(id);
  });
  function flashEl(el) {
    if (!el) return;
    el.classList.remove('dos-flash');
    void el.offsetWidth;
    el.classList.add('dos-flash');
  }
  /* ================= HOME ================= */

  function heroSvg() {
    const rays = [];
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14;
      const x1 = 100 + Math.cos(a) * 62, y1 = 88 + Math.sin(a) * 62;
      const x2 = 100 + Math.cos(a) * 150, y2 = 88 + Math.sin(a) * 150;
      rays.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`);
    }
    return `<svg viewBox="0 0 200 208" role="img" aria-label="Poster illustration: a royal crown above an oil derrick against a desert sun">
      <defs>
        <linearGradient id="cHeroSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a1f2b"/><stop offset="1" stop-color="#49101a"/></linearGradient>
        <pattern id="cHeroDots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".85" fill="#f3ecdc" opacity=".3"/></pattern>
        <pattern id="cHeroInk" width="3.6" height="3.6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#16130f" opacity=".5"/></pattern>
      </defs>
      <rect width="200" height="208" fill="url(#cHeroSky)"/>
      <g stroke="#f3ecdc" stroke-width="1.1" opacity=".3">${rays.join('')}</g>
      <circle cx="100" cy="88" r="58" fill="#d5482f"/>
      <circle cx="100" cy="88" r="58" fill="url(#cHeroInk)" opacity=".35"/>
      <circle cx="100" cy="88" r="46" fill="none" stroke="#f3ecdc" stroke-width="1" stroke-dasharray="1 4" opacity=".7"/>
      <path d="M0 158 C36 138 66 150 98 163 C132 176 164 152 200 147 L200 208 L0 208 Z" fill="#e8dcc2"/>
      <path d="M0 176 C40 160 72 176 108 183 C142 190 172 171 200 165 L200 208 L0 208 Z" fill="#16130f"/>
      <g stroke="#16130f" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M83 181 L100 76 L117 181"/>
        <path d="M87.5 151 H112.5 M90.5 129 H109.5 M93.5 109 H106.5 M96.5 92 H103.5"/>
        <path d="M87.5 151 L109.5 129 M112.5 151 L90.5 129 M90.5 129 L106.5 109 M109.5 129 L93.5 109 M93.5 109 L103.5 92 M106.5 109 L96.5 92"/>
        <path d="M100 76 V58"/><path d="M75 181 H125"/><path d="M82 181 V188 M118 181 V188"/>
      </g>
      <g transform="translate(100 46)">
        <path d="M-23 6 L-25 -12 L-11 -2 L0 -19 L11 -2 L25 -12 L23 6 Z" fill="#f3ecdc" stroke="#16130f" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="-23" y="6" width="46" height="7" fill="#16130f"/>
        <circle cx="-25" cy="-14" r="3" fill="#f3ecdc" stroke="#16130f" stroke-width="1.4"/>
        <circle cx="0" cy="-21" r="3.2" fill="#f3ecdc" stroke="#16130f" stroke-width="1.4"/>
        <circle cx="25" cy="-14" r="3" fill="#f3ecdc" stroke="#16130f" stroke-width="1.4"/>
        <circle cx="0" cy="9.5" r="2.2" fill="#d5482f"/>
        <circle cx="-10" cy="9.5" r="1.6" fill="#d5482f"/><circle cx="10" cy="9.5" r="1.6" fill="#d5482f"/>
      </g>
      <g fill="#f3ecdc" opacity=".92">
        <path d="M44 70 q-5 8 0 12 q5 -4 0 -12z"/><path d="M158 88 q-4 6 0 9 q4 -3 0 -9z"/><path d="M36 112 q-3 5 0 8 q3 -3 0 -8z"/>
      </g>
      <rect width="200" height="208" fill="url(#cHeroDots)" opacity=".4"/>
      <rect x="4" y="4" width="192" height="200" fill="none" stroke="#f3ecdc" stroke-width="1" opacity=".55"/>
    </svg>`;
  }

  SCREENS.home = () => {
    const desc = {
      home: 'The front page', welcome: 'A letter to the reader', map: 'Nine cities surveyed',
      companies: 'Ledger of enterprise', chat: 'Cables & council', cities: 'Five districts of Riyadh',
      army: 'Roster & divisions', state: 'Crisis desk & ballot',
    };
    const index = M.screens.map((s) =>
      `<a class="idx-row" href="#/${s.id}" data-go="${s.id}">
        <span class="idx-num">${s.num}</span><span class="idx-label">${esc(s.label)}</span>
        <span class="idx-desc">${esc(desc[s.id])}</span>${ICO('ico-chev', 'ico idx-arrow')}
      </a>`
    ).join('');
    const html = `<div class="home-col">
        <div class="kicker">The Lead · Riyadh</div>
        <h1 class="headline home-lead">The Kingdom Enters Its Hour</h1>
        <p class="deck home-deck">With the treasury full and the oil corridor open, Riyadh sets its course for the modern age.</p>
        <div class="byline"><span>By the Riyadh Desk</span><i></i><span>14 March 1958</span></div>
        <p class="body-copy dropcap home-para">A new reign begins under the desert sun. From the Red Sea ports to the derricks of the Eastern Province, the Kingdom looks outward and finds its voice.</p>
        <p class="home-pull"><span>“</span>History is not a single line.</p>
        <div class="home-actions">
          <a class="btn ox" href="#/state" data-go="state">Continue Campaign ${ICO('ico-arrow', 'ico')}</a>
          <a class="btn ghost" href="#/welcome" data-go="welcome" data-toast="New campaign · enrol as a reader">New Campaign</a>
        </div>
      </div>
      <div class="home-col hero-col">
        <div class="kicker no-bar hero-kicker">The Illustrated Desk</div>
        <figure class="hero-figure">
          <div class="hero-art">${heroSvg()}</div>
          <figcaption class="hero-cap"><b>Cover plate ·</b> Crown &amp; Derrick — the Kingdom's twin fortunes, 1958.</figcaption>
        </figure>
        <div class="hero-note">
          <span class="stamp">Evening Edition</span>
          <p>Eight-page broadsheet. Ten fils the copy, delivered across the Kingdom.</p>
        </div>
      </div>
      <div class="home-col">
        <div class="index-head"><span class="kicker no-bar">Inside This Edition</span><span class="index-count">8 Sections</span></div>
        <nav class="edition-index" aria-label="Sections in this edition">${index}</nav>
        <div class="wire-box">
          <div class="wire-head"><span>Late Wire · Riyadh</span><span>21:41</span></div>
          <div class="wire-grid">
            <div class="wire-cell"><b>${M.meta.treasury.toFixed(1)}M</b><span>Treasury</span></div>
            <div class="wire-cell"><b>${M.meta.stability}%</b><span>Stability</span></div>
            <div class="wire-cell"><b>${M.meta.unrest}%</b><span>Unrest</span></div>
          </div>
        </div>
      </div>`;
    view.innerHTML = pageShell('home', html);
  };

  /* ================= WELCOME ================= */

  SCREENS.welcome = ({ toast, go, params }) => {
    const STEPS = ['Name', 'Dynasty', 'Code'];
    const DYNASTIES = [
      { v: 'saud', t: 'House of Saud · Riyadh' },
      { v: 'rashid', t: 'House of Al-Rashid · Hail' },
      { v: 'faisal', t: 'House of Al-Faisal · Hejaz' },
      { v: 'jiluwi', t: 'House of Al-Jiluwi · Eastern Province' },
    ];
    const html = `<div class="letter">
        <div class="kicker">A Letter to the Reader</div>
        <h1 class="headline wl-head">Before You Take the Helm</h1>
        <div class="wl-meta">Riyadh · 14 March 1958 · Evening Edition</div>
        <div class="letter-body body-copy">
          <p class="dropcap">You hold in your hands a kingdom at the hinge of history. The treasury is full, the oil is flowing, and every neighbouring court is watching Riyadh to see what the young state will do next.</p>
          <p>Malines is a game of alternate history: a place to test what might have been. Sign the readers' register at right, choose the house you speak for, and the editors will open the map for you.</p>
          <p>Every figure in this edition is yours to move. Change a budget, arm a brigade, or answer a cable from Cairo — then turn the page and read what the Kingdom becomes.</p>
        </div>
        <div class="letter-sign">
          <div><div class="wl-signature">The Editors</div><div class="wl-sign-sub">Riyadh Gazette · Malines Desk</div></div>
          <span class="stamp wl-stamp">Welcome, Reader</span>
        </div>
      </div>
      <section class="enrol" aria-label="Reader enrolment">
        <header class="enrol-head"><span>Reader's Enrolment</span><span>Form 02 · 1958</span></header>
        <div class="steps" role="tablist" aria-label="Enrolment steps">
          ${STEPS.map((n, i) => `<button class="step" type="button" role="tab" id="wTab${i + 1}" aria-selected="${i === 0}" aria-controls="wPanel${i + 1}" tabindex="${i === 0 ? 0 : -1}" data-step="${i}"><i class="step-no">${i + 1}</i><span>${n}</span></button>`).join('')}
        </div>
        <form class="enrol-form" id="wForm" novalidate autocomplete="off">
          <div class="step-panel" id="wPanel1" role="tabpanel" aria-labelledby="wTab1" data-panel="0">
            <label class="flabel" for="wName">Your name, as it will appear in the gazette</label>
            <input class="finput" id="wName" name="name" type="text" maxlength="40" placeholder="e.g. Faisal Al-Sudairi" aria-describedby="wFormMsg">
            <p class="fhint">Two names, as a reader of the Kingdom would sign.</p>
          </div>
          <div class="step-panel" id="wPanel2" role="tabpanel" aria-labelledby="wTab2" data-panel="1" hidden>
            <label class="flabel" for="wDynasty">The house you speak for</label>
            <select class="finput" id="wDynasty" name="dynasty" aria-describedby="wFormMsg">
              ${DYNASTIES.map((d) => `<option value="${d.v}">${d.t}</option>`).join('')}
            </select>
            <p class="fhint">Your dynasty colours the court's first impressions of you.</p>
          </div>
          <div class="step-panel" id="wPanel3" role="tabpanel" aria-labelledby="wTab3" data-panel="2" hidden>
            <label class="flabel" for="wCode">Press access code</label>
            <div class="code-row">
              <input class="finput" id="wCode" name="code" type="text" maxlength="10" placeholder="MAL-1958" spellcheck="false" aria-describedby="wFormMsg">
              <button class="btn ghost mini" type="button" data-fill>Use press code</button>
            </div>
            <p class="fhint">Invitation code format: MAL-1958.</p>
          </div>
          <p class="ferr" id="wFormMsg" role="alert" aria-live="assertive"></p>
          <div class="enrol-actions">
            <button class="btn ghost" type="button" data-back>Back</button>
            <button class="btn ox" type="submit" data-next>Continue ${ICO('ico-arrow', 'ico')}</button>
          </div>
          <p class="enrol-foot">Signing the register enters you in the 1958 campaign as a crowned reader. <a href="#/home" data-go="home">Return to the front page</a></p>
        </form>
      </section>`;
    view.innerHTML = pageShell('welcome', html);
    const root = $('.page', view);
    const tabs = $$('.step', root);
    const panels = $$('.step-panel', root);
    const form = $('#wForm', root);
    const nameEl = $('#wName', root), dynEl = $('#wDynasty', root), codeEl = $('#wCode', root);
    const msgEl = $('#wFormMsg', root), nextBtn = $('[data-next]', root), backBtn = $('[data-back]', root);
    const done = [false, false, false];
    const shortDyn = { saud: 'House of Saud', rashid: 'House of Al-Rashid', faisal: 'House of Al-Faisal', jiluwi: 'House of Al-Jiluwi' };
    let step = 0;

    function clearMsg() {
      msgEl.textContent = '';
      msgEl.classList.remove('ok');
      [nameEl, dynEl, codeEl].forEach((el) => el.removeAttribute('aria-invalid'));
    }
    function setMsg(text, ok) {
      msgEl.textContent = text;
      msgEl.classList.toggle('ok', !!ok);
    }
    function readField(i) {
      if (i === 0) return nameEl.value.trim().replace(/\s+/g, ' ');
      if (i === 1) return dynEl.value;
      return codeEl.value.trim().toUpperCase();
    }
    function check(i) {
      const v = readField(i);
      if (i === 0) return { ok: v.length >= 2 && /[A-Za-z\u0600-\u06FF]/.test(v), msg: v ? 'Please give at least two letters for your name.' : 'Sign the register with your name before continuing.' };
      if (i === 1) return { ok: DYNASTIES.some((d) => d.v === v), msg: 'Choose a house to stand for.' };
      if (!v) return { ok: false, msg: 'Enter the press access code from your invitation.' };
      return { ok: /^MAL-\d{4}$/.test(v), msg: 'That code is not recognised. Use the press code format MAL-1958.' };
    }
    function fieldEl(i) { return i === 0 ? nameEl : i === 1 ? dynEl : codeEl; }
    function paintTabs() {
      tabs.forEach((t, i) => {
        const sel = i === step;
        t.setAttribute('aria-selected', String(sel));
        t.tabIndex = sel ? 0 : -1;
        t.classList.toggle('is-done', done[i]);
        $('.step-no', t).textContent = done[i] ? '✓' : String(i + 1);
        panels[i].hidden = !sel;
      });
      const final = step === STEPS.length - 1;
      nextBtn.innerHTML = final ? `Enter the Kingdom ${ICO('ico-arrow', 'ico')}` : `Continue ${ICO('ico-arrow', 'ico')}`;
      backBtn.disabled = step === 0;
    }
    function showStep(n, focus = true) {
      step = Math.max(0, Math.min(STEPS.length - 1, n));
      paintTabs();
      if (focus) fieldEl(step).focus();
    }
    function validateStep(i, showError = true) {
      const res = check(i);
      if (res.ok) { done[i] = true; }
      else {
        done[i] = false;
        if (showError) { fieldEl(i).setAttribute('aria-invalid', 'true'); setMsg(res.msg, false); }
      }
      paintTabs();
      return res.ok;
    }

    // gentle prefill from URL preview params (never injected as HTML)
    if (params.get('name')) nameEl.value = params.get('name').slice(0, 40);
    if (DYNASTIES.some((d) => d.v === params.get('dynasty'))) dynEl.value = params.get('dynasty');
    if (params.get('code')) codeEl.value = params.get('code').slice(0, 10).toUpperCase();
    if (params.get('step') === '2') step = 2; else if (params.get('step') === '1') step = 1;

    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { clearMsg(); showStep(Number(t.dataset.step)); });
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = (i + (e.key === 'ArrowRight' ? 1 : STEPS.length - 1)) % STEPS.length;
        clearMsg(); showStep(next);
        tabs[next].focus();
      });
    });
    fieldEl(step).focus();
    if (params.get('step')) fieldEl(step).focus();
    [nameEl, dynEl, codeEl].forEach((el) => {
      const evt = el === dynEl ? 'change' : 'input';
      el.addEventListener(evt, () => { clearMsg(); done[step] = false; paintTabs(); if (evt === 'input') el.removeAttribute('aria-invalid'); el.setAttribute('aria-invalid', 'false'); });
    });
    $('[data-fill]', root).addEventListener('click', () => {
      codeEl.value = 'MAL-1958';
      done[2] = false; clearMsg(); codeEl.removeAttribute('aria-invalid');
      setMsg('Press code applied — you may enter the Kingdom.', true);
      codeEl.focus();
    });
    backBtn.addEventListener('click', () => { clearMsg(); showStep(step - 1); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearMsg();
      if (!validateStep(step)) { fieldEl(step).focus(); return; }
      if (step < STEPS.length - 1) {
        showStep(step + 1);
        return;
      }
      for (let i = 0; i < STEPS.length; i++) {
        if (!check(i).ok) {
          done[i] = false; paintTabs();
          showStep(i);
          if (!validateStep(i)) { fieldEl(i).focus(); }
          return;
        }
        done[i] = true;
      }
      paintTabs();
      const name = readField(0);
      go('map', { toast: `Welcome, ${name} of the ${shortDyn[readField(1)] || 'Royal House'} · the map awaits` });
    });

    // mark already-valid prefilled fields without errors
    STEPS.forEach((_, i) => { if (check(i).ok) done[i] = true; });
    paintTabs();
    if (genericHasPrefill()) clearMsg();
    function genericHasPrefill() { return !!(params.get('name') || params.get('code')); }
  };

  /* ================= MAP ================= */

  function arabiaSvg() {
    return `<svg class="arabia" viewBox="0 0 320 230" role="img" aria-label="Engraved map of the Arabian Peninsula with nine cities marked">
      <defs>
        <pattern id="cSea" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" y1="0" x2="0" y2="6" stroke="#3c5d57" stroke-width=".7" opacity=".5"/></pattern>
        <pattern id="cLand" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#5b1420" opacity=".28"/></pattern>
      </defs>
      <rect width="320" height="230" fill="#c3d0c7"/>
      <rect width="320" height="230" fill="url(#cSea)"/>
      <path d="M46 26 L104 14 L150 24 L178 38 L214 46 L238 70 L248 100 L240 130 L224 154 L198 176 L164 192 L122 198 L98 184 L82 200 L60 182 L44 154 L38 122 L48 94 L40 64 Z" fill="#ece1ca" stroke="#16130f" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M46 26 L104 14 L150 24 L178 38 L214 46 L238 70 L248 100 L240 130 L224 154 L198 176 L164 192 L122 198 L98 184 L82 200 L60 182 L44 154 L38 122 L48 94 L40 64 Z" fill="url(#cLand)"/>
      <path d="M62 72 C88 66 118 74 142 66 C164 60 180 66 198 58" fill="none" stroke="#16130f" stroke-width=".8" stroke-dasharray="2 3" opacity=".45"/>
      <path d="M72 148 C96 140 122 148 146 142 C168 138 186 142 204 132" fill="none" stroke="#16130f" stroke-width="1.1" opacity=".3"/>
      <path d="M108 20 L102 58 M166 36 L158 66 M228 74 L200 124" fill="none" stroke="#16130f" stroke-width=".7" stroke-dasharray="1 2.5" opacity=".4"/>
      <g font-family="Cinzel, Georgia, serif" fill="#16130f" text-anchor="middle" opacity=".55">
        <text x="86" y="32" font-size="6.5" font-weight="700" letter-spacing="1.2">SYRIA</text>
        <text x="214" y="34" font-size="6.5" font-weight="700" letter-spacing="1.2">IRAQ</text>
        <text x="56" y="112" font-size="6.5" font-weight="700" letter-spacing="1" transform="rotate(-68 56 112)">RED SEA</text>
        <text x="254" y="104" font-size="6.5" font-weight="700" letter-spacing="1" transform="rotate(64 254 104)">GULF</text>
        <text x="160" y="112" font-size="8" font-weight="700" letter-spacing="2.4">NAJD</text>
        <text x="154" y="176" font-size="7" font-weight="700" letter-spacing="1.6">RUB' AL KHALI</text>
        <text x="78" y="120" font-size="7" font-weight="700" letter-spacing="1.8" transform="rotate(-64 78 120)">HEJAZ</text>
        <text x="196" y="120" font-size="7" font-weight="700" letter-spacing="1.6" transform="rotate(58 196 120)">AL-HASA</text>
        <text x="240" y="206" font-size="6" font-weight="700" letter-spacing="1" text-anchor="end">ARABIAN SEA</text>
      </g>
      <g transform="translate(292 24)" stroke="#16130f" fill="#16130f">
        <circle r="12" fill="#f3ecdc" stroke-width=".8"/>
        <path d="M0 -10 L3 0 L0 10 L-3 0 Z" fill="#5b1420"/>
        <path d="M0 -10 L3 0 L0 0 Z" fill="#16130f"/>
        <circle r="1.4" fill="#f3ecdc" stroke="none"/>
        <text y="-14" font-family="Cinzel, Georgia, serif" font-size="6" font-weight="700" text-anchor="middle" stroke="none">N</text>
      </g>
      <g transform="translate(12 214)">
        <path d="M0 0 H48 M0 -3 V3 M24 -3 V3 M48 -3 V3" stroke="#16130f" stroke-width="1" fill="none"/>
        <text x="0" y="-6" font-family="Cinzel, Georgia, serif" font-size="6" font-weight="700" fill="#16130f" letter-spacing=".8">0 — 300 KM</text>
      </g>
      <rect x="3" y="3" width="314" height="224" fill="none" stroke="#16130f" stroke-width="1" opacity=".35"/>
    </svg>`;
  }

  SCREENS.map = ({ signal, toast }) => {
    const cities = clone(M.cities);
    const decs = clone(M.decisions);
    let treasury = M.meta.treasury;
    let selectedId = cities[0].id;
    const LABELS = { tabuk: 'label-right', hail: 'label-top', buraydah: 'label-top', medina: 'label-bottom', riyadh: 'label-right', jeddah: 'label-left', dammam: 'label-left', abha: 'label-bottom', najran: 'label-bottom' };

    const html = `<div class="map-grid">
      <section class="map-panel" aria-label="Map of the Kingdom">
        <div class="panel-head"><span class="kicker">Map of the Kingdom</span><span class="panel-no">Fig. 3 · Nine Cities</span></div>
        <div class="map-frame"><div class="map-sheet">
          ${arabiaSvg()}
          ${cities.map((c) => `<button class="pin ${LABELS[c.id] || ''}${c.capital ? ' is-capital' : ''}" type="button" data-city="${c.id}" style="left:${c.x}%;top:${c.y}%" aria-label="${esc(c.name)} · ${esc(c.region)} · loyalty ${c.loyalty}%" aria-pressed="false"><span class="pin-dot"></span><span class="pin-label">${esc(c.name)}</span></button>`).join('')}
        </div></div>
        <div class="map-legend">
          <span><i class="lg-dot"></i> Royal city</span>
          <span>★ Capital</span>
          <span>Hijaz · Najd · Eastern</span>
        </div>
      </section>
      <section class="map-side" aria-label="City dossier and royal decisions">
        <div class="dossier" id="dosBox"></div>
        <div class="decisions">
          <div class="dec-head">
            <span class="kicker no-bar">Royal Decisions · 1958</span>
            <span class="treasury-read">Treasury <b id="mapTreasury">${treasury.toFixed(1)}M</b></span>
          </div>
          <div class="dec-list">
            ${decs.map((d, i) => `<button class="dec-card" type="button" data-dec="${i}" aria-pressed="false">
              <span class="dec-cat">${esc(d.cat)}</span>
              <span class="dec-title">${esc(d.title)}</span>
              <span class="dec-effect">${esc(d.effect)}</span>
              <span class="dec-foot"><span class="dec-cost">${esc(fmt(d.cost))}M</span><span class="dec-state">Fund</span></span>
            </button>`).join('')}
          </div>
        </div>
      </section>
    </div>`;
    view.innerHTML = pageShell('map', html);
    const root = $('.page', view);
    const dosBox = $('#dosBox', root);
    const treasEl = $('#mapTreasury', root);
    const decCards = $$('.dec-card', root);
    const pins = $$('.pin', root);

    function paintDossier(flash) {
      const c = cities.find((x) => x.id === selectedId);
      dosBox.innerHTML = `<div class="dossier-top">
          <div><div class="kicker">${c.capital ? 'Capital Report' : 'City Report'}</div>
            <h2 class="dos-name">${esc(c.name)}</h2>
            <div class="dos-sub">${esc(c.region)} · ${esc(c.popShort)} souls · <em>${esc(c.note)}</em></div>
          </div>
          <span class="stamp dos-stamp ${c.capital ? '' : 'ox'}">${c.capital ? 'Capital' : 'Royal Survey'}</span>
        </div>
        <div class="dos-grid">
          <div class="dos-cell"><span>Loyalty</span><b>${c.loyalty}%</b><span class="meter ox"><i style="width:${c.loyalty}%"></i></span></div>
          <div class="dos-cell"><span>Approval</span><b>${c.approval}%</b><span class="meter"><i style="width:${c.approval}%"></i></span></div>
          <div class="dos-cell"><span>Unrest</span><b>${c.unrest}%</b><span class="meter verm"><i style="width:${c.unrest}%"></i></span></div>
          <div class="dos-cell gov"><span>Garrison</span><b>${esc(c.garrison.toLocaleString('en-US'))} men</b><span class="fhint">${esc(c.governor)}</span></div>
        </div>`;
    }

    function selectCity(id) {
      selectedId = id;
      pins.forEach((p) => {
        const on = p.dataset.city === id;
        p.classList.toggle('is-active', on);
        p.setAttribute('aria-pressed', String(on));
      });
      paintDossier(false);
    }
    pins.forEach((p) => p.addEventListener('click', () => {
      selectCity(p.dataset.city);
      flashEl(dosBox);
      const c = cities.find((x) => x.id === p.dataset.city);
      toast(`${c.name} · ${c.popShort} souls · loyalty ${c.loyalty}%`);
    }));

    function paintDecs() {
      decCards.forEach((card, i) => {
        const d = decs[i];
        card.classList.toggle('is-funded', d.funded);
        card.setAttribute('aria-pressed', String(d.funded));
        $('.dec-state', card).textContent = d.funded ? 'Funded ✓' : 'Fund';
        let stamp = $('.dec-stamp', card);
        if (d.funded && !stamp) {
          stamp = document.createElement('span');
          stamp.className = 'dec-stamp stamp';
          stamp.textContent = 'Approved';
          card.appendChild(stamp);
        } else if (!d.funded && stamp) stamp.remove();
      });
      treasEl.textContent = `${treasury.toFixed(1)}M`;
    }
    decCards.forEach((card, i) => card.addEventListener('click', () => {
      const d = decs[i];
      if (d.funded) {
        d.funded = false; treasury += d.cost; M.meta.treasury = treasury;
        paintDecs(); flashEl(treasEl);
        toast(`Refunded · ${d.title} · ${signedMoney(d.cost)}M`);
      } else if (treasury < d.cost) {
        toast(`Treasury short · ${d.title} needs ${d.cost.toFixed(1)}M`);
      } else {
        d.funded = true; treasury -= d.cost; M.meta.treasury = treasury;
        paintDecs(); flashEl(treasEl);
        toast(`Funded · ${d.title} · ${signedMoney(-d.cost)}M`);
      }
    }));

    selectCity(selectedId);
    paintDossier(false);
    paintDecs();
    if (params.get('city') && cities.some((c) => c.id === params.get('city'))) {
      selectCity(params.get('city'));
    }
  };

  /* ================= COMPANIES ================= */

  SCREENS.companies = ({ toast }) => {
    const list = clone(M.companies);
    let treasury = M.meta.treasury;
    let selectedId = list[0] ? list[0].id : null;
    let sector = M.sectors[0].id;
    let scaleId = 'medium';
    let errText = '';

    const html = `<div class="co-grid">
      <section class="ledger" aria-label="Companies ledger">
        <div class="ld-head">
          <div><div class="kicker">Commerce Desk</div><h1 class="headline ld-title">Companies of the Realm</h1></div>
          <div class="ld-summary" aria-label="Ledger summary">
            <div class="sum-cell"><span>Enterprises</span><b id="coCount">3</b><i>/ 6</i></div>
            <div class="sum-cell"><span>Revenue</span><b id="coTotal">17.3M</b></div>
            <div class="sum-cell"><span>Treasury</span><b class="ox" id="coTreasury">${treasury.toFixed(1)}M</b></div>
          </div>
        </div>
        <div class="ld-thead" aria-hidden="true"><span>No.</span><span>Enterprise</span><span>Sector</span><span>Est.</span><span>Rev.</span><span></span></div>
        <div class="ld-rows scroll" id="coRows"></div>
        <div class="ld-detail" id="coDetail"></div>
      </section>
      <section class="found-panel" aria-label="Found a new company">
        <div class="found-head"><div><span class="kicker">Royal Charter</span></div><span class="stamp">Form 04</span></div>
        <h2 class="found-title">Found a New Enterprise</h2>
        <form id="coForm" novalidate autocomplete="off">
          <label class="flabel" for="coName">Enterprise name</label>
          <input class="finput" id="coName" name="coName" type="text" maxlength="34" placeholder="e.g. Riyadh Electric &amp; Light" aria-describedby="coErr">
          <div class="flabel-row"><span class="flabel">Sector</span><span class="fnote" id="coSectorNote"></span></div>
          <div class="sector-grid" role="group" aria-label="Sector">
            ${M.sectors.map((s) => `<button class="sector-btn" type="button" data-sector="${s.id}" aria-pressed="${s.id === sector}">${esc(s.name)}</button>`).join('')}
          </div>
          <div class="flabel-row"><span class="flabel">Scale of charter</span><span class="fnote" id="coScaleNote"></span></div>
          <div class="scale-row" role="group" aria-label="Scale">
            ${M.scales.map((s) => `<button class="scale-btn" type="button" data-scale="${s.id}" aria-pressed="${s.id === scaleId}">
              <b><i>${s.cost.toFixed(1)}M</i>${esc(s.name)}</b><span>+${s.output.toFixed(1)}M · ${esc(s.jobs)} · Unrest ${signed(s.unrest)}</span>
            </button>`).join('')}
          </div>
          <div class="founding-row">
            <div class="founding-fig"><span>Charter cost</span><b id="coCost">−6.0M</b></div>
            <div class="founding-fig"><span>New revenue</span><b id="coOutput">+1.2M</b></div>
            <div class="founding-fig"><span>Treasury after</span><b id="coAfter">42.2M</b></div>
          </div>
          <p class="ferr" id="coErr" role="alert"></p>
          <button class="btn ox block" type="submit" id="coSubmit">Grant Charter &amp; Found</button>
        </form>
      </section>
    </div>`;
    view.innerHTML = pageShell('companies', html);
    const root = $('.page', view);
    const rowsEl = $('#coRows', root), detailEl = $('#coDetail', root);
    const countEl = $('#coCount', root), totalEl = $('#coTotal', root), treasEl = $('#coTreasury', root);
    const form = $('#coForm', root), nameEl = $('#coName', root), errEl = $('#coErr', root), submitBtn = $('#coSubmit', root);
    const sectorBtns = $$('.sector-btn', root), scaleBtns = $$('.scale-btn', root);
    const sectorNote = $('#coSectorNote', root), scaleNote = $('#coScaleNote', root);
    const costEl = $('#coCost', root), outEl = $('#coOutput', root), afterEl = $('#coAfter', root);

    const sectorOf = (id) => M.sectors.find((s) => s.id === id) || M.sectors[0];
    const scaleOf = (id) => M.scales.find((s) => s.id === id) || M.scales[1];

    function paintLedger() {
      if (!list.some((c) => c.id === selectedId)) selectedId = list[0] ? list[0].id : null;
      rowsEl.innerHTML = list.length ? list.map((c, i) => `<button class="co-row${c.id === selectedId ? ' is-active' : ''}" type="button" data-co="${c.id}" aria-pressed="${c.id === selectedId}">
          <span class="co-no">${String(i + 1).padStart(2, '0')}</span>
          <span class="co-name">${esc(c.name)}</span>
          <span class="co-sector">${esc(c.sector)}</span>
          <span class="co-est">${esc(c.est)}</span>
          <span class="co-rev">${c.revenue.toFixed(1)}M</span>
          ${ICO('ico-chev', 'ico co-arrow')}
        </button>`).join('') : `<div class="co-empty">No charters yet — found the first enterprise.</div>`;
      const total = list.reduce((a, c) => a + c.revenue, 0);
      countEl.textContent = String(list.length);
      totalEl.textContent = `${total.toFixed(1)}M`;
      treasEl.textContent = `${treasury.toFixed(1)}M`;
      const sel = list.find((c) => c.id === selectedId);
      if (!sel) {
        detailEl.innerHTML = `<div class="det-main"><div class="det-kicker">Selected Charter</div><div class="det-note">Select an enterprise above, or found a new one at right.</div></div>`;
        return;
      }
      detailEl.innerHTML = `<div class="det-main">
          <div class="det-kicker">Selected Charter · ${esc(sel.sector)} · Est. ${esc(sel.est)}</div>
          <div class="det-name">${esc(sel.name)}</div>
          <div class="det-note">${esc(sel.note || 'Enterprise of the Kingdom')}</div>
        </div>
        <div class="det-figs">
          <div class="det-fig"><span>Revenue</span><b>${sel.revenue.toFixed(1)}M</b></div>
          <div class="det-fig"><span>Status</span><b>${esc(sel.tag || 'Chartered')}</b></div>
        </div>
        <span class="stamp ox det-stamp">${esc(sel.tag || 'Chartered')}</span>`;
    }
    rowsEl.addEventListener('click', (e) => {
      const r = e.target.closest('[data-co]');
      if (!r) return;
      selectedId = r.dataset.co;
      paintLedger();
      flashEl(detailEl);
    });

    function paintForm() {
      const sc = scaleOf(scaleId);
      sectorBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sector === sector)));
      scaleBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scale === scaleId)));
      sectorNote.textContent = sectorOf(sector).blurb;
      scaleNote.textContent = `${sc.name} · unrest ${signed(sc.unrest)}`;
      costEl.textContent = signedMoney(-sc.cost);
      outEl.textContent = `+${sc.output.toFixed(1)}M`;
      afterEl.textContent = `${(treasury - sc.cost).toFixed(1)}M`;
      afterEl.style.color = treasury < sc.cost ? 'var(--verm)' : '';
      errEl.textContent = errText;
      nameEl.setAttribute('aria-invalid', errText ? 'true' : 'false');
    }
    sectorBtns.forEach((b) => b.addEventListener('click', () => {
      sector = b.dataset.sector; errText = ''; paintForm();
      b.focus();
    }));
    scaleBtns.forEach((b) => b.addEventListener('click', () => {
      scaleId = b.dataset.scale; errText = ''; paintForm();
      b.focus();
    }));
    nameEl.addEventListener('input', () => {
      if (errText) { errText = ''; errEl.textContent = ''; nameEl.setAttribute('aria-invalid', 'false'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = nameEl.value.trim().replace(/\s+/g, ' ');
      const sc = scaleOf(scaleId);
      if (name.length < 3) {
        errText = 'Give the enterprise a name of at least three letters.';
      } else if (list.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        errText = 'A charter already exists under that name.';
      } else if (list.length >= 6) {
        errText = 'The ledger is full — six chartered enterprises is the limit.';
      } else if (treasury < sc.cost) {
        errText = `Treasury short — ${sc.cost.toFixed(1)}M needed, ${treasury.toFixed(1)}M on hand.`;
      } else {
        errText = '';
        const sec = sectorOf(sector);
        const co = {
          id: `co-${Date.now().toString(36)}`, name, sector: sec.name, est: 1958,
          revenue: sc.output, note: `${sec.blurb} · Royal Charter`, tag: 'Royal Charter',
        };
        list.push(co);
        treasury = Math.round((treasury - sc.cost) * 10) / 10;
        M.meta.treasury = treasury;
        selectedId = co.id;
        paintLedger();
        flashEl(detailEl);
        flashEl(treasEl);
        nameEl.value = '';
        form.reset();
        paintForm();
        toast(`Charter granted · ${name} founded · ${signedMoney(-sc.cost)} · +${sc.output.toFixed(1)}M revenue`);
        return;
      }
      paintForm();
      nameEl.focus();
    });

    paintLedger();
    paintForm();
  };

  /* ================= CHAT ================= */

  SCREENS.chat = ({ toast, params, signal }) => {
    const chats = clone(M.chats);
    let activeId = chats[0].id;
    if (params.get('chat') && chats.some((c) => c.id === params.get('chat'))) activeId = params.get('chat');

    const html = `<div class="chat-grid">
      <section class="cables" aria-label="Cable conversations">
        <div class="cables-head"><span class="kicker">The Cables</span><span class="panel-no" id="chatOnline"></span></div>
        <div class="conv-list" id="convList"></div>
        <p class="cables-foot">Dispatches are telegraphed in clear and printed for the morning edition.</p>
      </section>
      <section class="thread" aria-label="Cable thread">
        <header class="thread-head" id="threadHead"></header>
        <div class="msg-scroll scroll" id="msgScroll" role="log" aria-live="polite" aria-label="Messages"></div>
        <form class="composer" id="chatForm" novalidate autocomplete="off">
          <label class="sr-only" for="chatInput">Write a cable</label>
          <input id="chatInput" name="cable" type="text" maxlength="240" placeholder="Write a cable to the council…" autocomplete="off">
          <button class="btn ox send-btn" type="submit" aria-label="Send cable">Send ${ICO('ico-send', 'ico')}</button>
        </form>
      </section>
    </div>`;
    view.innerHTML = pageShell('chat', html);
    const root = $('.page', view);
    const convList = $('#convList', root), onlineEl = $('#chatOnline', root);
    const headEl = $('#threadHead', root), scrollEl = $('#msgScroll', root);
    const form = $('#chatForm', root), input = $('#chatInput', root);
    let raf = 0;
    signal.addEventListener('abort', () => cancelAnimationFrame(raf));

    const active = () => chats.find((c) => c.id === activeId) || chats[0];
    function scrollBottom(behavior) {
      cancelAnimationFrame(raf);
      scrollEl.scrollTop = scrollEl.scrollHeight;
      raf = requestAnimationFrame(() => { scrollEl.scrollTop = scrollEl.scrollHeight; });
    }
    function msgHtml(m) {
      const mine = m.from === 'me';
      const initials = m.initials || (mine ? 'SA' : '··');
      return `<div class="msg${mine ? ' out' : ''}">
          <div class="msg-wrap">
            <span class="msg-sender">${esc(m.who || (mine ? 'You' : 'Dispatch'))} · ${esc(m.time || '')}</span>
            <div class="msg-line">
              <span class="msg-seal" aria-hidden="true">${esc(initials)}</span>
              <div class="bubble">${esc(m.text)}</div>
            </div>
          </div>
        </div>`;
    }
    function paintConvs() {
      const online = chats.filter((c) => c.online).length;
      onlineEl.textContent = `${online} of ${chats.length} online`;
      convList.innerHTML = chats.map((c) => `<button class="conv${c.id === activeId ? ' is-active' : ''}" type="button" data-conv="${c.id}" aria-pressed="${c.id === activeId}">
          <span class="conv-av${c.online ? '' : ' off'}" aria-hidden="true">${esc(c.initials)}</span>
          <span class="conv-main">
            <span class="conv-name">${esc(c.name)}</span>
            <span class="conv-role">${esc(c.role)}</span>
            <span class="conv-prev">${esc(c.preview || 'No dispatches yet')}</span>
          </span>
          <span class="conv-side"><span class="conv-time">${esc(c.time)}</span><span class="conv-role">${c.group ? 'Council' : 'Cable'}</span></span>
        </button>`).join('');
    }
    function paintThread(focusInput) {
      const c = active();
      headEl.innerHTML = `<span class="th-av" aria-hidden="true">${esc(c.initials)}</span>
        <div class="th-main">
          <div class="th-name">${esc(c.name)}</div>
          <div class="th-role"><i class="${c.online ? '' : 'off'}"></i>${esc(c.role)}</div>
        </div>
        <div class="th-date">14 Mar 1958<span>Evening watch</span></div>`;
      scrollEl.innerHTML = `<div class="msg-sep">Today · 14 March 1958</div>${c.messages.map(msgHtml).join('')}`;
      scrollBottom();
      if (focusInput) input.focus({ preventScroll: true });
    }
    convList.addEventListener('click', (e) => {
      const b = e.target.closest('[data-conv]');
      if (!b) return;
      activeId = b.dataset.conv;
      input.value = '';
      input.removeAttribute('aria-invalid');
      paintConvs();
      paintThread(true);
      const c = active();
      const btn = $(`[data-conv="${c.id}"]`, convList);
      if (btn) btn.focus({ preventScroll: true });
    });
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim().replace(/\s+/g, ' ');
      if (!text) {
        input.setAttribute('aria-invalid', 'true');
        const c = active();
        toast(`Write a cable to ${c.name} first`);
        input.focus();
        return;
      }
      const c = active();
      c.messages.push({ from: 'me', who: 'You', initials: 'SA', time: M.meta.time, text });
      c.preview = text;
      c.time = M.meta.time;
      input.value = '';
      input.removeAttribute('aria-invalid');
      paintConvs();
      paintThread(true);
      toast(`Cable sent · ${c.name} · ${M.meta.time}`);
    });

    paintConvs();
    paintThread(false);
  };

  /* ================= CITIES ================= */

  const BUDGETS = {
    low: { name: 'Low', cost: 0.4, approval: -6, unrest: 5 },
    standard: { name: 'Standard', cost: 0.8, approval: 0, unrest: 0 },
    high: { name: 'High', cost: 1.4, approval: 7, unrest: -4 },
  };

  function planSvg() {
    return `<svg class="plan-bg" viewBox="0 0 300 280" preserveAspectRatio="none" aria-hidden="true">
      <g fill="none" stroke="#16130f" stroke-width="1.1" opacity=".32">
        <path d="M-8 62 C52 58 104 72 152 64 C206 55 254 68 308 60"/>
        <path d="M-8 140 C60 132 120 146 176 138 C224 131 268 142 308 134"/>
        <path d="M-8 216 C48 224 110 208 168 216 C224 224 264 212 308 220"/>
        <path d="M42 -8 C48 60 36 130 46 204 C50 238 44 262 42 288"/>
        <path d="M126 -8 C132 56 120 118 128 190 C132 226 126 258 128 288"/>
        <path d="M212 -8 C206 58 218 124 212 196 C208 232 214 262 212 288"/>
        <path d="M282 -8 C276 62 286 138 278 210 C276 240 282 262 280 288"/>
      </g>
      <g fill="none" stroke="#5b1420" stroke-width="1.2" opacity=".28" stroke-dasharray="3 3">
        <path d="M0 0 L300 280 M300 0 L0 280"/>
        <circle cx="150" cy="140" r="92"/>
      </g>
      <g fill="#2f5a4c" opacity=".2">
        <circle cx="18" cy="104" r="12"/><circle cx="284" cy="180" r="16"/><circle cx="156" cy="262" r="11"/>
      </g>
      <g font-family="Cinzel, Georgia, serif" font-size="8" font-weight="700" fill="#16130f" opacity=".45" letter-spacing="1">
        <text x="150" y="98" text-anchor="middle">OLD RIYADH</text>
        <text x="150" y="270" text-anchor="middle">WADI HANIFAH</text>
      </g>
    </svg>`;
  }

  SCREENS.cities = ({ toast, params }) => {
    const districts = clone(M.districts);
    const citizens = clone(M.citizens);
    let selectedId = districts[0].id;
    if (params.get('district') && districts.some((d) => d.id === params.get('district'))) selectedId = params.get('district');
    let pending = {};
    districts.forEach((d) => { pending[d.id] = d.budget; });
    let msg = { text: '', err: false };
    const heard = {};
    const cur = () => districts.find((d) => d.id === selectedId) || districts[0];

    const html = `<div class="city-grid">
      <section class="plan-panel" aria-label="City plan of Riyadh">
        <div class="plan-title-row"><span class="kicker">City Plan · Riyadh</span><span class="panel-no">Plate 6</span></div>
        <div class="plan-frame"><div class="plan" id="planBox" role="group" aria-label="Districts of Riyadh"></div></div>
        <div class="plan-legend"><span><b id="cityTotalPop">—</b> residents</span><span>Five districts</span><span>Budget <b>1.4M</b> line</span></div>
      </section>
      <section class="district-panel" id="distBox" aria-label="District dossier"></section>
      <section class="citizens" aria-label="Citizens' voices">
        <div class="cit-head"><span class="kicker">Voices of the City</span><span class="cit-count" id="citCount">3 heard</span></div>
        <div class="cit-list" id="citList"></div>
      </section>
    </div>`;
    view.innerHTML = pageShell('cities', html);
    const root = $('.page', view);
    const planBox = $('#planBox', root), distBox = $('#distBox', root), citList = $('#citList', root);
    const totalPopEl = $('#cityTotalPop', root), citCountEl = $('#citCount', root);

    function paintPlan() {
      planBox.innerHTML = `${planSvg()}${districts.map((d) => `<button class="dblock tone-${esc(d.tone)}${d.id === selectedId ? ' is-active' : ''}" type="button" data-district="${d.id}" style="left:${d.x}%;top:${d.y}%;width:${d.w}%;height:${d.h}%" aria-pressed="${d.id === selectedId}" aria-label="${esc(d.name)} · ${esc(d.kind)} · approval ${d.approval}% · unrest ${d.unrest}%">
          <span class="db-badge" aria-hidden="true">★</span>
          <span class="db-name">${esc(d.name)}</span>
          <span class="db-kind">${esc(d.kind)}</span>
        </button>`).join('')}`;
      totalPopEl.textContent = fmt(districts.reduce((a, d) => a + d.pop, 0));
    }
    function paintDossier(focusSel) {
      const d = cur();
      const p = pending[d.id] || d.budget;
      const b = BUDGETS[p];
      const cost = b.cost;
      const dirty = p !== d.budget;
      const short = M.meta.treasury < cost;
      distBox.innerHTML = `<div class="dist-kicker"><span class="kicker">District Dossier</span><span class="stamp ox">${esc(d.sub)}</span></div>
        <h2 class="dist-name">${esc(d.name)}</h2>
        <div class="dist-sub">${esc(d.kind)} district · <b>${esc(d.tone)} quarter</b></div>
        <div class="dist-pop"><span>Residents</span><b>${fmt(d.pop)}</b></div>
        <div class="bar-row">
          <div class="bar-top"><span>Approval</span><b>${d.approval}%</b></div>
          <span class="meter"><i style="width:${d.approval}%"></i></span>
        </div>
        <div class="bar-row">
          <div class="bar-top"><span>Unrest</span><b>${d.unrest}%</b></div>
          <span class="meter verm"><i style="width:${d.unrest}%"></i></span>
        </div>
        <div class="budget-label"><span>Allocation · 1958</span><em>${dirty ? `pending ${BUDGETS[d.budget].name} → ${b.name}` : `current ${BUDGETS[d.budget].name}`}</em></div>
        <div class="budget-row" role="group" aria-label="District budget tier">
          ${Object.keys(BUDGETS).map((k) => {
            const x = BUDGETS[k];
            const fx = `${x.approval ? `Approval ${signed(x.approval)}` : 'No change'} · Unrest ${signed(x.unrest)}`;
            return `<button class="budget-btn" type="button" data-budget="${k}" aria-pressed="${k === p}" title="${fx}">
              <b>${x.name}</b><span>${x.cost.toFixed(1)}M</span>
            </button>`;
          }).join('')}
        </div>
        <p class="fhint" id="budgetFx">${b.name} tier: ${b.approval ? `approval ${signed(b.approval)}` : 'approval held'} · unrest ${signed(b.unrest)} · ${cost.toFixed(1)}M from treasury.</p>
        <button class="btn ox block" type="button" data-apply ${dirty ? '' : 'disabled'}>${dirty ? (p === 'high' ? 'Allocate 1.4M · High' : p === 'low' ? 'Allocate 0.4M · Low' : 'Allocate 0.8M · Standard') : 'Allocation in force'}</button>
        <p class="dist-msg${msg.err ? ' err' : ''}" role="${msg.err ? 'alert' : 'status'}">${esc(msg.text || (dirty && short ? 'Treasury cannot cover this allocation.' : 'Choose a tier, then apply the allocation.'))}</p>`;
      if (focusSel) {
        const target = $(focusSel, distBox);
        if (target && !target.disabled) target.focus({ preventScroll: true });
      }
    }
    function paintCitizens(focusIdx) {
      citList.innerHTML = citizens.map((c, i) => `<article class="cit-card${heard[i] ? ' is-heard' : ''}">
          <div class="cit-top"><span class="cit-name">${esc(c.name)}</span><span class="cit-idx">No. ${i + 1}</span></div>
          <div class="cit-addr">${esc(c.job)} · ${esc(c.district)}</div>
          <p class="cit-quote">“${esc(c.quote)}”</p>
          <div class="cit-foot">
            <div class="cit-trust"><span>Trust</span><span class="meter ox"><i style="width:${c.trust}%"></i></span><b>${c.trust}</b></div>
            <button class="cit-hear" type="button" data-hear="${i}" aria-pressed="${!!heard[i]}"${heard[i] ? ' disabled' : ''}>${heard[i] ? 'Heard ✓' : 'Hear'}</button>
          </div>
          <p class="cit-foot-note">Needs ${c.needs}% · ${c.nearby} nearby petitions</p>
        </article>`).join('');
      const n = Object.keys(heard).length;
      citCountEl.textContent = `${n} of ${citizens.length} heard`;
      if (focusIdx != null) {
        const target = $(`.cit-hear[data-hear="${focusIdx}"]`, citList);
        if (target && !target.disabled) target.focus({ preventScroll: true });
      }
    }

    planBox.addEventListener('click', (e) => {
      const b = e.target.closest('[data-district]');
      if (!b) return;
      selectedId = b.dataset.district;
      msg = { text: '', err: false };
      paintPlan();
      paintDossier();
      const target = $(`[data-district="${selectedId}"]`, planBox);
      if (target) target.focus({ preventScroll: true });
    });
    distBox.addEventListener('click', (e) => {
      const d = cur();
      const bb = e.target.closest('[data-budget]');
      if (bb) {
        pending[d.id] = bb.dataset.budget;
        msg = { text: '', err: false };
        paintDossier(`[data-budget="${bb.dataset.budget}"]`);
        return;
      }
      const ap = e.target.closest('[data-apply]');
      if (!ap || ap.disabled) return;
      const p = pending[d.id];
      if (p === d.budget) return;
      const budget = BUDGETS[p];
      if (M.meta.treasury < budget.cost) {
        msg = { text: `Treasury short · ${budget.cost.toFixed(1)}M needed.`, err: true };
        paintDossier('[data-apply]');
        toast(`Treasury short · ${d.name} allocation needs ${budget.cost.toFixed(1)}M`);
        return;
      }
      M.meta.treasury = Math.round((M.meta.treasury - budget.cost) * 10) / 10;
      d.approval = clamp(d.approval + budget.approval, 25, 96);
      d.unrest = clamp(d.unrest + budget.unrest, 4, 65);
      d.budget = p;
      M.meta.unrest = M.nationalUnrest(districts);
      msg = { text: `${d.name} updated · ${budget.cost.toFixed(1)}M allocated.`, err: false };
      paintPlan();
      paintDossier('[data-apply]');
      const box = distBox;
      flashEl(box);
      toast(`${d.name} updated · ${budget.cost.toFixed(1)}M allocated`);
    });
    citList.addEventListener('click', (e) => {
      const h = e.target.closest('[data-hear]');
      if (!h || h.disabled) return;
      const i = Number(h.dataset.hear);
      const c = citizens[i];
      if (heard[i]) return;
      heard[i] = true;
      c.trust = clamp(c.trust + 2, 0, 100);
      paintCitizens(null);
      const target = $(`.cit-hear[data-hear="${i}"]`, citList);
      if (target) target.focus({ preventScroll: true });
      toast(`Heard ${c.name.split(' ')[0]} · trust +2`);
    });

    paintPlan();
    paintDossier();
    paintCitizens();
  };

  /* ================= ARMY ================= */

  const RANKS = (lv) => {
    if (lv >= 50) return { rank: 'Command Sergeant Major', chev: 5 };
    if (lv >= 40) return { rank: 'First Sergeant', chev: 4 };
    if (lv >= 30) return { rank: 'Master Sergeant', chev: 3 };
    if (lv >= 20) return { rank: 'Sergeant First Class', chev: 2 };
    if (lv >= 10) return { rank: 'Staff Sergeant', chev: 2 };
    return { rank: 'Sergeant', chev: 1 };
  };
  function chevronsSvg(n) {
    const count = Math.max(1, Math.min(5, n));
    const spacing = count <= 3 ? 5.1 : 3.7;
    const bottom = count <= 3 ? 19.5 : 21.4;
    const sw = count >= 5 ? 2.2 : 2.7;
    let paths = '';
    for (let i = 0; i < count; i++) {
      const y = bottom - i * spacing;
      paths += `<path d="M4.8 ${y.toFixed(1)} L13 ${(y - 6).toFixed(1)} L21.2 ${y.toFixed(1)}"/>`;
    }
    return `<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }
  function medalSvg(n, role) {
    const count = Math.max(1, Math.min(5, n));
    let d = '';
    for (let i = 0; i < count; i++) {
      const y = 20.4 - i * 3.6;
      d += `M10.6 ${y.toFixed(1)} L16 ${(y - 3.5).toFixed(1)} L21.4 ${y.toFixed(1)} `;
    }
    return `<svg class="medal" viewBox="0 0 32 36" fill="none" stroke="currentColor" stroke-linejoin="round" aria-hidden="true">
      <path d="M10 1.5 L13.5 8 L9.5 15 L5.5 8 Z" fill="#5b1420" stroke="none"/>
      <path d="M22 1.5 L18.5 8 L22.5 15 L26.5 8 Z" fill="#2f5a4c" stroke="none"/>
      <path d="M16 7.5l9.4 3.5v7.4c0 5.9-3.8 10-9.4 12.6-5.6-2.6-9.4-6.7-9.4-12.6V11z" fill="#f3ecdc" stroke-width="1.8"/>
      <path d="${d.trim()}" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="16" cy="29.5" r="2.6" fill="${role === 'Command' ? '#d5482f' : '#b8873a'}" stroke="#16130f" stroke-width="1"/>
    </svg>`;
  }
  const initialsOf = (name) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  SCREENS.army = ({ toast, params }) => {
    const soldiers = clone(M.soldiers);
    const divisions = clone(M.divisions);
    let selectedId = soldiers.some((s) => s.id === params.get('selected')) ? params.get('selected') : soldiers[0].id;
    let activeDivId = divisions.some((d) => d.id === params.get('division')) ? params.get('division') : divisions[0].id;
    let activeTab = params.get('tab') === 'divisions' ? 'divisions' : 'roster';
    const curSoldier = () => soldiers.find((s) => s.id === selectedId) || soldiers[0];
    const curDiv = () => divisions.find((d) => d.id === activeDivId) || divisions[0];

    const html = `<div class="army-grid">
      <section class="army-list-panel" aria-label="Order of battle">
        <div class="army-list-head"><span class="kicker">Order of Battle</span><span class="army-count" id="armyCount"></span></div>
        <div class="army-tabs" role="tablist" aria-label="Army register">
          <button class="tab-btn" type="button" role="tab" id="armyTabRoster" data-tab="roster" aria-selected="true" aria-controls="armyList" tabindex="0">Roster <span class="tab-n">12</span></button>
          <button class="tab-btn" type="button" role="tab" id="armyTabDiv" data-tab="divisions" aria-selected="false" aria-controls="armyList" tabindex="-1">Divisions <span class="tab-n">4</span></button>
          <span class="army-tab-note" id="armyNote"></span>
        </div>
        <div class="army-pane scroll" id="armyList" role="tabpanel" aria-labelledby="armyTabRoster"></div>
      </section>
      <section class="army-profile" id="armyProfile" aria-live="off"></section>
    </div>`;
    view.innerHTML = pageShell('army', html);
    const root = $('.page', view);
    const listEl = $('#armyList', root), profEl = $('#armyProfile', root), countEl = $('#armyCount', root), noteEl = $('#armyNote', root);
    const tabBtns = $$('.tab-btn', root);

    function paintList() {
      if (activeTab === 'roster') {
        listEl.innerHTML = `<div class="roster-grid">${soldiers.map((s) => `<button class="roster-row${s.id === selectedId ? ' is-active' : ''}${s.muted ? ' is-muted' : ''}" type="button" data-soldier="${s.id}" aria-pressed="${s.id === selectedId}" aria-label="${esc(s.name)} · Level ${s.level} ${esc(s.role)}${s.muted ? ' · muted' : ''}">
            <span class="r-level">${s.level}</span>
            <span class="r-main"><span class="r-name">${esc(s.name)}</span><span class="r-sub"><span class="r-tag">${esc(s.tag)}</span> · ${esc(s.role)}</span></span>
            <span class="r-mic" aria-hidden="true">${ICO(s.muted ? 'ico-mic-off' : 'ico-mic')}</span>
          </button>`).join('')}</div>`;
        countEl.textContent = `${soldiers.length} soldiers`;
        noteEl.textContent = `${soldiers.filter((s) => s.muted).length} muted`;
      } else {
        listEl.innerHTML = `<div class="division-list">${divisions.map((d) => `<button class="division-row${d.id === activeDivId ? ' is-active' : ''}" type="button" data-div="${d.id}" aria-pressed="${d.id === activeDivId}">
            <span class="div-main"><span class="div-name">${esc(d.name)}</span><span class="div-meta">${esc(d.sector)} · ${fmt(d.troops)} troops</span></span>
            <span class="div-meter" aria-hidden="true"><i style="width:${d.readiness}%"></i></span>
            <span class="div-pct">${d.readiness}%</span>
          </button>`).join('')}</div>`;
        countEl.textContent = `${divisions.length} commands`;
        noteEl.textContent = `${fmt(divisions.reduce((a, d) => a + d.troops, 0))} troops`;
      }
    }
    function paintProfile(focusSel) {
      if (activeTab === 'roster') {
        const s = curSoldier();
        const pct = Math.max(0, Math.min(100, (s.xp / s.xpMax) * 100));
        profEl.className = 'army-profile';
        profEl.innerHTML = `<div class="prof-head">
            <div class="prof-seal" aria-hidden="true">${esc(initialsOf(s.name))}</div>
            <div class="prof-main">
              <div class="prof-kicker"><span class="kicker">Soldier's File</span></div>
              <h2 class="prof-name">${esc(s.name)}</h2>
              <div class="prof-sub">${esc(s.tag)} · ${esc(s.role)} · <b>${esc(s.division)} Division</b></div>
            </div>
            <div class="prof-rank">
              ${medalSvg(s.chev, s.role)}
              <div class="prof-rank-text"><b>${esc(s.rank)}</b><span>Level <strong>${s.level}</strong> · ${s.chev} ${s.chev === 1 ? 'chevron' : 'chevrons'}</span></div>
            </div>
          </div>
          <div class="xp-row">
            <span class="xp-label">Experience</span>
            <span class="xp-track" role="progressbar" aria-label="Experience to next level" aria-valuemin="0" aria-valuemax="${s.xpMax}" aria-valuenow="${s.xp}"><i style="width:${pct.toFixed(1)}%"></i></span>
            <span class="xp-text">${fmt(s.xp)} / ${fmt(s.xpMax)} XP</span>
          </div>
          <div class="stat-grid" aria-label="Service record">
            <div class="stat-cell"><b>${fmt(s.kills)}</b><span>Kills</span></div>
            <div class="stat-cell"><b>${fmt(s.deaths)}</b><span>Deaths</span></div>
            <div class="stat-cell"><b>${s.kdr.toFixed(2)}</b><span>K / D</span></div>
            <div class="stat-cell"><b>${fmt(s.spm)}</b><span>Score / min</span></div>
            <div class="stat-cell"><b>${fmt(s.wins)}</b><span>Wins</span></div>
            <div class="stat-cell"><b>${fmt(s.matches)}</b><span>Matches</span></div>
          </div>
          <div class="prof-actions">
            <button class="btn ox" type="button" data-commend>Commend · +500 XP</button>
            <button class="btn ghost mute-btn" type="button" data-mute aria-pressed="${s.muted}" aria-label="${s.muted ? `Unmute ${esc(s.name)}` : `Mute ${esc(s.name)}`}">${ICO(s.muted ? 'ico-mic-off' : 'ico-mic')} ${s.muted ? 'Unmute' : 'Mute soldier'}</button>
            <span class="prof-chevrons" aria-hidden="true" style="margin-left:auto">${chevronsSvg(s.chev)}</span>
          </div>
          <p class="prof-note">${s.muted ? `${esc(s.name.split(' ')[0])} is muted in council and field channels.` : `File compiled at the Riyadh war office · ${esc(M.meta.date)}.`}</p>`;
      } else {
        const d = curDiv();
        profEl.className = 'army-profile is-division';
        profEl.innerHTML = `<div class="div-profile-head">
            <div>
              <div class="kicker">Division Standing</div>
              <h2 class="div-big">${esc(d.name)}</h2>
              <div class="div-sector">${esc(d.sector)} · ${fmt(d.troops)} troops</div>
            </div>
            <span class="stamp ${d.readiness >= 75 ? 'sage' : 'ox'}">${d.readiness >= 75 ? 'Ready' : 'Drilling'}</span>
          </div>
          <div class="readiness-row readiness-hi">
            <span class="xp-label">Readiness</span>
            <span class="xp-track" role="progressbar" aria-label="${esc(d.name)} readiness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${d.readiness}"><i style="width:${d.readiness}%"></i></span>
            <span class="readiness-big">${d.readiness}%</span>
          </div>
          <div class="div-stats">
            <div class="stat-cell"><b>${fmt(d.troops)}</b><span>Troops</span></div>
            <div class="stat-cell"><b>${d.readiness}%</b><span>Readiness</span></div>
            <div class="stat-cell"><b>${Math.max(1, Math.round(d.troops / 2100))}</b><span>Battalions</span></div>
          </div>
          <p class="division-note">${esc(d.name)} answers for ${esc(d.sector)}. Its readiness of ${d.readiness}% reflects drill, supply and the confidence of the rank and file.</p>
          <div class="div-actions">
            <button class="btn ox" type="button" data-drill>Order Readiness Drill</button>
            <button class="btn ghost" type="button" data-deploy>Deploy on Alert</button>
          </div>`;
      }
      if (focusSel) {
        const t = $(focusSel, profEl);
        if (t) t.focus({ preventScroll: true });
      }
    }
    function paintTabs() {
      tabBtns.forEach((b) => {
        const on = b.dataset.tab === activeTab;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
      });
      listEl.setAttribute('aria-labelledby', activeTab === 'roster' ? 'armyTabRoster' : 'armyTabDiv');
      listEl.scrollTop = 0;
    }
    function setTab(tab, opts = {}) {
      if (activeTab === tab) return;
      activeTab = tab === 'divisions' ? 'divisions' : 'roster';
      paintTabs(); paintList(); paintProfile();
      if (!opts.silent) toast(activeTab === 'divisions' ? 'Divisions · 4 commands' : 'Roster · 12 soldiers');
    }
    tabBtns.forEach((b, i) => {
      b.addEventListener('click', () => setTab(b.dataset.tab));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        let next = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabBtns.length) % tabBtns.length;
        if (e.key === 'Home') next = 0;
        if (e.key === 'End') next = tabBtns.length - 1;
        setTab(tabBtns[next].dataset.tab);
        tabBtns[next].focus();
      });
    });

    listEl.addEventListener('click', (e) => {
      const sr = e.target.closest('[data-soldier]');
      if (sr) {
        selectedId = sr.dataset.soldier;
        paintList(); paintProfile();
        const s = curSoldier();
        const t = $(`[data-soldier="${s.id}"]`, listEl);
        if (t) t.focus({ preventScroll: true });
        toast(`${s.name} · ${s.rank} · Level ${s.level}`);
        return;
      }
      const dr = e.target.closest('[data-div]');
      if (dr) {
        activeDivId = dr.dataset.div;
        paintList(); paintProfile();
        const t = $(`[data-div="${activeDivId}"]`, listEl);
        if (t) t.focus({ preventScroll: true });
        const d = curDiv();
        toast(`${d.name} · ${d.readiness}% ready`);
      }
    });
    profEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-mute]')) {
        const s = curSoldier();
        s.muted = !s.muted;
        paintList(); paintProfile('[data-mute]');
        flashEl(profEl);
        toast(s.muted ? `${s.name} muted` : `${s.name} unmuted`);
        return;
      }
      if (e.target.closest('[data-commend]')) {
        const s = curSoldier();
        s.xp += 500;
        let leveled = false;
        while (s.xp >= s.xpMax) {
          s.xp -= s.xpMax;
          s.level += 1;
          s.xpMax = Math.round((s.xpMax * 1.08) / 100) * 100;
          leveled = true;
        }
        const r = RANKS(s.level);
        s.rank = r.rank; s.chev = r.chev;
        paintList(); paintProfile('[data-commend]');
        flashEl(profEl);
        toast(leveled ? `Promoted · ${s.name} · Level ${s.level} ${s.rank}` : `Commended · ${s.name} · +500 XP`);
        return;
      }
      if (e.target.closest('[data-drill]')) {
        const d = curDiv();
        if (d.readiness >= 100) {
          toast(`${d.name} already at peak readiness`);
          return;
        }
        d.readiness = clamp(d.readiness + 6, 0, 100);
        paintList(); paintProfile('[data-drill]');
        flashEl(profEl);
        toast(`${d.name} drill complete · readiness ${d.readiness}%`);
        return;
      }
      if (e.target.closest('[data-deploy]')) {
        const d = curDiv();
        toast(`${d.name} deployed · ${fmt(d.troops)} troops on alert`);
        flashEl(profEl);
      }
    });

    paintTabs();
    paintList();
    paintProfile();
  };

  /* ================= STATE — Crisis Desk ================= */

  const PROV_LABEL = { riyadh: 'lab-b', qassim: 'lab-t', eastern: 'lab-r', hejaz: 'lab-l', asir: 'lab-l', tabuk: 'lab-r', hail: 'lab-t', najran: 'lab-b' };

  function stateMapSvg() {
    return `<svg viewBox="0 0 360 300" role="img" aria-label="Map of the eight provinces of the Kingdom">
      <defs>
        <pattern id="cStSea" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="7" stroke="#3c5d57" stroke-width=".8" opacity=".45"/></pattern>
        <pattern id="cStLand" width="4.5" height="4.5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r=".8" fill="#5b1420" opacity=".24"/></pattern>
      </defs>
      <rect width="360" height="300" fill="#c3d0c7"/>
      <rect width="360" height="300" fill="url(#cStSea)"/>
      <path d="M70 30 L130 16 L190 30 L228 52 L276 64 L312 98 L326 140 L312 184 L288 218 L252 250 L204 268 L152 268 L122 252 L98 270 L72 244 L52 208 L46 160 L60 116 L48 78 Z" fill="#ece1ca" stroke="#16130f" stroke-width="2" stroke-linejoin="round"/>
      <path d="M70 30 L130 16 L190 30 L228 52 L276 64 L312 98 L326 140 L312 184 L288 218 L252 250 L204 268 L152 268 L122 252 L98 270 L72 244 L52 208 L46 160 L60 116 L48 78 Z" fill="url(#cStLand)"/>
      <g fill="none" stroke="#16130f" stroke-width=".9" stroke-dasharray="2 3" opacity=".42">
        <path d="M86 92 C132 84 180 92 246 78"/>
        <path d="M70 140 C120 132 170 140 232 130 C270 124 294 124 314 132"/>
        <path d="M72 186 C122 180 170 186 226 180 C262 176 286 178 304 184"/>
        <path d="M104 222 C140 216 176 220 216 214 C246 210 268 212 282 218"/>
        <path d="M128 86 L120 136 M212 78 L204 134 M128 136 L118 186 M206 134 L214 182 M158 208 L164 256 M122 186 L158 208 M214 182 L162 208 M216 214 L164 256"/>
      </g>
      <g font-family="Cinzel, Georgia, serif" fill="#16130f" text-anchor="middle" opacity=".5" font-weight="700">
        <text x="182" y="122" font-size="9" letter-spacing="2.5">NAJD</text>
        <text x="276" y="150" font-size="7.5" letter-spacing="1.4">EASTERN</text>
        <text x="94" y="168" font-size="7.5" letter-spacing="1.4" transform="rotate(-66 94 168)">HEJAZ</text>
        <text x="142" y="202" font-size="7" letter-spacing="1.2">ASIR</text>
        <text x="172" y="274" font-size="7" letter-spacing="1.2">NAJRAN</text>
        <text x="60" y="252" font-size="7" letter-spacing="1.2" transform="rotate(-62 60 252)">RED SEA</text>
        <text x="330" y="110" font-size="7" letter-spacing="1.2" transform="rotate(62 330 110)">GULF</text>
      </g>
      <g transform="translate(330 30)" stroke="#16130f" fill="#16130f">
        <circle r="13" fill="#f3ecdc" stroke-width=".9"/>
        <path d="M0 -10 L3.2 0 L0 10 L-3.2 0 Z" fill="#5b1420"/><path d="M0 -10 L3.2 0 L0 0 Z" fill="#16130f"/>
        <circle r="1.5" fill="#f3ecdc" stroke="none"/>
        <text y="-16" font-family="Cinzel, Georgia, serif" font-size="7" font-weight="700" text-anchor="middle" stroke="none">N</text>
      </g>
      <g transform="translate(14 284)">
        <path d="M0 0 H56 M0 -3 V3 M28 -3 V3 M56 -3 V3" stroke="#16130f" stroke-width="1" fill="none"/>
        <text x="0" y="-5" font-family="Cinzel, Georgia, serif" font-size="6.5" font-weight="700" fill="#16130f" letter-spacing=".8">0 — 300 KM</text>
      </g>
      <rect x="3" y="3" width="354" height="294" fill="none" stroke="#16130f" stroke-width="1" opacity=".35"/>
    </svg>`;
  }

  SCREENS.state = ({ toast, params, signal }) => {
    const provinces = clone(M.provinces);
    const factions = clone(M.factions);
    const directives = clone(M.directives);
    const S = {
      selectedId: provinces.some((p) => p.id === params.get('province')) ? params.get('province') : provinces[0].id,
      factionId: factions.some((f) => f.id === params.get('faction')) ? params.get('faction') : factions[0].id,
      tab: params.get('tab') === 'factions' ? 'factions' : 'provinces',
      stability: M.meta.stability,
      treasury: M.meta.treasury,
      policies: new Set(),
    };
    if (params.get('directives')) params.get('directives').split(',').map((x) => x.trim()).forEach((id) => { if (directives.some((d) => d.id === id)) S.policies.add(id); });
    let overviewOpen = false;
    let lastFocus = null;

    const pro = () => provinces.find((p) => p.id === S.selectedId) || provinces[0];
    const fac = () => factions.find((f) => f.id === S.factionId) || factions[0];
    const round1 = (n) => Math.round(n * 10) / 10;

    const html = `<div class="state-grid">
        <section class="state-col col-list" aria-label="Provinces and factions">
          <div class="state-tabs" role="tablist" aria-label="Interior register">
            <button class="tab-btn" type="button" role="tab" id="stTabProv" data-sttab="provinces" aria-selected="true" aria-controls="stateList" tabindex="0">Provinces <span class="tab-n">8</span></button>
            <button class="tab-btn" type="button" role="tab" id="stTabFac" data-sttab="factions" aria-selected="false" aria-controls="stateList" tabindex="-1">Factions <span class="tab-n">5</span></button>
          </div>
          <div class="list-scroll scroll" id="stateList" role="tabpanel" aria-labelledby="stTabProv"></div>
          <button class="btn ghost overview-btn" type="button" id="overviewBtn" aria-haspopup="dialog" aria-expanded="false">Internal Security Overview ${ICO('ico-chev', 'ico')}</button>
        </section>
        <section class="state-col col-map" aria-label="Province survey">
          <div class="prov-map"><div class="prov-map-inner" id="provMapInner">${stateMapSvg()}<div id="provNodes"></div></div></div>
          <div class="prov-dossier" id="provDossier"></div>
        </section>
        <section class="state-col col-ballot" aria-label="Directive ballot">
          <div class="directive-panel">
            <div class="dp-head"><span class="kicker">Directive Ballot</span><span class="dp-pending" id="dirPending" hidden>Pending · 0</span></div>
            <div class="directives" id="directives" role="group" aria-label="Directives to enforce"></div>
            <div class="shift-box">
              <div class="shift-head"><span>Projected Shift</span><em>if enforced now</em></div>
              <div class="shift-cells">
                <div class="shift-cell"><span>Stability</span><b id="shiftStab">+0</b></div>
                <div class="shift-cell"><span>Unrest</span><b id="shiftUnrest">+0</b></div>
                <div class="shift-cell"><span>Treasury</span><b id="shiftTreasury">0.0M</b></div>
              </div>
            </div>
            <div class="dp-apply-row">
              <button class="btn ox" type="button" id="applyBtn" disabled>Enforce Selected</button>
              <span class="dp-apply-note" id="applyNote">None selected</span>
            </div>
            <div class="dp-footer">
              <button class="btn ghost" type="button" id="deployBtn">${ICO('ico-chev', 'ico')} Deploy Guard <small>−0.4M</small></button>
              <button class="btn ghost" type="button" id="broadcastBtn">${ICO('ico-send', 'ico')} Broadcast <small>−0.2M</small></button>
            </div>
          </div>
        </section>
      </div>
      <div class="modal-layer" id="overviewLayer" hidden>
        <div class="modal-scrim" id="overviewScrim" aria-hidden="true"></div>
        <div class="proof-sheet" id="overviewDialog" role="dialog" aria-modal="true" aria-labelledby="ovTitle" tabindex="-1">
          <div class="proof-head">
            <div><div class="kicker">Interior Ministry · Proof Sheet</div><h2 class="proof-title" id="ovTitle">Internal Security Overview</h2></div>
            <span class="stamp proof-stamp">For the King's Eyes</span>
            <button class="proof-close" type="button" id="overviewClose" aria-label="Close internal security overview">${ICO('ico-close', 'ico')}</button>
          </div>
          <div class="proof-tiles">
            <div class="proof-tile"><span>Provinces</span><b id="ovProvinces">8</b></div>
            <div class="proof-tile"><span>Avg. loyalty</span><b class="ox" id="ovLoyalty">—</b></div>
            <div class="proof-tile"><span>Avg. unrest</span><b id="ovUnrest">—</b></div>
            <div class="proof-tile"><span>Total garrison</span><b id="ovGarrison">—</b></div>
          </div>
          <div class="proof-table" id="ovTable"></div>
          <div class="proof-foot">
            <p>Compiled 14 March 1958 at 21:41 · Interior Ministry, Riyadh.</p>
            <button class="btn ox" type="button" id="overviewDone">Return to Control</button>
          </div>
        </div>
      </div>`;
    view.innerHTML = pageShell('state', html);
    const root = $('.page', view);
    const listEl = $('#stateList', root), nodesEl = $('#provNodes', root), mapInner = $('#provMapInner', root);
    const dosEl = $('#provDossier', root), dirsEl = $('#directives', root);
    const pendingEl = $('#dirPending', root), applyBtn = $('#applyBtn', root), applyNote = $('#applyNote', root);
    const shiftStab = $('#shiftStab', root), shiftUnrest = $('#shiftUnrest', root), shiftTreasury = $('#shiftTreasury', root);
    const deployBtn = $('#deployBtn', root), broadcastBtn = $('#broadcastBtn', root);
    const overviewBtn = $('#overviewBtn', root), layer = $('#overviewLayer', root), dialog = $('#overviewDialog', root);
    const tabBtns = $$('.tab-btn[data-sttab]', root);

    function syncMeta() {
      M.meta.stability = S.stability;
      M.meta.treasury = S.treasury;
      M.meta.unrest = M.nationalUnrest(provinces);
    }
    function paintTabs() {
      const isProv = S.tab === 'provinces';
      tabBtns.forEach((b) => {
        const on = b.dataset.sttab === S.tab;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
      });
      listEl.setAttribute('aria-labelledby', isProv ? 'stTabProv' : 'stTabFac');
      listEl.scrollTop = 0;
    }
    function paintList() {
      if (S.tab === 'provinces') {
        listEl.innerHTML = `<div class="prov-list">${provinces.map((p) => {
          const st = M.statusOf(p.unrest);
          const on = p.id === S.selectedId;
          return `<button class="prov-row${on ? ' is-active' : ''}" type="button" data-prov="${p.id}" aria-pressed="${on}" title="${esc(p.name)} · loyalty ${p.loyalty}% · unrest ${p.unrest}% · garrison ${fmt(p.garrison)}">
              <span class="prov-dot is-${st.key}" aria-hidden="true"></span>
              <span class="prov-name">${esc(p.name)}</span>
              <span class="prov-bar" aria-hidden="true"><i style="width:${p.loyalty}%"></i></span>
              <span class="prov-loy">${p.loyalty}%</span>
            </button>`;
        }).join('')}</div>`;
      } else {
        listEl.innerHTML = `<div class="fac-list">${factions.map((f) => {
          const on = f.id === S.factionId;
          return `<button class="fac-row${on ? ' is-active' : ''}" type="button" data-fac="${f.id}" aria-pressed="${on}">
              <span class="fac-top"><span class="fac-name">${esc(f.name)}</span><span class="fac-pct">${f.support}%</span></span>
              <span class="fac-bar" aria-hidden="true"><i style="width:${f.support}%"></i></span>
              <span class="fac-sub">${esc(f.leader)} · ${esc(f.stance)}</span>
            </button>`;
        }).join('')}</div>`;
      }
    }
    function paintNodes() {
      nodesEl.innerHTML = provinces.map((p) => {
        const st = M.statusOf(p.unrest);
        const on = S.tab === 'provinces' && p.id === S.selectedId;
        return `<button class="pnode ${PROV_LABEL[p.id] || 'lab-r'}${on ? ' is-active' : ''}" type="button" data-node="${p.id}" style="left:${p.x}%;top:${p.y}%" aria-pressed="${on}" aria-label="${esc(p.name)}: loyalty ${p.loyalty}%, unrest ${p.unrest}%, garrison ${fmt(p.garrison)}">
            <span class="pnode-dot is-${st.key}"></span><span class="pnode-lab">${esc(p.short || p.name)}</span>
          </button>`;
      }).join('');
    }
    function paintDossier() {
      if (S.tab === 'provinces') {
        const p = pro();
        const st = M.statusOf(p.unrest);
        dosEl.innerHTML = `<div class="pd-top"><span class="pd-name">${esc(p.name)}</span><span class="pd-status is-${st.key}"><i></i>${st.label}</span></div>
          <div class="pd-gov">Gov. ${esc(p.gov)}</div>
          <div class="pd-grid">
            <div class="pd-cell"><span>Loyalty</span><b>${p.loyalty}%</b><span class="meter pd-bar"><i style="width:${p.loyalty}%"></i></span></div>
            <div class="pd-cell"><span>Unrest</span><b class="${p.unrest >= 32 ? 'hot' : ''}">${p.unrest}%</b><span class="meter verm pd-bar"><i style="width:${p.unrest}%"></i></span></div>
            <div class="pd-cell"><span>Garrison</span><b>${fmt(p.garrison)}</b></div>
          </div>`;
      } else {
        const f = fac();
        const cls = f.stance === 'Dissident' ? 'is-tense' : f.stance === 'Traditionalist' || f.stance === 'Reformist' ? 'is-watch' : 'is-calm';
        const standing = f.support >= 30 ? 'Dominant bloc' : f.support >= 15 ? 'Contending bloc' : 'Marginal voice';
        dosEl.innerHTML = `<div class="pd-top"><span class="pd-name">${esc(f.name)}</span><span class="pd-status ${cls}"><i></i>${esc(f.stance)}</span></div>
          <div class="fd-leader">${esc(f.leader)} · ${standing}</div>
          <div class="pd-grid">
            <div class="pd-cell"><span>Support</span><b>${f.support}%</b><span class="meter ox pd-bar"><i style="width:${f.support}%"></i></span></div>
            <div class="pd-cell"><span>Stance</span><b style="font-size:9.5px">${esc(f.stance)}</b></div>
            <div class="pd-cell"><span>Court pull</span><b style="font-size:9.5px">${f.support >= 24 ? 'Strong' : f.support >= 12 ? 'Moderate' : 'Slight'}</b></div>
          </div>`;
      }
    }
    function paintDirs() {
      dirsEl.innerHTML = directives.map((d) => {
        const on = S.policies.has(d.id);
        const sCls = d.stability > 0 ? 'up' : d.stability < 0 ? 'down' : '';
        const uCls = d.unrest < 0 ? 'up' : d.unrest > 0 ? 'down' : '';
        const tCls = d.treasury > 0 ? 'up' : d.treasury < 0 ? 'down' : '';
        return `<button class="dir-row${on ? ' is-on' : ''}" type="button" data-dir="${d.id}" aria-pressed="${on}">
            <span class="dir-check" aria-hidden="true">${ICO('ico-check', 'ico')}</span>
            <span class="dir-text"><span class="dir-name">${esc(d.name)}</span><span class="dir-blurb">${esc(d.blurb)}</span></span>
            <span class="dir-fx"><b class="${sCls}">${signed(d.stability)}</b> stab · <b class="${uCls}">${signed(d.unrest)}</b> unrest · <b class="${tCls}">${signedMoney(d.treasury)}</b></span>
          </button>`;
      }).join('');
    }
    function sums() {
      const sum = { stability: 0, unrest: 0, treasury: 0, loyalty: 0 };
      directives.forEach((d) => {
        if (!S.policies.has(d.id)) return;
        sum.stability += d.stability; sum.unrest += d.unrest; sum.treasury += d.treasury; sum.loyalty += d.loyalty;
      });
      return sum;
    }
    function paintPending() {
      const sum = sums();
      const n = S.policies.size;
      shiftStab.textContent = signed(sum.stability);
      shiftStab.className = sum.stability > 0 ? 'is-good' : sum.stability < 0 ? 'is-bad' : '';
      shiftUnrest.textContent = signed(sum.unrest);
      shiftUnrest.className = sum.unrest < 0 ? 'is-good' : sum.unrest > 0 ? 'is-bad' : '';
      shiftTreasury.textContent = signedMoney(sum.treasury);
      shiftTreasury.className = sum.treasury > 0 ? 'is-good' : sum.treasury < 0 ? 'is-bad' : '';
      pendingEl.hidden = n === 0;
      pendingEl.textContent = `Pending · ${n}`;
      applyBtn.disabled = n === 0;
      applyNote.textContent = n === 0 ? 'None selected' : `${n} of ${directives.length} selected`;
    }
    function paintOverview() {
      $('#ovProvinces', root).textContent = String(provinces.length);
      $('#ovLoyalty', root).textContent = `${M.avgLoyalty(provinces)}%`;
      $('#ovUnrest', root).textContent = `${M.nationalUnrest(provinces)}%`;
      $('#ovGarrison', root).textContent = fmt(M.totalGarrison(provinces));
      $('#ovTable', root).innerHTML = `<div class="proof-tr th" aria-hidden="true"><span>No.</span><span>Province</span><span>Governor</span><span class="pt-num">Loyal</span><span class="pt-num">Unrest</span><span class="pt-num">Garrison</span><span>Status</span></div>
        ${provinces.map((p, i) => {
          const st = M.statusOf(p.unrest);
          return `<div class="proof-tr${p.id === S.selectedId ? ' is-active' : ''}">
            <span class="pt-n">${String(i + 1).padStart(2, '0')}</span>
            <span class="pt-name">${esc(p.name)}</span>
            <span class="pt-gov">${esc(p.gov)}</span>
            <span class="pt-num">${p.loyalty}%</span>
            <span class="pt-num">${p.unrest}%</span>
            <span class="pt-num">${fmt(p.garrison)}</span>
            <span class="pt-stat is-${st.key}"><i></i>${st.label}</span>
          </div>`;
        }).join('')}`;
    }
    function paintAll() {
      paintTabs(); paintList(); paintNodes(); paintDossier(); paintDirs(); paintPending(); paintOverview();
    }
    function setTab(tab, opts = {}) {
      const next = tab === 'factions' ? 'factions' : 'provinces';
      if (S.tab === next) return;
      S.tab = next;
      paintTabs(); paintList(); paintDossier();
      if (!opts.silent) toast(next === 'factions' ? 'Viewing political factions' : 'Viewing eight provinces');
    }
    function selectProvince(id, opts = {}) {
      const p = provinces.find((x) => x.id === id);
      if (!p) return;
      if (S.tab !== 'provinces') setTab('provinces', { silent: true });
      S.selectedId = id;
      paintTabs(); paintList(); paintNodes(); paintDossier();
      flashEl(dosEl);
      if (opts.focusSel) {
        const t = $(opts.focusSel, root);
        if (t) t.focus({ preventScroll: true });
      }
      if (opts.toast) toast(`${p.name} selected · loyalty ${p.loyalty}% · unrest ${p.unrest}%`);
    }
    function selectFaction(id) {
      const f = factions.find((x) => x.id === id);
      if (!f) return;
      S.factionId = id;
      paintList(); paintDossier();
      const t = $(`[data-fac="${id}"]`, listEl);
      if (t) t.focus({ preventScroll: true });
      flashEl(dosEl);
      toast(`${f.name} · ${f.support}% support · ${f.stance}`);
    }

    tabBtns.forEach((b) => {
      b.addEventListener('click', () => setTab(b.dataset.sttab));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = b.dataset.sttab === 'provinces' ? 'factions' : 'provinces';
        setTab(next);
        const t = $(`[data-sttab="${next}"]`, root);
        if (t) t.focus();
      });
    });
    listEl.addEventListener('click', (e) => {
      const r = e.target.closest('[data-prov]');
      if (r) { selectProvince(r.dataset.prov, { toast: true, focusSel: `[data-prov="${r.dataset.prov}"]` }); return; }
      const f = e.target.closest('[data-fac]');
      if (f) selectFaction(f.dataset.fac);
    });
    nodesEl.addEventListener('click', (e) => {
      const n = e.target.closest('[data-node]');
      if (!n) return;
      const wasFac = S.tab === 'factions';
      selectProvince(n.dataset.node, { toast: true, focusSel: wasFac ? null : `[data-node="${n.dataset.node}"]` });
      if (wasFac) { const t = $(`[data-node="${S.selectedId}"]`, root); if (t) t.focus({ preventScroll: true }); }
    });
    dirsEl.addEventListener('click', (e) => {
      const r = e.target.closest('[data-dir]');
      if (!r) return;
      const id = r.dataset.dir;
      if (S.policies.has(id)) S.policies.delete(id); else S.policies.add(id);
      paintDirs(); paintPending();
      const t = $(`[data-dir="${id}"]`, dirsEl);
      if (t) t.focus({ preventScroll: true });
    });
    applyBtn.addEventListener('click', () => {
      const n = S.policies.size;
      if (!n) return;
      const sum = sums();
      if (S.treasury + sum.treasury < 0) {
        toast('Treasury cannot cover these directives');
        return;
      }
      S.stability = clamp(S.stability + sum.stability, 0, 100);
      S.treasury = Math.max(0, round1(S.treasury + sum.treasury));
      provinces.forEach((p) => {
        p.unrest = clamp(p.unrest + sum.unrest, 0, 100);
        p.loyalty = clamp(p.loyalty + sum.loyalty, 0, 100);
      });
      S.policies.clear();
      syncMeta();
      paintAll();
      applyBtn.focus({ preventScroll: true });
      flashEl(dosEl);
      toast(`${n} directive${n > 1 ? 's' : ''} enforced · Stability ${S.stability}% · Treasury ${S.treasury.toFixed(1)}M`);
    });
    deployBtn.addEventListener('click', () => {
      const p = pro();
      if (S.treasury < 0.4) {
        toast('Treasury insufficient · guard deployment needs 0.4M');
        return;
      }
      S.treasury = Math.max(0, round1(S.treasury - 0.4));
      p.garrison += 500;
      p.loyalty = clamp(p.loyalty + 1, 0, 100);
      p.unrest = clamp(p.unrest - 2, 0, 100);
      syncMeta();
      paintAll();
      flashEl(dosEl);
      toast(`500 guards deployed to ${p.name} · −0.4M`);
    });
    broadcastBtn.addEventListener('click', () => {
      if (S.treasury < 0.2) {
        toast('Treasury insufficient · broadcast needs 0.2M');
        return;
      }
      S.treasury = Math.max(0, round1(S.treasury - 0.2));
      S.stability = clamp(S.stability + 2, 0, 100);
      provinces.forEach((p) => { p.unrest = clamp(p.unrest - 1, 0, 100); });
      syncMeta();
      paintAll();
      flashEl(dosEl);
      toast(`Royal address broadcast · Stability ${S.stability}% · −0.2M`);
    });

    /* ---- Overview sheet ---- */
    function focusables() {
      return $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', dialog)
        .filter((el) => el.getClientRects().length > 0);
    }
    function openOverview(opts = {}) {
      if (overviewOpen) return;
      overviewOpen = true;
      lastFocus = document.activeElement;
      paintOverview();
      layer.hidden = false;
      overviewBtn.setAttribute('aria-expanded', 'true');
      if (opts.focus !== false) {
        const t = $('#overviewClose', root);
        if (t) t.focus({ preventScroll: true });
      }
    }
    function closeOverview(opts = {}) {
      if (!overviewOpen) return;
      overviewOpen = false;
      layer.hidden = true;
      overviewBtn.setAttribute('aria-expanded', 'false');
      if (opts.focus !== false) {
        const t = lastFocus && document.contains(lastFocus) && lastFocus !== document.body ? lastFocus : overviewBtn;
        if (t && !t.closest('#overviewLayer')) t.focus({ preventScroll: true });
        else overviewBtn.focus({ preventScroll: true });
      }
    }
    overviewBtn.addEventListener('click', () => openOverview());
    $('#overviewClose', root).addEventListener('click', () => closeOverview());
    $('#overviewScrim', root).addEventListener('click', () => closeOverview());
    $('#overviewDone', root).addEventListener('click', () => {
      closeOverview({ focus: false });
      overviewBtn.focus({ preventScroll: true });
      toast('Returned to State Control');
    });
    layer.addEventListener('pointerdown', (e) => {
      if (e.target === layer) closeOverview();
    });
    document.addEventListener('keydown', (e) => {
      if (!overviewOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeOverview();
        return;
      }
      if (e.key !== 'Tab') return;
      const f = focusables();
      if (!f.length) { e.preventDefault(); dialog.focus(); return; }
      const first = f[0], last = f[f.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !dialog.contains(active)) { e.preventDefault(); last.focus(); }
      } else if (active === last || !dialog.contains(active)) {
        e.preventDefault(); first.focus();
      }
    }, { signal });

    paintAll();
    if (params.get('overview') === '1') openOverview();
  };

  /* ================= boot ================= */

  function initialScreen() {
    const q = (params.get('screen') || '').toLowerCase();
    if (SCREEN_IDS.includes(q)) return q;
    const h = hashScreen();
    if (h) return h;
    return 'home';
  }

  const startId = initialScreen();
  renderScreen(startId);
  syncHash(startId);

  const bootToast = params.get('toast');
  if (bootToast) {
    if (body.classList.contains('instant')) toast(bootToast);
    else setTimeout(() => toast(bootToast), 180);
  }
})();
