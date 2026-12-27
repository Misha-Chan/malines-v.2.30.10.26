import { getQuery, methodNotAllowed, sendJson, wrap } from '../../http.js';
import { requireAdmin } from '../../auth.js';
import { listAdminEvents } from '../../servers.js';

export default wrap(async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  await requireAdmin(req);
  const limit = Number(getQuery(req).get('limit') || 40);
  const events = await listAdminEvents(limit);
  sendJson(res, 200, { ok: true, events });
});
