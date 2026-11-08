import crypto from 'node:crypto';
import type {
  AnalysisInput,
  AnalysisResult,
  AnalyzeResponse,
  ContextJson,
  EstimateWarning,
  LLMEstimate,
  Scenario,
  YearRun,
} from '../shared/types';
import { changeTextSchema, parseEstimate, requestInputSchema, validateContext } from '../shared/schema';
import { buildRepairPrompt, buildYearPrompt, scanPromptInjection } from '../shared/prompts';
import { calculateResult } from '../shared/calculator';
import { generateJson, LLMError } from './llm';
import {
  getScenario,
  loadSettings,
  saveScenario,
  scenarioFromInput,
} from './storage';

function randomId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function hashPrompt(system: string, user: string): string {
  return `sha256:${crypto.createHash('sha256').update(system).update('\n---\n').update(user).digest('hex')}`;
}

function zodErrors(error: unknown): string[] {
  if (error && typeof error === 'object' && 'issues' in error) {
    const issues = (error as { issues?: Array<{ path?: Array<string | number>; message?: string }> }).issues ?? [];
    return issues.map((issue) => `${issue.path?.join('.') || 'root'}: ${issue.message ?? 'قيمة غير صالحة'}`);
  }
  return [error instanceof Error ? error.message : String(error)];
}

function failure(code: string, message_ar: string, details?: string, retryable = false): AnalyzeResponse {
  return { ok: false, error: { code, message_ar, details, retryable } };
}

function warning(code: string, message_ar: string, severity: EstimateWarning['severity'] = 'warning'): EstimateWarning {
  return { code, message_ar, severity };
}

