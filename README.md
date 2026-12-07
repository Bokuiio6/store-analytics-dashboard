# لوحة تحليلات المتجر — متجر رِواق

لوحة تحليلات عربية (RTL) لمتجر إلكتروني مصري، مبنية بـ HTML وCSS وJavaScript بس، من غير أي إطار عمل ومن غير أي مكتبة خارجية. الرسومات كلها مرسومة بالكود بـ SVG، والبيانات تجريبية مولّدة محليًا، يعني المشروع بيفتح ويشتغل أوفلاين من الفولدر مباشرة.

![لقطة من اللوحة على شاشة 1440](screenshots/desktop-1440.png)

## المميزات

- **مؤشرات أداء مع اتجاه**: الإيرادات، عدد الطلبات، متوسط قيمة الطلب، ومعدل التحويل، وكل واحد معاه نسبة التغيّر مقارنة بالفترة السابقة بنفس الطول.
- **رسم خطي للإيرادات** عبر الوقت، مع تلميح (tooltip) بيظهر على تمرير الماوس على أي يوم.
- **أعمدة أفقية** لعدد الطلبات حسب الفئة.
- **دونت لمصادر الزيارات** مع مفتاح (legend) بالنسبة المئوية، والتمرير على أي جزء بيغيّر الرقم في النص.
- **جدول طلبات**: بحث فوري، ترتيب من أي عمود، وترقيم صفحات.
- **فلترة بالفترة الزمنية**: أزرار جاهزة (7 / 30 / 90 يومًا / هذا الشهر) أو تاريخ مخصص، والفلترة بتعيد حساب كل حاجة: المؤشرات والرسومات والجدول.
- **وضع فاتح وداكن** مع حفظ الاختيار في المتصفح.
- **هياكل تحميل (skeleton)** عند أول فتح الصفحة.
- **تصدير CSV** للطلبات المفلترة (بـ BOM عشان إكسل يقرأ العربي صح).
- **متجاوب** على 360 و768 و1440 بكسل، والجدول بيتحول لكروت على الموبايل.

## طريقة التشغيل

مفيش أي بناء أو تنصيب. افتح `index.html` في المتصفح مباشرة، أو شغّل سيرفر محلي بسيط:

```bash
python3 -m http.server 8000
# ثم افتح http://localhost:8000
```

## هيكل المشروع

```
.
├── index.html              # الصفحة والهيكل الأساسي (RTL)
├── assets/
│   ├── css/
│   │   └── styles.css      # التصميم: المتغيرات، الوضعين، الاستجابة
│   └── js/
│       ├── data.js         # توليد البيانات التجريبية
│       ├── charts.js       # الرسومات (خطي / أعمدة / دونت) بـ SVG
│       └── app.js          # الحالة والفلترة والترتيب والجدول
├── screenshots/            # صور من الشاشة على 360 و768 و1440
└── README.md
```

### `data.js`
بيولّد 120 يوم من بيانات متجر مصري: زيارات يومية موزّعة على 6 مصادر، وطلبات لكل يوم (اسم العميل، المدينة، الفئة، المنتج، الكمية، المبلغ بالجنيه، الحالة). المولّد بيستخدم seed ثابت، فالبيانات هي هي في كل تحميل. الأرقام فيها موسمية أسبوعية (الخميس والجمعة والسبت أعلى) ونمو تدريجي على مدار الفترة.

### `charts.js`
كل رسمة دالة مستقلة بتاخد حاوية وعناصر البيانات، وبتحسب أبعادها من حجم الحاوية، فبتفضل متجاوبة. مفيش أي canvas أو مكتبة: كل العناصر SVG بتتولد بـ `document.createElementNS`.

- `Charts.line()` — شبكة ومحور رأسي على اليمين، مسار خط + تظليل متدرّج، وخط رأسي ونقطة و tooltip عند التمرير.
- `Charts.bars()` — أعمدة أفقية بتبدأ من اليمين، مع مسار خلفي باهت وقيمة عند طرف كل عمود.
- `Charts.donut()` — أقواس محسوبة بـ `stroke-dasharray`، ووسط بيتغيّر عند التمرير، ومفتاح HTML بيتلتف طبيعي على الشاشات الضيقة.

### `app.js`
كل الحالة في كائن واحد (`state`): الفترة، البحث، مفتاح الترتيب واتجاهه، رقم الصفحة، والوضع. أي تغيير بينادي `render()` اللي بيعيد حساب المؤشرات والرسومات والجدول من نفس مصدر البيانات، فالأرقام متسقة دايمًا.

