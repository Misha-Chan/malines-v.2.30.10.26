/**
 * Server registry service: CRUD, public/admin serialization, health checks,
 * and admin audit events.
 */
import { randomBytes } from 'node:crypto';
import { dbAll, dbGet, dbRun } from './db.js';
import { probeHealth } from './health.js';
import { asBool, asString } from './http.js';

const ADMIN_STATUSES = new Set(['active', 'maintenance', 'disabled']);

function nowIso() {
  return new Date().toISOString();
}

function parseJson(value, fallback) {
  if (typeof value !== 'string' || !value) return fallback;
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function newServerId() {
  return `srv_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`;
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function normalizeTags(value) {
  let items = [];
  if (Array.isArray(value)) items = value;
  else if (typeof value === 'string') items = value.split(',');
  const out = [];
  const seen = new Set();
  for (const item of items) {
    const tag = String(item || '').trim().slice(0, 24);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= 8) break;
  }
  return out;
}

export function normalizeAdminStatus(value) {
  const status = String(value || '').trim();
  return ADMIN_STATUSES.has(status) ? status : 'active';
}

async function uniqueSlug(base, fallbackId) {
  const root = slugify(base) || slugify(fallbackId) || `server-${randomBytes(3).toString('hex')}`;
  let candidate = root;
  for (let index = 2; index < 1000; index += 1) {
    const existing = await dbGet('SELECT id FROM servers WHERE slug = ?', [candidate]);
    if (!existing) return candidate;
    candidate = `${root}-${index}`.slice(0, 64);
  }
  return `${root}-${randomBytes(2).toString('hex')}`.slice(0, 64);
}

function manifestColumns(report, now) {
  const manifest = report.manifest || {};
  const verification = {
    ok: Boolean(report.ok),
    errors: report.errors || [],
    warnings: report.warnings || [],
    checkedAt: now,
  };
  return {
    github_url: report.repo?.url || '',
    github_owner: report.repo?.owner || '',
    github_repo: report.repo?.repo || '',
    github_branch: report.repo?.defaultBranch || '',
    manifest_url: report.manifestUrl || '',
    manifest_json: report.manifestRaw || '',
    manifest_sha256: report.manifestSha256 || '',
    world_id: manifest.id || '',
    world_name: manifest.name || '',
    world_version: manifest.version || '',
    spec_version: manifest.specVersion || '',
    core_min_version: manifest.core?.minVersion || '',
    connection_json: JSON.stringify(manifest.connection || {}),
    modules_json: JSON.stringify(manifest.modules || []),
    assets_json: JSON.stringify(manifest.assets || []),
    scenario_json: JSON.stringify(manifest.scenario || {}),
    server_defaults_json: JSON.stringify(manifest.serverDefaults || {}),
    release_tag: report.release?.tag || '',
    release_url: report.release?.url || '',
    verification_json: JSON.stringify(verification),
    verified_at: now,
  };
}

function ownerColumns(owner) {
  return {
    owner_hostaka_id: owner.id,
    owner_username: owner.username,
    owner_display_name: owner.displayName || owner.username,
    owner_avatar: owner.avatar || '',
  };
}

export async function getServerRow(key) {
  if (!key) return null;
  return dbGet('SELECT * FROM servers WHERE id = ? OR slug = ? LIMIT 1', [String(key), String(key)]);
}

export async function createServer({ input, report, owner, actor }) {
  const now = nowIso();
  const id = newServerId();
  const manifest = report.manifest;
  const name = asString(input.name, 80) || manifest.name;
  const description =
    asString(input.description, 600) || manifest.description || report.repo?.description || '';
  const slug = await uniqueSlug(manifest.id || name, id);
  const tags = normalizeTags(input.tags);
  const published = asBool(input.published, false) ? 1 : 0;
  const adminStatus = normalizeAdminStatus(input.adminStatus);
  const manifestData = manifestColumns(report, now);
  const ownerData = ownerColumns(owner);

  await dbRun(
    `INSERT INTO servers (
      id, slug, name, description,
      owner_hostaka_id, owner_username, owner_display_name, owner_avatar,
      github_url, github_owner, github_repo, github_branch,
      manifest_url, manifest_json, manifest_sha256,
      world_id, world_name, world_version, spec_version, core_min_version,
      connection_json, modules_json, assets_json, scenario_json, server_defaults_json,
      release_tag, release_url, tags_json,
      published, admin_status,
      health_status, health_ok, last_checked_at, last_online_at, last_check_error, last_check_ms,
      remote_version, remote_world_version, sections_json, players_online, players_max,
      verified_at, verification_json, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?,
      'unknown', 0, '', '', '', 0,
      '', '', '[]', 0, 0,
      ?, ?, ?, ?
    )`,
    [
      id,
      slug,
      name,
      description,
      ownerData.owner_hostaka_id,
      ownerData.owner_username,
      ownerData.owner_display_name,
      ownerData.owner_avatar,
      manifestData.github_url,
      manifestData.github_owner,
      manifestData.github_repo,
      manifestData.github_branch,
      manifestData.manifest_url,
      manifestData.manifest_json,
      manifestData.manifest_sha256,
      manifestData.world_id,
      manifestData.world_name,
      manifestData.world_version,
      manifestData.spec_version,
      manifestData.core_min_version,
      manifestData.connection_json,
      manifestData.modules_json,
      manifestData.assets_json,
      manifestData.scenario_json,
      manifestData.server_defaults_json,
      manifestData.release_tag,
      manifestData.release_url,
      JSON.stringify(tags),
      published,
      adminStatus,
      manifestData.verified_at,
      manifestData.verification_json,
      now,
      now,
    ],
  );

  await logAdminEvent(actor, 'server.create', id, {
    name,
    githubUrl: manifestData.github_url,
    owner: ownerData.owner_username,
    published: Boolean(published),
  });

  const row = await getServerRow(id);
  return row;
}

export async function updateServerRow(existing, { input = {}, report = null, owner = null, actor = null } = {}) {
  const now = nowIso();
  const fields = {};
  const manifestChanged = Boolean(report);

  if (input.name !== undefined) {
    const name = asString(input.name, 80);
    if (name.length < 2) throw Object.assign(new Error('اسم السيرفر قصير جداً'), { statusCode: 400, expose: true });
    fields.name = name;
  }
  if (input.description !== undefined) {
    fields.description = asString(input.description, 600);
  }
  if (input.tags !== undefined) {
    fields.tags_json = JSON.stringify(normalizeTags(input.tags));
  }
  if (input.published !== undefined) {
    fields.published = asBool(input.published, Boolean(existing.published)) ? 1 : 0;
  }
  if (input.adminStatus !== undefined) {
    fields.admin_status = normalizeAdminStatus(input.adminStatus);
  }
  if (owner) {
    Object.assign(fields, ownerColumns(owner));
  }
  if (manifestChanged) {
    Object.assign(fields, manifestColumns(report, now));
    if (report.repo?.url !== existing.github_url || report.manifestSha256 !== existing.manifest_sha256) {
      fields.health_status = 'unknown';
      fields.health_ok = 0;
      fields.last_checked_at = '';
      fields.last_check_error = '';
      fields.last_check_ms = 0;
      fields.remote_version = '';
      fields.remote_world_version = '';
      fields.sections_json = '[]';
      fields.players_online = 0;
      fields.players_max = 0;
    }
  }

  fields.updated_at = now;
  const columns = Object.keys(fields);
  if (columns.length === 1) return existing;
  const sql = `UPDATE servers SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`;
  await dbRun(sql, [...columns.map((column) => fields[column]), existing.id]);
  await logAdminEvent(actor, 'server.update', existing.id, {
    changed: columns.filter((column) => column !== 'updated_at'),
    manifestChanged,
  });
  return getServerRow(existing.id);
}

export async function deleteServerRow(existing, actor) {
  await dbRun('DELETE FROM server_checks WHERE server_id = ?', [existing.id]);
  await dbRun('DELETE FROM servers WHERE id = ?', [existing.id]);
  await logAdminEvent(actor, 'server.delete', existing.id, {
    name: existing.name,
    githubUrl: existing.github_url,
  });
}

export function toPublicServer(row) {
  if (!row) return null;
  const connection = parseJson(row.connection_json, {});
  const modules = parseJson(row.modules_json, []);
  const assets = parseJson(row.assets_json, []);
  const sections = parseJson(row.sections_json, []);
  const tags = parseJson(row.tags_json, []);
  const adminStatus = row.admin_status || 'active';
  let status = row.health_status || 'unknown';
  if (adminStatus === 'maintenance') status = 'maintenance';
  else if (adminStatus === 'disabled') status = 'disabled';
  else if (!['online', 'offline', 'maintenance', 'unknown'].includes(status)) status = 'unknown';

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description || '',
    owner: {
      id: row.owner_hostaka_id || '',
      username: row.owner_username || '',
      displayName: row.owner_display_name || row.owner_username || '',
      avatar: row.owner_avatar || '',
    },
    githubUrl: row.github_url,
    repo: {
      owner: row.github_owner || '',
      name: row.github_repo || '',
      branch: row.github_branch || '',
    },
    world: {
      id: row.world_id || '',
      name: row.world_name || '',
      version: row.world_version || '',
      specVersion: row.spec_version || '',
    },
    core: { minVersion: row.core_min_version || '' },
    connection: {
      api: connection.api || '',
      ws: connection.ws || '',
      health: connection.health || '',
    },
    modules,
    assets,
    tags,
    release: {
      tag: row.release_tag || '',
      url: row.release_url || '',
    },
    published: Boolean(row.published),
    adminStatus,
    status,
    health: {
      ok: Boolean(row.health_ok),
      status: row.health_status || 'unknown',
      lastCheckedAt: row.last_checked_at || '',
      lastOnlineAt: row.last_online_at || '',
      error: row.last_check_error || '',
      latencyMs: Number(row.last_check_ms || 0),
      remoteVersion: row.remote_version || '',
      remoteWorldVersion: row.remote_world_version || '',
      playersOnline: Number(row.players_online || 0),
      playersMax: Number(row.players_max || 0),
      sections,
    },
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    verifiedAt: row.verified_at || '',
  };
}

