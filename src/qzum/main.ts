import './style.css';
import {
  SECTION_DEFS,
  cloneDossier,
  dossierHasSectionContent,
  dossierTitle,
  newSectionId,
  normalizeDossier,
  slugify,
  type CustomSection,
  type Dossier,
  type FieldDef,
  type SectionKey,
} from './types';
import {
  PROVIDER_PRESETS,
  QzumApiError,
  generateDossier,
  isProvider,
  loadSettings,
  saveSettings,
  type AiSettings,
  type ProviderId,
  type RecordKind,
} from './api';
import { SAMPLE_DOSSIER } from './sample';

const CURRENT_KEY = 'qzum:current-dossier';

function $<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const sourceText = $<HTMLTextAreaElement>('sourceText');
const charCount = $<HTMLElement>('charCount');
const examples = $<HTMLElement>('examples');
const dropzone = $<HTMLElement>('dropzone');
const imageInput = $<HTMLInputElement>('imageInput');
const previewWrap = $<HTMLElement>('previewWrap');
const previewImage = $<HTMLImageElement>('previewImage');
const previewName = $<HTMLElement>('previewName');
const previewMeta = $<HTMLElement>('previewMeta');
const removeImageBtn = $<HTMLButtonElement>('removeImage');
const dropHint = $<HTMLElement>('dropHint');
const recordTypeSelect = $<HTMLSelectElement>('recordType');
const generateBtn = $<HTMLButtonElement>('generateBtn');
const generateLabel = $<HTMLElement>('generateLabel');
const generateSpinner = $<HTMLElement>('generateSpinner');
const generateStatus = $<HTMLElement>('generateStatus');
const formError = $<HTMLElement>('formError');
const formErrorText = $<HTMLElement>('formErrorText');
const errorSettingsBtn = $<HTMLButtonElement>('errorSettingsBtn');
const settingsBtn = $<HTMLButtonElement>('settingsBtn');
const settingsStatus = $<HTMLElement>('settingsStatus');
const settingsDialog = $<HTMLDialogElement>('settingsDialog');
const settingsForm = $<HTMLFormElement>('settingsForm');
const providerSelect = $<HTMLSelectElement>('providerSelect');
const apiKeyInput = $<HTMLInputElement>('apiKeyInput');
const toggleKeyBtn = $<HTMLButtonElement>('toggleKey');
const textModelInput = $<HTMLInputElement>('textModelInput');
const visionModelInput = $<HTMLInputElement>('visionModelInput');
const settingsHint = $<HTMLElement>('settingsHint');
const clearKeyBtn = $<HTMLButtonElement>('clearKeyBtn');
const closeSettingsBtn = $<HTMLButtonElement>('closeSettings');
const closeSettingsFooter = $<HTMLButtonElement>('closeSettingsFooter');
const blankState = $<HTMLElement>('blankState');
const demoBtn = $<HTMLButtonElement>('demoBtn');
const recordToolbar = $<HTMLElement>('recordToolbar');
const modelBadge = $<HTMLElement>('modelBadge');
const saveStatus = $<HTMLElement>('saveStatus');
const newBtn = $<HTMLButtonElement>('newBtn');
const importBtn = $<HTMLButtonElement>('importBtn');
const exportBtn = $<HTMLButtonElement>('exportBtn');
const copyBtn = $<HTMLButtonElement>('copyBtn');
const printBtn = $<HTMLButtonElement>('printBtn');
const addSectionBtn = $<HTMLButtonElement>('addSectionBtn');
const importFile = $<HTMLInputElement>('importFile');
const dossierEl = $<HTMLElement>('dossier');
const toast = $<HTMLElement>('toast');

interface InputImage {
  dataUrl: string;
  name: string;
  width: number;
  height: number;
  bytes: number;
}

interface SavedState {
  dossier?: unknown;
  savedAt?: number;
  model?: string;
}

