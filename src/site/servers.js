import './styles.css';
import { fetchPublicServers } from './api.js';
import { initSite } from './auth-ui.js';
import { esc, icons, timeAgo } from './ui.js';
import { openServerModal, serverCardHtml } from './server-card.js';

initSite('servers');

const searchIcon = document.getElementById('searchIcon');
if (searchIcon) searchIcon.innerHTML = icons.search;
const refreshIcon = document.getElementById('refreshIcon');
if (refreshIcon) refreshIcon.innerHTML = icons.refresh;

const gridRoot = document.getElementById('serversGrid');
const countRoot = document.getElementById('serversCount');
const searchInput = document.getElementById('serverSearch');
const chipsRoot = document.getElementById('statusChips');
const refreshBtn = document.getElementById('refreshServers');
const updatedRoot = document.getElementById('serversUpdated');

const state = {
  servers: [],
  filter: 'all',
  query: '',
  loading: true,
  error: '',
};

const FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'online', label: 'متصل' },
  { id: 'maintenance', label: 'صيانة' },
  { id: 'offline', label: 'غير متصل' },
  { id: 'unknown', label: 'بانتظار الفحص' },
];

function filtered() {
  const query = state.query.trim().toLowerCase();
  return state.servers.filter((server) => {
    if (state.filter !== 'all' && server.status !== state.filter) return false;
    if (!query) return true;
    const haystack = [
      server.name,
      server.description,
      server.owner?.username,
      server.world?.name,
      ...(server.tags || []),
      ...(server.modules || []).map((item) => item.name || item.id),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

function renderChips() {
  if (!chipsRoot) return;
  const counts = { all: state.servers.length, online: 0, maintenance: 0, offline: 0, unknown: 0 };
  for (const server of state.servers) {
    if (counts[server.status] !== undefined) counts[server.status] += 1;
  }
  chipsRoot.innerHTML = FILTERS.map(
    (item) => `
      <button class="chip ${state.filter === item.id ? 'active' : ''}" type="button" data-filter="${item.id}">
        ${esc(item.label)} <span>(${counts[item.id] || 0})</span>
      </button>
    `,
  ).join('');
  chipsRoot.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      state.filter = button.dataset.filter || 'all';
      render();
    });
  });
}

function renderGrid() {
  if (!gridRoot) return;
  if (state.loading) {
    gridRoot.innerHTML = `<div class="loading-row"><span class="spinner"></span><span>جارٍ تحميل دليل السيرفرات…</span></div>`;
    return;
  }
  if (state.error) {
    gridRoot.innerHTML = `
      <div class="empty-state">
        ${icons.server}
        <strong>تعذّر تحميل السيرفرات</strong>
        <span>${esc(state.error)}</span>
        <button class="btn btn-ghost btn-sm" type="button" id="retryServers">${icons.refresh}<span>إعادة المحاولة</span></button>
      </div>
    `;
    gridRoot.querySelector('#retryServers')?.addEventListener('click', load);
    return;
  }
  const items = filtered();
  if (countRoot) {
    countRoot.textContent = items.length
      ? `عرض ${items.length} من ${state.servers.length} سيرفر`
      : '';
  }
  if (!items.length) {
    const hasServers = state.servers.length > 0;
    gridRoot.innerHTML = `
      <div class="empty-state">
        ${icons.search}
        <strong>${hasServers ? 'لا توجد نتائج مطابقة' : 'لا توجد سيرفرات منشورة بعد'}</strong>
        <span>${
          hasServers
            ? 'جرّب تغيير كلمة البحث أو الفلتر.'
            : 'سيظهر هنا أول سيرفر يعتمده مشرفو مالينز بعد التحقق من مشروع عالمه على GitHub.'
        }</span>
        ${hasServers ? '<button class="btn btn-ghost btn-sm" type="button" id="clearFilters">مسح الفلاتر</button>' : ''}
      </div>
    `;
    gridRoot.querySelector('#clearFilters')?.addEventListener('click', () => {
      state.filter = 'all';
      state.query = '';
      if (searchInput) searchInput.value = '';
      render();
    });
    return;
  }
  gridRoot.innerHTML = `<div class="server-grid">${items.map(serverCardHtml).join('')}</div>`;
  gridRoot.querySelectorAll('.server-card').forEach((card) => {
    const id = card.dataset.serverId;
    const server = items.find((item) => item.id === id);
    if (!server) return;
    card.querySelector('[data-action="details"]')?.addEventListener('click', () => openServerModal(server));
  });
}

function render() {
  renderChips();
  renderGrid();
}

async function load() {
  state.loading = true;
  state.error = '';
  render();
  if (refreshBtn) refreshBtn.disabled = true;
  try {
    const data = await fetchPublicServers();
    state.servers = Array.isArray(data?.servers) ? data.servers : [];
    state.loading = false;
    if (updatedRoot) updatedRoot.textContent = `آخر تحديث: ${timeAgo(data?.generatedAt)}`;
  } catch (error) {
    state.error = error?.message || 'تعذّر الاتصال بالخادم';
    state.loading = false;
  } finally {
    if (refreshBtn) refreshBtn.disabled = false;
    render();
  }
}

searchInput?.addEventListener('input', () => {
  state.query = searchInput.value;
  renderGrid();
});

refreshBtn?.addEventListener('click', load);

load();
