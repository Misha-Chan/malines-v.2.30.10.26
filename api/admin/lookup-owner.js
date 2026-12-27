import { asString, getQuery, HttpError, methodNotAllowed, sendJson, wrap } from '../_lib/http.js';
import { requireAdmin } from '../_lib/auth.js';
import { getHostakaProfile } from '../_lib/hostaka.js';

export default wrap(async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  await requireAdmin(req);
  const username = asString(getQuery(req).get('username'), 40);
  if (!username) throw new HttpError(400, 'اسم مستخدم Hostaka مطلوب');
  const owner = await getHostakaProfile(username);
  if (!owner) throw new HttpError(404, 'لم يتم العثور على المستخدم في Hostaka');
  sendJson(res, 200, { ok: true, owner });
});
