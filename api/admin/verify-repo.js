import { asString, HttpError, methodNotAllowed, readJsonBody, sendJson, wrap } from '../_lib/http.js';
import { requireAdmin } from '../_lib/auth.js';
import { inspectRepo } from '../_lib/github.js';

export default wrap(async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  await requireAdmin(req);
  const body = await readJsonBody(req);
  const githubUrl = asString(body.githubUrl, 300);
  if (!githubUrl) throw new HttpError(400, 'رابط مشروع GitHub مطلوب');
  const report = await inspectRepo(githubUrl);
  sendJson(res, 200, { ok: true, report });
});

export const config = { maxDuration: 30 };
