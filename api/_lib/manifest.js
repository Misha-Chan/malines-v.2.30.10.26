/**
 * Malines world/server manifest contract (specVersion 1.x).
 *
 * The website reads manifest.json from each world's GitHub repository, checks
 * its shape, and extracts the connection endpoints, modules and assets that
 * the app needs for the consent/download step.
 */

const SLUG_RE = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const SHA256_RE = /^[a-f0-9]{64}$/i;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const MAX_LIST = 500;

function text(value, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function safeRelativePath(value) {
  const path = text(value, 300);
  if (!path) return '';
  if (path.startsWith('/') || path.includes('\\') || path.includes('..')) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return '';
  return path;
}

function nonNegativeInt(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return null;
  return Math.floor(number);
}

function parseEndpointUrl(value, allowedProtocols) {
  const raw = text(value, 500);
  if (!raw) return { value: '', error: '' };
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { value: raw, error: 'رابط غير صالح' };
  }
  if (!allowedProtocols.includes(url.protocol)) {
    return { value: '', error: `البروتوكول ${url.protocol} غير مسموح` };
  }
  return { value: raw, error: '' };
}

export function deriveHealthUrl(connection) {
  const health = text(connection?.health, 500);
  if (health) return health;
  const api = text(connection?.api, 500);
  if (!api) return '';
  try {
    const url = new URL(api);
    const basePath = url.pathname.replace(/\/+$/, '');
    url.pathname = `${basePath}/health`;
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return '';
  }
}

function normalizeModules(raw, errors, warnings) {
  const modules = [];
  if (raw === undefined || raw === null) return modules;
  if (!Array.isArray(raw)) {
    errors.push('modules يجب أن تكون مصفوفة');
    return modules;
  }
  if (raw.length > MAX_LIST) {
    errors.push('modules يتجاوز الحد المسموح');
    return modules;
  }
  const seen = new Set();
  raw.forEach((item, index) => {
    const label = `modules[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${label} يجب أن يكون كائناً`);
      return;
    }
    const id = text(item.id, 64);
    if (!SLUG_RE.test(id)) errors.push(`${label}.id مطلوب (أحرف لاتينية صغيرة/أرقام/._-)`);
    const path = safeRelativePath(item.path);
    if (!path) errors.push(`${label}.path مطلوب ويجب أن يكون مساراً نسبياً آمناً`);
    const size = nonNegativeInt(item.size);
    if (size === null) errors.push(`${label}.size مطلوب (بايت)`);
    const sha256 = text(item.sha256, 64).toLowerCase();
    if (!SHA256_RE.test(sha256)) errors.push(`${label}.sha256 مطلوب (64 حرف hex)`);
    if (path && seen.has(path)) errors.push(`${label}.path مكرر: ${path}`);
    if (path) seen.add(path);
    modules.push({
      id: id || `module-${index + 1}`,
      name: text(item.name, 80) || id || `Module ${index + 1}`,
      description: text(item.description, 240),
      required: item.required !== false,
      version: text(item.version, 32),
      path,
      size: size === null ? 0 : size,
      sha256,
    });
  });
  return modules;
}

