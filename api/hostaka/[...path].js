/**
 * Same-origin proxy for the Hostaka auth API.
 *
 * The Android app talks to hostaka.fun directly, while the website uses this
 * proxy so browser requests stay same-origin (Hostaka does not enable CORS).
 * Only the auth endpoints needed by the Malines account screens are exposed.
 */
import { HttpError, readRawBody, wrap } from '../_lib/http.js';
import { hostakaBase } from '../_lib/hostaka.js';

const ALLOWED = new Map([
  ['/api/login', ['POST']],
  ['/api/login/2fa-verify', ['POST']],
  ['/api/auth/register/start', ['POST']],
  ['/api/auth/register/resend', ['POST']],
  ['/api/auth/register/verify', ['POST']],
  ['/api/auth/password/forgot', ['POST']],
  ['/api/auth/password/resend', ['POST']],
  ['/api/auth/password/reset', ['POST']],
  ['/api/auth/me', ['GET']],
  ['/api/logout', ['POST']],
]);

export default wrap(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const subPath = url.pathname.replace(/^\/api\/hostaka/, '');
  const allowedMethods = ALLOWED.get(subPath);
  if (!allowedMethods) {
    throw new HttpError(404, 'مسار Hostaka غير متاح من الموقع');
  }
  const method = String(req.method || 'GET').toUpperCase();
  if (!allowedMethods.includes(method)) {
    throw new HttpError(405, 'طريقة الطلب غير مدعومة');
  }

  const headers = { Accept: 'application/json' };
  if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;
  if (req.headers['user-agent']) headers['User-Agent'] = req.headers['user-agent'];
  if (req.headers['x-forwarded-for']) headers['X-Forwarded-For'] = req.headers['x-forwarded-for'];

  const body = ['GET', 'HEAD'].includes(method) ? undefined : await readRawBody(req);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let upstream;
  try {
    upstream = await fetch(`${hostakaBase()}${subPath}${url.search}`, {
      method,
      headers,
      body: body || undefined,
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new HttpError(504, 'انتهت مهلة الاتصال بخدمة Hostaka');
    }
    throw new HttpError(502, 'تعذّر الوصول إلى خدمة Hostaka');
  } finally {
    clearTimeout(timer);
  }

  const text = await upstream.text();
  res.statusCode = upstream.status;
  res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(text);
});

export const config = { maxDuration: 20 };
