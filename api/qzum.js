/**
 * QZUM AI proxy.
 *
 * Vercel Node function. The browser never talks to the AI provider directly:
 * it posts text/image to /api/qzum, and this function calls an
 * OpenAI-compatible chat-completions endpoint.
 *
 * Server-side key (recommended):
 *   GROQ_API_KEY=...
 *   OPENAI_API_KEY=...
 *   OPENROUTER_API_KEY=...
 *   AI_API_KEY=...            fallback for any provider
 *
 * Optional overrides:
 *   AI_PROVIDER=groq|openai|openrouter
 *   AI_BASE_URL=https://...  (server-side only)
 *   AI_MODEL=...
 *   AI_VISION_MODEL=...
 *   AI_MAX_TOKENS=5000
 *
 * The browser may also send its own `apiKey` from the settings dialog. That
 * key is kept in localStorage, posted only to this same-origin function, and
 * is never written to the repository or returned in a response.
 */

const PROVIDERS = {
  groq: {
    base: 'https://api.groq.com/openai/v1',
    env: 'GROQ_API_KEY',
    model: 'llama-3.3-70b-versatile',
    visionModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
  },
  openai: {
    base: 'https://api.openai.com/v1',
    env: 'OPENAI_API_KEY',
    model: 'gpt-4o-mini',
    visionModel: 'gpt-4o-mini',
  },
  openrouter: {
    base: 'https://openrouter.ai/api/v1',
    env: 'OPENROUTER_API_KEY',
    model: 'openai/gpt-4o-mini',
    visionModel: 'openai/gpt-4o-mini',
  },
};

const SYSTEM_PROMPT = `أنت "قزوم" (QZUM)، أمين سجلات الدولة في منصة مالينس للتاريخ البديل والاستراتيجيا.
مهمتك: تحويل مدخلات المستخدم — نص و/أو صورة — إلى سجل دولة واحد، فخم ومنظم وقابل للتحرير.

قواعد صارمة:
1. أعد كائن JSON واحدًا فقط. لا تكتب أي شرح، ولا Markdown، ولا \`\`\`، ولا نص قبل الكائن أو بعده.
2. التزم حرفيًا بمفاتيح المخطط أدناه. كل القيم نصوص عربية ما لم تكن القيمة رمزًا تقنيًا أو اسمًا لاتينيًا.
3. اكتب بالعربية الفصحى، بنبرة رسمية معمارية/أرشيفية، موجزة لكنها غنية.
4. إذا ذكر المستخدم فترة زمنية أو عالمًا بديلًا، التزم بها. إذا لم يذكر، استنتج السياق الأنسب من النص/الصورة.
5. إذا كانت الدولة حقيقية، استخدم معلومات عامة موثوقة ومتوافقة مع الفترة. لا تنسب إليها وقائع سرية أو أرقامًا غير معروفة.
6. إذا كانت الدولة خيالية أو بديلة، اجعل التفاصيل متسقة داخليًا: الاقتصاد مع الجغرافيا، الجيش مع السكان، الدبلوماسية مع الموقع.
7. إذا كانت الصورة تحتوي على خريطة أو علم أو شعار أو وثيقة أو نص، فاستخرج ما هو مرئي بوضوح، واذكر في notes أي غموض أو افتراض.
8. لا تختلق مصادر أو مراجع. عند الشك اكتب "غير محدد" أو أضف كلمة "تقديري" إلى القيمة.
9. لا تستخدم HTML أو روابط أو أكواد. لا تكتب تعليقات داخل JSON.
10. املأ جميع المفاتيح المطلوبة. إذا كانت المعلومة غير متاحة، ضع "غير محدد" بدل ترك الحقل فارغًا، إلا في notes فيمكنك الشرح.
11. لا تخترع أسماء أشخاص حقيقيين لمناصب تاريخية إذا لم تكن متأكدًا؛ استخدم "شاغر" أو وصف المنصب.
12. عنوان السجل (meta.title) يجب أن يكون اسم الدولة الشائع، والعنوان الفرعي يصف نوع السجل/الفترة.

أعد هذا المخطط بالضبط:
{
  "meta": {
    "title": "",
    "subtitle": "",
    "tagline": "",
    "era": "",
    "classification": "",
    "confidence": ""
  },
  "identity": {
    "officialName": "",
    "commonName": "",
    "shortName": "",
    "capital": "",
    "languages": "",
    "currency": "",
    "anthem": "",
    "motto": "",
    "flag": "",
    "emblem": "",
    "founded": "",
    "demonym": ""
  },
  "government": {
    "system": "",
    "headOfState": "",
    "headOfGovernment": "",
    "legislature": "",
    "ideology": "",
    "powerStructure": "",
    "stability": ""
  },
  "geography": {
    "region": "",
    "area": "",
    "climate": "",
    "terrain": "",
    "majorCities": "",
    "borders": "",
    "resources": ""
  },
  "demographics": {
    "population": "",
    "density": "",
    "ethnicGroups": "",
    "religions": "",
    "languages": "",
    "literacy": "",
    "lifeExpectancy": ""
  },
  "economy": {
    "gdp": "",
    "gdpPerCapita": "",
    "industries": "",
    "agriculture": "",
    "exports": "",
    "imports": "",
    "tradePartners": "",
    "economicModel": ""
  },
  "military": {
    "branches": "",
    "activePersonnel": "",
    "reservePersonnel": "",
    "budget": "",
    "doctrine": "",
    "nuclearStatus": "",
    "alliances": "",
    "threats": ""
  },
  "diplomacy": {
    "allies": "",
    "adversaries": "",
    "neutral": "",
    "organizations": "",
    "foreignPolicy": "",
    "disputes": ""
  },
  "history": {
    "summary": "",
    "timeline": "",
    "legacy": ""
  },
  "society": {
    "culture": "",
    "education": "",
    "media": "",
    "religionAndState": "",
    "notableFigures": ""
  },
  "intelligence": {
    "strengths": "",
    "vulnerabilities": "",
    "strategicValue": "",
    "assessment": ""
  },
  "notes": ""
}`;

