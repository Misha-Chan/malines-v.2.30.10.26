(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const device = $('#device');
  const toastEl = $('#toast');
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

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

  /* ================= State data ================= */

  const PROVINCES = [
    { id: 'riyadh',   name: 'Riyadh',           short: 'Riyadh',  gov: 'Fahad Al-Sudairi',       x: 194, y: 156, loyalty: 84, unrest: 10, garrison: 2400 },
    { id: 'qassim',   name: 'Qassim',           short: 'Qassim',  gov: 'Abdulrahman Al-Bassam',  x: 154, y: 126, loyalty: 74, unrest: 18, garrison: 1100 },
    { id: 'eastern',  name: 'Eastern Province', short: 'Eastern', gov: 'Saud Al-Jiluwi',         x: 246, y: 146, loyalty: 68, unrest: 24, garrison: 1600 },
    { id: 'hejaz',    name: 'Hejaz',            short: 'Hejaz',   gov: 'Abdullah Al-Faisal',     x: 104, y: 172, loyalty: 60, unrest: 33, garrison: 1400 },
    { id: 'asir',     name: 'Asir',             short: 'Asir',    gov: 'Turki Al-Madi',          x: 134, y: 210, loyalty: 64, unrest: 26, garrison: 900 },
    { id: 'tabuk',    name: 'Tabuk',            short: 'Tabuk',   gov: 'Khalid Al-Qahtani',      x: 88,  y: 88,  loyalty: 78, unrest: 14, garrison: 500 },
    { id: 'hail',     name: 'Hail',             short: 'Hail',    gov: 'Mishal Al-Rashid',       x: 126, y: 86,  loyalty: 70, unrest: 20, garrison: 500 },
    { id: 'najran',   name: 'Najran',           short: 'Najran',  gov: 'Sultan Al-Yami',         x: 170, y: 234, loyalty: 38, unrest: 47, garrison: 300 },
  ];

  const FACTIONS = [
    { id: 'court',     name: 'Royal Court',      leader: 'Prince Faisal',   stance: 'Loyalist',       support: 38 },
    { id: 'merchants', name: 'Najd Merchants',   leader: 'Al-Rajhi Houses', stance: 'Pragmatist',     support: 24 },
    { id: 'sheikhs',   name: 'Tribal Sheikhs',   leader: 'Mutair & Ajman',  stance: 'Traditionalist', support: 19 },
    { id: 'notables',  name: 'Hijazi Notables',  leader: 'Jeddah Council',  stance: 'Reformist',      support: 12 },
    { id: 'labor',     name: 'Labor Guilds',     leader: 'Oil Workers',     stance: 'Dissident',      support: 7 },
  ];

  const DIRECTIVES = [
    { id: 'grain',  name: 'Grain Subsidy',   stability: 4, unrest: -3, treasury: -0.8, loyalty: 0 },
    { id: 'tribes', name: 'Tribal Council',  stability: 3, unrest: -2, treasury: -0.3, loyalty: 1 },
    { id: 'oil',    name: 'Oil Concessions', stability: 1, unrest: 2,  treasury: 1.6,  loyalty: 0 },
    { id: 'radio',  name: 'State Radio',     stability: 2, unrest: -1, treasury: -0.5, loyalty: 0 },
  ];

  const store = window.Malines ? window.Malines.store : null;
  const savedState = store && store.state ? store.state : null;
  const savedTreasury = store && Number.isFinite(store.treasury) ? store.treasury : 48.2;
  const savedFaction = savedState && FACTIONS.some((f) => f.id === savedState.factionId)
    ? savedState.factionId : 'court';

  const state = {
    selectedId: savedState && PROVINCES.some((p) => p.id === savedState.selectedId) ? savedState.selectedId : 'riyadh',
    stability: savedState && Number.isFinite(savedState.stability) ? clamp(savedState.stability, 0, 100) : 68,
    treasury: Math.max(0, savedTreasury),
    policies: new Set(savedState && Array.isArray(savedState.policies)
      ? savedState.policies.filter((id) => DIRECTIVES.some((d) => d.id === id)) : []),
    tab: savedState && savedState.tab === 'factions' ? 'factions' : 'provinces',
    factionId: savedFaction,
  };

  if (savedState && savedState.provinces) {
    for (const p of PROVINCES) {
      const rec = savedState.provinces[p.id];
      if (!rec) continue;
      if (Number.isFinite(rec.loyalty)) p.loyalty = clamp(rec.loyalty, 0, 100);
      if (Number.isFinite(rec.unrest)) p.unrest = clamp(rec.unrest, 0, 100);
      if (Number.isFinite(rec.garrison)) p.garrison = Math.max(0, rec.garrison);
    }
  }

  function saveState() {
    if (!store || !window.Malines) return;
    const provinces = {};
    for (const p of PROVINCES) {
      provinces[p.id] = { loyalty: p.loyalty, unrest: p.unrest, garrison: p.garrison };
    }
    store.treasury = state.treasury;
    store.state = Object.assign({}, store.state, {
      selectedId: state.selectedId,
      stability: state.stability,
      treasury: state.treasury,
      policies: Array.from(state.policies),
      factionId: state.factionId,
      tab: state.tab,
      provinces,
    });
    window.Malines.saveStore();
  }

  /* ================= DOM refs ================= */
  const hudStability = $('#hudStability');
  const hudUnrest = $('#hudUnrest');
  const hudTreasury = $('#hudTreasury');
  const tabProvinces = $('#tabProvinces');
  const tabFactions = $('#tabFactions');
  const provinceList = $('#provinceList');
  const factionList = $('#factionList');
  const mapNodes = $('#mapNodes');
  const rdDot = $('#rdDot');
  const rdName = $('#rdName');
  const rdSub = $('#rdSub');
  const rdLoyalty = $('#rdLoyalty');
  const rdUnrest = $('#rdUnrest');
  const rdGarrison = $('#rdGarrison');
  const dirPending = $('#dirPending');
  const directivesEl = $('#directives');
  const shiftStability = $('#shiftStability');
  const shiftUnrest = $('#shiftUnrest');
  const shiftTreasury = $('#shiftTreasury');
  const applyBtn = $('#applyBtn');
  const deployBtn = $('#deployBtn');
  const broadcastBtn = $('#broadcastBtn');
  const overviewBtn = $('#overviewBtn');
  const overviewScrim = $('#overviewScrim');
  const overviewSheet = $('#overviewSheet');
  const overviewClose = $('#overviewClose');
  const overviewDone = $('#overviewDone');
  const ovProvinces = $('#ovProvinces');
  const ovLoyalty = $('#ovLoyalty');
  const ovUnrest = $('#ovUnrest');
  const ovGarrison = $('#ovGarrison');
  const overviewProvinces = $('#overviewProvinces');

  /* ================= Helpers ================= */

  function statusOf(unrest) {
    if (unrest >= 32) return { key: 'tense', label: 'Tense' };
    if (unrest >= 20) return { key: 'watch', label: 'Watch' };
    return { key: 'calm', label: 'Calm' };
  }

  function selectedProvince() {
    return PROVINCES.find((p) => p.id === state.selectedId) || PROVINCES[0];
  }

  function nationalUnrest() {
    return Math.round(PROVINCES.reduce((a, p) => a + p.unrest, 0) / PROVINCES.length);
  }

  function avgLoyalty() {
    return Math.round(PROVINCES.reduce((a, p) => a + p.loyalty, 0) / PROVINCES.length);
  }

  function totalGarrison() {
    return PROVINCES.reduce((a, p) => a + p.garrison, 0);
  }

  function signed(n) {
    if (!n) return '+0';
    return (n > 0 ? '+' : '−') + Math.abs(n);
  }

  function signedMoney(n) {
    if (!n) return '0.0M';
    return (n > 0 ? '+' : '−') + Math.abs(n).toFixed(1) + 'M';
  }

  /* ================= Render: provinces list ================= */

  function renderProvinces() {
    provinceList.innerHTML = PROVINCES.map((p) => {
      const st = statusOf(p.unrest);
      const on = p.id === state.selectedId;
      return `<button class="prov-row${on ? ' is-active' : ''}" type="button" data-id="${p.id}" aria-pressed="${on}" title="${esc(p.name)} · Unrest ${p.unrest}% · Garrison ${fmt(p.garrison)}">` +
        `<span class="prov-dot is-${st.key}" aria-hidden="true"></span>` +
        `<span class="prov-name">${esc(p.name)}</span>` +
        `<span class="prov-bar" aria-hidden="true"><i style="width:${p.loyalty}%"></i></span>` +
        `<span class="prov-pct">${p.loyalty}%</span>` +
      `</button>`;
    }).join('');
  }

  /* ================= Render: map nodes ================= */

  function renderMapNodes() {
    mapNodes.innerHTML = PROVINCES.map((p) => {
      const st = statusOf(p.unrest);
      const on = p.id === state.selectedId;
      return `<button class="p-node is-${st.key}${on ? ' is-active' : ''}" type="button" data-id="${p.id}" ` +
        `style="left:${((p.x / 360) * 100).toFixed(2)}%;top:${((p.y / 300) * 100).toFixed(2)}%" ` +
        `aria-label="${esc(p.name)}: loyalty ${p.loyalty}%, unrest ${p.unrest}%, garrison ${fmt(p.garrison)}" ` +
        `aria-pressed="${on}" title="${esc(p.name)}">` +
        `<span class="p-lab">${esc(p.short)}</span><i aria-hidden="true"></i>` +
      `</button>`;
    }).join('');
  }

  /* ================= Render: factions ================= */

  function renderFactions() {
    factionList.innerHTML = FACTIONS.map((f) => {
      const on = f.id === state.factionId;
      return `<button class="fac-row${on ? ' is-active' : ''}" type="button" data-id="${f.id}" aria-pressed="${on}">` +
        `<span class="fac-top"><span class="fac-name">${esc(f.name)}</span><span class="fac-pct">${f.support}%</span></span>` +
        `<span class="fac-bar" aria-hidden="true"><i style="width:${f.support}%"></i></span>` +
        `<span class="fac-sub">${esc(f.leader)} · ${esc(f.stance)}</span>` +
      `</button>`;
    }).join('');
  }

  /* ================= Render: directives ================= */

  function fxHtml(d) {
    const sCls = d.stability > 0 ? 'up' : d.stability < 0 ? 'down' : '';
    const uCls = d.unrest < 0 ? 'up' : d.unrest > 0 ? 'down' : '';
    const tCls = d.treasury > 0 ? 'up' : d.treasury < 0 ? 'down' : '';
    return `<b class="${sCls}">${signed(d.stability)}</b> Stability <i>·</i> ` +
      `<b class="${uCls}">${signed(d.unrest)}</b> Unrest <i>·</i> ` +
      `<b class="${tCls}">${signedMoney(d.treasury)}</b>`;
  }

  function renderDirectives() {
    directivesEl.innerHTML = DIRECTIVES.map((d) => {
      const on = state.policies.has(d.id);
      return `<button class="dir-card${on ? ' is-on' : ''}" type="button" data-id="${d.id}" aria-pressed="${on}">` +
        `<span class="dir-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>` +
        `<span class="dir-text"><span class="dir-name">${esc(d.name)}</span><span class="dir-fx">${fxHtml(d)}</span></span>` +
      `</button>`;
    }).join('');
  }

  function pendingSums() {
    const sums = { stability: 0, unrest: 0, treasury: 0, loyalty: 0 };
    for (const d of DIRECTIVES) {
      if (!state.policies.has(d.id)) continue;
      sums.stability += d.stability;
      sums.unrest += d.unrest;
      sums.treasury += d.treasury;
      sums.loyalty += d.loyalty;
    }
    return sums;
  }

  function paintPending() {
    const sums = pendingSums();
    const n = state.policies.size;

    shiftStability.textContent = signed(sums.stability);
    shiftStability.classList.toggle('is-good', sums.stability > 0);
    shiftStability.classList.toggle('is-bad', sums.stability < 0);

    shiftUnrest.textContent = signed(sums.unrest);
    shiftUnrest.classList.toggle('is-good', sums.unrest < 0);
    shiftUnrest.classList.toggle('is-bad', sums.unrest > 0);

    shiftTreasury.textContent = signedMoney(sums.treasury);
    shiftTreasury.classList.toggle('is-good', sums.treasury > 0);
    shiftTreasury.classList.toggle('is-bad', sums.treasury < 0);

    dirPending.hidden = n === 0;
    dirPending.textContent = n ? `Pending · ${n}` : 'Pending';
    applyBtn.disabled = n === 0;
  }

  /* ================= Render: selection + dossier ================= */

  function paintDossier(p) {
    const st = statusOf(p.unrest);
    rdDot.className = `rd-dot is-${st.key}`;
    rdName.textContent = p.name;
    rdSub.textContent = `Gov. ${p.gov}`;
    rdLoyalty.textContent = `${p.loyalty}%`;
    rdUnrest.textContent = `${p.unrest}%`;
    rdGarrison.textContent = fmt(p.garrison);
  }

  function paintSelection() {
    for (const row of provinceList.querySelectorAll('.prov-row')) {
      const on = row.dataset.id === state.selectedId;
      row.classList.toggle('is-active', on);
      row.setAttribute('aria-pressed', String(on));
    }
    for (const node of mapNodes.querySelectorAll('.p-node')) {
      const on = node.dataset.id === state.selectedId;
      node.classList.toggle('is-active', on);
      node.setAttribute('aria-pressed', String(on));
    }
    paintDossier(selectedProvince());
  }

  /* ================= Render: HUD + overview ================= */

  function renderOverviewRows() {
    overviewProvinces.innerHTML = PROVINCES.map((p) => {
      const st = statusOf(p.unrest);
      return `<div class="ov-prov">` +
        `<span class="ov-prov-name"><i class="dot is-${st.key}"></i>${esc(p.name)}</span>` +
        `<span class="ov-gov">${esc(p.gov)}</span>` +
        `<span class="ov-num">${p.loyalty}%</span>` +
        `<span class="ov-num">${p.unrest}%</span>` +
        `<span class="ov-status is-${st.key}">${st.label}</span>` +
      `</div>`;
    }).join('');
  }

  function paintStats() {
    hudStability.textContent = `${state.stability}%`;
    hudUnrest.textContent = `${nationalUnrest()}%`;
    hudTreasury.textContent = `${state.treasury.toFixed(1)}M`;

    ovProvinces.textContent = String(PROVINCES.length);
    ovLoyalty.textContent = `${avgLoyalty()}%`;
    ovUnrest.textContent = `${nationalUnrest()}%`;
    ovGarrison.textContent = fmt(totalGarrison());
    renderOverviewRows();
  }

  function renderAll() {
    renderProvinces();
    renderMapNodes();
    renderFactions();
    renderDirectives();
    paintSelection();
    paintStats();
    paintPending();
  }

  /* ================= Province selection ================= */

  function selectProvince(id, opts = {}) {
    const p = PROVINCES.find((x) => x.id === id);
    if (!p) return;
    if (state.selectedId !== id) {
      state.selectedId = id;
      paintSelection();
      saveState();
    }
    if (opts.toast) toast(`${p.name} selected · ${p.loyalty}% loyalty`);
  }

  provinceList.addEventListener('click', (e) => {
    const btn = e.target.closest('.prov-row');
    if (btn) selectProvince(btn.dataset.id, { toast: true });
  });

  mapNodes.addEventListener('click', (e) => {
    const btn = e.target.closest('.p-node');
    if (btn) selectProvince(btn.dataset.id, { toast: true });
  });

  /* ================= Tabs ================= */

  function setTab(name, opts = {}) {
    name = name === 'factions' ? 'factions' : 'provinces';
    state.tab = name;
    const prov = name === 'provinces';

    tabProvinces.classList.toggle('is-active', prov);
    tabFactions.classList.toggle('is-active', !prov);
    tabProvinces.setAttribute('aria-selected', String(prov));
    tabFactions.setAttribute('aria-selected', String(!prov));
    tabProvinces.tabIndex = prov ? 0 : -1;
    tabFactions.tabIndex = prov ? -1 : 0;
    provinceList.hidden = !prov;
    factionList.hidden = prov;

    if (!opts.silent) {
      saveState();
      toast(prov ? 'Viewing eight provinces' : 'Viewing political factions');
    }
  }

  [tabProvinces, tabFactions].forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = state.tab === 'provinces' ? 'factions' : 'provinces';
      setTab(next);
      (next === 'provinces' ? tabProvinces : tabFactions).focus();
    });
  });

  factionList.addEventListener('click', (e) => {
    const btn = e.target.closest('.fac-row');
    if (!btn) return;
    const f = FACTIONS.find((x) => x.id === btn.dataset.id);
    if (!f) return;
    state.factionId = f.id;
    renderFactions();
    saveState();
    const next = factionList.querySelector(`.fac-row[data-id="${f.id}"]`);
    if (next) { try { next.focus({ preventScroll: true }); } catch (_) { next.focus(); } }
    toast(`${f.name} · ${f.support}% influence`);
  });

  /* ================= Directives ================= */

  function togglePolicy(id, card) {
    const d = DIRECTIVES.find((x) => x.id === id);
    if (!d) return;
    const on = !state.policies.has(id);
    if (on) state.policies.add(id);
    else state.policies.delete(id);
    if (card) {
      card.classList.toggle('is-on', on);
      card.setAttribute('aria-pressed', String(on));
    }
    paintPending();
    saveState();
  }

  directivesEl.addEventListener('click', (e) => {
    const card = e.target.closest('.dir-card');
    if (card) togglePolicy(card.dataset.id, card);
  });

  applyBtn.addEventListener('click', () => {
    if (!state.policies.size) return;
    const sums = pendingSums();
    if (state.treasury + sums.treasury < 0) {
      toast('Treasury cannot cover these directives');
      return;
    }
    const count = state.policies.size;
    state.stability = clamp(state.stability + sums.stability, 0, 100);
    state.treasury = Math.max(0, Number((state.treasury + sums.treasury).toFixed(1)));
    for (const p of PROVINCES) {
      p.unrest = clamp(p.unrest + sums.unrest, 0, 100);
      p.loyalty = clamp(p.loyalty + sums.loyalty, 0, 100);
    }
    state.policies.clear();
    renderAll();
    saveState();
    toast(`${count} directive${count > 1 ? 's' : ''} enforced · Stability ${state.stability}%`);
  });

  /* ================= Footer actions ================= */

  deployBtn.addEventListener('click', () => {
    const p = selectedProvince();
    if (state.treasury < 0.4) {
      toast('Treasury insufficient for deployment');
      return;
    }
    state.treasury = Math.max(0, Number((state.treasury - 0.4).toFixed(1)));
    p.garrison += 500;
    p.loyalty = clamp(p.loyalty + 1, 0, 100);
    p.unrest = clamp(p.unrest - 2, 0, 100);
    renderAll();
    saveState();
    toast(`500 guards deployed to ${p.name}`);
  });

  broadcastBtn.addEventListener('click', () => {
    if (state.treasury < 0.2) {
      toast('Treasury insufficient for broadcast');
      return;
    }
    state.treasury = Math.max(0, Number((state.treasury - 0.2).toFixed(1)));
    state.stability = clamp(state.stability + 2, 0, 100);
    for (const p of PROVINCES) p.unrest = clamp(p.unrest - 1, 0, 100);
    renderAll();
    saveState();
    toast(`Royal address broadcast · Stability ${state.stability}%`);
  });

  /* ================= Overview sheet ================= */

  let overviewOpen = false;

  function openOverview(opts = {}) {
    if (overviewOpen) return;
    overviewOpen = true;
    paintStats();
    overviewSheet.classList.add('is-open');
    overviewScrim.classList.add('is-open');
    overviewSheet.setAttribute('aria-hidden', 'false');
    overviewScrim.setAttribute('aria-hidden', 'false');
    overviewBtn.setAttribute('aria-expanded', 'true');
    if (!opts.silent) {
      try { overviewClose.focus({ preventScroll: true }); } catch (_) { overviewClose.focus(); }
    }
  }

  function closeOverview(opts = {}) {
    if (!overviewOpen) return;
    overviewOpen = false;
    overviewSheet.classList.remove('is-open');
    overviewScrim.classList.remove('is-open');
    overviewSheet.setAttribute('aria-hidden', 'true');
    overviewScrim.setAttribute('aria-hidden', 'true');
    overviewBtn.setAttribute('aria-expanded', 'false');
    if (!opts.silent) {
      try { overviewBtn.focus({ preventScroll: true }); } catch (_) { overviewBtn.focus(); }
    }
  }

  overviewBtn.setAttribute('aria-haspopup', 'dialog');
  overviewBtn.setAttribute('aria-expanded', 'false');
  overviewBtn.addEventListener('click', () => openOverview());
  overviewClose.addEventListener('click', () => closeOverview());
  overviewDone.addEventListener('click', () => {
    closeOverview({ silent: true });
    toast('Returned to State Control');
    try { overviewBtn.focus({ preventScroll: true }); } catch (_) { overviewBtn.focus(); }
  });
  overviewScrim.addEventListener('click', () => closeOverview());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overviewOpen) {
      e.preventDefault();
      closeOverview();
    }
  });

  /* ================= Deep-link params ================= */

  const urlProvince = params.get('province');
  if (urlProvince && PROVINCES.some((p) => p.id === urlProvince)) state.selectedId = urlProvince;

  const urlPolicies = params.get('directives');
  if (urlPolicies) {
    urlPolicies.split(',').map((s) => s.trim()).forEach((id) => {
      if (DIRECTIVES.some((d) => d.id === id)) state.policies.add(id);
    });
  }

  /* ================= Initial paint ================= */

  renderAll();
  setTab(params.get('tab') === 'factions' ? 'factions' : state.tab, { silent: true });
  saveState();

  if (params.get('overview') === '1') openOverview({ silent: true });

  const toastParam = params.get('toast');
  if (toastParam) {
    if (body.classList.contains('instant')) {
      toast(toastParam);
    } else {
      setTimeout(() => toast(toastParam), 180);
    }
  }
})();
