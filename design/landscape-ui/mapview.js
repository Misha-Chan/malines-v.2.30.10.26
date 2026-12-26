(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const body = document.body;
  const params = new URLSearchParams(location.search);
  const device = $('#device');
  const toastEl = $('#toast');
  const mapLayer = $('#mapLayer');
  const mapTransform = $('#mapTransform');
  const mapSvg = $('#mapSvg');
  const highlight = $('#provinceHighlight');
  const decisionsBtn = $('#decisionsBtn');
  const decisionsPanel = $('#decisionsPanel');
  const decisionsBadge = $('#decisionsBadge');
  const dateChip = $('#dateChip');
  const fullBtn = $('#fullBtn');
  const store = window.Malines ? window.Malines.store : null;

  const W = 844;
  const H = 390;
  const MIN_SCALE = 1;
  const MAX_SCALE = 4.2;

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

  /* ================= Map view state ================= */
  const view = { scale: 1, x: 0, y: 0 };

  function clampView() {
    view.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale));
    const minX = W - W * view.scale;
    const minY = H - H * view.scale;
    view.x = Math.min(0, Math.max(minX, view.x));
    view.y = Math.min(0, Math.max(minY, view.y));
  }

  function applyView(animate) {
    if (mapTransform._raf) {
      cancelAnimationFrame(mapTransform._raf);
      mapTransform._raf = 0;
    }
    mapTransform.style.transition = animate && !body.classList.contains('instant')
      ? 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)'
      : 'none';
    mapTransform.style.transform = `translate(${view.x.toFixed(2)}px, ${view.y.toFixed(2)}px) scale(${view.scale.toFixed(4)})`;
  }

  function zoomAt(factor, cx = W / 2, cy = H / 2) {
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * factor));
    const k = next / view.scale;
    view.x = cx - (cx - view.x) * k;
    view.y = cy - (cy - view.y) * k;
    view.scale = next;
    clampView();
    applyView(true);
  }

  function recenter() {
    view.scale = 1;
    view.x = 0;
    view.y = 0;
    applyView(true);
  }

  /* screen (client) coords -> 844x390 map-space coords */
  function screenPoint(clientX, clientY) {
    const r = mapLayer.getBoundingClientRect();
    return {
      x: (clientX - r.left) * (W / r.width),
      y: (clientY - r.top) * (H / r.height),
    };
  }

  /* ----- controls ----- */
  $('#zoomIn').addEventListener('click', () => zoomAt(1.4));
  $('#zoomOut').addEventListener('click', () => zoomAt(1 / 1.4));
  $('#recenterBtn').addEventListener('click', () => {
    recenter();
    toast('View reset');
  });

  /* ----- wheel zoom ----- */
  mapLayer.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = screenPoint(e.clientX, e.clientY);
    const f = Math.exp(-e.deltaY * 0.0012);
    zoomAt(f, p.x, p.y);
  }, { passive: false });

  /* ----- drag pan / tap select ----- */
  let drag = null;

  mapLayer.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest && e.target.closest('.decisions, .map-tools, .prov-card, .round-btn')) return;
    const p = screenPoint(e.clientX, e.clientY);
    drag = {
      id: e.pointerId,
      sx: p.x,
      sy: p.y,
      ox: view.x,
      oy: view.y,
      moved: false,
      target: e.target,
    };
    try { mapLayer.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
  });

  mapLayer.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const p = screenPoint(e.clientX, e.clientY);
    const dx = p.x - drag.sx;
    const dy = p.y - drag.sy;
    if (!drag.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
      drag.moved = true;
      mapLayer.classList.add('dragging');
    }
    if (drag.moved) {
      view.x = drag.ox + dx;
      view.y = drag.oy + dy;
      clampView();
      applyView(false);
    }
  });

  function endDrag(e, cancelled) {
    if (!drag || drag.id !== e.pointerId) return;
    const current = drag;
    try { mapLayer.releasePointerCapture(e.pointerId); } catch (_) { /* noop */ }
    mapLayer.classList.remove('dragging');
    drag = null;
    if (cancelled || current.moved) return;
    handleMapTap(current.target);
  }

  mapLayer.addEventListener('pointerup', (e) => endDrag(e, false));
  mapLayer.addEventListener('pointercancel', (e) => endDrag(e, true));

  mapLayer.addEventListener('dblclick', (e) => {
    if (e.target.closest && e.target.closest('.city, .province')) return;
    const p = screenPoint(e.clientX, e.clientY);
    zoomAt(e.shiftKey ? 1 / 1.5 : 1.5, p.x, p.y);
  });

  /* ================= Province selection ================= */
  let selectedId = null;
  let selectedName = 'Riyadh';
  let selectedOwner = 'nejd';
  let selectedOwnerName = 'Kingdom of Saudi Arabia';

  const STATE_PROVINCE_BY_MAP_ID = {
    p6076: 'riyadh',
    p5806: 'qassim',
    p5924: 'eastern',
    p6512: 'hejaz',
    p6439: 'hejaz',
    p0554: 'asir',
    p0581: 'tabuk',
    p6776: 'hail',
    p0552: 'najran',
  };

  function stateProvinceFor(id, name) {
    if (STATE_PROVINCE_BY_MAP_ID[id]) return STATE_PROVINCE_BY_MAP_ID[id];
    const n = String(name || '').toLowerCase();
    if (n.includes('riyadh')) return 'riyadh';
    if (n.includes('qassim') || n.includes('burayd')) return 'qassim';
    if (n.includes('eastern') || n.includes('dammam')) return 'eastern';
    if (n.includes('jeddah') || n.includes('medina') || n.includes('hejaz')) return 'hejaz';
    if (n.includes('abha') || n.includes('asir')) return 'asir';
    if (n.includes('tabuk')) return 'tabuk';
    if (n.includes('hail')) return 'hail';
    if (n.includes('najran')) return 'najran';
    return 'riyadh';
  }

  function applyClaim(prov) {
    if (!prov) return;
    Array.from(prov.classList).forEach((c) => {
      if (c.indexOf('owner-') === 0 && c !== 'owner-nejd') prov.classList.remove(c);
    });
    prov.classList.add('owner-nejd', 'is-player');
    prov.dataset.owner = 'nejd';
    prov.dataset.ownerName = 'Kingdom of Saudi Arabia';
    const oldFill = prov.getAttribute('fill');
    if (oldFill && oldFill.indexOf('playerFill') === -1) prov.setAttribute('fill', 'url(#playerFill)');
  }

  function fmtCompact(n) {
    const v = Number(n) || 0;
    const abs = Math.abs(v);
    if (abs >= 1e6) {
      const x = v / 1e6;
      return (x >= 10 ? x.toFixed(1) : x.toFixed(2)).replace(/\.?0+$/, '') + 'M';
    }
    if (abs >= 1e3) {
      const x = v / 1e3;
      return (x >= 100 ? x.toFixed(0) : x.toFixed(1)).replace(/\.0$/, '') + 'K';
    }
    return String(Math.round(v));
  }

  function hash01(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 10000) / 10000;
  }

  function provinceStats(id, owner, pop, rawLoyalty, rawGarrison) {
    const seed = hash01(id || 'p0000');
    let loyalty;
    if (id === 'p6076') {
      loyalty = 88;
    } else if (Number(rawLoyalty) && Number(rawLoyalty) !== 50) {
      loyalty = Number(rawLoyalty);
    } else if (owner === 'nejd') {
      loyalty = 72 + Math.round(seed * 22);
    } else if (owner === 'unclaimed') {
      loyalty = 22 + Math.round(seed * 38);
    } else {
      loyalty = 38 + Math.round(seed * 42);
    }

    let garrison;
    if (id === 'p6076') {
      garrison = 1700;
    } else if (Number(rawGarrison) > 0) {
      garrison = Number(rawGarrison);
    } else if (owner === 'nejd') {
      garrison = Math.round(pop * (0.0012 + seed * 0.0014));
    } else {
      garrison = Math.round(pop * (0.0004 + seed * 0.0006));
    }

    return {
      loyalty: Math.max(0, Math.min(100, Math.round(loyalty))),
      garrison,
    };
  }

  function handleMapTap(target) {
    if (!target || !target.closest) return;
    const city = target.closest('.city');
    if (city) {
      if (city.dataset.city === 'Riyadh' && window.Malines) {
        window.Malines.go('cities', { toast: 'Entering Riyadh' });
        return;
      }
      selectProvince(city.dataset.province);
      return;
    }
    const prov = target.closest('.province');
    if (prov) selectProvince(prov.dataset.id);
  }

  function selectProvince(id) {
    if (!mapSvg) return;
    let prov = null;
    try {
      prov = mapSvg.querySelector(`.province[data-id="${CSS.escape(id)}"]`);
    } catch (_) {
      prov = $$('.province', mapSvg).find((el) => el.dataset.id === id) || null;
    }
    if (!prov) return;

    selectedId = id;
    $$('.province.selected', mapSvg).forEach((el) => el.classList.remove('selected'));
    prov.classList.add('selected');

    if (highlight) {
      highlight.setAttribute('d', prov.getAttribute('d') || '');
      highlight.style.display = '';
    }

    const name = (prov.dataset.nameEn || prov.dataset.name || id).trim() || id;
    const owner = prov.dataset.owner || '';
    const ownerName = prov.dataset.ownerName || owner || 'Unknown';
    const pop = Number(prov.dataset.pop) || 0;
    const area = Number(prov.dataset.area) || 0;
    const { loyalty, garrison } = provinceStats(
      id,
      owner,
      pop,
      prov.dataset.loyalty,
      prov.dataset.garrison
    );

    selectedName = name;
    selectedOwner = owner;
    selectedOwnerName = ownerName;

    const nameEl = $('#provName');
    nameEl.textContent = name;
    nameEl.classList.remove('size-m', 'size-s', 'size-xs');
    if (name.length > 30) nameEl.classList.add('size-xs');
    else if (name.length > 21) nameEl.classList.add('size-s');
    else if (name.length > 13) nameEl.classList.add('size-m');
    $('#provOwner').textContent = ownerName;
    $('#provKicker').textContent =
      owner === 'nejd' ? (id === 'p6076' ? 'Capital province' : 'Saudi province')
        : owner === 'unclaimed' ? 'Unclaimed territory'
          : 'Foreign province';
    $('#statPop').textContent = fmtCompact(pop);
    $('#statArea').textContent = fmtCompact(area);
    $('#statLoyaltyLabel').textContent = 'Loyalty';
    $('#statLoyalty').textContent = `${loyalty}%`;
    $('#statGarrison').textContent = garrison > 0 ? fmtCompact(garrison) : '—';
    $('#pmLabel').textContent = 'Loyalty';
    $('#pmFill').style.width = `${loyalty}%`;
    $('#pmVal').textContent = `${loyalty}%`;
    $('#provAction').textContent = owner === 'nejd' ? 'Administer' : owner === 'unclaimed' ? 'Claim' : 'Diplomacy';
    $('#provAction').setAttribute('aria-label', `${$('#provAction').textContent} ${name}`);
  }

  /* ================= Decisions popover ================= */
  let decisionsOpen = false;

  function setDecisions(open) {
    decisionsOpen = open;
    decisionsPanel.classList.toggle('open', open);
    decisionsPanel.setAttribute('aria-hidden', String(!open));
    decisionsBtn.setAttribute('aria-expanded', String(open));
  }

  function updateBadge() {
    const left = $$('.dec-item:not(.done)', decisionsPanel).length;
    decisionsBadge.textContent = String(left);
    decisionsBadge.classList.toggle('zero', left === 0);
  }

  const approvedDecisions = store && Array.isArray(store.decisions) ? store.decisions : [];
  $$('.dec-item', decisionsPanel).forEach((item) => {
    const name = $('.dec-name', item)?.textContent.trim() || '';
    if (!approvedDecisions.includes(name)) return;
    item.classList.add('done');
    const btn = $('.dec-go', item);
    if (btn) {
      btn.textContent = 'Approved';
      btn.disabled = true;
    }
  });
  updateBadge();

  decisionsBtn.addEventListener('click', () => setDecisions(!decisionsOpen));
  $('#decClose').addEventListener('click', () => setDecisions(false));

  $$('.dec-go', decisionsPanel).forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.dec-item');
      if (!item || item.classList.contains('done')) return;
      const name = $('.dec-name', item)?.textContent.trim() || 'Decision';
      item.classList.add('done');
      btn.textContent = 'Approved';
      btn.disabled = true;
      if (store && window.Malines) {
        if (!Array.isArray(store.decisions)) store.decisions = [];
        if (!store.decisions.includes(name)) store.decisions.push(name);
        window.Malines.saveStore();
      }
      updateBadge();
      toast(`Approved · ${name}`);
    });
  });

  document.addEventListener('pointerdown', (e) => {
    if (!decisionsOpen) return;
    if (e.target.closest && (e.target.closest('#decisionsPanel') || e.target.closest('#decisionsBtn'))) return;
    setDecisions(false);
  }, true);

  /* ================= Date / time speed ================= */
  const savedSpeed = store && [0, 1, 2, 3].includes(store.speed) ? store.speed : 1;
  dateChip.dataset.speed = String(savedSpeed);

  dateChip.addEventListener('click', () => {
    const cur = Number(dateChip.dataset.speed || '1');
    const next = cur === 1 ? 2 : cur === 2 ? 3 : cur === 3 ? 0 : 1;
    dateChip.dataset.speed = String(next);
    if (store && window.Malines) {
      store.speed = next;
      window.Malines.saveStore();
    }
    const labels = {
      0: 'Time paused',
      1: 'Time speed · ×1',
      2: 'Time speed · ×2',
      3: 'Time speed · ×3',
    };
    toast(labels[next]);
  });

  /* ================= Card action ================= */
  $('#provAction').addEventListener('click', () => {
    const label = $('#provAction').textContent.trim();
    if (!window.Malines || !selectedId) {
      toast(`${label} ${selectedName}`);
      return;
    }
    if (selectedOwner === 'nejd') {
      window.Malines.go('state', {
        query: { province: stateProvinceFor(selectedId, selectedName) },
        toast: `Administering ${selectedName}`,
      });
      return;
    }
    if (selectedOwner === 'unclaimed') {
      const prov = mapSvg ? $$('.province', mapSvg).find((el) => el.dataset.id === selectedId) : null;
      if (!prov) return;
      applyClaim(prov);
      const list = window.Malines.store.claimed || (window.Malines.store.claimed = []);
      if (!list.includes(selectedId)) list.push(selectedId);
      window.Malines.saveStore();
      selectProvince(selectedId);
      toast(`Claimed · ${selectedName} joined the Kingdom`);
      return;
    }
    window.Malines.go('chat', { toast: `Diplomacy · ${selectedOwnerName}` });
  });

  /* ================= Escape ================= */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (decisionsOpen) {
      setDecisions(false);
    } else if (view.scale > 1.001) {
      recenter();
      toast('View reset');
    }
  });

  /* ================= Preview params ================= */
  if (window.Malines && Array.isArray(window.Malines.store.claimed)) {
    window.Malines.store.claimed.forEach((id) => {
      const prov = mapSvg ? $$('.province', mapSvg).find((el) => el.dataset.id === id) : null;
      if (prov) applyClaim(prov);
    });
  }
  selectProvince(params.get('province') || 'p6076');

  if (params.get('panel') === '1') {
    setDecisions(true);
    if (body.classList.contains('instant')) {
      decisionsPanel.style.transition = 'none';
    }
  }

  if (params.get('zoom')) {
    const z = Math.min(MAX_SCALE, Math.max(MIN_SCALE, parseFloat(params.get('zoom')) || 1));
    if (z > 1) {
      const cx = parseFloat(params.get('cx'));
      const cy = parseFloat(params.get('cy'));
      if (!Number.isNaN(cx) && !Number.isNaN(cy)) {
        zoomAt(z, cx, cy);
      } else {
        view.scale = z;
        view.x = (W - W * z) / 2;
        view.y = (H - H * z) / 2;
        clampView();
        applyView(false);
      }
    }
  }

  applyView(false);
  updateBadge();
  if (params.get('toast')) toast(params.get('toast'));

  // late font load can slightly change HUD metrics; refresh fit if needed
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fit);
  }
})();
