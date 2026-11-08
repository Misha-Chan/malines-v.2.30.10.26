import type { AppSettings, ProviderName } from '../shared/types';

export interface LLMUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface LLMResult {
  json: unknown;
  raw: string;
  usage?: LLMUsage;
  latencyMs: number;
  model: string;
  provider: ProviderName;
}

export class LLMError extends Error {
  code: string;
  retryable: boolean;
  status?: number;
  raw?: string;

  constructor(code: string, message: string, retryable = false, status?: number, raw?: string) {
    super(message);
    this.name = 'LLMError';
    this.code = code;
    this.retryable = retryable;
    this.status = status;
    this.raw = raw;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim().replace(/^\uFEFF/, '');
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        // Fall through to the typed error below.
      }
    }
    throw new LLMError('E_LLM_BAD_JSON', 'استجابة النموذج لا تحتوي على JSON صالح.', false, undefined, raw);
  }
}

function apiUrl(base: string): string {
  const clean = base.trim().replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) return clean;
  if (clean.endsWith('/v1')) return `${clean}/chat/completions`;
  return `${clean}/v1/chat/completions`;
}

function ollamaUrl(base: string): string {
  const clean = base.trim().replace(/\/+$/, '');
  if (clean.endsWith('/api/chat')) return clean;
  return `${clean}/api/chat`;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callApi(
  settings: AppSettings,
  system: string,
  user: string,
  options: { temperature: number; seed: number; timeoutMs: number; maxTokens: number; useResponseFormat: boolean },
): Promise<LLMResult> {
  if (!settings.api_key.trim()) {
    throw new LLMError('E_LLM_AUTH', 'مفتاح API غير مضبوط. افتح الإعدادات وأضف المفتاح أو استخدم Ollama.', false, 401);
  }
  const started = Date.now();
  const body: Record<string, unknown> = {
    model: settings.api_model,
    temperature: options.temperature,
    seed: options.seed,
    max_tokens: options.maxTokens,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  };
  if (options.useResponseFormat) body.response_format = { type: 'json_object' };

  let response: Response;
  try {
    response = await fetchWithTimeout(
      apiUrl(settings.api_base_url),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.api_key}`,
        },
        body: JSON.stringify(body),
      },
      options.timeoutMs,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.toLowerCase().includes('abort')) {
      throw new LLMError('E_LLM_TIMEOUT', 'انتهت مهلة الاتصال بمزوّد الذكاء الاصطناعي.', true);
    }
    throw new LLMError('E_LLM_NETWORK', `تعذر الاتصال بمزوّد الذكاء الاصطناعي: ${message}`, true);
  }

  const text = await response.text();
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new LLMError('E_LLM_AUTH', 'المفتاح أو صلاحية الوصول إلى مزوّد الذكاء الاصطناعي غير صحيحة.', false, response.status);
    }
    if (response.status === 429) {
      throw new LLMError('E_LLM_RATE_LIMIT', 'تم تجاوز حد الطلبات لدى المزوّد. ستُعاد المحاولة تلقائيًا.', true, response.status);
    }
    if ((response.status === 400 || response.status === 422) && options.useResponseFormat) {
      return callApi(settings, system, user, { ...options, useResponseFormat: false });
    }
    throw new LLMError(
      'E_LLM_HTTP',
      `رفض المزوّد الطلب (${response.status}): ${text.slice(0, 400)}`,
      response.status >= 500,
      response.status,
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new LLMError('E_LLM_BAD_JSON', 'استجابة مزوّد الذكاء الاصطناعي ليست JSON صالحًا.', true);
  }
  const choices = payload.choices as Array<{ message?: { content?: string } }> | undefined;
  const raw = choices?.[0]?.message?.content;
  if (typeof raw !== 'string') {
    throw new LLMError('E_LLM_BAD_JSON', 'استجابة المزوّد لا تحتوي على محتوى نصي.', true);
  }
  const usage = payload.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined;
  return {
    json: extractJsonObject(raw),
    raw,
    usage: usage
      ? { inputTokens: usage.prompt_tokens, outputTokens: usage.completion_tokens }
      : undefined,
    latencyMs: Date.now() - started,
    model: settings.api_model,
    provider: 'api',
  };
}

async function callOllama(
  settings: AppSettings,
  system: string,
  user: string,
  options: { temperature: number; seed: number; timeoutMs: number },
): Promise<LLMResult> {
  const started = Date.now();
  let response: Response;
  try {
    response = await fetchWithTimeout(
      ollamaUrl(settings.ollama_base_url),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.ollama_model,
          stream: false,
          format: 'json',
          options: {
            temperature: options.temperature,
            seed: options.seed,
            num_ctx: 8192,
          },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      },
      options.timeoutMs,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.toLowerCase().includes('abort')) {
      throw new LLMError('E_LLM_TIMEOUT', 'انتهت مهلة الاتصال بـ Ollama.', true);
    }
    throw new LLMError(
      'E_LLM_OFFLINE',
      'تعذر الاتصال بـ Ollama. تأكد من تشغيل الخدمة بالأمر: ollama serve',
      true,
    );
  }

  const text = await response.text();
  if (!response.ok) {
    throw new LLMError(
      'E_LLM_HTTP',
      `رفض Ollama الطلب (${response.status}): ${text.slice(0, 400)}`,
      response.status >= 500,
      response.status,
    );
  }
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new LLMError('E_LLM_BAD_JSON', 'استجابة Ollama ليست JSON صالحًا.', true);
  }
  const message = payload.message as { content?: string } | undefined;
  const raw = message?.content;
  if (typeof raw !== 'string') {
    throw new LLMError('E_LLM_BAD_JSON', 'استجابة Ollama لا تحتوي على محتوى نصي.', true);
  }
  const promptEval = typeof payload.prompt_eval_count === 'number' ? payload.prompt_eval_count : undefined;
  const evalCount = typeof payload.eval_count === 'number' ? payload.eval_count : undefined;
  return {
    json: extractJsonObject(raw),
    raw,
    usage: promptEval || evalCount ? { inputTokens: promptEval, outputTokens: evalCount } : undefined,
    latencyMs: Date.now() - started,
    model: settings.ollama_model,
    provider: 'ollama',
  };
}

export async function generateJson(
  settings: AppSettings,
  system: string,
  user: string,
): Promise<LLMResult> {
  const options = {
    temperature: settings.temperature,
    seed: settings.seed,
    timeoutMs: settings.timeout_ms,
    maxTokens: settings.max_output_tokens,
    useResponseFormat: true,
  };
  const attempts = 3;
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      if (settings.provider === 'ollama') {
        return await callOllama(settings, system, user, options);
      }
      return await callApi(settings, system, user, options);
    } catch (error) {
      lastError = error;
      const retryable = error instanceof LLMError ? error.retryable : false;
      if (!retryable || attempt >= attempts - 1) break;
      await sleep(attempt === 0 ? 2000 : 8000);
    }
  }
  if (lastError instanceof LLMError) throw lastError;
  throw new LLMError('E_LLM_UNKNOWN', lastError instanceof Error ? lastError.message : 'خطأ غير معروف في مزوّد الذكاء الاصطناعي.', false);
}
