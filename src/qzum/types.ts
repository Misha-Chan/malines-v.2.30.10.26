export type SectionKey =
  | 'identity'
  | 'government'
  | 'geography'
  | 'demographics'
  | 'economy'
  | 'military'
  | 'diplomacy'
  | 'history'
  | 'society'
  | 'intelligence';

export interface DossierMeta {
  title: string;
  subtitle: string;
  tagline: string;
  era: string;
  classification: string;
  confidence: string;
}

export type DossierSection = Record<string, string>;

export interface CustomSection {
  id: string;
  title: string;
  body: string;
}

export interface Dossier {
  meta: DossierMeta;
  identity: DossierSection;
  government: DossierSection;
  geography: DossierSection;
  demographics: DossierSection;
  economy: DossierSection;
  military: DossierSection;
  diplomacy: DossierSection;
  history: DossierSection;
  society: DossierSection;
  intelligence: DossierSection;
  notes: string;
  customSections: CustomSection[];
}

export interface FieldDef {
  key: string;
  label: string;
  long?: boolean;
}

export interface SectionDef {
  key: SectionKey;
  title: string;
  kicker: string;
  fields: FieldDef[];
}

export const META_FIELDS: Array<{ key: keyof DossierMeta; label: string; long?: boolean }> = [
  { key: 'title', label: 'عنوان السجل' },
  { key: 'subtitle', label: 'العنوان الفرعي' },
  { key: 'tagline', label: 'شعار السجل', long: true },
  { key: 'era', label: 'الحقبة' },
  { key: 'classification', label: 'التصنيف' },
  { key: 'confidence', label: 'مستوى الثقة' },
];

