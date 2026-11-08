import type {
  AnalysisResult,
  CarryForwardBalances,
  ContextJson,
  CostItemEstimate,
  LLMEstimate,
  ResultCostItem,
  ResultRevenueStream,
  ResultSellThroughFactor,
  RevenueStreamEstimate,
  SellThroughFactorEstimate,
  YearRun,
} from './types';

const SELL_THROUGH_WEIGHTS: Record<SellThroughFactorEstimate['key'], number> = {
  demand_strength: 0.25,
  price_competitiveness: 0.15,
  competition_intensity: 0.1,
  regulatory_ease: 0.1,
  capital_runway: 0.15,
  operator_experience: 0.1,
  supply_reliability: 0.1,
  macro_conditions: 0.05,
};

const SELL_THROUGH_LABELS: Record<SellThroughFactorEstimate['key'], string> = {
  demand_strength: 'قوة الطلب',
  price_competitiveness: 'تنافسية السعر',
  competition_intensity: 'شدة المنافسة',
  regulatory_ease: 'سهولة الترخيص والامتثال',
  capital_runway: 'كفاية رأس المال',
  operator_experience: 'خبرة صاحب المشروع',
  supply_reliability: 'موثوقية الموردين',
  macro_conditions: 'الظروف الاقتصادية العامة',
};

const DEFAULT_RAMP = [0.4, 0.55, 0.7, 0.85, 1, 1, 1, 1, 1, 1, 1, 1];

export interface CalculationOptions {
  year: number;
  scenario_id: string;
  run_id: string;
  prior_year?: YearRun | null;
  validation_warnings?: Array<{ code: string; message_ar: string; severity: 'info' | 'warning' | 'error' }>;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function safeNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function safeDivide(numerator: number, denominator: number, fallback = 0): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return fallback;
  return numerator / denominator;
}

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const abs = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * abs);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-abs * abs);
  return sign * y;
}

export function normalCdf(x: number): number {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}

export function logisticSellThrough(score: number): number {
  return clamp(1 / (1 + Math.exp(-(score - 5.5) / 1.2)), 0.02, 0.98);
}

