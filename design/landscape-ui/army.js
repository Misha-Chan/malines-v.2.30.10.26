(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const device = $('#device');
  const toastEl = $('#toast');
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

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

  /* ================= Army data ================= */
  const SECTOR = {
    NAJD: 'Najd',
    HEJZ: 'Hejaz',
    RIYD: 'Riyadh',
    EAST: 'Eastern',
    ASIR: 'Asir',
    QASM: 'Qassim',
  };

  function rankFor(level) {
    if (level >= 50) return { rank: 'Command Sergeant Major', chev: 5 };
    if (level >= 40) return { rank: 'First Sergeant', chev: 4 };
    if (level >= 30) return { rank: 'Master Sergeant', chev: 3 };
    if (level >= 20) return { rank: 'Sergeant First Class', chev: 2 };
    if (level >= 10) return { rank: 'Staff Sergeant', chev: 2 };
    return { rank: 'Sergeant', chev: 1 };
  }

  const SOLDIER_SEED = [
    { id: 'khalid',  name: 'Khalid Al-Otaibi',   tag: 'NAJD', level: 32, role: 'Command',  xp: 21500, xpMax: 25500, kills: 106, deaths: 127, kdr: 1.75, spm: 425, wins: 7,  matches: 15, muted: false },
    { id: 'turki',   name: 'Turki Al-Shammari',  tag: 'NAJD', level: 55, role: 'Command',  xp: 38500, xpMax: 42000, kills: 231, deaths: 158, spm: 510, wins: 19, matches: 34, muted: false },
    { id: 'saeed',   name: 'Saeed Al-Harbi',     tag: 'HEJZ', level: 51, role: 'Infantry', xp: 34800, xpMax: 38500, kills: 204, deaths: 149, spm: 488, wins: 16, matches: 30, muted: false },
    { id: 'bandar',  name: 'Bandar Al-Qahtani',  tag: 'NAJD', level: 42, role: 'Signals',  xp: 26700, xpMax: 31000, kills: 158, deaths: 132, spm: 441, wins: 11, matches: 23, muted: true },
    { id: 'nawaf',   name: 'Nawaf Al-Subaie',    tag: 'EAST', level: 41, role: 'Artillery', xp: 25900, xpMax: 30000, kills: 147, deaths: 121, spm: 432, wins: 10, matches: 21, muted: false },
    { id: 'mansour', name: 'Mansour Al-Dossari', tag: 'RIYD', level: 36, role: 'Armour',   xp: 23100, xpMax: 27000, kills: 128, deaths: 118, spm: 405, wins: 8,  matches: 18, muted: false },
    { id: 'waleed',  name: 'Waleed Al-Yami',     tag: 'ASIR', level: 29, role: 'Engineer', xp: 18400, xpMax: 22500, kills: 96,  deaths: 104, spm: 378, wins: 6,  matches: 14, muted: false },
    { id: 'hassan',  name: 'Hassan Al-Ghamdi',   tag: 'HEJZ', level: 28, role: 'Infantry', xp: 17900, xpMax: 21500, kills: 91,  deaths: 101, spm: 369, wins: 6,  matches: 13, muted: false },
    { id: 'ayman',   name: 'Ayman Al-Zahrani',   tag: 'ASIR', level: 17, role: 'Recon',    xp: 11200, xpMax: 14500, kills: 54,  deaths: 73,  spm: 322, wins: 4,  matches: 9,  muted: false },
    { id: 'bader',   name: 'Bader Al-Mutairi',   tag: 'EAST', level: 15, role: 'Recon',    xp: 9800,  xpMax: 13000, kills: 47,  deaths: 69,  spm: 305, wins: 3,  matches: 8,  muted: false },
    { id: 'sultan',  name: 'Sultan Al-Rashidi',  tag: 'QASM', level: 9,  role: 'Sniper',   xp: 5400,  xpMax: 8000,  kills: 31,  deaths: 52,  spm: 268, wins: 2,  matches: 6,  muted: false },
    { id: 'ziyad',   name: 'Ziyad Al-Anazi',     tag: 'RIYD', level: 3,  role: 'Recruit',  xp: 1400,  xpMax: 3200,  kills: 12,  deaths: 34,  spm: 210, wins: 1,  matches: 4,  muted: false },
  ];

  const soldiers = SOLDIER_SEED.map((s) => {
    const r = rankFor(s.level);
    return { ...s, rank: r.rank, chev: r.chev, division: SECTOR[s.tag] || s.tag };
  });

  const DIVISIONS = [
    { id: 'royal',  name: '1st Royal Guard',    sector: 'Riyadh Sector',  troops: 8400, readiness: 88 },
    { id: 'najd',   name: '2nd Najd Brigade',   sector: 'Najd Sector',    troops: 7200, readiness: 70 },
    { id: 'hejaz',  name: '3rd Hejaz Corps',    sector: 'Hejaz Sector',   troops: 5600, readiness: 60 },
    { id: 'east',   name: '4th Eastern Command', sector: 'Eastern Sector', troops: 3400, readiness: 50 },
  ];

  const store = window.Malines ? window.Malines.store : null;
  const savedArmy = store && store.army ? store.army : null;
  if (savedArmy && Array.isArray(savedArmy.muted)) {
    const mutedSet = new Set(savedArmy.muted);
    soldiers.forEach((s) => { s.muted = mutedSet.has(s.id); });
  }

  const defaultSelected = savedArmy && soldiers.some((s) => s.id === savedArmy.selected) ? savedArmy.selected : 'khalid';
  let selectedId = soldiers.some((s) => s.id === params.get('selected')) ? params.get('selected') : defaultSelected;
  let activeDivision = savedArmy && DIVISIONS.some((d) => d.id === savedArmy.division) ? savedArmy.division : DIVISIONS[0].id;
  const paramTab = params.get('tab');
  let activeTab = paramTab === 'divisions' || paramTab === 'soldiers'
    ? paramTab
    : (savedArmy && savedArmy.tab === 'divisions' ? 'divisions' : 'soldiers');

  function saveArmy() {
    if (!store || !window.Malines) return;
    store.army = {
      muted: soldiers.filter((s) => s.muted).map((s) => s.id),
      selected: selectedId,
      division: activeDivision,
      tab: activeTab,
    };
    window.Malines.saveStore();
  }

  const currentSoldier = () => soldiers.find((s) => s.id === selectedId) || soldiers[0];
  const allMuted = () => soldiers.every((s) => s.muted);

  /* ================= Rank emblems (inline SVG) ================= */
  function chevronsSvg(n) {
    const count = Math.max(1, Math.min(5, n));
    const spacing = count <= 3 ? 5.1 : 3.7;
    const bottom = count <= 3 ? 19.5 : 21.4;
    const sw = count >= 5 ? 2.2 : 2.7;
    const paths = [];
    for (let i = 0; i < count; i++) {
      const y = bottom - i * spacing;
      paths.push(`<path d="M4.8 ${y.toFixed(1)} L13 ${(y - 6).toFixed(1)} L21.2 ${y.toFixed(1)}"/>`);
    }
    return `<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths.join('')}</svg>`;
  }

  function insigniaSvg(n) {
    const count = Math.max(1, Math.min(5, n));
    const spacing = count <= 3 ? 4.1 : 3.0;
    const bottom = count <= 3 ? 20.4 : 21.6;
    const sw = count >= 4 ? 1.9 : 2.3;
    let d = '';
    for (let i = 0; i < count; i++) {
      const y = bottom - i * spacing;
      d += `M10.6 ${y.toFixed(1)} L16 ${(y - 3.5).toFixed(1)} L21.4 ${y.toFixed(1)} `;
    }
    return `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 2.8l9.8 3.7v8.2c0 6.2-4 10.6-9.8 13.3-5.8-2.7-9.8-7.1-9.8-13.3V6.5z" fill="rgba(5,15,11,0.42)"/><path d="${d.trim()}"/></svg>`;
  }

  /* ================= Roster ================= */
  const soldierList = $('#soldierList');
  const divisionList = $('#divisionList');

  function tierLabel(s) {
    return `${s.rank} · Level ${s.level}`;
  }

  function micIcon(muted) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${muted ? 'i-mic-off' : 'i-mic'}"/></svg>`;
  }

  function soldierRowHtml(s) {
    const active = s.id === selectedId;
    return `<button type="button" class="roster-row${active ? ' is-active' : ''}${s.muted ? ' is-muted' : ''}" data-id="${s.id}" aria-pressed="${active}" title="${esc(tierLabel(s))}">` +
      `<span class="r-level">${s.level}</span>` +
      `<span class="r-name">${esc(s.name)}</span>` +
      `<span class="r-tag">${esc(s.tag)}</span>` +
      `<span class="r-mic" aria-hidden="true">${micIcon(s.muted)}</span>` +
      `</button>`;
  }

  function renderRoster() {
    soldierList.innerHTML = soldiers.map(soldierRowHtml).join('');
  }

  function syncRowState() {
    $$('.roster-row', soldierList).forEach((row) => {
      const s = soldiers.find((x) => x.id === row.dataset.id);
      if (!s) return;
      const active = s.id === selectedId;
      row.classList.toggle('is-active', active);
      row.classList.toggle('is-muted', s.muted);
      row.setAttribute('aria-pressed', String(active));
      const use = row.querySelector('.r-mic use');
      if (use) use.setAttribute('href', s.muted ? '#i-mic-off' : '#i-mic');
      row.title = tierLabel(s);
    });
  }

  /* ================= Right column ================= */
  const offName = $('#offName');
  const offTag = $('#offTag');
  const offInsignia = $('#offInsignia');
  const offRank = $('#offRank');
  const offLevel = $('#offLevel');
  const offGlyph = $('#offGlyph');
  const xpBar = $('#xpBar');
  const xpText = $('#xpText');
  const statEls = {
    kills: $('#statKills'),
    deaths: $('#statDeaths'),
    kdr: $('#statKdr'),
    spm: $('#statSpm'),
    wins: $('#statWins'),
    matches: $('#statMatches'),
  };
  const muteToggle = $('#muteToggle');
  const muteToggleLabel = $('#muteToggleLabel');
  const muteAll = $('#muteAll');
  const muteAllLabel = $('#muteAllLabel');

  function renderOfficer() {
    const s = currentSoldier();
    offName.textContent = s.name;
    offTag.textContent = `${s.tag} · ${s.role}`;
    offInsignia.innerHTML = insigniaSvg(s.chev);
    offRank.textContent = s.rank;
    offLevel.textContent = String(s.level);
    offGlyph.innerHTML = chevronsSvg(s.chev);
    const pct = Math.max(0, Math.min(100, (s.xp / s.xpMax) * 100));
    xpBar.style.width = `${pct.toFixed(1)}%`;
    xpText.textContent = `${fmt(s.xp)} / ${fmt(s.xpMax)}`;
    statEls.kills.textContent = fmt(s.kills);
    statEls.deaths.textContent = fmt(s.deaths);
    statEls.kdr.textContent = Number.isFinite(s.kdr) ? s.kdr.toFixed(2) : (s.kills / Math.max(1, s.deaths)).toFixed(2);
    statEls.spm.textContent = fmt(s.spm);
    statEls.wins.textContent = fmt(s.wins);
    statEls.matches.textContent = fmt(s.matches);
    syncMuteButtons();
  }

  function syncMuteButtons() {
    const s = currentSoldier();
    muteToggle.classList.toggle('is-off', s.muted);
    muteToggle.setAttribute('aria-pressed', String(s.muted));
    muteToggle.setAttribute('aria-label', s.muted ? `Unmute ${s.name}` : `Mute ${s.name}`);
    muteToggleLabel.textContent = s.muted ? 'Unmute' : 'Toggle Mute';

    const all = allMuted();
    muteAll.classList.toggle('is-off', all);
    muteAll.setAttribute('aria-pressed', String(all));
    muteAll.setAttribute('aria-label', all ? 'Unmute all soldiers' : 'Mute all soldiers');
    muteAllLabel.textContent = all ? 'Unmute All' : 'Mute All';
  }

  function selectSoldier(id, opts = {}) {
    if (!soldiers.some((s) => s.id === id)) return;
    selectedId = id;
    syncRowState();
    renderOfficer();
    saveArmy();
    if (!opts.silent) {
      const s = currentSoldier();
      toast(`${s.name} · ${s.rank}`);
    }
  }

  /* ================= Divisions ================= */
  function divisionRowHtml(d) {
    const active = d.id === activeDivision;
    return `<button type="button" class="division-row${active ? ' is-active' : ''}" data-div="${d.id}" aria-pressed="${active}" title="${esc(d.name)}">` +
      `<span class="div-main">` +
        `<span class="div-name">${esc(d.name)}</span>` +
        `<span class="div-meta">${esc(d.sector)} · ${fmt(d.troops)} troops</span>` +
      `</span>` +
      `<span class="div-meter" aria-hidden="true"><i style="width:${d.readiness}%"></i></span>` +
      `<span class="div-pct">${d.readiness}%</span>` +
      `</button>`;
  }

  function renderDivisions() {
    divisionList.innerHTML = DIVISIONS.map(divisionRowHtml).join('');
  }

  function selectDivision(id) {
    const d = DIVISIONS.find((x) => x.id === id);
    if (!d) return;
    activeDivision = id;
    $$('.division-row', divisionList).forEach((row) => {
      const active = row.dataset.div === id;
      row.classList.toggle('is-active', active);
      row.setAttribute('aria-pressed', String(active));
    });
    saveArmy();
    toast(`${d.name} · ${d.readiness}% ready`);
  }

  /* ================= Tabs ================= */
  const tabSoldiers = $('#tabSoldiers');
  const tabDivisions = $('#tabDivisions');

  function setTab(tab, opts = {}) {
    activeTab = tab === 'divisions' ? 'divisions' : 'soldiers';
    const isDiv = activeTab === 'divisions';
    [tabSoldiers, tabDivisions].forEach((btn) => {
      const active = btn.dataset.tab === activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.setAttribute('tabindex', active ? '0' : '-1');
    });
    soldierList.hidden = isDiv;
    divisionList.hidden = !isDiv;
    if (!opts.silent) {
      saveArmy();
      toast(isDiv ? 'Divisions · 4 commands' : 'Soldiers · 12 in squad');
    }
  }

  [tabSoldiers, tabDivisions].forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const next = btn === tabSoldiers ? tabDivisions : tabSoldiers;
      setTab(next.dataset.tab);
      next.focus();
    });
  });

  /* ================= Roster interactions ================= */
  soldierList.addEventListener('click', (e) => {
    const row = e.target.closest && e.target.closest('.roster-row');
    if (!row) return;
    selectSoldier(row.dataset.id);
  });

  divisionList.addEventListener('click', (e) => {
    const row = e.target.closest && e.target.closest('.division-row');
    if (!row) return;
    selectDivision(row.dataset.div);
  });

  /* ================= Mute controls ================= */
  muteToggle.addEventListener('click', () => {
    const s = currentSoldier();
    s.muted = !s.muted;
    syncRowState();
    syncMuteButtons();
    saveArmy();
    toast(s.muted ? `${s.name} muted` : `${s.name} unmuted`);
  });

  muteAll.addEventListener('click', () => {
    const target = !allMuted();
    soldiers.forEach((s) => { s.muted = target; });
    syncRowState();
    syncMuteButtons();
    saveArmy();
    toast(target ? 'All soldiers muted' : 'All soldiers unmuted');
  });

  /* ================= Countdown ================= */
  const nextTime = $('#nextTime');
  const nextCount = $('#nextCount');
  const nextSub = $('#nextSub');
  const nextCard = $('.next-card');

  const rawTimer = parseInt(params.get('timer') || '', 10);
  let seconds = Number.isFinite(rawTimer) && rawTimer >= 0 ? Math.min(rawTimer, 99) : 45;
  let timerId = 0;
  let resetId = 0;
  const SESSION_LENGTH = 45;

  function paintTimer() {
    nextTime.textContent = String(seconds);
    const ready = seconds === 0;
    nextCard.classList.toggle('is-ready', ready);
    nextSub.textContent = ready ? 'Deploying now' : 'Assembling squad';
  }

  function tickTimer() {
    if (seconds > 0) seconds -= 1;
    paintTimer();
    if (seconds === 0) {
      clearInterval(timerId);
      timerId = 0;
      resetId = setTimeout(() => {
        seconds = SESSION_LENGTH;
        paintTimer();
        startTimer();
      }, 3200);
    }
  }

  function startTimer() {
    if (timerId) return;
    if (body.classList.contains('instant') || reduceMotion) return;
    timerId = setInterval(tickTimer, 1000);
  }

  /* ================= Overview sheet ================= */
  const overviewBtn = $('#overviewBtn');
  const overviewClose = $('#overviewClose');
  const overviewDone = $('#overviewDone');
  const overviewSheet = $('#overviewSheet');
  const overviewScrim = $('#overviewScrim');
  const overviewDivisions = $('#overviewDivisions');
  let overviewOpen = false;

  function renderOverview() {
    overviewDivisions.innerHTML = DIVISIONS.map((d) =>
      `<div class="ov-div">` +
        `<span class="ov-div-name">${esc(d.name)}</span>` +
        `<span class="ov-div-troops">${fmt(d.troops)} troops</span>` +
        `<span class="ov-div-bar" aria-hidden="true"><i style="width:${d.readiness}%"></i></span>` +
        `<span class="ov-div-pct">${d.readiness}%</span>` +
      `</div>`
    ).join('');
  }

  function openOverview(opts = {}) {
    if (overviewOpen) return;
    overviewOpen = true;
    renderOverview();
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
    toast('Returned to Army Command');
    try { overviewBtn.focus({ preventScroll: true }); } catch (_) { overviewBtn.focus(); }
  });
  overviewScrim.addEventListener('click', () => closeOverview());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overviewOpen) {
      e.preventDefault();
      closeOverview();
    }
  });

  /* ================= Initial paint ================= */
  renderRoster();
  renderDivisions();
  renderOverview();
  setTab(activeTab, { silent: true });
  renderOfficer();
  paintTimer();
  saveArmy();
  startTimer();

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
