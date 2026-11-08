export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type ProviderName = 'ollama' | 'api';

export interface ContextMeta {
  request_id?: string;
  created_at?: string;
  language?: string;
  currency?: string;
  locale?: string;
}

export interface ContextEntity {
  name?: string;
  type?: 'startup' | 'company' | 'individual' | 'ngo' | string;
  legal_form?: string | null;
  owner_experience_years?: number;
  credit_rating?: string | null;
  existing_debts?: number;
}

export interface ContextLocation {
  country?: string;
  country_code?: string;
  city?: string;
  region?: string | null;
  market_scope?: 'local' | 'national' | 'online' | 'international' | string;
}

export interface ContextTimeline {
  request_date?: string;
  planned_start_date?: string;
  horizon_months?: number;
  fiscal_year_start_month?: number;
}

export interface ContextAsset {
  name?: string;
  value?: number;
  liquid?: boolean;
}

export interface ContextInventoryItem {
  name?: string;
  units?: number;
  unit_cost?: number;
}

export interface ContextHuman {
  role?: string;
  count?: number;
  monthly_cost?: number;
}

export interface ContextLicense {
  name?: string;
  obtained?: boolean;
  cost?: number;
  lead_time_days?: number;
}

export interface ContextSupplier {
  name?: string;
  reliability?: number;
  payment_terms_days?: number;
}

export interface ContextPremises {
  owned?: boolean;
  monthly_rent?: number;
  size_sqm?: number;
}

export interface ContextResources {
  cash?: number;
  assets?: ContextAsset[];
  inventory?: ContextInventoryItem[];
  human?: ContextHuman[];
  licenses?: ContextLicense[];
  suppliers?: ContextSupplier[];
  premises?: ContextPremises;
}

export interface ContextCompetitor {
  name?: string;
  strength?: 'low' | 'medium' | 'high' | string;
  price_position?: 'low' | 'mid' | 'high' | string;
}

export interface ContextPricePoint {
  product?: string;
  price?: number;
  currency?: string;
}

export interface ContextMarket {
  target_customers?: string;
  competitors?: ContextCompetitor[];
  price_points?: ContextPricePoint[];
  known_demand_notes?: string;
}

export interface ContextConstraints {
  max_external_funding?: number;
  regulations?: string[];
  must_break_even_months?: number | null;
}

export interface ContextAssumptions {
  inflation_rate_pct?: number | null;
  tax_rate_pct?: number | null;
  exchange_rates?: Record<string, number>;
}

export interface ContextJson {
  schema_version?: string;
  meta?: ContextMeta;
  entity?: ContextEntity;
  location?: ContextLocation;
  timeline?: ContextTimeline;
  resources?: ContextResources;
  market?: ContextMarket;
  constraints?: ContextConstraints;
  assumptions?: ContextAssumptions;
  notes?: string;
  [key: string]: unknown;
}

export type CostCategory = 'cogs' | 'payroll' | 'opex' | 'one_time' | 'capex';
export type CostFrequency = 'monthly' | 'yearly' | 'one_time';
export type SourceKind = 'context' | 'estimated';
export type RiskCategory = 'market' | 'financial' | 'legal' | 'operational' | 'currency' | 'other';
export type Impact = 'low' | 'medium' | 'high';
export type Severity = 'info' | 'warning' | 'error';

export interface RevenueStreamEstimate {
  id: string;
  label_ar: string;
  units_base: number;
  units_low: number;
  units_high: number;
  unit: string;
  price: number;
  discount_pct: number;
  returns_pct: number;
  unit_cost: number;
  variable_selling_cost: number;
  confidence: number;
  source: SourceKind;
  rationale_ar: string;
}

export interface CostItemEstimate {
  id: string;
  label_ar: string;
  category: CostCategory;
  amount: number;
  frequency: CostFrequency;
  useful_life_years?: number;
  salvage_value?: number;
  confidence: number;
  source: SourceKind;
  rationale_ar: string;
}

