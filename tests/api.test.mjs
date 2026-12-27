import test from 'node:test';
import assert from 'node:assert/strict';
import { unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const dbFile = join(tmpdir(), `malines-test-${randomBytes(6).toString('hex')}.db`);
process.env.TURSO_DATABASE_URL = `file:${dbFile}`;
process.env.TURSO_AUTH_TOKEN = '';
process.env.HOSTAKA_API_BASE = 'https://hostaka.fun';
delete process.env.CRON_SECRET;
delete process.env.ALLOW_INSECURE_HEALTH;
delete process.env.ALLOW_PRIVATE_HEALTH;

const { validateManifest } = await import('../api/_lib/manifest.js');
const { isAdminUser } = await import('../api/_lib/auth.js');
const { probeHealth } = await import('../api/_lib/health.js');
const servers = await import('../api/_lib/servers.js');
const { requestJson } = await import('../src/site/api.js');
const hostakaProxy = await import('../api/hostaka/[...path].js');
const adminRouter = await import('../api/admin/[...path].js');
const cronHandler = await import('../api/cron/check-servers.js');

const SHA = 'b'.repeat(64);

function makeManifest() {
  return {
    specVersion: '1.0',
    id: 'test-world',
    name: 'عالم الاختبار',
    description: 'وصف عالم الاختبار',
    author: 'Tester',
    license: 'MIT',
    version: '1.0.0',
    core: { minVersion: '0.1.0' },
    connection: {
      api: 'https://world.example.com/api',
      ws: 'wss://world.example.com/ws',
    },
    modules: [
      { id: 'core', name: 'النواة', required: true, version: '1.0.0', path: 'modules/core.zip', size: 1000, sha256: SHA },
    ],
    assets: [{ path: 'assets/pack.bin', size: 500, sha256: SHA }],
  };
}

function makeReport(manifest = makeManifest()) {
  const validation = validateManifest(manifest);
  const raw = JSON.stringify(manifest);
  return {
    ok: validation.ok,
    errors: validation.errors,
    warnings: validation.warnings,
    repo: {
      owner: 'acme',
      repo: 'test-world',
      fullName: 'acme/test-world',
      url: 'https://github.com/acme/test-world',
      description: 'repo desc',
      defaultBranch: 'main',
      archived: false,
      stars: 3,
      pushedAt: '2026-01-01T00:00:00.000Z',
    },
    manifest: validation.manifest,
    manifestUrl: 'https://raw.githubusercontent.com/acme/test-world/main/manifest.json',
    manifestRaw: raw,
    manifestSha256: 'c'.repeat(64),
    release: { tag: 'v1.0.0', name: 'First', url: 'https://github.com/acme/test-world/releases/tag/v1.0.0', publishedAt: '' },
  };
}

const owner = { id: '42', username: 'owner1', displayName: 'Owner One', avatar: '' };
const actor = { id: '7', username: 'admin1' };

function mockResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    headersSent: false,
    writableEnded: false,
    setHeader(name, value) {
      this.headers[String(name).toLowerCase()] = value;
    },
    end(chunk = '') {
      this.body += chunk;
      this.writableEnded = true;
    },
    json() {
      return JSON.parse(this.body);
    },
  };
}

test('admin authorization uses Hostaka role and env allowlist', () => {
  delete process.env.MALINES_ADMIN_IDS;
  assert.equal(isAdminUser({ id: '1', role: 'admin' }), true);
  assert.equal(isAdminUser({ id: '1', role: 'user' }), false);
  assert.equal(isAdminUser(null), false);
  process.env.MALINES_ADMIN_IDS = '5, 9';
  assert.equal(isAdminUser({ id: '9', role: 'user' }), true);
  assert.equal(isAdminUser({ id: '10', role: 'user' }), false);
  delete process.env.MALINES_ADMIN_IDS;
});

