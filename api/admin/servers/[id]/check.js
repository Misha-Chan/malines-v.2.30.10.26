import { HttpError, methodNotAllowed, sendJson, wrap } from '../../../_lib/http.js';
import { requireAdmin } from '../../../_lib/auth.js';
import { getServerRow, runCheckForServer, toAdminServer } from '../../../_lib/servers.js';

export default wrap(async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  await requireAdmin(req);
  const id = decodeURIComponent(String(req.query?.id || ''));
  const row = await getServerRow(id);
  if (!row) throw new HttpError(404, 'السيرفر غير موجود');
  const { result, server } = await runCheckForServer(row);
  sendJson(res, 200, {
    ok: true,
    server: toAdminServer(server),
    check: {
      ok: Boolean(result.ok),
      status: result.healthStatus,
      httpStatus: result.httpStatus || 0,
      latencyMs: result.latencyMs || 0,
      error: result.error || '',
      summary: result.summary || {},
    },
  });
});

export const config = { maxDuration: 20 };
