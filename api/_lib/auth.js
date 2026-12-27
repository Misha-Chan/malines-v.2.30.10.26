import { HttpError } from './http.js';
import { verifyHostakaToken } from './hostaka.js';

export function getBearerToken(req) {
  const raw = req?.headers?.authorization || req?.headers?.Authorization || '';
  if (typeof raw !== 'string') return '';
  const match = raw.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

export function isAdminUser(user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const extra = String(process.env.MALINES_ADMIN_IDS || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return extra.includes(String(user.id));
}

export async function requireUser(req) {
  const token = getBearerToken(req);
  if (!token) throw new HttpError(401, 'يلزم تسجيل الدخول عبر Hostaka');
  const user = await verifyHostakaToken(token);
  if (!user) throw new HttpError(401, 'انتهت الجلسة أو أنها غير صالحة');
  return { user, token, isAdmin: isAdminUser(user) };
}

export async function requireAdmin(req) {
  const auth = await requireUser(req);
  if (!auth.isAdmin) {
    throw new HttpError(403, 'هذه العملية تتطلب صلاحية مشرف');
  }
  return auth;
}
