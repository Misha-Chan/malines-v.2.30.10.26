import { getQuery, methodNotAllowed, sendJson, wrap } from '../_lib/http.js';
import { requireAdmin } from '../_lib/auth.js';
import { listAdminEvents } from '../_lib/servers.js';

export default wrap(async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  await requireAdmin(req);
  const limit = Number(getQuery(req).get('limit') || 40);
  const events = await listAdminEvents(limit);
  sendJson(res, 200, { ok: true, events });
});