let settings: AiSettings = loadSettings();
let image: InputImage | null = null;
let dossier: Dossier | null = null;
let generatedWith = '';
let saveTimer: number | undefined;
let toastTimer: number | undefined;
let tickerTimer: number | undefined;
let tickerIndex = 0;
let busy = false;
let flagBadge: HTMLElement | null = null;
let formProvider: ProviderId = settings.provider;

const numberFormatter = new Intl.NumberFormat('ar-EG');
const dateFormatter = new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const tickerMessages = [
  'نقرأ التفاصيل ونستخرج الهوية…',
  'نرسم الرموز والعلم والشعار…',
  'نرتب الجغرافيا والسكان والاقتصاد…',
  'نراجع الجيش والدبلوماسية والتاريخ…',
  'نصوغ السجل الفخم ونفحص اتساقه…',
];

function setSaveStatus(text: string, state: 'saved' | 'saving' | 'error' | 'idle'): void {
  saveStatus.textContent = text;
  saveStatus.dataset.state = state;
}

function updateCharCount(): void {
  const max = sourceText.maxLength > 0 ? sourceText.maxLength : 12000;
  charCount.textContent = `${numberFormatter.format(sourceText.value.length)} / ${numberFormatter.format(max)}`;
}

function setFormError(message: string | null, keyIssue = false): void {
  if (!message) {
    formError.hidden = true;
    formErrorText.textContent = '';
    errorSettingsBtn.hidden = true;
    return;
  }
  formError.hidden = false;
  formErrorText.textContent = message;
  errorSettingsBtn.hidden = !keyIssue;
}

function showToast(message: string, kind: 'success' | 'error' | 'info' = 'success'): void {
  if (toastTimer) window.clearTimeout(toastTimer);
  toast.className = `toast toast-${kind}`;
  toast.textContent = message;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
    window.setTimeout(() => {
      toast.hidden = true;
    }, 240);
  }, 4200);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} ك.ب`;
  return `${(bytes / 1024 / 1024).toFixed(1)} م.ب`;
}

function updateSettingsStatus(): void {
  const hasLocalKey = settings.apiKey.trim().length > 0;
  settingsStatus.textContent = hasLocalKey ? 'AI · مفتاح محلي' : 'AI · إعداد';
  settingsBtn.classList.toggle('is-ready', hasLocalKey);
  settingsBtn.classList.remove('is-error');
}

function syncSettingsForm(): void {
  formProvider = settings.provider;
  providerSelect.value = settings.provider;
  apiKeyInput.value = settings.apiKey;
  apiKeyInput.type = 'password';
  toggleKeyBtn.textContent = 'إظهار';
  textModelInput.value = settings.textModel;
  visionModelInput.value = settings.visionModel;
  settingsHint.textContent = PROVIDER_PRESETS[settings.provider].hint;
}

function openSettings(): void {
  syncSettingsForm();
  if (!settingsDialog.open) settingsDialog.showModal();
}

function closeSettings(): void {
  if (settingsDialog.open) settingsDialog.close();
}

function autoGrow(textarea: HTMLTextAreaElement): void {
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight}px`;
}

function updateFlagBadge(): void {
  if (!flagBadge || !dossier) return;
  const flag = dossier.identity.flag;
  const chars = [...flag];
  let glyph = '✦';
  for (let index = 0; index < chars.length; index += 1) {
    const codePoint = chars[index].codePointAt(0) ?? 0;
    const isRegional = codePoint >= 0x1f1e6 && codePoint <= 0x1f1ff;
    if (isRegional && index + 1 < chars.length) {
      const next = chars[index + 1].codePointAt(0) ?? 0;
      if (next >= 0x1f1e6 && next <= 0x1f1ff) {
        glyph = chars[index] + chars[index + 1];
        break;
      }
    }
    if (codePoint >= 0x1f300) {
      glyph = chars[index];
      break;
    }
  }
  flagBadge.textContent = glyph;
  flagBadge.title = flag || 'علم الدولة';
}

