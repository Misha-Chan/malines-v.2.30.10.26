/**
 * Website header + Hostaka login / registration / account UI.
 */
import { authApi, getAuthState, onAuthChange, refreshAuth } from './api.js';
import { esc, icons, openModal, toast } from './ui.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

function avatarUrl(url) {
  const value = String(url || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return `https://hostaka.fun${value}`;
  return '';
}

function avatarHtml(user, size = '') {
  const src = avatarUrl(user?.avatar);
  const initial = esc(String(user?.username || '?').slice(0, 1).toUpperCase());
  if (src) {
    return `<span class="avatar ${size}"><img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"><span class="avatar-fallback">${initial}</span></span>`;
  }
  return `<span class="avatar ${size}"><span class="avatar-fallback">${initial}</span></span>`;
}

export function initSite(page) {
  renderHeader(page);
  onAuthChange(() => renderHeader(page));
  refreshAuth();
}

function renderHeader(page) {
  const root = document.getElementById('siteHeader');
  if (!root) return;
  const state = getAuthState();
  const nav = [
    { id: 'home', href: '/', label: 'الرئيسية' },
    { id: 'servers', href: '/servers', label: 'السيرفرات' },
  ];
  if (state.isAdmin) nav.push({ id: 'admin', href: '/admin', label: 'لوحة الإدارة' });

  let account;
  if (!state.ready) {
    account = `<span class="header-loading">جارٍ التحقق من الحساب…</span>`;
  } else if (state.user) {
    account = `
      <button class="account-chip" id="accountChip" type="button" title="حسابي">
        ${avatarHtml(state.user)}
        <span class="account-chip-text">
          <span class="account-chip-name">${esc(state.user.username)}</span>
          <span class="account-chip-role">${state.isAdmin ? 'مشرف' : 'لاعب'}</span>
        </span>
        ${icons.chevron}
      </button>
    `;
  } else {
    account = `<button class="btn btn-primary btn-sm" id="headerLogin" type="button">${icons.user}<span>تسجيل الدخول</span></button>`;
  }

  root.innerHTML = `
    <div class="container header-inner">
      <a class="brand" href="/" aria-label="مالينز — الرئيسية">
        ${icons.logo}
        <span class="brand-text">
          <span class="brand-name">MALINES</span>
          <span class="brand-sub">COMMUNITY</span>
        </span>
      </a>
      <nav class="site-nav" aria-label="التنقل الرئيسي">
        ${nav
          .map(
            (item) =>
              `<a class="nav-link ${item.id === page ? 'active' : ''}" href="${item.href}">${item.label}</a>`,
          )
          .join('')}
      </nav>
      <div class="header-account" id="headerAccount">${account}</div>
    </div>
  `;

  const loginBtn = root.querySelector('#headerLogin');
  if (loginBtn) loginBtn.addEventListener('click', () => openAuthModal('login'));
  const accountChip = root.querySelector('#accountChip');
  if (accountChip) accountChip.addEventListener('click', openAccountModal);
}

function fieldHtml({ label, name, type = 'text', value = '', attrs = '', hint = '' }) {
  return `
    <label class="field">
      <span class="field-label">${esc(label)}</span>
      <input class="input" name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${attrs} />
      ${hint ? `<span class="field-hint">${esc(hint)}</span>` : ''}
    </label>
  `;
}

export function openAuthModal(initialView = 'login') {
  const state = {
    view: initialView === 'register' ? 'register' : 'login',
    email: '',
    username: '',
    pendingToken: '',
    busy: false,
    error: '',
    notice: '',
  };

  const modal = openModal({
    title: 'حساب مالينز',
    size: 'sm',
    html: '<div class="auth-modal-body"></div>',
    onClose: () => {},
  });
  const body = modal.bodyEl;

  function titleFor(view) {
    return {
      login: 'تسجيل الدخول',
      register: 'إنشاء حساب',
      '2fa': 'المصادقة الثنائية',
      'register-code': 'تأكيد البريد الإلكتروني',
      forgot: 'استعادة كلمة المرور',
      reset: 'تعيين كلمة مرور جديدة',
    }[view] || 'حساب مالينز';
  }

  function tabsHtml() {
    const isLogin = state.view === 'login';
    return `
      <div class="auth-tabs" role="tablist" aria-label="وضع الحساب">
        <button class="auth-tab ${isLogin ? 'is-active' : ''}" type="button" data-action="view-login" role="tab" aria-selected="${isLogin}">تسجيل الدخول</button>
        <button class="auth-tab ${!isLogin ? 'is-active' : ''}" type="button" data-action="view-register" role="tab" aria-selected="${!isLogin}">إنشاء حساب</button>
      </div>
    `;
  }

  function alertHtml() {
    return `
      ${state.notice ? `<div class="form-notice">${esc(state.notice)}</div>` : ''}
      ${state.error ? `<div class="form-error" role="alert">${esc(state.error)}</div>` : ''}
    `;
  }

  function submitHtml(label) {
    return `<button class="btn btn-primary btn-block" type="submit" ${state.busy ? 'disabled' : ''}>${state.busy ? 'جارٍ التنفيذ…' : esc(label)}</button>`;
  }

  function render() {
    modal.setTitle(titleFor(state.view));
    const view = state.view;
    let html = '';
    if (view === 'login') {
      html = `
        ${tabsHtml()}
        <p class="auth-intro">سجّل الدخول بحساب Hostaka نفسه المستخدم في المنصة.</p>
        <form class="form" data-form="login" novalidate>
          ${fieldHtml({ label: 'البريد الإلكتروني', name: 'email', type: 'email', value: state.email, attrs: 'autocomplete="email" inputmode="email" required' })}
          ${fieldHtml({ label: 'كلمة المرور', name: 'password', type: 'password', attrs: 'autocomplete="current-password" required' })}
          ${alertHtml()}
          ${submitHtml('دخول')}
        </form>
        <div class="auth-links">
          <button class="link-btn" type="button" data-action="forgot">نسيت كلمة المرور؟</button>
        </div>
        <p class="auth-foot-note">ليس لديك حساب؟ <button class="link-btn" type="button" data-action="view-register">أنشئ حساباً جديداً</button></p>
      `;
    } else if (view === '2fa') {
      html = `
        <p class="auth-intro">أدخل كود المصادقة الثنائية من تطبيق المصادقة، أو أحد الأكواد الاحتياطية.</p>
        <form class="form" data-form="2fa" novalidate>
          ${fieldHtml({ label: 'كود التحقق', name: 'code', type: 'text', attrs: 'autocomplete="one-time-code" inputmode="numeric" maxlength="20" required' })}
          ${alertHtml()}
          ${submitHtml('تأكيد الدخول')}
        </form>
        <div class="auth-links">
          <button class="link-btn" type="button" data-action="view-login">العودة لتسجيل الدخول</button>
        </div>
      `;
    } else if (view === 'register') {
      html = `
        ${tabsHtml()}
        <p class="auth-intro">أنشئ حساب Hostaka جديداً. سيصلك كود تأكيد على بريدك الإلكتروني.</p>
        <form class="form" data-form="register" novalidate>
          ${fieldHtml({ label: 'اسم المستخدم', name: 'username', value: state.username, attrs: 'autocomplete="username" maxlength="32" required', hint: '3 إلى 32 حرفاً: أحرف وأرقام و _' })}
          ${fieldHtml({ label: 'البريد الإلكتروني', name: 'email', type: 'email', value: state.email, attrs: 'autocomplete="email" inputmode="email" required' })}
          ${fieldHtml({ label: 'كلمة المرور', name: 'password', type: 'password', attrs: 'autocomplete="new-password" minlength="6" maxlength="72" required' })}
          ${fieldHtml({ label: 'تأكيد كلمة المرور', name: 'confirm', type: 'password', attrs: 'autocomplete="new-password" minlength="6" maxlength="72" required' })}
          ${alertHtml()}
          ${submitHtml('إنشاء الحساب')}
        </form>
        <p class="auth-foot-note">لديك حساب بالفعل؟ <button class="link-btn" type="button" data-action="view-login">سجّل الدخول</button></p>
      `;
    } else if (view === 'register-code') {
      html = `
        <p class="auth-intro">أرسلنا كود تأكيد إلى <strong dir="ltr">${esc(state.email)}</strong>. أدخله لإكمال إنشاء الحساب.</p>
        <form class="form" data-form="register-code" novalidate>
          ${fieldHtml({ label: 'كود التأكيد', name: 'code', type: 'text', attrs: 'autocomplete="one-time-code" inputmode="numeric" maxlength="20" required' })}
          ${alertHtml()}
          ${submitHtml('تأكيد الحساب')}
        </form>
        <div class="auth-links">
          <button class="link-btn" type="button" data-action="resend-register">إعادة إرسال الكود</button>
          <button class="link-btn" type="button" data-action="view-register">تعديل البيانات</button>
        </div>
      `;
    } else if (view === 'forgot') {
      html = `
        <p class="auth-intro">أدخل بريدك الإلكتروني وسنرسل كود إعادة تعيين كلمة المرور.</p>
        <form class="form" data-form="forgot" novalidate>
          ${fieldHtml({ label: 'البريد الإلكتروني', name: 'email', type: 'email', value: state.email, attrs: 'autocomplete="email" inputmode="email" required' })}
          ${alertHtml()}
          ${submitHtml('إرسال الكود')}
        </form>
        <div class="auth-links">
          <button class="link-btn" type="button" data-action="view-login">العودة لتسجيل الدخول</button>
        </div>
      `;
    } else if (view === 'reset') {
      html = `
        <p class="auth-intro">أرسلنا كود إعادة التعيين إلى <strong dir="ltr">${esc(state.email)}</strong>. أدخل الكود وكلمة المرور الجديدة.</p>
        <form class="form" data-form="reset" novalidate>
          ${fieldHtml({ label: 'كود التحقق', name: 'code', type: 'text', attrs: 'autocomplete="one-time-code" inputmode="numeric" maxlength="20" required' })}
          ${fieldHtml({ label: 'كلمة المرور الجديدة', name: 'newPassword', type: 'password', attrs: 'autocomplete="new-password" minlength="6" maxlength="72" required' })}
          ${fieldHtml({ label: 'تأكيد كلمة المرور', name: 'confirm', type: 'password', attrs: 'autocomplete="new-password" minlength="6" maxlength="72" required' })}
          ${alertHtml()}
          ${submitHtml('تعيين كلمة المرور')}
        </form>
        <div class="auth-links">
          <button class="link-btn" type="button" data-action="resend-reset">إعادة إرسال الكود</button>
          <button class="link-btn" type="button" data-action="view-login">العودة لتسجيل الدخول</button>
        </div>
      `;
    }
    body.innerHTML = html;
    const form = body.querySelector('form');
    if (form) form.addEventListener('submit', handleSubmit);
    const firstInput = body.querySelector('input');
    if (firstInput) {
      try {
        firstInput.focus({ preventScroll: true });
      } catch {
        firstInput.focus();
      }
    }
  }

  body.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'view-login') {
      state.view = 'login';
      state.error = '';
      state.notice = '';
      render();
    } else if (action === 'view-register') {
      state.view = 'register';
      state.error = '';
      state.notice = '';
      render();
    } else if (action === 'forgot') {
      state.view = 'forgot';
      state.error = '';
      state.notice = '';
      render();
    } else if (action === 'resend-register') {
      if (state.busy) return;
      state.busy = true;
      state.error = '';
      state.notice = '';
      render();
      try {
        await authApi.registerResend(state.email);
        state.notice = 'تم إرسال كود جديد إلى بريدك.';
      } catch (error) {
        state.error = error?.message || 'تعذّر إعادة إرسال الكود';
      } finally {
        state.busy = false;
        render();
      }
    } else if (action === 'resend-reset') {
      if (state.busy) return;
      state.busy = true;
      state.error = '';
      state.notice = '';
      render();
      try {
        await authApi.resetPasswordResend(state.email);
        state.notice = 'تم إرسال كود جديد إلى بريدك.';
      } catch (error) {
        state.error = error?.message || 'تعذّر إعادة إرسال الكود';
      } finally {
        state.busy = false;
        render();
      }
    }
  });

  async function handleSubmit(event) {
    event.preventDefault();
    if (state.busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name) => String(data.get(name) || '').trim();
    const rawPassword = (name) => String(data.get(name) || '');
    const view = state.view;
    state.error = '';
    state.notice = '';

    if (view === 'login') {
      const email = value('email').toLowerCase();
      const password = rawPassword('password');
      state.email = email;
      if (!EMAIL_RE.test(email)) return fail('أدخل بريداً إلكترونياً صحيحاً');
      if (!password) return fail('أدخل كلمة المرور');
      setBusy(true);
      try {
        const result = await authApi.login(email, password);
        if (result.requires2FA) {
          state.pendingToken = result.pendingToken;
          state.view = '2fa';
          setBusy(false);
          return;
        }
        finishLogin();
      } catch (error) {
        fail(error?.message || 'تعذّر تسجيل الدخول');
      }
    } else if (view === '2fa') {
      const code = value('code');
      if (!code) return fail('أدخل كود التحقق');
      setBusy(true);
      try {
        await authApi.verify2FA(state.pendingToken, code);
        finishLogin();
      } catch (error) {
        fail(error?.message || 'كود التحقق غير صحيح');
      }
    } else if (view === 'register') {
      const username = value('username');
      const email = value('email').toLowerCase();
      const password = rawPassword('password');
      const confirm = rawPassword('confirm');
      state.username = username;
      state.email = email;
      if (username.length < 3 || username.length > 32) return fail('اسم المستخدم يجب أن يكون بين 3 و32 حرفاً');
      if (!EMAIL_RE.test(email)) return fail('أدخل بريداً إلكترونياً صحيحاً');
      if (password.length < 6) return fail('كلمة المرور 6 أحرف على الأقل');
      if (password !== confirm) return fail('كلمتا المرور غير متطابقتين');
      setBusy(true);
      try {
        await authApi.registerStart({ username, email, password });
        state.view = 'register-code';
        state.notice = 'تم إرسال كود التأكيد إلى بريدك الإلكتروني.';
        setBusy(false);
      } catch (error) {
        fail(error?.message || 'تعذّر بدء التسجيل');
      }
    } else if (view === 'register-code') {
      const code = value('code');
      if (!code) return fail('أدخل كود التأكيد');
      setBusy(true);
      try {
        await authApi.registerVerify({ email: state.email, code });
        finishLogin();
      } catch (error) {
        fail(error?.message || 'تعذّر تأكيد الحساب');
      }
    } else if (view === 'forgot') {
      const email = value('email').toLowerCase();
      state.email = email;
      if (!EMAIL_RE.test(email)) return fail('أدخل بريداً إلكترونياً صحيحاً');
      setBusy(true);
      try {
        await authApi.forgotPassword(email);
        state.view = 'reset';
        state.notice = 'تم إرسال كود إعادة التعيين إلى بريدك الإلكتروني.';
        setBusy(false);
      } catch (error) {
        fail(error?.message || 'تعذّر إرسال الكود');
      }
    } else if (view === 'reset') {
      const code = value('code');
      const newPassword = rawPassword('newPassword');
      const confirm = rawPassword('confirm');
      if (!code) return fail('أدخل كود التحقق');
      if (newPassword.length < 6) return fail('كلمة المرور 6 أحرف على الأقل');
      if (newPassword !== confirm) return fail('كلمتا المرور غير متطابقتين');
      setBusy(true);
      try {
        await authApi.resetPassword({ email: state.email, code, newPassword });
        finishLogin();
      } catch (error) {
        fail(error?.message || 'تعذّر تعيين كلمة المرور');
      }
    }

    function setBusy(busy) {
      state.busy = busy;
      state.error = '';
      render();
    }

    function fail(message) {
      state.busy = false;
      state.error = message;
      render();
    }

    function finishLogin() {
      state.busy = false;
      const user = getAuthState().user;
      modal.close();
      toast(user ? `مرحباً ${user.username}` : 'تم تسجيل الدخول بنجاح', 'success');
    }
  }

  render();
}

