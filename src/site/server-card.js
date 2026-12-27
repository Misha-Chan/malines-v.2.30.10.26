/**
 * Shared public server card + detail modal.
 */
import { esc, formatBytes, formatDate, icons, openModal, statusMeta, timeAgo, toast, copyText } from './ui.js';

export function serverCardHtml(server) {
  const status = statusMeta(server.status);
  const modules = Array.isArray(server.modules) ? server.modules : [];
  const required = modules.filter((item) => item.required !== false);
  const requiredSize = required.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
  const playersOnline = Number(server.health?.playersOnline || 0);
  const playersMax = Number(server.health?.playersMax || 0);
  const playersLabel = playersMax > 0 ? `${playersOnline} / ${playersMax}` : `${playersOnline}`;
  const owner = server.owner?.username || '—';
  const tags = Array.isArray(server.tags) ? server.tags : [];

  return `
    <article class="server-card" data-server-id="${esc(server.id)}">
      <div class="server-card-top">
        <div class="server-card-title">
          <span>${esc(server.name)}</span>
        </div>
        <span class="badge badge-${status.tone}"><span class="dot"></span>${esc(status.label)}</span>
      </div>
      <p class="server-desc">${esc(server.description || 'لا يوجد وصف لهذا السيرفر بعد.')}</p>
      <div class="server-meta">
        <span class="meta-item">${icons.user}<span>${esc(owner)}</span></span>
        <span class="meta-item">${icons.globe}<span>${esc(server.world?.name || server.name)} ${server.world?.version ? `v${esc(server.world.version)}` : ''}</span></span>
        <span class="meta-item">${icons.clock}<span>${esc(timeAgo(server.health?.lastCheckedAt))}</span></span>
      </div>
      <div class="server-stats">
        <div class="server-stat">
          <span class="server-stat-value">${esc(playersLabel)}</span>
          <span class="server-stat-label">اللاعبون</span>
        </div>
        <div class="server-stat">
          <span class="server-stat-value">${modules.length}</span>
          <span class="server-stat-label">الوحدات</span>
        </div>
        <div class="server-stat">
          <span class="server-stat-value">${esc(formatBytes(requiredSize))}</span>
          <span class="server-stat-label">حجم التحميل</span>
        </div>
      </div>
      ${tags.length ? `<div class="tag-list">${tags.map((tag) => `<span class="tag">${esc(tag)}</span>`).join('')}</div>` : ''}
      <div class="server-actions">
        <button class="btn btn-primary btn-sm" type="button" data-action="details">${icons.server}<span>تفاصيل السيرفر</span></button>
        <a class="btn btn-ghost btn-sm" href="${esc(server.githubUrl)}" target="_blank" rel="noopener noreferrer">${icons.github}<span>GitHub</span></a>
      </div>
    </article>
  `;
}

function copyRow(label, value) {
  if (!value) return '';
  return `
    <div class="copy-row">
      <code>${esc(value)}</code>
      <button class="icon-btn" type="button" data-copy="${esc(value)}" title="نسخ ${esc(label)}" aria-label="نسخ ${esc(label)}">${icons.copy}</button>
    </div>
  `;
}

function listDetail(items, render) {
  if (!items.length) return '<p class="form-note">لا توجد عناصر.</p>';
  return `<ul class="detail-list">${items.map(render).join('')}</ul>`;
}

