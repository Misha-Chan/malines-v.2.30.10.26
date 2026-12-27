# عقد مشروع العالم و`manifest.json`

يصف هذا المستند الطبقة الثانية من معمارية مالينز: **مشروع العالم على GitHub**. مشروع العالم
مستودع عام على GitHub يحتوي على بيانات العالم وإعداداته وأصوله ووحداته فقط، **بلا منطق تنفيذي**.
تطبيق مالينز (Core App) هو من ينفّذ المنطق، وموقع مالينز يقرأ `manifest.json` للتحقق من المشروع
وعرض ملخصه في دليل السيرفرات.

```
Core App (تطبيق اللاعب)  →  World Project (GitHub)  →  Malines Registry (الموقع)
     واجهة + أوامر + حِزم        بيانات + أصول + manifest      دليل + نشر + فحص صحة
```

## بنية المستودع المقترحة

```text
world-repo/
├── manifest.json          # إلزامي — في جذر المستودع
├── README.md              # اختياري — وصف العالم
├── LICENSE                # اختياري
├── modules/               # حِزم/وحدات العالم (ملفات مضغوطة أو حِزم بيانات)
│   ├── core-map.zip
│   └── army-ui.zip
└── assets/                # أصول ثابتة (خرائط، صور، أصوات، بيانات)
    └── terrain.pack
```

الموقع يقرأ المستودع من **الفرع الافتراضي** (`default_branch`) عبر GitHub API ثم يجلب
`manifest.json` من `raw.githubusercontent.com`. يجب أن يكون المستودع عاماً.

## حقول `manifest.json`

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `specVersion` | string | نعم | إصدار العقد؛ النسخ `1.x` هي المدعومة والمختبرة |
| `id` | string | نعم | معرّف العالم: `a-z0-9._-`، من 2 إلى 64 حرفاً |
| `name` | string | نعم | اسم العالم (حرفان على الأقل) |
| `version` | string | نعم | يُفضّل semver (`1.2.0`)؛ الصيغ الأخرى تُقبل مع تحذير |
| `core` | object أو string | نعم | توافق النواة؛ `core.minVersion` مطلوب (ويُقبل `core.version`) |
| `connection` | object | نعم | يجب توفير `api` أو `ws` على الأقل |
| `connection.api` | string | اختياري* | رابط HTTP(S) لواجهة السيرفر |
| `connection.ws` | string | اختياري* | رابط WebSocket (`wss:` مفضّل) |
| `connection.health` | string | اختياري | رابط فحص الصحة؛ إن غاب يُشتق من `connection.api` |
| `description` | string | مستحسن | حتى 600 حرف؛ غيابه يعطي تحذيراً |
| `author` | string | مستحسن | حتى 120 حرفاً |
| `license` | string | مستحسن | حتى 60 حرفاً |
| `scenario` | object | لا | إعدادات السيناريو (سنة البداية، الخريطة، إلخ) |
| `serverDefaults` | object | لا | القيم الافتراضية للسيرفر (حد اللاعبين، الصعوبة، إلخ) |
| `modules` | array | لا | وحدات/حِزم العالم (حد أقصى 500) |
| `assets` | array | لا | أصول العالم (حد أقصى 500) |

\* يجب توفير `connection.api` أو `connection.ws` أحدهما على الأقل.

### عنصر `modules[]`

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `id` | string | نعم | معرّف الوحدة (`a-z0-9._-`) |
| `name` | string | لا | الاسم المعروض؛ يُشتق من `id` إن غاب |
| `description` | string | لا | وصف قصير يظهر في شاشة الموافقة |
| `required` | boolean | لا | الافتراضي `true`؛ `false` يعني اختيارية |
| `version` | string | لا | إصدار الوحدة |
| `path` | string | نعم | مسار نسبي داخل المستودع بلا `..` ولا بداية `/` |
| `size` | integer | نعم | الحجم بالبايت (عدد غير سالب) |
| `sha256` | string | نعم | 64 حرف hex للتحقق من سلامة الملف بعد التحميل |

### عنصر `assets[]`

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---|---|
| `path` | string | نعم | مسار نسبي آمن داخل المستودع |
| `size` | integer | نعم | الحجم بالبايت |
| `sha256` | string | نعم | 64 حرف hex |

## مثال كامل

