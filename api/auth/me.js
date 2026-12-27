import { methodNotAllowed, sendJson, wrap } from '../_lib/http.js';
import { requireUser } from '../_lib/auth.js';

export default wrap(async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  const auth = await requireUser(req);
  sendJson(res, 200, {
    ok: true,
    user: auth.user,
    isAdmin: auth.isAdmin,
  });
});
