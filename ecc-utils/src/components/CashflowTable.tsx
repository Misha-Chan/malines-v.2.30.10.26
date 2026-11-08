import type { AnalysisResult } from '../../shared/types';
import { formatCurrency, formatNumber } from '../lib/format';
import { Sparkline } from './Sparkline';

export function CashflowTable({
  result,
  locale,
  digits,
}: {
  result: AnalysisResult;
  locale: string;
  digits: 'latin' | 'arabic';
}) {
  const currency = result.scenario.currency;
  const values = result.cashflow_monthly.map((month) => month.cumulative);
  return (
    <div className="table-card">
      <div className="cashflow-head">
        <div>
          <h3>التدفق النقدي الشهري</h3>
          <p>يبدأ التراكم من الرصيد الافتتاحي {formatCurrency(result.opening_cash, currency, locale, digits)}.</p>
        </div>
        <div className="cashflow-spark">
          <Sparkline values={values} positive={values[values.length - 1] >= 0} />
          <span className={values[values.length - 1] >= 0 ? 'text-good' : 'text-bad'}>
            {formatCurrency(values[values.length - 1] ?? 0, currency, locale, digits)}
          </span>
        </div>
      </div>
      <div className="table-scroll cashflow-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="index">#</th>
              <th>الشهر</th>
              <th className="num">الداخل</th>
              <th className="num">الخارج</th>
              <th className="num">الصافي</th>
              <th className="num">التراكمي</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            {result.cashflow_monthly.map((month) => (
              <tr key={month.month} className={month.cumulative < 0 ? 'row-negative' : ''}>
                <td className="index">{month.month}</td>
                <td dir="ltr">{month.label}</td>
                <td className="num">{formatCurrency(month.inflow, currency, locale, digits)}</td>
                <td className="num">{formatCurrency(month.outflow, currency, locale, digits)}</td>
                <td className={`num ${month.net < 0 ? 'text-bad' : 'text-good'}`}>{formatCurrency(month.net, currency, locale, digits)}</td>
                <td className={`num strong ${month.cumulative < 0 ? 'text-bad' : 'text-good'}`}>{formatCurrency(month.cumulative, currency, locale, digits)}</td>
                <td>
                  <span className={`mini-status ${month.cumulative < 0 ? 'mini-bad' : 'mini-good'}`}>
                    {month.cumulative < 0 ? 'عجز' : 'تغطية'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-footnote">
        <span>الرصيد النهائي: {formatCurrency(result.ending_cash, currency, locale, digits)}</span>
        <span>مدة تغطية النقد: {formatNumber(result.kpis.cash_runway_months, 0, locale)} شهرًا</span>
      </div>
    </div>
  );
}
