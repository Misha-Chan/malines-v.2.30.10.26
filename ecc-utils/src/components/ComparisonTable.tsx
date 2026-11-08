import type { AnalysisResult, YearRun } from '../../shared/types';
import { formatCurrency, formatNumber, formatPercent, formatSigned, formatSignedPercent } from '../lib/format';
import { Sparkline } from './Sparkline';

export function ComparisonTable({
  years,
  current,
  locale,
  digits,
}: {
  years: YearRun[];
  current: AnalysisResult;
  locale: string;
  digits: 'latin' | 'arabic';
}) {
  const previousRun = years.find((run) => run.year === current.scenario.year - 1);
  const previous = previousRun?.result;
  if (!previous) {
    return (
      <div className="empty-panel">
        <strong>لا توجد سنة سابقة للمقارنة بعد.</strong>
        <span>احسب السنة الثانية لعرض جدول المقارنة والتغيرات.</span>
      </div>
    );
  }

  const currency = current.scenario.currency;
  const rows = [
    {
      label: 'الإيرادات',
      previous: previous.revenue.total,
      current: current.revenue.total,
      format: (value: number) => formatCurrency(value, currency, locale, digits),
      delta: (diff: number) => formatSigned(diff, currency, locale),
      pct: (pct: number) => formatSignedPercent(pct, locale),
    },
    {
      label: 'صافي الربح',
      previous: previous.profit.net,
      current: current.profit.net,
      format: (value: number) => formatCurrency(value, currency, locale, digits),
      delta: (diff: number) => formatSigned(diff, currency, locale),
      pct: (pct: number) => formatSignedPercent(pct, locale),
    },
    {
      label: 'هامش الربح الصافي',
      previous: previous.profit.net_margin_pct,
      current: current.profit.net_margin_pct,
      format: (value: number) => formatPercent(value, 1, locale),
      delta: (diff: number) => formatSignedPercent(diff, locale),
      pct: () => '—',
    },
    {
      label: 'احتمال البيع',
      previous: previous.sell_through.probability * 100,
      current: current.sell_through.probability * 100,
      format: (value: number) => formatPercent(value, 1, locale),
      delta: (diff: number) => formatSignedPercent(diff, locale),
      pct: () => '—',
    },
    {
      label: 'نقطة التعادل (أشهر)',
      previous: previous.break_even.months ?? 0,
      current: current.break_even.months ?? 0,
      format: (value: number) => (value ? `${formatNumber(value, 0, locale)} شهرًا` : 'غير محسوبة'),
      delta: (diff: number) => (diff === 0 ? '—' : `${diff > 0 ? '+' : ''}${formatNumber(diff, 0, locale)} شهرًا`),
      pct: () => '—',
    },
    {
      label: 'الرصيد النقدي النهائي',
      previous: previous.ending_cash,
      current: current.ending_cash,
      format: (value: number) => formatCurrency(value, currency, locale, digits),
      delta: (diff: number) => formatSigned(diff, currency, locale),
      pct: (pct: number) => formatSignedPercent(pct, locale),
    },
  ];

  const cashflowValues = [...previous.cashflow_monthly, ...current.cashflow_monthly].map((month) => month.cumulative);

  return (
    <div className="comparison">
      <div className="comparison-head">
        <div>
          <div className="eyebrow">YEAR OVER YEAR</div>
          <h3>السنة {previous.scenario.year} مقابل السنة {current.scenario.year}</h3>
        </div>
        <div className="comparison-spark">
          <Sparkline values={cashflowValues} positive={cashflowValues[cashflowValues.length - 1] >= 0} width={280} height={60} />
          <span>آخر 24 شهرًا</span>
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table comparison-table">
          <thead>
            <tr>
              <th>المؤشر</th>
              <th className="num">السنة {previous.scenario.year}</th>
              <th className="num">السنة {current.scenario.year}</th>
              <th className="num">التغيّر</th>
              <th className="num">%</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const diff = row.current - row.previous;
              const pct = row.previous !== 0 ? (diff / Math.abs(row.previous)) * 100 : 0;
              return (
                <tr key={row.label}>
                  <td><strong>{row.label}</strong></td>
                  <td className="num">{row.format(row.previous)}</td>
                  <td className="num">{row.format(row.current)}</td>
                  <td className={`num ${diff > 0 ? 'text-good' : diff < 0 ? 'text-bad' : ''}`}>{row.delta(diff)}</td>
                  <td className={`num ${diff > 0 ? 'text-good' : diff < 0 ? 'text-bad' : ''}`}>{row.pct(pct)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {current.change_analysis.length > 0 ? (
        <div className="change-list">
          <div className="eyebrow">WHAT CHANGED</div>
          <h3>ما الذي تغيّر؟</h3>
          {current.change_analysis.map((change, index) => (
            <div key={`${change.type}-${index}`} className="change-item">
              <span className={`change-direction change-${change.direction}`}>
                {change.direction === 'up' ? '▲' : change.direction === 'down' ? '▼' : '•'}
              </span>
              <div>
                <strong>{change.description_ar || change.type}</strong>
                <div className="change-values" dir="auto">
                  <span>{String(change.old_value ?? '—')}</span>
                  <span>→</span>
                  <span>{String(change.new_value ?? '—')}</span>
                </div>
                {change.rationale_ar ? <p>{change.rationale_ar}</p> : null}
                <small dir="ltr">{change.affected_fields.join(', ')}</small>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="no-change-note">لا توجد تغييرات مسجلة لهذه السنة.</div>
      )}
    </div>
  );
}
