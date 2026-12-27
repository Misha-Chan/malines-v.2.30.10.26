/**
 * Small HTTP helpers shared by the Malines website API functions.
 */

export class HttpError extends Error {
  constructor(statusCode, message, extra = {}) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.expose = true;
    this.extra = extra;
  }
}

export function sendJson(res, status, data, headers = {}) {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  res.end(JSON.stringify(data));
}

export function methodNotAllowed(res, allowed) {
  sendJson(
    res,
    405,
    { ok: false, error: 'طريقة الطلب غير مدعومة', allowed },
    { Allow: allowed.join(', ') },
  );
}

export function getUrl(req) {
  return new URL(req.url || '/', 'http://localhost');
}

export function getQuery(req) {
  return getUrl(req).searchParams;
}

async function streamToString(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function readRawBody(req) {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object') return JSON.stringify(req.body);
    return String(req.body);
  }
  if (!req || typeof req.on !== 'function') return '';
  return streamToString(req);
}

export async function readJsonBody(req, { limitBytes = 128 * 1024 } = {}) {
  const raw = await readRawBody(req);
  if (!raw) return {};
  if (Buffer.byteLength(raw, 'utf8') > limitBytes) {
    throw new HttpError(413, 'حجم الطلب كبير جداً');
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'صيغة JSON غير صالحة');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, 'يجب أن يكون الطلب كائن JSON');
  }
  return parsed;
}

export function wrap(handler) {
  return async function wrapped(req, res) {
    try {
      await handler(req, res);
    } catch (error) {
      const status = Number(error?.statusCode) || 500;
      const expose = Boolean(error?.expose) || status < 500;
      if (!expose) console.error('[api] unhandled error:', error);
      if (!res.headersSent) {
        sendJson(res, status, {
          ok: false,
          error: expose ? error.message : 'خطأ غير متوقع في الخادم',
          ...(error?.extra && typeof error.extra === 'object' ? error.extra : {}),
        });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  };
}

export function asString(value, max = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

export function asBool(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  return fallback;
}
