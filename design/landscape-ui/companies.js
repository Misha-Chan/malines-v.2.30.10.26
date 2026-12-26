(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const device = $('#device');
  const toastEl = $('#toast');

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
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
  }

  /* ================= Device fitting (desktop) ================= */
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

  /* ================= Fullscreen ================= */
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

  /* ================= State ================= */
  const MAX_SLOTS = 6;
  const EXPAND_COST = 3.0;
  const store = window.Malines ? window.Malines.store : null;
  let treasury = store && typeof store.treasury === 'number' ? store.treasury : 48.2; // in millions
  let sector = 'industry';
  let sectorLabel = 'Industry';
  let sectorIcon = 'i-industry';
  let size = 'medium';
  let activeCompanyCard = $('#companyList .company-card.is-active');

  const SIZES = {
    small:  { label: 'Small',  cost: 3.0,  output: 60,  jobs: 1.1, unrest: 1, rev: 1.2 },
    medium: { label: 'Medium', cost: 6.0,  output: 120, jobs: 2.4, unrest: 2, rev: 2.8 },
    large:  { label: 'Large',  cost: 10.0, output: 210, jobs: 4.2, unrest: 3, rev: 5.4 },
  };

  const fmtM = (v) => `${v.toFixed(1)}M`;

  function updateSummary() {
    const s = SIZES[size];
    $('#effCost').textContent = fmtM(s.cost);
    $('#effOutput').textContent = `+${s.output}`;
    $('#effJobs').textContent = `+${s.jobs.toFixed(1)}K`;
    $('#effUnrest').textContent = `−${s.unrest}`;
    $('#foundCost').textContent = fmtM(s.cost);
    $('#treasuryAvail').textContent = fmtM(treasury);
    $('#treasuryValue').textContent = fmtM(treasury);
    const count = $$('#companyList .company-card').length;
    const label = `${count} / ${MAX_SLOTS}`;
    $('#companyCount').textContent = label;
    $('#slotPill').textContent = label;
  }

  /* ================= Sector selection ================= */
  function setSector(btn) {
    $$('.sector-btn').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    sector = btn.dataset.sector || 'industry';
    sectorLabel = btn.dataset.label || 'Industry';
    sectorIcon = btn.dataset.icon || 'i-industry';
  }

  $$('.sector-btn').forEach((btn) => {
    btn.addEventListener('click', () => setSector(btn));
  });

  /* ================= Scale selection ================= */
  function setSize(btn) {
    $$('.seg-btn').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    size = btn.dataset.size || 'medium';
    updateSummary();
  }

  $$('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => setSize(btn));
  });

  /* ================= Existing / stored company cards ================= */
  const list = $('#companyList');

  function syncStoreTreasury() {
    if (store) store.treasury = treasury;
  }

  function readCard(card) {
    const stored = store && Array.isArray(store.companies)
      ? store.companies.find((c) => c.id === card.dataset.companyId)
      : null;
    const revText = $('.co-rev', card)?.textContent.trim() || '0';
    const revenue = parseFloat(card.dataset.revenue || revText) || 0;
    const meterRaw = card.dataset.meter || ($('.co-meter i', card)?.style.width) || '50';
    const meter = Math.max(0, Math.min(100, parseFloat(meterRaw) || 0));
    const sectorName = card.dataset.sector || stored?.sectorLabel || sectorLabel;
    const founded = card.dataset.founded || stored?.founded || '1958';
    const scale = card.dataset.scale || stored?.scaleLabel || 'Regional';
    const status = card.dataset.status || stored?.status || 'Operating';
    const note = card.dataset.note || stored?.note ||
      'A state enterprise returning revenue to the national treasury each quarter.';
    return {
      id: card.dataset.companyId,
      name: $('.co-name', card)?.textContent.trim() || 'Company',
      meta: stored ? `${sectorName} · ${scale} · Est. ${founded}` : `${sectorName} · Est. ${founded}`,
      sector: sectorName,
      scale,
      status,
      note,
      revenue,
      revenueLabel: `${revenue.toFixed(1)}M`,
      meter,
    };
  }

  function paintCardNumbers(card, revenue, meter, status) {
    card.dataset.revenue = String(revenue);
    card.dataset.meter = String(meter);
    if (status) card.dataset.status = status;
    const rev = $('.co-rev', card);
    if (rev) rev.textContent = `${revenue.toFixed(1)}M`;
    const bar = $('.co-meter i', card);
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, meter))}%`;
  }

  function applyStoredEdits() {
    if (!store) return;
    $$('.company-card', list).forEach((card) => {
      const edit = store.companyEdits && store.companyEdits[card.dataset.companyId];
      if (!edit) return;
      const revenue = Number.isFinite(edit.revenue) ? edit.revenue : (parseFloat(card.dataset.revenue) || 0);
      const meter = Number.isFinite(edit.meter) ? edit.meter : (parseFloat(card.dataset.meter) || 0);
      paintCardNumbers(card, revenue, meter, edit.status || card.dataset.status || 'Operating');
    });
  }

  function renderStoredCompanies() {
    if (!store || !Array.isArray(store.companies)) return;
    store.companies.forEach((c) => {
      if (!c || !c.id || !c.name) return;
      if (list.querySelector(`.company-card[data-company-id="${CSS.escape(c.id)}"]`)) return;
      const card = document.createElement('button');
      card.className = 'company-card';
      card.type = 'button';
      card.dataset.companyId = c.id;
      card.dataset.sector = c.sectorLabel || c.sector || 'Industry';
      card.dataset.founded = c.founded || '1958';
      card.dataset.scale = c.scaleLabel || c.scale || 'Medium';
      card.dataset.status = c.status || 'New';
      card.dataset.revenue = String(Number.isFinite(c.revenue) ? c.revenue : 1.2);
      card.dataset.meter = String(Number.isFinite(c.meter) ? c.meter : 24);
      card.dataset.note = c.note || '';
      card.dataset.toast = `${card.dataset.sector} · ${card.dataset.scale} · New`;
      const revenue = parseFloat(card.dataset.revenue);
      const meter = parseFloat(card.dataset.meter);
      card.innerHTML = `
        <span class="co-ico"><svg viewBox="0 0 24 24"><use href="#${escapeHtml(c.icon || 'i-industry')}"/></svg></span>
        <span class="co-info">
          <span class="co-name">${escapeHtml(c.name)}</span>
          <span class="co-meta">${escapeHtml(card.dataset.sector)} · ${escapeHtml(card.dataset.scale)} · New</span>
          <span class="co-meter"><i style="width:${Math.max(0, Math.min(100, meter))}%"></i></span>
        </span>
        <span class="co-side">
          <span class="co-rev">${revenue.toFixed(1)}M</span>
          <svg class="co-chev" viewBox="0 0 24 24"><use href="#i-chevron"/></svg>
        </span>
      `;
      list.insertBefore(card, list.firstChild);
    });
    applyStoredEdits();
  }

  function investCard(card) {
    const info = readCard(card);
    if (info.meter >= 100) {
      toast('Company is already fully expanded');
      return false;
    }
    if (EXPAND_COST > treasury + 0.0001) {
      toast('Treasury cannot cover this investment');
      return false;
    }
    treasury = Math.round((treasury - EXPAND_COST) * 10) / 10;
    const revenue = Math.round((info.revenue + 0.8) * 10) / 10;
    const meter = Math.min(100, info.meter + 8);
    const status = 'Expanded';
    paintCardNumbers(card, revenue, meter, status);

    if (store) {
      const stored = store.companies.find((c) => c.id === info.id);
      if (stored) {
        stored.revenue = revenue;
        stored.meter = meter;
        stored.status = status;
      } else {
        store.companyEdits[info.id] = { revenue, meter, status };
      }
      syncStoreTreasury();
      window.Malines.saveStore();
    }
    updateSummary();
    toast(`${info.name} expanded · ${fmtM(EXPAND_COST)} committed · Revenue ${revenue.toFixed(1)}M`);
    return true;
  }

  function activateCard(card, silent) {
    if (!card) return;
    $$('.company-card', list).forEach((c) => c.classList.toggle('is-active', c === card));
    activeCompanyCard = card;
    if (silent) return;
    const info = readCard(card);
    if (window.Malines && window.Malines.companySheet) {
      window.Malines.companySheet(info, {
        cost: EXPAND_COST,
        onInvest: () => investCard(card),
      });
    } else if (card.dataset.toast) {
      toast(card.dataset.toast);
    }
  }

  list.addEventListener('click', (e) => {
    const card = e.target.closest('.company-card');
    if (!card) return;
    activateCard(card);
  });

  /* ================= Found company ================= */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function foundCompany() {
    const nameInput = $('#companyName');
    const name = nameInput.value.trim() || 'Unnamed Company';
    const count = $$('.company-card', list).length;

    if (count >= MAX_SLOTS) {
      toast('Portfolio full · six enterprises is the limit');
      return;
    }

    const s = SIZES[size];
    if (s.cost > treasury + 0.0001) {
      toast('Treasury cannot cover this investment');
      return;
    }

    treasury = Math.round((treasury - s.cost) * 10) / 10;

    const id = `company-${Date.now().toString(36)}`;
    const company = {
      id,
      name,
      sector,
      sectorLabel,
      icon: sectorIcon,
      size,
      scaleLabel: s.label,
      founded: '1958',
      status: 'New',
      revenue: s.rev,
      meter: 24,
      note: `A new ${sectorLabel.toLowerCase()} enterprise established under state ownership in 1958.`,
    };

    const card = document.createElement('button');
    card.className = 'company-card';
    card.type = 'button';
    card.dataset.companyId = id;
    card.dataset.sector = sectorLabel;
    card.dataset.founded = company.founded;
    card.dataset.scale = company.scaleLabel;
    card.dataset.status = company.status;
    card.dataset.revenue = String(company.revenue);
    card.dataset.meter = String(company.meter);
    card.dataset.note = company.note;
    card.dataset.toast = `${name} · ${sectorLabel} · ${s.label} scale`;
    card.innerHTML = `
      <span class="co-ico"><svg viewBox="0 0 24 24"><use href="#${escapeHtml(sectorIcon)}"/></svg></span>
      <span class="co-info">
        <span class="co-name">${escapeHtml(name)}</span>
        <span class="co-meta">${escapeHtml(sectorLabel)} · ${escapeHtml(s.label)} · New</span>
        <span class="co-meter"><i style="width:24%"></i></span>
      </span>
      <span class="co-side">
        <span class="co-rev">${fmtM(company.revenue)}</span>
        <svg class="co-chev" viewBox="0 0 24 24"><use href="#i-chevron"/></svg>
      </span>
    `;
    list.insertBefore(card, list.firstChild);

    if (store) {
      store.companies.push(company);
      syncStoreTreasury();
      window.Malines.saveStore();
    }

    activateCard(card, true);
    updateSummary();
    toast(`${name} established · ${fmtM(s.cost)} committed`);
    nameInput.value = '';
    nameInput.focus();
  }

  $('#foundBtn').addEventListener('click', foundCompany);

  $('#companyName').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      foundCompany();
    }
  });

  /* ================= Preview params ================= */
  if (params.get('name')) $('#companyName').value = params.get('name');

  if (params.get('sector')) {
    const b = $(`.sector-btn[data-sector="${CSS.escape(params.get('sector'))}"]`);
    if (b) setSector(b);
  }

  if (params.get('size')) {
    const b = $(`.seg-btn[data-size="${CSS.escape(params.get('size'))}"]`);
    if (b) setSize(b);
  }

  renderStoredCompanies();
  updateSummary();

  if (params.get('toast')) toast(params.get('toast'));

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fit);
  }
})();
