import { useEffect, useState } from 'react';
import { KeyRound, LoaderCircle, Save, Server, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react';
import type { AppSettings, ProviderName, PublicSettings } from '../../shared/types';
import { Modal } from './Modal';

export function SettingsModal({
  open,
  settings,
  busy,
  error,
  onClose,
  onSave,
}: {
  open: boolean;
  settings: PublicSettings | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: Partial<AppSettings>) => void;
}) {
  const [provider, setProvider] = useState<ProviderName>('ollama');
  const [apiBase, setApiBase] = useState('https://api.openai.com/v1');
  const [apiKey, setApiKey] = useState('');
  const [apiModel, setApiModel] = useState('gpt-4.1-mini');
  const [ollamaBase, setOllamaBase] = useState('http://localhost:11434');
  const [ollamaModel, setOllamaModel] = useState('qwen2.5:14b');
  const [temperature, setTemperature] = useState(0.2);
  const [seed, setSeed] = useState(42);
  const [timeoutMs, setTimeoutMs] = useState(90000);
  const [repairAttempts, setRepairAttempts] = useState(2);
  const [maxTokens, setMaxTokens] = useState(6000);
  const [digits, setDigits] = useState<'latin' | 'arabic'>('latin');
  const [clearKey, setClearKey] = useState(false);

  useEffect(() => {
    if (!open || !settings) return;
    setProvider(settings.provider);
    setApiBase(settings.api_base_url);
    setApiModel(settings.api_model);
    setOllamaBase(settings.ollama_base_url);
    setOllamaModel(settings.ollama_model);
    setTemperature(settings.temperature);
    setSeed(settings.seed);
    setTimeoutMs(settings.timeout_ms);
    setRepairAttempts(settings.max_repair_attempts);
    setMaxTokens(settings.max_output_tokens);
    setDigits(settings.locale_digits);
    setApiKey('');
    setClearKey(false);
  }, [open, settings]);

  const save = () => {
    const input: Partial<AppSettings> = {
      provider,
      api_base_url: apiBase.trim(),
      api_model: apiModel.trim(),
      ollama_base_url: ollamaBase.trim(),
      ollama_model: ollamaModel.trim(),
      temperature,
      seed,
      timeout_ms: timeoutMs,
      max_repair_attempts: repairAttempts,
      max_output_tokens: maxTokens,
      locale_digits: digits,
    };
    if (clearKey) input.api_key = '';
    else if (apiKey.trim()) input.api_key = apiKey.trim();
    onSave(input);
  };

  return (
    <Modal
      open={open}
      title="الإعدادات"
      subtitle="المفاتيح تُحفظ في عملية Electron الرئيسية ولا تظهر في الواجهة."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>إغلاق</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />}
            حفظ الإعدادات
          </button>
        </>
      }
    >
      {error ? <div className="inline-error">{error}</div> : null}

      <div className="settings-section">
        <div className="settings-section-head">
          <Sparkles size={16} />
          <div>
            <strong>مزوّد الذكاء الاصطناعي</strong>
            <span>Ollama محلي افتراضيًا، أو أي API متوافق مع OpenAI.</span>
          </div>
        </div>
        <div className="segmented">
          <button type="button" className={provider === 'ollama' ? 'seg-active' : ''} onClick={() => setProvider('ollama')}>
            <Server size={15} /> Ollama محلي
          </button>
          <button type="button" className={provider === 'api' ? 'seg-active' : ''} onClick={() => setProvider('api')}>
            <KeyRound size={15} /> API متوافق
          </button>
        </div>
      </div>

      {provider === 'ollama' ? (
        <div className="settings-grid">
          <label className="field">
            <span>عنوان Ollama</span>
            <input dir="ltr" value={ollamaBase} onChange={(event) => setOllamaBase(event.target.value)} placeholder="http://localhost:11434" />
          </label>
          <label className="field">
            <span>النموذج</span>
            <input dir="ltr" value={ollamaModel} onChange={(event) => setOllamaModel(event.target.value)} placeholder="qwen2.5:14b" />
          </label>
          <div className="settings-hint span-2">
            <Server size={15} />
            شغّل الخدمة بالأمر <code dir="ltr">ollama serve</code> ثم حمّل النموذج بالأمر <code dir="ltr">ollama pull {ollamaModel || 'qwen2.5:14b'}</code>.
          </div>
        </div>
      ) : (
        <div className="settings-grid">
          <label className="field span-2">
            <span>Base URL</span>
            <input dir="ltr" value={apiBase} onChange={(event) => setApiBase(event.target.value)} placeholder="https://api.openai.com/v1" />
          </label>
          <label className="field">
            <span>النموذج</span>
            <input dir="ltr" value={apiModel} onChange={(event) => setApiModel(event.target.value)} placeholder="gpt-4.1-mini" />
          </label>
          <label className="field">
            <span>مفتاح API {settings?.has_api_key ? '(محفوظ)' : ''}</span>
            <input
              dir="ltr"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={settings?.has_api_key ? 'اتركه فارغًا للإبقاء على المفتاح الحالي' : 'sk-...'}
              autoComplete="off"
            />
          </label>
          {settings?.has_api_key ? (
            <button type="button" className={`btn btn-ghost btn-sm ${clearKey ? 'btn-danger-ghost' : ''}`} onClick={() => setClearKey((value) => !value)}>
              <Trash2 size={14} />
              {clearKey ? 'سيُمسح المفتاح عند الحفظ' : 'مسح المفتاح المحفوظ'}
            </button>
          ) : null}
          <div className="settings-hint span-2">
            <KeyRound size={15} />
            يدعم OpenAI وAzure OpenAI وOpenRouter وGroq وTogether وDeepSeek وأي خدمة متوافقة.
          </div>
        </div>
      )}

      <div className="settings-section">
        <div className="settings-section-head">
          <SlidersHorizontal size={16} />
          <div>
            <strong>ضبط الاستدعاء والعرض</strong>
            <span>القيم المنخفضة تعطي نتائج أكثر ثباتًا.</span>
          </div>
        </div>
        <div className="settings-grid settings-grid-3">
          <label className="field">
            <span>temperature</span>
            <input type="number" dir="ltr" min={0} max={1} step={0.05} value={temperature} onChange={(event) => setTemperature(Number(event.target.value))} />
          </label>
          <label className="field">
            <span>seed</span>
            <input type="number" dir="ltr" value={seed} onChange={(event) => setSeed(Number(event.target.value))} />
          </label>
          <label className="field">
            <span>المهلة (ms)</span>
            <input type="number" dir="ltr" min={10000} max={300000} step={1000} value={timeoutMs} onChange={(event) => setTimeoutMs(Number(event.target.value))} />
          </label>
          <label className="field">
            <span>محاولات الإصلاح</span>
            <input type="number" dir="ltr" min={0} max={4} value={repairAttempts} onChange={(event) => setRepairAttempts(Number(event.target.value))} />
          </label>
          <label className="field">
            <span>أقصى توكنز</span>
            <input type="number" dir="ltr" min={1000} max={16000} step={500} value={maxTokens} onChange={(event) => setMaxTokens(Number(event.target.value))} />
          </label>
          <label className="field">
            <span>أرقام الواجهة</span>
            <select value={digits} onChange={(event) => setDigits(event.target.value as 'latin' | 'arabic')}>
              <option value="latin">لاتينية 0123</option>
              <option value="arabic">عربية-هندية ٠١٢٣</option>
            </select>
          </label>
        </div>
      </div>

      <div className="settings-note">
        لا تُرسل البيانات إلى أي خدمة سحابية عند استخدام Ollama. عند استخدام API، يُرسل وصف المشروع والسياق إلى المزوّد المختار.
      </div>
    </Modal>
  );
}
