# عقد الـ API اللي الواجهة بتتكلم معاه / The API the front end expects

## العربية

كود السيرفر (Cloudflare Pages Functions + لوحة التحكم) مش جزء من المستودع. الجدول ده هو اللي الواجهة بتفترضه فعلًا، مستخرجًا من الكود نفسه، عشان اللي يقرا المستودع يفهم إزاي الموقع بيكمل شغله.

| الطلب | المسار | بيتنادى من | الوظيفة |
| --- | --- | --- | --- |
| `POST` | `/api/order` | `app.js` — `postAdminOrder` | تسجيل الطلب. بيرجع `{ code: "SAL-XXXXX" }`، أو خطأ `code_used` / `email` / `rate` مع `msg`. البيانات `multipart/form-data`: `client_id`، `code`، `name`، `phone`، `email`، `gov`، `address`، `items` (JSON)، `total`، `notes`، `pay`، `deposit`، `remainder`، `status`، و`receipt` (صورة التحويل عند الدفع بتحويل). |
| `POST` | `https://sallati-panel.pages.dev/api/order` | نفس الدالة، كخطة بديلة | نفس العقد بالحرف، لو المسار الأول وقع. |
| `POST` | `https://sallati-panel.pages.dev/api/order/cancel` | `track/index.html` | إلغاء العميل لطلبه. يبعت `{ code, phone }`، وبيرجع `{ ok }` أو `{ error: "locked" }` لو الطلب خرج للتسليم. |
| `GET` | `/api/order?code=…` | `track/index.html` | البحث عن طلب بكوده (اختياري: الواجهة بتستخدمه لو `TRACK_API` متظبّط). |
| `GET` | `/track/<CODE>.json` | `track/index.html` | ملف حالة الطلب اللي بيتقرأ كخطة بديلة لو الـ API مش متاح. |
| `GET` | `/api/reviews?pid=…` | `app.js` | تقييمات منتج منشورة. |
| `POST` | `/api/reviews` | `app.js` | إرسال تقييم جديد (بينزل بعد المراجعة). |
| `GET` | `/api/my-orders?phone=…&code=…` | `account/index.html` | طلبات العميل، بعد التحقق من رقمه وكود طلب. |
| `GET` | `/api/my-reviews?name=…` | `account/index.html` | تقييمات العميل. |
| `POST` | `https://sallati-panel.pages.dev/api/message` | `message/index.html` | رسالة أو شكوى، مع صورة اختيارية. |
| `POST` | `https://sallati-panel.pages.dev/api/subscribe` | `ui.js` | الاشتراك في النشرة. |
| `GET` | `https://sallati-panel.pages.dev/api/rules.json` | `ui.js` | الأحكام الحيّة: الأسعار، العروض، رسوم وأيام التوصيل لكل محافظة، ونصوص الصفحة. |
| `POST` | `https://api.web3forms.com/submit` | `app.js` | إشعار المالك بالطلب الجديد وبالتقييم الجديد (خدمة خارجية). |

**مش موجود في المستودع:** التنفيذ الفعلي لأي مسار من دول، وقواعد التخزين، والتحقق من الصلاحيات، وتوليد بوليصة الشحن، والحدود على عدد الطلبات. كلها على السيرفر.

## English

The server side (Cloudflare Pages Functions plus the owner's control panel) is not part of this repository. The table above is the contract the front end actually assumes, read out of the code, so anyone reading the repository can see how the site completes its work.

Every path listed is implemented outside this repository: validation, storage, rate limits, courier waybills and owner permissions all live on the server.
