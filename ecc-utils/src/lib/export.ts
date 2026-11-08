import type { AnalysisResult, Scenario } from '../../shared/types';
import {
  costCategoryLabel,
  formatDate,
  formatNumber,
  frequencyLabel,
  impactLabel,
  riskCategoryLabel,
  sourceLabel,
  statusLabel,
} from './format';

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function row(cells: unknown[]): string {
  return cells.map(csvCell).join(',');
}

export function resultToCsv(result: AnalysisResult): string {
  const currency = result.scenario.currency;
  const lines: string[] = [];
  lines.push(row(['القسم', 'البند', 'القيمة', 'العملة/الوحدة', 'ملاحظات']));
  lines.push(row(['الملخص', 'المشروع', result.scenario.id, '', '']));
  lines.push(row(['الملخص', 'السنة', result.scenario.year, '', '']));
  lines.push(row(['الملخص', 'الفترة', `${formatDate(result.scenario.period.start)} → ${formatDate(result.scenario.period.end)}`, '', '']));
  lines.push(row(['الملخص', 'الحالة', statusLabel(result.feasibility.status), '', result.feasibility.summary_ar]));
  lines.push(row(['الملخص', 'الإيرادات', result.revenue.total, currency, '']));
  lines.push(row(['الملخص', 'صافي الربح', result.profit.net, currency, '']));
  lines.push(row(['الملخص', 'احتمال الخسارة', result.loss.probability_of_loss, '0..1', '']));
  lines.push(row(['الملخص', 'احتمال البيع', result.sell_through.probability, '0..1', '']));
  lines.push(row(['الملخص', 'الرصيد النقدي النهائي', result.ending_cash, currency, '']));
  lines.push('');
  lines.push(row(['الإيرادات', 'البند', 'الكمية', 'سعر الوحدة الصافي', 'الإجمالي', 'النسبة', 'الثقة', 'المصدر']));
  for (const stream of result.revenue.streams) {
    lines.push(
      row([
        'الإيرادات',
        stream.label_ar,
        stream.units,
        stream.net_price,
        stream.amount,
        `${formatNumber(stream.share_pct, 1)}%`,
        stream.confidence,
        sourceLabel(stream.source),
      ]),
    );
  }
  lines.push(row(['الإيرادات', 'الإجمالي', '', '', result.revenue.total, '100%', result.revenue.confidence, '']));
  lines.push('');
  lines.push(row(['التكاليف', 'البند', 'التصنيف', 'التكرار', 'المبلغ السنوي', 'الثقة', 'المصدر']));
  for (const item of result.costs.items) {
    lines.push(
      row([
        'التكاليف',
        item.label_ar,
        costCategoryLabel(item.category),
        frequencyLabel(item.frequency),
        item.amount,
        item.confidence,
        sourceLabel(item.source),
      ]),
    );
  }
  lines.push(row(['التكاليف', 'COGS', '', '', result.costs.cogs, '', '']));
  lines.push(row(['التكاليف', 'الرواتب', '', '', result.costs.payroll, '', '']));
  lines.push(row(['التكاليف', 'تشغيلية متكررة', '', '', result.costs.recurring_opex, '', '']));
  lines.push(row(['التكاليف', 'مرة واحدة', '', '', result.costs.one_time, '', '']));
  lines.push(row(['التكاليف', 'الإهلاك', '', '', result.costs.depreciation, '', '']));
  lines.push(row(['التكاليف', 'الفوائد', '', '', result.costs.interest, '', '']));
  lines.push(row(['التكاليف', 'الضريبة', '', '', result.costs.tax, '', '']));
  lines.push('');
  lines.push(row(['التدفق النقدي', 'الشهر', 'الداخل', 'الخارج', 'الصافي', 'التراكمي']));
  for (const month of result.cashflow_monthly) {
    lines.push(row(['التدفق النقدي', month.label, month.inflow, month.outflow, month.net, month.cumulative]));
  }
  lines.push('');
  lines.push(row(['المخاطر', 'الخطر', 'التصنيف', 'الاحتمال', 'الأثر', 'التخفيف']));
  for (const risk of result.risks) {
    lines.push(row(['المخاطر', risk.risk_ar, riskCategoryLabel(risk.category), risk.probability, impactLabel(risk.impact), risk.mitigation_ar]));
  }
  lines.push('');
  lines.push(row(['الافتراضات', 'المفتاح', 'الوصف', 'القيمة', 'المصدر', 'الثقة']));
  for (const assumption of result.assumptions_used) {
    lines.push(row(['الافتراضات', assumption.key, assumption.label_ar, String(assumption.value), sourceLabel(assumption.source), assumption.confidence]));
  }
  return `\uFEFF${lines.join('\n')}\n`;
}

export function scenarioToJson(scenario: Scenario): string {
  return JSON.stringify(scenario, null, 2);
}

export function resultToJson(result: AnalysisResult): string {
  return JSON.stringify(result, null, 2);
}

export function summaryText(result: AnalysisResult): string {
  return [
    `Malines ECC Utils — ${result.scenario.country} — السنة ${result.scenario.year}`,
    `الحالة: ${statusLabel(result.feasibility.status)}`,
    `الإيرادات: ${result.revenue.total} ${result.scenario.currency}`,
    `صافي الربح: ${result.profit.net} ${result.scenario.currency}`,
    `احتمال الخسارة: ${(result.loss.probability_of_loss * 100).toFixed(1)}%`,
    `احتمال البيع: ${(result.sell_through.probability * 100).toFixed(1)}%`,
    `نقطة التعادل: ${result.break_even.months ? `${result.break_even.months} شهرًا` : 'غير محسوبة'}`,
    result.feasibility.summary_ar,
    'النتائج تقديرية لأغراض التخطيط فقط وليست نصيحة مالية أو قانونية أو ضريبية.',
  ].join('\n');
}
