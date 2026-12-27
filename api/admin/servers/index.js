import { asString, HttpError, methodNotAllowed, readJsonBody, sendJson, wrap } from '../../_lib/http.js';
import { requireAdmin } from '../../_lib/auth.js';
import { inspectRepo } from '../../_lib/github.js';
import { getHostakaProfile } from '../../_lib/hostaka.js';
import {
  createServer,
  getRegistryStats,
  listAdminServers,
  runCheckForServer,
  toAdminServer,
} from '../../_lib/servers.js';

export default wrap(async (req, res) => {
  if (req.method === 'GET') {
    await requireAdmin(req);
    const [servers, stats] = await Promise.all([listAdminServers(), getRegistryStats()]);
    return sendJson(res, 200, { ok: true, stats, servers });
  }

  if (req.method !== 'POST') return methodNotAllowed(res, ['GET', 'POST']);
  const { user } = await requireAdmin(req);
  const body = await readJsonBody(req);

  const githubUrl = asString(body.githubUrl, 300);
  const ownerUsername = asString(body.ownerUsername, 40);
  if (!githubUrl) throw new HttpError(400, 'رابط مشروع GitHub مطلوب');
  if (!ownerUsername) throw new HttpError(400, 'اسم مستخدم مالك السيرفر في Hostaka مطلوب');

  const report = await inspectRepo(githubUrl);
  if (!report.ok) {
    throw new HttpError(400, report.errors?.[0] || 'تعذّر التحقق من مشروع العالم', { report });
  }

  const owner = await getHostakaProfile(ownerUsername);
  if (!owner) throw new HttpError(400, 'مالك السيرفر غير موجود في Hostaka');

  const row = await createServer({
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

  let latestRow = row;
  let check = null;
  try {
    const checked = await runCheckForServer(row);
    latestRow = checked.server;
    check = {
      ok: checked.result.ok,
      status: checked.result.healthStatus,
      error: checked.result.error || '',
      latencyMs: checked.result.latencyMs || 0,
    };
  } catch (error) {
    check = { ok: false, status: 'offline', error: String(error?.message || 'فشل الفحص'), latencyMs: 0 };
  }

  sendJson(res, 201, {
    ok: true,
    server: toAdminServer(latestRow),
    report,
    check,
  });
});

export const config = { maxDuration: 30 };
