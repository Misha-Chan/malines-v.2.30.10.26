import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { ValidationIssue } from '../model/validation';

interface ValidationPanelProps {
  issues: ValidationIssue[];
  onSelectProvince: (id: string) => void;
}

export function ValidationPanel({ issues, onSelectProvince }: ValidationPanelProps) {
  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-kicker">VALIDATION</div>
          <h2>فحص الخريطة</h2>
        </div>
        <div className="validation-badge">
          {errors > 0 ? <ShieldAlert size={18} /> : <CheckCircle2 size={18} />}
          {errors > 0 ? `${errors} خطأ` : 'سليمة'}
        </div>
      </div>

      <div className="validation-summary">
        <span className="validation-error">{errors} خطأ</span>
        <span className="validation-warning">{warnings} تحذير</span>
        <span className="validation-total">{issues.length} ملاحظة</span>
      </div>

      <div className="validation-list">
        {issues.map((issue, index) => (
          <button
            type="button"
            key={`${issue.code}-${issue.provinceId ?? 'global'}-${index}`}
            className={`validation-row severity-${issue.severity} ${issue.provinceId ? 'is-clickable' : ''}`}
            onClick={() => issue.provinceId && onSelectProvince(issue.provinceId)}
          >
            <span className="validation-icon">
              {issue.severity === 'error' ? (
                <AlertTriangle size={16} />
              ) : issue.severity === 'warning' ? (
                <AlertTriangle size={16} />
              ) : (
                <Info size={16} />
              )}
            </span>
            <span className="validation-message">{issue.message}</span>
            <span className="validation-code" dir="ltr">
              {issue.code}
            </span>
          </button>
        ))}
        {issues.length === 0 && (
          <div className="validation-ok">
            <CheckCircle2 size={22} />
            <div>
              <strong>لا توجد مشاكل ظاهرة.</strong>
              <div>الخريطة جاهزة للتصدير، مع مراجعة بشرية للبيانات التاريخية.</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
