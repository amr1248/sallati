<div align="center">

# سَلّتي · Sallati

**متجر فواكه مجففة بالتجميد — كود الواجهة الكامل**
Arabic-first storefront for freeze-dried fruit. Static HTML, CSS and vanilla JavaScript: no framework, no build step, no dependencies.

[الموقع المباشر · Live site](https://sallati.pages.dev)

</div>

---

## العربية

### إيه المشروع ده

«سَلّتي» متجر مصري بيبيع فواكه مجففة بالتجميد (مانجو، فراولة، تين) مع توصيل لكل المحافظات. الريبو ده هو كود الواجهة الأمامية للمتجر زي ما كان منشورًا على `sallati.pages.dev` يوم 21 ديسمبر 2026.

- الموقع عربي بالكامل باتجاه RTL، ومعمول للموبايل أولًا.
- بيتثبّت على الموبايل كتطبيق (PWA) وبيفتح من الشاشة الرئيسية زي أي تطبيق.
- مفيش framework، مفيش خطوة build، ومفيش أي حزمة npm: الملفات اللي هنا هي اللي بتتنشر زي ما هي.

### التقنيات

| الجزء | التفاصيل |
| --- | --- |
| الاستضافة | Cloudflare Pages بنشر مباشر (Direct Upload)، بدون ربط Git |
| الواجهة | HTML + CSS + JavaScript عادي، بدون bundler |
| الـ API | Cloudflare Pages Functions (مش جزء من الريبو — التفاصيل في `docs/backend.md`) |
| التطبيق | Web App Manifest + Service Worker بتخزين محدود ومقصود |
| حالة العميل | `localStorage`: السلة، المفضلة، آخر بيانات كتبها العميل في الفورم |
| SEO | JSON-LD (Organization · WebSite · ItemList · Product)، `sitemap.xml`، `robots.txt` |
| إشعارات | Web Push للعميل بعد الطلب + بريد للمالك عبر Web3Forms |

### هيكل الملفات

| المسار | المحتوى |
| --- | --- |
| `index.html` | الصفحة الرئيسية: الهيرو، المنتجات، الباقات، الاشتراك في النشرة |
| `p/*/index.html` | صفحة لكل منتج (5 منتجات) |
| `cart/` | السلة وإتمام الطلب |
| `account/` | حساب العميل: طلباته، تقييماته، المفضلة |
| `track/` | تتبّع الطلب، وإلغاء العميل لطلبه |
| `contact/` · `message/` | صفحة التواصل، وصفحة الرسائل والشكاوى مع رفع صورة |
| `about/` · `shipping/` · `returns/` · `terms/` · `privacy/` | صفحات المحتوى والسياسات |
| `app.js` | قلب المتجر: السلة، الحساب، إتمام الطلب، صفحة المنتج، التقييمات، التتبّع |
| `catalog.js` | القيم الافتراضية للمنتجات والأسعار اللي الصفحات بتقراها وقت التحميل |
| `areas.js` | قوائم المناطق لكل محافظة |
| `ui.js` | واجهة مشتركة: البحث، الاشتراك، وجلب الأحكام الحيّة |
| `wishlist.js` | المفضلة (قلب على كل منتج) |
| `notif.js` | تفعيل إشعارات الموبايل بعد الطلب |
| `install-app.js` | دعوة تثبيت التطبيق |
| `design-render.js` | نسخ التصميم (theme / font / cards) من خلال `data-design-*` |
| `style.css` · `design-store.css` | التنسيق الأساسي وتنسيقات النسخ |
| `sw.js` · `manifest.webmanifest` | Service Worker وملف التطبيق |
| `img/` · `video/` | صور المنتجات وفيديو الهيرو |
| `sitemap.xml` · `robots.txt` | ملفات محركات البحث |
| `SNAPSHOT-SHA256SUMS.txt` | بصمة SHA-256 لكل ملف منشور (49 ملفًا) |

### إزاي بيشتغل

1. كل صفحة HTML مكتوبة بالكامل، ومفيش أي قوالب على السيرفر.
2. الأسعار والعروض ورسوم المحافظات اللي بتتغيّر بتيجي وقت التحميل من `/api/rules.json`، و`catalog.js` فيه القيم الافتراضية لو الـ API مش متاح.
3. السلة والمفضلة والحساب كله في المتصفح؛ مفيش كوكيز ولا تتبّع للحساب.
4. عند إتمام الطلب، البيانات بتتبعت لـ `/api/order`، والسيرفر بيرجع كود الطلب `SAL-XXXXX`، وبعدها العميل بيشوف صفحة التأكيد.
5. صفحة التتبّع بتعرض حالة الطلب خطوة بخطوة، وبتسمح للعميل يلغي طلبه قبل ما يخرج للتسليم، بعد التحقق من رقم الموبايل اللي اتعمل بيه الطلب.
6. التقييمات بتوصل للسيرفر وبتنزل على الصفحة بعد مراجعة المالك.
7. الـ Service Worker بيخزّن الأيقونات والتنسيق فقط كخطة بديلة وقت انقطاع الشبكة؛ الأسعار والحالة والسلة دايمًا من الشبكة، عشان العميل مايشوفش سعر قديم.

### اللي مش موجود هنا (بشكل مقصود)

- كود Cloudflare Pages Functions: `api/order`، `api/reviews`، `api/reviews-moderate`، `api/my-orders`، `api/my-reviews`، `api/orders-purge`، `queue`، `stock.json`، `_middleware`.
- مشروع لوحة التحكم (لوحة المالك) وكوده.
- أي مفاتيح أو أسرار: توكن Cloudflare، مفتاح شركة الشحن، أي ربط تخزين أو قاعدة بيانات. كلها على السيرفر وعمرها ما كانت جزءًا من كود الواجهة.
- الريبو مش هو مصدر النشر: الموقع بيتنشر من Cloudflare Pages مباشرة، والتغيير هنا لوحده مش بيغيّر الموقع.

عقد الـ API اللي الواجهة بتتكلم معاه موصوف في `docs/backend.md`، وتفاصيل النسخة في `docs/snapshot-2026-12-21.md`.

### قيم بديلة في النسخة دي

المستودع عام، فأربع قيم شخصية اتبدّلت بقيم بديلة واضحة، والقيم الحقيقية فضلت على الموقع المنشور ومش موجودة هنا:

| القيمة | البديل في المستودع |
| --- | --- |
| مفتاح Web3Forms (إشعار المالك بالطلبات) | `PLACEHOLDER-WEB3FORMS-ACCESS-KEY` |
| رقم فودافون كاش اللي بيتبعت عليه العربون | `00000000000` |
| رقم الموبايل الشخصي في إعدادات المتجر | `200000000000` |
| هاندل InstaPay ولينك الدفع | `placeholder@instapay` و `ipn.eg/S/placeholder/instapay/placeholder` |

الملفات اللي اتغيّرت بسبب كده: `catalog.js`، `app.js`، و16 صفحة فيها بلوك المحتوى الحيّ. باقي الملفات مطابقة للمنشور بالبايت. التفاصيل الكاملة في `docs/placeholders.md`. عشان كده `sha256sum -c SNAPSHOT-SHA256SUMS.txt` هيعتبر الملفات دي متغيّرة — ملف البصمات بيوصف النسخة المنشورة، مش نسخة المستودع.

### التشغيل محليًا

```bash
python3 -m http.server 8080
# ثم افتح http://localhost:8080
```

الصفحات هتفتح وكل حاجة بتترندر، لكن الطلبات والتقييمات والتتبّع محتاجين الـ API.

### الترخيص

MIT — شوف `LICENSE`. بيانات المحافظات والمناطق في `areas.js` مأخوذة من [useswype/egypt-geo-data](https://github.com/useswype/egypt-geo-data) بترخيص MIT، وبيتطبّق عليها ترخيصها الأصلي.

---

## English

### What this is

Sallati (سَلّتي) is an Egyptian shop selling freeze-dried fruit — mango, strawberry and fig — with delivery across Egypt. This repository is the shop's complete front-end code, as published at `sallati.pages.dev` on 21 December 2026.

- Fully Arabic and right-to-left, mobile-first.
- Installs on a phone as an app (PWA) and opens from the home screen like a native one.
- No framework, no build step, no npm packages: the files here are served exactly as they are.

### Stack

| Layer | Detail |
| --- | --- |
| Hosting | Cloudflare Pages, direct upload (no Git connection) |
| Front end | Plain HTML, CSS and JavaScript — no bundler |
| API | Cloudflare Pages Functions (not included; see `docs/backend.md`) |
| App | Web App Manifest + a deliberately narrow Service Worker |
| Client state | `localStorage` for the cart, favourites and the last form values typed |
| SEO | JSON-LD (Organization, WebSite, ItemList, Product), `sitemap.xml`, `robots.txt` |
| Notifications | Web Push for the customer after an order, owner email through Web3Forms |

### How it works

1. Every page is fully written HTML; there is no server-side templating.
2. Prices, promotions and governorate fees that change over time are fetched at load from `/api/rules.json`, with `catalog.js` holding the defaults for when that endpoint is unavailable.
3. The cart, favourites and account live in the browser. No cookies, no per-user tracking.
4. On checkout the order is posted to `/api/order`; the server returns an order code (`SAL-XXXXX`) and the customer sees a confirmation page.
5. The tracking page shows the order's progress step by step and lets the customer cancel before the parcel leaves for delivery, verified against the phone number the order was placed with.
6. Reviews are submitted to the server and appear on the product page after the owner approves them.
7. The Service Worker caches only the icons and stylesheet, as an offline fallback. Prices, stock, the cart, tracking and every script always come from the network, so a customer can never be shown a stale price.

### What is deliberately not here

- The Cloudflare Pages Functions source: `api/order`, `api/reviews`, `api/reviews-moderate`, `api/my-orders`, `api/my-reviews`, `api/orders-purge`, `queue`, `stock.json`, `_middleware`.
- The owner's control panel and its source.
- Any key or secret: the Cloudflare deploy token, the courier (Bosta) API key, and every storage or database binding live server-side and were never part of the front-end code.
- This repository is not the deployment source. The site is published from Cloudflare Pages directly, so a change here alone does not change the live site.

The API contract the front end expects is described in `docs/backend.md`; the capture details are in `docs/snapshot-2026-12-21.md`.

### Placeholders in this copy

The repository is public, so four personal values were replaced with clear placeholders. The real values stay on the deployed site and are not in this repository:

| Value | Placeholder in this repository |
| --- | --- |
| Web3Forms access key (owner order notifications) | `PLACEHOLDER-WEB3FORMS-ACCESS-KEY` |
| Vodafone Cash number the deposit is sent to | `00000000000` |
| Personal mobile number in the shop config | `200000000000` |
| InstaPay handle and payment link | `placeholder@instapay` and `ipn.eg/S/placeholder/instapay/placeholder` |

Files affected: `catalog.js`, `app.js`, and the 16 pages that carry the live-content block. Every other file matches the published copy byte for byte. Full detail in `docs/placeholders.md`. Because of this, `sha256sum -c SNAPSHOT-SHA256SUMS.txt` will report those files as changed — that manifest describes the published snapshot, not this repository.

### Running it locally

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

Every page renders, but orders, reviews and tracking need the API.

### Licence

MIT, see `LICENSE`. The governorate and area data in `areas.js` comes from [useswype/egypt-geo-data](https://github.com/useswype/egypt-geo-data) under the MIT licence and keeps that licence.
