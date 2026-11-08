import { z } from 'zod';
import type { AppSettings, ContextJson, LLMEstimate, ValidationIssue, ValidationReport } from './types';

export const SCHEMA_VERSION = '1.0';

export function normalizeArabicDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
}

export function stripJsonComments(input: string): string {
  let output = '';
  let inString = false;
  let escaped = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const next = input[index + 1];
    if (inString) {
      output += char;
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      output += char;
      continue;
    }
    if (char === '/' && next === '/') {
      while (index < input.length && input[index] !== '\n') index += 1;
      output += '\n';
      continue;
    }
    if (char === '/' && next === '*') {
      index += 2;
      while (index < input.length && !(input[index] === '*' && input[index + 1] === '/')) index += 1;
      index += 1;
      output += ' ';
      continue;
    }
    output += char;
  }
  return output;
}

const numberish = z.preprocess((value) => {
  if (typeof value === 'string') {
    const normalized = normalizeArabicDigits(value).replace(/,/g, '').trim();
    if (normalized === '') return undefined;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : value;
  }
  return value;
}, z.number());

const optionalNumber = numberish.optional();
const booleanish = z.preprocess((value) => {
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  return value;
}, z.boolean());

const nullableNumber = numberish.nullable().optional();

export const contextSchema = z
  .object({
    schema_version: z.string().optional(),
    meta: z
      .object({
        request_id: z.string().optional(),
        created_at: z.string().optional(),
        language: z.string().optional(),
        currency: z.string().optional(),
        locale: z.string().optional(),
      })
      .passthrough()
      .optional(),
    entity: z
      .object({
        name: z.string().optional(),
        type: z.string().optional(),
        legal_form: z.string().nullable().optional(),
        owner_experience_years: optionalNumber,
        credit_rating: z.string().nullable().optional(),
        existing_debts: optionalNumber,
      })
      .passthrough()
      .optional(),
    location: z
      .object({
        country: z.string().optional(),
        country_code: z.string().optional(),
        city: z.string().optional(),
        region: z.string().nullable().optional(),
        market_scope: z.string().optional(),
      })
      .passthrough()
      .optional(),
    timeline: z
      .object({
        request_date: z.string().optional(),
        planned_start_date: z.string().optional(),
        horizon_months: optionalNumber,
        fiscal_year_start_month: optionalNumber,
      })
      .passthrough()
      .optional(),
    resources: z
      .object({
        cash: optionalNumber,
        assets: z
          .array(
            z
              .object({ name: z.string().optional(), value: optionalNumber, liquid: booleanish.optional() })
              .passthrough(),
          )
          .optional(),
        inventory: z
          .array(
            z
              .object({ name: z.string().optional(), units: optionalNumber, unit_cost: optionalNumber })
              .passthrough(),
          )
          .optional(),
        human: z
          .array(
            z
              .object({ role: z.string().optional(), count: optionalNumber, monthly_cost: optionalNumber })
              .passthrough(),
          )
          .optional(),
        licenses: z
          .array(
            z
              .object({
                name: z.string().optional(),
                obtained: booleanish.optional(),
                cost: optionalNumber,
                lead_time_days: optionalNumber,
              })
              .passthrough(),
          )
          .optional(),
        suppliers: z
          .array(
            z
              .object({
                name: z.string().optional(),
                reliability: optionalNumber,
                payment_terms_days: optionalNumber,
              })
              .passthrough(),
          )
          .optional(),
        premises: z
          .object({
            owned: booleanish.optional(),
            monthly_rent: optionalNumber,
            size_sqm: optionalNumber,
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
    market: z
      .object({
        target_customers: z.string().optional(),
        competitors: z.array(z.object({}).passthrough()).optional(),
        price_points: z
          .array(
            z
              .object({ product: z.string().optional(), price: optionalNumber, currency: z.string().optional() })
              .passthrough(),
          )
          .optional(),
        known_demand_notes: z.string().optional(),
      })
      .passthrough()
      .optional(),
    constraints: z
      .object({
        max_external_funding: optionalNumber,
        regulations: z.array(z.string()).optional(),
        must_break_even_months: nullableNumber,
      })
      .passthrough()
      .optional(),
    assumptions: z
      .object({
        inflation_rate_pct: nullableNumber,
        tax_rate_pct: nullableNumber,
        exchange_rates: z.record(z.string(), numberish).optional(),
      })
      .passthrough()
      .optional(),
    notes: z.string().optional(),
  })
  .passthrough();

export const requestInputSchema = z.object({
  request_text: z
    .string()
    .transform((value) => normalizeArabicDigits(value).trim())
    .pipe(z.string().min(10, 'وصف المشروع يجب أن يكون 10 أحرف على الأقل.').max(2000, 'وصف المشروع يجب ألا يتجاوز 2000 حرف.')),
  context: contextSchema,
});

export const changeTextSchema = z
  .string()
  .transform((value) => normalizeArabicDigits(value).trim())
  .pipe(z.string().min(10, 'اذكر التغيير في 10 أحرف على الأقل.').max(1500, 'وصف التغيير يجب ألا يتجاوز 1500 حرف.'));

export const settingsSchema = z.object({
  provider: z.enum(['ollama', 'api']).default('ollama'),
  api_base_url: z.string().default('https://api.openai.com/v1'),
  api_key: z.string().default(''),
  api_model: z.string().default('gpt-4.1-mini'),
  ollama_base_url: z.string().default('http://localhost:11434'),
  ollama_model: z.string().default('qwen2.5:14b'),
  temperature: z.coerce.number().min(0).max(1).default(0.2),
  seed: z.coerce.number().int().default(42),
  timeout_ms: z.coerce.number().int().min(10_000).max(300_000).default(90_000),
  max_repair_attempts: z.coerce.number().int().min(0).max(4).default(2),
  max_output_tokens: z.coerce.number().int().min(1000).max(16_000).default(6000),
  locale_digits: z.enum(['latin', 'arabic']).default('latin'),
});

export const DEFAULT_SETTINGS: AppSettings = {
  provider: 'ollama',
  api_base_url: 'https://api.openai.com/v1',
  api_key: '',
  api_model: 'gpt-4.1-mini',
  ollama_base_url: 'http://localhost:11434',
  ollama_model: 'qwen2.5:14b',
  temperature: 0.2,
  seed: 42,
  timeout_ms: 90_000,
  max_repair_attempts: 2,
  max_output_tokens: 6000,
  locale_digits: 'latin',
};

const factorKeySchema = z.enum([
  'demand_strength',
  'price_competitiveness',
  'competition_intensity',
  'regulatory_ease',
  'capital_runway',
  'operator_experience',
  'supply_reliability',
  'macro_conditions',
]);

const sourceSchema = z.enum(['context', 'estimated']).default('estimated');
const confidenceSchema = numberish.pipe(z.number().min(0).max(1)).default(0.5);

const revenueStreamSchema = z
  .object({
    id: z.string().min(1),
    label_ar: z.string().min(1),
    units_base: numberish.default(0),
    units_low: optionalNumber,
    units_high: optionalNumber,
    unit: z.string().default('unit'),
    price: numberish.default(0),
    discount_pct: numberish.default(0),
    returns_pct: numberish.default(0),
    unit_cost: numberish.default(0),
    variable_selling_cost: numberish.default(0),
    confidence: confidenceSchema,
    source: sourceSchema,
    rationale_ar: z.string().default(''),
  })
  .passthrough();

const costItemSchema = z
  .object({
    id: z.string().min(1),
    label_ar: z.string().min(1),
    category: z.enum(['cogs', 'payroll', 'opex', 'one_time', 'capex']),
    amount: numberish.default(0),
    frequency: z.enum(['monthly', 'yearly', 'one_time']).default('monthly'),
    useful_life_years: optionalNumber,
    salvage_value: optionalNumber,
    confidence: confidenceSchema,
    source: sourceSchema,
    rationale_ar: z.string().default(''),
  })
  .passthrough();

const payrollRoleSchema = z
  .object({
    id: z.string().min(1),
    role: z.string().min(1),
    count: numberish.default(0),
    monthly_cost: numberish.default(0),
    burden_pct: numberish.default(0),
    months: optionalNumber,
    confidence: confidenceSchema,
    source: sourceSchema,
    rationale_ar: z.string().default(''),
  })
  .passthrough();

const riskSchema = z
  .object({
    risk_ar: z.string().default(''),
    category: z.enum(['market', 'financial', 'legal', 'operational', 'currency', 'other']).default('other'),
    probability: numberish.pipe(z.number().min(0).max(1)).default(0.3),
    impact: z.enum(['low', 'medium', 'high']).default('medium'),
    mitigation_ar: z.string().default(''),
  })
  .passthrough();

const assumptionSchema = z
  .object({
    key: z.string().default('assumption'),
    label_ar: z.string().default(''),
    value: z.unknown().default(''),
    source: sourceSchema,
    confidence: confidenceSchema,
  })
  .passthrough();

const changeSchema = z
  .object({
    type: z.string().default('other'),
    description_ar: z.string().default(''),
    old_value: z.unknown().default(null),
    new_value: z.unknown().default(null),
    direction: z.enum(['up', 'down', 'same', 'other']).default('other'),
    affected_fields: z.array(z.string()).default([]),
    rationale_ar: z.string().default(''),
  })
  .passthrough();

export const llmEstimateSchema = z
  .object({
    schema_version: z.literal('1.0').default('1.0'),
    revenue_streams: z.array(revenueStreamSchema).default([]),
    cost_items: z.array(costItemSchema).default([]),
    payroll_roles: z.array(payrollRoleSchema).default([]),
    loan_balance: numberish.default(0),
    annual_rate_pct: numberish.default(0),
    tax_rate_pct: nullableNumber,
    monthly_weights: z.array(numberish).default([]),
    sell_through_factors: z
      .array(
        z
          .object({
            key: factorKeySchema,
            score: numberish.pipe(z.number().min(0).max(10)),
            rationale_ar: z.string().default(''),
          })
          .passthrough(),
      )
      .default([]),
    sell_through_estimates: z
      .object({
        available_units: optionalNumber,
        expected_units_sold: optionalNumber,
        average_days_to_first_sale: optionalNumber,
        inventory_turnover: optionalNumber,
      })
      .passthrough()
      .default({}),
    risks: z.array(riskSchema).default([]),
    assumptions_used: z.array(assumptionSchema).default([]),
    warnings: z
      .array(
        z
          .object({
            code: z.string().default('W_ESTIMATE'),
            message_ar: z.string().default(''),
            severity: z.enum(['info', 'warning', 'error']).default('warning'),
          })
          .passthrough(),
      )
      .default([]),
    model_self_confidence: numberish.pipe(z.number().min(0).max(1)).default(0.5),
    feasibility_note_ar: z.string().default(''),
    change_analysis: z.array(changeSchema).default([]),
  })
  .passthrough();

const CURRENCY_BY_COUNTRY: Record<string, string> = {
  JP: 'JPY',
  US: 'USD',
  GB: 'GBP',
  CA: 'CAD',
  AU: 'AUD',
  NZ: 'NZD',
  CN: 'CNY',
  KR: 'KRW',
  IN: 'INR',
  SA: 'SAR',
  AE: 'AED',
  EG: 'EGP',
  QA: 'QAR',
  KW: 'KWD',
  BH: 'BHD',
  OM: 'OMR',
  JO: 'JOD',
  MA: 'MAD',
  DZ: 'DZD',
  TN: 'TND',
  LY: 'LYD',
  TR: 'TRY',
  IR: 'IRR',
  IQ: 'IQD',
  PK: 'PKR',
  ID: 'IDR',
  MY: 'MYR',
  SG: 'SGD',
  TH: 'THB',
  VN: 'VND',
  PH: 'PHP',
  BR: 'BRL',
  MX: 'MXN',
  AR: 'ARS',
  CL: 'CLP',
  CO: 'COP',
  RU: 'RUB',
  CH: 'CHF',
  NO: 'NOK',
  SE: 'SEK',
  DK: 'DKK',
  PL: 'PLN',
  CZ: 'CZK',
  HU: 'HUF',
  RO: 'RON',
  ZA: 'ZAR',
  NG: 'NGN',
  KE: 'KES',
  ET: 'ETB',
  GH: 'GHS',
  IL: 'ILS',
  HK: 'HKD',
  TW: 'TWD',
  DE: 'EUR',
  FR: 'EUR',
  IT: 'EUR',
  ES: 'EUR',
  NL: 'EUR',
  BE: 'EUR',
  AT: 'EUR',
  IE: 'EUR',
  PT: 'EUR',
  FI: 'EUR',
  GR: 'EUR',
};

function isValidCurrency(code: string): boolean {
  if (!/^[A-Z]{3}$/.test(code)) return false;
  try {
    const resolved = new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).resolvedOptions();
    return resolved.currency === code;
  } catch {
    return false;
  }
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return false;
  return Number.isFinite(Date.parse(value));
}

function addIssue(issues: ValidationIssue[], code: string, message_ar: string, severity: ValidationIssue['severity'], path?: string) {
  issues.push({ code, message_ar, severity, path });
}

export function validateContext(raw: unknown): ValidationReport {
  const issues: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const parsed = contextSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      addIssue(
        issues,
        'E_INPUT_SCHEMA',
        `حقل غير صالح: ${issue.path.join('.') || 'الجذر'} — ${issue.message}`,
        'error',
        issue.path.join('.'),
      );
    }
    return { ok: false, issues, warnings, normalized_context: {} };
  }

  const context = parsed.data as ContextJson;
  const knownTop = new Set([
    'schema_version',
    'meta',
    'entity',
    'location',
    'timeline',
    'resources',
    'market',
    'constraints',
    'assumptions',
    'notes',
  ]);
  for (const key of Object.keys(context)) {
    if (!knownTop.has(key)) {
      addIssue(warnings, 'W_UNKNOWN_FIELD', `حقل غير معروف في السياق: ${key}`, 'warning', key);
    }
  }

  context.meta = context.meta ?? {};
  context.location = context.location ?? {};
  context.timeline = context.timeline ?? {};
  context.resources = context.resources ?? {};
  context.assumptions = context.assumptions ?? {};

  if (!context.meta.currency) {
    const inferred = context.location.country_code ? CURRENCY_BY_COUNTRY[context.location.country_code.toUpperCase()] : undefined;
    if (inferred) {
      context.meta.currency = inferred;
      addIssue(
        warnings,
        'W_CURRENCY_INFERRED',
        `لم تُحدد العملة؛ استُنتجت ${inferred} من الدولة.`,
        'warning',
        'meta.currency',
      );
    } else {
      addIssue(issues, 'E_CURRENCY_UNSUPPORTED', 'العملة مطلوبة ويجب أن تكون رمز ISO-4217 صالحًا.', 'error', 'meta.currency');
    }
  } else {
    context.meta.currency = context.meta.currency.toUpperCase();
    if (!isValidCurrency(context.meta.currency)) {
      addIssue(
        issues,
        'E_CURRENCY_UNSUPPORTED',
        `العملة ${context.meta.currency} غير مدعومة أو ليست رمز ISO-4217.`,
        'error',
        'meta.currency',
      );
    }
  }

  if (!context.meta.created_at) {
    context.meta.created_at = new Date().toISOString();
    addIssue(warnings, 'W_CREATED_AT_MISSING', 'تاريخ الإنشاء غير موجود؛ استُخدم الوقت الحالي.', 'warning', 'meta.created_at');
  } else if (!isValidIsoDate(context.meta.created_at)) {
    addIssue(issues, 'E_INPUT_SCHEMA', 'meta.created_at ليس تاريخًا ISO صالحًا.', 'error', 'meta.created_at');
  }

  if (!context.location.country) {
    addIssue(issues, 'E_INPUT_SCHEMA', 'location.country مطلوب.', 'error', 'location.country');
  }
  if (!context.location.country_code) {
    addIssue(issues, 'E_INPUT_SCHEMA', 'location.country_code مطلوب.', 'error', 'location.country_code');
  } else {
    context.location.country_code = context.location.country_code.toUpperCase();
    if (!/^[A-Z]{2}$/.test(context.location.country_code)) {
      addIssue(issues, 'E_INPUT_SCHEMA', 'location.country_code يجب أن يكون حرفين كبيرين.', 'error', 'location.country_code');
    }
  }

  const horizon = context.timeline.horizon_months ?? 12;
  context.timeline.horizon_months = horizon;
  if (horizon < 1 || horizon > 60) {
    addIssue(issues, 'E_INPUT_SCHEMA', 'timeline.horizon_months يجب أن يكون بين 1 و60.', 'error', 'timeline.horizon_months');
  }

  if (!context.timeline.request_date) {
    context.timeline.request_date = context.meta.created_at.slice(0, 10);
  }
  if (!context.timeline.planned_start_date) {
    context.timeline.planned_start_date = context.timeline.request_date;
  }
  if (!isValidIsoDate(context.timeline.request_date)) {
    addIssue(issues, 'E_INPUT_SCHEMA', 'timeline.request_date ليس تاريخًا صالحًا.', 'error', 'timeline.request_date');
  }
  if (!isValidIsoDate(context.timeline.planned_start_date)) {
    addIssue(issues, 'E_INPUT_SCHEMA', 'timeline.planned_start_date ليس تاريخًا صالحًا.', 'error', 'timeline.planned_start_date');
  } else if (
    isValidIsoDate(context.timeline.request_date) &&
    Date.parse(context.timeline.planned_start_date) < Date.parse(context.timeline.request_date)
  ) {
    addIssue(
      issues,
      'E_INPUT_SCHEMA',
      'planned_start_date يجب أن يكون بعد request_date أو مساويًا له.',
      'error',
      'timeline.planned_start_date',
    );
  }

  const cash = context.resources.cash;
  if (cash === undefined) {
    context.resources.cash = 0;
    addIssue(warnings, 'W_CASH_MISSING', 'resources.cash غير موجود؛ اعتُبر صفرًا.', 'warning', 'resources.cash');
  } else if (cash < 0) {
    addIssue(issues, 'E_INPUT_SCHEMA', 'resources.cash لا يمكن أن يكون سالبًا.', 'error', 'resources.cash');
  } else if (cash === 0) {
    addIssue(warnings, 'W_CAPITAL_INSUFFICIENT', 'رأس المال صفر؛ ستكون النتيجة insufficient_capital.', 'warning', 'resources.cash');
  }

  if (context.assumptions.tax_rate_pct !== undefined && context.assumptions.tax_rate_pct !== null) {
    if (context.assumptions.tax_rate_pct < 0 || context.assumptions.tax_rate_pct > 100) {
      addIssue(issues, 'E_INPUT_SCHEMA', 'tax_rate_pct يجب أن يكون بين 0 و100.', 'error', 'assumptions.tax_rate_pct');
    }
  }

  return { ok: issues.length === 0, issues, warnings, normalized_context: context };
}

export function parseContextText(text: string): { ok: true; value: unknown; usedComments: boolean } | { ok: false; error: string } {
  const normalized = normalizeArabicDigits(text).replace(/^\uFEFF/, '');
  const stripped = stripJsonComments(normalized);
  const usedComments = stripped !== normalized;
  try {
    return { ok: true, value: JSON.parse(stripped), usedComments };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'JSON غير صالح.' };
  }
}

