import type { AnalysisResult } from '../../shared/types';
import { sourceLabel } from '../lib/format';
import { ConfidenceBadge, SourceBadge } from './Badges';

export function AssumptionsTable({ result }: { result: AnalysisResult }) {
  return (
    <div className="table-card">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="index">#</th>
              <th>المفتاح</th>
              <th>الوصف</th>
              <th>القيمة</th>
              <th>المصدر</th>
              <th>الثقة</th>
            </tr>
          </thead>
          <tbody>
            {result.assumptions_used.map((assumption, index) => (
              <tr key={`${assumption.key}-${index}`}>
                <td className="index">{index + 1}</td>
                <td><code dir="ltr">{assumption.key}</code></td>
                <td>{assumption.label_ar || '—'}</td>
                <td className="wrap" dir="auto">{typeof assumption.value === 'object' ? JSON.stringify(assumption.value) : String(assumption.value)}</td>
                <td><SourceBadge source={assumption.source} /></td>
                <td><ConfidenceBadge value={assumption.confidence} /></td>
              </tr>
            ))}
            {result.assumptions_used.length === 0 ? (
              <tr>
                <td colSpan={6} className="table-empty">لم تُسجل افتراضات إضافية.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="table-footnote">
        <span>كل رقم يجب أن يكون له مصدر من السياق أو افتراض معلن.</span>
        <span>{sourceLabel('estimated')} = تقدير النموذج</span>
      </div>
    </div>
  );
}
