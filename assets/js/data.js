/* ============================================================
   data.js — طبقة البيانات التجريبية
   ------------------------------------------------------------
   • البيانات كلها مولّدة محليًا داخل المتصفح، مفيش أي طلب شبكة.
   • المولّد شغّال بـ seed ثابت، يعني نفس الأرقام في كل تحميل.
   • كل حاجة في اللوحة (المؤشرات، الرسوم، الجدول) بتتحسب من
     مصفوفة الطلبات، فالأرقام متسقة مع بعضها.
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- إعدادات ---------- */
  var CONFIG = {
    storeName: 'متجر رِواق',
    currency: 'ج.م',
    historyDays: 120,
    seed: 20261207
  };

  /* ---------- مولّد أرقام شبه عشوائي ثابت (mulberry32) ---------- */
  function createRandom(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var random = createRandom(CONFIG.seed);

  function between(min, max) {
    return min + random() * (max - min);
  }

  function intBetween(min, max) {
    return Math.floor(between(min, max + 1));
  }

  function pick(list) {
    return list[Math.floor(random() * list.length)];
  }

  /* اختيار بعُكُل الوزن: [['قيمة', وزن], ...] */
  function pickWeighted(pairs) {
    var total = 0;
    var i;
    for (i = 0; i < pairs.length; i++) total += pairs[i][1];
    var roll = random() * total;
    for (i = 0; i < pairs.length; i++) {
      roll -= pairs[i][1];
      if (roll <= 0) return pairs[i][0];
    }
    return pairs[pairs.length - 1][0];
  }

  /* ---------- الفئات والمنتجات ---------- */
  var CATEGORIES = [
    {
      id: 'perfume', name: 'عطور', weight: 22,
      products: [
        { name: 'عطر عود ملكي 50 مل', price: 1250 },
        { name: 'مسك أبيض فاخر', price: 680 },
        { name: 'بخور معمول 100 جم', price: 320 },
        { name: 'عطر ياسمين مصري', price: 540 }
      ]
    },
    {
      id: 'clothing', name: 'ملابس', weight: 26,
      products: [
        { name: 'قميص كتان صيفي', price: 450 },
        { name: 'فستان قطن مطرّز', price: 890 },
        { name: 'تيشيرت قطن أساسي', price: 210 },
        { name: 'بنطلون جينز واسع', price: 640 }
      ]
    },
    {
      id: 'shoes', name: 'أحذية', weight: 14,
      products: [
        { name: 'حذاء رياضي خفيف', price: 780 },
        { name: 'صندل جلد طبيعي', price: 520 },
        { name: 'شبشب منزلي مبطّن', price: 190 },
        { name: 'حذاء كلاسيك جلد', price: 1150 }
      ]
    },
    {
      id: 'electronics', name: 'إلكترونيات', weight: 18,
      products: [
        { name: 'سماعة بلوتوث لاسلكية', price: 950 },
        { name: 'شاحن سريع 33 واط', price: 390 },
        { name: 'ساعة ذكية رياضية', price: 1650 },
        { name: 'باور بانك 20000 مللي', price: 720 }
      ]
    },
    {
      id: 'home', name: 'منزل ومطبخ', weight: 12,
      products: [
        { name: 'طقم أكواب زجاج 6 قطع', price: 260 },
        { name: 'مقلاة جرانيت 28 سم', price: 580 },
        { name: 'منظّم أدراج خشبي', price: 340 },
        { name: 'سجادة صلاة مبطّنة', price: 220 }
      ]
    },
    {
      id: 'care', name: 'عناية شخصية', weight: 8,
      products: [
        { name: 'سيرم فيتامين سي', price: 430 },
        { name: 'كريم مرطب للوجه', price: 280 },
        { name: 'زيت أرغان طبيعي', price: 360 },
        { name: 'غسول وجه للبشرة الدهنية', price: 240 }
      ]
    }
  ];

  var CATEGORY_WEIGHTS = CATEGORIES.map(function (c) { return [c, c.weight]; });

  /* ---------- مصادر الزيارات ---------- */
  var SOURCES = [
    { id: 'organic', name: 'بحث عضوي', weight: 30, color: 'var(--cat-1)' },
    { id: 'direct', name: 'زيارة مباشرة', weight: 19, color: 'var(--cat-2)' },
    { id: 'instagram', name: 'إنستجرام', weight: 17, color: 'var(--cat-3)' },
    { id: 'facebook', name: 'فيسبوك', weight: 14, color: 'var(--cat-4)' },
    { id: 'google-ads', name: 'إعلانات جوجل', weight: 11, color: 'var(--cat-5)' },
    { id: 'referral', name: 'إحالات', weight: 9, color: 'var(--cat-6)' }
  ];

  /* ---------- حالات الطلب ---------- */
  var STATUSES = [
    { id: 'completed', name: 'مكتمل', tone: 'success' },
    { id: 'processing', name: 'قيد التجهيز', tone: 'warning' },
    { id: 'cancelled', name: 'ملغي', tone: 'danger' },
    { id: 'refunded', name: 'مسترد', tone: 'neutral' }
  ];

  var STATUS_BY_ID = {};
  STATUSES.forEach(function (s) { STATUS_BY_ID[s.id] = s; });

  /* ---------- المدن ---------- */
  var CITIES = [
    ['القاهرة', 22], ['الجيزة', 14], ['الإسكندرية', 12], ['المنصورة', 8],
    ['طنطا', 6], ['الزقازيق', 5], ['أسيوط', 4], ['بورسعيد', 4],
    ['الإسماعيلية', 4], ['دمياط', 3], ['المنيا', 3], ['سوهاج', 3],
    ['الفيوم', 3], ['بني سويف', 2], ['أسوان', 2], ['الأقصر', 2],
    ['الغردقة', 2], ['شرم الشيخ', 1]
  ];

  /* ---------- أسماء العملاء ---------- */
  var NAMES = [
    'أحمد محمود', 'منى عبد الرحمن', 'يوسف سامي', 'هبة فؤاد', 'كريم مصطفى',
    'سارة إبراهيم', 'عمر خالد', 'نور الهدى', 'مصطفى كامل', 'دينا رضا',
    'طارق حسن', 'مي سمير', 'إسلام عادل', 'رانيا فتحي', 'محمود الشريف',
    'أمنية جمال', 'حسام الدين', 'فاطمة الزهراء', 'يارا نبيل', 'شريف حاتم',
    'سلمى أنور', 'بلال رمضان', 'آية طارق', 'زياد فاروق', 'نهى صلاح',
    'وليد عبد الله', 'إيمان سعيد', 'أيمن رشاد', 'جنى هشام', 'معاذ عادل',
    'ريم مجدي', 'خالد فتحي', 'سمر جابر', 'أنس مصطفى', 'لمياء صبري',
    'عادل عبد العزيز'
  ];

  /* ---------- أدوات تاريخ ---------- */
  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function toKey(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function startOfToday() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /* ---------- توليد الأيام والطلبات ---------- */
  function generate() {
    var today = startOfToday();
    var days = [];
    var orders = [];
    var orderId = 1042;
    var d;

    for (d = CONFIG.historyDays - 1; d >= 0; d--) {
      var date = new Date(today.getTime() - d * 86400000);
      var dow = date.getDay(); // 5 = الجمعة، 6 = السبت

      /* موسمية أسبوعية: الخميس والجمعة والسبت أعلى، الاثنين أهدأ */
      var seasonal = (dow === 5 || dow === 6) ? 1.22 : (dow === 4 ? 1.09 : (dow === 1 ? 0.88 : 0.98));

      /* نمو تدريجي على مدار الفترة */
      var growth = 1 + 0.38 * (1 - d / CONFIG.historyDays);

      var sessionsTotal = Math.round(760 * growth * seasonal * between(0.88, 1.14));

      /* توزيع الزيارات على المصادر (بتباين بسيط كل يوم) */
      var sessionWeights = SOURCES.map(function (s) {
        return { id: s.id, w: s.weight * between(0.78, 1.24) };
      });
      var weightSum = sessionWeights.reduce(function (sum, s) { return sum + s.w; }, 0);

      var sessions = {};
      var assigned = 0;
      sessionWeights.forEach(function (s, index) {
        var value = index === sessionWeights.length - 1
          ? sessionsTotal - assigned
          : Math.round(sessionsTotal * (s.w / weightSum));
        sessions[s.id] = Math.max(0, value);
        assigned += value;
      });

      /* معدل تحويل يومي بين 1.7% و 3.2% */
      var conversion = 0.0235 * between(0.78, 1.22) * (seasonal > 1.1 ? 1.06 : 1);
      var ordersCount = Math.max(1, Math.round(sessionsTotal * conversion));

      var dayRecord = {
        key: toKey(date),
        date: date.getTime(),
        sessions: sessions,
        sessionsTotal: sessionsTotal,
        orderCount: ordersCount
      };
      days.push(dayRecord);

      /* طلبات اليوم */
      var i;
      for (i = 0; i < ordersCount; i++) {
        var category = pickWeighted(CATEGORY_WEIGHTS);
        var product = pick(category.products);
        var qty = pickWeighted([[1, 72], [2, 22], [3, 6]]);
        var amount = Math.round((product.price * qty) / 5) * 5;
        var source = pickWeighted(sessionWeights.map(function (s) { return [s.id, s.w]; }));
        var ageDays = d;

        var status;
        if (ageDays <= 1) {
          status = pickWeighted([['processing', 56], ['completed', 39], ['cancelled', 5]]);
        } else if (ageDays <= 4) {
          status = pickWeighted([['processing', 26], ['completed', 66], ['cancelled', 6], ['refunded', 2]]);
        } else {
          status = pickWeighted([['completed', 84], ['processing', 2], ['cancelled', 10], ['refunded', 4]]);
        }

        var hour = intBetween(9, 23);
        var minute = intBetween(0, 59);
        var stamp = new Date(date.getTime() + hour * 3600000 + minute * 60000);

        orders.push({
          id: orderId++,
          dateKey: dayRecord.key,
          ts: stamp.getTime(),
          customer: pick(NAMES),
          city: pickWeighted(CITIES),
          categoryId: category.id,
          categoryName: category.name,
          product: product.name,
          qty: qty,
          amount: amount,
          status: status,
          statusName: STATUS_BY_ID[status].name,
          sourceId: source
        });
      }
    }

    /* الأحدث الأول */
    orders.sort(function (a, b) { return b.ts - a.ts; });

    return {
      store: { name: CONFIG.storeName, currency: CONFIG.currency },
      categories: CATEGORIES.map(function (c) { return { id: c.id, name: c.name }; }),
      sources: SOURCES,
      statuses: STATUSES,
      cities: CITIES,
      orders: orders,
      days: days,
      historyDays: CONFIG.historyDays,
      generatedAt: Date.now()
    };
  }

  global.STORE_DATA = generate();
})(window);
