import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  ChevronDown,
  ClipboardCopy,
  Download,
  FileJson2,
  FileSpreadsheet,
  LoaderCircle,
  Printer,
  RefreshCw,
} from 'lucide-react';
import type { AnalysisResult, PublicSettings, ResultCostItem, ResultRevenueStream, Scenario, YearRun } from '../../shared/types';
import { formatCurrency, formatDate, formatNumber, formatPercent, formatProbability, statusLabel } from '../lib/format';
import { ConfidenceBadge, StatusBadge } from './Badges';
import { KpiCards } from './KpiCards';
import { RevenueTable } from './RevenueTable';
import { CostTable } from './CostTable';
import { CashflowTable } from './CashflowTable';
import { RiskTable } from './RiskTable';
import { AssumptionsTable } from './AssumptionsTable';
import { ComparisonTable } from './ComparisonTable';
import { DetailDrawer, type DetailData } from './DetailDrawer';

type TabKey = 'revenue' | 'costs' | 'cashflow' | 'risks' | 'assumptions' | 'comparison';

export function ResultScreen({
  scenario,
  result,
  settings,
  busy,
  onYear,
  onExport,
  onCopySummary,
  onRetry,
}: {
  scenario: Scenario;
  result: AnalysisResult;
  settings: PublicSettings | null;
  busy: boolean;
  onYear: () => void;
  onExport: (kind: 'json' | 'csv' | 'pdf') => void;
  onCopySummary: () => void;
  onRetry: () => void;
}) {
  const [tab, setTab] = useState<TabKey>('revenue');
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const locale = String(scenario.context.meta?.locale ?? 'en-US');
  const digits = settings?.locale_digits ?? 'latin';
  const currency = result.scenario.currency;
  const currentYearRun = scenario.years.find((run) => run.year === result.scenario.year);
  const nextYear = result.scenario.year + 1;
  const canAddYear = result.scenario.year < 10 && Boolean(currentYearRun);
  const warnings = result.warnings;
  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'revenue', label: 'الإيرادات' },
    { key: 'costs', label: 'التكاليف' },
    { key: 'cashflow', label: 'التدفق النقدي' },
    { key: 'risks', label: 'المخاطر' },
    { key: 'assumptions', label: 'الافتراضات' },
  ];
  if (scenario.years.length > 1) tabs.push({ key: 'comparison', label: 'المقارنة' });

  const latestYear = useMemo(() => scenario.years.reduce((max, run) => Math.max(max, run.year), 1), [scenario.years]);
  const hasNextYear = scenario.years.some((run) => run.year === nextYear);

  const openRevenue = (stream: ResultRevenueStream) => {
    setDetail({
      title: stream.label_ar,
      subtitle: stream.id,
      source: stream.source,
      confidence: stream.confidence,
      rationale: stream.rationale_ar,
      rows: [
        { label: 'الكمية', value: `${formatNumber(stream.units, 2, locale)} ${stream.unit}` },
        { label: 'سعر الوحدة الصافي', value: formatCurrency(stream.net_price, currency, locale, digits) },
        { label: 'تكلفة الوحدة', value: formatCurrency(stream.unit_cost, currency, locale, digits) },
        { label: 'الإجمالي', value: formatCurrency(stream.amount, currency, locale, digits) },
        { label: 'النسبة من الإيراد', value: formatPercent(stream.share_pct, 1, locale) },
      ],
    });
  };

  const openCost = (item: ResultCostItem) => {
    setDetail({
      title: item.label_ar,
      subtitle: item.id,
      source: item.source,
      confidence: item.confidence,
      rationale: item.rationale_ar,
      rows: [
        { label: 'التصنيف', value: item.category },
        { label: 'التكرار', value: item.frequency },
        { label: 'المبلغ السنوي', value: formatCurrency(item.amount, currency, locale, digits) },
      ],
    });
  };

  return (
    <main className="result-screen">
      <section className="result-header">
        <div className="result-title-row">
          <div>
            <div className="eyebrow">FEASIBILITY REPORT</div>
            <h1>{String(scenario.context.entity?.name ?? 'مشروع بدون اسم')}</h1>
            <div className="result-subtitle">
              <StatusBadge status={result.feasibility.status} />
              <span>السنة المالية {result.scenario.year}</span>
              <span className="dot-separator">·</span>
              <span>{scenario.years.length} سنة محسوبة</span>
            </div>
          </div>
          <div className="result-actions">
            <div className="export-wrap">
              <button type="button" className="btn btn-secondary" onClick={() => setExportOpen((value) => !value)}>
                <Download size={16} />
                تصدير
                <ChevronDown size={14} />
              </button>
              {exportOpen ? (
                <div className="export-menu">
                  <button type="button" onClick={() => { setExportOpen(false); onExport('json'); }}>
                    <FileJson2 size={15} /> JSON كامل
                  </button>
                  <button type="button" onClick={() => { setExportOpen(false); onExport('csv'); }}>
                    <FileSpreadsheet size={15} /> CSV / Excel
                  </button>
                  <button type="button" onClick={() => { setExportOpen(false); onExport('pdf'); }}>
                    <Printer size={15} /> طباعة / PDF
                  </button>
                  <button type="button" onClick={() => { setExportOpen(false); onCopySummary(); }}>
                    <ClipboardCopy size={15} /> نسخ الملخص
                  </button>
                </div>
              ) : null}
            </div>
            <button type="button" className="icon-btn" title="إعادة المحاولة" onClick={onRetry} disabled={busy}>
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        <div className="result-info-bar">
          <div className="info-cell">
            <span>السنة المالية</span>
            <strong>{result.scenario.year} / {latestYear}</strong>
          </div>
          <div className="info-cell info-year-action">
            <button
              type="button"
              className="btn btn-primary btn-year"
              onClick={onYear}
              disabled={!canAddYear || busy}
              title={!canAddYear ? 'أكمل تحليل السنة الأولى أولًا' : hasNextYear ? `السنة ${nextYear} محسوبة مسبقًا` : ''}
            >
              {busy ? <LoaderCircle className="spin" size={17} /> : <CalendarPlus size={17} />}
              {busy ? 'جارٍ الحساب…' : hasNextYear ? `إعادة حساب السنة ${nextYear}` : `احسب السنة ${nextYear === 2 ? 'الثانية' : nextYear === 3 ? 'الثالثة' : nextYear}`}
            </button>
          </div>
          <div className="info-cell">
            <span>الدولة</span>
            <strong>{result.scenario.country} <small dir="ltr">{result.scenario.country_code}</small></strong>
          </div>
          <div className="info-cell">
            <span>العملة</span>
            <strong dir="ltr">{currency}</strong>
          </div>
          <div className="info-cell info-period">
            <span>الفترة</span>
            <strong dir="ltr">{formatDate(result.scenario.period.start, locale)} → {formatDate(result.scenario.period.end, locale)}</strong>
          </div>
          <div className="info-cell info-confidence">
            <span>الثقة</span>
            <ConfidenceBadge value={result.confidence.overall} />
          </div>
        </div>
      </section>

      <section className={`feasibility-banner feasibility-${result.feasibility.status}`}>
        <div className="feasibility-icon">
          {result.feasibility.status === 'viable' ? '✓' : result.feasibility.status === 'insufficient_capital' ? '!' : '△'}
        </div>
        <div>
          <div className="eyebrow">FEASIBILITY</div>
          <h2>{statusLabel(result.feasibility.status)}</h2>
          <p>{result.feasibility.summary_ar}</p>
        </div>
        <div className="feasibility-metrics">
          <div>
            <span>الحد الأدنى لرأس المال</span>
            <strong>{formatCurrency(result.feasibility.minimum_capital_estimate, currency, locale, digits)}</strong>
          </div>
          <div>
            <span>فجوة رأس المال</span>
            <strong className={result.feasibility.capital_gap > 0 ? 'text-bad' : 'text-good'}>
              {formatCurrency(result.feasibility.capital_gap, currency, locale, digits)}
            </strong>
          </div>
          <div>
            <span>الرصيد النهائي</span>
            <strong>{formatCurrency(result.ending_cash, currency, locale, digits)}</strong>
          </div>
        </div>
      </section>

      <KpiCards result={result} locale={locale} digits={digits} />

      {warnings.length > 0 ? (
        <details className="warnings-panel">
          <summary>
            <AlertTriangle size={16} />
            {warnings.length} تنبيهًا من التحليل
            <ChevronDown size={15} />
          </summary>
          <div className="warnings-list">
            {warnings.map((warning, index) => (
              <div key={`${warning.code}-${index}`} className={`warning-item warning-${warning.severity}`}>
                <code dir="ltr">{warning.code}</code>
                <span>{warning.message_ar}</span>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <section className="results-tabs">
        <div className="tab-bar" role="tablist">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={`tab-btn ${tab === item.key ? 'tab-active' : ''}`}
              onClick={() => setTab(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="tab-content">
          {tab === 'revenue' ? <RevenueTable result={result} locale={locale} digits={digits} onSelect={openRevenue} /> : null}
          {tab === 'costs' ? <CostTable result={result} locale={locale} digits={digits} onSelect={openCost} /> : null}
          {tab === 'cashflow' ? <CashflowTable result={result} locale={locale} digits={digits} /> : null}
          {tab === 'risks' ? <RiskTable result={result} locale={locale} /> : null}
          {tab === 'assumptions' ? <AssumptionsTable result={result} /> : null}
          {tab === 'comparison' ? <ComparisonTable years={scenario.years} current={result} locale={locale} digits={digits} /> : null}
        </div>
      </section>

      <section className="print-report">
        <div className="print-report-header">
          <div className="eyebrow">MALINES ECC UTILS · FEASIBILITY REPORT</div>
          <h2>{String(scenario.context.entity?.name ?? 'مشروع بدون اسم')} — السنة {result.scenario.year}</h2>
          <p>{result.feasibility.summary_ar}</p>
          <div className="print-report-meta">
            <span>الدولة: {result.scenario.country} ({result.scenario.country_code})</span>
            <span>العملة: {result.scenario.currency}</span>
            <span>الفترة: {result.scenario.period.start} → {result.scenario.period.end}</span>
            <span>الثقة: {formatPercent(result.confidence.overall * 100, 0, locale)}</span>
          </div>
        </div>

        <h3>الإيرادات</h3>
        <RevenueTable result={result} locale={locale} digits={digits} onSelect={() => undefined} />

        <h3>التكاليف</h3>
        <CostTable result={result} locale={locale} digits={digits} onSelect={() => undefined} />

        <h3>التدفق النقدي</h3>
        <CashflowTable result={result} locale={locale} digits={digits} />

        <h3>المخاطر</h3>
        <RiskTable result={result} locale={locale} />

        <h3>الافتراضات</h3>
        <AssumptionsTable result={result} />

        {scenario.years.length > 1 ? (
          <>
            <h3>المقارنة</h3>
            <ComparisonTable years={scenario.years} current={result} locale={locale} digits={digits} />
          </>
        ) : null}

        {warnings.length > 0 ? (
          <>
            <h3>التنبيهات</h3>
            <ul className="print-warnings">
              {warnings.map((warning, index) => (
                <li key={`${warning.code}-${index}`}>
                  <code dir="ltr">{warning.code}</code> {warning.message_ar}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      <section className="result-footer">
        <div>
          <div className="eyebrow">METHOD</div>
          <p>النموذج يقدّر المدخلات، والحاسبة الحتمية تحسب النتائج. لا تُرسل الأرقام النهائية إلى النموذج.</p>
        </div>
        <div className="result-footer-stats">
          <span>احتمال الخسارة: {formatProbability(result.loss.probability_of_loss, locale)}</span>
          <span>نقطة التعادل: {result.break_even.months ? `${formatNumber(result.break_even.months, 0, locale)} شهرًا` : 'غير محسوبة'}</span>
          <span>ROI: {formatPercent(result.kpis.roi_pct, 1, locale)}</span>
        </div>
      </section>

      <div className="disclaimer">
        <AlertTriangle size={14} />
        النتائج تقديرية لأغراض التخطيط فقط وليست نصيحة مالية أو قانونية أو ضريبية.
      </div>

      <DetailDrawer detail={detail} onClose={() => setDetail(null)} />
    </main>
  );
}
