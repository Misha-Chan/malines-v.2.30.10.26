/**
 * GitHub world repository inspector.
 *
 * Reads manifest.json from a public GitHub repository (default branch) and
 * validates it against the Malines manifest contract.
 */
import { createHash } from 'node:crypto';
import { parseGitHubUrl, validateManifest } from './manifest.js';

const GITHUB_API = 'https://api.github.com';

async function fetchWithTimeout(url, { headers = {}, timeoutMs = 10000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'MalinesRegistry/1.0',
        ...headers,
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function githubHeaders() {
  const headers = { 'X-GitHub-Api-Version': '2022-11-28' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return headers;
}

function failure(message, extra = {}) {
  return {
    ok: false,
    errors: [message],
    warnings: [],
    repo: null,
    manifest: null,
    manifestUrl: '',
    manifestRaw: '',
    manifestSha256: '',
    release: null,
    ...extra,
  };
}

export async function inspectRepo(githubInput) {
  const parsed = parseGitHubUrl(githubInput);
  if (!parsed) {
    return failure('رابط GitHub غير صالح (الصيغة: https://github.com/owner/repo)');
  }

  let repoData;
  try {
    const response = await fetchWithTimeout(`${GITHUB_API}/repos/${parsed.owner}/${parsed.repo}`, {
      headers: githubHeaders(),
    });
    if (response.status === 404) return failure('المستودع غير موجود أو غير عام');
    if (response.status === 403 || response.status === 429) {
      return failure('تم تجاوز حد GitHub API. أضف GITHUB_TOKEN في إعدادات الموقع أو أعد المحاولة لاحقاً');
    }
    if (!response.ok) return failure(`فشل قراءة المستودع من GitHub (HTTP ${response.status})`);
    repoData = await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') return failure('انتهت مهلة الاتصال بـ GitHub');
    return failure('تعذّر الاتصال بـ GitHub');
  }

  const branch = String(repoData.default_branch || 'main');
  const manifestUrl = `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${encodeURIComponent(branch)}/manifest.json`;
  let manifestRaw = '';
  let manifestJson = null;

  try {
    const response = await fetch(manifestUrl, {
      headers: { 'User-Agent': 'MalinesRegistry/1.0' },
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 404) {
      return failure('لم يتم العثور على manifest.json في جذر المستودع', {
        repo: repoInfo(parsed, repoData, branch),
        manifestUrl,
      });
    }
    if (!response.ok) {
      return failure(`فشل تحميل manifest.json (HTTP ${response.status})`, {
        repo: repoInfo(parsed, repoData, branch),
        manifestUrl,
      });
    }
    manifestRaw = await response.text();
  } catch (error) {
    const message = error?.name === 'TimeoutError' || error?.name === 'AbortError'
      ? 'انتهت مهلة تحميل manifest.json'
      : 'تعذّر تحميل manifest.json';
    return failure(message, { repo: repoInfo(parsed, repoData, branch), manifestUrl });
  }

  try {
    manifestJson = JSON.parse(manifestRaw);
  } catch {
    return failure('manifest.json ليس JSON صالحاً', {
      repo: repoInfo(parsed, repoData, branch),
      manifestUrl,
      manifestRaw,
    });
  }

  const validation = validateManifest(manifestJson);
  const manifestSha256 = createHash('sha256').update(manifestRaw, 'utf8').digest('hex');
  const release = await fetchLatestRelease(parsed);

  return {
    ok: validation.ok,
    errors: validation.errors,
    warnings: validation.warnings,
    repo: repoInfo(parsed, repoData, branch),
    manifest: validation.manifest,
    manifestUrl,
    manifestRaw,
    manifestSha256,
    release,
  };
}

function repoInfo(parsed, repoData, branch) {
  return {
    owner: parsed.owner,
    repo: parsed.repo,
    fullName: parsed.fullName,
    url: parsed.url,
    description: String(repoData?.description || ''),
    defaultBranch: branch,
    archived: Boolean(repoData?.archived),
    stars: Number(repoData?.stargazers_count || 0),
    pushedAt: String(repoData?.pushed_at || ''),
  };
}

async function fetchLatestRelease(parsed) {
  try {
    const response = await fetchWithTimeout(
      `${GITHUB_API}/repos/${parsed.owner}/${parsed.repo}/releases/latest`,
      { headers: githubHeaders(), timeoutMs: 8000 },
    );
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || !data.tag_name) return null;
    return {
      tag: String(data.tag_name),
      name: String(data.name || data.tag_name),
      url: String(data.html_url || `${parsed.url}/releases`),
      publishedAt: String(data.published_at || ''),
    };
  } catch {
    return null;
  }
}