export function openServerModal(server) {
  const status = statusMeta(server.status);
  const connection = server.connection || {};
  const modules = Array.isArray(server.modules) ? server.modules : [];
  const assets = Array.isArray(server.assets) ? server.assets : [];
  const sections = Array.isArray(server.health?.sections) ? server.health.sections : [];
  const totalSize = modules.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
  const assetSize = assets.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
  const owner = server.owner || {};
  const repo = server.repo || {};
  const release = server.release || {};
  const health = server.health || {};

  const modal = openModal({
    title: server.name,
    size: 'lg',
    html: `
      <div class="report-head">
        <span class="badge badge-${status.tone}"><span class="dot"></span>${esc(status.label)}</span>
        ${server.world?.version ? `<span class="badge badge-muted">إصدار العالم ${esc(server.world.version)}</span>` : ''}
        ${server.world?.specVersion ? `<span class="badge badge-gold">Manifest ${esc(server.world.specVersion)}</span>` : ''}
        ${server.core?.minVersion ? `<span class="badge badge-muted">النواة ${esc(server.core.minVersion)}+</span>` : ''}
      </div>
      <p class="server-desc">${esc(server.description || 'لا يوجد وصف لهذا السيرفر بعد.')}</p>
      <dl class="kv-list">
        <div><dt>المالك</dt><dd dir="ltr">${owner.username ? `@${esc(owner.username)}` : '—'}</dd></div>
        <div><dt>مستودع العالم</dt><dd dir="ltr">${esc(repo.owner && repo.name ? `${repo.owner}/${repo.name}` : server.githubUrl || '—')}</dd></div>
        <div><dt>إصدار السيرفر</dt><dd dir="ltr">${esc(health.remoteVersion || release.tag || '—')}</dd></div>
        <div><dt>اللاعبون الآن</dt><dd dir="ltr">${Number(health.playersOnline || 0)}${health.playersMax ? ` / ${Number(health.playersMax)}` : ''}</dd></div>
        <div><dt>آخر فحص</dt><dd dir="ltr">${esc(health.lastCheckedAt ? formatDate(health.lastCheckedAt) : 'لم يُفحص بعد')}</dd></div>
        ${health.error ? `<div><dt>ملاحظة الفحص</dt><dd>${esc(health.error)}</dd></div>` : ''}
      </dl>

      <div class="detail-section">
        <h3>روابط الاتصال (تُستخدم داخل التطبيق)</h3>
        ${copyRow('API', connection.api)}
        ${copyRow('WebSocket', connection.ws)}
        ${copyRow('Health', connection.health)}
        ${!connection.api && !connection.ws ? '<p class="form-note">لم تُعلن روابط الاتصال في manifest.</p>' : ''}
      </div>

      <div class="detail-section">
        <h3>الوحدات (${modules.length}) · ${esc(formatBytes(totalSize))}</h3>
        ${listDetail(modules, (item) => `
          <li>
            <span><strong>${esc(item.name || item.id)}</strong> ${item.required !== false ? '<span class="badge badge-gold">مطلوبة</span>' : '<span class="badge badge-muted">اختيارية</span>'}</span>
            <span dir="ltr">${item.version ? `v${esc(item.version)} · ` : ''}${esc(formatBytes(item.size))}</span>
          </li>
        `)}
      </div>

      ${assets.length ? `
        <div class="detail-section">
          <h3>الأصول (${assets.length}) · ${esc(formatBytes(assetSize))}</h3>
          <p class="form-note">تُنزَّل أصول العالم من مستودع GitHub بعد موافقتك داخل التطبيق.</p>
        </div>
      ` : ''}

      ${sections.length ? `
        <div class="detail-section">
          <h3>أقسام السيرفر</h3>
          ${listDetail(sections, (item) => `
            <li>
              <span><strong>${esc(item.name || item.id)}</strong> ${item.enabled === false ? '<span class="badge badge-muted">معطّل</span>' : '<span class="badge badge-ok">مفعّل</span>'}</span>
              <span dir="ltr">${esc(item.version || item.id)}</span>
            </li>
          `)}
        </div>
      ` : ''}

      <p class="form-note" style="margin-top:16px">
        التطبيق يقرأ <code dir="ltr">manifest.json</code> من مستودع العالم، ويعرض عليك الوحدات والأصول المطلوبة
        قبل بدء التحميل. السيرفر يستضيف بياناته بنفسه؛ مالينز يحفظ بيانات الدليل فقط.
      </p>

      <div class="modal-actions">
        <a class="btn btn-ghost" href="${esc(server.githubUrl)}" target="_blank" rel="noopener noreferrer">${icons.github}<span>فتح مستودع العالم</span></a>
        ${release.url ? `<a class="btn btn-outline" href="${esc(release.url)}" target="_blank" rel="noopener noreferrer">${icons.download}<span>أحدث إصدار ${esc(release.tag || '')}</span></a>` : ''}
      </div>
    `,
  });

  modal.bodyEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-copy]');
    if (!button) return;
    const ok = await copyText(button.dataset.copy || '');
    toast(ok ? 'تم نسخ الرابط' : 'تعذّر النسخ', ok ? 'success' : 'error');
  });
}
