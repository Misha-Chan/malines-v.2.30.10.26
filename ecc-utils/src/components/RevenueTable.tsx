import { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowUpWideNarrow, Info } from 'lucide-react';
import type { AnalysisResult, ResultRevenueStream } from '../../shared/types';
import { formatCurrency, formatNumber, formatPercent, sourceLabel } from '../lib/format';
import { ConfidenceBadge, SourceBadge } from './Badges';

type SortKey = 'label_ar' | 'units' | 'net_price' | 'amount' | 'share_pct' | 'confidence';

export function RevenueTable({
  result,
  locale,
  digits,
  onSelect,
}: {
  result: AnalysisResult;
  locale: string;
  digits: 'latin' | 'arabic';
  onSelect: (stream: ResultRevenueStream) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>('amount');
  const [desc, setDesc] = useState(true);
  const currency = result.scenario.currency;

  const rows = useMemo(() => {
    const copy = [...result.revenue.streams];
    copy.sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      const value = typeof left === 'string' && typeof right === 'string'
        ? left.localeCompare(right, 'ar')
        : Number(left) - Number(right);
      return desc ? -value : value;
    });
    return copy;
  }, [result.revenue.streams, sortKey, desc]);

  const sort = (key: SortKey) => {
    if (key === sortKey) setDesc((value) => !value);
    else {
      setSortKey(key);
      setDesc(key !== 'label_ar');
    }
  };

  const header = (key: SortKey, label: string, numeric = true) => (
    <th className={numeric ? 'num' : ''}>
      <button type="button" className="sort-btn" onClick={() => sort(key)}>
        {label}
        {sortKey === key ? (desc ? <ArrowDownWideNarrow size={13} /> : <ArrowUpWideNarrow size={13} />) : null}
      </button>
    </th>
  );

  return (
    <div className="table-card">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="index">#</th>
              {header('label_ar', 'البند', false)}
              {header('units', 'الكمية')}
              {header('net_price', 'سعر الوحدة الصافي')}
              {header('amount', 'الإجمالي')}
              {header('share_pct', 'النسبة')}
              {header('confidence', 'الثقة')}
              <th>المصدر</th>
              <th className="note">ملاحظة</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((stream, index) => (
              <tr key={stream.id} onClick={() => onSelect(stream)} className="clickable-row">
                <td className="index">{index + 1}</td>
                <td>
                  <strong>{stream.label_ar}</strong>
                  <small dir="ltr">{stream.id}</small>
                </td>
                <td className="num">{formatNumber(stream.units, 2, locale)} <span className="unit">{stream.unit}</span></td>
                <td className="num">{formatCurrency(stream.net_price, currency, locale, digits)}</td>
                <td className="num strong">{formatCurrency(stream.amount, currency, locale, digits)}</td>
                <td className="num">{formatPercent(stream.share_pct, 1, locale)}</td>
                <td><ConfidenceBadge value={stream.confidence} /></td>
                <td><SourceBadge source={stream.source} /></td>
                <td className="note"><Info size={14} /></td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="table-empty">لا توجد مصادر إيراد في هذه النتيجة.</td>
              </tr>
            ) : null}
          </tbody>
          <tfoot>
            <tr>
              <td />
              <td>الإجمالي</td>
              <td className="num">{formatNumber(result.revenue.streams.reduce((sum, item) => sum + item.units, 0), 2, locale)}</td>
              <td />
              <td className="num strong">{formatCurrency(result.revenue.total, currency, locale, digits)}</td>
              <td className="num">100%</td>
              <td><ConfidenceBadge value={result.revenue.confidence} /></td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="table-footnote">
        <span>النطاق: {formatCurrency(result.revenue.low, currency, locale, digits)} → {formatCurrency(result.revenue.high, currency, locale, digits)}</span>
        <span>الثقة الإجمالية: {sourceLabel('estimated')} + سياق</span>
      </div>
    </div>
  );
}
