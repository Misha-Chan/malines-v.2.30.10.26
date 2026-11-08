import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, CalendarPlus, LoaderCircle } from 'lucide-react';
import { Modal } from './Modal';
import { formatCurrency } from '../lib/format';

export function YearModal({
  open,
  baseYear,
  openingCash,
  currency,
  locale,
  busy,
  error,
  onClose,
  onCalculate,
}: {
  open: boolean;
  baseYear: number;
  openingCash: number;
  currency: string;
  locale: string;
  busy: boolean;
  error: { code: string; message_ar: string; details?: string } | null;
  onClose: () => void;
  onCalculate: (changeText: string | null) => void;
}) {
  const [mode, setMode] = useState<'no_change' | 'change'>('no_change');
  const [changeText, setChangeText] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode('no_change');
    setChangeText('');
  }, [open, baseYear]);

  const length = changeText.trim().length;
  const changeValid = length >= 10 && length <= 1500;
  const canSubmit = !busy && (mode === 'no_change' || changeValid);

  return (
    <Modal
      open={open}
      title={`حساب السنة ${baseYear + 1}`}
      subtitle={`الأساس: نتائج السنة ${baseYear}. الأرصدة الافتتاحية تُرحّل تلقائيًا.`}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>إلغاء</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canSubmit}
            onClick={() => onCalculate(mode === 'no_change' ? null : changeText.trim())}
          >
            {busy ? <LoaderCircle className="spin" size={17} /> : <CalendarPlus size={17} />}
            {busy ? 'جارٍ الحساب…' : `احسب السنة ${baseYear + 1}`}
          </button>
        </>
      }
    >
      <div className="year-balance">
        <span>الرصيد الافتتاحي المتوقع</span>
        <strong>{formatCurrency(openingCash, currency, locale)}</strong>
        <ArrowDown size={16} />
        <span>السنة {baseYear + 1}</span>
      </div>

      <div className="radio-stack">
        <label className={`radio-card ${mode === 'no_change' ? 'radio-active' : ''}`}>
          <input
            type="radio"
            name="year-mode"
            checked={mode === 'no_change'}
            onChange={() => setMode('no_change')}
          />
          <span>
            <strong>لا شيء تغيّر — احسب مباشرة</strong>
            <small>نفترض نفس الأسعار والتكاليف والطلب والموظفين، مع ترحيل الأرصدة حرفيًا.</small>
          </span>
        </label>
        <label className={`radio-card ${mode === 'change' ? 'radio-active' : ''}`}>
          <input
            type="radio"
            name="year-mode"
            checked={mode === 'change'}
            onChange={() => setMode('change')}
          />
          <span>
            <strong>يوجد تغيير — اذكر التغيير</strong>
            <small>مثال: ارتفع إيجار المعرض 15%، وأضفنا موظف مبيعات، وفتح منافس جديد.</small>
          </span>
        </label>
      </div>

      {mode === 'change' ? (
        <div className="change-field">
          <div className="change-field-head">
            <label htmlFor="change-text">وصف التغيير</label>
            <span className={length > 1500 ? 'text-bad' : ''}>{length} / 1500</span>
          </div>
          <textarea
            id="change-text"
            value={changeText}
            onChange={(event) => setChangeText(event.target.value)}
            maxLength={1500}
            placeholder="ارتفع الإيجار 15%، وأضفنا مندوب مبيعات واحدًا، وانخفض الطلب 10% بعد افتتاح منافس..."
          />
          <div className="change-types">
            {['سعر', 'تكلفة', 'طلب', 'منافسة', 'تنظيم', 'ضريبة', 'رأس مال', 'توظيف', 'مورد', 'موقع', 'عملة', 'مزيج منتجات', 'طاقة', 'أخرى'].map((type) => (
              <span key={type}>{type}</span>
            ))}
          </div>
          <div className="field-hint">
            <span>الحد الأدنى 10 أحرف. التغييرات غير المذكورة تبقى ثابتة حرفيًا.</span>
          </div>
        </div>
      ) : (
        <div className="no-change-preview">
          <strong>سيتم استخدام نفس تقديرات السنة {baseYear}.</strong>
          <p>لن يُستدعى النموذج في هذا الخيار؛ الحاسبة سترحّل النقد والمخزون والأصول والالتزامات ثم تعيد الحساب.</p>
        </div>
      )}

      {error ? (
        <div className="error-banner compact">
          <AlertTriangle size={17} />
          <div>
            <strong>{error.message_ar}</strong>
            <code dir="ltr">{error.code}</code>
            {error.details ? <pre dir="ltr">{error.details}</pre> : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
