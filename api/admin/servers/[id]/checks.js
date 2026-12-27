import { HttpError, methodNotAllowed, sendJson, wrap } from '../../../_lib/http.js';
import { requireAdmin } from '../../../_lib/auth.js';
import { getServerRow, listCheckHistory } from '../../../_lib/servers.js';

export default wrap(async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  await requireAdmin(req);
  const id = decodeURIComponent(String(req.query?.id || ''));
  const row = await getServerRow(id);
  if (!row) throw new HttpError(404, 'السيرفر غير موجود');
  const checks = await listCheckHistory(row.id, 30);
  sendJson(res, 200, { ok: true, checks });
});
