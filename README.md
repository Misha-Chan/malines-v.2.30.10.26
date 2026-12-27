# Malines Community — الموقع ودليل السيرفرات

موقع **Malines Community** الرسمي: دليل سيرفرات وعوالم اللعبة، لوحة إدارة للمشرفين فقط،
وبوابة حسابات موحّدة عبر [Hostaka](https://hostaka.fun). المشروع عربي RTL بهوية مالينز
(خلفية `#050505`، أحمر `#c0392b`، ذهبي `#d4af37`، خطا Cairo وCinzel).

> **المرحلة الحالية:** نظام الموقع فقط. تطبيق الأندرويد وسيرفر اللعبة مراحل لاحقة؛
> الكود القديم لهما باقٍ في `android/` و`server/` كما هو.

## المكوّنات

| المجلد | الوصف |
|---|---|
| `index.html`، `servers/`، `admin/` | صفحات الموقع: الرئيسية، دليل السيرفرات، لوحة الإدارة (Vite متعدد الصفحات) |
| `src/site/` | واجهة الموقع: الأنماط، عميل API، نافذة حساب Hostaka، بطاقات السيرفرات، لوحة الإدارة |
| `api/` | دوال Vercel: الدليل العام، إدارة السيرفرات، وسيط Hostaka، فحص الصحة الدوري |
| `api/_lib/` | منطق مشترك: قاعدة Turso/libSQL، تحقق manifest، GitHub، فحص الصحة، الصلاحيات |
| `public/fonts/` | خطوط Cairo وCinzel المستضافة محلياً |
| `design/landscape-ui/` | واجهة اللعبة المعتمدة (تُنسخ إلى `dist/design/landscape-ui` وتُعرض عبر `/ui/`) |
| `server/` | سيرفر اللعبة (مرحلة لاحقة — راجع `server/README.md`) |
| `android/` | تطبيق الأندرويد (مرحلة لاحقة) |
| `shared/` | مخططات JSON لعقود `SAR` و`nDSV` |
| `docs/` | وثائق التصميم والموقع وعقد مشروع العالم |

## ما يفعله الموقع

- **دليل عام** للسيرفرات المنشورة: الحالة (متصل/صيانة/غير متصل)، اللاعبون، العالم، الوحدات
  والأصول وأحجامها، وروابط الاتصال المعلنة في `manifest.json`.
- **إضافة المشرفين فقط**: يُدخل المشرف رابط مشروع العالم على GitHub، فيقرأ الموقع
  `manifest.json` ويتحقق منه، يجلب مالك السيرفر من Hostaka، ثم ينشر السيرفر.
- **فحص صحة دوري**: Cron يومي على Vercel (خطة Hobby) وسجل آخر 50 فحصاً لكل سيرفر، مع فحص
  فوري من اللوحة وتحديث تلقائي خفيف للسيرفرات القديمة عند فتح الدليل العام (سيرفران لكل طلب).
- **حسابات موحّدة**: تسجيل الدخول/إنشاء الحساب/2FA/استعادة كلمة المرور عبر Hostaka، دون
  قاعدة كلمات مرور خاصة بمالينز. المشرف هو حساب Hostaka بدور `admin` (أو مضاف في
  `MALINES_ADMIN_IDS`).
- الموقع يحفظ **بيانات الدليل فقط** (Turso/libSQL)؛ مالك السيرفر يستضيف عالمه وقاعدته وملفاته.

## التشغيل المحلي

```bash
npm install
cp .env.example .env
# في .env: TURSO_DATABASE_URL=file:./.data/malines.db
npm run dev
```

`npm run dev` يشغّل واجهة Vite فقط. لتشغيل الواجهة مع دوال `api/` معاً استخدم:

```bash
npx vercel dev
```

## الاختبارات والبناء

```bash
npm test          # اختبارات manifest، حماية SSRF، تدفق قاعدة البيانات، الوسيط، Cron
npm run build     # بناء dist/ + نسخ واجهة اللعبة إلى dist/design/landscape-ui
```

الناتج في `dist/` ويُنشر على Vercel مع دوال `api/` وCron المعرّف في `vercel.json`.

## متغيرات البيئة

راجع `.env.example` و`docs/website.md` للتفاصيل. الأهم:

| المتغير | الوصف |
|---|---|
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | قاعدة بيانات الموقع (Turso/libSQL) |
| `HOSTAKA_API_BASE` | افتراضي `https://hostaka.fun` |
| `GITHUB_TOKEN` | اختياري — لرفع حد GitHub API عند التحقق من المشاريع |
| `MALINES_ADMIN_IDS` | اختياري — معرّفات Hostaka لمشرفين إضافيين |
| `CRON_SECRET` | سر حماية `/api/cron/check-servers` |

## الوثائق

- [`docs/website.md`](docs/website.md) — معمارية الموقع، API، الحسابات، النشر، الأمان.
- [`docs/server-manifest.md`](docs/server-manifest.md) — عقد `manifest.json` ومشروع العالم
  وبروتوكول فحص الصحة.
- [`docs/design.md`](docs/design.md) — التصميم الكامل للعبة.
- [`server/README.md`](server/README.md) — سيرفر اللعبة (المرحلة اللاحقة).
