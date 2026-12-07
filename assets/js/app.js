/* ============================================================
   app.js — منطق اللوحة
   ------------------------------------------------------------
   • الحالة (state) في مكان واحد: الفترة، البحث، الترتيب، الصفحة.
   • كل تغيير في الحالة بينادي render() اللي بيعيد حساب المؤشرات
     والرسومات والجدول من نفس مصدر البيانات.
   • مفيش أي طلب شبكة، كل حاجة محسوبة في المتصفح.
   ============================================================ */
(function () {
  'use strict';

  var DATA = window.STORE_DATA;
  var ORDERS = DATA.orders;
  var CURRENCY = DATA.store.currency;
  var PAGE_SIZE = 8;

  /* ---------- الحالة ---------- */
  var state = {
    preset: '30',
    from: null,
    to: null,
    search: '',
    sortKey: 'date',
    sortDir: 'desc',
    page: 1,
    theme: 'light'
  };

  /* آخر بيانات محسوبة، بنعيد استخدامها عند تغيير حجم الشاشة */
  var lastRender = null;

  /* ---------- تنسيقات ---------- */
  var nfInt = new Intl.NumberFormat('ar-EG-u-nu-latn');
  var nfOne = new Intl.NumberFormat('ar-EG-u-nu-latn', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
  var fmtDay = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' });
  var fmtFullDate = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    day: 'numeric', month: 'long', year: 'numeric'
  });
  var fmtTime = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    hour: 'numeric', minute: '2-digit'
  });

  function fmtInt(value) { return nfInt.format(Math.round(value)); }
  function fmtMoney(value) { return nfInt.format(Math.round(value)); }
  function fmtPercent(value) { return nfOne.format(value) + '%'; }

  /* أرقام مختصرة للمحور الرأسي: 12 ألف / 1.5 مليون */
  function fmtCompact(value) {
    if (!value) return '0';
    if (value >= 1000000) return trimNumber(value / 1000000) + ' مليون';
    if (value >= 1000) return trimNumber(value / 1000) + ' ألف';
    return String(Math.round(value));
  }
  function trimNumber(value) {
    var rounded = Math.round(value * 10) / 10;
    return nfInt.format(rounded);
  }

  /* ---------- أدوات تاريخ ---------- */
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function keyOf(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }
  function dateFromKey(key) {
    var parts = key.split('-');
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }
  function addDays(date, amount) {
    var copy = new Date(date.getTime());
    copy.setDate(copy.getDate() + amount);
    return copy;
  }
  function startOfToday() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
  function dayCount(from, to) {
    return Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  }

  /* ---------- تطبيع النص العربي للبحث ----------
     عشان البحث يشتغل مهما كتب المستخدم: أحمد/احمد، مكتبه/مكتبة ... */
  function normalizeAr(text) {
    return String(text)
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* فهرس بحث جاهز لكل طلب (مرة واحدة عند التحميل) */
  ORDERS.forEach(function (order) {
    order._search = normalizeAr(
      [order.id, order.customer, order.city, order.categoryName, order.product, order.statusName].join(' ')
    );
  });

  var WINDOW_START = DATA.days[0].key;
  var WINDOW_END = DATA.days[DATA.days.length - 1].key;

  /* ---------- حساب المؤشرات لفترة ---------- */
  function summarize(fromKey, toKey) {
    var result = { orders: 0, paid: 0, revenue: 0, aov: 0, sessions: 0, conversion: 0 };
    var i;
    for (i = 0; i < ORDERS.length; i++) {
      var order = ORDERS[i];
      if (order.dateKey < fromKey || order.dateKey > toKey) continue;
      result.orders++;
      if (order.status !== 'cancelled' && order.status !== 'refunded') {
        result.paid++;
        result.revenue += order.amount;
      }
    }
    for (i = 0; i < DATA.days.length; i++) {
      var day = DATA.days[i];
      if (day.key < fromKey || day.key > toKey) continue;
      result.sessions += day.sessionsTotal;
    }
    result.aov = result.paid ? result.revenue / result.paid : 0;
    result.conversion = result.sessions ? (result.orders / result.sessions) * 100 : 0;
    return result;
  }

  function trendOf(current, previous) {
    if (!previous) return null;
    return ((current - previous) / previous) * 100;
  }

  /* ---------- عناصر الصفحة ---------- */
  var el = {
    kpiGrid: document.getElementById('kpiGrid'),
    revenueChart: document.getElementById('revenueChart'),
    categoryChart: document.getElementById('categoryChart'),
    sourcesChart: document.getElementById('sourcesChart'),
    sourcesLegend: document.getElementById('sourcesLegend'),
    statusList: document.getElementById('statusList'),
    ordersBody: document.getElementById('ordersBody'),
    ordersHead: document.getElementById('ordersHead'),
    searchInput: document.getElementById('searchInput'),
    pageInfo: document.getElementById('pageInfo'),
    pager: document.getElementById('pager'),
    tableCount: document.getElementById('tableCount'),
    exportBtn: document.getElementById('exportBtn'),
    themeToggle: document.getElementById('themeToggle'),
    presetGroup: document.getElementById('presetGroup'),
    fromInput: document.getElementById('fromInput'),
    toInput: document.getElementById('toInput'),
    fromLabel: document.getElementById('fromLabel'),
    toLabel: document.getElementById('toLabel'),
    lastUpdated: document.getElementById('lastUpdated'),
    liveRegion: document.getElementById('liveRegion'),
    rangeSummary: document.getElementById('rangeSummary'),
    tableCard: document.getElementById('tableCard')
  };

  /* ---------- الأيقونات ---------- */
  var ICON = {
    wallet: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6H19a2 2 0 0 1 2 2v1.5h-4.5a2.5 2.5 0 0 0 0 5H21V16a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 15.5v-7Z"/><path d="M16.5 12.25h1"/>',
    cart: '<path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.4a2 2 0 0 0 2-1.6L20 8H6"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
    tag: '<path d="M11.6 3.5H19a1.5 1.5 0 0 1 1.5 1.5v7.4a2 2 0 0 1-.6 1.4l-6.6 6.6a2 2 0 0 1-2.8 0l-6-6a2 2 0 0 1 0-2.8l6.6-6.6a2 2 0 0 1 1.4-.5Z"/><circle cx="16" cy="8" r="1.4"/>',
    pulse: '<path d="M3 12.5h4l2.2-5 3.4 9 2.3-5.5 1.6 3H21"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.5 12h2M19.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8.2 8.2 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
    download: '<path d="M12 4v10"/><path d="m8 11 4 4 4-4"/><path d="M5 19h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    arrowUp: '<path d="M12 6v12"/><path d="m7 11 5-5 5 5"/>',
    arrowDown: '<path d="M12 18V6"/><path d="m7 13 5 5 5-5"/>',
    chevronRight: '<path d="m14 6-6 6 6 6"/>',
    chevronLeft: '<path d="m10 6 6 6-6 6"/>'
  };

  function icon(name, extraClass) {
    return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[name] + '</svg>';
  }

  /* ---------- المؤشرات ---------- */
  function renderKpis(current, previous) {
    var cards = [
      {
        key: 'revenue',
        label: 'إجمالي الإيرادات',
        icon: 'wallet',
        value: fmtMoney(current.revenue),
        unit: CURRENCY,
        trend: trendOf(current.revenue, previous.revenue),
        hint: 'مقارنة بالفترة السابقة'
      },
      {
        key: 'orders',
        label: 'عدد الطلبات',
        icon: 'cart',
        value: fmtInt(current.orders),
        unit: 'طلب',
        trend: trendOf(current.orders, previous.orders),
        hint: 'مقارنة بالفترة السابقة'
      },
      {
        key: 'aov',
        label: 'متوسط قيمة الطلب',
        icon: 'tag',
        value: fmtMoney(current.aov),
        unit: CURRENCY,
        trend: trendOf(current.aov, previous.aov),
        hint: 'الإيراد ÷ عدد الطلبات المدفوعة'
      },
      {
        key: 'conversion',
        label: 'معدل التحويل',
        icon: 'pulse',
        value: current.conversion ? nfOne.format(current.conversion) : '—',
        unit: '%',
        trend: current.conversion && previous.conversion
          ? trendOf(current.conversion, previous.conversion)
          : null,
        hint: 'الطلبات ÷ الزيارات'
      }
    ];

    var html = cards.map(function (card) {
      var trendHtml = '';
      if (card.trend === null || !isFinite(card.trend)) {
        trendHtml = '<span class="trend trend--flat">' + '—' + '</span>';
      } else {
        var isUp = card.trend >= 0;
        var magnitude = Math.abs(card.trend);
        var text = magnitude < 0.05 ? 'ثابت' : nfOne.format(magnitude) + '%';
        trendHtml = '<span class="trend ' + (isUp ? 'trend--up' : 'trend--down') + '">' +
          (magnitude < 0.05 ? '' : icon(isUp ? 'arrowUp' : 'arrowDown', 'trend__icon')) +
          '<bdi dir="ltr">' + text + '</bdi></span>';
      }

      return '<article class="card kpi">' +
        '<div class="kpi__head">' +
          '<span class="kpi__icon">' + icon(card.icon) + '</span>' +
          '<span class="kpi__label">' + card.label + '</span>' +
        '</div>' +
        '<p class="kpi__value"><span class="num">' + card.value + '</span>' +
          '<span class="kpi__unit' + (card.unit === '%' ? ' kpi__unit--tight' : '') + '">' +
          card.unit + '</span></p>' +
        '<div class="kpi__foot">' + trendHtml +
          '<span class="kpi__hint">' + card.hint + '</span>' +
        '</div>' +
      '</article>';
    }).join('');

    el.kpiGrid.innerHTML = html;
  }

  /* ---------- بيانات الرسومات ---------- */
  function buildRevenueSeries(fromKey, toKey) {
    var revenueByDay = {};
    var ordersByDay = {};
    var i;
    for (i = 0; i < ORDERS.length; i++) {
      var order = ORDERS[i];
      if (order.dateKey < fromKey || order.dateKey > toKey) continue;
      ordersByDay[order.dateKey] = (ordersByDay[order.dateKey] || 0) + 1;
      if (order.status !== 'cancelled' && order.status !== 'refunded') {
        revenueByDay[order.dateKey] = (revenueByDay[order.dateKey] || 0) + order.amount;
      }
    }

    var series = [];
    var cursor = dateFromKey(fromKey);
    var end = dateFromKey(toKey);
    while (cursor.getTime() <= end.getTime()) {
      var key = keyOf(cursor);
      series.push({
        key: key,
        label: fmtDay.format(cursor),
        value: revenueByDay[key] || 0,
        sub: (ordersByDay[key] || 0) + ' طلب'
      });
      cursor = addDays(cursor, 1);
    }
    return series;
  }

  function buildCategoryTotals(fromKey, toKey) {
    var totals = {};
    DATA.categories.forEach(function (category) { totals[category.id] = { label: category.name, value: 0 }; });
    for (var i = 0; i < ORDERS.length; i++) {
      var order = ORDERS[i];
      if (order.dateKey < fromKey || order.dateKey > toKey) continue;
      if (totals[order.categoryId]) totals[order.categoryId].value++;
    }
    var items = Object.keys(totals).map(function (id) {
      return { id: id, label: totals[id].label, value: totals[id].value };
    });
    items.sort(function (a, b) { return b.value - a.value; });
    items.forEach(function (item, index) {
      item.color = 'var(--cat-' + ((index % 6) + 1) + ')';
    });
    return items;
  }

  function buildSourceTotals(fromKey, toKey) {
    var totals = {};
    DATA.sources.forEach(function (source) { totals[source.id] = 0; });
    for (var i = 0; i < DATA.days.length; i++) {
      var day = DATA.days[i];
      if (day.key < fromKey || day.key > toKey) continue;
      DATA.sources.forEach(function (source) {
        totals[source.id] += day.sessions[source.id] || 0;
      });
    }
    return DATA.sources.map(function (source) {
      return { id: source.id, label: source.name, value: totals[source.id], color: source.color };
    });
  }

  function buildStatusTotals(fromKey, toKey) {
    var counts = {};
    DATA.statuses.forEach(function (status) { counts[status.id] = 0; });
    var total = 0;
    for (var i = 0; i < ORDERS.length; i++) {
      var order = ORDERS[i];
      if (order.dateKey < fromKey || order.dateKey > toKey) continue;
      counts[order.status]++;
      total++;
    }
    return DATA.statuses.map(function (status) {
      return {
        id: status.id,
        label: status.name,
        tone: status.tone,
        value: counts[status.id],
        percent: total ? (counts[status.id] / total) * 100 : 0
      };
    });
  }

  /* ---------- رسم الرسومات ---------- */
  function renderCharts(data) {
    Charts.line(el.revenueChart, {
      points: data.series,
      formatValue: function (value) { return fmtMoney(value) + ' ' + CURRENCY; },
      formatAxis: fmtCompact,
      ariaLabel: 'الإيرادات اليومية من ' + data.rangeLabel
    });

    Charts.bars(el.categoryChart, {
      items: data.categories,
      formatValue: fmtInt,
      ariaLabel: 'عدد الطلبات حسب الفئة من ' + data.rangeLabel
    });

    Charts.donut(el.sourcesChart, el.sourcesLegend, {
      items: data.sources,
      centerLabel: 'زيارة',
      formatValue: fmtInt,
      ariaLabel: 'توزيع الزيارات على مصادر الوصول'
    });

    /* حالات الطلبات: قائمة بأشرطة نسب مئوية */
    el.statusList.innerHTML = data.statuses.map(function (status) {
      return '<div class="status-row">' +
        '<div class="status-row__top">' +
          '<span class="status-dot status-dot--' + status.tone + '"></span>' +
          '<span class="status-row__name">' + status.label + '</span>' +
          '<span class="status-row__count num">' + fmtInt(status.value) + '</span>' +
          '<span class="status-row__percent num">' + nfOne.format(status.percent) + '%</span>' +
        '</div>' +
        '<div class="status-row__bar"><span class="status-row__fill status-row__fill--' + status.tone +
          '" style="width:' + status.percent.toFixed(1) + '%"></span></div>' +
      '</div>';
    }).join('');
  }

  /* ---------- الجدول ---------- */
  function filteredOrders() {
    var fromKey = keyOf(state.from);
    var toKey = keyOf(state.to);
    var query = normalizeAr(state.search);

    var rows = ORDERS.filter(function (order) {
      if (order.dateKey < fromKey || order.dateKey > toKey) return false;
      if (query && order._search.indexOf(query) === -1) return false;
      return true;
    });

    var dir = state.sortDir === 'asc' ? 1 : -1;
    rows.sort(function (a, b) {
      var va, vb;
      switch (state.sortKey) {
        case 'id': va = a.id; vb = b.id; break;
        case 'customer': va = a.customer; vb = b.customer; break;
        case 'category': va = a.categoryName; vb = b.categoryName; break;
        case 'amount': va = a.amount; vb = b.amount; break;
        case 'status': va = a.statusName; vb = b.statusName; break;
        default: va = a.ts; vb = b.ts;
      }
      var result;
      if (typeof va === 'string') {
        result = va.localeCompare(vb, 'ar');
      } else {
        result = va - vb;
      }
      if (result === 0) result = a.ts - b.ts;
      return result * dir;
    });

    return rows;
  }

  function renderTable() {
    var rows = filteredOrders();
    var totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    var start = (state.page - 1) * PAGE_SIZE;
    var pageRows = rows.slice(start, start + PAGE_SIZE);

    el.tableCount.textContent = fmtInt(rows.length) + ' طلب';

    if (!pageRows.length) {
      el.ordersBody.innerHTML =
        '<tr class="empty-row"><td colspan="6">' +
          '<div class="empty">' +
            '<p class="empty__title">لا توجد طلبات مطابقة</p>' +
            '<p class="empty__text">جرّب كلمة بحث مختلفة أو وسّع الفترة الزمنية.</p>' +
            '<button class="btn btn--ghost" type="button" data-action="reset">إعادة ضبط الفلاتر</button>' +
          '</div>' +
        '</td></tr>';
    } else {
      el.ordersBody.innerHTML = pageRows.map(function (order) {
        return '<tr>' +
          '<td data-label="الطلب" class="cell-order">' +
            '<span class="order-id num">#' + order.id + '</span>' +
            '<span class="order-product">' + order.product + '</span>' +
          '</td>' +
          '<td data-label="العميل" class="cell-customer">' +
            '<span class="cell-value">' +
              '<span class="customer-name">' + order.customer + '</span>' +
              '<span class="customer-city">' + order.city + '</span>' +
            '</span>' +
          '</td>' +
          '<td data-label="الفئة" class="cell-category">' + order.categoryName + '</td>' +
          '<td data-label="المبلغ" class="cell-amount">' +
            '<span class="cell-value"><span class="num">' + fmtMoney(order.amount) +
            '</span> <span class="amount-cur">' + CURRENCY + '</span></span></td>' +
          '<td data-label="الحالة"><span class="badge badge--' + order.status + '">' +
            order.statusName + '</span></td>' +
          '<td data-label="التاريخ" class="cell-date"><span class="num">' +
            fmtDay.format(new Date(order.ts)) + '</span></td>' +
        '</tr>';
      }).join('');
    }

    /* نص النتيجة */
    var first = rows.length ? start + 1 : 0;
    var last = Math.min(start + PAGE_SIZE, rows.length);
    el.pageInfo.textContent = 'عرض ' + fmtInt(first) + '–' + fmtInt(last) + ' من ' + fmtInt(rows.length) + ' طلب';

    renderPager(totalPages);
    updateSortIndicators();
  }

  function renderPager(totalPages) {
    var buttons = [];
    buttons.push('<button class="pager__btn" type="button" data-page="prev" aria-label="الصفحة السابقة"' +
      (state.page === 1 ? ' disabled' : '') + '>' + icon('chevronRight') + '</button>');

    var pages = pageWindow(state.page, totalPages);
    pages.forEach(function (page) {
      if (page === '…') {
        buttons.push('<span class="pager__dots">…</span>');
      } else {
        buttons.push('<button class="pager__btn pager__btn--num' +
          (page === state.page ? ' is-active' : '') + '" type="button" data-page="' + page +
          '" aria-label="صفحة ' + page + '"' + (page === state.page ? ' aria-current="page"' : '') +
          '>' + page + '</button>');
      }
    });

    buttons.push('<button class="pager__btn" type="button" data-page="next" aria-label="الصفحة التالية"' +
      (state.page === totalPages ? ' disabled' : '') + '>' + icon('chevronLeft') + '</button>');

    el.pager.innerHTML = buttons.join('');
  }

  /* نافذة أرقام الصفحات: 1 … 4 5 6 … 12 */
  function pageWindow(current, total) {
    if (total <= 7) {
      var all = [];
      for (var i = 1; i <= total; i++) all.push(i);
      return all;
    }
    var result = [1];
    var start = Math.max(2, current - 1);
    var end = Math.min(total - 1, current + 1);
    if (start > 2) result.push('…');
    for (var page = start; page <= end; page++) result.push(page);
    if (end < total - 1) result.push('…');
    result.push(total);
    return result;
  }

  function updateSortIndicators() {
    var headers = el.ordersHead.querySelectorAll('th[data-key]');
    Array.prototype.forEach.call(headers, function (th) {
      var isActive = th.getAttribute('data-key') === state.sortKey;
      th.setAttribute('aria-sort', isActive ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
      th.classList.toggle('is-sorted', isActive);
      var arrow = th.querySelector('.sort__arrow');
      if (arrow) {
        arrow.textContent = isActive ? (state.sortDir === 'asc' ? '▲' : '▼') : '';
      }
    });
  }

  /* ---------- الفترة الزمنية ---------- */
  function applyPreset(preset) {
    var today = startOfToday();
    state.preset = String(preset);

    if (preset === 'month') {
      state.to = today;
      state.from = new Date(today.getFullYear(), today.getMonth(), 1);
    } else {
      var days = Number(preset);
      state.to = today;
      state.from = addDays(today, -(days - 1));
    }

    /* ما نخرجش عن نطاق البيانات المتاحة */
    var minDate = dateFromKey(WINDOW_START);
    var maxDate = dateFromKey(WINDOW_END);
    if (state.from < minDate) state.from = minDate;
    if (state.to > maxDate) state.to = maxDate;

    state.page = 1;
    syncRangeInputs();
    syncPresetButtons();
  }

  function syncRangeInputs() {
    var fromKey = keyOf(state.from);
    var toKey = keyOf(state.to);
    el.fromInput.value = fromKey;
    el.toInput.value = toKey;
    el.fromInput.min = WINDOW_START;
    el.fromInput.max = toKey;
    el.toInput.min = fromKey;
    el.toInput.max = WINDOW_END;
    el.fromLabel.textContent = fmtFullDate.format(state.from);
    el.toLabel.textContent = fmtFullDate.format(state.to);
  }

  function syncPresetButtons() {
    var buttons = el.presetGroup.querySelectorAll('button[data-preset]');
    Array.prototype.forEach.call(buttons, function (button) {
      var isActive = button.getAttribute('data-preset') === state.preset;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function setCustomRange(fromKey, toKey) {
    var minDate = dateFromKey(WINDOW_START);
    var maxDate = dateFromKey(WINDOW_END);

    var from = dateFromKey(fromKey);
    var to = dateFromKey(toKey);
    if (from < minDate) from = minDate;
    if (to > maxDate) to = maxDate;
    if (from > to) {
      /* لو البداية بعد النهاية، نبدّلهم */
      var swap = from;
      from = to;
      to = swap;
    }

    state.from = from;
    state.to = to;
    state.preset = 'custom';
    state.page = 1;
    syncRangeInputs();
    syncPresetButtons();
    render();
  }

  /* ---------- الرسم الكامل ---------- */
  function render() {
    var fromKey = keyOf(state.from);
    var toKey = keyOf(state.to);

    var current = summarize(fromKey, toKey);

    /* الفترة السابقة بنفس الطول */
    var length = dayCount(state.from, state.to);
    var previousTo = addDays(state.from, -1);
    var previousFrom = addDays(previousTo, -(length - 1));
    var previous = summarize(keyOf(previousFrom), keyOf(previousTo));

    var data = {
      series: buildRevenueSeries(fromKey, toKey),
      categories: buildCategoryTotals(fromKey, toKey),
      sources: buildSourceTotals(fromKey, toKey),
      statuses: buildStatusTotals(fromKey, toKey),
      rangeLabel: 'من ' + fmtFullDate.format(state.from) + ' إلى ' + fmtFullDate.format(state.to)
    };
    lastRender = data;

    renderKpis(current, previous);
    renderCharts(data);
    renderTable();

    el.rangeSummary.textContent = data.rangeLabel;
    el.lastUpdated.textContent = 'آخر تحديث ' + fmtTime.format(new Date());

    announce('تم تحديث البيانات: ' + data.rangeLabel + '، ' + fmtInt(current.orders) + ' طلب');
  }

  function announce(message) {
    if (!el.liveRegion) return;
    el.liveRegion.textContent = message;
  }

  /* ---------- تصدير CSV ---------- */
  function csvCell(value) {
    var text = String(value);
    if (/[",\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function exportCsv() {
    var rows = filteredOrders();
    var lines = [['رقم الطلب', 'العميل', 'المدينة', 'الفئة', 'المنتج', 'الكمية', 'المبلغ (' + CURRENCY + ')', 'الحالة', 'التاريخ'].join(',')];

    rows.forEach(function (order) {
      lines.push([
        order.id,
        csvCell(order.customer),
        csvCell(order.city),
        csvCell(order.categoryName),
        csvCell(order.product),
        order.qty,
        order.amount,
        csvCell(order.statusName),
        order.dateKey
      ].join(','));
    });

    /* BOM عشان إكسل يقرأ العربي صح */
    var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'طلبات-' + keyOf(state.from) + '-' + keyOf(state.to) + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    announce('تم تصدير ' + fmtInt(rows.length) + ' طلب إلى ملف CSV');
  }

  /* ---------- الوضع الليلي ---------- */
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    el.themeToggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    el.themeToggle.setAttribute('aria-label', theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن');
    el.themeToggle.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    try { localStorage.setItem('rawaq-theme', theme); } catch (error) { /* الوضع الخاص قد يمنع التخزين */ }
  }

  function initTheme() {
    /* الوضع نفسه بيتحدد في سكربت صغير جوه <head> قبل أول رسم،
       هنا بنزامن الزرار والحالة بس عشان مفيش تبديل مزدوج. */
    var current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'dark' : 'light');
  }

  /* ---------- الأحداث ---------- */
  function bindEvents() {
    el.presetGroup.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-preset]');
      if (!button) return;
      applyPreset(button.getAttribute('data-preset'));
      render();
    });

    el.fromInput.addEventListener('change', function () {
      if (!el.fromInput.value) return;
      setCustomRange(el.fromInput.value, keyOf(state.to));
    });

    el.toInput.addEventListener('change', function () {
      if (!el.toInput.value) return;
      setCustomRange(keyOf(state.from), el.toInput.value);
    });

    var searchTimer;
    el.searchInput.addEventListener('input', function () {
      clearTimeout(searchTimer);
      var value = el.searchInput.value;
      searchTimer = setTimeout(function () {
        state.search = value;
        state.page = 1;
        renderTable();
      }, 180);
    });

    el.ordersHead.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-key]');
      if (!button) return;
      var key = button.getAttribute('data-key');
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortKey = key;
        state.sortDir = key === 'date' || key === 'amount' || key === 'id' ? 'desc' : 'asc';
      }
      state.page = 1;
      renderTable();
    });

    el.pager.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-page]');
      if (!button || button.disabled) return;
      var target = button.getAttribute('data-page');
      if (target === 'prev') state.page -= 1;
      else if (target === 'next') state.page += 1;
      else state.page = Number(target);
      renderTable();
      el.tableCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    el.ordersBody.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-action="reset"]');
      if (!button) return;
      state.search = '';
      el.searchInput.value = '';
      applyPreset('30');
      render();
    });

    el.themeToggle.addEventListener('click', function () {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    el.exportBtn.addEventListener('click', exportCsv);

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (lastRender) renderCharts(lastRender);
      }, 150);
    });
  }

  /* ---------- الإقلاع ---------- */
  function init() {
    initTheme();
    applyPreset('30');
    bindEvents();

    /* حالة تحميل قصيرة عشان تبان الـ skeleton (في تطبيق حقيقي
       دي بتختفي أول ما البيانات توصل من السيرفر) */
    window.setTimeout(function () {
      document.body.classList.remove('is-loading');
      render();
    }, 850);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
