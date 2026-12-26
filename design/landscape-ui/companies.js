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
  let treasury = 48.2; // in millions
  let sector = 'industry';
  let sectorLabel = 'Industry';
  let sectorIcon = 'i-industry';
  let size = 'medium';
  let activeCompanyCard = $('#companyList .company-card.is-active');

  const SIZES = {
    small:  { label: 'Small',  cost: 3.0,  output: 60,  jobs: 1.1, unrest: 1 },
    medium: { label: 'Medium', cost: 6.0,  output: 120, jobs: 2.4, unrest: 2 },
    large:  { label: 'Large',  cost: 10.0, output: 210, jobs: 4.2, unrest: 3 },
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

  /* ================= Existing company cards ================= */
  const list = $('#companyList');

  function activateCard(card, silent) {
    if (!card) return;
    $$('.company-card', list).forEach((c) => c.classList.toggle('is-active', c === card));
    activeCompanyCard = card;
    if (!silent) {
      if (card.dataset.toast) toast(card.dataset.toast);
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

    const card = document.createElement('button');
    card.className = 'company-card';
    card.type = 'button';
    card.dataset.toast = `${name} · ${sectorLabel} · ${s.label} scale`;
    card.innerHTML = `
      <span class="co-ico"><svg viewBox="0 0 24 24"><use href="#${escapeHtml(sectorIcon)}"/></svg></span>
      <span class="co-info">
        <span class="co-name">${escapeHtml(name)}</span>
        <span class="co-meta">${escapeHtml(sectorLabel)} · ${escapeHtml(s.label)} · New</span>
        <span class="co-meter"><i style="width:24%"></i></span>
      </span>
      <span class="co-side">
        <span class="co-rev">New</span>
        <svg class="co-chev" viewBox="0 0 24 24"><use href="#i-chevron"/></svg>
      </span>
    `;
    list.insertBefore(card, list.firstChild);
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

  updateSummary();

  if (params.get('toast')) toast(params.get('toast'));

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fit);
  }
})();
