# نظام الموقع — دليل السيرفرات ولوحة الإدارة

موقع مالينز هو **سجل سيرفرات ودليل نشر** للمشرفين فقط. لا يستضيف عالم اللعبة ولا يخزّن
ملفاتها، ولا يحفظ كلمات مرور الحسابات؛ كل ذلك يبقى عند مالك السيرفر أو في Hostaka.

## الصفحات

| المسار | الصفحة | الملف |
|---|---|---|
| `/` | الرئيسية: مقدمة، حالة الدليل، سيرفرات مميزة | `index.html` + `src/site/home.js` |
| `/servers` | دليل السيرفرات العام مع بحث وفلاتر وتفاصيل | `servers/index.html` + `src/site/servers.js` |
| `/admin` | لوحة الإدارة (إضافة، تعديل، نشر، فحص، سجل) | `admin/index.html` + `src/site/admin.js` |
| `/ui/` | واجهة اللعبة المعتمدة (تُنسخ من `design/landscape-ui`) | `design/landscape-ui/` |

الهوية عربية RTL بألوان مالينز (`#050505`، `#c0392b`، `#d4af37`) وخطوط Cairo وCinzel
المستضافة محلياً في `public/fonts/`.

## المعمارية

```
المتصفح (صفحات Vite الثابتة)
   │  fetch same-origin
   ▼
Vercel Functions (api/)
   ├── /api/servers            قراءة الدليل العام
   ├── /api/auth/me            التحقق من جلسة Hostaka وصلاحية المشرف
   ├── /api/hostaka/*          وسيط مسموح به لواجهات حسابات Hostaka
   ├── /api/admin/*            إدارة السيرفرات والمشرفون فقط
   └── /api/cron/check-servers فحص دوري محمي بسر
   │
   ├── Turso / libSQL (قاعدة بيانات الموقع)
   │      servers · server_checks · admin_events
   ├── GitHub API (قراءة manifest.json وبيانات المستودع)
   ├── Health endpoints (فحص حالة السيرفرات)
   └── Hostaka API (التحقق من المستخدم والمالك)
```

### جداول قاعدة البيانات

- **`servers`**: بيانات السيرفر، المالك (Hostaka id/username)، مستودع GitHub، نسخة manifest
  وبصمتها، `connection_json`، `modules_json`، `assets_json`، `scenario_json`،
  `server_defaults_json`، الوسوم، `published`، `admin_status` (`active`/`maintenance`/`disabled`)،
  وحالة الصحة وآخر فحص وملخص اللاعبين والأقسام.
- **`server_checks`**: سجل فحوصات الصحة (آخر 50 فحصاً لكل سيرفر) مع الحالة، HTTP، زمن الاستجابة،
  الخطأ وملخص الرد.
- **`admin_events`**: سجل عمليات الإدارة (إضافة/تعديل/حذف/فشل تحقق).

تُنشأ الجداول تلقائياً عند أول طلب API (`CREATE TABLE IF NOT EXISTS`).

## الحسابات والصلاحيات (Hostaka)

- لا توجد كلمات مرور أو جلسات خاصة بمالينز. الواجهة ترسل بيانات الدخول إلى
  `/api/hostaka/api/...` وهو وسيط same-origin يمرر الطلبات إلى `https://hostaka.fun/api/...`
  حسب قائمة سماح ثابتة (login, 2fa-verify, register start/resend/verify, password
  forgot/resend/reset, auth/me, logout). السبب: Hostaka لا يرسل ترويسات CORS للمتصفح.
- بعد الدخول يُحفظ رمز Hostaka في `localStorage` تحت المفتاح `malines.hostaka_token.v1`،
  وتتحقق الواجهة منه عبر `GET /api/auth/me`.
- المشرف هو حساب Hostaka يحمل الدور `admin`، أو معرّفه مضاف في `MALINES_ADMIN_IDS`.
  التحقق يتم دائماً على الخادم لكل مسار تحت `/api/admin/`.
- تطبيق الأندرويد لاحقاً سيتصل بـ Hostaka مباشرة (بلا مشكلة CORS في التطبيقات الأصلية).

## واجهات API

### عامة

| الطريقة | المسار | الوصف |
|---|---|---|
| GET | `/api/servers` | قائمة السيرفرات المنشورة وغير المعطّلة + إحصائيات |
| GET | `/api/servers/:id` | تفاصيل سيرفر منشور (المعرّف أو slug) |
| GET | `/api/auth/me` | بيانات المستخدم الحالي وصلاحية الإدارة (Bearer) |
| * | `/api/hostaka/*` | وسيط حسابات Hostaka المحدود |

### إدارة (تتطلب Bearer لمشرف)

| الطريقة | المسار | الوصف |
|---|---|---|
| POST | `/api/admin/verify-repo` | فحص مستودع GitHub و`manifest.json` دون حفظ |
| GET | `/api/admin/lookup-owner?username=` | البحث عن مالك في Hostaka |
| GET | `/api/admin/servers` | قائمة كل السيرفرات (منشورة ومخفية) + إحصائيات |
| POST | `/api/admin/servers` | إضافة سيرفر بعد التحقق من manifest والمالك + فحص أول |
| GET | `/api/admin/servers/:id` | تفاصيل سيرفر مع manifest الكامل |
| PATCH | `/api/admin/servers/:id` | تعديل الاسم/الوصف/الوسوم/المالك/الرابط/النشر/الحالة |
| DELETE | `/api/admin/servers/:id` | حذف السيرفر وسجل فحوصاته |
| POST | `/api/admin/servers/:id/verify` | إعادة قراءة manifest من GitHub |
| POST | `/api/admin/servers/:id/check` | فحص صحة فوري |
| GET | `/api/admin/servers/:id/checks` | سجل آخر 30 فحصاً |
| GET | `/api/admin/events` | آخر عمليات الإدارة |

