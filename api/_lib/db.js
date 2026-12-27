/**
 * Site registry database (Turso / libSQL).
 *
 * Malines only stores its own registry data here: published servers, admin
 * audit events, and health-check history. User accounts and passwords stay in
 * Hostaka's database.
 */
import { createClient } from '@libsql/client';

let client = null;
let schemaPromise = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS servers (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner_hostaka_id TEXT NOT NULL DEFAULT '',
  owner_username TEXT NOT NULL DEFAULT '',
  owner_display_name TEXT NOT NULL DEFAULT '',
  owner_avatar TEXT NOT NULL DEFAULT '',
  github_url TEXT NOT NULL,
  github_owner TEXT NOT NULL DEFAULT '',
  github_repo TEXT NOT NULL DEFAULT '',
  github_branch TEXT NOT NULL DEFAULT '',
  manifest_url TEXT NOT NULL DEFAULT '',
  manifest_json TEXT NOT NULL DEFAULT '',
  manifest_sha256 TEXT NOT NULL DEFAULT '',
  world_id TEXT NOT NULL DEFAULT '',
  world_name TEXT NOT NULL DEFAULT '',
  world_version TEXT NOT NULL DEFAULT '',
  spec_version TEXT NOT NULL DEFAULT '',
  core_min_version TEXT NOT NULL DEFAULT '',
  connection_json TEXT NOT NULL DEFAULT '{}',
  modules_json TEXT NOT NULL DEFAULT '[]',
  assets_json TEXT NOT NULL DEFAULT '[]',
  scenario_json TEXT NOT NULL DEFAULT '{}',
  server_defaults_json TEXT NOT NULL DEFAULT '{}',
  release_tag TEXT NOT NULL DEFAULT '',
  release_url TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  published INTEGER NOT NULL DEFAULT 0,
  admin_status TEXT NOT NULL DEFAULT 'active',
  health_status TEXT NOT NULL DEFAULT 'unknown',
  health_ok INTEGER NOT NULL DEFAULT 0,
  last_checked_at TEXT NOT NULL DEFAULT '',
  last_online_at TEXT NOT NULL DEFAULT '',
  last_check_error TEXT NOT NULL DEFAULT '',
  last_check_ms INTEGER NOT NULL DEFAULT 0,
  remote_version TEXT NOT NULL DEFAULT '',
  remote_world_version TEXT NOT NULL DEFAULT '',
  sections_json TEXT NOT NULL DEFAULT '[]',
  players_online INTEGER NOT NULL DEFAULT 0,
  players_max INTEGER NOT NULL DEFAULT 0,
  verified_at TEXT NOT NULL DEFAULT '',
  verification_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS server_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  ok INTEGER NOT NULL DEFAULT 0,
  health_status TEXT NOT NULL DEFAULT 'offline',
  http_status INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT '',
  summary_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_server_checks_server
  ON server_checks (server_id, id DESC);

CREATE TABLE IF NOT EXISTS admin_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_hostaka_id TEXT NOT NULL DEFAULT '',
  actor_username TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  server_id TEXT NOT NULL DEFAULT '',
  detail_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
`;

function getClient() {
  if (client) return client;
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    const error = new Error('قاعدة بيانات الموقع غير مهيأة (TURSO_DATABASE_URL)');
    error.statusCode = 503;
    error.expose = true;
    throw error;
  }
  client = createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  });
  return client;
}

function rowsToObjects(result) {
  const columns = result.columns || [];
  return result.rows.map((row) =>
    Object.fromEntries(columns.map((column, index) => [column, row[index]])),
  );
}

export async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const db = getClient();
      await db.executeMultiple(SCHEMA);
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

export async function dbAll(sql, args = []) {
  const db = getClient();
  await ensureSchema();
  const result = await db.execute({ sql, args });
  return rowsToObjects(result);
}

export async function dbGet(sql, args = []) {
  const rows = await dbAll(sql, args);
  return rows[0] || null;
}

export async function dbRun(sql, args = []) {
  const db = getClient();
  await ensureSchema();
  return db.execute({ sql, args });
}
