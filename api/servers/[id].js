import { HttpError, methodNotAllowed, sendJson, wrap } from '../_lib/http.js';
import { getServerRow, toPublicServer } from '../_lib/servers.js';

export default wrap(async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  const id = decodeURIComponent(String(req.query?.id || ''));
  if (!id) throw new HttpError(400, 'معرّف السيرفر مطلوب');
  const row = await getServerRow(id);
  if (!row || !row.published || row.admin_status === 'disabled') {
    throw new HttpError(404, 'السيرفر غير موجود أو غير منشور');
  }
  sendJson(res, 200, { ok: true, server: toPublicServer(row) });
});
