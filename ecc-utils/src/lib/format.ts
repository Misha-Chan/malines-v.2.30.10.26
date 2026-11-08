import type { CostCategory, CostFrequency, Impact, RiskCategory, SourceKind, Severity } from '../../shared/types';

const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'HUF', 'UGX', 'RWF', 'XOF', 'XAF']);

export function currencyDecimals(currency: string): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase()) ? 0 : 2;
}

function safeLocale(locale?: string): string {
  if (!locale) return 'en-US';
  try {
    return Intl.NumberFormat(locale).resolvedOptions().locale;
  } catch {
    return 'en-US';
  }
}

export function formatCurrency(
  value: number,
  currency: string,
  locale = 'en-US',
  digits: 'latin' | 'arabic' = 'latin',
): string {
  if (!Number.isFinite(value)) return '—';
  try {
    return new Intl.NumberFormat(safeLocale(locale), {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: currencyDecimals(currency),
      maximumFractionDigits: currencyDecimals(currency),
      numberingSystem: digits === 'arabic' ? 'arab' : 'latn',
    }).format(value);
  } catch {
    return `${value.toLocaleString('en-US')} ${currency}`;
  }
}

export function formatNumber(value: number, digits = 2, locale = 'en-US'): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(safeLocale(locale), {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatPercent(value: number, digits = 1, locale = 'en-US'): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(safeLocale(locale), {
    style: 'percent',
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value / 100);
}

export function formatProbability(value: number, locale = 'en-US'): string {
  return formatPercent(value * 100, 1, locale);
}

export function formatConfidence(value: number): string {
  if (value >= 0.75) return 'عالية';
  if (value >= 0.5) return 'متوسطة';
  return 'منخفضة';
}

export function confidenceGlyph(value: number): string {
  if (value >= 0.75) return '●';
  if (value >= 0.5) return '◐';
  return '○';
}

export function formatDate(value: string, locale = 'en-US'): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || '—';
  return new Intl.DateTimeFormat(safeLocale(locale), { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

export function formatDateTime(value: string, locale = 'en-US'): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || '—';
  return new Intl.DateTimeFormat(safeLocale(locale), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatSigned(value: number, currency: string, locale = 'en-US'): string {
  const formatted = formatCurrency(Math.abs(value), currency, locale);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `−${formatted}`;
  return formatted;
}

export function formatSignedPercent(value: number, locale = 'en-US'): string {
  const formatted = formatPercent(Math.abs(value), 1, locale);
  if (value > 0) return `▲ ${formatted}`;
  if (value < 0) return `▼ ${formatted}`;
  return formatted;
}

export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    viable: 'مجدي',
    marginal: 'هامشي',
    not_viable: 'غير مجدي',
    insufficient_capital: 'رأس المال غير كافٍ',
    insufficient_data: 'بيانات غير كافية',
  };
  return labels[status] ?? status;
}

export function statusTone(status: string): 'good' | 'warn' | 'bad' | 'neutral' {
  if (status === 'viable') return 'good';
  if (status === 'marginal') return 'warn';
  if (status === 'not_viable' || status === 'insufficient_capital') return 'bad';
  return 'neutral';
}

export function impactLabel(impact: Impact): string {
  return impact === 'high' ? 'مرتفع' : impact === 'medium' ? 'متوسط' : 'منخفض';
}

export function riskCategoryLabel(category: RiskCategory): string {
  const labels: Record<RiskCategory, string> = {
    market: 'سوق',
    financial: 'مالي',
    legal: 'قانوني',
    operational: 'تشغيلي',
    currency: 'عملة',
    other: 'أخرى',
  };
  return labels[category] ?? category;
}

export function costCategoryLabel(category: CostCategory): string {
  const labels: Record<CostCategory, string> = {
    cogs: 'تكلفة البضاعة',
    payroll: 'رواتب',
    opex: 'تشغيلية',
    one_time: 'مرة واحدة',
    capex: 'رأسمالية',
  };
  return labels[category] ?? category;
}

export function frequencyLabel(frequency: CostFrequency): string {
  const labels: Record<CostFrequency, string> = {
    monthly: 'شهري',
    yearly: 'سنوي',
    one_time: 'مرة واحدة',
  };
  return labels[frequency] ?? frequency;
}

export function sourceLabel(source: SourceKind): string {
  return source === 'context' ? 'من السياق' : 'تقدير';
}

export function severityLabel(severity: Severity): string {
  return severity === 'error' ? 'خطأ' : severity === 'warning' ? 'تحذير' : 'معلومة';
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
}