export function parseEstimate(raw: unknown): LLMEstimate {
  const parsed = llmEstimateSchema.parse(raw);
  return parsed as LLMEstimate;
}

export function estimateSchemaForPrompt(): string {
  return `{
  "schema_version": "1.0",
  "revenue_streams": [
    {
      "id": "string",
      "label_ar": "Arabic label",
      "units_base": 0,
      "units_low": 0,
      "units_high": 0,
      "unit": "unit name",
      "price": 0,
      "discount_pct": 0,
      "returns_pct": 0,
      "unit_cost": 0,
      "variable_selling_cost": 0,
      "confidence": 0.0,
      "source": "context | estimated",
      "rationale_ar": "Arabic rationale"
    }
  ],
  "cost_items": [
    {
      "id": "unique_id",
      "label_ar": "Arabic label",
      "category": "cogs | payroll | opex | one_time | capex",
      "amount": 0,
      "frequency": "monthly | yearly | one_time",
      "useful_life_years": 5,
      "salvage_value": 0,
      "confidence": 0.0,
      "source": "context | estimated",
      "rationale_ar": "Arabic rationale"
    }
  ],
  "payroll_roles": [
    {
      "id": "unique_id",
      "role": "role name",
      "count": 1,
      "monthly_cost": 0,
      "burden_pct": 0,
      "months": 12,
      "confidence": 0.0,
      "source": "context | estimated",
      "rationale_ar": "Arabic rationale"
    }
  ],
  "loan_balance": 0,
  "annual_rate_pct": 0,
  "tax_rate_pct": null,
  "monthly_weights": [0.4, 0.55, 0.7, 0.85, 1, 1, 1, 1, 1, 1, 1, 1],
  "sell_through_factors": [
    {"key": "demand_strength", "score": 0, "rationale_ar": "Arabic rationale"}
  ],
  "sell_through_estimates": {
    "available_units": 0,
    "expected_units_sold": 0,
    "average_days_to_first_sale": 0,
    "inventory_turnover": 0
  },
  "risks": [
    {"risk_ar": "Arabic risk", "category": "market | financial | legal | operational | currency | other", "probability": 0.0, "impact": "low | medium | high", "mitigation_ar": "Arabic mitigation"}
  ],
  "assumptions_used": [
    {"key": "string", "label_ar": "Arabic label", "value": "any", "source": "context | estimated", "confidence": 0.0}
  ],
  "warnings": [{"code": "W_...", "message_ar": "Arabic message", "severity": "info | warning | error"}],
  "model_self_confidence": 0.0,
  "feasibility_note_ar": "Arabic note",
  "change_analysis": [
    {"type": "price | cost | demand | competition | regulation | tax | capital | staffing | supplier | location | currency | product_mix | capacity | other", "description_ar": "Arabic", "old_value": "any", "new_value": "any", "direction": "up | down | same | other", "affected_fields": ["field"], "rationale_ar": "Arabic"}
  ]
}`;
}