test('registry CRUD, publication, health checks and history', async () => {
  const row = await servers.createServer({
    input: { name: 'سيرفر الاختبار', tags: 'عربي, حروب, عربي', published: false, adminStatus: 'active' },
    report: makeReport(),
    owner,
    actor,
  });
  assert.ok(row.id.startsWith('srv_'));
  assert.equal(row.published, 0);
  assert.equal(row.owner_username, 'owner1');
  assert.equal(row.world_version, '1.0.0');

  const adminView = servers.toAdminServer(row);
  assert.equal(adminView.manifest.id, 'test-world');
  assert.equal(adminView.tags.length, 2);
  assert.equal(adminView.status, 'unknown');

  assert.equal((await servers.listPublicServers()).length, 0);

  const published = await servers.updateServerRow(row, {
    input: { published: true, tags: ['a', 'b'] },
    actor,
  });
  assert.equal(published.published, 1);
  const publicList = await servers.listPublicServers();
  assert.equal(publicList.length, 1);
  assert.equal(publicList[0].connection.api, 'https://world.example.com/api');
  assert.equal(publicList[0].modules[0].id, 'core');
  assert.equal(publicList[0].owner.username, 'owner1');

  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async (url) => {
    fetchCalls += 1;
    assert.equal(String(url), 'https://world.example.com/api/health');
    return new Response(
      JSON.stringify({
        ok: true,
        version: '1.4.0',
        world: { version: '1.0.0' },
        players: { online: 3, max: 20 },
        sections: [{ id: 'army', name: 'الجيش', enabled: true, version: '1.0' }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  try {
    const checked = await servers.runCheckForServer(published);
    assert.equal(fetchCalls, 1);
    assert.equal(checked.result.ok, true);
    assert.equal(checked.server.health_status, 'online');
    assert.equal(checked.server.players_online, 3);
    assert.equal(checked.server.remote_version, '1.4.0');
    const sections = JSON.parse(checked.server.sections_json);
    assert.equal(sections[0].id, 'army');

    const publicAfter = await servers.listPublicServers();
    assert.equal(publicAfter[0].status, 'online');
    assert.equal(publicAfter[0].health.playersOnline, 3);
    assert.equal(publicAfter[0].health.sections[0].name, 'الجيش');

    const history = await servers.listCheckHistory(row.id, 10);
    assert.equal(history.length, 1);
    assert.equal(history[0].ok, true);
    assert.equal(history[0].summary.playersOnline, 3);

    // Private / non-https health URLs must be rejected without any fetch.
    const before = fetchCalls;
    const blocked = await probeHealth({
      connection_json: JSON.stringify({ health: 'https://127.0.0.1/health' }),
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.healthStatus, 'offline');
    assert.match(blocked.error, /غير مسموح/);
    assert.equal(fetchCalls, before);

    const insecure = await probeHealth({
      connection_json: JSON.stringify({ health: 'http://world.example.com/health' }),
    });
    assert.equal(insecure.ok, false);
    assert.match(insecure.error, /https/);
    assert.equal(fetchCalls, before);
  } finally {
    globalThis.fetch = originalFetch;
  }

  // Manifest update with a changed repo URL resets health state.
  const updatedReport = makeReport({ ...makeManifest(), version: '1.1.0' });
  updatedReport.repo = { ...updatedReport.repo, repo: 'test-world-2', fullName: 'acme/test-world-2', url: 'https://github.com/acme/test-world-2' };
  updatedReport.manifestSha256 = 'd'.repeat(64);
  const updated = await servers.updateServerRow(await servers.getServerRow(row.id), {
    report: updatedReport,
    actor,
  });
  assert.equal(updated.world_version, '1.1.0');
  assert.equal(updated.health_status, 'unknown');
  assert.equal(updated.health_ok, 0);

  const events = await servers.listAdminEvents(20);
  assert.ok(events.length >= 3);
  assert.ok(events.some((event) => event.action === 'server.create'));

  const stats = await servers.getRegistryStats();
  assert.equal(stats.total, 1);
  assert.equal(stats.published, 1);
  assert.equal(stats.unknown, 1);

  await servers.deleteServerRow(updated, actor);
  assert.equal(await servers.getServerRow(row.id), null);
  assert.equal((await servers.listCheckHistory(row.id, 10)).length, 0);
});

test('normalizeTags and normalizeAdminStatus are defensive', () => {
  assert.deepEqual(servers.normalizeTags('a, A, b, c'), ['a', 'b', 'c']);
  assert.deepEqual(servers.normalizeTags(Array.from({ length: 20 }, (_, i) => `t${i}`)).length, 8);
  assert.equal(servers.normalizeAdminStatus('maintenance'), 'maintenance');
  assert.equal(servers.normalizeAdminStatus('nonsense'), 'active');
});

test('Hostaka proxy allows only the auth allowlist', async () => {
  const originalFetch = globalThis.fetch;
  let captured = null;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify({ success: true, token: 'tok_123' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    const req = {
      url: '/api/hostaka/api/login',
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer x' },
      body: JSON.stringify({ email: 'a@b.co', password: 'secret' }),
    };
    const res = mockResponse();
    await hostakaProxy.default(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().token, 'tok_123');
    assert.equal(captured.url, 'https://hostaka.fun/api/login');
    assert.equal(captured.options.method, 'POST');
    assert.equal(captured.options.headers.Authorization, 'Bearer x');
    assert.equal(captured.options.body, req.body);

    const blockedReq = { url: '/api/hostaka/api/profile/someone', method: 'GET', headers: {} };
    const blockedRes = mockResponse();
    await hostakaProxy.default(blockedReq, blockedRes);
    assert.equal(blockedRes.statusCode, 404);

    const wrongMethod = { url: '/api/hostaka/api/login', method: 'GET', headers: {} };
    const wrongRes = mockResponse();
    await hostakaProxy.default(wrongMethod, wrongRes);
    assert.equal(wrongRes.statusCode, 405);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('runStaleChecks refreshes stale published servers', async () => {
  const row = await servers.createServer({
    input: { name: 'سيرفر قديم', published: true, adminStatus: 'active' },
    report: makeReport(),
    owner,
    actor,
  });
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    return new Response(
      JSON.stringify({ ok: true, version: '2.0.0', players: { online: 5, max: 10 } }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  try {
    const results = await servers.runStaleChecks({ maxCount: 2, staleMinutes: 10, timeoutMs: 1000 });
    assert.equal(fetchCalls, 1);
    assert.equal(results.length, 1);
    assert.equal(results[0].ok, true);
    assert.equal(results[0].status, 'online');
    const updated = await servers.getServerRow(row.id);
    assert.equal(updated.health_status, 'online');
    assert.equal(updated.players_online, 5);

    // Freshly checked servers are not probed again.
    const second = await servers.runStaleChecks({ maxCount: 2, staleMinutes: 10, timeoutMs: 1000 });
    assert.equal(second.length, 0);
    assert.equal(fetchCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    await servers.deleteServerRow(await servers.getServerRow(row.id), actor);
  }
});

test('Vercel config rewrites nested API paths and stays under Hobby function limit', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const root = fileURLToPath(new URL('..', import.meta.url));
  const config = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));
  const rewrites = config.rewrites || [];
  assert.ok(
    rewrites.some(
      (item) => item.source === '/api/hostaka/:path*' && item.destination === '/api/hostaka/[...path]',
    ),
  );
  assert.ok(
    rewrites.some(
      (item) => item.source === '/api/admin/:path*' && item.destination === '/api/admin/[...path]',
    ),
  );

  const entries = await readdir(join(root, 'api'), { recursive: true });
  const functions = entries.filter(
    (entry) => entry.endsWith('.js') && !entry.split(/[\\/]/).some((part) => part.startsWith('_')),
  );
  assert.ok(functions.length <= 12, `too many Vercel functions: ${functions.length}`);
});

test('requestJson formats object-shaped API errors as readable text', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: { code: '404', message: 'The page could not be found' } }), {
      status: 404,
      headers: { 'content-type': 'application/json' },
    });
  try {
    await assert.rejects(
      () => requestJson('/api/hostaka/api/login', { method: 'POST', auth: false, body: {} }),
      (error) => error.message === 'The page could not be found',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('admin catch-all router maps routes and enforces auth', async () => {
  const cases = [
    { url: '/api/admin/events', method: 'GET', status: 401 },
    { url: '/api/admin/events', method: 'POST', status: 405 },
    { url: '/api/admin/lookup-owner?username=x', method: 'GET', status: 401 },
    { url: '/api/admin/servers', method: 'GET', status: 401 },
    { url: '/api/admin/servers/srv_1', method: 'GET', status: 401 },
    { url: '/api/admin/servers/srv_1/check', method: 'POST', status: 401 },
    { url: '/api/admin/servers/srv_1/checks', method: 'GET', status: 401 },
    { url: '/api/admin/servers/srv_1/verify', method: 'POST', status: 401 },
    { url: '/api/admin/does-not-exist', method: 'GET', status: 404 },
    { url: '/api/admin/servers/srv_1/nope', method: 'GET', status: 404 },
  ];
  for (const item of cases) {
    const res = mockResponse();
    await adminRouter.default({ url: item.url, method: item.method, headers: {}, query: {} }, res);
    assert.equal(res.statusCode, item.status, `${item.method} ${item.url}`);
  }
});

test('cron endpoint requires the configured secret', async () => {
  process.env.CRON_SECRET = 'top-secret';
  try {
    const deniedRes = mockResponse();
    await cronHandler.default(
      { url: '/api/cron/check-servers', method: 'GET', headers: {} },
      deniedRes,
    );
    assert.equal(deniedRes.statusCode, 401);

    const allowedRes = mockResponse();
    await cronHandler.default(
      {
        url: '/api/cron/check-servers',
        method: 'GET',
        headers: { authorization: 'Bearer top-secret' },
      },
      allowedRes,
    );
    assert.equal(allowedRes.statusCode, 200);
    assert.equal(allowedRes.json().ok, true);
    assert.equal(allowedRes.json().checked, 0);
  } finally {
    delete process.env.CRON_SECRET;
  }
});

test.after(() => {
  try {
    unlinkSync(dbFile);
  } catch {
    /* ignore */
  }
});
