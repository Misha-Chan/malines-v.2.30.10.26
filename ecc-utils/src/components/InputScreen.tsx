import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  FileJson2,
  FlaskConical,
  LoaderCircle,
  Play,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import type { ContextJson, PublicSettings, ValidationReport } from '../../shared/types';
import { ContextPreview } from './ContextPreview';
import { formatCurrency } from '../lib/format';

export type LoadingState = 'idle' | 'validating' | 'calling_model' | 'repairing';

export interface InputError {
  code: string;
  message_ar: string;
  details?: string;
}

export function InputScreen({
  requestText,
  onRequestText,
  contextText,
  onContextText,
  context,
  contextName,
  report,
  settings,
  loading,
  error,
  onLoadSample,
  onValidate,
  onAnalyze,
}: {
  requestText: string;
  onRequestText: (value: string) => void;
  contextText: string;
  onContextText: (value: string, name?: string) => void;
  context: ContextJson | null;
  contextName: string;
  report: ValidationReport | null;
  settings: PublicSettings | null;
  loading: LoadingState;
  error: InputError | null;
  onLoadSample: () => void;
  onValidate: () => void;
  onAnalyze: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const readFile = async (file: File) => {
    setFileError(null);
    if (!file.name.toLowerCase().endsWith('.json')) {
      setFileError('يُقبل ملف JSON فقط.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setFileError('حجم الملف يتجاوز 1MB.');
      return;
    }
    const text = await file.text();
    onContextText(text, file.name);
  };

  const requestLength = requestText.trim().length;
  const canAnalyze = Boolean(context) && Boolean(report?.ok) && requestLength >= 10 && requestLength <= 2000 && loading === 'idle';
  const providerLabel = settings?.provider === 'ollama' ? `Ollama · ${settings.ollama_model}` : `API · ${settings?.api_model ?? '—'}`;

  return (
    <main className="input-screen">
      <section className="hero">
        <div className="hero-kicker">
          <span className="live-dot" />
          محاكي جدوى المشاريع
        </div>
        <h1>
          قرارات مالية أوضح،
          <br />
          <span>بأرقام يحسبها الكود.</span>
        </h1>
        <p>
          صف مشروعك، ارفع سياقه، ودع النموذج يقدّر المدخلات بينما تتولى الحاسبة الحتمية
          الإيرادات والتكاليف ونقطة التعادل واحتمالات الخسارة.
        </p>
        <div className="hero-meta">
          <span><ShieldCheck size={15} /> يعمل محليًا مع Ollama</span>
          <span><FileJson2 size={15} /> سياق JSON موثّق</span>
          <span><FlaskConical size={15} /> حاسبة حتمية</span>
        </div>
      </section>

      <section className="input-grid">
        <div className="panel input-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">STEP 01</div>
              <h2>وصف المشروع</h2>
            </div>
            <span className="char-count">{requestLength} / 2000</span>
          </div>
          <textarea
            className="request-textarea"
            value={requestText}
            onChange={(event) => onRequestText(event.target.value)}
            placeholder="مثال: أريد افتتاح معرض سيارات يابانية في طوكيو. رأس المال الأولي 200,000 ين. أريد رؤية واقعية لاحتمال نجاحه..."
            maxLength={2000}
          />
          <div className="field-hint">
            <span>الحد الأدنى 10 أحرف.</span>
            <button type="button" className="link-btn" onClick={onLoadSample}>
              تحميل مثال معرض السيارات
            </button>
          </div>
        </div>

        <div className="panel input-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">STEP 02</div>
              <h2>ملف السياق</h2>
            </div>
            <span className="provider-pill" title="المزوّد الافتراضي">
              {providerLabel}
            </span>
          </div>

          <div
            className={`dropzone ${dragging ? 'dropzone-active' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files[0];
              if (file) void readFile(file);
            }}
            onClick={() => fileRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') fileRef.current?.click();
            }}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void readFile(file);
                event.target.value = '';
              }}
            />
            <UploadCloud size={26} />
            <strong>{contextName || 'اسحب ملف JSON هنا أو اختر ملفًا'}</strong>
            <span>الحد الأقصى 1MB · JSON فقط</span>
          </div>

          {fileError ? <div className="inline-error"><AlertTriangle size={15} /> {fileError}</div> : null}

          <ContextPreview
            context={context}
            report={report}
            rawText={contextText}
            onRawTextChange={(value) => onContextText(value, contextName || 'context.json')}
          />
        </div>
      </section>

      {error ? (
        <div className="error-banner">
          <AlertTriangle size={18} />
          <div>
            <strong>{error.message_ar}</strong>
            <code dir="ltr">{error.code}</code>
            {error.details ? <pre dir="ltr">{error.details}</pre> : null}
          </div>
        </div>
      ) : null}

      <section className="input-footer">
        <div className="input-footer-info">
          <span>الحسابات النهائية تُنفَّذ محليًا بواسطة كود حتمي.</span>
          {settings?.provider === 'api' && !settings.has_api_key ? (
            <span className="text-warn">مفتاح API غير مضبوط — افتح الإعدادات.</span>
          ) : null}
        </div>
        <div className="input-footer-actions">
          <button type="button" className="btn btn-secondary" onClick={onValidate} disabled={loading !== 'idle' || !contextText.trim()}>
            {loading === 'validating' ? <LoaderCircle className="spin" size={16} /> : <ShieldCheck size={16} />}
            تحقّق من الصحة
          </button>
          <button type="button" className="btn btn-primary btn-lg" onClick={onAnalyze} disabled={!canAnalyze}>
            {loading === 'calling_model' || loading === 'repairing' ? (
              <LoaderCircle className="spin" size={18} />
            ) : (
              <Play size={18} />
            )}
            {loading === 'calling_model' ? 'جارٍ تحليل السوق…' : loading === 'repairing' ? 'جارٍ تصحيح الاستجابة…' : 'تحليل المشروع'}
          </button>
        </div>
      </section>

      <div className="disclaimer">
        <AlertTriangle size={14} />
        النتائج تقديرية لأغراض التخطيط فقط وليست نصيحة مالية أو قانونية أو ضريبية.
        <span className="disclaimer-arrow"><ArrowLeft size={14} /></span>
      </div>
    </main>
  );
}