### المهام الدورية

| الطريقة | المسار | الوصف |
|---|---|---|
| GET/POST | `/api/cron/check-servers` | فحص كل السيرفرات غير المعطّلة (متزامن بحد 4) |

`vercel.json` يسجّل Cron يومياً (`0 3 * * *`، لأن خطة Vercel Hobby لا تسمح بأكثر من تشغيل
يومياً) على هذا المسار. الحماية عبر `CRON_SECRET` (`Authorization: Bearer <secret>` أو `?secret=`)
أو ترويسة Vercel Cron. ولإبقاء الحالة حديثة بين الفحوصات اليومية، يقوم `GET /api/servers`
بفحص تلقائي خفيف (حتى سيرفرين منتهيي الصلاحية بمهلة 2.5 ثانية لكل فحص) قبل إرجاع الدليل.
على خطة Pro يمكن تغيير الجدولة إلى `*/10 * * * *`.

## متغيرات البيئة

انسخ `.env.example` إلى `.env` محلياً أو أضف القيم في Vercel:

| المتغير | إلزامي | الوصف |
|---|---|---|
| `TURSO_DATABASE_URL` | نعم | رابط قاعدة بيانات libSQL/Turso (`libsql://...` أو `file:./.data/malines.db` محلياً) |
| `TURSO_AUTH_TOKEN` | مع Turso | رمز مصادقة Turso |
| `HOSTAKA_API_BASE` | لا | افتراضي `https://hostaka.fun` |
| `GITHUB_TOKEN` | لا | يرفع حد GitHub API عند التحقق من المستودعات |
| `MALINES_ADMIN_IDS` | لا | معرّفات Hostaka إضافية للمشرفين مفصولة بفواصل |
| `CRON_SECRET` | نعم للإنتاج | سر حماية فحص السيرفرات الدوري |
| `ALLOW_INSECURE_HEALTH` | لا (تطوير) | يسمح بفحص `http://` محلياً |
| `ALLOW_PRIVATE_HEALTH` | لا (تطوير) | يسمح بفحص عناوين محلية/خاصة محلياً |

> لا تفعّل `ALLOW_INSECURE_HEALTH` أو `ALLOW_PRIVATE_HEALTH` على نشر عام؛ هما لحماية SSRF
> ولتجربة سيرفر اللعبة المحلي أثناء التطوير فقط.

## التطوير المحلي

```bash
npm install
cp .env.example .env
# ضع في .env: TURSO_DATABASE_URL=file:./.data/malines.db

npm run dev        # واجهة Vite فقط على :5173
npm test           # اختبارات manifest والأمان وتدفق قاعدة البيانات
npm run build      # بناء dist/ + نسخ واجهة /ui
```

لتشغيل صفحات الواجهة مع دوال `api/` معاً استخدم Vercel CLI:

```bash
npx vercel dev
```

`npm run dev` لا يشغّل دوال Vercel؛ صفحات `/api/*` ستحتاج `vercel dev` أو نشراً تجريبياً.
لاختبار فحص صحة سيرفر محلي (مثل `server/` على `http://127.0.0.1:4000`) أضف في `.env`
المحلي فقط: `ALLOW_INSECURE_HEALTH=1` و`ALLOW_PRIVATE_HEALTH=1`.

## خطوات النشر

1. أنشئ قاعدة بيانات Turso وأضف `TURSO_DATABASE_URL` و`TURSO_AUTH_TOKEN` في Vercel.
2. أضف `CRON_SECRET` (قيمة عشوائية طويلة) و`GITHUB_TOKEN` (اختياري) و`MALINES_ADMIN_IDS`
   (اختياري).
3. انشر المشروع على Vercel. الجداول تُنشأ تلقائياً عند أول طلب.
4. سجّل الدخول بحساب Hostaka يحمل دور `admin` وافتح `/admin`.
5. أضف مشروع العالم عبر رابط GitHub؛ سيتحقق الموقع من `manifest.json` ويجلب المالك من
   Hostaka ثم ينشره في الدليل.

## الأمان والخصوصية

- كل مسارات الإدارة تتحقق من رمز Hostaka عبر `/api/auth/me` ومن صلاحية المشرف.
- فحص الصحة يرفض العناوين المحلية والخاصة والبروتوكولات غير HTTPS (مع استثناءات تطوير صريحة).
- الوسيط `/api/hostaka/*` يسمح فقط بمسارات المصادقة المذكورة وطرقها.
- الرد العام لا يتضمن نسخة manifest الخام ولا تفاصيل التحقق الداخلية.
- الموقع لا يحفظ كلمات المرور ولا يستضيف بيانات اللعبة؛ يحفظ بيانات الدليل وروابط الحسابات فقط.
