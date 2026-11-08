import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AnalysisResult,
  AppInfo,
  AppSettings,
  ContextJson,
  PublicSettings,
  Scenario,
  StoredScenarioSummary,
  ValidationReport,
} from '../shared/types';
import { parseContextText, validateContext } from '../shared/schema';
import { TopBar } from './components/TopBar';
import { InputScreen, type InputError, type LoadingState } from './components/InputScreen';
import { ResultScreen } from './components/ResultScreen';
import { SettingsModal } from './components/SettingsModal';
import { YearModal } from './components/YearModal';
import { ScenarioDrawer } from './components/ScenarioDrawer';
import { ToastStack, type ToastKind, type ToastMessage } from './components/Toast';
import { SAMPLE_CONTEXT_TEXT, SAMPLE_REQUEST } from './lib/sample';
import { resultToCsv, resultToJson, scenarioToJson, summaryText } from './lib/export';

type View = 'input' | 'result';

export default function App() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [scenarios, setScenarios] = useState<StoredScenarioSummary[]>([]);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [view, setView] = useState<View>('input');

  const [requestText, setRequestText] = useState('');
  const [contextText, setContextText] = useState('');
  const [contextName, setContextName] = useState('');
  const [context, setContext] = useState<ContextJson | null>(null);
  const [validation, setValidation] = useState<ValidationReport | null>(null);

  const [loading, setLoading] = useState<LoadingState>('idle');
  const [error, setError] = useState<InputError | null>(null);
  const [yearBusy, setYearBusy] = useState(false);
  const [yearError, setYearError] = useState<InputError | null>(null);
  const [yearModalOpen, setYearModalOpen] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [scenarioDrawerOpen, setScenarioDrawerOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastId = useRef(0);

  const toast = useCallback((kind: ToastKind, title: string, detail?: string) => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((current) => [...current, { id, kind, title, detail }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 5200);
  }, []);

  const refreshScenarios = useCallback(async () => {
    if (!window.ecc) return;
    try {
      setScenarios(await window.ecc.listScenarios());
    } catch {
      // The scenario list is non-critical; keep the current UI state.
    }
  }, []);

  useEffect(() => {
    if (!window.ecc) {
      setError({
        code: 'E_RUNTIME',
        message_ar: 'لم يتم العثور على جسر Electron. شغّل التطبيق عبر Malines ECC Utils أو npm run dev.',
      });
      return;
    }
    void Promise.all([window.ecc.getAppInfo(), window.ecc.getSettings(), window.ecc.listScenarios()])
      .then(([info, loadedSettings, loadedScenarios]) => {
        setAppInfo(info);
        setSettings(loadedSettings);
        setScenarios(loadedScenarios);
      })
      .catch((reason) => {
        setError({
          code: 'E_RUNTIME',
          message_ar: 'تعذر تحميل إعدادات التطبيق.',
          details: reason instanceof Error ? reason.message : String(reason),
        });
      });
  }, []);

  const handleContextText = useCallback((value: string, name = 'context.json') => {
    setContextText(value);
    setContextName(name);
    setError(null);
    if (!value.trim()) {
      setContext(null);
      setValidation(null);
      return;
    }
    const parsed = parseContextText(value);
    if (!parsed.ok) {
      setContext(null);
      setValidation({
        ok: false,
        issues: [{ code: 'E_INPUT_JSON_PARSE', message_ar: `JSON غير صالح: ${parsed.error}`, severity: 'error' }],
        warnings: [],
        normalized_context: {},
      });
      return;
    }
    const report = validateContext(parsed.value);
    if (parsed.usedComments) {
      report.warnings = [
        ...report.warnings,
        {
          code: 'W_JSONC_COMMENTS',
          message_ar: 'تم العثور على تعليقات في JSON وتم تنظيفها قبل التحليل.',
          severity: 'warning',
        },
      ];
    }
    setValidation(report);
    setContext(report.normalized_context);
  }, []);

  const handleValidate = useCallback(() => {
    setLoading('validating');
    setError(null);
    window.setTimeout(() => {
      handleContextText(contextText, contextName || 'context.json');
      const requestLength = requestText.trim().length;
      if (requestLength < 10 || requestLength > 2000) {
        setError({
          code: 'E_INPUT_SCHEMA',
          message_ar: 'وصف المشروع يجب أن يكون بين 10 و2000 حرف.',
        });
      }
      setLoading('idle');
    }, 180);
  }, [contextName, contextText, handleContextText, requestText]);

  const handleLoadSample = useCallback(() => {
    setRequestText(SAMPLE_REQUEST);
    handleContextText(SAMPLE_CONTEXT_TEXT, 'sample-kiy-motors.json');
    toast('info', 'تم تحميل مثال معرض السيارات', 'عدّل الطلب أو السياق قبل التحليل إن أردت.');
  }, [handleContextText, toast]);

  const runFirstYear = useCallback(async () => {
    if (!window.ecc) return;
    if (!context || !validation?.ok) {
      setError({ code: 'E_INPUT_SCHEMA', message_ar: 'تحقق من ملف السياق أولًا.' });
      return;
    }
    const requestLength = requestText.trim().length;
    if (requestLength < 10 || requestLength > 2000) {
      setError({ code: 'E_INPUT_SCHEMA', message_ar: 'وصف المشروع يجب أن يكون بين 10 و2000 حرف.' });
      return;
    }
    setLoading('calling_model');
    setError(null);
    const repairTimer = window.setTimeout(() => setLoading('repairing'), 25000);
    try {
      const response = await window.ecc.analyze({ request_text: requestText, context, year: 1 });
      if (!response.ok) {
        setError({ code: response.error.code, message_ar: response.error.message_ar, details: response.error.details });
        toast('error', 'تعذر إكمال التحليل', response.error.message_ar);
        return;
      }
      setScenario(response.scenario);
      setResult(response.result);
      setView('result');
      setYearError(null);
      await refreshScenarios();
      toast('success', 'اكتمل تحليل السنة الأولى', `${response.result.revenue.streams.length} مصدر إيراد · ثقة ${Math.round(response.result.confidence.overall * 100)}%`);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setError({ code: 'E_INTERNAL', message_ar: 'حدث خطأ غير متوقع أثناء التحليل.', details: message });
      toast('error', 'خطأ غير متوقع', message);
    } finally {
      window.clearTimeout(repairTimer);
      setLoading('idle');
    }
  }, [context, refreshScenarios, requestText, toast, validation]);

  const handleYearCalculate = useCallback(async (changeText: string | null) => {
    if (!window.ecc || !scenario || !result) return;
    const currentRun = scenario.years.find((run) => run.year === result.scenario.year);
    if (!currentRun) {
      setYearError({ code: 'E_YEAR2_NO_BASELINE', message_ar: 'لا توجد نتيجة سنة سابقة صالحة.' });
      return;
    }
    setYearBusy(true);
    setYearError(null);
    try {
      const response = await window.ecc.analyze({
        request_text: scenario.request_text,
        context: scenario.context,
        year: result.scenario.year + 1,
        prior_year: currentRun,
        change_text: changeText,
        scenario_id: scenario.id,
      });
      if (!response.ok) {
        setYearError({ code: response.error.code, message_ar: response.error.message_ar, details: response.error.details });
        return;
      }
      setScenario(response.scenario);
      setResult(response.result);
      setYearModalOpen(false);
      setView('result');
      await refreshScenarios();
      toast(
        'success',
        `اكتملت السنة ${response.result.scenario.year}`,
        changeText ? 'تم تطبيق التغيير الموصوف فقط.' : 'تم ترحيل السنة السابقة دون تغيير.',
      );
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setYearError({ code: 'E_INTERNAL', message_ar: 'تعذر حساب السنة الجديدة.', details: message });
    } finally {
      setYearBusy(false);
    }
  }, [refreshScenarios, result, scenario, toast]);

  const handleRetryCurrent = useCallback(async () => {
    if (!window.ecc || !scenario || !result) return;
    const currentRun = scenario.years.find((run) => run.year === result.scenario.year);
    if (!currentRun) return;
    if (result.scenario.year === 1) {
      setRequestText(scenario.request_text);
      handleContextText(JSON.stringify(scenario.context, null, 2), 'context.json');
      setView('input');
      toast('info', 'أعد التحليل من شاشة الإدخال', 'البيانات محمّلة مسبقًا.');
      return;
    }
    setYearBusy(true);
    try {
      const prior = scenario.years.find((run) => run.year === currentRun.year - 1) ?? null;
      const response = await window.ecc.analyze({
        request_text: scenario.request_text,
        context: scenario.context,
        year: currentRun.year,
        prior_year: prior,
        change_text: currentRun.change_text,
        scenario_id: scenario.id,
      });
      if (!response.ok) {
        toast('error', 'تعذر إعادة الحساب', response.error.message_ar);
        return;
      }
      setScenario(response.scenario);
      setResult(response.result);
      await refreshScenarios();
      toast('success', `أُعيد حساب السنة ${response.result.scenario.year}`);
    } finally {
      setYearBusy(false);
    }
  }, [handleContextText, refreshScenarios, result, scenario, toast]);

  const handleOpenScenario = useCallback(async (id: string) => {
    if (!window.ecc) return;
    const loaded = await window.ecc.getScenario(id);
    if (!loaded) {
      toast('error', 'السيناريو غير موجود');
      return;
    }
    const latest = loaded.years.reduce<AnalysisResult | null>(
      (best, run) => (!best || run.year > best.scenario.year ? run.result : best),
      null,
    );
    setScenario(loaded);
    setResult(latest);
    setRequestText(loaded.request_text);
    setContext(loaded.context);
    setContextText(JSON.stringify(loaded.context, null, 2));
    setContextName(`scenario-${loaded.id}.json`);
    setValidation(validateContext(loaded.context));
    setView(latest ? 'result' : 'input');
    setScenarioDrawerOpen(false);
    toast('info', 'تم فتح السيناريو', `${loaded.years.length} سنة محفوظة.`);
  }, [toast]);

  const handleDeleteScenario = useCallback(async (id: string) => {
    if (!window.ecc) return;
    const deleted = await window.ecc.deleteScenario(id);
    if (deleted) {
      await refreshScenarios();
      if (scenario?.id === id) {
        setScenario(null);
        setResult(null);
        setView('input');
      }
      toast('info', 'حُذف السيناريو');
    }
  }, [refreshScenarios, scenario?.id, toast]);

  const handleNew = useCallback(() => {
    setScenario(null);
    setResult(null);
    setView('input');
    setRequestText('');
    setContextText('');
    setContextName('');
    setContext(null);
    setValidation(null);
    setError(null);
    setYearError(null);
    setScenarioDrawerOpen(false);
  }, []);

  const handleSaveSettings = useCallback(async (input: Partial<AppSettings>) => {
    if (!window.ecc) return;
    setSettingsBusy(true);
    setSettingsError(null);
    try {
      const saved = await window.ecc.saveSettings(input);
      setSettings(saved);
      setSettingsOpen(false);
      toast('success', 'حُفظت الإعدادات');
    } catch (reason) {
      setSettingsError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSettingsBusy(false);
    }
  }, [toast]);

  const handleExport = useCallback(async (kind: 'json' | 'csv' | 'pdf') => {
    if (!window.ecc || !scenario || !result) return;
    if (kind === 'pdf') {
      window.print();
      return;
    }
    const base = `malines-ecc-${scenario.id}-y${result.scenario.year}`;
    if (kind === 'json') {
      const saved = await window.ecc.saveTextFile({
        title: 'حفظ النتيجة JSON',
        defaultPath: `${base}.json`,
        content: scenarioToJson(scenario),
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });
      if (!saved.canceled) toast('success', 'حُفظ ملف JSON', saved.filePath);
      return;
    }
    const saved = await window.ecc.saveTextFile({
      title: 'حفظ الجداول CSV',
      defaultPath: `${base}.csv`,
      content: resultToCsv(result),
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    });
    if (!saved.canceled) toast('success', 'حُفظ ملف CSV', saved.filePath);
  }, [result, scenario, toast]);

  const handleCopySummary = useCallback(async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(summaryText(result));
      toast('success', 'نُسخ الملخص إلى الحافظة');
    } catch {
      toast('error', 'تعذر النسخ إلى الحافظة');
    }
  }, [result, toast]);

  return (
    <div className="app-shell">
      <TopBar
        onNew={handleNew}
        onSettings={() => {
          setSettingsError(null);
          setSettingsOpen(true);
        }}
        onScenarios={() => setScenarioDrawerOpen(true)}
        version={appInfo?.version ?? '0.1.0'}
        hasScenario={Boolean(scenario)}
      />

      {!window.ecc ? (
        <div className="runtime-banner">
          يجب تشغيل التطبيق عبر Electron. واجهة المتصفح لا تملك وصولًا إلى مزوّد الذكاء الاصطناعي أو التخزين المحلي.
        </div>
      ) : null}

      {view === 'input' || !scenario || !result ? (
        <InputScreen
          requestText={requestText}
          onRequestText={setRequestText}
          contextText={contextText}
          onContextText={handleContextText}
          context={context}
          contextName={contextName}
          report={validation}
          settings={settings}
          loading={loading}
          error={error}
          onLoadSample={handleLoadSample}
          onValidate={handleValidate}
          onAnalyze={runFirstYear}
        />
      ) : (
        <ResultScreen
          scenario={scenario}
          result={result}
          settings={settings}
          busy={yearBusy}
          onYear={() => {
            setYearError(null);
            setYearModalOpen(true);
          }}
          onExport={handleExport}
          onCopySummary={handleCopySummary}
          onRetry={handleRetryCurrent}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        busy={settingsBusy}
        error={settingsError}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      <YearModal
        open={yearModalOpen}
        baseYear={result?.scenario.year ?? 1}
        openingCash={result?.ending_cash ?? 0}
        currency={result?.scenario.currency ?? 'USD'}
        locale={String(scenario?.context.meta?.locale ?? 'en-US')}
        busy={yearBusy}
        error={yearError}
        onClose={() => setYearModalOpen(false)}
        onCalculate={handleYearCalculate}
      />

      <ScenarioDrawer
        open={scenarioDrawerOpen}
        scenarios={scenarios}
        currentId={scenario?.id ?? null}
        onClose={() => setScenarioDrawerOpen(false)}
        onOpen={handleOpenScenario}
        onDelete={handleDeleteScenario}
        onNew={handleNew}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((current) => current.filter((item) => item.id !== id))}
      />

      <div className="app-signature">
        <span>MALINES ECC UTILS</span>
        <span>LOCAL-FIRST · DETERMINISTIC</span>
      </div>
      <div className="app-version" dir="ltr">{appInfo ? `v${appInfo.version} · ${appInfo.platform}` : ''}</div>
    </div>
  );
}