function scheduleSave(): void {
  if (!dossier) return;
  setSaveStatus('يحفظ…', 'saving');
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveNow();
  }, 500);
}

function saveNow(): void {
  if (!dossier) return;
  try {
    const payload: SavedState = {
      dossier,
      savedAt: Date.now(),
      model: generatedWith,
    };
    localStorage.setItem(CURRENT_KEY, JSON.stringify(payload));
    setSaveStatus('محفوظ محلياً', 'saved');
  } catch {
    setSaveStatus('تعذر الحفظ', 'error');
  }
}

function updateDocumentTitle(): void {
  document.title = dossier ? `${dossierTitle(dossier)} — QZUM` : 'QZUM — سجل الدولة';
}

function setBusy(value: boolean): void {
  busy = value;
  generateBtn.disabled = value;
  generateBtn.classList.toggle('is-busy', value);
  generateSpinner.hidden = !value;
  generateLabel.textContent = value ? 'جارٍ إنشاء السجل' : 'أنشئ السجل';
  generateStatus.hidden = !value;
  if (value) {
    tickerIndex = 0;
    generateStatus.textContent = tickerMessages[0];
    if (tickerTimer) window.clearInterval(tickerTimer);
    tickerTimer = window.setInterval(() => {
      tickerIndex = (tickerIndex + 1) % tickerMessages.length;
      generateStatus.textContent = tickerMessages[tickerIndex];
    }, 2800);
  } else {
    if (tickerTimer) window.clearInterval(tickerTimer);
    tickerTimer = undefined;
    generateStatus.hidden = true;
  }
}

function updateModelBadge(): void {
  if (!generatedWith) {
    modelBadge.hidden = true;
    modelBadge.textContent = '';
    return;
  }
  modelBadge.hidden = false;
  modelBadge.textContent = generatedWith;
}

function buildField(
  current: Dossier,
  sectionKey: SectionKey,
  field: FieldDef,
  value: string,
): HTMLElement {
  const wrap = h('div', `record-field${field.long ? ' is-long' : ''}`);
  const inputId = `field-${sectionKey}-${field.key}`;
  const label = h('label', 'record-label', field.label);
  label.htmlFor = inputId;

  let control: HTMLInputElement | HTMLTextAreaElement;
  if (field.long) {
    control = h('textarea', 'record-input');
    control.rows = 1;
  } else {
    control = h('input', 'record-input');
    control.type = 'text';
  }
  control.id = inputId;
  control.value = value;
  control.dir = 'auto';
  control.spellcheck = true;
  control.setAttribute('aria-label', field.label);
  control.addEventListener('input', () => {
    current[sectionKey][field.key] = control.value;
    if (sectionKey === 'identity' && field.key === 'flag') updateFlagBadge();
    if (control instanceof HTMLTextAreaElement) autoGrow(control);
    scheduleSave();
  });

  wrap.append(label, control);
  if (control instanceof HTMLTextAreaElement) {
    requestAnimationFrame(() => autoGrow(control));
  }
  return wrap;
}

function buildSection(current: Dossier, section: (typeof SECTION_DEFS)[number]): HTMLElement {
  const wrapper = h('section', 'record-section');
  wrapper.dataset.section = section.key;
  const head = h('div', 'section-head');
  head.append(
    h('span', 'section-index', section.kicker),
    h('h2', 'section-title', section.title),
  );
  const body = h('div', 'section-fields');
  for (const field of section.fields) {
    body.append(buildField(current, section.key, field, current[section.key][field.key] ?? ''));
  }
  wrapper.append(head, body);
  return wrapper;
}

