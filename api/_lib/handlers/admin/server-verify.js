import { HttpError, methodNotAllowed, sendJson, wrap } from '../../http.js';
import { requireAdmin } from '../../auth.js';
import { inspectRepo } from '../../github.js';
import { getServerRow, logAdminEvent, toAdminServer, updateServerRow } from '../../servers.js';

export default wrap(async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const { user } = await requireAdmin(req);
  const id = decodeURIComponent(String(req.query?.id || ''));
  const row = await getServerRow(id);
  if (!row) throw new HttpError(404, 'السيرفر غير موجود');

  const report = await inspectRepo(row.github_url);
  if (!report.ok) {
    await logAdminEvent(user, 'server.verify.failed', row.id, { errors: report.errors });
    throw new HttpError(400, report.errors?.[0] || 'فشل التحقق من المشروع', { report });
  }

  const updated = await updateServerRow(row, { report, actor: user });
  sendJson(res, 200, { ok: true, server: toAdminServer(updated), report });
});

