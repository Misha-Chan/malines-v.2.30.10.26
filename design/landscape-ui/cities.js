(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const device = $('#device');
  const toastEl = $('#toast');

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const fmtPop = (n) => Math.round(n).toLocaleString('en-US');
  const fmtM = (v) => `${v.toFixed(1)}M`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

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

  /* ================= Game state ================= */
  const MAX_SLOTS = 99;
  const store = window.Malines ? window.Malines.store : null;
  let treasury = store && Number.isFinite(store.treasury) ? store.treasury : 48.2;
  let cityName = store && store.city && store.city.name ? store.city.name : 'Riyadh';
  let viewMode = '3d';
  let selectedDistrict = 'olaya';
  let activeNpc = 'fahad';
  let cardOpen = true;

  const BUDGETS = {
    low:      { label: 'Low',      cost: 0.4, approval: -6, unrest: 5 },
    standard: { label: 'Standard', cost: 0.8, approval: 0,  unrest: 0 },
    high:     { label: 'High',     cost: 1.4, approval: 7,  unrest: -4 },
  };
  const PRIORITY_LABELS = { roads: 'Roads', water: 'Water', security: 'Security' };

  const DISTRICTS = {
    sinaiyah: {
      name: 'Al-Sinaiyah', short: 'Sinaiyah', type: 'Industrial · North-West', pop: 31200,
      approval: 58, unrest: 31, need: 'roads', budget: 'standard', priority: 'roads',
      pending: { budget: 'standard', priority: 'roads' },
    },
    olaya: {
      name: 'Al-Olaya', short: 'Olaya', type: 'Business · North-East', pop: 48200,
      approval: 78, unrest: 16, need: 'roads', budget: 'standard', priority: 'roads',
      pending: { budget: 'standard', priority: 'roads' },
    },
    batha: {
      name: 'Al-Batha', short: 'Batha', type: 'Souq & Trade · South-West', pop: 56300,
      approval: 68, unrest: 23, need: 'water', budget: 'low', priority: 'roads',
      pending: { budget: 'low', priority: 'roads' },
    },
    hukm: {
      name: 'Al-Hukm', short: 'Hukm', type: 'Government · Old City', pop: 18900,
      approval: 81, unrest: 9, need: 'security', budget: 'standard', priority: 'security',
      pending: { budget: 'standard', priority: 'security' },
    },
    malaz: {
      name: 'Al-Malaz', short: 'Malaz', type: 'Residential · South-East', pop: 59780,
      approval: 71, unrest: 17, need: 'water', budget: 'standard', priority: 'water',
      pending: { budget: 'standard', priority: 'water' },
    },
  };
  const DISTRICT_ORDER = ['sinaiyah', 'olaya', 'batha', 'hukm', 'malaz'];

  function effect(d, budget, priority) {
    const b = BUDGETS[budget];
    return {
      approval: b.approval + (priority === d.need ? 5 : 1),
      unrest: b.unrest + (priority === 'security' ? -4 : priority === 'water' ? -1 : 0),
    };
  }

  function previewDistrict(d) {
    const now = effect(d, d.budget, d.priority);
    const next = effect(d, d.pending.budget, d.pending.priority);
    return {
      approval: clamp(d.approval + next.approval - now.approval, 25, 96),
      unrest: clamp(d.unrest + next.unrest - now.unrest, 4, 65),
      dA: next.approval - now.approval,
      dU: next.unrest - now.unrest,
      cost: BUDGETS[d.pending.budget].cost,
      dirty: d.pending.budget !== d.budget || d.pending.priority !== d.priority,
    };
  }

  function paintCityName() {
    const title = $('#cityTitle');
    if (title) title.textContent = cityName;
    const pageName = $('#pageCityName');
    if (pageName) pageName.textContent = cityName;
    const mapLabel = $('#mapCityLabel');
    if (mapLabel) mapLabel.textContent = `${cityName.toUpperCase()} · CITY PLAN`;
    const chip = $('#viewChip');
    if (chip) chip.textContent = viewMode === '3d' ? `${cityName} · Dusk` : `${cityName} · City Plan`;
    document.title = `Malines — ${cityName}`;
  }

  function saveCityState() {
    if (!store) return;
    store.treasury = treasury;
    store.city.name = cityName;
    const districts = {};
    DISTRICT_ORDER.forEach((id) => {
      const d = DISTRICTS[id];
      districts[id] = {
        name: d.name,
        short: d.short,
        budget: d.budget,
        priority: d.priority,
        approval: d.approval,
        unrest: d.unrest,
      };
    });
    store.city.districts = districts;
    window.Malines.saveStore();
  }

  function restoreCityState() {
    if (!store || !store.city) return;
    const saved = store.city.districts || {};
    DISTRICT_ORDER.forEach((id) => {
      const rec = saved[id];
      if (!rec) return;
      const d = DISTRICTS[id];
      if (typeof rec.name === 'string' && rec.name.trim()) {
        d.name = rec.name.trim().slice(0, 20);
        if (typeof rec.short === 'string' && rec.short.trim()) d.short = rec.short.trim();
        else {
          const bare = d.name.replace(/^Al-/i, '').trim() || d.name;
          d.short = bare.length > 9 ? `${bare.slice(0, 8)}…` : bare;
        }
      }
      if (BUDGETS[rec.budget]) d.budget = rec.budget;
      if (PRIORITY_LABELS[rec.priority]) d.priority = rec.priority;
      if (Number.isFinite(rec.approval)) d.approval = clamp(rec.approval, 25, 96);
      if (Number.isFinite(rec.unrest)) d.unrest = clamp(rec.unrest, 4, 65);
      d.pending = { budget: d.budget, priority: d.priority };
    });
    if (store.city.name) cityName = String(store.city.name).slice(0, 16);
    paintCityName();
  }

  /* ================= City stats ================= */
  const hudPop = $('#hudPop');
  const hudApproval = $('#hudApproval');
  const hudTreasury = $('#hudTreasury');
  const statPop = $('#statPop');
  const statApproval = $('#statApproval');
  const statUnrest = $('#statUnrest');

  function updateCityStats() {
    let pop = 0, wa = 0, wu = 0;
    DISTRICT_ORDER.forEach((id) => {
      const d = DISTRICTS[id];
      pop += d.pop;
      wa += d.approval * d.pop;
      wu += d.unrest * d.pop;
    });
    const approval = Math.round(wa / pop);
    const unrest = Math.round(wu / pop);
    hudPop.textContent = `${Math.round(pop / 1000)}K`;
    statPop.textContent = fmtPop(pop);
    hudApproval.textContent = `${approval}%`;
    statApproval.textContent = `${approval}%`;
    statUnrest.textContent = `${unrest}%`;
    hudTreasury.textContent = fmtM(treasury);
  }

  /* ================= District panel ================= */
  const chipWrap = $('#districtChips');
  const distTypeEl = $('#distType');
  const distNameEl = $('#distName');
  const distPopEl = $('#distPop');
  const distApprovalBar = $('#distApprovalBar');
  const distUnrestBar = $('#distUnrestBar');
  const distApprovalVal = $('#distApprovalVal');
  const distUnrestVal = $('#distUnrestVal');
  const budgetButtons = $$('.budget-btn');
  const priorityButtons = $$('.prio-btn');
  const budgetAmount = $('#budgetAmount');
  const applyBtn = $('#applyBtn');
  const editNote = $('#editNote');

  function syncDistrictLabels() {
    DISTRICT_ORDER.forEach((id) => {
      const d = DISTRICTS[id];
      const chip = $(`[data-district-chip="${id}"]`, chipWrap);
      if (chip) chip.textContent = d.short;
      const label3d = $(`.d3-label[data-dist-label="${id}"] .d3-name`);
      if (label3d) label3d.textContent = d.name.toUpperCase();
      const label2d = $(`.m-name[data-dist-label="${id}"]`);
      if (label2d) label2d.textContent = d.name.toUpperCase();
    });
  }

  function renderDistrictPanel() {
    const d = DISTRICTS[selectedDistrict];
    if (!d) return;
    const pv = previewDistrict(d);

    $$('.d-chip', chipWrap).forEach((chip) => {
      const on = chip.dataset.districtChip === selectedDistrict;
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-selected', String(on));
      const c = DISTRICTS[chip.dataset.districtChip];
      if (c) chip.textContent = c.short;
    });

    distTypeEl.textContent = d.type;
    distNameEl.textContent = d.name;
    distPopEl.textContent = fmtPop(d.pop);

    distApprovalBar.style.width = `${pv.approval}%`;
    distUnrestBar.style.width = `${pv.unrest}%`;
    distApprovalVal.textContent = `${pv.approval}%`;
    distUnrestVal.textContent = `${pv.unrest}%`;

    budgetButtons.forEach((btn) => {
      const on = btn.dataset.budget === d.pending.budget;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    budgetAmount.textContent = fmtM(BUDGETS[d.pending.budget].cost);

    priorityButtons.forEach((btn) => {
      const key = btn.dataset.priority;
      const on = key === d.pending.priority;
      btn.classList.toggle('is-active', on);
      btn.classList.toggle('is-need', key === d.need);
      btn.setAttribute('aria-pressed', String(on));
    });

    applyBtn.disabled = !pv.dirty;
    if (pv.dirty) {
      const a = `${pv.dA >= 0 ? '+' : '−'}${Math.abs(pv.dA)}`;
      const u = `${pv.dU <= 0 ? '−' : '+'}${Math.abs(pv.dU)}`;
      editNote.textContent = `Pending · Approval ${a} · Unrest ${u}`;
      editNote.classList.add('is-pending');
    } else {
      editNote.textContent = 'No pending changes';
      editNote.classList.remove('is-pending');
    }
  }

  function selectDistrict(id, opts = {}) {
    if (!DISTRICTS[id]) return;
    selectedDistrict = id;
    $$('.dgroup').forEach((g) => g.classList.toggle('is-active', g.dataset.district === id));
    renderDistrictPanel();
    if (!opts.silent) hideHint();
  }

  /* ================= Toast / hint ================= */
  const viewHint = $('#viewHint');
  let hintDismissed = false;
  function hideHint() {
    if (hintDismissed) return;
    hintDismissed = true;
    viewHint.classList.add('is-hidden');
  }

  /* ================= Rename (city / district) ================= */
  function startInlineRename({ wrap, targetSel, value, maxLen, label, onCommit }) {
    if (wrap.querySelector('.rename-input')) return;
    const target = $(targetSel, wrap);
    if (!target) return;
    const input = document.createElement('input');
    input.className = 'rename-input';
    input.type = 'text';
    input.value = value;
    input.maxLength = maxLen;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', label);
    target.style.display = 'none';
    target.insertAdjacentElement('afterend', input);
    input.focus();
    input.select();
    let finished = false;
    const finish = (commit) => {
      if (finished) return;
      finished = true;
      const val = input.value.trim();
      input.remove();
      target.style.display = '';
      if (commit && val && val !== value) onCommit(val);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('click', (e) => e.stopPropagation());
  }

  function applyCityName(val, opts = {}) {
    cityName = val.slice(0, 16).trim() || cityName;
    paintCityName();
    saveCityState();
    if (!opts.silent) toast(`${cityName} renamed`);
  }

  function applyDistrictName(val) {
    const d = DISTRICTS[selectedDistrict];
    if (!d) return;
    d.name = val.slice(0, 20).trim() || d.name;
    const bare = d.name.replace(/^Al-/i, '').trim() || d.name;
    d.short = bare.length > 9 ? `${bare.slice(0, 8)}…` : bare;
    syncDistrictLabels();
    distNameEl.textContent = d.name;
    saveCityState();
    if (typeof renderCitizenCard === 'function') renderCitizenCard();
    toast(`District renamed to ${d.name}`);
  }

  $('#renameCityBtn').addEventListener('click', () => {
    startInlineRename({
      wrap: $('#cityTitleWrap'), targetSel: '#cityTitle', value: cityName, maxLen: 16,
      label: 'City name', onCommit: applyCityName,
    });
    hideHint();
  });

  $('#renameDistrictBtn').addEventListener('click', () => {
    const d = DISTRICTS[selectedDistrict];
    if (!d) return;
    startInlineRename({
      wrap: $('#districtTitleWrap'), targetSel: '#distName', value: d.name, maxLen: 20,
      label: 'District name', onCommit: applyDistrictName,
    });
    hideHint();
  });

  /* ================= Panel interactions ================= */
  chipWrap.addEventListener('click', (e) => {
    const chip = e.target.closest('.d-chip');
    if (chip) selectDistrict(chip.dataset.districtChip);
  });

  budgetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = DISTRICTS[selectedDistrict];
      if (!d) return;
      d.pending.budget = btn.dataset.budget;
      renderDistrictPanel();
      hideHint();
    });
  });

  priorityButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = DISTRICTS[selectedDistrict];
      if (!d) return;
      d.pending.priority = btn.dataset.priority;
      renderDistrictPanel();
      hideHint();
    });
  });

  function applyChanges() {
    const d = DISTRICTS[selectedDistrict];
    if (!d) return;
    const pv = previewDistrict(d);
    if (!pv.dirty) return;
    const cost = pv.cost;
    if (cost > treasury + 0.0001) {
      toast('Treasury cannot cover this allocation');
      return;
    }
    treasury = Math.round((treasury - cost) * 10) / 10;
    d.budget = d.pending.budget;
    d.priority = d.pending.priority;
    d.approval = pv.approval;
    d.unrest = pv.unrest;

    if (typeof CITIZENS !== 'undefined') {
      CITIZENS.forEach((c) => {
        if (c.district !== selectedDistrict) return;
        c.trust = clamp(c.trust + (pv.dA >= 0 ? 3 : -2), 10, 98);
        c.needs = clamp(c.needs + (d.priority === d.need ? 6 : 2), 10, 98);
      });
    }

    $$(`.dgroup[data-district="${selectedDistrict}"]`).forEach((g) => {
      g.classList.remove('is-upgraded');
      g.getBoundingClientRect();
      g.classList.add('is-upgraded');
      setTimeout(() => g.classList.remove('is-upgraded'), 1200);
    });

    updateCityStats();
    renderDistrictPanel();
    saveCityState();
    if (typeof renderCitizenCard === 'function') renderCitizenCard();
    hideHint();
    toast(`${d.name} updated · ${fmtM(cost)} allocated`);
  }

  applyBtn.addEventListener('click', applyChanges);

  /* ================= View mode ================= */
  const viewport = $('#viewport');
  const viewChip = $('#viewChip');

  function setView(mode) {
    viewMode = mode === '2d' ? '2d' : '3d';
    viewport.dataset.view = viewMode;
    $$('.view-btn').forEach((btn) => {
      const on = btn.dataset.view === viewMode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    viewChip.textContent = viewMode === '3d' ? `${cityName} · Dusk` : `${cityName} · City Plan`;
    if (viewMode === '2d') hideHint();
  }

  $$('.view-btn').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });

  /* ================= Citizens (NPCs) ================= */
  const CITIZENS = [
    {
      id: 'fahad', name: 'Fahad Al-Qahtani', initials: 'FA', role: 'Civil Engineer', age: 34, district: 'olaya',
      quote: '“The new road will cut my commute in half.”', trust: 78, needs: 64,
      accent: '#7f96a6', accentDark: '#4d6474', dot: '#bfd0db',
      avatarBg: 'linear-gradient(160deg,#c5d7e2 0%,#7f96a6 100%)',
      outfit: 'thobe', outfitColor: '#d5ddcd', head: 'ghutra', headColor: '#eef2e8', skin: '#c29a78', accessory: 'clipboard',
      path: [[4.86, 4.95], [4.86, 9.15]], speed: 0.30, phase: 0.12,
    },
    {
      id: 'noura', name: 'Noura Al-Sabah', initials: 'NS', role: 'Market Trader', age: 41, district: 'batha',
      quote: '“Good roads bring good customers.”', trust: 71, needs: 52,
      accent: '#a17b68', accentDark: '#705445', dot: '#d4b8a8',
      avatarBg: 'linear-gradient(160deg,#e0c9b8 0%,#a17b68 100%)',
      outfit: 'abaya', outfitColor: '#1b2521', head: 'hijab', headColor: '#a17b68', skin: '#b98a68', accessory: 'bag',
      path: [[5.55, 4.34], [9.1, 4.34]], speed: 0.36, phase: 0.50,
    },
    {
      id: 'saleh', name: 'Saleh Al-Dossari', initials: 'SD', role: 'School Teacher', age: 47, district: 'malaz',
      quote: '“We need water in the new school.”', trust: 66, needs: 45,
      accent: '#6f8a79', accentDark: '#486457', dot: '#b8cec1',
      avatarBg: 'linear-gradient(160deg,#c6dacd 0%,#6f8a79 100%)',
      outfit: 'thobe', outfitColor: '#ccd8c5', head: 'ghutra', headColor: '#e6ede1', skin: '#b38762', accessory: 'book',
      path: [[4.05, 4.34], [0.9, 4.34]], speed: 0.28, phase: 0.35,
    },
    {
      id: 'mariam', name: 'Mariam Al-Harbi', initials: 'MH', role: 'Nurse', age: 29, district: 'hukm',
      quote: '“The clinic is open, but supplies are low.”', trust: 83, needs: 58,
      accent: '#8d7f92', accentDark: '#5d5263', dot: '#cbbfd0',
      avatarBg: 'linear-gradient(160deg,#ddd3e1 0%,#8d7f92 100%)',
      outfit: 'coat', outfitColor: '#d6e2d8', head: 'hijab', headColor: '#8d7f92', skin: '#c69c7d', accessory: 'bag',
      path: [[4.05, 4.56], [0.9, 4.56]], speed: 0.30, phase: 0.68,
    },
    {
      id: 'omar', name: 'Omar Al-Mutairi', initials: 'OM', role: 'Industrial Worker', age: 38, district: 'sinaiyah',
      quote: '“Shift pay must match the hours.”', trust: 57, needs: 49,
      accent: '#8a8f62', accentDark: '#5b6040', dot: '#c9cda8',
      avatarBg: 'linear-gradient(160deg,#d4d7b9 0%,#8a8f62 100%)',
      outfit: 'worker', outfitColor: '#5d6b54', head: 'cap', headColor: '#455c4c', skin: '#b08260', accessory: 'toolbox',
      path: [[4.66, 1.15], [4.66, 4.05]], speed: 0.30, phase: 0.85,
    },
    {
      id: 'layla', name: 'Layla Al-Anazi', initials: 'LA', role: 'University Student', age: 21, district: 'olaya',
      quote: '“A library would keep us in the city.”', trust: 74, needs: 61,
      accent: '#7d91a0', accentDark: '#506575', dot: '#c0d0da',
      avatarBg: 'linear-gradient(160deg,#cfdce4 0%,#7d91a0 100%)',
      outfit: 'abaya', outfitColor: '#212b2a', head: 'hijab', headColor: '#7d91a0', skin: '#cba382', accessory: 'book',
      path: [[9.08, 4.56], [5.55, 4.56]], speed: 0.34, phase: 0.22,
    },
  ];

  /* ----- vector NPC figure (feet at 0,0, ~24px tall) ----- */
  function figureSvg(c) {
    const out = c.outfit, oc = c.outfitColor;
    const legs = (out === 'abaya' || out === 'coat')
      ? '<ellipse cx="-2" cy="-0.6" rx="1.6" ry=".75" fill="#151e19"/><ellipse cx="2" cy="-0.6" rx="1.6" ry=".75" fill="#151e19"/>'
      : '<path d="M-2.1 -4.2 L-2.2 -1.2" stroke="#394940" stroke-width="2" stroke-linecap="round"/><path d="M1.7 -4.2 L2.1 -1.2" stroke="#394940" stroke-width="2" stroke-linecap="round"/><ellipse cx="-2.4" cy="-.5" rx="1.8" ry=".8" fill="#151e19"/><ellipse cx="2.4" cy="-.5" rx="1.8" ry=".8" fill="#151e19"/>';
    let body = '';
    if (out === 'thobe') {
      body = `<path class="npc-outline" d="M-3.5 -13.5 Q-4.5 -7 -4.2 -1.4 L4.2 -1.4 Q4.5 -7 3.5 -13.5 Z" fill="${oc}"/><path d="M0 -13.3 V-4.8" stroke="rgba(7,19,14,.28)" stroke-width=".55"/><path d="M-3.6 -3.2 Q0 -2.4 3.6 -3.2" fill="none" stroke="rgba(255,255,255,.22)" stroke-width=".5"/>`;
    } else if (out === 'abaya') {
      body = `<path class="npc-outline" d="M-3.4 -13.6 L-5.1 -1.1 Q0 .4 5.1 -1.1 L3.4 -13.6 Z" fill="${oc}"/><path d="M-4.1 -4 Q0 -3.1 4.1 -4" fill="none" stroke="rgba(255,255,255,.17)" stroke-width=".55"/><path d="M0 -13.3 V-4.5" stroke="rgba(255,255,255,.1)" stroke-width=".5"/>`;
    } else if (out === 'coat') {
      body = `<path class="npc-outline" d="M-3.5 -13.5 L-4.7 -2.2 L4.7 -2.2 L3.5 -13.5 Z" fill="${oc}"/><path d="M0 -13.4 V-2.4" stroke="rgba(7,19,14,.28)" stroke-width=".55"/><path d="M-4 -6.3 H4" stroke="rgba(7,19,14,.18)" stroke-width=".5"/>`;
    } else {
      body = `<path class="npc-outline" d="M-3.6 -13.5 Q-4.5 -8 -4.1 -2.4 L4.1 -2.4 Q4.5 -8 3.6 -13.5 Z" fill="${oc}"/><path d="M-4.1 -7.2 Q0 -6.5 4.1 -7.2 L4 -5.6 Q0 -4.9 -4 -5.6 Z" fill="#d2dfd3" opacity=".78"/><path d="M0 -13.3 V-7.4" stroke="rgba(7,19,14,.3)" stroke-width=".55"/>`;
    }
    const armStroke = out === 'abaya' ? '#2a3833' : oc;
    const arms = `<path d="M-3.4 -12.6 Q-5.2 -10.4 -5.1 -7.4" fill="none" stroke="${armStroke}" stroke-width="2" stroke-linecap="round"/><path d="M3.4 -12.6 Q5.2 -10.4 5.1 -7.4" fill="none" stroke="${armStroke}" stroke-width="2" stroke-linecap="round"/><circle cx="-5.1" cy="-7" r="1.15" fill="${c.skin}"/><circle cx="5.1" cy="-7" r="1.15" fill="${c.skin}"/>`;
    const head = `<circle cx="0" cy="-17.4" r="3.3" fill="${c.skin}"/><circle cx="-1.05" cy="-17.3" r=".36" fill="#1b1915" opacity=".72"/><circle cx="1.05" cy="-17.3" r=".36" fill="#1b1915" opacity=".72"/><path d="M-.55 -15.9 Q0 -15.55 .55 -15.9" fill="none" stroke="#6f4c3a" stroke-width=".4" stroke-linecap="round" opacity=".7"/>`;
    let wear = '';
    if (c.head === 'ghutra') {
      wear = `<path d="M-4.4 -17.6 Q-4.2 -22.2 0 -22.6 Q4.2 -22.2 4.4 -17.6 L4.9 -12.4 L3.2 -13 L3 -17.2 Q0 -18.6 -3 -17.2 L-3.2 -13 L-4.9 -12.4 Z" fill="${c.headColor}" stroke="rgba(5,15,11,.32)" stroke-width=".45"/><path d="M-3.2 -19.7 Q0 -21.4 3.2 -19.7" fill="none" stroke="#1a231e" stroke-width="1.05" stroke-linecap="round"/>`;
    } else if (c.head === 'hijab') {
      wear = `<path fill-rule="evenodd" d="M0 -21.2 Q4.2 -21 4.2 -17 L4.9 -12.5 Q2.1 -11.7 0 -13.4 Q-2.1 -11.7 -4.9 -12.5 L-4.2 -17 Q-4.2 -21 0 -21.2 Z M0 -19.7 Q-2.6 -19.7 -2.6 -16.9 Q-2.6 -14.3 0 -14.1 Q2.6 -14.3 2.6 -16.9 Q2.6 -19.7 0 -19.7 Z" fill="${c.headColor}" stroke="rgba(5,15,11,.32)" stroke-width=".45"/><path d="M-2.2 -19.2 Q0 -20.2 2.2 -19.2" fill="none" stroke="rgba(255,255,255,.22)" stroke-width=".5"/>`;
    } else {
      wear = `<path d="M-3.7 -18.8 Q-3.5 -22.4 0 -22.5 Q3.5 -22.4 3.7 -18.8 Z" fill="${c.headColor}" stroke="rgba(5,15,11,.32)" stroke-width=".45"/><path d="M-4.3 -18.8 Q0 -20.1 4.3 -18.8" fill="none" stroke="${c.headColor}" stroke-width="1.1" stroke-linecap="round"/>`;
    }
    let prop = '';
    if (c.accessory === 'clipboard') {
      prop = `<g transform="translate(4.1 -11.3) rotate(4)"><rect x="0" y="0" width="4.3" height="5.6" rx=".8" fill="#d9e6dc" stroke="rgba(5,15,11,.35)" stroke-width=".4"/><rect x="1.2" y="-.7" width="1.9" height="1.2" rx=".4" fill="#5d7a6a"/><path d="M.9 2.2 H3.4 M.9 3.5 H3" stroke="rgba(7,19,14,.4)" stroke-width=".45" stroke-linecap="round"/></g>`;
    } else if (c.accessory === 'book') {
      prop = `<g transform="translate(-8 -10.2) rotate(-5)"><rect x="0" y="0" width="4.2" height="5.2" rx=".6" fill="${c.accent}" stroke="rgba(5,15,11,.35)" stroke-width=".4"/><path d="M1 0 V5.2" stroke="rgba(240,247,241,.5)" stroke-width=".45"/></g>`;
    } else if (c.accessory === 'bag') {
      prop = `<g transform="translate(5 -9.2)"><path d="M.3 0 H4.2 L4.8 6.4 H-.3 Z" fill="${c.dot}" stroke="rgba(5,15,11,.35)" stroke-width=".4"/><path d="M1.2 .2 Q1.2 -2.4 2.3 -2.4 Q3.4 -2.4 3.4 .2" fill="none" stroke="rgba(7,19,14,.55)" stroke-width=".55"/></g>`;
    } else if (c.accessory === 'toolbox') {
      prop = `<g transform="translate(4.6 -8.2)"><rect x="0" y="0" width="4.8" height="3.8" rx=".7" fill="${c.accent}" stroke="rgba(5,15,11,.4)" stroke-width=".4"/><path d="M1.4 0 V-1.3 H3.4 V0" fill="none" stroke="rgba(7,19,14,.6)" stroke-width=".6"/><path d="M0 1.9 H4.8" stroke="rgba(7,19,14,.3)" stroke-width=".45"/></g>`;
    }
    return `${legs}${body}${arms}${head}${wear}${prop}`;
  }

  /* ----- vector portrait (36×36) ----- */
  function portraitSvg(c) {
    const oc = c.outfitColor;
    let wear = '';
    if (c.head === 'ghutra') {
      wear = `<path d="M10.6 14.8 Q10.8 6.4 18 6.2 Q25.2 6.4 25.4 14.8 L26.6 23.2 L22.9 22.3 L22.6 14.3 Q18 11.5 13.4 14.3 L13.1 22.3 L9.4 23.2 Z" fill="${c.headColor}" stroke="rgba(5,15,11,.28)" stroke-width=".6"/><path d="M12.8 9.7 Q18 7.2 23.2 9.7" fill="none" stroke="#1a231e" stroke-width="1.4" stroke-linecap="round"/>`;
    } else if (c.head === 'hijab') {
      wear = `<path fill-rule="evenodd" d="M18 6.8 Q25.4 7 25.4 15.8 L26.8 24.8 Q21.8 26.4 18 24.2 Q14.2 26.4 9.2 24.8 L10.6 15.8 Q10.6 7 18 6.8 Z M18 10.2 Q13.6 10.2 13.6 15.8 Q13.6 21 18 21.4 Q22.4 21 22.4 15.8 Q22.4 10.2 18 10.2 Z" fill="${c.headColor}" stroke="rgba(5,15,11,.28)" stroke-width=".6"/><path d="M14.2 9.8 Q18 8 21.8 9.8" fill="none" stroke="rgba(255,255,255,.2)" stroke-width=".7"/>`;
    } else {
      wear = `<path d="M10.4 11.4 Q10.8 5.4 18 5.2 Q25.2 5.4 25.6 11.4 Z" fill="${c.headColor}" stroke="rgba(5,15,11,.28)" stroke-width=".6"/><path d="M9.4 11.4 Q18 8.8 26.6 11.4" fill="none" stroke="${c.headColor}" stroke-width="2" stroke-linecap="round"/>`;
    }
    const collar = (c.accessory === 'clipboard')
      ? `<path d="M12.5 28.5 L18 34 L23.5 28.5" fill="none" stroke="rgba(7,19,14,.22)" stroke-width="1"/>`
      : '';
    return `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M5.5 37 Q7.5 27 18 26.2 Q28.5 27 30.5 37 Z" fill="${oc}" stroke="rgba(5,15,11,.35)" stroke-width=".8"/><path d="M7.6 34 Q9 27.8 18 26.9" fill="none" stroke="rgba(255,255,255,.2)" stroke-width=".8"/>${collar}<circle cx="18" cy="15.5" r="7" fill="${c.skin}"/><circle cx="15.6" cy="15.5" r=".78" fill="#1c1a16" opacity=".68"/><circle cx="20.4" cy="15.5" r=".78" fill="#1c1a16" opacity=".68"/><path d="M16.4 19.2 Q18 20.3 19.6 19.2" stroke="#6e4d3b" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".7"/>${wear}</svg>`;
  }

  /* ================= NPC mounting & motion ================= */
  const ISO = { cx: 257, cy: 34, kx: 21.65, ky: 12.5 };
  const MAP2D = { x0: 26, dx: 46.2, y0: 22, dy: 24.8 };
  const npcs3dEl = $('#npcs3d');
  const npcs2dEl = $('#npcs2d');
  const npcNodes3d = {};
  const npcNodes2d = {};

  function mountNpcs() {
    npcs3dEl.innerHTML = CITIZENS.map((c) => {
      const w = Math.max(36, c.name.length * 3.5 + 9);
      return `<g class="npc" data-npc="${c.id}" transform="translate(0 0)">
        <circle class="npc-halo" cx="0" cy="-12" r="12"/>
        <ellipse class="npc-shadow" cx="0.6" cy="0" rx="5.2" ry="2.1"/>
        <g class="npc-flip"><g class="npc-bob">${figureSvg(c)}</g></g>
        <circle class="npc-hit" cx="0" cy="-12" r="13"/>
        <g class="npc-tag"><rect x="${(-w / 2).toFixed(1)}" y="-42" width="${w.toFixed(1)}" height="9.5" rx="3"/><text y="-35.4">${esc(c.name)}</text></g>
      </g>`;
    }).join('');
    npcs2dEl.innerHTML = CITIZENS.map((c) => `
      <g class="map-npc" data-npc="${c.id}" transform="translate(0 0)">
        <circle class="mn-ring" r="6.6"/>
        <circle class="mn-dot" r="4.2" fill="${c.dot}"/>
        <text class="mn-ini" y="1.9">${esc(c.initials[0])}</text>
      </g>`).join('');

    $$('.npc', npcs3dEl).forEach((n) => { npcNodes3d[n.dataset.npc] = n; });
    $$('.map-npc', npcs2dEl).forEach((n) => { npcNodes2d[n.dataset.npc] = n; });
  }

  function npcPosAt(c, t) {
    const u = (t * c.speed + c.phase) % 2;
    const p = u < 1 ? u : 2 - u;
    const a = c.path[0], b = c.path[1];
    const x = a[0] + (b[0] - a[0]) * p;
    const y = a[1] + (b[1] - a[1]) * p;
    const sdx = ((b[0] - a[0]) - (b[1] - a[1])) * (u < 1 ? 1 : -1);
    return { x, y, flip: sdx < 0 ? -1 : 1 };
  }

  function applyNpcFrame(t) {
    CITIZENS.forEach((c, i) => {
      const pos = npcPosAt(c, t);
      const sx = ISO.cx + (pos.x - pos.y) * ISO.kx;
      const sy = ISO.cy + (pos.x + pos.y) * ISO.ky;
      const bob = (Math.sin(t * 7.4 + i * 1.7) * 0.7).toFixed(2);
      const n3 = npcNodes3d[c.id];
      if (n3) {
        n3.setAttribute('transform', `translate(${sx.toFixed(2)} ${sy.toFixed(2)})`);
        n3.querySelector('.npc-flip').setAttribute('transform', `scale(${pos.flip} 1)`);
        n3.querySelector('.npc-bob').setAttribute('transform', `translate(0 ${bob})`);
      }
      const n2 = npcNodes2d[c.id];
      if (n2) {
        const mx = MAP2D.x0 + pos.x * MAP2D.dx;
        const my = MAP2D.y0 + pos.y * MAP2D.dy;
        n2.setAttribute('transform', `translate(${mx.toFixed(2)} ${my.toFixed(2)})`);
      }
    });
  }

  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function startMotion() {
    if (body.classList.contains('instant') || reduceMotion) {
      applyNpcFrame(3.6);
      return;
    }
    let start = null;
    const loop = (now) => {
      if (start === null) start = now;
      applyNpcFrame(3.6 + (now - start) / 1000);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ================= Citizen dossier ================= */
  const citizenCard = $('#citizenCard');
  const ccAvatar = $('#ccAvatar');
  const ccName = $('#ccName');
  const ccRole = $('#ccRole');
  const ccQuote = $('#ccQuote');
  const ccTrustBar = $('#ccTrustBar');
  const ccNeedsBar = $('#ccNeedsBar');
  const ccTrustVal = $('#ccTrustVal');
  const ccNeedsVal = $('#ccNeedsVal');

  function syncNpcActive() {
    $$('[data-npc]').forEach((n) => {
      const on = cardOpen && n.dataset.npc === activeNpc;
      n.classList.toggle('is-active', on);
    });
  }

  function renderCitizenCard() {
    const c = CITIZENS.find((x) => x.id === activeNpc);
    if (!c || !cardOpen) {
      citizenCard.classList.remove('is-open');
      syncNpcActive();
      return;
    }
    const d = DISTRICTS[c.district];
    ccAvatar.innerHTML = portraitSvg(c);
    ccAvatar.style.background = c.avatarBg;
    ccName.textContent = c.name;
    ccRole.textContent = `${c.role} · ${d ? d.name : 'Riyadh'}`;
    ccQuote.textContent = c.quote;
    ccTrustBar.style.width = `${c.trust}%`;
    ccNeedsBar.style.width = `${c.needs}%`;
    ccTrustVal.textContent = `${Math.round(c.trust)}%`;
    ccNeedsVal.textContent = `${Math.round(c.needs)}%`;
    citizenCard.classList.add('is-open');
    syncNpcActive();
  }

  function selectCitizen(id, opts = {}) {
    const c = CITIZENS.find((x) => x.id === id);
    if (!c) return;
    activeNpc = id;
    cardOpen = true;
    if (!opts.keepDistrict) selectDistrict(c.district, { silent: true });
    renderCitizenCard();
    if (!opts.silent) hideHint();
  }

  npcs3dEl.addEventListener('click', (e) => {
    const node = e.target.closest('.npc');
    if (node) selectCitizen(node.dataset.npc);
  });
  npcs2dEl.addEventListener('click', (e) => {
    const node = e.target.closest('.map-npc');
    if (node) selectCitizen(node.dataset.npc);
  });

  $$('.dgroup').forEach((g) => {
    g.addEventListener('click', () => {
      selectDistrict(g.dataset.district);
    });
  });

  $('#ccClose').addEventListener('click', () => {
    cardOpen = false;
    renderCitizenCard();
  });

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    const typing = !!(t && t.closest && t.closest('.rename-input'));
    if (e.key === 'Escape' && cardOpen && !typing) {
      cardOpen = false;
      renderCitizenCard();
    }
  });

  /* ================= Nearby citizens pill ================= */
  function buildPill() {
    const avs = $('#pillAvatars');
    avs.innerHTML = CITIZENS.slice(0, 4).map((c) => `<span class="pill-av" style="background:${c.dot}">${esc(c.initials)}</span>`).join('');
    $('#pillCount').textContent = `${CITIZENS.length} nearby`;
  }

  $('#citizenPill').addEventListener('click', () => {
    const idx = CITIZENS.findIndex((c) => c.id === activeNpc);
    const next = CITIZENS[(idx + 1) % CITIZENS.length];
    selectCitizen(next.id);
  });

  /* ================= Init / preview params ================= */
  restoreCityState();
  mountNpcs();
  syncDistrictLabels();
  updateCityStats();
  buildPill();

  const viewParam = params.get('view') || params.get('mode');
  setView(viewParam === '2d' ? '2d' : '3d');

  const districtParam = params.get('district');
  const initialDistrict = districtParam && DISTRICTS[districtParam] ? districtParam : 'olaya';
  selectDistrict(initialDistrict, { silent: true });

  const budgetParam = params.get('budget');
  const priorityParam = params.get('priority');
  if ((budgetParam || priorityParam) && DISTRICTS[selectedDistrict]) {
    const d = DISTRICTS[selectedDistrict];
    if (BUDGETS[budgetParam]) d.pending.budget = budgetParam;
    if (PRIORITY_LABELS[priorityParam]) d.pending.priority = priorityParam;
    renderDistrictPanel();
    if (params.get('apply') === '1') applyChanges();
  }

  const npcParam = params.get('npc');
  if (npcParam === 'none' || npcParam === '0') {
    cardOpen = false;
  } else if (npcParam && CITIZENS.some((c) => c.id === npcParam)) {
    selectCitizen(npcParam, { keepDistrict: true, silent: true });
  } else if (!npcParam) {
    if (districtParam && DISTRICTS[districtParam]) {
      const match = CITIZENS.find((c) => c.district === selectedDistrict);
      if (match) selectCitizen(match.id, { keepDistrict: true, silent: true });
      else cardOpen = false;
    } else {
      selectCitizen('fahad', { keepDistrict: true, silent: true });
    }
  }
  renderCitizenCard();
  startMotion();

  if (params.get('hint') === '0') {
    hintDismissed = true;
    viewHint.classList.add('is-hidden');
  }

  if (params.get('toast')) toast(params.get('toast'));

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fit);
  }
})();