```json
{
  "specVersion": "1.0",
  "id": "al-andalus",
  "name": "الأندلس",
  "description": "عالم حروب استراتيجية في الأندلس عام 1492.",
  "author": "Malines Community",
  "license": "MIT",
  "version": "1.2.0",
  "core": { "minVersion": "0.1.0" },
  "connection": {
    "api": "https://world.example.com/api",
    "ws": "wss://world.example.com/ws",
    "health": "https://world.example.com/api/health"
  },
  "scenario": {
    "startYear": 1492,
    "map": "iberia",
    "maxPlayers": 32
  },
  "serverDefaults": {
    "tickMinutes": 30,
    "fogOfWar": true
  },
  "modules": [
    {
      "id": "core-map",
      "name": "خريطة الأندلس",
      "description": "خرائط المقاطعات والمدن الأساسية",
      "required": true,
      "version": "1.0.0",
      "path": "modules/core-map.zip",
      "size": 1048576,
      "sha256": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
    },
    {
      "id": "army-ui",
      "name": "واجهة الجيش",
      "required": false,
      "version": "0.4.0",
      "path": "modules/army-ui.zip",
      "size": 262144,
      "sha256": "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789"
    }
  ],
  "assets": [
    {
      "path": "assets/terrain.pack",
      "size": 2097152,
      "sha256": "1111111111111111111111111111111111111111111111111111111111111111"
    }
  ]
}
```

## ما يفعله الموقع بالـ manifest

1. يقرأ `manifest.json` من الفرع الافتراضي ويتحقق من الحقول أعلاه.
2. يحفظ نسخة منه (JSON خام + SHA-256) مع بيانات المستودع وآخر إصدار Release.
3. يستخرج `connection` و`modules` و`assets` و`scenario` و`serverDefaults` لعرضها في الدليل العام.
4. يحفظ بيانات المالك (حساب Hostaka) والوسوم وحالة النشر.
5. لا يخزّن ملفات العالم ولا الوحدات ولا يشغّل أي منطق منها.

المستودع يحتفظ بمصدر الحقيقة؛ إعادة التحقق من manifest من لوحة الإدارة تحدّث البيانات
المحفوظة، وإذا تغيّر الرابط أو بصمة manifest تُعاد تهيئة حالة الفحص.

## بروتوكول فحص الصحة

يفحص الموقع الرابط `connection.health`، أو إن لم يوجد فيشتق `${connection.api}/health`.
يجب أن يعيد السيرفر JSON بحالة HTTP 200. الحقول التي يقرأها الموقع:

```json
{
  "ok": true,
  "version": "1.4.0",
  "world": { "version": "1.2.0" },
  "maintenance": false,
  "players": { "online": 3, "max": 32 },
  "sections": [
    { "id": "army", "name": "الجيش", "enabled": true, "version": "1.0" },
    { "id": "diplomacy", "name": "الدبلوماسية", "enabled": true, "version": "1.0" }
  ]
}
```

- `ok: false` أو `healthy: false` يعني أن السيرفر غير جاهز (`offline`).
- `maintenance: true` أو `status: "maintenance"` أو HTTP 503 تعني حالة `maintenance`.
- `players` يُقبل أيضاً بصيغة `playersOnline` / `playersMax`، و`sections` تقبل مصفوفة نصوص
  أو كائنات؛ الحقول الأخرى تُتجاهل.
- المهلة 8 ثوانٍ، والتحويلات (redirects) تُفحص حتى 4 قفزات مع رفض أي عنوان خاص/محلي أو
  بروتوكول غير HTTPS (إلا في وضع التطوير المحلي عبر متغيرات البيئة).

## استهلاك التطبيق للدليل (لاحقاً)

1. التطبيق يجلب `GET /api/servers` ويعرض السيرفرات وحالتها وعدد اللاعبين.
2. عند اختيار سيرفر يجلب `GET /api/servers/{id}` للحصول على `connection` و`modules` و`assets`.
3. يعرض شاشة موافقة تتضمن الوحدات المطلوبة والاختيارية وأحجامها.
4. ينزّل ملفات الوحدات/الأصول من مستودع GitHub (أو إصدار Release) ويتحقق من `sha256` و`size`.
5. يتصل بـ `connection.api` / `connection.ws` ويستخدم `health` لمتابعة الحالة.