function normalizeAssets(raw, errors) {
  const assets = [];
  if (raw === undefined || raw === null) return assets;
  if (!Array.isArray(raw)) {
    errors.push('assets يجب أن تكون مصفوفة');
    return assets;
  }
  if (raw.length > MAX_LIST) {
    errors.push('assets يتجاوز الحد المسموح');
    return assets;
  }
  const seen = new Set();
  raw.forEach((item, index) => {
    const label = `assets[${index}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`${label} يجب أن يكون كائناً`);
      return;
    }
    const path = safeRelativePath(item.path);
    if (!path) errors.push(`${label}.path مطلوب ويجب أن يكون مساراً نسبياً آمناً`);
    const size = nonNegativeInt(item.size);
    if (size === null) errors.push(`${label}.size مطلوب (بايت)`);
    const sha256 = text(item.sha256, 64).toLowerCase();
    if (!SHA256_RE.test(sha256)) errors.push(`${label}.sha256 مطلوب (64 حرف hex)`);
    if (path && seen.has(path)) errors.push(`${label}.path مكرر: ${path}`);
    if (path) seen.add(path);
    assets.push({
      path,
      size: size === null ? 0 : size,
      sha256,
    });
  });
  return assets;
}

export function validateManifest(raw) {
  const errors = [];
  const warnings = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      errors: ['manifest.json يجب أن يكون كائن JSON'],
      warnings,
      manifest: null,
    };
  }

  const specVersion = text(raw.specVersion, 16);
  if (!specVersion) errors.push('specVersion مطلوب');
  else if (!specVersion.startsWith('1.')) warnings.push(`specVersion ${specVersion} غير مختبر مع هذه النسخة من الموقع`);

  const id = text(raw.id, 64);
  if (!SLUG_RE.test(id)) errors.push('id مطلوب (أحرف لاتينية صغيرة/أرقام/._-، 2–64 حرفاً)');

  const name = text(raw.name, 80);
  if (name.length < 2) errors.push('name مطلوب (حرفان على الأقل)');

  const version = text(raw.version, 32);
  if (!version) errors.push('version مطلوب');
  else if (!SEMVER_RE.test(version)) warnings.push('version ليس بصيغة semver القياسية (x.y.z)');

  let core = { raw: raw.core ?? null, minVersion: '', maxVersion: '', specVersion: '' };
  if (typeof raw.core === 'string') {
    core.minVersion = text(raw.core, 32);
  } else if (raw.core && typeof raw.core === 'object' && !Array.isArray(raw.core)) {
    core.minVersion = text(raw.core.minVersion || raw.core.version, 32);
    core.maxVersion = text(raw.core.maxVersion, 32);
    core.specVersion = text(raw.core.specVersion, 16);
  }
  if (!core.minVersion) errors.push('core.minVersion مطلوب (توافق النواة)');

  const connRaw =
    raw.connection && typeof raw.connection === 'object' && !Array.isArray(raw.connection)
      ? raw.connection
      : {};
  const apiCheck = parseEndpointUrl(connRaw.api, ['https:', 'http:']);
  const wsCheck = parseEndpointUrl(connRaw.ws, ['wss:', 'ws:']);
  const healthCheck = parseEndpointUrl(connRaw.health, ['https:', 'http:']);
  if (apiCheck.error) errors.push(`connection.api: ${apiCheck.error}`);
  if (wsCheck.error) errors.push(`connection.ws: ${wsCheck.error}`);
  if (healthCheck.error) errors.push(`connection.health: ${healthCheck.error}`);
  if (!apiCheck.value && !wsCheck.value) errors.push('connection.api أو connection.ws مطلوب');
  if (apiCheck.value.startsWith('http://')) warnings.push('connection.api يستخدم http غير المشفّر');
  if (wsCheck.value.startsWith('ws://')) warnings.push('connection.ws يستخدم ws غير المشفّر');
  if (healthCheck.value.startsWith('http://')) warnings.push('connection.health يستخدم http غير المشفّر');

  const connection = {
    api: apiCheck.value,
    ws: wsCheck.value,
    health: healthCheck.value,
  };
  const healthUrl = deriveHealthUrl(connection);
  if (!healthUrl) warnings.push('لا يوجد health endpoint واضح لفحص حالة السيرفر');

  const modules = normalizeModules(raw.modules, errors, warnings);
  const assets = normalizeAssets(raw.assets, errors);
  if (!modules.some((module) => module.required)) {
    warnings.push('لا توجد وحدة required في modules؛ قد لا تظهر شاشة الموافقة على التحميل');
  }

  const scenario =
    raw.scenario && typeof raw.scenario === 'object' && !Array.isArray(raw.scenario)
      ? raw.scenario
      : raw.scenario === undefined
        ? {}
        : (errors.push('scenario يجب أن يكون كائناً'), {});
  const serverDefaults =
    raw.serverDefaults && typeof raw.serverDefaults === 'object' && !Array.isArray(raw.serverDefaults)
      ? raw.serverDefaults
      : raw.serverDefaults === undefined
        ? {}
        : (errors.push('serverDefaults يجب أن يكون كائناً'), {});

  if (!text(raw.description, 600)) warnings.push('description مفقود');
  if (!text(raw.author, 120)) warnings.push('author مفقود');
  if (!text(raw.license, 60)) warnings.push('license مفقود');

  const manifest = {
    specVersion,
    id,
    name,
    description: text(raw.description, 600),
    author: text(raw.author, 120),
    license: text(raw.license, 60),
    version,
    core,
    connection,
    healthUrl,
    scenario,
    serverDefaults,
    modules,
    assets,
    totalModuleSize: modules.reduce((sum, item) => sum + (item.size || 0), 0),
    requiredModuleSize: modules
      .filter((item) => item.required)
      .reduce((sum, item) => sum + (item.size || 0), 0),
    totalAssetSize: assets.reduce((sum, item) => sum + (item.size || 0), 0),
  };

  return { ok: errors.length === 0, errors, warnings, manifest };
}

export function parseGitHubUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  let candidate = raw;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://github.com/${candidate.replace(/^github\.com\//i, '')}`;
  }
  let url;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') return null;
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/i, '');
  const nameRe = /^[A-Za-z0-9_.-]+$/;
  if (!nameRe.test(owner) || !nameRe.test(repo)) return null;
  return {
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    url: `https://github.com/${owner}/${repo}`,
  };
}

export function isPrivateHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  if (host === 'metadata.google.internal') return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split('.').map(Number);
    if (parts.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (host.includes(':')) {
    if (host === '::1' || host === '::') return true;
    if (/^(fc|fd|fe80|ff)/i.test(host)) return true;
    if (/^::ffff:/i.test(host)) return true;
  }
  return false;
}

export function assertSafeHttpUrl(input, { allowHttp = false, allowPrivate = false } = {}) {
  let url;
  try {
    url = new URL(String(input || ''));
  } catch {
    throw new Error('رابط غير صالح');
  }
  const protocolOk = url.protocol === 'https:' || (allowHttp && url.protocol === 'http:');
  if (!protocolOk) throw new Error('يجب أن يكون الرابط https');
  if (!allowPrivate && isPrivateHost(url.hostname)) throw new Error('عنوان السيرفر غير مسموح');
  return url;
}