function buildNotes(current: Dossier): HTMLElement {
  const wrapper = h('section', 'record-section notes-section');
  const head = h('div', 'section-head');
  head.append(
    h('span', 'section-index', '✦'),
    h('h2', 'section-title', 'ملاحظات أمين السجل'),
  );
  const field = h('div', 'record-field is-long');
  const label = h('label', 'record-label', 'ملاحظات إضافية');
  const textarea = h('textarea', 'record-input notes-input');
  textarea.id = 'field-notes';
  label.htmlFor = textarea.id;
  textarea.rows = 2;
  textarea.value = current.notes;
  textarea.dir = 'auto';
  textarea.placeholder = 'أضف ملاحظات، مصادر، أو تحفظات على السجل…';
  textarea.addEventListener('input', () => {
    current.notes = textarea.value;
    autoGrow(textarea);
    scheduleSave();
  });
  field.append(label, textarea);
  wrapper.append(head, field);
  requestAnimationFrame(() => autoGrow(textarea));
  return wrapper;
}

function buildCustomSection(current: Dossier, item: CustomSection): HTMLElement {
  const wrapper = h('section', 'record-section custom-section');
  const head = h('div', 'section-head custom-head');
  const titleWrap = h('div', 'custom-title-wrap');
  const kicker = h('span', 'section-index', '✦');
  const title = h('input', 'custom-title');
  title.type = 'text';
  title.value = item.title;
  title.dir = 'auto';
  title.setAttribute('aria-label', 'عنوان القسم المخصص');
  title.dataset.customTitle = item.id;
  title.addEventListener('input', () => {
    item.title = title.value;
    scheduleSave();
  });
  titleWrap.append(kicker, title);
  const remove = h('button', 'remove-section', '×');
  remove.type = 'button';
  remove.title = 'حذف القسم';
  remove.setAttribute('aria-label', 'حذف القسم المخصص');
  remove.addEventListener('click', () => {
    current.customSections = current.customSections.filter((entry) => entry.id !== item.id);
    renderDossier();
    saveNow();
  });
  head.append(titleWrap, remove);

  const field = h('div', 'record-field is-long');
  const label = h('label', 'record-label', 'محتوى القسم');
  const body = h('textarea', 'record-input custom-body');
  body.id = `custom-body-${item.id}`;
  label.htmlFor = body.id;
  body.rows = 2;
  body.value = item.body;
  body.dir = 'auto';
  body.placeholder = 'اكتب ما تريد إضافته…';
  body.addEventListener('input', () => {
    item.body = body.value;
    autoGrow(body);
    scheduleSave();
  });
  field.append(label, body);
  wrapper.append(head, field);
  requestAnimationFrame(() => autoGrow(body));
  return wrapper;
}