export interface PayrollRoleEstimate {
  id: string;
  role: string;
  count: number;
  monthly_cost: number;
  burden_pct: number;
  months?: number;
  confidence: number;
  source: SourceKind;
  rationale_ar: string;
}

export interface SellThroughFactorEstimate {
  key:
    | 'demand_strength'
    | 'price_competitiveness'
    | 'competition_intensity'
    | 'regulatory_ease'
    | 'capital_runway'
    | 'operator_experience'
    | 'supply_reliability'
    | 'macro_conditions';
  score: number;
  rationale_ar: string;
}

export interface SellThroughEstimate {
  available_units?: number;
  expected_units_sold?: number;
  average_days_to_first_sale?: number;
  inventory_turnover?: number;
}

export interface RiskEstimate {
  risk_ar: string;
  category: RiskCategory;
  probability: number;
  impact: Impact;
  mitigation_ar: string;
}

export interface AssumptionUsed {
  key: string;
  label_ar: string;
  value: JsonValue;
  source: SourceKind;
  confidence: number;
}

export interface ChangeAnalysisItem {
  type: string;
  description_ar: string;
  old_value: JsonValue;
  new_value: JsonValue;
  direction: 'up' | 'down' | 'same' | 'other';
  affected_fields: string[];
  rationale_ar: string;
}

export interface EstimateWarning {
  code: string;
  message_ar: string;
  severity: Severity;
}

export interface LLMEstimate {
  schema_version: '1.0';
  revenue_streams: RevenueStreamEstimate[];
  cost_items: CostItemEstimate[];
  payroll_roles: PayrollRoleEstimate[];
  loan_balance: number;
  annual_rate_pct: number;
  tax_rate_pct: number | null;
  monthly_weights: number[];
  sell_through_factors: SellThroughFactorEstimate[];
  sell_through_estimates: SellThroughEstimate;
  risks: RiskEstimate[];
  assumptions_used: AssumptionUsed[];
  warnings: EstimateWarning[];
  model_self_confidence: number;
  feasibility_note_ar: string;
  change_analysis: ChangeAnalysisItem[];
}

export interface ResultRevenueStream {
  id: string;
  label_ar: string;
  units: number;
  unit: string;
  net_price: number;
  unit_cost: number;
  amount: number;
  share_pct: number;
  confidence: number;
  source: SourceKind;
  rationale_ar: string;
}

export interface ResultRevenue {
  streams: ResultRevenueStream[];
  total: number;
  low: number;
  high: number;
  confidence: number;
}

export interface ResultCostItem {
  id: string;
  label_ar: string;
  category: CostCategory;
  amount: number;
  frequency: CostFrequency;
  confidence: number;
  source: SourceKind;
  rationale_ar: string;
}

export interface ResultCosts {
  cogs: number;
  payroll: number;
  recurring_opex: number;
  one_time: number;
  depreciation: number;
  interest: number;
  tax: number;
  total: number;
  items: ResultCostItem[];
}

export interface ResultProfit {
  gross: number;
  ebitda: number;
  ebit: number;
  net: number;
  gross_margin_pct: number;
  net_margin_pct: number;
  confidence: number;
}

export interface ResultLoss {
  expected_loss: number;
  worst_case_loss: number;
  probability_of_loss: number;
  pessimistic_net: number;
  base_net: number;
  optimistic_net: number;
}

export interface ResultSellThroughFactor {
  key: SellThroughFactorEstimate['key'];
  label_ar: string;
  score: number;
  weight: number;
  rationale_ar: string;
}

export interface ResultSellThrough {
  probability: number;
  expected_units_sold: number;
  available_units: number;
  ratio: number;
  average_days_to_first_sale: number;
  inventory_turnover: number;
  factors: ResultSellThroughFactor[];
}

export interface ResultBreakEven {
  units: number | null;
  revenue: number | null;
  months: number | null;
  contribution_per_unit: number;
}

