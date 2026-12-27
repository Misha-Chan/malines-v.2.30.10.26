import test from 'node:test';
import assert from 'node:assert/strict';

import {
  assertSafeHttpUrl,
  deriveHealthUrl,
  isPrivateHost,
  parseGitHubUrl,
  validateManifest,
} from '../api/_lib/manifest.js';

const SHA = 'a'.repeat(64);

function validManifest(overrides = {}) {
  return {
    specVersion: '1.0',
    id: 'al-andalus',
    name: 'الأندلس',
    description: 'عالم حروب استراتيجية',
    author: 'Malines',
    license: 'MIT',
    version: '1.2.0',
    core: { minVersion: '0.1.0' },
    connection: {
      api: 'https://world.example.com/api',
      ws: 'wss://world.example.com/ws',
    },
    scenario: { startYear: 1492 },
    modules: [
      { id: 'core-map', name: 'الخريطة', required: true, version: '1.0.0', path: 'modules/map.zip', size: 1024, sha256: SHA },
      { id: 'army-ui', name: 'واجهة الجيش', required: false, version: '0.4.0', path: 'modules/army.zip', size: 512, sha256: SHA },
    ],
    assets: [{ path: 'assets/terrain.pack', size: 2048, sha256: SHA }],
    serverDefaults: { maxPlayers: 32 },
    ...overrides,
  };
}

test('validateManifest accepts a valid manifest and extracts fields', () => {
  const result = validateManifest(validManifest());
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.deepEqual(result.errors, []);
  assert.equal(result.manifest.id, 'al-andalus');
  assert.equal(result.manifest.connection.api, 'https://world.example.com/api');
  assert.equal(result.manifest.healthUrl, 'https://world.example.com/api/health');
  assert.equal(result.manifest.totalModuleSize, 1536);
  assert.equal(result.manifest.requiredModuleSize, 1024);
  assert.equal(result.manifest.totalAssetSize, 2048);
  assert.equal(result.manifest.modules[1].required, false);
});

test('validateManifest reports missing and unsafe fields', () => {
  const result = validateManifest(
    validManifest({
      id: 'Bad Id!',
      name: 'x',
      core: {},
      connection: { api: 'ftp://example.com', ws: 'javascript:alert(1)' },
      modules: [{ id: 'm1', path: '../escape.zip', size: -1, sha256: 'xyz' }],
      assets: [{ path: '/abs/path', size: 1, sha256: SHA }],
    }),
  );
  assert.equal(result.ok, false);
  const joined = result.errors.join('\n');
  assert.match(joined, /id/);
  assert.match(joined, /name/);
  assert.match(joined, /core\.minVersion/);
  assert.match(joined, /connection\.api/);
  assert.match(joined, /connection\.ws/);
  assert.match(joined, /connection\.api أو connection\.ws/);
  assert.match(joined, /modules\[0\]\.path/);
  assert.match(joined, /modules\[0\]\.size/);
  assert.match(joined, /modules\[0\]\.sha256/);
  assert.match(joined, /assets\[0\]\.path/);
});

test('validateManifest warns on insecure endpoints and missing metadata', () => {
  const result = validateManifest(
    validManifest({
      description: '',
      author: '',
      license: '',
      version: 'v1',
      specVersion: '2.0',
      connection: { api: 'http://world.example.com/api', ws: 'ws://world.example.com/ws' },
    }),
  );
  assert.equal(result.ok, true);
  assert.ok(result.warnings.some((item) => item.includes('http')));
  assert.ok(result.warnings.some((item) => item.includes('ws')));
  assert.ok(result.warnings.some((item) => item.includes('description')));
  assert.ok(result.warnings.some((item) => item.includes('author')));
  assert.ok(result.warnings.some((item) => item.includes('license')));
  assert.ok(result.warnings.some((item) => item.includes('specVersion')));
  assert.ok(result.warnings.some((item) => item.includes('semver')));
});

test('deriveHealthUrl handles explicit health and api fallback', () => {
  assert.equal(deriveHealthUrl({ health: 'https://a.example/healthz' }), 'https://a.example/healthz');
  assert.equal(deriveHealthUrl({ api: 'https://a.example/api/' }), 'https://a.example/api/health');
  assert.equal(deriveHealthUrl({ api: 'https://a.example' }), 'https://a.example/health');
  assert.equal(deriveHealthUrl({ api: 'not-a-url' }), '');
  assert.equal(deriveHealthUrl({}), '');
});

test('parseGitHubUrl accepts common GitHub forms only', () => {
  assert.deepEqual(parseGitHubUrl('https://github.com/Owner/World'), {
    owner: 'Owner',
    repo: 'World',
    fullName: 'Owner/World',
    url: 'https://github.com/Owner/World',
  });
  assert.equal(parseGitHubUrl('owner/repo.git').repo, 'repo');
  assert.equal(parseGitHubUrl('github.com/owner/repo/tree/main').fullName, 'owner/repo');
  assert.equal(parseGitHubUrl('https://gitlab.com/owner/repo'), null);
  assert.equal(parseGitHubUrl('https://github.com/only-owner'), null);
  assert.equal(parseGitHubUrl('https://github.com/owner/bad repo'), null);
  assert.equal(parseGitHubUrl(''), null);
});

test('SSRF guards reject private hosts and insecure protocols', () => {
  for (const host of ['localhost', '127.0.0.1', '10.0.0.1', '172.16.5.4', '192.168.1.2', '169.254.169.254', '[::1]', 'foo.internal', 'service.local']) {
    assert.equal(isPrivateHost(host), true, host);
  }
  assert.equal(isPrivateHost('world.example.com'), false);

  assert.doesNotThrow(() => assertSafeHttpUrl('https://world.example.com/health'));
  assert.throws(() => assertSafeHttpUrl('http://world.example.com/health'), /https/);
  assert.doesNotThrow(() =>
    assertSafeHttpUrl('http://world.example.com/health', { allowHttp: true }),
  );
  assert.throws(() => assertSafeHttpUrl('https://127.0.0.1/health'), /غير مسموح/);
  assert.doesNotThrow(() =>
    assertSafeHttpUrl('http://127.0.0.1:4000/api/health', { allowHttp: true, allowPrivate: true }),
  );
  assert.throws(() => assertSafeHttpUrl('file:///etc/passwd'), /https/);
});