export const SECTION_DEFS: SectionDef[] = [
  {
    key: 'identity',
    title: 'الهوية والرموز',
    kicker: 'I',
    fields: [
      { key: 'officialName', label: 'الاسم الرسمي' },
      { key: 'commonName', label: 'الاسم الشائع' },
      { key: 'shortName', label: 'الاسم المختصر' },
      { key: 'capital', label: 'العاصمة' },
      { key: 'languages', label: 'اللغات الرسمية' },
      { key: 'currency', label: 'العملة' },
      { key: 'anthem', label: 'النشيد الوطني' },
      { key: 'motto', label: 'الشعار' },
      { key: 'flag', label: 'العلم', long: true },
      { key: 'emblem', label: 'الشعار / الختم', long: true },
      { key: 'founded', label: 'تاريخ التأسيس' },
      { key: 'demonym', label: 'اسم المواطن' },
    ],
  },
  {
    key: 'government',
    title: 'الحكم والسياسة',
    kicker: 'II',
    fields: [
      { key: 'system', label: 'نظام الحكم', long: true },
      { key: 'headOfState', label: 'رئيس الدولة' },
      { key: 'headOfGovernment', label: 'رئيس الحكومة' },
      { key: 'legislature', label: 'الهيئة التشريعية', long: true },
      { key: 'ideology', label: 'الأيديولوجيا', long: true },
      { key: 'powerStructure', label: 'توزيع السلطة', long: true },
      { key: 'stability', label: 'الاستقرار السياسي', long: true },
    ],
  },
  {
    key: 'geography',
    title: 'الجغرافيا',
    kicker: 'III',
    fields: [
      { key: 'region', label: 'المنطقة' },
      { key: 'area', label: 'المساحة' },
      { key: 'climate', label: 'المناخ', long: true },
      { key: 'terrain', label: 'التضاريس', long: true },
      { key: 'majorCities', label: 'المدن الكبرى', long: true },
      { key: 'borders', label: 'الحدود', long: true },
      { key: 'resources', label: 'الموارد الطبيعية', long: true },
    ],
  },
  {
    key: 'demographics',
    title: 'السكان والمجتمع',
    kicker: 'IV',
    fields: [
      { key: 'population', label: 'عدد السكان' },
      { key: 'density', label: 'الكثافة السكانية' },
      { key: 'ethnicGroups', label: 'المجموعات العرقية', long: true },
      { key: 'religions', label: 'الديانات', long: true },
      { key: 'languages', label: 'اللغات', long: true },
      { key: 'literacy', label: 'محو الأمية / التعليم' },
      { key: 'lifeExpectancy', label: 'متوسط العمر' },
    ],
  },
  {
    key: 'economy',
    title: 'الاقتصاد',
    kicker: 'V',
    fields: [
      { key: 'gdp', label: 'الناتج المحلي' },
      { key: 'gdpPerCapita', label: 'نصيب الفرد' },
      { key: 'industries', label: 'الصناعات', long: true },
      { key: 'agriculture', label: 'الزراعة', long: true },
      { key: 'exports', label: 'الصادرات', long: true },
      { key: 'imports', label: 'الواردات', long: true },
      { key: 'tradePartners', label: 'الشركاء التجاريون', long: true },
      { key: 'economicModel', label: 'النموذج الاقتصادي', long: true },
    ],
  },
  {
    key: 'military',
    title: 'القوة العسكرية',
    kicker: 'VI',
    fields: [
      { key: 'branches', label: 'الفروع العسكرية', long: true },
      { key: 'activePersonnel', label: 'القوة العاملة' },
      { key: 'reservePersonnel', label: 'قوات الاحتياط' },
      { key: 'budget', label: 'الإنفاق العسكري' },
      { key: 'doctrine', label: 'العقيدة العسكرية', long: true },
      { key: 'nuclearStatus', label: 'الوضع النووي', long: true },
      { key: 'alliances', label: 'التحالفات', long: true },
      { key: 'threats', label: 'التهديدات', long: true },
    ],
  },
  {
    key: 'diplomacy',
    title: 'الدبلوماسية',
    kicker: 'VII',
    fields: [
      { key: 'allies', label: 'الحلفاء', long: true },
      { key: 'adversaries', label: 'الخصوم', long: true },
      { key: 'neutral', label: 'الحياديون', long: true },
      { key: 'organizations', label: 'المنظمات', long: true },
      { key: 'foreignPolicy', label: 'السياسة الخارجية', long: true },
      { key: 'disputes', label: 'النزاعات', long: true },
    ],
  },
  {
    key: 'history',
    title: 'التاريخ',
    kicker: 'VIII',
    fields: [
      { key: 'summary', label: 'نبذة تاريخية', long: true },
      { key: 'timeline', label: 'محطات مفصلية', long: true },
      { key: 'legacy', label: 'الإرث', long: true },
    ],
  },
  {
    key: 'society',
    title: 'الثقافة والمجتمع',
    kicker: 'IX',
    fields: [
      { key: 'culture', label: 'الثقافة', long: true },
      { key: 'education', label: 'التعليم', long: true },
      { key: 'media', label: 'الإعلام', long: true },
      { key: 'religionAndState', label: 'الدين والدولة', long: true },
      { key: 'notableFigures', label: 'شخصيات بارزة', long: true },
    ],
  },
  {
    key: 'intelligence',
    title: 'التقييم الاستراتيجي',
    kicker: 'X',
    fields: [
      { key: 'strengths', label: 'نقاط القوة', long: true },
      { key: 'vulnerabilities', label: 'نقاط الضعف', long: true },
      { key: 'strategicValue', label: 'القيمة الاستراتيجية', long: true },
      { key: 'assessment', label: 'التقييم', long: true },
    ],
  },
];