export interface CashflowMonth {
  month: number;
  label: string;
  inflow: number;
  outflow: number;
  net: number;
  cumulative: number;
}

export interface ResultKpis {
  roi_pct: number;
  payback_months: number;
  cash_runway_months: number;
  revenue_per_employee: number;
}

export interface ResultConfidence {
  overall: number;
  data_completeness: number;
  estimate_agreement: number;
  level: 'high' | 'medium' | 'low';
}

export interface Feasibility {
  status: 'viable' | 'marginal' | 'not_viable' | 'insufficient_capital' | 'insufficient_data';
  minimum_capital_estimate: number;
  capital_gap: number;
  summary_ar: string;
}

export interface AnalysisResult {
  schema_version: '1.0';
  run_id: string;
  scenario: {
    id: string;
    year: number;
    period: { start: string; end: string };
    currency: string;
    country: string;
    country_code: string;
  };
  feasibility: Feasibility;
  revenue: ResultRevenue;
  costs: ResultCosts;
  profit: ResultProfit;
  loss: ResultLoss;
  sell_through: ResultSellThrough;
  break_even: ResultBreakEven;
  cashflow_monthly: CashflowMonth[];
  risks: RiskEstimate[];
  kpis: ResultKpis;
  change_analysis: ChangeAnalysisItem[];
  assumptions_used: AssumptionUsed[];
  warnings: EstimateWarning[];
  confidence: ResultConfidence;
  opening_cash: number;
  ending_cash: number;
  carry_forward: CarryForwardBalances;
}

export interface CarryForwardBalances {
  opening_cash: number;
  inventory_units: number;
  inventory_value: number;
  fixed_assets_net: number;
  loan_balance: number;
  receivables: number;
  payables: number;
}

export interface YearRun {
  year: number;
  change_text: string | null;
  created_at: string;
  prompt_hash: string;
  llm: {
    provider: ProviderName;
    model: string;
    latency_ms: number;
    input_tokens?: number;
    output_tokens?: number;
  };
  estimate: LLMEstimate;
  result: AnalysisResult;
}

export interface Scenario {
  id: string;
  created_at: string;
  updated_at: string;
  request_text: string;
  context: ContextJson;
  years: YearRun[];
}

export interface AnalysisInput {
  request_text: string;
  context: ContextJson;
  year?: number;
  prior_year?: YearRun | null;
  change_text?: string | null;
  scenario_id?: string;
}

export interface AnalyzeSuccess {
  ok: true;
  result: AnalysisResult;
  estimate: LLMEstimate;
  year_run: YearRun;
  scenario: Scenario;
  warnings: EstimateWarning[];
  meta: {
    provider: ProviderName;
    model: string;
    latency_ms: number;
    repair_attempts: number;
    input_tokens?: number;
    output_tokens?: number;
  };
}

export interface AnalyzeFailure {
  ok: false;
  error: {
    code: string;
    message_ar: string;
    details?: string;
    retryable?: boolean;
  };
}

export type AnalyzeResponse = AnalyzeSuccess | AnalyzeFailure;

export interface ValidationIssue {
  code: string;
  message_ar: string;
  severity: Severity;
  path?: string;
}

export interface ValidationReport {
  ok: boolean;
  issues: ValidationIssue[];
  warnings: ValidationIssue[];
  normalized_context: ContextJson;
}

export interface AppSettings {
  provider: ProviderName;
  api_base_url: string;
  api_key: string;
  api_model: string;
  ollama_base_url: string;
  ollama_model: string;
  temperature: number;
  seed: number;
  timeout_ms: number;
  max_repair_attempts: number;
  max_output_tokens: number;
  locale_digits: 'latin' | 'arabic';
}

export interface PublicSettings extends Omit<AppSettings, 'api_key'> {
  has_api_key: boolean;
}

export interface StoredScenarioSummary {
  id: string;
  request_text: string;
  entity_name: string;
  country: string;
  currency: string;
  years: number;
  updated_at: string;
}

export interface AppInfo {
  version: string;
  platform: string;
}
