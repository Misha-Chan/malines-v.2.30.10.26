import {
  dossierHasSectionContent,
  normalizeDossier,
  type Dossier,
} from './types';

export type ProviderId = 'groq' | 'openai' | 'openrouter';
export type RecordKind = 'auto' | 'modern' | 'historical' | 'alternate';

export interface AiSettings {
  provider: ProviderId;
  apiKey: string;
  textModel: string;
  visionModel: string;
}

export interface ProviderPreset {
  label: string;
  short: string;
  textModel: string;
  visionModel: string;
  hint: string;
}

export const PROVIDER_PRESETS: Record<ProviderId, ProviderPreset> = {
  groq: {
    label: 'Groq',
    short: 'Groq',
    textModel: 'llama-3.3-70b-versatile',
    visionModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
    hint: 'سريع ومناسب للنصوص والصور. يتطلب مفتاح Groq.',
  },
  openai: {
    label: 'OpenAI',
    short: 'OpenAI',
    textModel: 'gpt-4o-mini',
    visionModel: 'gpt-4o-mini',
    hint: 'يدعم النصوص والصور. يتطلب مفتاح OpenAI.',
  },
  openrouter: {
    label: 'OpenRouter',
    short: 'OpenRouter',
    textModel: 'openai/gpt-4o-mini',
    visionModel: 'openai/gpt-4o-mini',
    hint: 'بوابة واحدة لنماذج متعددة. يتطلب مفتاح OpenRouter.',
  },
};

export const DEFAULT_SETTINGS: AiSettings = {
  provider: 'groq',
  apiKey: '',
  textModel: PROVIDER_PRESETS.groq.textModel,
  visionModel: PROVIDER_PRESETS.groq.visionModel,
};

const SETTINGS_KEY = 'qzum:ai-settings';

export function loadSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    const provider = isProvider(parsed.provider) ? parsed.provider : DEFAULT_SETTINGS.provider;
    const preset = PROVIDER_PRESETS[provider];
    return {
      provider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      textModel: typeof parsed.textModel === 'string' && parsed.textModel.trim()
        ? parsed.textModel.trim()
        : preset.textModel,
      visionModel: typeof parsed.visionModel === 'string' && parsed.visionModel.trim()
        ? parsed.visionModel.trim()
        : preset.visionModel,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AiSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing / storage disabled: the app still works for this session.
  }
}

export function isProvider(value: unknown): value is ProviderId {
  return value === 'groq' || value === 'openai' || value === 'openrouter';
}

export interface GenerateInput {
  text: string;
  imageDataUrl: string | null;
  recordType: RecordKind;
}

export interface GenerateResult {
  dossier: Dossier;
  provider: ProviderId;
  model: string;
  usage: unknown;
}

interface ApiResponse {
  ok?: boolean;
  dossier?: unknown;
  provider?: string;
  model?: string;
  usage?: unknown;
  error?: string;
  code?: string;
}

export class QzumApiError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(message: string, code = 'unknown', status?: number) {
    super(message);
    this.name = 'QzumApiError';
    this.code = code;
    this.status = status;
  }
}

export async function generateDossier(
  input: GenerateInput,
  settings: AiSettings,
): Promise<GenerateResult> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 90_000);

  let response: Response;
  try {
    response = await fetch('/api/qzum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text: input.text,
        image: input.imageDataUrl,
        recordType: input.recordType,
        provider: settings.provider,
        apiKey: settings.apiKey.trim() || undefined,
        model: settings.textModel.trim() || undefined,
        visionModel: settings.visionModel.trim() || undefined,
      }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new QzumApiError('انتهت مهلة الانتظار. جرّب نموذجاً أسرع أو صورة أصغر.', 'timeout');
    }
    throw new QzumApiError(
      'تعذّر الوصول إلى خدمة الذكاء الاصطناعي. تأكد من نشر دالة /api/qzum أو من اتصالك بالشبكة.',
      'network',
    );
  } finally {
    window.clearTimeout(timeout);
  }

  const raw = await response.text();
  let data: ApiResponse | null = null;
  try {
    data = JSON.parse(raw) as ApiResponse;
  } catch {
    data = null;
  }

  if (response.status === 404) {
    throw new QzumApiError(
      'خدمة /api/qzum غير متاحة في هذا التشغيل. شغّل الموقع عبر Vercel أو أضف الدالة إلى بيئة التطوير.',
      'backend_unavailable',
      404,
    );
  }
  if (response.status === 413) {
    throw new QzumApiError('الصورة كبيرة جداً. اختر صورة أصغر ثم أعد المحاولة.', 'payload_too_large', 413);
  }
  if (!response.ok || !data || data.ok !== true) {
    const message =
      data?.error ||
      (response.status === 401
        ? 'مفتاح API غير صالح أو منتهي. افتح إعدادات الذكاء الاصطناعي وتحقق منه.'
        : 'تعذّر إنشاء السجل. تحقق من إعدادات المزود ثم أعد المحاولة.');
    throw new QzumApiError(message, data?.code || 'api_error', response.status);
  }

  const dossier = normalizeDossier(data.dossier);
  if (!dossierHasSectionContent(dossier)) {
    throw new QzumApiError(
      'وصل رد من النموذج لكنه لا يحتوي على بيانات دولة قابلة للقراءة. أعد المحاولة أو غيّر النموذج.',
      'invalid_response',
    );
  }

  return {
    dossier,
    provider: isProvider(data.provider) ? data.provider : settings.provider,
    model: typeof data.model === 'string' ? data.model : settings.textModel,
    usage: data.usage,
  };
}