function mergeWarnings(...groups: EstimateWarning[][]): EstimateWarning[] {
  const seen = new Set<string>();
  const result: EstimateWarning[] = [];
  for (const group of groups) {
    for (const item of group) {
      const key = `${item.code}:${item.message_ar}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

function estimateValueErrors(estimate: LLMEstimate, year: number): string[] {
  const errors: string[] = [];
  for (const stream of estimate.revenue_streams ?? []) {
    if (!Number.isFinite(stream.price) || (year > 1 ? stream.price <= 0 : stream.price < 0)) {
      errors.push(`revenue_streams.${stream.id}.price: يجب أن يكون السعر أكبر من صفر.`);
    }
    if (!Number.isFinite(stream.unit_cost) || stream.unit_cost < 0) {
      errors.push(`revenue_streams.${stream.id}.unit_cost: تكلفة الوحدة لا يمكن أن تكون سالبة.`);
    }
    if ([stream.units_base, stream.units_low, stream.units_high].some((value) => !Number.isFinite(value) || value < 0)) {
      errors.push(`revenue_streams.${stream.id}: الكميات يجب أن تكون أرقامًا غير سالبة.`);
    }
  }
  for (const item of estimate.cost_items ?? []) {
    if (!Number.isFinite(item.amount) || item.amount < 0) {
      errors.push(`cost_items.${item.id}.amount: المبلغ لا يمكن أن يكون سالبًا.`);
    }
  }
  if (!Number.isFinite(estimate.loan_balance) || estimate.loan_balance < 0) {
    errors.push('loan_balance: رصيد القرض لا يمكن أن يكون سالبًا.');
  }
  if (!Number.isFinite(estimate.annual_rate_pct) || estimate.annual_rate_pct < 0) {
    errors.push('annual_rate_pct: معدل الفائدة لا يمكن أن يكون سالبًا.');
  }
  return errors;
}

async function getEstimate(
  settings: Awaited<ReturnType<typeof loadSettings>>,
  prompt: { system: string; user: string },
): Promise<{ estimate: LLMEstimate; raw: string; meta: { provider: 'api' | 'ollama'; model: string; latency_ms: number; input_tokens?: number; output_tokens?: number }; repair_attempts: number }> {
  let lastRaw = '';
  let lastErrors: string[] = [];
  let repairAttempts = 0;
  let totalLatency = 0;
  let model = settings.provider === 'ollama' ? settings.ollama_model : settings.api_model;
  let inputTokens: number | undefined;
  let outputTokens: number | undefined;

  for (let attempt = 0; attempt <= settings.max_repair_attempts; attempt += 1) {
    try {
      const result = attempt === 0
        ? await generateJson(settings, prompt.system, prompt.user)
        : await generateJson(settings, prompt.system, buildRepairPrompt(lastRaw, lastErrors).user);
      totalLatency += result.latencyMs;
      model = result.model;
      inputTokens = (inputTokens ?? 0) + (result.usage?.inputTokens ?? 0);
      outputTokens = (outputTokens ?? 0) + (result.usage?.outputTokens ?? 0);
      lastRaw = result.raw;
      try {
        const estimate = parseEstimate(result.json);
        return {
          estimate,
          raw: result.raw,
          meta: {
            provider: result.provider,
            model: result.model,
            latency_ms: totalLatency,
            input_tokens: inputTokens || undefined,
            output_tokens: outputTokens || undefined,
          },
          repair_attempts: repairAttempts,
        };
      } catch (error) {
        lastErrors = zodErrors(error);
        repairAttempts += 1;
        if (attempt >= settings.max_repair_attempts) {
          throw new LLMError(
            'E_LLM_BAD_JSON',
            `استجابة النموذج لا تطابق المخطط بعد ${settings.max_repair_attempts} محاولات إصلاح.`,
            false,
          );
        }
      }
    } catch (error) {
      if (error instanceof LLMError && error.code === 'E_LLM_BAD_JSON') {
        lastRaw = error.raw ?? lastRaw;
        lastErrors = [error.message];
        repairAttempts += 1;
        if (attempt >= settings.max_repair_attempts) throw error;
        continue;
      }
      throw error;
    }
  }

  throw new LLMError('E_LLM_BAD_JSON', 'تعذر الحصول على استجابة JSON صالحة من النموذج.', false);
}

export async function analyze(input: AnalysisInput): Promise<AnalyzeResponse> {
  const requestParsed = requestInputSchema.safeParse(input);
  if (!requestParsed.success) {
    return failure('E_INPUT_SCHEMA', 'المدخلات غير صالحة.', zodErrors(requestParsed.error).join('\n'));
  }
  const requestText = requestParsed.data.request_text;
  const validation = validateContext(requestParsed.data.context);
  if (!validation.ok) {
    return failure(
      'E_INPUT_SCHEMA',
      'ملف السياق يحتوي على أخطاء يجب تصحيحها قبل التحليل.',
      validation.issues.map((issue) => issue.message_ar).join('\n'),
    );
  }
  const context = validation.normalized_context as ContextJson;
  const year = Math.max(1, Math.min(10, Math.round(input.year ?? 1)));
  if ((input.year ?? 1) > 10) {
    return failure('E_MAX_YEARS', 'الحد الأقصى لسلسلة السنوات هو 10 سنوات.');
  }

  const injection = scanPromptInjection(context);
  const warnings: EstimateWarning[] = [
    ...validation.warnings.map((issue) => warning(issue.code, issue.message_ar, issue.severity)),
  ];
  if (injection.length > 0) {
    warnings.push(
      warning(
        'E_PROMPT_INJECTION_SUSPECTED',
        'تم رصد نص يشبه محاولة حقن أوامر داخل ملف السياق. تم التعامل معه كبيانات فقط.',
        'warning',
      ),
    );
  }

  const settings = await loadSettings();
  const scenarioId = input.scenario_id || randomId('sc');
  const existingScenario = input.scenario_id ? await getScenario(input.scenario_id) : null;
  const scenario = scenarioFromInput(scenarioId, requestText, context, existingScenario);

  let estimate: LLMEstimate;
  let llmMeta: { provider: 'api' | 'ollama'; model: string; latency_ms: number; input_tokens?: number; output_tokens?: number };
  let repairAttempts = 0;
  let promptHash = '';
  let raw = '';

  const priorYear = input.prior_year ?? null;
  const changeText = input.change_text?.trim() || null;

  if (year > 1) {
    if (!priorYear) {
      return failure('E_YEAR2_NO_BASELINE', 'أكمل تحليل السنة الأولى أولًا.');
    }
    if (priorYear.year !== year - 1) {
      return failure('E_YEAR2_NO_BASELINE', `السنة السابقة يجب أن تكون السنة ${year - 1}.`);
    }
    if (changeText) {
      const changeParsed = changeTextSchema.safeParse(changeText);
      if (!changeParsed.success) {
        return failure('E_YEAR2_EMPTY_CHANGE', changeParsed.error.issues[0]?.message ?? 'اذكر التغيير أو اختر "لا شيء تغيّر".');
      }
    }
    if (!changeText) {
      // Carry the prior estimate forward, but never leak a previous year's change
      // analysis into a no-change year.
      estimate = structuredClone(priorYear.estimate);
      estimate.change_analysis = [];
      estimate.warnings = (estimate.warnings ?? []).filter((item) => item.code !== 'W_AMBIGUOUS_CHANGE');
      estimate.assumptions_used = (estimate.assumptions_used ?? []).filter(
        (item) => item.key !== 'carry_forward_no_change',
      );
      estimate.assumptions_used.push({
        key: 'carry_forward_no_change',
        label_ar: 'ترحيل السنة السابقة دون تغيير',
        value: `Y${year - 1} → Y${year}`,
        source: 'context',
        confidence: 1,
      });
      llmMeta = {
        provider: priorYear.llm.provider,
        model: priorYear.llm.model,
        latency_ms: 0,
        input_tokens: 0,
        output_tokens: 0,
      };
      promptHash = hashPrompt('NO_CHANGE', JSON.stringify(priorYear.result));
      warnings.push(warning('W_NO_CHANGE_CARRY_FORWARD', 'تم ترحيل السنة السابقة حرفيًا مع الأرصدة الافتتاحية دون تغيير.', 'info'));
    } else {
      const prompt = buildYearPrompt({ ...input, request_text: requestText, context, year, prior_year: priorYear, change_text: changeText });
      promptHash = hashPrompt(prompt.system, prompt.user);
      if (prompt.injection_findings.length > 0) {
        warnings.push(warning('E_PROMPT_INJECTION_SUSPECTED', 'تم رصد نص مشبوه في سياق السنة الجديدة.', 'warning'));
      }
      try {
        const generated = await getEstimate(settings, prompt);
        estimate = generated.estimate;
        llmMeta = generated.meta;
        repairAttempts = generated.repair_attempts;
        raw = generated.raw;
      } catch (error) {
        if (error instanceof LLMError) return failure(error.code, error.message, undefined, error.retryable);
        return failure('E_LLM_UNKNOWN', error instanceof Error ? error.message : 'فشل استدعاء النموذج.');
      }
      const valueErrors = estimateValueErrors(estimate, year);
      if (valueErrors.length > 0) {
        return failure(
          'E_INVALID_CHANGE',
          'التغيير المطلوب أنتج تقديرًا غير صالح. عدّل نص التغيير أو أعد المحاولة.',
          valueErrors.join('\n'),
          true,
        );
      }
      if (!estimate.change_analysis || estimate.change_analysis.length === 0) {
        warnings.push(warning(
          'W_AMBIGUOUS_CHANGE',
          'النموذج لم يُرجع تحليلًا للتغيير. راجع التقدير أو أعد صياغة التغيير بشكل أكثر تحديدًا.',
          'warning',
        ));
      } else if (estimate.change_analysis.every((item) => !item.affected_fields || item.affected_fields.length === 0)) {
        warnings.push(warning(
          'W_AMBIGUOUS_CHANGE',
          'تحليل التغيير لا يحدد الحقول المتأثرة؛ قد يكون التغيير غير واضح.',
          'warning',
        ));
      }
    }
  } else {
    const prompt = buildYearPrompt({ ...input, request_text: requestText, context, year: 1, prior_year: null, change_text: null });
    promptHash = hashPrompt(prompt.system, prompt.user);
    try {
      const generated = await getEstimate(settings, prompt);
      estimate = generated.estimate;
      llmMeta = generated.meta;
      repairAttempts = generated.repair_attempts;
      raw = generated.raw;
    } catch (error) {
      if (error instanceof LLMError) return failure(error.code, error.message, undefined, error.retryable);
      return failure('E_LLM_UNKNOWN', error instanceof Error ? error.message : 'فشل استدعاء النموذج.');
    }
    const valueErrors = estimateValueErrors(estimate, 1);
    if (valueErrors.length > 0) {
      return failure('E_CALC_INVALID', 'التقدير يحتوي على قيم سالبة أو غير صالحة للحساب.', valueErrors.join('\n'), true);
    }
  }

  const runId = randomId('run');
  const result: AnalysisResult = calculateResult(context, estimate, {
    year,
    scenario_id: scenarioId,
    run_id: runId,
    prior_year: priorYear,
    validation_warnings: warnings,
  });

  const finalWarnings = mergeWarnings(result.warnings, warnings);
  result.warnings = finalWarnings;

  const yearRun: YearRun = {
    year,
    change_text: changeText,
    created_at: new Date().toISOString(),
    prompt_hash: promptHash,
    llm: {
      provider: llmMeta.provider,
      model: llmMeta.model,
      latency_ms: llmMeta.latency_ms,
      input_tokens: llmMeta.input_tokens,
      output_tokens: llmMeta.output_tokens,
    },
    estimate,
    result,
  };

  const years = scenario.years.filter((run) => run.year !== year);
  years.push(yearRun);
  years.sort((a, b) => a.year - b.year);
  scenario.years = years;
  scenario.updated_at = new Date().toISOString();
  await saveScenario(scenario);

  return {
    ok: true,
    result,
    estimate,
    year_run: yearRun,
    scenario,
    warnings: finalWarnings,
    meta: {
      provider: llmMeta.provider,
      model: llmMeta.model,
      latency_ms: llmMeta.latency_ms,
      repair_attempts: repairAttempts,
      input_tokens: llmMeta.input_tokens,
      output_tokens: llmMeta.output_tokens,
    },
  };
}
