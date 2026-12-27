/**
 * Hostaka account API client (server-side only).
 *
 * Malines does not store passwords or issue its own login sessions. The site
 * verifies Hostaka tokens against /api/auth/me and resolves server owners via
 * the public profile endpoint.
 */
import { HttpError } from './http.js';

export function hostakaBase() {
  return (process.env.HOSTAKA_API_BASE || 'https://hostaka.fun').replace(/\/+$/, '');
}

async function fetchHostaka(path, { method = 'GET', token = '', body = null, timeoutMs = 10000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== null) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${hostakaBase()}${path}`, {
      method,
      headers,
      body: body === null ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { response, data, text };
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new HttpError(504, 'انتهت مهلة الاتصال بخدمة حسابات Hostaka');
    }
    throw new HttpError(502, 'تعذّر الوصول إلى خدمة حسابات Hostaka');
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyHostakaToken(token) {
  if (!token) return null;
  const { response, data } = await fetchHostaka('/api/auth/me', { token });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) {
    throw new HttpError(502, 'فشل التحقق من جلسة Hostaka');
  }
  if (!data || data.id === undefined || data.id === null) return null;
  return {
    id: String(data.id),
    username: String(data.username || ''),
    role: String(data.role || 'user'),
    avatar: String(data.avatar || ''),
  };
}

export async function getHostakaProfile(username) {
  const name = String(username || '').trim();
  if (!name) return null;
  const { response, data } = await fetchHostaka(`/api/profile/${encodeURIComponent(name)}`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new HttpError(502, 'تعذّر جلب بيانات المالك من Hostaka');
  }
  if (!data || data.id === undefined || data.id === null) return null;
  return {
    id: String(data.id),
    username: String(data.username || name),
    displayName: String(data.display_name || data.username || name),
    avatar: String(data.avatar || ''),
    role: String(data.role || 'user'),
  };
}
