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

  /* ================= Account / registration ================= */
  const home = $('#home');
  const auth = $('#auth');
  const authForm = $('#authForm');
  const authName = $('#authName');
  const authEmail = $('#authEmail');
  const authPassword = $('#authPassword');
  const authConfirm = $('#authConfirm');
  const authSubmit = $('#authSubmit');
  const authSubmitLabel = $('#authSubmitLabel');
  const authMsg = $('#authMsg');
  const authTitle = $('#authTitle');
  const authKicker = $('#authKicker');
  const authSub = $('#authSub');
  const authSwitch = $('#authSwitch');
  const authSwitchText = $('#authSwitchText');
  const authLocal = $('#authLocal');
  const authBack = $('#authBack');
  const authTabs = $$('.auth-tab');
  const authNote = $('#authNote');
  const createBtn = $('#createBtn');
  const loginBtn = $('#loginBtn');
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

  const fieldEl = (name) => auth ? $(`.auth-field[data-field="${name}"]`, auth) : null;
  const fieldInput = (name) => ({
    name: authName,
    email: authEmail,
    password: authPassword,
    confirm: authConfirm,
  }[name]);

  let authMode = 'create';
  let authBusy = false;
  let authReturnFocus = null;
  let authRedirectTimer = 0;

  function accountsCount() {
    return (window.Malines && typeof window.Malines.listAccounts === 'function')
      ? window.Malines.listAccounts().length
      : 0;
  }

  function setAuthMsg(message, kind = 'error') {
    if (!authMsg) return;
    authMsg.textContent = message || '';
    authMsg.classList.toggle('is-error', !!message && kind === 'error');
    authMsg.classList.toggle('is-success', !!message && kind === 'success');
  }

  function markField(name, invalid) {
    const wrap = fieldEl(name);
    const input = fieldInput(name);
    if (wrap) wrap.classList.toggle('is-invalid', !!invalid);
    if (input) {
      if (invalid) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  function clearAuthErrors() {
    ['name', 'email', 'password', 'confirm'].forEach((n) => markField(n, false));
    setAuthMsg('');
  }

  function updateAuthCopy() {
    const count = accountsCount();
    const savedLine = count > 0
      ? `Local simulation · ${count} account${count === 1 ? '' : 's'} stored in this browser`
      : 'Local simulation · saved in this browser';
    if (authLocal) authLocal.textContent = savedLine;

    if (authMode === 'login') {
      authKicker.textContent = 'Returning Player';
      authTitle.textContent = 'Log In';
      authSub.textContent = count > 0
        ? 'Enter your credentials to return to your saved campaign.'
        : 'No royal account yet — switch to Create Account to begin.';
      authSubmitLabel.textContent = 'Log In';
      authSwitchText.textContent = 'New to Malines?';
      authSwitch.textContent = 'Create Account';
    } else {
      authKicker.textContent = 'New Enrollment';
      authTitle.textContent = 'Create Account';
      authSub.textContent = 'Register your name and email to open a campaign in this browser.';
      authSubmitLabel.textContent = 'Create Account';
      authSwitchText.textContent = 'Already have an account?';
      authSwitch.textContent = 'Log In';
    }

    const icon = $('#authSubmit svg', auth);
    if (icon) {
      icon.innerHTML = authMode === 'login'
        ? '<path d="M14.5 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3.5"/><path d="M3.5 12h11M10.5 8l4 4-4 4"/>'
        : '<circle cx="10" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.5 3-5.5 6.5-5.5 1.4 0 2.6.3 3.6.9"/><path d="M18.5 8.5v6M15.5 11.5h6"/>';
    }
  }

  function applyAuthMode(mode, opts = {}) {
    authMode = mode === 'login' ? 'login' : 'create';
    auth.dataset.mode = authMode;
    authTabs.forEach((tab) => {
      const on = tab.dataset.authMode === authMode;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    });

    const isLogin = authMode === 'login';
    const nameField = fieldEl('name');
    const confirmField = fieldEl('confirm');
    if (nameField) nameField.hidden = isLogin;
    if (confirmField) confirmField.hidden = isLogin;

    authPassword.autocomplete = isLogin ? 'current-password' : 'new-password';
    authConfirm.autocomplete = 'new-password';
    authPassword.placeholder = isLogin ? 'Enter your password' : 'At least 6 characters';
    if (isLogin) authPassword.setAttribute('minlength', '1');
    else authPassword.setAttribute('minlength', '6');

    if (opts.keepEmail === false) authEmail.value = '';
    if (opts.clearSecrets !== false) {
      authPassword.value = '';
      authConfirm.value = '';
      authConfirm.setAttribute('minlength', '6');
    }
    clearAuthErrors();
    updateAuthCopy();
  }

  function focusFirstAuthField() {
    const target = authMode === 'login' ? authEmail : authName;
    if (target) {
      setTimeout(() => {
        if (!auth.hidden) {
          try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); }
        }
      }, 40);
    }
  }

  function openAuth(mode, opts = {}) {
    authReturnFocus = opts.from || document.activeElement;
    clearTimeout(authRedirectTimer);
    authBusy = false;
    authSubmit.disabled = false;
    authForm.reset();
    applyAuthMode(mode, { keepEmail: false, clearSecrets: true });
    home.classList.add('auth-open');
    auth.hidden = false;
    focusFirstAuthField();
  }

  function closeAuth() {
    if (auth.hidden) return;
    clearTimeout(authRedirectTimer);
    authBusy = false;
    authSubmit.disabled = false;
    auth.hidden = true;
    home.classList.remove('auth-open');
    clearAuthErrors();
    if (authReturnFocus && authReturnFocus.isConnected) {
      try { authReturnFocus.focus({ preventScroll: true }); } catch (_) { authReturnFocus.focus(); }
    }
  }

  function markErrorField(fieldName, message) {
    clearAuthErrors();
    markField(fieldName, true);
    setAuthMsg(message, 'error');
    const target = fieldInput(fieldName) || authName;
    if (target) {
      try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); }
    }
  }

  function validateForm() {
    const name = authName.value.trim().replace(/\s+/g, ' ');
    const email = authEmail.value.trim().toLowerCase();
    const password = authPassword.value;
    const confirm = authConfirm.value;
    if (authMode === 'create') {
      if (name.length < 2) return { field: 'name', message: 'Enter your full name (at least 2 characters).' };
      if (!emailRe.test(email)) return { field: 'email', message: 'Enter a valid email address.' };
      if (password.length < 6) return { field: 'password', message: 'Password must be at least 6 characters.' };
      if (confirm !== password) return { field: 'confirm', message: 'Passwords do not match.' };
    } else {
      if (!emailRe.test(email)) return { field: 'email', message: 'Enter a valid email address.' };
      if (!password) return { field: 'password', message: 'Enter your password.' };
    }
    return null;
  }

  if (createBtn) {
    createBtn.addEventListener('click', () => openAuth('create', { from: createBtn }));
  }
  if (loginBtn) {
    loginBtn.addEventListener('click', () => openAuth('login', { from: loginBtn }));
  }

  if (auth && authForm) {
    authTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        if (authBusy) return;
        if (tab.dataset.authMode === authMode) {
          focusFirstAuthField();
          return;
        }
        applyAuthMode(tab.dataset.authMode, { keepEmail: true, clearSecrets: true });
        focusFirstAuthField();
      });
    });

    authSwitch.addEventListener('click', () => {
      if (authBusy) return;
      applyAuthMode(authMode === 'login' ? 'create' : 'login', { keepEmail: true, clearSecrets: true });
      focusFirstAuthField();
    });

    authBack.addEventListener('click', closeAuth);

    authForm.addEventListener('input', (e) => {
      const input = e.target;
      if (!input || !input.closest) return;
      const field = input.closest('.auth-field');
      if (field) {
        field.classList.remove('is-invalid');
        input.removeAttribute('aria-invalid');
      }
      if (authMsg.classList.contains('is-error')) setAuthMsg('');
    });

    authForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (authBusy) return;
      clearAuthErrors();
      const problem = validateForm();
      if (problem) {
        markErrorField(problem.field, problem.message);
        return;
      }

      const payload = {
        name: authName.value.trim().replace(/\s+/g, ' '),
        email: authEmail.value.trim().toLowerCase(),
        password: authPassword.value,
      };
      const result = window.Malines
        ? (authMode === 'login' ? window.Malines.signIn(payload) : window.Malines.signUp(payload))
        : { ok: false, field: 'email', error: 'Account service unavailable in this preview.' };
      if (!result || !result.ok) {
        markErrorField((result && result.field) || 'email', (result && result.error) || 'Unable to continue.');
        return;
      }

      authBusy = true;
      authSubmit.disabled = true;
      const account = result.account;
      setAuthMsg(
        authMode === 'login'
          ? `Welcome back, ${account.name} · Restoring campaign…`
          : `Account created · Welcome, ${account.name}`,
        'success'
      );
      const delay = authMode === 'login' ? 300 : 360;
      authRedirectTimer = setTimeout(() => {
        if (!window.Malines) return;
        window.Malines.go('map', {
          toast: authMode === 'login'
            ? `Welcome back, ${account.name} · Campaign restored`
            : `Account created · Welcome, ${account.name}`,
        });
      }, delay);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || auth.hidden) return;
      if (document.querySelector('.mln-layer')) return;
      e.preventDefault();
      closeAuth();
    });

    const requested = params.get('auth');
    if (requested === 'create' || requested === 'login') {
      setTimeout(() => openAuth(requested, { from: createBtn || loginBtn }), 0);
    }
  }

  if (authNote && window.Malines && window.Malines.store && window.Malines.store.profile.signedIn) {
    authNote.textContent = `Signed in as ${window.Malines.store.profile.name} · Your campaign is saved in this browser.`;
  }

  $$('[data-toast]').forEach((b) => {
    if (b === createBtn || b === loginBtn) return;
    b.addEventListener('click', () => toast(b.dataset.toast));
  });

  /* ================= Preview params (for screenshots) ================= */
  if (params.get('toast')) toast(params.get('toast'));
})();
