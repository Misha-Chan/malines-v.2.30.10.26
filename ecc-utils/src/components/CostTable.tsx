import { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowUpWideNarrow, Info } from 'lucide-react';
import type { AnalysisResult, ResultCostItem } from '../../shared/types';
import { costCategoryLabel, formatCurrency, formatNumber, frequencyLabel, sourceLabel } from '../lib/format';
import { ConfidenceBadge, SourceBadge } from './Badges';

type SortKey = 'label_ar' | 'category' | 'amount' | 'confidence';

export function CostTable({
  result,
  locale,
  digits,
  onSelect,
}: {
  result: AnalysisResult;
  locale: string;
  digits: 'latin' | 'arabic';
  onSelect: (item: ResultCostItem) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>('amount');
  const [desc, setDesc] = useState(true);
  const currency = result.scenario.currency;
  const rows = useMemo(() => {
    const copy = [...result.costs.items];
    copy.sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      const value = typeof left === 'string' && typeof right === 'string'
        ? left.localeCompare(right, 'ar')
        : Number(left) - Number(right);
      return desc ? -value : value;
    });
    return copy;
  }, [result.costs.items, sortKey, desc]);

  const sort = (key: SortKey) => {
    if (key === sortKey) setDesc((value) => !value);
    else {
      setSortKey(key);
      setDesc(key !== 'label_ar' && key !== 'category');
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

  const summary = [
    ['تكلفة البضاعة (COGS)', result.costs.cogs],
    ['الرواتب', result.costs.payroll],
    ['تشغيلية متكررة', result.costs.recurring_opex],
    ['تكاليف مرة واحدة', result.costs.one_time],
    ['الإهلاك', result.costs.depreciation],
    ['الفوائد', result.costs.interest],
    ['الضريبة', result.costs.tax],
  ] as const;

  return (
    <div className="table-card">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="index">#</th>
              {header('label_ar', 'البند', false)}
              {header('category', 'التصنيف', false)}
              <th>التكرار</th>
              {header('amount', 'المبلغ السنوي')}
              {header('confidence', 'الثقة')}
              <th>المصدر</th>
              <th className="note">ملاحظة</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item, index) => (
              <tr key={`${item.id}-${index}`} onClick={() => onSelect(item)} className="clickable-row">
                <td className="index">{index + 1}</td>
                <td>
                  <strong>{item.label_ar}</strong>
                  <small dir="ltr">{item.id}</small>
                </td>
                <td><span className="category-chip">{costCategoryLabel(item.category)}</span></td>
                <td>{frequencyLabel(item.frequency)}</td>
                <td className="num strong">{formatCurrency(item.amount, currency, locale, digits)}</td>
                <td><ConfidenceBadge value={item.confidence} /></td>
                <td><SourceBadge source={item.source} /></td>
                <td className="note"><Info size={14} /></td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="table-empty">لا توجد بنود تكلفة مفصّلة.</td>
              </tr>
            ) : null}
          </tbody>
          <tfoot>
            {summary.map(([label, value]) => (
              <tr key={label}>
                <td />
                <td colSpan={3}>{label}</td>
                <td className="num strong">{formatCurrency(value, currency, locale, digits)}</td>
                <td colSpan={3} />
              </tr>
            ))}
            <tr className="total-row">
              <td />
              <td colSpan={3}>إجمالي التكاليف التشغيلية</td>
              <td className="num strong">{formatCurrency(result.costs.total, currency, locale, digits)}</td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="table-footnote">
        <span>إجمالي التكاليف حسب معادلات المواصفات = COGS + الرواتب + التشغيل + مرة واحدة.</span>
        <span>{formatNumber(result.costs.items.length, 0)} بندًا</span>
      </div>
    </div>
  );
}