function openAccountModal() {
  const state = getAuthState();
  if (!state.user) return openAuthModal('login');
  const roleLabel =
    state.user.role === 'admin'
      ? 'مشرف Hostaka'
      : state.user.role === 'moderator'
        ? 'مشرف محتوى Hostaka'
        : 'عضو Hostaka';
  const modal = openModal({
    title: 'حسابي',
    size: 'sm',
    html: `
      <div class="account-card">
        ${avatarHtml(state.user, 'avatar-lg')}
        <div class="account-card-text">
          <strong>${esc(state.user.username)}</strong>
          <span dir="ltr">@${esc(state.user.username)}</span>
        </div>
      </div>
      <dl class="kv-list">
        <div><dt>معرّف Hostaka</dt><dd dir="ltr">#${esc(state.user.id)}</dd></div>
        <div><dt>الدور في Hostaka</dt><dd>${esc(roleLabel)}</dd></div>
        <div><dt>الصلاحية في مالينز</dt><dd>${state.isAdmin ? 'مشرف الموقع' : 'لاعب'}</dd></div>
      </dl>
      <p class="form-note">الحساب موحّد مع منصة Hostaka؛ كلمة المرور والجلسات تُدار من هناك.</p>
      <div class="modal-actions">
        ${state.isAdmin ? `<a class="btn btn-primary" href="/admin">${icons.shield}<span>لوحة الإدارة</span></a>` : ''}
        <button class="btn btn-ghost" type="button" data-action="logout">${icons.logout}<span>تسجيل الخروج</span></button>
      </div>
    `,
  });
  const logoutBtn = modal.bodyEl.querySelector('[data-action="logout"]');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      logoutBtn.disabled = true;
      logoutBtn.innerHTML = '<span>جارٍ الخروج…</span>';
      await authApi.logout();
      modal.close();
      toast('تم تسجيل الخروج', 'info');
    });
  }
}
