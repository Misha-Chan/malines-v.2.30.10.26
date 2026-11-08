import { app } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AppSettings,
  ContextJson,
  PublicSettings,
  Scenario,
  StoredScenarioSummary,
} from '../shared/types';
import { DEFAULT_SETTINGS, settingsSchema } from '../shared/schema';

const SETTINGS_FILE = 'settings.json';
const SCENARIOS_FILE = 'scenarios.json';
const AUDIT_FILE = 'audit.log';

function dataDir(): string {
  return app.getPath('userData');
}

function settingsPath(): string {
  return path.join(dataDir(), SETTINGS_FILE);
}

function scenariosPath(): string {
  return path.join(dataDir(), SCENARIOS_FILE);
}

async function ensureDir(): Promise<void> {
  await fs.mkdir(dataDir(), { recursive: true });
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await fs.readFile(filePath, 'utf8');
    return JSON.parse(content) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await ensureDir();
  const temp = `${filePath}.tmp`;
  await fs.writeFile(temp, JSON.stringify(value, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(temp, filePath);
  await fs.chmod(filePath, 0o600).catch(() => undefined);
}

function envOverrides(settings: AppSettings): AppSettings {
  const env = process.env;
  const next: AppSettings = { ...settings };
  if (env.AI_PROVIDER === 'api' || env.AI_PROVIDER === 'ollama') next.provider = env.AI_PROVIDER;
  if (env.AI_BASE_URL) next.api_base_url = env.AI_BASE_URL;
  if (env.AI_API_KEY) next.api_key = env.AI_API_KEY;
  if (env.AI_MODEL) next.api_model = env.AI_MODEL;
  if (env.OLLAMA_BASE_URL) next.ollama_base_url = env.OLLAMA_BASE_URL;
  if (env.OLLAMA_MODEL) next.ollama_model = env.OLLAMA_MODEL;
  if (env.AI_TEMPERATURE) next.temperature = Number(env.AI_TEMPERATURE);
  if (env.AI_SEED) next.seed = Number(env.AI_SEED);
  if (env.AI_TIMEOUT_MS) next.timeout_ms = Number(env.AI_TIMEOUT_MS);
  if (env.AI_MAX_REPAIR_ATTEMPTS) next.max_repair_attempts = Number(env.AI_MAX_REPAIR_ATTEMPTS);
  if (env.AI_MAX_OUTPUT_TOKENS) next.max_output_tokens = Number(env.AI_MAX_OUTPUT_TOKENS);
  return next;
}

export async function loadSettings(): Promise<AppSettings> {
  const raw = await readJson<Partial<AppSettings>>(settingsPath(), {});
  const merged = { ...DEFAULT_SETTINGS, ...raw };
  const parsed = settingsSchema.safeParse(merged);
  return envOverrides(parsed.success ? parsed.data : DEFAULT_SETTINGS);
}

export async function saveSettings(input: Partial<AppSettings>): Promise<PublicSettings> {
  const current = await loadSettings();
  const merged = { ...current, ...input };
  const parsed = settingsSchema.parse(merged);
  await writeJson(settingsPath(), parsed);
  return publicSettings(parsed);
}

export function publicSettings(settings: AppSettings): PublicSettings {
  const { api_key, ...rest } = settings;
  return { ...rest, has_api_key: Boolean(api_key.trim()) };
}

export async function listScenarios(): Promise<StoredScenarioSummary[]> {
  const scenarios = await readJson<Scenario[]>(scenariosPath(), []);
  return scenarios
    .map((scenario) => ({
      id: scenario.id,
      request_text: scenario.request_text,
      entity_name: String(scenario.context.entity?.name ?? ''),
      country: String(scenario.context.location?.country ?? ''),
      currency: String(scenario.context.meta?.currency ?? ''),
      years: scenario.years.length,
      updated_at: scenario.updated_at,
    }))
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
}

export async function getScenario(id: string): Promise<Scenario | null> {
  const scenarios = await readJson<Scenario[]>(scenariosPath(), []);
  return scenarios.find((scenario) => scenario.id === id) ?? null;
}

export async function saveScenario(scenario: Scenario): Promise<Scenario> {
  const scenarios = await readJson<Scenario[]>(scenariosPath(), []);
  const index = scenarios.findIndex((item) => item.id === scenario.id);
  if (index >= 0) scenarios[index] = scenario;
  else scenarios.unshift(scenario);
  const trimmed = scenarios.slice(0, 100);
  await writeJson(scenariosPath(), trimmed);
  return scenario;
}

export async function deleteScenario(id: string): Promise<boolean> {
  const scenarios = await readJson<Scenario[]>(scenariosPath(), []);
  const next = scenarios.filter((scenario) => scenario.id !== id);
  await writeJson(scenariosPath(), next);
  return next.length !== scenarios.length;
}

export async function clearScenarios(): Promise<void> {
  await writeJson(scenariosPath(), []);
}

/**
 * Append-only audit trail. Never write API keys, prompts, or raw model output here.
 */
export async function appendAudit(entry: Record<string, unknown>): Promise<void> {
  await ensureDir();
  const filePath = path.join(dataDir(), AUDIT_FILE);
  const line = `${JSON.stringify({ timestamp: new Date().toISOString(), ...entry })}\n`;
  await fs.appendFile(filePath, line, { encoding: 'utf8', mode: 0o600 });
  await fs.chmod(filePath, 0o600).catch(() => undefined);
}

export function scenarioFromInput(
  id: string,
  requestText: string,
  context: ContextJson,
  existing?: Scenario | null,
): Scenario {
  const now = new Date().toISOString();
  return {
    id,
    created_at: existing?.created_at ?? now,
    updated_at: now,
    request_text: requestText,
    context,
    years: existing?.years ?? [],
  };
}
