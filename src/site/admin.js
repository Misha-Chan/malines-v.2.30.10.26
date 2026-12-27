import './styles.css';
import {
  adminCheckServer,
  adminCreateServer,
  adminDeleteServer,
  adminEvents,
  adminFetchServers,
  adminServerChecks,
  adminUpdateServer,
  adminVerifyRepo,
  adminVerifyServer,
  getAuthState,
  lookupOwner,
  onAuthChange,
} from './api.js';
import { initSite, openAuthModal } from './auth-ui.js';
import {
  adminStatusMeta,
  confirmDialog,
  esc,
  formatBytes,
  formatDate,
  icons,
  openModal,
  statusMeta,
  timeAgo,
  toast,
} from './ui.js';

initSite('admin');

const root = document.getElementById('adminRoot');
if (root) {
  root.addEventListener('click', handleRootClick);
  root.addEventListener('submit', handleRootSubmit);
  root.addEventListener('input', handleRootInput);
}

const state = {
  loadedFor: '',
  mountedFor: '',
  loading: false,
  error: '',
  servers: [],
  stats: null,
  events: [],
  report: null,
  reportUrl: '',
  owner: null,
  busy: false,
};

function currentUserKey() {
  const auth = getAuthState();
  return auth.isAdmin && auth.user ? String(auth.user.id) : '';
}

function resetData() {
  state.loadedFor = '';
  state.mountedFor = '';
  state.loading = false;
  state.error = '';
  state.servers = [];
  state.stats = null;
  state.events = [];
  state.report = null;
  state.reportUrl = '';
  state.owner = null;
  state.busy = false;
}

