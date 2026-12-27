import { asString, HttpError, methodNotAllowed, readJsonBody, sendJson, wrap } from '../../_lib/http.js';
import { requireAdmin } from '../../_lib/auth.js';
import { inspectRepo } from '../../_lib/github.js';
import { getHostakaProfile } from '../../_lib/hostaka.js';
import {
  deleteServerRow,
  getServerRow,
  toAdminServer,
  updateServerRow,
} from '../../_lib/servers.js';

function serverKey(req) {
  return decodeURIComponent(String(req.query?.id || ''));
}

export default wrap(async (req, res) => {
  const key = serverKey(req);
  if (!key) throw new HttpError(400, 'معرّف السيرفر مطلوب');

  if (req.method === 'GET') {
    await requireAdmin(req);
    const row = await getServerRow(key);
    if (!row) throw new HttpError(404, 'السيرفر غير موجود');
    return sendJson(res, 200, { ok: true, server: toAdminServer(row) });
  }

  if (req.method === 'DELETE') {
    const { user } = await requireAdmin(req);
    const row = await getServerRow(key);
    if (!row) throw new HttpError(404, 'السيرفر غير موجود');
    await deleteServerRow(row, user);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method !== 'PATCH') return methodNotAllowed(res, ['GET', 'PATCH', 'DELETE']);
  const { user } = await requireAdmin(req);
  const row = await getServerRow(key);
  if (!row) throw new HttpError(404, 'السيرفر غير موجود');
  const body = await readJsonBody(req);

  let report = null;
  if (body.githubUrl !== undefined) {
    const githubUrl = asString(body.githubUrl, 300);
    if (!githubUrl) throw new HttpError(400, 'رابط GitHub غير صالح');
    const currentUrl = String(row.github_url || '').toLowerCase();
    if (githubUrl.toLowerCase() !== currentUrl) {
      report = await inspectRepo(githubUrl);
      if (!report.ok) {
        throw new HttpError(400, report.errors?.[0] || 'تعذّر التحقق من مشروع العالم', { report });
      }
    }
  }

  let owner = null;
  if (body.ownerUsername !== undefined) {
    const username = asString(body.ownerUsername, 40);
    if (!username) throw new HttpError(400, 'اسم مستخدم المالك مطلوب');
    if (username.toLowerCase() !== String(row.owner_username || '').toLowerCase()) {
      owner = await getHostakaProfile(username);
      if (!owner) throw new HttpError(400, 'مالك السيرفر غير موجود في Hostaka');
    }
  }

  const updated = await updateServerRow(row, {
    input: {
      name: body.name,
      description: body.description,
      tags: body.tags,
      published: body.published,
      adminStatus: body.adminStatus,
    },
    report,
    owner,
    actor: user,
  });

  sendJson(res, 200, { ok: true, server: toAdminServer(updated), report });
});

export const config = { maxDuration: 30 };