export function newSectionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sec-${Math.random().toString(36).slice(2, 10)}`;
}

function emptyMeta(): DossierMeta {
  return {
    title: '',
    subtitle: '',
    tagline: '',
    era: '',
    classification: '',
    confidence: '',
  };
}

function emptySection(key: SectionKey): DossierSection {
  const def = SECTION_DEFS.find((item) => item.key === key);
  const section: DossierSection = {};
  for (const field of def?.fields ?? []) section[field.key] = '';
  return section;
}

export function createEmptyDossier(): Dossier {
  return {
    meta: emptyMeta(),
    identity: emptySection('identity'),
    government: emptySection('government'),
    geography: emptySection('geography'),
    demographics: emptySection('demographics'),
    economy: emptySection('economy'),
    military: emptySection('military'),
    diplomacy: emptySection('diplomacy'),
    history: emptySection('history'),
    society: emptySection('society'),
    intelligence: emptySection('intelligence'),
    notes: '',
    customSections: [],
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => toText(item))
      .filter(Boolean)
      .join('\n');
  }
  const record = asRecord(value);
  if (!record) return '';
  return Object.entries(record)
    .map(([key, item]) => {
      const text = toText(item);
      return text ? `${key}: ${text}` : '';
    })
    .filter(Boolean)
    .join('\n');
}

function parseJsonLoose(value: string): unknown {
  const trimmed = value.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    // Some models wrap the object in a short preamble.
  }
  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try {
      return JSON.parse(trimmed.slice(first, last + 1));
    } catch {
      return null;
    }
  }
  return null;
}

export function normalizeDossier(input: unknown): Dossier {
  const base = createEmptyDossier();
  let root = asRecord(input);
  if (!root && typeof input === 'string') root = asRecord(parseJsonLoose(input));
  if (!root) return base;

  for (const wrapper of ['dossier', 'data', 'record', 'country']) {
    const nested = asRecord(root[wrapper]);
    if (nested && (nested.meta || nested.identity || nested.government)) {
      root = nested;
      break;
    }
  }

  const metaRaw = asRecord(root.meta) ?? {};
  for (const field of META_FIELDS) {
    base.meta[field.key] = toText(metaRaw[field.key] ?? root[field.key]);
  }

  for (const def of SECTION_DEFS) {
    const sectionRaw = asRecord(root[def.key]) ?? {};
    for (const field of def.fields) {
      base[def.key][field.key] = toText(sectionRaw[field.key] ?? root[field.key]);
    }
  }

  base.notes = toText(root.notes ?? root.additionalNotes ?? root.remarks);
  const custom = root.customSections;
  if (Array.isArray(custom)) {
    base.customSections = custom
      .map((item, index) => {
        const record = asRecord(item);
        return {
          id: newSectionId(),
          title: toText(record?.title ?? record?.name ?? `قسم ${index + 1}`),
          body: toText(record?.body ?? record?.content ?? record?.text),
        };
      })
      .filter((item) => item.title.trim() || item.body.trim());
  }

  if (!base.meta.title.trim()) {
    base.meta.title =
      base.identity.officialName.trim() ||
      base.identity.commonName.trim() ||
      base.identity.shortName.trim() ||
      'سجل دولة';
  }
  if (!base.meta.subtitle.trim()) base.meta.subtitle = 'سجل دولة';
  if (!base.meta.confidence.trim()) base.meta.confidence = 'متوسط';
  return base;
}

export function dossierHasSectionContent(dossier: Dossier): boolean {
  for (const def of SECTION_DEFS) {
    for (const field of def.fields) {
      if ((dossier[def.key][field.key] ?? '').trim()) return true;
    }
  }
  if (dossier.notes.trim()) return true;
  return dossier.customSections.some((item) => item.title.trim() || item.body.trim());
}

export function dossierTitle(dossier: Dossier): string {
  return (
    dossier.meta.title.trim() ||
    dossier.identity.officialName.trim() ||
    dossier.identity.commonName.trim() ||
    'سجل دولة'
  );
}

export function cloneDossier(dossier: Dossier): Dossier {
  return JSON.parse(JSON.stringify(dossier)) as Dossier;
}

export function slugify(value: string): string {
  const slug = value
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || 'qzum-record';
}
