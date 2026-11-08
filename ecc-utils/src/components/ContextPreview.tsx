import { useState } from 'react';
import { ChevronDown, ChevronUp, CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ContextJson, ValidationReport } from '../../shared/types';
import { formatCurrency, formatDate, formatNumber } from '../lib/format';

export function ContextPreview({
  context,
  report,
  rawText,
  onRawTextChange,
}: {
  context: ContextJson | null;
  report: ValidationReport | null;
  rawText: string;
  onRawTextChange: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  if (!context && !rawText) {
    return (
      <div className="context-empty">
        <Info size={16} />
        <span>لم يتم تحميل ملف سياق بعد. استخدم ملفًا من النوع <code dir="ltr">.json</code> أو جرّب المثال.</span>
      </div>
    );
  }

  const currency = String(context?.meta?.currency ?? 'USD');
  const cash = Number(context?.resources?.cash ?? 0);
  const inventory = context?.resources?.inventory ?? [];
  const human = context?.resources?.human ?? [];
  const issues = report ? [...report.issues, ...report.warnings] : [];

  return (
    <div className="context-preview">
      <div className="context-summary">
        <div>
          <span>الجهة</span>
          <strong>{String(context?.entity?.name ?? 'غير محددة')}</strong>
        </div>
        <div>
          <span>الدولة</span>
          <strong>{String(context?.location?.country ?? '—')}</strong>
        </div>
        <div>
          <span>العملة</span>
          <strong dir="ltr">{currency}</strong>
        </div>
        <div>
          <span>رأس المال</span>
          <strong>{formatCurrency(cash, currency, context?.meta?.locale)}</strong>
        </div>
        <div>
          <span>البداية</span>
          <strong>{context?.timeline?.planned_start_date ? formatDate(String(context.timeline.planned_start_date)) : '—'}</strong>
        </div>
        <div>
          <span>الأفق</span>
          <strong>{formatNumber(Number(context?.timeline?.horizon_months ?? 12), 0)} شهرًا</strong>
        </div>
        <div>
          <span>المخزون</span>
          <strong>{formatNumber(inventory.reduce((sum, item) => sum + Number(item.units ?? 0), 0), 0)} وحدة</strong>
        </div>
        <div>
          <span>الموظفون</span>
          <strong>{formatNumber(human.reduce((sum, item) => sum + Number(item.count ?? 0), 0), 0)}</strong>
        </div>
      </div>

      {context?.market?.target_customers ? (
        <div className="context-note">
          <span>العملاء المستهدفون</span>
          <p>{String(context.market.target_customers)}</p>
        </div>
      ) : null}

      {issues.length > 0 ? (
        <div className="validation-list">
          {issues.map((issue, index) => {
            const Icon = issue.severity === 'error' ? CircleAlert : issue.severity === 'warning' ? TriangleAlert : Info;
            return (
              <div key={`${issue.code}-${index}`} className={`validation-item validation-${issue.severity}`}>
                <Icon size={15} />
                <span>{issue.message_ar}</span>
                <code dir="ltr">{issue.code}</code>
              </div>
            );
          })}
        </div>
      ) : report?.ok ? (
        <div className="validation-ok">
          <CircleCheck size={16} />
          ملف السياق صالح وجاهز للتحليل.
        </div>
      ) : null}

      <div className="context-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen((value) => !value)}>
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          {open ? 'إخفاء البيانات' : 'عرض البيانات الكاملة'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing((value) => !value)}>
          {editing ? 'إنهاء التعديل' : 'تعديل JSON'}
        </button>
      </div>

      {editing ? (
        <textarea
          className="json-editor"
          dir="ltr"
          value={rawText}
          onChange={(event) => onRawTextChange(event.target.value)}
          spellCheck={false}
        />
      ) : open ? (
        <pre className="json-view" dir="ltr">{JSON.stringify(context, null, 2)}</pre>
      ) : null}
    </div>
  );
}
