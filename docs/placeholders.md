# القيم البديلة / Placeholders in this copy

## العربية

المستودع عام، فأربع قيم شخصية اتبدّلت بقيم بديلة. القيم الحقيقية موجودة على الموقع المنشور على Cloudflare Pages، ومش موجودة في المستودع ولا في تاريخه.

| الملفات | الحقل | الأصل | البديل |
| --- | --- | --- | --- |
| `catalog.js` (سطر `window.SALLATI`) | `PHONE` | رقم الموبايل الشخصي بصيغة دولية | `200000000000` |
| `catalog.js` | `WEB3FORMS` | مفتاح Web3Forms | `PLACEHOLDER-WEB3FORMS-ACCESS-KEY` |
| 16 صفحة، في بلوك المحتوى الحيّ (`text.phone`) | `phone` | نفس الرقم | `200000000000` |
| 16 صفحة، (`text.vodafone`) | `vodafone` | رقم فودافون كاش اللي بيتبعت عليه العربون | `00000000000` |
| 16 صفحة، (`text.instapay`) | `instapay` | هاندل InstaPay | `placeholder@instapay` |
| `app.js` (احتياطي هاندل InstaPay) | نص احتياطي | نفس الهاندل | `placeholder@instapay` |
| `app.js` (لينك الدفع) | `href` | `ipn.eg/S/<handle>/instapay/<token>` | `ipn.eg/S/placeholder/instapay/placeholder` |

الصفحات الستة عشر: `index.html`، `about/`، `account/`، `cart/`، `contact/`، `message/`، `privacy/`، `returns/`، `shipping/`، `terms/`، `track/`، و`p/*/index.html` (5 صفحات منتجات).

اللي **ما اتغيّرش**: رقم المحل `201003254375` / `01003254375` (ده رقم عام أصلًا وموجود على الموقع لكل العملاء)، وبريد المتجر `sallati.eg@gmail.com`، وأكواد العروض، والأسعار، ورسوم المحافظات.

عشان كده ملف `SNAPSHOT-SHA256SUMS.txt` بيوصف النسخة المنشورة، ومش بيتطابق مع نسخة المستودع في الملفات اللي فوق. أي ملف تاني لازم يتطابق.

## English

The repository is public, so four personal values were replaced with placeholders. The real values live on the deployed Cloudflare Pages site and are in neither this repository nor its history.

| Files | Field | Original | Placeholder |
| --- | --- | --- | --- |
| `catalog.js` (`window.SALLATI`) | `PHONE` | personal mobile in international form | `200000000000` |
| `catalog.js` | `WEB3FORMS` | Web3Forms access key | `PLACEHOLDER-WEB3FORMS-ACCESS-KEY` |
| 16 pages, live-content block (`text.phone`) | `phone` | the same number | `200000000000` |
| 16 pages (`text.vodafone`) | `vodafone` | Vodafone Cash number the deposit goes to | `00000000000` |
| 16 pages (`text.instapay`) | `instapay` | InstaPay handle | `placeholder@instapay` |
| `app.js` (InstaPay fallback) | fallback string | the same handle | `placeholder@instapay` |
| `app.js` (payment link) | `href` | `ipn.eg/S/<handle>/instapay/<token>` | `ipn.eg/S/placeholder/instapay/placeholder` |

The sixteen pages: `index.html`, `about/`, `account/`, `cart/`, `contact/`, `message/`, `privacy/`, `returns/`, `shipping/`, `terms/`, `track/`, and `p/*/index.html` (the five product pages).

**Left unchanged on purpose:** the shop number `201003254375` / `01003254375` (it is public by design and printed for customers), the shop address `sallati.eg@gmail.com`, the promo codes, prices and governorate fees.

So `SNAPSHOT-SHA256SUMS.txt` describes the published snapshot and will not match this copy for the files above. Every other file must still match.