function renderDossier(): void {
  const current = dossier;
  if (!current) {
    blankState.hidden = false;
    recordToolbar.hidden = true;
    dossierEl.hidden = true;
    dossierEl.replaceChildren();
    flagBadge = null;
    generatedWith = '';
    updateModelBadge();
    setSaveStatus('', 'idle');
    updateDocumentTitle();
    return;
  }

  blankState.hidden = true;
  recordToolbar.hidden = false;
  dossierEl.hidden = false;
  updateModelBadge();
  updateDocumentTitle();
  dossierEl.replaceChildren();

  const head = h('header', 'dossier-head');
  const seal = h('div', 'dossier-seal');
  seal.append(
    h('span', 'seal-star', '✦'),
    h('span', 'seal-word', 'QZUM'),
    h('span', 'seal-caption', 'RECORD'),
  );

  const identityBlock = h('div', 'dossier-identity');
  const code = h('div', 'dossier-code', 'MALINES · ARCHIVE / QZUM');
  const titleInput = h('input', 'dossier-title-input');
  titleInput.type = 'text';
  titleInput.value = current.meta.title;
  titleInput.dir = 'auto';
  titleInput.setAttribute('aria-label', 'عنوان السجل');
  titleInput.addEventListener('input', () => {
    current.meta.title = titleInput.value;
    updateDocumentTitle();
    scheduleSave();
  });
  const subtitleInput = h('input', 'dossier-subtitle-input');
  subtitleInput.type = 'text';
  subtitleInput.value = current.meta.subtitle;
  subtitleInput.dir = 'auto';
  subtitleInput.setAttribute('aria-label', 'العنوان الفرعي');
  subtitleInput.addEventListener('input', () => {
    current.meta.subtitle = subtitleInput.value;
    scheduleSave();
  });
  const tagline = h('div', 'dossier-tagline');
  const taglineInput = h('input', 'dossier-tagline-input');
  taglineInput.type = 'text';
  taglineInput.value = current.meta.tagline;
  taglineInput.dir = 'auto';
  taglineInput.placeholder = 'شعار السجل…';
  taglineInput.setAttribute('aria-label', 'شعار السجل');
  taglineInput.addEventListener('input', () => {
    current.meta.tagline = taglineInput.value;
    scheduleSave();
  });
  tagline.append(taglineInput);

  const metaRow = h('div', 'dossier-meta-row');
  const metaFields: Array<{ key: 'era' | 'classification' | 'confidence'; label: string }> = [
    { key: 'era', label: 'الحقبة' },
    { key: 'classification', label: 'التصنيف' },
    { key: 'confidence', label: 'الثقة' },
  ];
  for (const metaField of metaFields) {
    const cell = h('div', 'head-meta-field');
    const label = h('span', 'head-meta-label', metaField.label);
    const input = h('input', 'head-meta-input');
    input.type = 'text';
    input.value = current.meta[metaField.key];
    input.dir = 'auto';
    input.setAttribute('aria-label', metaField.label);
    input.addEventListener('input', () => {
      current.meta[metaField.key] = input.value;
      scheduleSave();
    });
    cell.append(label, input);
    metaRow.append(cell);
  }

  identityBlock.append(code, titleInput, subtitleInput, tagline, metaRow);

  const flagWrap = h('div', 'dossier-flag-wrap');
  flagBadge = h('div', 'dossier-flag', '✦');
  flagBadge.title = current.identity.flag || 'علم الدولة';
  const flagLabel = h('span', 'flag-label', 'العلم');
  flagWrap.append(flagBadge, flagLabel);

  head.append(seal, identityBlock, flagWrap);
  dossierEl.append(head, h('div', 'dossier-rule'));

  const sections = h('div', 'dossier-sections');
  for (const section of SECTION_DEFS) {
    sections.append(buildSection(current, section));
  }
  dossierEl.append(sections);

  if (current.customSections.length > 0) {
    const customWrap = h('div', 'custom-sections');
    customWrap.append(h('div', 'custom-divider', 'أقسام مضافة'));
    for (const item of current.customSections) {
      customWrap.append(buildCustomSection(current, item));
    }
    dossierEl.append(customWrap);
  }

  dossierEl.append(buildNotes(current));

  const footer = h('footer', 'dossier-footer');
  const footerLeft = h('div', 'footer-left');
  footerLeft.append(
    h('span', 'footer-brand', 'QZUM'),
    h('span', 'footer-sep', '·'),
    h('span', 'footer-muted', 'Malines Archive'),
  );
  const footerRight = h('div', 'footer-right');
  footerRight.append(
    h('span', 'footer-muted', `آخر تحديث ${dateFormatter.format(new Date())}`),
  );
  footer.append(footerLeft, footerRight);
  dossierEl.append(footer);

  updateFlagBadge();
  if (!saveStatus.textContent || saveStatus.dataset.state === 'idle') {
    setSaveStatus('محفوظ محلياً', 'saved');
  }
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image_load_failed'));
    img.src = src;
  });
}