export function toAdminServer(row) {
  const base = toPublicServer(row);
  if (!base) return null;
  return {
    ...base,
    verification: parseJson(row.verification_json, {}),
    manifestUrl: row.manifest_url || '',
    manifestSha256: row.manifest_sha256 || '',
    manifest: parseJson(row.manifest_json, null),
  };
}

export async function listPublicServers() {
  const rows = await dbAll(
    `SELECT * FROM servers
     WHERE published = 1 AND admin_status != 'disabled'
     ORDER BY
       CASE
         WHEN admin_status = 'maintenance' THEN 1
         WHEN health_status = 'online' THEN 0
         WHEN health_status = 'unknown' THEN 2
         ELSE 3
       END,
       name COLLATE NOCASE ASC`,
  );
  return rows.map(toPublicServer);
}

export async function listAdminServers() {
  const rows = await dbAll('SELECT * FROM servers ORDER BY created_at DESC, id DESC');
  return rows.map(toAdminServer);
}

async function recordCheckResult(row, result) {
  const checkedAt = nowIso();
  const healthStatus = result.healthStatus || 'offline';
  const ok = result.ok ? 1 : 0;
  const summary = result.summary || {};

  await dbRun(
    `INSERT INTO server_checks
      (server_id, checked_at, ok, health_status, http_status, latency_ms, error, summary_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      checkedAt,
      ok,
      healthStatus,
      Number(result.httpStatus || 0),
      Number(result.latencyMs || 0),
      String(result.error || '').slice(0, 300),
      JSON.stringify({
        version: summary.version || '',
        worldVersion: summary.worldVersion || '',
        maintenance: Boolean(summary.maintenance),
        playersOnline: Number(summary.playersOnline || 0),
        playersMax: Number(summary.playersMax || 0),
        sections: Array.isArray(summary.sections) ? summary.sections : [],
      }),
    ],
  );

  await dbRun(
    `UPDATE servers SET
       health_status = ?,
       health_ok = ?,
       last_checked_at = ?,
       last_online_at = CASE WHEN ? = 1 THEN ? ELSE last_online_at END,
       last_check_error = ?,
       last_check_ms = ?,
       remote_version = ?,
       remote_world_version = ?,
       sections_json = ?,
       players_online = ?,
       players_max = ?,
       updated_at = ?
     WHERE id = ?`,
    [
      healthStatus,
      ok,
      checkedAt,
      ok,
      checkedAt,
      String(result.error || '').slice(0, 300),
      Number(result.latencyMs || 0),
      String(summary.version || ''),
      String(summary.worldVersion || ''),
      JSON.stringify(Array.isArray(summary.sections) ? summary.sections : []),
      Number(summary.playersOnline || 0),
      Number(summary.playersMax || 0),
      checkedAt,
      row.id,
    ],
  );

  await dbRun(
    `DELETE FROM server_checks
     WHERE server_id = ?
       AND id NOT IN (
         SELECT id FROM server_checks WHERE server_id = ? ORDER BY id DESC LIMIT 50
       )`,
    [row.id, row.id],
  );

  return getServerRow(row.id);
}

export async function runCheckForServer(row, options = {}) {
  const result = await probeHealth(row, options);
  const server = await recordCheckResult(row, result);
  return { result, server };
}

let staleCheckPromise = null;

/**
 * Opportunistic refresh used by the public directory: checks a couple of
 * stale online candidates per request so statuses stay fresh even on plans
 * where the scheduled cron only runs once per day.
 */
export async function runStaleChecks({ maxCount = 2, staleMinutes = 10, timeoutMs = 2500 } = {}) {
  if (staleCheckPromise) return staleCheckPromise;
  staleCheckPromise = (async () => {
    const cutoff = new Date(Date.now() - staleMinutes * 60_000).toISOString();
    const rows = await dbAll(
      `SELECT * FROM servers
       WHERE published = 1 AND admin_status = 'active'
         AND (last_checked_at = '' OR last_checked_at < ?)
       ORDER BY last_checked_at ASC
       LIMIT ?`,
      [cutoff, maxCount],
    );
    if (!rows.length) return [];
    return Promise.all(
      rows.map(async (row) => {
        try {
          const { result } = await runCheckForServer(row, { timeoutMs });
          return { id: row.id, ok: Boolean(result.ok), status: result.healthStatus };
        } catch (error) {
          return {
            id: row.id,
            ok: false,
            status: 'offline',
            error: String(error?.message || 'check failed'),
          };
        }
      }),
    );
  })()
    .catch((error) => {
      console.error('[stale-checks] failed:', error?.message || error);
      return [];
    })
    .finally(() => {
      staleCheckPromise = null;
    });
  return staleCheckPromise;
}

export async function runAllChecks() {
  const rows = await dbAll(
    `SELECT * FROM servers WHERE admin_status != 'disabled' ORDER BY published DESC, created_at ASC`,
  );
  const results = [];
  const concurrency = 4;
  let cursor = 0;
  async function worker() {
    while (cursor < rows.length) {
      const index = cursor;
      cursor += 1;
      const row = rows[index];
      try {
        const { result, server } = await runCheckForServer(row);
        results.push({
          id: row.id,
          name: row.name,
          status: result.healthStatus,
          ok: Boolean(result.ok),
          error: result.error || '',
          server: toAdminServer(server),
        });
      } catch (error) {
        results.push({
          id: row.id,
          name: row.name,
          status: 'offline',
          ok: false,
          error: String(error?.message || 'check failed'),
        });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, rows.length) }, () => worker()));
  return {
    checked: rows.length,
    online: results.filter((item) => item.ok && item.status === 'online').length,
    maintenance: results.filter((item) => item.status === 'maintenance').length,
    offline: results.filter((item) => !item.ok).length,
    results,
  };
}

export async function listCheckHistory(serverId, limit = 30) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const rows = await dbAll(
    'SELECT * FROM server_checks WHERE server_id = ? ORDER BY id DESC LIMIT ?',
    [serverId, safeLimit],
  );
  return rows.map((row) => ({
    id: Number(row.id),
    checkedAt: row.checked_at,
    ok: Boolean(row.ok),
    healthStatus: row.health_status,
    httpStatus: Number(row.http_status || 0),
    latencyMs: Number(row.latency_ms || 0),
    error: row.error || '',
    summary: parseJson(row.summary_json, {}),
  }));
}

export async function logAdminEvent(actor, action, serverId, detail = {}) {
  try {
    await dbRun(
      `INSERT INTO admin_events (actor_hostaka_id, actor_username, action, server_id, detail_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        String(actor?.id || ''),
        String(actor?.username || ''),
        String(action || ''),
        String(serverId || ''),
        JSON.stringify(detail || {}),
        nowIso(),
      ],
    );
  } catch (error) {
    console.error('[admin-event] failed:', error?.message || error);
  }
}