## قرارات التصميم

- **الاتجاه**: الواجهة كلها RTL بـ `dir="rtl"` وخصائص منطقية (`margin-inline`, `inset-inline`)، والمحور الرأسي في الرسومات على اليمين، ومحور الوقت بيتحرك من اليمين للشمال زي اتجاه القراءة.
- **الإيرادات** بتحسب الطلبات المكتملة فقط، والطلبات الملغية والمستردة مستبعدة. متوسط قيمة الطلب = الإيراد ÷ عدد الطلبات المدفوعة.
- **معدل التحويل** = عدد الطلبات ÷ عدد الزيارات في نفس الفترة.
- **الخطوط**: خطوط النظام (`Segoe UI`, `Noto Sans Arabic`, `Tahoma`) عشان مفيش أي ملف خط خارجي ومفيش طلبات شبكة.

## التخصيص

- **الألوان**: كلها متغيرات CSS في أول `styles.css` (`--brand`, `--cat-1` … `--cat-6`, وألوان الوضع الداكن).
- **البيانات**: استبدل `STORE_DATA` في `data.js` بأي مصفوفة طلبات بنفس الحقول، أو اربطها بـ API حقيقي وامسح تأخير التحميل في `init()`.
- **اسم المتجر**: `CONFIG.storeName` في `data.js` والاسم في `index.html`.

## ملاحظات

- كل البيانات تجريبية ومولّدة محليًا. مفيش أي اتصال بأي سيرفر أو خدمة خارجية.
- الـ skeleton عند أول تحميل متعمّد (850 مللي ثانية) عشان يبان شكل حالة التحميل؛ في تطبيق حقيقي بيتشال أول ما البيانات توصل.
- متوافق مع المتصفحات الحديثة (Chrome، Edge، Firefox، Safari).

---

# Store Analytics Dashboard — Rawaq Store

An Arabic RTL analytics dashboard for an Egyptian e-commerce store, built with plain HTML, CSS and JavaScript. No frameworks, no build step, no external libraries or CDNs. Every chart is hand-drawn in SVG, and the sample data is generated locally, so the project runs offline straight from the folder.

![Dashboard at 1440px](screenshots/desktop-1440.png)

## Features

- **KPI cards with trends**: revenue, orders, average order value and conversion rate, each compared with the previous period of the same length.
- **Revenue line chart** over time with a hover tooltip.
- **Horizontal bar chart** of orders per category.
- **Traffic-source donut** with a percentage legend and hover feedback in the centre.
- **Orders table** with instant search, sortable columns and pagination.
- **Date-range filter**: presets (7 / 30 / 90 days / this month) or a custom range; filtering re-computes the KPIs, all charts and the table.
- **Light and dark themes**, remembered in the browser.
- **Skeleton loading** on first paint.
- **CSV export** of the filtered orders (UTF-8 with BOM for Excel).
- **Responsive** at 360, 768 and 1440 px; the table becomes cards on phones.

## Run it

No install or build step. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Structure

```
.
├── index.html              # page markup (RTL)
├── assets/
│   ├── css/styles.css      # design tokens, themes, responsive rules
│   └── js/
│       ├── data.js         # sample data generator
│       ├── charts.js       # SVG charts (line / bars / donut)
│       └── app.js          # state, filtering, sorting, table
├── screenshots/
└── README.md
```

## How it is built

- `data.js` generates 120 days of store activity from a fixed seed: daily sessions split across six traffic sources, plus orders with customer, city, category, product, quantity, amount (EGP) and status. Weekly seasonality (Thursday to Saturday peaks) and gradual growth are built in.
- `charts.js` exposes three functions. Each measures its container and draws plain SVG with `document.createElementNS`, so the charts re-render on resize and stay sharp at any width.
- `app.js` keeps all UI state in one object and calls `render()` on every change, which recomputes the KPIs, charts and table from the same order array so the numbers always agree.

## Design decisions

- **RTL**: `dir="rtl"` with logical CSS properties. The value axis sits on the right and the time axis runs right to left, matching Arabic reading direction.
- **Revenue** counts paid orders only (cancelled and refunded excluded). AOV = revenue ÷ paid orders. Conversion = orders ÷ sessions.
- **Fonts** come from the system stack, so there are zero network requests.

## Notes

- All data is synthetic and generated in the browser. Nothing is sent anywhere.
- The skeleton on first paint is intentional (850 ms) to show the loading state; a real app would drop it when data arrives.
- Targets modern Chrome, Edge, Firefox and Safari.
