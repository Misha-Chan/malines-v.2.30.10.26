import type { AnalysisResult } from '../../shared/types';
import { formatPercent, impactLabel, riskCategoryLabel } from '../lib/format';

export function RiskTable({ result, locale }: { result: AnalysisResult; locale: string }) {
  return (
    <div className="table-card">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="index">#</th>
              <th>الخطر</th>
              <th>التصنيف</th>
              <th className="num">الاحتمال</th>
              <th>الأثر</th>
              <th>التخفيف</th>
            </tr>
          </thead>
          <tbody>
            {result.risks.map((risk, index) => (
              <tr key={`${risk.risk_ar}-${index}`}>
                <td className="index">{index + 1}</td>
                <td><strong>{risk.risk_ar || 'خطر غير مسمى'}</strong></td>
                <td><span className="category-chip">{riskCategoryLabel(risk.category)}</span></td>
                <td className="num">{formatPercent(risk.probability * 100, 1, locale)}</td>
                <td>
                  <span className={`impact impact-${risk.impact}`}>{impactLabel(risk.impact)}</span>
                </td>
                <td className="wrap">{risk.mitigation_ar || '—'}</td>
              </tr>
            ))}
            {result.risks.length === 0 ? (
              <tr>
                <td colSpan={6} className="table-empty">لم يُرجع النموذج مخاطر محددة.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
