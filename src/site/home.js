import './styles.css';
import { fetchPublicServers, getAuthState, onAuthChange } from './api.js';
import { initSite, openAuthModal } from './auth-ui.js';
import { esc, icons } from './ui.js';
import { openServerModal, serverCardHtml } from './server-card.js';

initSite('home');

const panelIcon = document.getElementById('homePanelIcon');
if (panelIcon) panelIcon.innerHTML = icons.server;
document.querySelectorAll('[data-icon]').forEach((slot) => {
  slot.innerHTML = icons[slot.dataset.icon] || '';
});

const statsRoot = document.getElementById('homeStats');
const featuredRoot = document.getElementById('homeServers');
const authAction = document.getElementById('homeAuthAction');

function updateAuthAction() {
  if (!authAction) return;
  const state = getAuthState();
  if (!state.ready) {
    authAction.innerHTML = `<button class="btn btn-primary" type="button" disabled>${icons.user}<span>جارٍ التحقق…</span></button>`;
    return;
  }
  if (state.user) {
    authAction.innerHTML = state.isAdmin
      ? `<a class="btn btn-outline" href="/admin">${icons.shield}<span>لوحة الإدارة</span></a>`
      : `<a class="btn btn-primary" href="/servers">${icons.server}<span>تصفّح السيرفرات</span></a>`;
    return;
  }
  authAction.innerHTML = `<button class="btn btn-primary" type="button" id="homeLogin">${icons.user}<span>تسجيل الدخول عبر Hostaka</span></button>`;
  const btn = authAction.querySelector('#homeLogin');
  if (btn) btn.addEventListener('click', () => openAuthModal('login'));
}

onAuthChange(updateAuthAction);
updateAuthAction();

function renderStats(data) {
  if (!statsRoot) return;
  const stats = data?.stats || {};
  const items = [
    { value: Number(stats.published || 0), label: 'سيرفرات منشورة' },
    { value: Number(stats.online || 0), label: 'متصل الآن' },
    { value: Number(stats.playersOnline || 0), label: 'لاعبون متصلون' },
    { value: Number(stats.maintenance || 0), label: 'قيد الصيانة' },
  ];
  statsRoot.innerHTML = items
    .map(
      (item) => `
        <div class="stat-card">
          <div class="stat-value">${esc(item.value)}</div>
          <div class="stat-label">${esc(item.label)}</div>
        </div>
      `,
    )
    .join('');
}

function renderFeatured(servers) {
  if (!featuredRoot) return;
  if (!servers.length) {
    featuredRoot.innerHTML = `
      <div class="empty-state">
        ${icons.server}
        <strong>لا توجد سيرفرات منشورة بعد</strong>
        <span>سيظهر هنا أول سيرفر يعتمده مشرفو مالينز بعد التحقق من مشروع عالمه على GitHub.</span>
      </div>
    `;
    return;
  }
  const sorted = [...servers].sort((a, b) => {
    const rank = (status) => (status === 'online' ? 0 : status === 'maintenance' ? 1 : status === 'offline' ? 2 : 3);
    return rank(a.status) - rank(b.status);
  });
  featuredRoot.innerHTML = `<div class="server-grid">${sorted.slice(0, 4).map(serverCardHtml).join('')}</div>`;
  featuredRoot.querySelectorAll('.server-card').forEach((card) => {
    const id = card.dataset.serverId;
    const server = sorted.find((item) => item.id === id);
    if (!server) return;
    card.querySelector('[data-action="details"]')?.addEventListener('click', () => openServerModal(server));
  });
}

function renderLoadError(message) {
  if (statsRoot) {
    statsRoot.innerHTML = `
      <div class="stat-card" style="grid-column: 1 / -1">
        <div class="stat-label">${esc(message)}</div>
      </div>
    `;
  }
  if (featuredRoot) {
    featuredRoot.innerHTML = `
      <div class="empty-state">
        ${icons.server}
        <strong>تعذّر تحميل السيرفرات</strong>
        <span>${esc(message)}</span>
        <button class="btn btn-ghost btn-sm" type="button" id="homeRetry">${icons.refresh}<span>إعادة المحاولة</span></button>
      </div>
    `;
    featuredRoot.querySelector('#homeRetry')?.addEventListener('click', load);
  }
}

async function load() {
  if (featuredRoot) {
    featuredRoot.innerHTML = `<div class="loading-row"><span class="spinner"></span><span>جارٍ تحميل السيرفرات…</span></div>`;
  }
  try {
    const data = await fetchPublicServers();
    renderStats(data);
    renderFeatured(Array.isArray(data?.servers) ? data.servers : []);
  } catch (error) {
    renderLoadError(error?.message || 'تعذّر الاتصال بالخادم');
  }
}

load();