export async function listAdminEvents(limit = 40) {
  const safeLimit = Math.min(Math.max(Number(limit) || 40, 1), 100);
  const rows = await dbAll('SELECT * FROM admin_events ORDER BY id DESC LIMIT ?', [safeLimit]);
  return rows.map((row) => ({
    id: Number(row.id),
    actorHostakaId: row.actor_hostaka_id,
    actorUsername: row.actor_username,
    action: row.action,
    serverId: row.server_id,
    detail: parseJson(row.detail_json, {}),
    createdAt: row.created_at,
  }));
}

export async function getRegistryStats() {
  const rows = await dbAll('SELECT published, admin_status, health_status, health_ok FROM servers');
  const stats = {
    total: rows.length,
    published: 0,
    hidden: 0,
    online: 0,
    offline: 0,
    maintenance: 0,
    unknown: 0,
    disabled: 0,
  };
  for (const row of rows) {
    const published = Boolean(row.published) && row.admin_status !== 'disabled';
    if (published) stats.published += 1;
    else stats.hidden += 1;
    if (row.admin_status === 'disabled') {
      stats.disabled += 1;
      continue;
    }
    if (row.admin_status === 'maintenance' || row.health_status === 'maintenance') {
      stats.maintenance += 1;
    } else if (row.health_status === 'online' && row.health_ok) stats.online += 1;
    else if (row.health_status === 'offline') stats.offline += 1;
    else stats.unknown += 1;
  }
  return stats;
}