function parseDate(value: string | undefined, fallback: Date): Date {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function addMonths(date: Date, months: number): Date {
  const next = new Date(date.getTime());
  next.setMonth(next.getMonth() + months);
  return next;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function monthLabel(date: Date): string {
  return date.toISOString().slice(0, 7);
}

function normalizeWeights(weights: number[], months: number): number[] {
  const source = weights.filter((value) => Number.isFinite(value) && value >= 0);
  const base = source.length > 0 ? source : DEFAULT_RAMP;
  const result: number[] = [];
  for (let index = 0; index < months; index += 1) {
    result.push(base[index] ?? 1);
  }
  const total = result.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return Array.from({ length: months }, () => 1 / months);
  return result.map((value) => value / total);
}

function streamUnits(stream: RevenueStreamEstimate, key: 'base' | 'low' | 'high'): number {
  const base = Math.max(0, safeNumber(stream.units_base));
  if (key === 'low') return Math.max(0, safeNumber(stream.units_low, base * 0.7));
  if (key === 'high') return Math.max(0, safeNumber(stream.units_high, base * 1.3));
  return base;
}

function netPrice(stream: RevenueStreamEstimate): number {
  const price = Math.max(0, safeNumber(stream.price));
  const discount = clamp(safeNumber(stream.discount_pct), 0, 100);
  const returns = clamp(safeNumber(stream.returns_pct), 0, 100);
  return price * (1 - discount / 100) * (1 - returns / 100);
}

function streamRevenue(stream: RevenueStreamEstimate, units: number): number {
  return units * netPrice(stream);
}

function annualCostAmount(item: CostItemEstimate, months: number): number {
  const amount = Math.max(0, safeNumber(item.amount));
  if (item.frequency === 'monthly') return amount * months;
  if (item.frequency === 'yearly') return amount * (months / 12);
  return amount;
}

function confidenceFromStreams(streams: ResultRevenueStream[]): number {
  const total = streams.reduce((sum, stream) => sum + Math.max(0, stream.amount), 0);
  if (total <= 0) {
    return streams.length > 0 ? round(streams.reduce((sum, stream) => sum + stream.confidence, 0) / streams.length) : 0;
  }
  return round(streams.reduce((sum, stream) => sum + stream.confidence * Math.max(0, stream.amount), 0) / total);
}

function dataCompleteness(context: ContextJson): number {
  const checks = [
    Boolean(context.meta?.currency),
    Boolean(context.meta?.created_at),
    Boolean(context.location?.country),
    Boolean(context.location?.country_code),
    context.resources?.cash !== undefined,
    context.timeline?.horizon_months !== undefined,
    Boolean(context.entity?.name),
    Boolean(context.market?.target_customers),
    Boolean(context.constraints),
    context.assumptions?.tax_rate_pct !== undefined && context.assumptions?.tax_rate_pct !== null,
  ];
  return round(checks.filter(Boolean).length / checks.length);
}

function factorMap(factors: SellThroughFactorEstimate[]): Map<SellThroughFactorEstimate['key'], SellThroughFactorEstimate> {
  const map = new Map<SellThroughFactorEstimate['key'], SellThroughFactorEstimate>();
  for (const factor of factors) {
    if (factor && factor.key in SELL_THROUGH_WEIGHTS) map.set(factor.key, factor);
  }
  return map;
}

function buildSellThrough(estimate: LLMEstimate, context: ContextJson, totalUnits: number, totalCogs: number, openingInventoryValue: number, warnings: AnalysisResult['warnings']): AnalysisResult['sell_through'] {
  const map = factorMap(estimate.sell_through_factors ?? []);
  const factors: ResultSellThroughFactor[] = (Object.keys(SELL_THROUGH_WEIGHTS) as SellThroughFactorEstimate['key'][]).map((key) => {
    const found = map.get(key);
    if (!found) {
      warnings.push({
        code: 'W_MISSING_SELL_THROUGH_FACTOR',
        message_ar: `عامل البيع «${SELL_THROUGH_LABELS[key]}» غير موجود؛ استُخدمت درجة محايدة 5.`,
        severity: 'warning',
      });
    }
    return {
      key,
      label_ar: SELL_THROUGH_LABELS[key],
      score: found ? clamp(safeNumber(found.score, 5), 0, 10) : 5,
      weight: SELL_THROUGH_WEIGHTS[key],
      rationale_ar: found?.rationale_ar ?? 'لم يقدّم النموذج تبريرًا لهذا العامل؛ استُخدمت درجة محايدة.',
    };
  });
  // Competition is a negative factor: a high competition score must lower sell-through.
  const score = factors.reduce(
    (sum, factor) => sum + factor.weight * (factor.key === 'competition_intensity' ? 10 - factor.score : factor.score),
    0,
  );
  const probability = round(logisticSellThrough(score));

  const contextInventoryUnits = (context.resources?.inventory ?? []).reduce(
    (sum, item) => sum + Math.max(0, safeNumber(item.units)),
    0,
  );
  const fallbackAvailable = contextInventoryUnits > 0 ? contextInventoryUnits : totalUnits;
  const available = Math.max(
    0,
    safeNumber(estimate.sell_through_estimates?.available_units, fallbackAvailable),
  );
  const expected = Math.min(
    available > 0 ? available : totalUnits,
    Math.max(0, safeNumber(estimate.sell_through_estimates?.expected_units_sold, totalUnits)),
  );
  const ratio = available > 0 ? round(clamp(expected / available, 0, 1)) : 0;
  const averageDays = Math.max(0, safeNumber(estimate.sell_through_estimates?.average_days_to_first_sale, 0));
  const averageInventory = Math.max(0, openingInventoryValue + totalCogs);
  const turnover = Math.max(
    0,
    safeNumber(
      estimate.sell_through_estimates?.inventory_turnover,
      averageInventory > 0 ? totalCogs / averageInventory : 0,
    ),
  );

  return {
    probability,
    expected_units_sold: round(expected, 2),
    available_units: round(available, 2),
    ratio,
    average_days_to_first_sale: round(averageDays, 1),
    inventory_turnover: round(turnover, 2),
    factors,
  };
}

function buildCostItems(estimate: LLMEstimate, months: number): ResultCostItem[] {
  const items: ResultCostItem[] = [];
  for (const item of estimate.cost_items ?? []) {
    items.push({
      id: item.id,
      label_ar: item.label_ar,
      category: item.category,
      amount: round(annualCostAmount(item, months)),
      frequency: item.frequency,
      confidence: round(clamp(safeNumber(item.confidence, 0.5), 0, 1)),
      source: item.source ?? 'estimated',
      rationale_ar: item.rationale_ar ?? '',
    });
  }
  for (const role of estimate.payroll_roles ?? []) {
    const roleMonths = Math.max(0, safeNumber(role.months, months));
    const amount =
      Math.max(0, safeNumber(role.count)) *
      Math.max(0, safeNumber(role.monthly_cost)) *
      roleMonths *
      (1 + clamp(safeNumber(role.burden_pct), 0, 100) / 100);
    items.push({
      id: role.id,
      label_ar: role.role,
      category: 'payroll',
      amount: round(amount),
      frequency: 'monthly',
      confidence: round(clamp(safeNumber(role.confidence, 0.5), 0, 1)),
      source: role.source ?? 'estimated',
      rationale_ar: role.rationale_ar ?? '',
    });
  }
  return items;
}

function emptyCarryForward(): CarryForwardBalances {
  return {
    opening_cash: 0,
    inventory_units: 0,
    inventory_value: 0,
    fixed_assets_net: 0,
    loan_balance: 0,
    receivables: 0,
    payables: 0,
  };
}

export function calculateResult(context: ContextJson, estimate: LLMEstimate, options: CalculationOptions): AnalysisResult {
  const warnings: AnalysisResult['warnings'] = [];
  for (const warning of options.validation_warnings ?? []) warnings.push(warning);
  for (const warning of estimate.warnings ?? []) warnings.push(warning);

  const months = clamp(Math.round(safeNumber(context.timeline?.horizon_months, 12)), 1, 60);
  const currency = String(context.meta?.currency ?? 'USD').toUpperCase();
  const country = String(context.location?.country ?? '');
  const countryCode = String(context.location?.country_code ?? '').toUpperCase();
  const availableCash = Math.max(0, safeNumber(context.resources?.cash));
  const prior = options.prior_year;
  const priorResult = prior?.result;
  const openingCash = priorResult ? priorResult.ending_cash : availableCash;
  const openingInventoryUnits = Math.max(0, safeNumber(priorResult?.carry_forward?.inventory_units));
  const openingInventoryValue = Math.max(0, safeNumber(priorResult?.carry_forward?.inventory_value));
  const openingFixedAssetsNet = Math.max(0, safeNumber(priorResult?.carry_forward?.fixed_assets_net));
  const openingLoanBalance = Math.max(0, safeNumber(priorResult?.carry_forward?.loan_balance));
  const loanBalance = Math.max(0, safeNumber(estimate.loan_balance, openingLoanBalance));
  const annualRate = clamp(safeNumber(estimate.annual_rate_pct), 0, 100);
  const taxRate = clamp(
    safeNumber(estimate.tax_rate_pct, safeNumber(context.assumptions?.tax_rate_pct, 0)),
    0,
    100,
  );

  if (openingCash < 0) {
    warnings.push({
      code: 'W_NEGATIVE_OPENING_CASH',
      message_ar: 'الرصيد النقدي الافتتاحي سالب. يلزم تمويل إضافي قبل تشغيل السنة.',
      severity: 'warning',
    });
  }

  const streams: ResultRevenueStream[] = [];
  let totalRevenue = 0;
  let revenueLow = 0;
  let revenueHigh = 0;
  let totalCogs = 0;
  let cogsLow = 0;
  let cogsHigh = 0;
  let totalUnits = 0;
  let totalContribution = 0;

  for (const stream of estimate.revenue_streams ?? []) {
    const baseUnits = streamUnits(stream, 'base');
    const lowUnits = streamUnits(stream, 'low');
    const highUnits = streamUnits(stream, 'high');
    if (stream.units_low === undefined || stream.units_high === undefined) {
      warnings.push({
        code: 'W_MISSING_RANGE',
        message_ar: `المصدر «${stream.label_ar}» لا يحتوي تقديرًا منخفضًا/مرتفعًا كاملًا؛ اشتُق النطاق من القيمة الأساسية ±30%.`,
        severity: 'warning',
      });
    }
    const price = netPrice(stream);
    const amount = streamRevenue(stream, baseUnits);
    const unitCost = Math.max(0, safeNumber(stream.unit_cost));
    const variableCost = Math.max(0, safeNumber(stream.variable_selling_cost));
    totalRevenue += amount;
    revenueLow += streamRevenue(stream, lowUnits);
    revenueHigh += streamRevenue(stream, highUnits);
    totalCogs += baseUnits * unitCost;
    cogsLow += lowUnits * unitCost;
    cogsHigh += highUnits * unitCost;
    totalUnits += baseUnits;
    totalContribution += baseUnits * (price - unitCost - variableCost);
    streams.push({
      id: stream.id,
      label_ar: stream.label_ar,
      units: round(baseUnits, 2),
      unit: stream.unit || 'unit',
      net_price: round(price),
      unit_cost: round(unitCost),
      amount: round(amount),
      share_pct: 0,
      confidence: round(clamp(safeNumber(stream.confidence, 0.5), 0, 1)),
      source: stream.source ?? 'estimated',
      rationale_ar: stream.rationale_ar ?? '',
    });
  }

  for (const stream of streams) {
    stream.share_pct = totalRevenue > 0 ? round((stream.amount / totalRevenue) * 100, 2) : 0;
  }

  const costItems = buildCostItems(estimate, months);
  let payroll = 0;
  let recurringOpex = 0;
  let oneTime = 0;
  let capexTotal = 0;
  let depreciation = 0;

  for (const item of estimate.cost_items ?? []) {
    const amount = annualCostAmount(item, months);
    if (item.category === 'cogs') totalCogs += amount;
    else if (item.category === 'payroll') payroll += amount;
    else if (item.category === 'opex') recurringOpex += amount;
    else if (item.category === 'one_time') oneTime += amount;
    else if (item.category === 'capex') {
      capexTotal += amount;
      const life = Math.max(1, safeNumber(item.useful_life_years, 5));
      const salvage = Math.max(0, safeNumber(item.salvage_value, 0));
      depreciation += Math.max(0, amount - salvage) / life;
    }
  }

  const payrollRoles = estimate.payroll_roles ?? [];
  for (const role of payrollRoles) {
    const roleMonths = Math.max(0, safeNumber(role.months, months));
    payroll +=
      Math.max(0, safeNumber(role.count)) *
      Math.max(0, safeNumber(role.monthly_cost)) *
      roleMonths *
      (1 + clamp(safeNumber(role.burden_pct), 0, 100) / 100);
  }

  // If the model did not list payroll roles or payroll cost items, use the explicit human resources from context.
  const hasPayrollCostItem = (estimate.cost_items ?? []).some((item) => item.category === 'payroll');
  if (payrollRoles.length === 0 && !hasPayrollCostItem) {
    for (const human of context.resources?.human ?? []) {
      payroll +=
        Math.max(0, safeNumber(human.count)) *
        Math.max(0, safeNumber(human.monthly_cost)) *
        months;
    }
  }

  const interest = loanBalance * (annualRate / 100);
  const grossProfit = totalRevenue - totalCogs;
  const ebitda = grossProfit - payroll - recurringOpex;
  const ebit = ebitda - depreciation;
  const ebt = ebit - interest;
  const tax = Math.max(0, ebt) * (taxRate / 100);
  const netProfit = ebt - tax;
  const totalCosts = totalCogs + payroll + recurringOpex + oneTime;
  const grossMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const netMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  const netFor = (revenue: number, cogs: number): number => {
    const gross = revenue - cogs;
    const operating = gross - payroll - recurringOpex;
    const afterDepreciation = operating - depreciation;
    const beforeTax = afterDepreciation - interest;
    return beforeTax - Math.max(0, beforeTax) * (taxRate / 100);
  };
  // COGS is variable with units, so pair low revenue with low-volume COGS and high
  // revenue with high-volume COGS. Pairing low volume with high volume COGS would
  // double-count the pessimistic scenario and inflate worst-case loss.
  const pessimisticNet = netFor(revenueLow, cogsLow);
  const optimisticNet = netFor(revenueHigh, cogsHigh);
  if (optimisticNet < 0) {
    warnings.push({
      code: 'W_OPTIMISTIC_STILL_LOSS',
      message_ar: 'حتى السيناريو المتفائل ينتج صافي ربح سالبًا؛ احتمال الخسارة يقترب من 100%.',
      severity: 'warning',
    });
  }
  const mean = (pessimisticNet + 4 * netProfit + optimisticNet) / 6;
  const sd = Math.max(0, (optimisticNet - pessimisticNet) / 6);
  const probabilityOfLoss = sd > 0 ? round(clamp(normalCdf((0 - mean) / sd), 0, 1)) : mean < 0 ? 1 : 0;
  const expectedLoss = Math.max(0, -netProfit);
  const worstCaseLoss = Math.max(0, -pessimisticNet);

  const contributionPerUnit = totalUnits > 0 ? totalContribution / totalUnits : 0;
  const fixedCosts = payroll + recurringOpex + oneTime + depreciation + interest;
  const breakEvenUnits = contributionPerUnit > 0 ? fixedCosts / contributionPerUnit : null;
  const averageNetPrice = totalUnits > 0 ? totalRevenue / totalUnits : 0;
  const breakEvenRevenue = breakEvenUnits !== null ? breakEvenUnits * averageNetPrice : null;
  if (contributionPerUnit <= 0) {
    warnings.push({
      code: 'E_NEGATIVE_CONTRIBUTION',
      message_ar: 'هامش المساهمة لكل وحدة صفر أو سالب؛ لا يمكن حساب نقطة التعادل.',
      severity: 'warning',
    });
  }

  const weights = normalizeWeights(estimate.monthly_weights ?? [], months);
  const startDate = parseDate(context.timeline?.planned_start_date, new Date());
  const cashflow: AnalysisResult['cashflow_monthly'] = [];
  let cumulative = openingCash;
  let cumulativeNet = 0;
  let breakEvenMonths: number | null = null;
  let paybackMonths = 0;
  let firstNegativeMonth: number | null = null;
  for (let index = 0; index < months; index += 1) {
    const weight = weights[index] ?? 1 / months;
    const inflow = totalRevenue * weight;
    const cogsMonth = totalCogs * weight;
    const opexMonth = (payroll + recurringOpex) / months;
    const oneTimeMonth = index === 0 ? oneTime + capexTotal : 0;
    const taxMonth = tax / months;
    const debtServiceMonth = interest / months;
    const outflow = cogsMonth + opexMonth + oneTimeMonth + taxMonth + debtServiceMonth;
    const net = inflow - outflow;
    cumulative += net;
    cumulativeNet += net;
    if (breakEvenMonths === null && cumulativeNet >= 0) breakEvenMonths = index + 1;
    if (paybackMonths === 0 && cumulativeNet >= Math.max(0, openingCash)) paybackMonths = index + 1;
    if (firstNegativeMonth === null && cumulative < 0) firstNegativeMonth = index + 1;
    cashflow.push({
      month: index + 1,
      label: monthLabel(addMonths(startDate, index)),
      inflow: round(inflow),
      outflow: round(outflow),
      net: round(net),
      cumulative: round(cumulative),
    });
  }

  const endingCash = cashflow.length > 0 ? cashflow[cashflow.length - 1].cumulative : openingCash;
  const cashRunwayMonths = firstNegativeMonth ? Math.max(0, firstNegativeMonth - 1) : months;
  const sellThrough = buildSellThrough(estimate, context, totalUnits, totalCogs, openingInventoryValue, warnings);
  const avgUnitCost = totalUnits > 0 ? totalCogs / totalUnits : 0;
  const unsoldUnits = Math.max(0, sellThrough.available_units - sellThrough.expected_units_sold);
  const inventoryValue = unsoldUnits * avgUnitCost;
  const fixedAssetsNet = Math.max(0, openingFixedAssetsNet + capexTotal - depreciation);

  const initialInventoryCost = Math.max(
    0,
    openingInventoryValue ||
      (context.resources?.inventory ?? []).reduce(
        (sum, item) => sum + Math.max(0, safeNumber(item.units)) * Math.max(0, safeNumber(item.unit_cost)),
        0,
      ),
  );
  const monthlyFixed = (payroll + recurringOpex) / months;
  const minimumCapital = oneTime + capexTotal + 3 * monthlyFixed + initialInventoryCost;
  const capitalGap = Math.max(0, minimumCapital - Math.max(0, openingCash));
  let feasibilityStatus: AnalysisResult['feasibility']['status'];
  if (streams.length === 0) feasibilityStatus = 'insufficient_data';
  else if (minimumCapital > 0 && capitalGap > 0.25 * minimumCapital) feasibilityStatus = 'insufficient_capital';
  else if (netProfit < 0 && probabilityOfLoss >= 0.7) feasibilityStatus = 'not_viable';
  else if (netProfit >= 0 && (netMargin < 5 || probabilityOfLoss >= 0.4)) feasibilityStatus = 'marginal';
  else feasibilityStatus = 'viable';

  if (capitalGap > 0) {
    warnings.push({
      code: 'W_CAPITAL_INSUFFICIENT',
      message_ar: `رأس المال المتاح أقل من الحد الأدنى المقدر بمقدار ${Math.round(capitalGap).toLocaleString('en-US')} ${currency}.`,
      severity: 'warning',
    });
  }
  if (loanBalance > 0) {
    warnings.push({
      code: 'W_LOAN_PRINCIPAL_NOT_MODELED',
      message_ar: 'رصيد القرض مُرحّل كما هو؛ لم تُحسب دفعات أصل القرض لعدم توفر مدة القرض في التقدير.',
      severity: 'info',
    });
  }

  const defaultSummary =
    feasibilityStatus === 'insufficient_capital'
      ? `رأس المال المتاح لا يغطي الحد الأدنى المقدر. الفجوة التقريبية ${Math.round(capitalGap).toLocaleString('en-US')} ${currency}.`
      : feasibilityStatus === 'not_viable'
        ? 'النتيجة الأساسية خاسرة واحتمال الخسارة مرتفع. راجع الافتراضات أو أعد تصميم نموذج العمل.'
        : feasibilityStatus === 'marginal'
          ? 'المشروع قد يكون مجديًا لكن الهامش أو احتمال الخسارة عند حدود غير مريحة.'
          : feasibilityStatus === 'insufficient_data'
            ? 'لا توجد مصادر إيراد كافية لإنتاج تحليل جدوى موثوق.'
            : 'المؤشرات الأساسية إيجابية ضمن حدود الافتراضات المعلنة.';

  const dataScore = dataCompleteness(context);
  const estimateAgreement =
    totalRevenue > 0 ? round(1 - clamp((revenueHigh - revenueLow) / (2 * totalRevenue), 0, 1)) : 0;
  const modelConfidence = clamp(safeNumber(estimate.model_self_confidence, 0.5), 0, 1);
  let overallConfidence = round(0.5 * dataScore + 0.3 * estimateAgreement + 0.2 * modelConfidence);
  // Capital insufficiency makes the headline feasibility conclusion unreliable even
  // when the source data is complete. Keep the confidence in the low band and say why.
  if (feasibilityStatus === 'insufficient_capital') {
    overallConfidence = Math.min(overallConfidence, 0.49);
    warnings.push({
      code: 'W_LOW_CONFIDENCE',
      message_ar: 'الثقة منخفضة لأن رأس المال المتاح لا يغطي الحد الأدنى المقدر للتشغيل.',
      severity: 'warning',
    });
  } else if (overallConfidence < 0.5) {
    warnings.push({
      code: 'W_LOW_CONFIDENCE',
      message_ar: 'الثقة الإجمالية أقل من 0.5؛ راجع الافتراضات والبيانات الناقصة قبل الاعتماد على النتيجة.',
      severity: 'warning',
    });
  }
  const confidenceLevel = overallConfidence >= 0.75 ? 'high' : overallConfidence >= 0.5 ? 'medium' : 'low';

  const headcount = (estimate.payroll_roles ?? []).length
    ? (estimate.payroll_roles ?? []).reduce((sum, role) => sum + Math.max(0, safeNumber(role.count)), 0)
    : (context.resources?.human ?? []).reduce((sum, human) => sum + Math.max(0, safeNumber(human.count)), 0);

  const carryForward: CarryForwardBalances = {
    opening_cash: round(openingCash),
    inventory_units: round(unsoldUnits, 2),
    inventory_value: round(inventoryValue),
    fixed_assets_net: round(fixedAssetsNet),
    loan_balance: round(loanBalance),
    receivables: 0,
    payables: 0,
  };

  const periodStart = isoDate(startDate);
  const periodEnd = isoDate(addDays(addMonths(startDate, months), -1));

  return {
    schema_version: '1.0',
    run_id: options.run_id,
    scenario: {
      id: options.scenario_id,
      year: options.year,
      period: { start: periodStart, end: periodEnd },
      currency,
      country,
      country_code: countryCode,
    },
    feasibility: {
      status: feasibilityStatus,
      minimum_capital_estimate: round(minimumCapital),
      capital_gap: round(capitalGap),
      summary_ar: estimate.feasibility_note_ar || defaultSummary,
    },
    revenue: {
      streams,
      total: round(totalRevenue),
      low: round(revenueLow),
      high: round(revenueHigh),
      confidence: confidenceFromStreams(streams),
    },
    costs: {
      cogs: round(totalCogs),
      payroll: round(payroll),
      recurring_opex: round(recurringOpex),
      one_time: round(oneTime),
      depreciation: round(depreciation),
      interest: round(interest),
      tax: round(tax),
      total: round(totalCosts),
      items: costItems,
    },
    profit: {
      gross: round(grossProfit),
      ebitda: round(ebitda),
      ebit: round(ebit),
      net: round(netProfit),
      gross_margin_pct: round(grossMargin, 2),
      net_margin_pct: round(netMargin, 2),
      confidence: round(0.5 * confidenceFromStreams(streams) + 0.5 * modelConfidence),
    },
    loss: {
      expected_loss: round(expectedLoss),
      worst_case_loss: round(worstCaseLoss),
      probability_of_loss: probabilityOfLoss,
      pessimistic_net: round(pessimisticNet),
      base_net: round(netProfit),
      optimistic_net: round(optimisticNet),
    },
    sell_through: sellThrough,
    break_even: {
      units: breakEvenUnits !== null ? round(breakEvenUnits, 2) : null,
      revenue: breakEvenRevenue !== null ? round(breakEvenRevenue) : null,
      months: breakEvenMonths,
      contribution_per_unit: round(contributionPerUnit),
    },
    cashflow_monthly: cashflow,
    risks: estimate.risks ?? [],
    kpis: {
      roi_pct: openingCash > 0 ? round((netProfit / openingCash) * 100, 2) : 0,
      payback_months: paybackMonths,
      cash_runway_months: cashRunwayMonths,
      revenue_per_employee: round(safeDivide(totalRevenue, Math.max(1, headcount))),
    },
    change_analysis: estimate.change_analysis ?? [],
    assumptions_used: estimate.assumptions_used ?? [],
    warnings,
    confidence: {
      overall: overallConfidence,
      data_completeness: dataScore,
      estimate_agreement: estimateAgreement,
      level: confidenceLevel,
    },
    opening_cash: round(openingCash),
    ending_cash: round(endingCash),
    carry_forward: carryForward,
  };
}

export function createEmptyEstimate(): LLMEstimate {
  return {
    schema_version: '1.0',
    revenue_streams: [],
    cost_items: [],
    payroll_roles: [],
    loan_balance: 0,
    annual_rate_pct: 0,
    tax_rate_pct: null,
    monthly_weights: DEFAULT_RAMP,
    sell_through_factors: [],
    sell_through_estimates: {},
    risks: [],
    assumptions_used: [],
    warnings: [],
    model_self_confidence: 0.5,
    feasibility_note_ar: '',
    change_analysis: [],
  };
}

export function emptyCarryForwardBalances(): CarryForwardBalances {
  return emptyCarryForward();
}