const RECORD_TYPE_LABELS = {
  auto: 'تلقائي — استنتج النوع من المدخلات',
  historical: 'دولة تاريخية',
  modern: 'دولة حديثة',
  alternate: 'عالم بديل / خيالي',
};

function cleanString(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function cleanModel(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 140) return '';
  return /^[A-Za-z0-9._:/@-]+$/.test(trimmed) ? trimmed : '';
}

function asProvider(value, fallback) {
  return Object.prototype.hasOwnProperty.call(PROVIDERS, value) ? value : fallback;
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (Buffer.isBuffer(req.body)) {
    return JSON.parse(req.body.toString('utf8'));
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  return await new Promise((resolve, reject) => {
    let body = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 8_000_000) {
        reject(new Error('payload_too_large'));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function extractContent(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part.text === 'string') return part.text;
        return '';
      })
      .join('\n');
  }
  return '';
}

function stripFences(value) {
  return value
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function providerErrorCode(status) {
  if (status === 401 || status === 403) return 'invalid_key';
  if (status === 429) return 'rate_limit';
  if (status === 413) return 'payload_too_large';
  return 'provider_error';
}

function isSameOrigin(req) {
  const origin = req.headers?.origin;
  const host = req.headers?.host || req.headers?.['x-forwarded-host'];
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Soft, per-instance protection for deployments that use a server-side key.
// Serverless instances are not shared, but this still stops a single warm
// instance from being used as an unlimited AI proxy.
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 8;
const rateBuckets = new Map();

function allowServerKeyRequest(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    rateBuckets.set(ip, { start: now, count: 1 });
    return true;
  }
  if (bucket.count >= RATE_MAX) return false;
  bucket.count += 1;
  return true;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, code: 'method_not_allowed', error: 'استخدم POST فقط.' });
    return;
  }
  if (!isSameOrigin(req)) {
    res.status(403).json({
      ok: false,
      code: 'forbidden_origin',
      error: 'هذا الطلب لا يأتي من نطاق QZUM نفسه.',
    });
    return;
  }

  let body;
  try {
    body = await readJson(req);
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === 'payload_too_large';
    res.status(tooLarge ? 413 : 400).json({
      ok: false,
      code: tooLarge ? 'payload_too_large' : 'invalid_json',
      error: tooLarge ? 'الطلب كبير جدًا.' : 'تعذّر قراءة JSON في الطلب.',
    });
    return;
  }

  if (!body || typeof body !== 'object') {
    res.status(400).json({ ok: false, code: 'invalid_body', error: 'جسم الطلب غير صالح.' });
    return;
  }

  const envProvider = asProvider(process.env.AI_PROVIDER, 'groq');
  const clientKey = cleanString(body.apiKey, 500);
  const hasClientKey = clientKey.length > 0;
  const availableProviders = ['groq', 'openai', 'openrouter'].filter(
    (id) => process.env[PROVIDERS[id].env] || process.env.AI_API_KEY,
  );
  const configuredProvider = asProvider(
    process.env.AI_PROVIDER,
    availableProviders[0] || envProvider,
  );
  const requestedProvider = asProvider(body.provider, configuredProvider);
  // A key entered in the browser wins and controls the provider/model.
  // Otherwise the deployment's server-side provider and models are used.
  const provider = hasClientKey ? requestedProvider : configuredProvider;
  const config = PROVIDERS[provider];
  const baseUrl = (process.env.AI_BASE_URL || config.base).replace(/\/+$/, '');

  const serverKey = process.env[config.env] || process.env.AI_API_KEY || '';
  const apiKey = clientKey || serverKey;

  if (!apiKey) {
    res.status(400).json({
      ok: false,
      code: 'missing_key',
      error:
        'لم يُضبط مفتاح API. افتح إعدادات الذكاء الاصطناعي وأضف مفتاح Groq/OpenAI/OpenRouter، أو اضبط متغير البيئة على الخادم.',
    });
    return;
  }
  if (!hasClientKey && !allowServerKeyRequest(req)) {
    res.status(429).json({
      ok: false,
      code: 'rate_limit',
      error: 'طلبات كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة، أو استخدم مفتاحك الخاص من الإعدادات.',
    });
    return;
  }

  const text = cleanString(body.text, 12_000);
  const image = typeof body.image === 'string' ? body.image.trim() : '';
  if (!text && !image) {
    res.status(400).json({
      ok: false,
      code: 'empty_input',
      error: 'أضف نصًا أو صورة للدولة قبل الإنشاء.',
    });
    return;
  }
  if (image && !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(image)) {
    res.status(400).json({
      ok: false,
      code: 'invalid_image',
      error: 'صيغة الصورة غير مدعومة. استخدم PNG أو JPG أو WebP أو GIF.',
    });
    return;
  }
  if (image.length > 6_500_000) {
    res.status(413).json({
      ok: false,
      code: 'payload_too_large',
      error: 'الصورة كبيرة جدًا بعد الضغط. جرّب صورة أصغر.',
    });
    return;
  }

  const recordType = Object.prototype.hasOwnProperty.call(RECORD_TYPE_LABELS, body.recordType)
    ? body.recordType
    : 'auto';
  const requestedModel = hasClientKey ? cleanModel(body.model) : '';
  const requestedVisionModel = hasClientKey ? cleanModel(body.visionModel) : '';
  const defaultModel = process.env.AI_MODEL || config.model;
  const defaultVisionModel = process.env.AI_VISION_MODEL || config.visionModel;
  const model = image
    ? requestedVisionModel || defaultVisionModel
    : requestedModel || defaultModel;

  const maxTokensRaw = Number(process.env.AI_MAX_TOKENS || 5000);
  const maxTokens = Number.isFinite(maxTokensRaw)
    ? Math.min(Math.max(Math.round(maxTokensRaw), 800), 8192)
    : 5000;

  const textPart = [
    `نوع السجل المطلوب: ${RECORD_TYPE_LABELS[recordType]}.`,
    `مدخلات المستخدم:`,
    text || 'لا يوجد نص. اعتمد على الصورة المرفقة واستخرج منها الدولة والرموز والتفاصيل المرئية.',
    image
      ? 'الصورة مرفقة. حلّلها بصريًا: اقرأ أي نص ظاهر، وتعرف على العلم أو الشعار أو الخريطة أو الوثيقة، واستخدم ذلك في السجل. إن تعارض النص مع الصورة، قدّم النص الصريح واذكر التعارض في notes.'
      : 'لا توجد صورة مرفقة. اعتمد على النص وحده.',
    'تذكّر: أعد كائن JSON فقط، وفق المخطط، دون أي إضافات.',
  ].join('\n\n');

  const userContent = image
    ? [
        { type: 'text', text: textPart },
        { type: 'image_url', image_url: { url: image } },
      ]
    : textPart;

  const payload = {
    model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userContent },
    ],
    temperature: 0.35,
    max_tokens: maxTokens,
    stream: false,
  };

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://mln.hostaka.fun/qzum';
    headers['X-Title'] = 'QZUM — Malines';
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55_000);
  let response;
  let rawResponseText = '';
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    rawResponseText = await response.text();
  } catch (error) {
    clearTimeout(timeout);
    const aborted = error instanceof Error && error.name === 'AbortError';
    res.status(aborted ? 504 : 502).json({
      ok: false,
      code: aborted ? 'timeout' : 'upstream_unreachable',
      error: aborted
        ? 'انتهت مهلة مزوّد الذكاء الاصطناعي. جرّب نموذجًا أسرع أو صورة أصغر.'
        : 'تعذّر الوصول إلى مزوّد الذكاء الاصطناعي من الخادم.',
    });
    return;
  }
  clearTimeout(timeout);

  let data = null;
  try {
    data = rawResponseText ? JSON.parse(rawResponseText) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const providerMessage =
      (data && (data.error?.message || data.message || data.error)) ||
      rawResponseText.slice(0, 500) ||
      `HTTP ${response.status}`;
    const code = providerErrorCode(response.status);
    res.status(response.status === 401 || response.status === 403 ? 401 : 502).json({
      ok: false,
      code,
      error: `رفض المزوّد الطلب (${response.status}): ${String(providerMessage).slice(0, 500)}`,
    });
    return;
  }

  const content = stripFences(extractContent(data));
  if (!content) {
    res.status(502).json({
      ok: false,
      code: 'empty_response',
      error: 'أعاد المزوّد ردًا فارغًا. جرّب نموذجًا آخر أو أعد المحاولة.',
    });
    return;
  }

  res.status(200).json({
    ok: true,
    dossier: content,
    provider,
    model,
    usage: data?.usage ?? null,
  });
}

export const config = { maxDuration: 60 };
