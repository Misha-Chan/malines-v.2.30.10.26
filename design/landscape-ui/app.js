(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const device = $('#device');
  const toastEl = $('#toast');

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

  if (params.get('plain') === '1') body.classList.add('plain');
  if (params.get('instant') === '1') body.classList.add('instant');
  fit();
  window.addEventListener('resize', fit);

  /* ================= Menu ================= */
  const items = $$('.menu-item');
  let activeIdx = Math.max(0, items.findIndex((i) => i.classList.contains('active')));

  function setActive(idx, focus = false) {
    activeIdx = ((idx % items.length) + items.length) % items.length;
    items.forEach((it, i) => it.classList.toggle('active', i === activeIdx));
    if (focus) items[activeIdx].focus({ preventScroll: true });
  }

  items.forEach((it, i) => {
    it.addEventListener('mouseenter', () => setActive(i));
    it.addEventListener('focus', () => setActive(i));
    it.addEventListener('click', () => {
      setActive(i);
      const action = it.dataset.action;
      if (window.Malines) {
        if (action === 'new') { window.Malines.newGame(); return; }
        if (action === 'continue') { window.Malines.resume(); return; }
        if (action === 'settings') { window.Malines.openSettings(); return; }
        if (action === 'quit') { window.Malines.confirmQuit(); return; }
      }
      toast(it.dataset.toast || it.textContent.trim());
    });
  });

  window.addEventListener('keydown', (e) => {
    const ae = document.activeElement;
    const onMenu = ae === document.body || (ae && ae.classList && ae.classList.contains('menu-item'));
    if (!onMenu) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(activeIdx + 1, true);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(activeIdx - 1, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(items.length - 1, true);
    }
  });

  /* ================= Sound toggle ================= */
  const soundBtn = $('#soundBtn');
  soundBtn.addEventListener('click', () => {
    const muted = soundBtn.classList.toggle('muted');
    soundBtn.setAttribute('aria-pressed', String(muted));
    soundBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    soundBtn.title = muted ? 'Unmute sound' : 'Sound';
    toast(muted ? 'Sound muted' : 'Sound on');
  });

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
      /* fallback: in-page immersive fill */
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

  /* ================= Preview params (for screenshots) ================= */
  if (params.has('active')) setActive(Number(params.get('active')) || 0);
  if (params.get('toast')) toast(params.get('toast'));
})();