async function prepareImage(file: File): Promise<InputImage | null> {
  if (!file.type.startsWith('image/')) {
    showToast('الملف المرفق ليس صورة. اختر صورة PNG أو JPG أو WebP.', 'error');
    return null;
  }
  if (file.size > 15 * 1024 * 1024) {
    showToast('حجم الصورة أكبر من ١٥ م.ب. اختر صورة أصغر.', 'error');
    return null;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);

    const draw = (maxDimension: number, quality: number) => {
      const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('canvas_unavailable');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(img, 0, 0, width, height);
      return {
        dataUrl: canvas.toDataURL('image/jpeg', quality),
        width,
        height,
      };
    };

    let rendered = draw(1800, 0.86);
    if (rendered.dataUrl.length > 3_800_000) {
      rendered = draw(1600, 0.62);
    }
    if (rendered.dataUrl.length > 4_200_000) {
      rendered = draw(1200, 0.7);
    }
    const base64 = rendered.dataUrl.slice(rendered.dataUrl.indexOf(',') + 1);
    const bytes = Math.round(base64.length * 0.75);

    return {
      dataUrl: rendered.dataUrl,
      name: file.name || 'صورة مرافقة',
      width: rendered.width,
      height: rendered.height,
      bytes,
    };
  } catch {
    showToast('تعذّر قراءة الصورة. جرّب صورة أخرى.', 'error');
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function renderImagePreview(): void {
  const hasImage = image !== null;
  previewWrap.hidden = !hasImage;
  dropzone.classList.toggle('has-image', hasImage);
  dropHint.hidden = hasImage;
  if (!image) {
    previewImage.removeAttribute('src');
    previewName.textContent = '';
    previewMeta.textContent = '';
    return;
  }
  previewImage.src = image.dataUrl;
  previewName.textContent = image.name;
  previewMeta.textContent = `${numberFormatter.format(image.width)} × ${numberFormatter.format(image.height)} · ${formatBytes(image.bytes)}`;
}

async function handleFile(file: File): Promise<void> {
  dropzone.classList.add('is-processing');
  dropzone.setAttribute('aria-busy', 'true');
  const prepared = await prepareImage(file);
  dropzone.classList.remove('is-processing');
  dropzone.removeAttribute('aria-busy');
  if (!prepared) {
    renderImagePreview();
    return;
  }
  image = prepared;
  renderImagePreview();
  showToast('تم تجهيز الصورة. سيستخدمها النموذج مع النص إن وُجد.', 'success');
}

function clearImage(): void {
  image = null;
  imageInput.value = '';
  renderImagePreview();
}

function clearDossier(): void {
  if (dossier && !window.confirm('سيُحذف السجل الحالي من هذه المسودة. هل تريد المتابعة؟')) return;
  dossier = null;
  generatedWith = '';
  localStorage.removeItem(CURRENT_KEY);
  setFormError(null);
  sourceText.value = '';
  updateCharCount();
  clearImage();
  renderDossier();
  showToast('بدأت سجلاً جديداً.', 'info');
}

function loadSavedDossier(): void {
  try {
    const raw = localStorage.getItem(CURRENT_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as SavedState;
    if (!parsed.dossier) return;
    const candidate = normalizeDossier(parsed.dossier);
    if (!dossierHasSectionContent(candidate)) return;
    dossier = candidate;
    generatedWith = typeof parsed.model === 'string' ? parsed.model : 'سجل محفوظ';
  } catch {
    dossier = null;
    generatedWith = '';
  }
}

async function handleGenerate(): Promise<void> {
  if (busy) return;
  const text = sourceText.value.trim();
  if (!text && !image) {
    setFormError('أضف تفاصيل مكتوبة أو صورة للدولة أولاً.', false);
    sourceText.focus();
    showToast('المدخل فارغ: أضف نصاً أو صورة.', 'info');
    return;
  }

  setFormError(null);
  setBusy(true);
  try {
    const result = await generateDossier(
      {
        text,
        imageDataUrl: image?.dataUrl ?? null,
        recordType: recordTypeSelect.value as RecordKind,
      },
      settings,
    );
    dossier = result.dossier;
    generatedWith = `${PROVIDER_PRESETS[result.provider].short} · ${result.model}`;
    settingsBtn.classList.remove('is-error');
    settingsBtn.classList.add('is-ready');
    settingsStatus.textContent = 'AI · متصل';
    renderDossier();
    saveNow();
    showToast('تم إنشاء السجل. كل حقل قابل للتعديل الآن.', 'success');
    if (window.matchMedia('(max-width: 1020px)').matches) {
      dossierEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch (error) {
    const keyIssue =
      error instanceof QzumApiError &&
      (error.code === 'missing_key' || error.status === 401 || error.code === 'provider_error');
    if (keyIssue) {
      settingsBtn.classList.remove('is-ready');
      settingsBtn.classList.add('is-error');
      settingsStatus.textContent = 'AI · تحقق';
    }
    const message =
      error instanceof Error ? error.message : 'تعذّر إنشاء السجل. حاول مرة أخرى.';
    setFormError(message, keyIssue);
    showToast(message, 'error');
  } finally {
    setBusy(false);
  }
}

function loadDemo(): void {
  dossier = cloneDossier(SAMPLE_DOSSIER);
  generatedWith = 'مثال توضيحي';
  renderDossier();
  saveNow();
  showToast('تم تحميل مثال كامل. جرّب تعديله أو أنشئ سجلك.', 'info');
  if (window.matchMedia('(max-width: 1020px)').matches) {
    dossierEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function exportDossier(): void {
  if (!dossier) return;
  const payload = {
    app: 'qzum',
    version: 1,
    exportedAt: new Date().toISOString(),
    dossier,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `qzum-${slugify(dossierTitle(dossier))}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('تم تصدير السجل بصيغة JSON.', 'success');
}

async function copyDossier(): Promise<void> {
  if (!dossier) return;
  const text = JSON.stringify(dossier, null, 2);
  try {
    await navigator.clipboard.writeText(text);
    showToast('تم نسخ بيانات السجل.', 'success');
  } catch {
    const helper = h('textarea');
    helper.value = text;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.append(helper);
    helper.select();
    document.execCommand('copy');
    helper.remove();
    showToast('تم نسخ بيانات السجل.', 'success');
  }
}

function importDossier(file: File): void {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result)) as unknown;
      const candidate = normalizeDossier(parsed);
      if (!dossierHasSectionContent(candidate)) {
        showToast('الملف لا يحتوي على حقول سجل صالحة.', 'error');
        return;
      }
      dossier = candidate;
      generatedWith = 'سجل مستورد';
      renderDossier();
      saveNow();
      showToast('تم استيراد السجل. يمكنك تعديله الآن.', 'success');
    } catch {
      showToast('تعذّر قراءة ملف JSON. تأكد من أنه ملف Qzum صالح.', 'error');
    } finally {
      importFile.value = '';
    }
  };
  reader.onerror = () => {
    importFile.value = '';
    showToast('تعذّرت قراءة الملف.', 'error');
  };
  reader.readAsText(file);
}

function addCustomSection(): void {
  if (!dossier) return;
  const section: CustomSection = {
    id: newSectionId(),
    title: 'قسم جديد',
    body: '',
  };
  dossier.customSections.push(section);
  renderDossier();
  saveNow();
  requestAnimationFrame(() => {
    const input = dossierEl.querySelector<HTMLInputElement>(`[data-custom-title="${section.id}"]`);
    input?.focus();
    input?.select();
  });
}

function handleSettingsSubmit(event: SubmitEvent): void {
  event.preventDefault();
  const provider = isProvider(providerSelect.value) ? providerSelect.value : 'groq';
  const preset = PROVIDER_PRESETS[provider];
  settings = {
    provider,
    apiKey: apiKeyInput.value.trim(),
    textModel: textModelInput.value.trim() || preset.textModel,
    visionModel: visionModelInput.value.trim() || preset.visionModel,
  };
  saveSettings(settings);
  formProvider = provider;
  updateSettingsStatus();
  if (!formError.hidden) setFormError(null);
  closeSettings();
  showToast('حُفظت إعدادات الذكاء الاصطناعي محلياً في متصفحك.', 'success');
}

function handleProviderChange(): void {
  if (!isProvider(providerSelect.value)) return;
  const next = providerSelect.value;
  const previous = PROVIDER_PRESETS[formProvider];
  const nextPreset = PROVIDER_PRESETS[next];
  if (!textModelInput.value.trim() || textModelInput.value.trim() === previous.textModel) {
    textModelInput.value = nextPreset.textModel;
  }
  if (!visionModelInput.value.trim() || visionModelInput.value.trim() === previous.visionModel) {
    visionModelInput.value = nextPreset.visionModel;
  }
  settingsHint.textContent = nextPreset.hint;
  formProvider = next;
}

// ---------------------------------------------------------------- event wiring

sourceText.addEventListener('input', updateCharCount);

examples.addEventListener('click', (event) => {
  const target = event.target as HTMLElement | null;
  const button = target?.closest<HTMLButtonElement>('button[data-text]');
  if (!button) return;
  sourceText.value = button.dataset.text ?? '';
  updateCharCount();
  sourceText.focus();
});

dropzone.addEventListener('click', (event) => {
  const target = event.target as HTMLElement | null;
  if (target?.closest('#removeImage')) return;
  imageInput.click();
});

dropzone.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('#removeImage')) return;
  event.preventDefault();
  imageInput.click();
});

imageInput.addEventListener('change', () => {
  const file = imageInput.files?.[0];
  if (file) void handleFile(file);
  imageInput.value = '';
});

removeImageBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  clearImage();
});

for (const eventName of ['dragover', 'dragenter'] as const) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add('is-dragging');
  });
}
for (const eventName of ['dragleave', 'dragend'] as const) {
  dropzone.addEventListener(eventName, () => {
    dropzone.classList.remove('is-dragging');
  });
}
dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropzone.classList.remove('is-dragging');
  const file = event.dataTransfer?.files?.[0];
  if (file) void handleFile(file);
});

document.addEventListener('paste', (event) => {
  const files = event.clipboardData?.files;
  if (!files || files.length === 0) return;
  const file = Array.from(files).find((item) => item.type.startsWith('image/'));
  if (!file) return;
  event.preventDefault();
  void handleFile(file);
});

generateBtn.addEventListener('click', () => {
  void handleGenerate();
});

settingsBtn.addEventListener('click', openSettings);
errorSettingsBtn.addEventListener('click', openSettings);
closeSettingsBtn.addEventListener('click', closeSettings);
closeSettingsFooter.addEventListener('click', closeSettings);

settingsDialog.addEventListener('click', (event) => {
  if (event.target === settingsDialog) closeSettings();
});

settingsForm.addEventListener('submit', handleSettingsSubmit);
providerSelect.addEventListener('change', handleProviderChange);

toggleKeyBtn.addEventListener('click', () => {
  const showing = apiKeyInput.type === 'text';
  apiKeyInput.type = showing ? 'password' : 'text';
  toggleKeyBtn.textContent = showing ? 'إظهار' : 'إخفاء';
});

clearKeyBtn.addEventListener('click', () => {
  apiKeyInput.value = '';
  settings = { ...settings, apiKey: '' };
  saveSettings(settings);
  updateSettingsStatus();
  apiKeyInput.focus();
  showToast('تم مسح المفتاح المحلي. سيُستخدم مفتاح الخادم إن وُجد.', 'info');
});

demoBtn.addEventListener('click', loadDemo);
newBtn.addEventListener('click', clearDossier);
exportBtn.addEventListener('click', exportDossier);
copyBtn.addEventListener('click', () => {
  void copyDossier();
});
printBtn.addEventListener('click', () => window.print());
addSectionBtn.addEventListener('click', addCustomSection);
importBtn.addEventListener('click', () => importFile.click());
importFile.addEventListener('change', () => {
  const file = importFile.files?.[0];
  if (file) importDossier(file);
});

window.addEventListener('pagehide', () => {
  if (dossier) saveNow();
});

// ---------------------------------------------------------------- initial state

updateCharCount();
syncSettingsForm();
updateSettingsStatus();
loadSavedDossier();
renderDossier();
if (dossier) {
  showToast('استُعيد آخر سجل محفوظ من هذا المتصفح.', 'info');
}
