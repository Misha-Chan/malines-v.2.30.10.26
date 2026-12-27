import { timingSafeEqual } from 'node:crypto';
import { getQuery, methodNotAllowed, sendJson, wrap } from '../_lib/http.js';
import { runAllChecks } from '../_lib/servers.js';

function authorized(req) {
  const secret = String(process.env.CRON_SECRET || '');
  if (secret) {
    const header = String(req.headers?.authorization || '');
    const bearer = header.replace(/^Bearer\s+/i, '').trim();
    const querySecret = getQuery(req).get('secret') || '';
    const candidate = bearer || querySecret;
    if (!candidate) return false;
    const a = Buffer.from(candidate);
    const b = Buffer.from(secret);
    return a.length === b.length && timingSafeEqual(a, b);
  }
  if (req.headers?.['x-vercel-cron']) return true;
  if (/vercel-cron/i.test(String(req.headers?.['user-agent'] || ''))) return true;
  return process.env.NODE_ENV !== 'production' && process.env.ALLOW_INSECURE_CRON === '1';
}

export default wrap(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'POST') return methodNotAllowed(res, ['GET', 'POST']);
  if (!authorized(req)) {
    return sendJson(res, 401, { ok: false, error: 'غير مصرح لتشغيل فحص السيرفرات' });
  }
  const summary = await runAllChecks();
  sendJson(res, 200, { ok: true, ...summary });
});

export const config = { maxDuration: 60 };
