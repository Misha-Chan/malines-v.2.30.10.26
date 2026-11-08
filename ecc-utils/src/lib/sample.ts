import type { ContextJson } from '../../shared/types';

export const SAMPLE_CONTEXT: ContextJson = {
  schema_version: '1.0',
  meta: {
    request_id: 'req_2026_11_08_001',
    created_at: '2026-11-08T10:00:00+09:00',
    language: 'ar',
    currency: 'JPY',
    locale: 'ja-JP',
  },
  entity: {
    name: 'Kiy Motors',
    type: 'startup',
    legal_form: 'GK (Godō Kaisha)',
    owner_experience_years: 0,
    credit_rating: null,
    existing_debts: 0,
  },
  location: {
    country: 'Japan',
    country_code: 'JP',
    city: 'Tokyo',
    region: 'Kantō',
    market_scope: 'local',
  },
  timeline: {
    request_date: '2026-11-08',
    planned_start_date: '2027-01-01',
    horizon_months: 12,
    fiscal_year_start_month: 4,
  },
  resources: {
    cash: 200000,
    assets: [],
    inventory: [],
    human: [],
    licenses: [],
    suppliers: [],
    premises: { owned: false, monthly_rent: 0, size_sqm: 0 },
  },
  market: {
    target_customers: 'used-car buyers, 25–45, Tokyo',
    competitors: [],
    price_points: [],
    known_demand_notes: '',
  },
  constraints: {
    max_external_funding: 0,
    regulations: [],
    must_break_even_months: null,
  },
  assumptions: {
    inflation_rate_pct: null,
    tax_rate_pct: null,
    exchange_rates: {},
  },
  notes: 'Initial investment stated in the request.',
};

export const SAMPLE_REQUEST = `I want to start a Japanese car dealership in Tokyo.
Initial investment: 200,000 yen. I need a realistic view of whether this can work.`;

export const SAMPLE_CONTEXT_TEXT = JSON.stringify(SAMPLE_CONTEXT, null, 2);