function renderShell() {
  const auth = getAuthState();
  if (!root) return;
  if (!auth.ready) {
    root.innerHTML = `<div class="loading-row"><span class="spinner"></span><span>جارٍ التحقق من الحساب…</span></div>`;
    return;
  }
  if (!auth.user) {
    root.innerHTML = `
      <div class="admin-gate">
        <span class="admin-gate-icon">${icons.shield}</span>
        <h2>تسجيل دخول المشرفين</h2>
        <p>لوحة الإدارة متاحة لحسابات Hostaka التي تحمل صلاحية مشرف. سجّل الدخول للمتابعة.</p>
        <button class="btn btn-primary" type="button" id="adminLoginBtn">${icons.user}<span>تسجيل الدخول عبر Hostaka</span></button>
      </div>
    `;
    root.querySelector('#adminLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
    return;
  }
  if (!auth.isAdmin) {
    root.innerHTML = `
      <div class="admin-gate">
        <span class="admin-gate-icon">${icons.shield}</span>
        <h2>هذه الصفحة للمشرفين فقط</h2>
        <p>حسابك <strong dir="ltr">@${esc(auth.user.username)}</strong> لا يملك صلاحية إدارة دليل السيرفرات. إذا كنت تعتقد أن هذا خطأ فتواصل مع إدارة Hostaka.</p>
        <a class="btn btn-ghost" href="/servers">${icons.server}<span>العودة لدليل السيرفرات</span></a>
      </div>
    `;
    return;
  }
  if (state.error && !state.loadedFor) {
    root.innerHTML = `
      <div class="empty-state">
        ${icons.server}
        <strong>تعذّر تحميل لوحة الإدارة</strong>
        <span>${esc(state.error)}</span>
        <button class="btn btn-ghost btn-sm" type="button" id="adminRetryBtn">${icons.refresh}<span>إعادة المحاولة</span></button>
      </div>
    `;
    root.querySelector('#adminRetryBtn')?.addEventListener('click', () => loadDashboard(true));
    return;
  }
  if (!state.loadedFor) {
    root.innerHTML = `<div class="loading-row"><span class="spinner"></span><span>جارٍ تحميل بيانات اللوحة…</span></div>`;
    return;
  }
  const key = currentUserKey();
  if (state.mountedFor !== key || !root.querySelector('#addServerForm')) {
    mountDashboard();
  } else {
    renderStats();
    renderServers();
    renderEvents();
  }
}

function mountDashboard() {
  if (!root) return;
  const auth = getAuthState();
  root.innerHTML = `
    <div class="admin-stats" id="adminStats"></div>

    <div class="admin-layout">
      <section class="panel" id="addServerPanel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${icons.plus}<span>إضافة سيرفر جديد</span></h2>
            <p class="panel-sub">أضف رابط مشروع العالم على GitHub؛ يقرأ الموقع <code dir="ltr">manifest.json</code> ويتحقق منه تلقائياً.</p>
          </div>
          <span class="badge badge-gold">${icons.shield}<span>${esc(auth.user.username)}</span></span>
        </div>
        <form class="form" id="addServerForm" novalidate>
          <div class="admin-form-grid">
            <div class="field span-2">
              <label class="field-label" for="addGithubUrl">رابط مشروع العالم على GitHub</label>
              <div class="owner-lookup">
                <input class="input" id="addGithubUrl" name="githubUrl" type="url" dir="ltr" placeholder="https://github.com/owner/world-repo" autocomplete="off" required />
                <button class="btn btn-outline btn-sm" type="button" id="verifyRepoBtn">${icons.refresh}<span>فحص المشروع</span></button>
              </div>
              <span class="field-hint">يجب أن يكون المستودع عاماً ويحتوي <code dir="ltr">manifest.json</code> في جذره.</span>
            </div>
            <div class="span-2" id="verifyReport"></div>

            <div class="field">
              <label class="field-label" for="addOwnerUsername">مالك السيرفر في Hostaka</label>
              <div class="owner-lookup">
                <input class="input" id="addOwnerUsername" name="ownerUsername" type="text" dir="ltr" placeholder="username" autocomplete="off" required />
                <button class="btn btn-ghost btn-sm" type="button" id="lookupOwnerBtn">${icons.user}<span>بحث</span></button>
              </div>
              <div id="ownerResult"></div>
            </div>
            <div class="field">
              <label class="field-label" for="addAdminStatus">حالة السيرفر</label>
              <select class="select" id="addAdminStatus" name="adminStatus">
                <option value="active">نشط</option>
                <option value="maintenance">وضع الصيانة</option>
                <option value="disabled">معطّل</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="addName">اسم السيرفر (اختياري)</label>
              <input class="input" id="addName" name="name" type="text" maxlength="80" placeholder="يُستخدم اسم manifest افتراضياً" />
            </div>
            <div class="field">
              <label class="field-label" for="addTags">وسوم (اختيارية)</label>
              <input class="input" id="addTags" name="tags" type="text" placeholder="عربي, حروب, نقش" />
            </div>
            <div class="field span-2">
              <label class="field-label" for="addDescription">وصف السيرفر (اختياري)</label>
              <textarea class="textarea" id="addDescription" name="description" maxlength="600" placeholder="يُستخدم وصف manifest افتراضياً"></textarea>
            </div>
            <div class="span-2">
              <label class="checkbox-field">
                <input type="checkbox" name="published" checked />
                <span>نشر السيرفر في الدليل العام مباشرة بعد الإضافة</span>
              </label>
            </div>
          </div>
          <div id="addFormMessage"></div>
          <div class="modal-actions" style="margin-top:4px">
            <button class="btn btn-primary" type="submit" id="addSubmitBtn">${icons.plus}<span>إضافة السيرفر</span></button>
            <button class="btn btn-ghost" type="button" id="resetAddBtn">${icons.refresh}<span>تفريغ النموذج</span></button>
          </div>
        </form>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${icons.server}<span>السيرفرات المسجّلة</span></h2>
            <p class="panel-sub" id="adminServersSub">جميع السيرفرات المنشورة والمخفية.</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" id="refreshAdminBtn">${icons.refresh}<span>تحديث</span></button>
        </div>
        <div id="adminServers"></div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h2 class="panel-title">${icons.clock}<span>سجل عمليات الإدارة</span></h2>
            <p class="panel-sub">آخر 40 عملية إضافة أو تعديل أو فحص.</p>
          </div>
        </div>
        <div id="adminEvents"></div>
      </section>
    </div>
  `;

  bindDashboard();
  state.mountedFor = currentUserKey();
  renderStats();
  renderServers();
  renderEvents();
  restoreAddFormState();
}

function bindDashboard() {
  const verifyBtn = root.querySelector('#verifyRepoBtn');
  verifyBtn?.addEventListener('click', handleVerifyRepo);
  const lookupBtn = root.querySelector('#lookupOwnerBtn');
  lookupBtn?.addEventListener('click', handleLookupOwner);
  const resetBtn = root.querySelector('#resetAddBtn');
  resetBtn?.addEventListener('click', () => {
    state.report = null;
    state.reportUrl = '';
    state.owner = null;
    const form = root.querySelector('#addServerForm');
    form?.reset();
    const reportBox = root.querySelector('#verifyReport');
    if (reportBox) reportBox.innerHTML = '';
    const ownerBox = root.querySelector('#ownerResult');
    if (ownerBox) ownerBox.innerHTML = '';
    const msg = root.querySelector('#addFormMessage');
    if (msg) msg.innerHTML = '';
  });
  root.querySelector('#refreshAdminBtn')?.addEventListener('click', () => loadDashboard(true));
}

function restoreAddFormState() {
  const reportBox = root.querySelector('#verifyReport');
  if (reportBox && state.report) reportBox.innerHTML = renderReport(state.report);
  const ownerBox = root.querySelector('#ownerResult');
  if (ownerBox && state.owner) ownerBox.innerHTML = renderOwner(state.owner);
}

function renderStats() {
  const box = root.querySelector('#adminStats');
  if (!box) return;
  const stats = state.stats || {};
  const attention =
    Number(stats.offline || 0) + Number(stats.maintenance || 0) + Number(stats.unknown || 0);
  const items = [
    { value: Number(stats.total || 0), label: 'إجمالي السيرفرات' },
    { value: Number(stats.published || 0), label: 'منشورة في الدليل' },
    { value: Number(stats.online || 0), label: 'متصل الآن' },
    { value: attention, label: 'تحتاج انتباه' },
  ];
  box.innerHTML = items
    .map(
      (item) => `
        <div class="admin-stat">
          <div class="admin-stat-value">${esc(item.value)}</div>
          <div class="admin-stat-label">${esc(item.label)}</div>
        </div>
      `,
    )
    .join('');
}

function renderServers() {
  const box = root.querySelector('#adminServers');
  if (!box) return;
  const sub = root.querySelector('#adminServersSub');
  if (sub) {
    sub.textContent = state.servers.length
      ? `${state.servers.length} سيرفر مسجّل — منشور: ${Number(state.stats?.published || 0)}`
      : 'لم تُسجّل أي سيرفرات بعد.';
  }
  if (!state.servers.length) {
    box.innerHTML = `
      <div class="empty-state">
        ${icons.server}
        <strong>لا توجد سيرفرات بعد</strong>
        <span>استخدم نموذج الإضافة أعلاه لتسجيل أول مشروع عالم.</span>
      </div>
    `;
    return;
  }
  box.innerHTML = `<div class="admin-server-list">${state.servers.map(adminServerHtml).join('')}</div>`;
}

function adminServerHtml(server) {
  const status = statusMeta(server.status);
  const adminStatus = adminStatusMeta(server.adminStatus);
  const verification = server.verification || {};
  const checked = server.health?.lastCheckedAt;
  const modules = Array.isArray(server.modules) ? server.modules : [];
  return `
    <article class="admin-server" data-id="${esc(server.id)}">
      <div class="admin-server-head">
        <div>
          <div class="admin-server-name">
            <span>${esc(server.name)}</span>
            <span class="badge badge-${status.tone}"><span class="dot"></span>${esc(status.label)}</span>
            <span class="badge badge-${server.published ? 'ok' : 'muted'}">${server.published ? 'منشور' : 'مخفي'}</span>
            <span class="badge badge-${adminStatus.tone}">${esc(adminStatus.label)}</span>
            ${verification.ok === false ? '<span class="badge badge-bad">manifest غير صالح</span>' : ''}
          </div>
          <p class="admin-server-desc">${esc(server.description || 'لا يوجد وصف')}</p>
        </div>
      </div>
      <div class="admin-server-info">
        <span>المعرّف: <code dir="ltr">${esc(server.id)}</code></span>
        <span>المالك: <strong dir="ltr">@${esc(server.owner?.username || '—')}</strong></span>
        <span>المستودع: <a href="${esc(server.githubUrl)}" target="_blank" rel="noopener noreferrer" dir="ltr">${esc(server.repo?.owner ? `${server.repo.owner}/${server.repo.name}` : server.githubUrl)}</a></span>
        <span>العالم: ${esc(server.world?.name || '—')} ${server.world?.version ? `v${esc(server.world.version)}` : ''}</span>
        <span>الوحدات: ${modules.length}</span>
        <span>آخر فحص: ${esc(checked ? timeAgo(checked) : 'لم يُفحص')}</span>
      </div>
      <div class="admin-server-actions">
        <button class="btn btn-ghost" type="button" data-action="edit">${icons.edit}<span>تعديل</span></button>
        <button class="btn btn-ghost" type="button" data-action="verify">${icons.refresh}<span>إعادة التحقق</span></button>
        <button class="btn btn-ghost" type="button" data-action="check">${icons.server}<span>فحص الآن</span></button>
        <button class="btn btn-ghost" type="button" data-action="history">${icons.clock}<span>سجل الفحص</span></button>
        <button class="btn btn-outline" type="button" data-action="toggle-publish">${server.published ? 'إخفاء' : 'نشر'}</button>
        <button class="btn btn-danger" type="button" data-action="delete">${icons.trash}<span>حذف</span></button>
      </div>
    </article>
  `;
}

function renderEvents() {
  const box = root.querySelector('#adminEvents');
  if (!box) return;
  if (!state.events.length) {
    box.innerHTML = '<p class="form-note">لا توجد عمليات مسجّلة بعد.</p>';
    return;
  }
  const names = new Map(state.servers.map((server) => [server.id, server.name]));
  const actionLabels = {
    'server.create': 'إضافة سيرفر',
    'server.update': 'تعديل سيرفر',
    'server.delete': 'حذف سيرفر',
    'server.verify.failed': 'فشل تحقق',
  };
  box.innerHTML = `<div class="events-list">${state.events
    .map((event) => {
      const detail = event.detail || {};
      const target = names.get(event.serverId) || detail.name || event.serverId || '';
      const summary = [target, detail.owner ? `@${detail.owner}` : ''].filter(Boolean).join(' · ');
      return `
        <div class="event-row">
          <span><code>${esc(actionLabels[event.action] || event.action)}</code> ${esc(summary)}</span>
          <span>${esc(event.actorUsername || '—')} · ${esc(timeAgo(event.createdAt))}</span>
        </div>
      `;
    })
    .join('')}</div>`;
}

function renderOwner(owner) {
  return `
    <div class="owner-result">
      ${icons.user}
      <span>
        <strong dir="ltr">@${esc(owner.username)}</strong>
        ${owner.displayName ? ` · ${esc(owner.displayName)}` : ''}
        <span dir="ltr"> · #${esc(owner.id)}</span>
      </span>
    </div>
  `;
}

function renderReport(report) {
  if (!report) return '';
  const manifest = report.manifest || {};
  const repo = report.repo || {};
  const release = report.release || {};
  const modules = Array.isArray(manifest.modules) ? manifest.modules : [];
  const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
  const errors = Array.isArray(report.errors) ? report.errors : [];
  const warnings = Array.isArray(report.warnings) ? report.warnings : [];
  const connection = manifest.connection || {};
  return `
    <div class="report">
      <div class="report-head">
        <span class="report-title">نتيجة فحص المشروع</span>
        ${report.ok ? '<span class="badge badge-ok"><span class="dot"></span>manifest صالح</span>' : '<span class="badge badge-bad"><span class="dot"></span>يوجد أخطاء</span>'}
        ${repo.fullName ? `<span class="badge badge-muted" dir="ltr">${esc(repo.fullName)}</span>` : ''}
        ${release.tag ? `<span class="badge badge-gold" dir="ltr">${esc(release.tag)}</span>` : ''}
      </div>
      ${
        errors.length
          ? `<ul class="report-list report-errors">${errors.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`
          : ''
      }
      ${
        warnings.length
          ? `<ul class="report-list report-warnings">${warnings.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`
          : ''
      }
      ${
        manifest.id
          ? `
            <div class="report-meta">
              <div><span>اسم العالم</span><strong>${esc(manifest.name || '—')}</strong></div>
              <div><span>المعرّف</span><strong dir="ltr">${esc(manifest.id)}</strong></div>
              <div><span>الإصدار</span><strong dir="ltr">${esc(manifest.version || '—')}</strong></div>
              <div><span>توافق النواة</span><strong dir="ltr">${esc(manifest.core?.minVersion || '—')}</strong></div>
              <div><span>الوحدات</span><strong>${modules.length} · ${esc(formatBytes(manifest.totalModuleSize || 0))}</strong></div>
              <div><span>الأصول</span><strong>${assets.length} · ${esc(formatBytes(manifest.totalAssetSize || 0))}</strong></div>
              <div><span>API</span><strong dir="ltr">${esc(connection.api || '—')}</strong></div>
              <div><span>WebSocket</span><strong dir="ltr">${esc(connection.ws || '—')}</strong></div>
              <div><span>Health</span><strong dir="ltr">${esc(connection.health || manifest.healthUrl || '—')}</strong></div>
            </div>
          `
          : ''
      }
    </div>
  `;
}

function setAddBusy(busy) {
  state.busy = busy;
  ['#verifyRepoBtn', '#lookupOwnerBtn', '#addSubmitBtn'].forEach((selector) => {
    const button = root.querySelector(selector);
    if (button) button.disabled = busy;
  });
}

function addMessage(html) {
  const box = root.querySelector('#addFormMessage');
  if (box) box.innerHTML = html;
}

async function handleVerifyRepo() {
  const input = root.querySelector('#addGithubUrl');
  const url = String(input?.value || '').trim();
  if (!url) {
    toast('أدخل رابط مشروع GitHub أولاً', 'error');
    return;
  }
  setAddBusy(true);
  addMessage('');
  try {
    const data = await adminVerifyRepo(url);
    state.report = data.report;
    state.reportUrl = url;
    const box = root.querySelector('#verifyReport');
    if (box) box.innerHTML = renderReport(data.report);
    if (data.report?.ok) {
      const nameInput = root.querySelector('#addName');
      const descInput = root.querySelector('#addDescription');
      if (nameInput && !nameInput.value.trim()) nameInput.value = data.report.manifest?.name || '';
      if (descInput && !descInput.value.trim()) descInput.value = data.report.manifest?.description || '';
      toast('تم التحقق من manifest بنجاح', 'success');
    } else {
      toast(data.report?.errors?.[0] || 'manifest غير صالح', 'error');
    }
  } catch (error) {
    state.report = null;
    state.reportUrl = '';
    addMessage(`<div class="form-error" role="alert">${esc(error?.message || 'تعذّر فحص المشروع')}</div>`);
    toast(error?.message || 'تعذّر فحص المشروع', 'error');
  } finally {
    setAddBusy(false);
  }
}

async function handleLookupOwner() {
  const input = root.querySelector('#addOwnerUsername');
  const username = String(input?.value || '').trim();
  if (!username) {
    toast('أدخل اسم مستخدم Hostaka', 'error');
    return;
  }
  setAddBusy(true);
  try {
    const data = await lookupOwner(username);
    state.owner = data.owner;
    const box = root.querySelector('#ownerResult');
    if (box) box.innerHTML = renderOwner(data.owner);
    toast('تم العثور على المالك', 'success');
  } catch (error) {
    state.owner = null;
    const box = root.querySelector('#ownerResult');
    if (box) box.innerHTML = `<div class="form-error" role="alert" style="margin-top:8px">${esc(error?.message || 'تعذّر البحث')}</div>`;
  } finally {
    setAddBusy(false);
  }
}

async function ensureReport(url) {
  if (state.report && state.reportUrl === url) return state.report;
  const data = await adminVerifyRepo(url);
  state.report = data.report;
  state.reportUrl = url;
  const box = root.querySelector('#verifyReport');
  if (box) box.innerHTML = renderReport(data.report);
  return data.report;
}

async function handleAddSubmit(event) {
  if (event.target.id !== 'addServerForm') return;
  event.preventDefault();
  if (state.busy) return;
  const form = event.target;
  const data = new FormData(form);
  const githubUrl = String(data.get('githubUrl') || '').trim();
  const ownerUsername = String(data.get('ownerUsername') || '').trim();
  const name = String(data.get('name') || '').trim();
  const description = String(data.get('description') || '').trim();
  const tags = String(data.get('tags') || '').trim();
  const adminStatus = String(data.get('adminStatus') || 'active');
  const published = data.get('published') === 'on';

  if (!githubUrl) {
    addMessage('<div class="form-error" role="alert">رابط مشروع GitHub مطلوب</div>');
    return;
  }
  if (!ownerUsername) {
    addMessage('<div class="form-error" role="alert">اسم مستخدم مالك السيرفر في Hostaka مطلوب</div>');
    return;
  }

  setAddBusy(true);
  addMessage('');
  try {
    const report = await ensureReport(githubUrl);
    if (!report?.ok) {
      addMessage('<div class="form-error" role="alert">manifest المشروع غير صالح؛ صحّح الأخطاء أعلاه ثم أعد الفحص.</div>');
      return;
    }
    const result = await adminCreateServer({
      githubUrl,
      ownerUsername,
      name,
      description,
      tags,
      adminStatus,
      published,
    });
    const check = result.check;
    const checkText = check
      ? check.ok
        ? `السيرفر متصل الآن (${check.latencyMs || 0} ms)`
        : `أُضيف السيرفر لكن الفحص الأول لم ينجح: ${check.error || check.status}`
      : 'تمت الإضافة';
    toast(`تمت إضافة «${result.server?.name || name}». ${checkText}`, check?.ok === false ? 'info' : 'success', 5000);

    form.reset();
    state.report = null;
    state.reportUrl = '';
    state.owner = null;
    const reportBox = root.querySelector('#verifyReport');
    if (reportBox) reportBox.innerHTML = '';
    const ownerBox = root.querySelector('#ownerResult');
    if (ownerBox) ownerBox.innerHTML = '';
    await loadDashboard(true);
  } catch (error) {
    const report = error?.data?.report;
    if (report) {
      state.report = report;
      state.reportUrl = githubUrl;
      const box = root.querySelector('#verifyReport');
      if (box) box.innerHTML = renderReport(report);
    }
    addMessage(`<div class="form-error" role="alert">${esc(error?.message || 'تعذّر إضافة السيرفر')}</div>`);
  } finally {
    setAddBusy(false);
  }
}

async function handleRootSubmit(event) {
  await handleAddSubmit(event);
}

function handleRootInput(event) {
  if (event.target.id === 'addGithubUrl' && state.report && event.target.value.trim() !== state.reportUrl) {
    state.report = null;
    state.reportUrl = '';
    const box = root.querySelector('#verifyReport');
    if (box) box.innerHTML = '';
  }
}

async function handleRootClick(event) {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const card = target.closest('.admin-server');
  if (!card) return;
  const id = card.dataset.id;
  const server = state.servers.find((item) => item.id === id);
  if (!server) return;
  const action = target.dataset.action;
  if (action === 'edit') return openEditModal(server);
  if (action === 'history') return openHistoryModal(server);

  if (action === 'delete') {
    const ok = await confirmDialog({
      title: 'حذف السيرفر',
      message: `سيتم حذف «${server.name}» من دليل الموقع وسجل فحوصاته نهائياً. مشروع العالم على GitHub لن يتأثر.`,
      confirmText: 'حذف نهائي',
      danger: true,
    });
    if (!ok) return;
    target.disabled = true;
    try {
      await adminDeleteServer(id);
      toast('تم حذف السيرفر', 'success');
      await loadDashboard(true);
    } catch (error) {
      target.disabled = false;
      toast(error?.message || 'تعذّر الحذف', 'error');
    }
    return;
  }

  if (action === 'toggle-publish') {
    target.disabled = true;
    try {
      await adminUpdateServer(id, { published: !server.published });
      toast(server.published ? 'تم إخفاء السيرفر' : 'تم نشر السيرفر', 'success');
      await loadDashboard(true);
    } catch (error) {
      target.disabled = false;
      toast(error?.message || 'تعذّر التحديث', 'error');
    }
    return;
  }

  if (action === 'verify') {
    target.disabled = true;
    const label = target.innerHTML;
    target.innerHTML = '<span class="spinner"></span><span>جارٍ التحقق…</span>';
    try {
      const result = await adminVerifyServer(id);
      toast(result.report?.ok ? 'تم تحديث manifest بنجاح' : 'manifest يحتوي ملاحظات', 'success');
      await loadDashboard(true);
    } catch (error) {
      target.disabled = false;
      target.innerHTML = label;
      toast(error?.message || 'تعذّر التحقق من المشروع', 'error');
    }
    return;
  }

  if (action === 'check') {
    target.disabled = true;
    const label = target.innerHTML;
    target.innerHTML = '<span class="spinner"></span><span>جارٍ الفحص…</span>';
    try {
      const result = await adminCheckServer(id);
      const check = result.check || {};
      const meta = statusMeta(check.status);
      toast(
        check.ok
          ? `${meta.label} · ${check.latencyMs || 0} ms`
          : `الفحص: ${check.error || meta.label}`,
        check.ok ? 'success' : 'error',
      );
      await loadDashboard(true);
    } catch (error) {
      target.disabled = false;
      target.innerHTML = label;
      toast(error?.message || 'تعذّر فحص السيرفر', 'error');
    }
  }
}

function openEditModal(server) {
  const modal = openModal({
    title: `تعديل ${server.name}`,
    size: 'lg',
    html: `
      <form class="form" id="editServerForm" novalidate>
        <div class="admin-form-grid">
          <div class="field">
            <label class="field-label" for="editName">اسم السيرفر</label>
            <input class="input" id="editName" name="name" type="text" maxlength="80" value="${esc(server.name)}" required />
          </div>
          <div class="field">
            <label class="field-label" for="editAdminStatus">حالة السيرفر</label>
            <select class="select" id="editAdminStatus" name="adminStatus">
              ${['active', 'maintenance', 'disabled']
                .map(
                  (value) =>
                    `<option value="${value}" ${server.adminStatus === value ? 'selected' : ''}>${esc(adminStatusMeta(value).label)}</option>`,
                )
                .join('')}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="editGithubUrl">رابط مشروع GitHub</label>
            <input class="input" id="editGithubUrl" name="githubUrl" type="url" dir="ltr" value="${esc(server.githubUrl)}" required />
            <span class="field-hint">تغيير الرابط يعيد قراءة manifest من المستودع الجديد.</span>
          </div>
          <div class="field">
            <label class="field-label" for="editOwnerUsername">مالك السيرفر في Hostaka</label>
            <input class="input" id="editOwnerUsername" name="ownerUsername" type="text" dir="ltr" value="${esc(server.owner?.username || '')}" required />
          </div>
          <div class="field span-2">
            <label class="field-label" for="editDescription">الوصف</label>
            <textarea class="textarea" id="editDescription" name="description" maxlength="600">${esc(server.description || '')}</textarea>
          </div>
          <div class="field span-2">
            <label class="field-label" for="editTags">الوسوم (مفصولة بفواصل)</label>
            <input class="input" id="editTags" name="tags" type="text" value="${esc((server.tags || []).join(', '))}" />
          </div>
          <div class="span-2">
            <label class="checkbox-field">
              <input type="checkbox" name="published" ${server.published ? 'checked' : ''} />
              <span>نشر السيرفر في الدليل العام</span>
            </label>
          </div>
        </div>
        <div id="editFormMessage"></div>
        <div class="modal-actions">
          <button class="btn btn-primary" type="submit" id="editSubmitBtn">${icons.edit}<span>حفظ التغييرات</span></button>
          <button class="btn btn-ghost" type="button" data-close-edit>إلغاء</button>
        </div>
      </form>
    `,
  });
  const form = modal.bodyEl.querySelector('#editServerForm');
  const message = modal.bodyEl.querySelector('#editFormMessage');
  const submit = modal.bodyEl.querySelector('#editSubmitBtn');
  modal.bodyEl.querySelector('[data-close-edit]')?.addEventListener('click', () => modal.close());
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const githubUrl = String(data.get('githubUrl') || '').trim();
    const ownerUsername = String(data.get('ownerUsername') || '').trim();
    if (name.length < 2) {
      message.innerHTML = '<div class="form-error" role="alert">اسم السيرفر قصير جداً</div>';
      return;
    }
    if (!githubUrl) {
      message.innerHTML = '<div class="form-error" role="alert">رابط GitHub مطلوب</div>';
      return;
    }
    if (!ownerUsername) {
      message.innerHTML = '<div class="form-error" role="alert">اسم مستخدم المالك مطلوب</div>';
      return;
    }
    submit.disabled = true;
    submit.innerHTML = '<span class="spinner"></span><span>جارٍ الحفظ…</span>';
    message.innerHTML = '';
    try {
      const payload = {
        name,
        description: String(data.get('description') || '').trim(),
        tags: String(data.get('tags') || '').trim(),
        githubUrl,
        ownerUsername,
        adminStatus: String(data.get('adminStatus') || 'active'),
        published: data.get('published') === 'on',
      };
      const result = await adminUpdateServer(server.id, payload);
      modal.close();
      toast(result.report ? 'تم حفظ التغييرات وتحديث manifest' : 'تم حفظ التغييرات', 'success');
      await loadDashboard(true);
    } catch (error) {
      submit.disabled = false;
      submit.innerHTML = `${icons.edit}<span>حفظ التغييرات</span>`;
      const reportHtml = error?.data?.report ? renderReport(error.data.report) : '';
      message.innerHTML = `<div class="form-error" role="alert">${esc(error?.message || 'تعذّر الحفظ')}</div>${reportHtml}`;
    }
  });
}

async function openHistoryModal(server) {
  const modal = openModal({
    title: `سجل فحص ${server.name}`,
    size: 'lg',
    html: `<div class="loading-row"><span class="spinner"></span><span>جارٍ تحميل السجل…</span></div>`,
  });
  try {
    const data = await adminServerChecks(server.id);
    const checks = Array.isArray(data.checks) ? data.checks : [];
    if (!checks.length) {
      modal.setHtml('<p class="form-note">لم يُجرَ أي فحص لهذا السيرفر بعد.</p>');
      return;
    }
    modal.setHtml(`
      <div class="check-list">
        ${checks
          .map((check) => {
            const meta = statusMeta(check.healthStatus);
            const summary = check.summary || {};
            return `
              <div class="check-row">
                <span class="badge badge-${meta.tone}"><span class="dot"></span>${esc(meta.label)}</span>
                <span>${esc(formatDate(check.checkedAt))}${summary.playersOnline ? ` · ${Number(summary.playersOnline)} لاعب` : ''}${summary.version ? ` · v${esc(summary.version)}` : ''}</span>
                <span dir="ltr">${Number(check.httpStatus || 0) ? `HTTP ${check.httpStatus} · ` : ''}${Number(check.latencyMs || 0)} ms</span>
                ${check.error ? `<span class="check-error">${esc(check.error)}</span>` : ''}
              </div>
            `;
          })
          .join('')}
      </div>
    `);
  } catch (error) {
    modal.setHtml(`<div class="form-error" role="alert">${esc(error?.message || 'تعذّر تحميل السجل')}</div>`);
  }
}

async function loadDashboard(force = false) {
  const key = currentUserKey();
  if (!key) return;
  if (state.loading && !force) return;
  if (state.loadedFor === key && !force) return;
  state.loading = true;
  state.error = '';
  try {
    const [serversData, eventsData] = await Promise.all([adminFetchServers(), adminEvents()]);
    state.servers = Array.isArray(serversData.servers) ? serversData.servers : [];
    state.stats = serversData.stats || {};
    state.events = Array.isArray(eventsData.events) ? eventsData.events : [];
    state.loadedFor = key;
  } catch (error) {
    state.error = error?.message || 'تعذّر تحميل البيانات';
    if (state.loadedFor) {
      toast(state.error, 'error');
    } else {
      root.innerHTML = '';
    }
  } finally {
    state.loading = false;
    renderShell();
  }
}

onAuthChange(() => {
  const key = currentUserKey();
  if (!key) {
    resetData();
    renderShell();
    return;
  }
  if (state.loadedFor !== key) {
    resetData();
    renderShell();
    loadDashboard(true);
  } else {
    renderShell();
  }
});

renderShell();
if (currentUserKey()) loadDashboard(true);
