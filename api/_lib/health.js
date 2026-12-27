/**
 * Server health probe.
 *
 * Expected health payload (GET connection.health or <connection.api>/health):
 * {
 *   "ok": true,
 *   "version": "1.2.0",
 *   "world": { "version": "1.0.0" },
 *   "maintenance": false,
 *   "players": { "online": 3, "max": 20 },
 *   "sections": [{ "id": "army", "name": "الجيش", "enabled": true, "version": "1.0" }]
 * }
 * Only the website registry needs these fields; extra fields are ignored.
 */
import { assertSafeHttpUrl, deriveHealthUrl } from './manifest.js';

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function normalizeSections(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw.slice(0, 100)) {
    let entry;
    if (typeof item === 'string') {
      const id = item.trim().slice(0, 64);
      if (!id) continue;
      entry = { id, name: id, enabled: true, version: '' };
    } else if (item && typeof item === 'object' && !Array.isArray(item)) {
      const id = String(item.id || item.key || item.name || '').trim().slice(0, 64);
      if (!id) continue;
      entry = {
        id,
        name: String(item.name || item.title || id).trim().slice(0, 80),
        enabled: item.enabled !== false && item.disabled !== true,
        version: String(item.version || '').trim().slice(0, 32),
      };
    } else {
      continue;
    }
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  return out;
}

async function safeFetch(url, { timeoutMs = 8000 } = {}) {
  // The insecure/private switches exist for local development against a local
  // game server only; never enable them on a public deployment.
  const allowHttp = process.env.ALLOW_INSECURE_HEALTH === '1';
  const allowPrivate = process.env.ALLOW_PRIVATE_HEALTH === '1';
  const options = { allowHttp, allowPrivate };
  let current = assertSafeHttpUrl(url, options);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    for (let hop = 0; hop < 4; hop += 1) {
      const response = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'MalinesRegistry/1.0',
        },
        signal: controller.signal,
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (!location) return { response, finalUrl: current };
        current = assertSafeHttpUrl(new URL(location, current).toString(), options);
        continue;
      }
      return { response, finalUrl: current };
    }
    throw new Error('تحويلات كثيرة من السيرفر');
  } finally {
    clearTimeout(timer);
  }
}

export function resolveHealthUrl(server) {
  let connection = {};
  try {
    connection = typeof server?.connection_json === 'string'
      ? JSON.parse(server.connection_json || '{}')
      : server?.connection || {};
  } catch {
    connection = {};
  }
  if (!connection.health && typeof server?.manifest_json === 'string' && server.manifest_json) {
    try {
      const manifest = JSON.parse(server.manifest_json);
      connection = { ...(manifest.connection || {}), ...connection };
    } catch {
      /* ignore */
    }
  }
  return connection.health || deriveHealthUrl(connection);
}

export async function probeHealth(server, { timeoutMs = 8000 } = {}) {
  const started = Date.now();
  const healthUrl = resolveHealthUrl(server);
  const base = {
    ok: false,
    healthStatus: 'offline',
    httpStatus: 0,
    latencyMs: 0,
    error: '',
    summary: {
      version: '',
      worldVersion: '',
      maintenance: false,
      playersOnline: 0,
      playersMax: 0,
      sections: [],
      healthUrl,
    },
  };

  if (!healthUrl) {
    return {
      ...base,
      error: 'لا يوجد health endpoint في manifest',
      latencyMs: Date.now() - started,
    };
  }

  try {
    const { response } = await safeFetch(healthUrl, { timeoutMs });
    const latencyMs = Date.now() - started;
    const httpStatus = response.status;
    const text = await response.text();
    const data = parseJson(text);
    if (!response.ok) {
      return {
        ...base,
        httpStatus,
        latencyMs,
        error: `HTTP ${httpStatus}`,
        summary: { ...base.summary, maintenance: httpStatus === 503 },
      };
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return {
        ...base,
        httpStatus,
        latencyMs,
        error: 'رد health ليس JSON صالحاً',
      };
    }

    const maintenance = Boolean(data.maintenance) || data.status === 'maintenance';
    const okFlag = data.ok !== false && data.healthy !== false;
    const players = data.players && typeof data.players === 'object' ? data.players : {};
    const summary = {
      version: String(data.version || data.serverVersion || '').slice(0, 40),
      worldVersion: String(
        data.world?.version || data.worldVersion || data.game?.version || '',
      ).slice(0, 40),
      maintenance,
      playersOnline: Math.max(
        0,
        Number(players.online ?? data.playersOnline ?? data.clients ?? 0) || 0,
      ),
      playersMax: Math.max(0, Number(players.max ?? data.playersMax ?? 0) || 0),
      sections: normalizeSections(data.sections),
      healthUrl,
    };

    if (!okFlag) {
      return {
        ok: false,
        healthStatus: maintenance ? 'maintenance' : 'offline',
        httpStatus,
        latencyMs,
        error: String(data.error || data.message || 'السيرفر أبلغ أنه غير جاهز').slice(0, 200),
        summary,
      };
    }

    return {
      ok: true,
      healthStatus: maintenance ? 'maintenance' : 'online',
      httpStatus,
      latencyMs,
      error: '',
      summary,
    };
  } catch (error) {
    const latencyMs = Date.now() - started;
    const message =
      error?.name === 'AbortError'
        ? 'انتهت مهلة فحص السيرفر'
        : String(error?.message || 'تعذّر الوصول إلى السيرفر').slice(0, 200);
    return {
      ...base,
      latencyMs,
      error: message,
    };
  }
}
