/* ============================================================
   charts.js — رسوم بيانية مرسومة يدويًا بـ SVG
   ------------------------------------------------------------
   مفيش أي مكتبة خارجية. كل رسمة بتتبني من عناصر SVG
   بتتولد بالكود، وبتحسب أبعادها من حجم الحاوية عشان تفضل
   متجاوبة مع أي عرض شاشة.

   الرسمات المتاحة:
     Charts.line()   — رسم خطي للإيرادات عبر الوقت (مع tooltip)
     Charts.bars()   — أعمدة أفقية للطلبات حسب الفئة
     Charts.donut()  — دونت لمصادر الزيارات + مفتاح (legend)
   ============================================================ */
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var chartSeq = 0; // معرّفات فريدة للتدرجات اللونية

  /* ---------- أدوات مساعدة ---------- */

  function svgEl(name, attrs) {
    var node = document.createElementNS(NS, name);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (attrs[key] !== null && attrs[key] !== undefined) {
          node.setAttribute(key, attrs[key]);
        }
      });
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function textNode(content, attrs) {
    var node = svgEl('text', attrs);
    node.textContent = content;
    return node;
  }

  /* مقياس "مريح" للمحور الرأسي: 0 / 10 / 20 / 30 ... */
  function niceScale(maxValue, tickCount) {
    if (!isFinite(maxValue) || maxValue <= 0) {
      return { max: 10, step: 5 };
    }
    var rawStep = maxValue / tickCount;
    var magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    var normal = rawStep / magnitude;
    var step;
    if (normal <= 1) step = 1;
    else if (normal <= 2) step = 2;
    else if (normal <= 2.5) step = 2.5;
    else if (normal <= 5) step = 5;
    else step = 10;
    step *= magnitude;
    return { max: Math.ceil(maxValue / step) * step, step: step };
  }

  function measure(container, fallbackHeight) {
    var width = Math.round(container.clientWidth);
    var height = Math.round(container.clientHeight);
    return {
      width: width > 0 ? width : 320,
      height: height > 0 ? height : fallbackHeight
    };
  }

  /* ---------- الرسم الخطي ---------- */

  function line(container, options) {
    clear(container);

    var points = options.points || [];
    if (!points.length) {
      container.innerHTML = '<p class="chart__empty">لا توجد بيانات في هذه الفترة</p>';
      return;
    }

    var box = measure(container, 260);
    var w = box.width;
    var h = box.height;

    /* المحور الرأسي على اليمين لأن الواجهة عربية */
    var pad = { top: 16, right: 58, bottom: 28, left: 12 };
    var innerW = Math.max(10, w - pad.left - pad.right);
    var innerH = Math.max(10, h - pad.top - pad.bottom);

    var values = points.map(function (p) { return p.value; });
    var peak = Math.max.apply(null, values);
    var scale = niceScale(peak, 4);

    /* الواجهة عربية: الزمن بيتحرك من اليمين للشمال زي اتجاه القراءة */
    var rtl = options.rtl !== false;

    function xOf(index) {
      if (points.length === 1) return pad.left + innerW / 2;
      var ratio = index / (points.length - 1);
      return pad.left + innerW * (rtl ? 1 - ratio : ratio);
    }
    function yOf(value) {
      return pad.top + innerH - (value / scale.max) * innerH;
    }

    var svg = svgEl('svg', {
      viewBox: '0 0 ' + w + ' ' + h,
      width: w,
      height: h,
      class: 'chart__svg',
      role: 'img',
      'aria-label': options.ariaLabel || 'رسم بياني خطي'
    });

    var gradientId = 'area-grad-' + (++chartSeq);
    var defs = svgEl('defs');
    var gradient = svgEl('linearGradient', {
      id: gradientId, x1: '0', y1: '0', x2: '0', y2: '1'
    });
    gradient.appendChild(svgEl('stop', {
      offset: '0%', 'stop-color': options.color || 'var(--brand)', 'stop-opacity': '0.28'
    }));
    gradient.appendChild(svgEl('stop', {
      offset: '100%', 'stop-color': options.color || 'var(--brand)', 'stop-opacity': '0'
    }));
    defs.appendChild(gradient);
    svg.appendChild(defs);

    /* خطوط الشبكة والمحور الرأسي */
    for (var value = 0; value <= scale.max + 0.001; value += scale.step) {
      var y = yOf(value);
      svg.appendChild(svgEl('line', {
        x1: pad.left, x2: pad.left + innerW, y1: y, y2: y,
        class: value === 0 ? 'chart__baseline' : 'chart__grid'
      }));
      svg.appendChild(textNode(options.formatAxis ? options.formatAxis(value) : value, {
        x: w - 8, y: y + 4, class: 'chart__axis-label',
        'text-anchor': 'end', direction: 'ltr'
      }));
    }

    /* مسار الخط + التظليل اللي تحته */
    var linePath = '';
    var i;
    for (i = 0; i < points.length; i++) {
      linePath += (i === 0 ? 'M' : 'L') + xOf(i).toFixed(2) + ' ' + yOf(points[i].value).toFixed(2) + ' ';
    }
    var baselineY = yOf(0);
    var areaPath = linePath +
      'L' + xOf(points.length - 1).toFixed(2) + ' ' + baselineY.toFixed(2) + ' ' +
      'L' + xOf(0).toFixed(2) + ' ' + baselineY.toFixed(2) + ' Z';

    svg.appendChild(svgEl('path', { d: areaPath, fill: 'url(#' + gradientId + ')', stroke: 'none' }));
    svg.appendChild(svgEl('path', {
      d: linePath,
      fill: 'none',
      stroke: options.color || 'var(--brand)',
      'stroke-width': '2.4',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }));

    /* تسميات المحور الأفقي: 5 تسميات تقريبًا مهما كان طول الفترة */
    function axisLabel(index) {
      var lx = xOf(index);
      var anchor = 'middle';
      if (lx < 40) anchor = 'start';
      else if (lx > w - 40) anchor = 'end';
      svg.appendChild(textNode(points[index].label, {
        x: lx, y: h - 8, class: 'chart__axis-label',
        'text-anchor': anchor, direction: 'ltr'
      }));
    }

    /* عدد التسميات بيتحدد من عرض الرسم عشان ما تتراكبش على الموبايل */
    var maxLabels = Math.max(2, Math.min(6, Math.floor(innerW / 72)));
    var step = Math.max(1, Math.ceil((points.length - 1) / (maxLabels - 1)));
    for (i = 0; i < points.length; i += step) {
      axisLabel(i);
    }
    /* آخر نقطة دايمًا عليها تسمية */
    if ((points.length - 1) % step !== 0) {
      axisLabel(points.length - 1);
    }

    /* عناصر التفاعل: خط رأسي + نقطة + tooltip */
    var guide = svgEl('line', {
      x1: 0, x2: 0, y1: pad.top, y2: pad.top + innerH,
      class: 'chart__guide', opacity: '0'
    });
    var dot = svgEl('circle', {
      r: '5', cx: 0, cy: 0, class: 'chart__dot', opacity: '0'
    });
    svg.appendChild(guide);
    svg.appendChild(dot);

    var overlay = svgEl('rect', {
      x: 0, y: 0, width: w, height: h, fill: 'transparent', class: 'chart__hit'
    });
    svg.appendChild(overlay);

    var tooltip = document.createElement('div');
    tooltip.className = 'chart__tooltip';
    tooltip.setAttribute('aria-hidden', 'true');
    container.appendChild(tooltip);
    container.appendChild(svg);

    function showAt(index) {
      var point = points[index];
      var px = xOf(index);
      var py = yOf(point.value);

      guide.setAttribute('x1', px);
      guide.setAttribute('x2', px);
      guide.setAttribute('opacity', '1');
      dot.setAttribute('cx', px);
      dot.setAttribute('cy', py);
      dot.setAttribute('opacity', '1');

      tooltip.textContent = '';
      var title = document.createElement('span');
      title.className = 'chart__tooltip-label';
      title.textContent = point.label;
      var valueEl = document.createElement('span');
      valueEl.className = 'chart__tooltip-value';
      valueEl.textContent = options.formatValue ? options.formatValue(point.value) : point.value;
      tooltip.appendChild(title);
      tooltip.appendChild(valueEl);
      if (point.sub) {
        var sub = document.createElement('span');
        sub.className = 'chart__tooltip-sub';
        sub.textContent = point.sub;
        tooltip.appendChild(sub);
      }

      tooltip.classList.add('is-visible');

      /* ضبط الموضع مع مراعاة حدود الحاوية */
      var tipWidth = tooltip.offsetWidth;
      var left = px - tipWidth / 2;
      left = Math.max(4, Math.min(left, w - tipWidth - 4));
      tooltip.style.left = left + 'px';
      tooltip.style.top = Math.max(0, py - tooltip.offsetHeight - 14) + 'px';
    }

    function hide() {
      guide.setAttribute('opacity', '0');
      dot.setAttribute('opacity', '0');
      tooltip.classList.remove('is-visible');
    }

    function handlePointer(event) {
      var rect = svg.getBoundingClientRect();
      var px = event.clientX - rect.left;
      var ratio = (px - pad.left) / innerW;
      if (rtl) ratio = 1 - ratio;
      var index = Math.round(ratio * (points.length - 1));
      index = Math.max(0, Math.min(points.length - 1, index));
      showAt(index);
    }

    overlay.addEventListener('pointermove', handlePointer);
    overlay.addEventListener('pointerdown', handlePointer);
    overlay.addEventListener('pointerleave', hide);
  }

  /* ---------- أعمدة أفقية ---------- */

  function bars(container, options) {
    clear(container);

    var items = options.items || [];
    if (!items.length) {
      container.innerHTML = '<p class="chart__empty">لا توجد بيانات في هذه الفترة</p>';
      return;
    }

    var box = measure(container, 280);
    var w = box.width;
    var h = box.height;

    var labelW = Math.min(112, Math.round(w * 0.32));
    var valueW = 54;
    var gap = 8;
    var rowH = Math.max(26, Math.min(40, Math.floor((h - 12) / items.length) - gap));
    var trackX1 = w - labelW;
    var trackX0 = valueW;
    var trackW = Math.max(20, trackX1 - trackX0);

    var peak = Math.max.apply(null, items.map(function (item) { return item.value; })) || 1;

    var svg = svgEl('svg', {
      viewBox: '0 0 ' + w + ' ' + h,
      width: w,
      height: h,
      class: 'chart__svg',
      role: 'img',
      'aria-label': options.ariaLabel || 'رسم بياني بالأعمدة'
    });

    items.forEach(function (item, index) {
      var top = 6 + index * (rowH + gap);
      var barH = Math.max(10, Math.min(18, rowH - 12));
      var barY = top + (rowH - barH) / 2;
      var ratio = item.value / peak;
      var barW = Math.max(4, trackW * ratio);

      /* الخلفية الباهتة للعمود */
      svg.appendChild(svgEl('rect', {
        x: trackX0, y: barY, width: trackW, height: barH,
        rx: barH / 2, class: 'chart__track'
      }));

      /* العمود نفسه — بيبدأ من اليمين ويمتد لليسار */
      var bar = svgEl('rect', {
        x: trackX1 - barW, y: barY, width: barW, height: barH,
        rx: Math.min(barH / 2, barW / 2),
        fill: item.color || 'var(--brand)',
        class: 'chart__bar'
      });
      bar.style.animationDelay = (index * 60) + 'ms';
      svg.appendChild(bar);

      /* اسم الفئة على اليمين */
      svg.appendChild(textNode(item.label, {
        x: w - 2, y: top + rowH / 2 + 4.5,
        class: 'chart__bar-label', 'text-anchor': 'end', direction: 'ltr'
      }));

      /* القيمة على الشمال */
      svg.appendChild(textNode(options.formatValue ? options.formatValue(item.value) : item.value, {
        x: 2, y: top + rowH / 2 + 4.5,
        class: 'chart__bar-value', 'text-anchor': 'start', direction: 'ltr'
      }));
    });

    container.appendChild(svg);
  }

  /* ---------- الدونت ---------- */

  function donut(svgHost, legendHost, options) {
    clear(svgHost);
    if (legendHost) clear(legendHost);

    var items = (options.items || []).filter(function (item) { return item.value > 0; });
    var total = items.reduce(function (sum, item) { return sum + item.value; }, 0);

    if (!items.length || total === 0) {
      svgHost.innerHTML = '<p class="chart__empty">لا توجد بيانات في هذه الفترة</p>';
      return;
    }

    var box = measure(svgHost, 200);
    var size = Math.min(box.width, box.height);
    var cx = box.width / 2;
    var cy = box.height / 2;
    var stroke = size * 0.13;
    var radius = size / 2 - stroke / 2 - 2;
    var circumference = 2 * Math.PI * radius;

    var svg = svgEl('svg', {
      viewBox: '0 0 ' + box.width + ' ' + box.height,
      width: box.width,
      height: box.height,
      class: 'chart__svg chart__svg--donut',
      role: 'img',
      'aria-label': options.ariaLabel || 'رسم دائري لمصادر الزيارات'
    });

    svg.appendChild(svgEl('circle', {
      cx: cx, cy: cy, r: radius,
      fill: 'none', 'stroke-width': stroke, class: 'chart__track-ring'
    }));

    var centerValue = textNode('', {
      x: cx, y: cy + 2, class: 'chart__donut-value',
      'text-anchor': 'middle', direction: 'ltr'
    });
    var centerLabel = textNode(options.centerLabel || '', {
      x: cx, y: cy + 22, class: 'chart__donut-label', 'text-anchor': 'middle'
    });

    var offset = 0;
    var gap = items.length > 1 ? 3 : 0;

    items.forEach(function (item) {
      var length = (item.value / total) * circumference;
      var segment = svgEl('circle', {
        cx: cx, cy: cy, r: radius,
        fill: 'none',
        stroke: item.color || 'var(--brand)',
        'stroke-width': stroke,
        'stroke-dasharray': Math.max(0.5, length - gap) + ' ' + (circumference - Math.max(0.5, length - gap)),
        'stroke-dashoffset': -offset,
        transform: 'rotate(-90 ' + cx + ' ' + cy + ')',
        class: 'chart__segment'
      });
      var title = svgEl('title');
      title.textContent = item.label + ': ' + item.value;
      segment.appendChild(title);

      segment.addEventListener('pointerenter', function () {
        centerValue.textContent = options.formatValue ? options.formatValue(item.value) : item.value;
        centerLabel.textContent = item.label;
        segment.classList.add('is-active');
      });
      segment.addEventListener('pointerleave', function () {
        centerValue.textContent = options.formatValue ? options.formatValue(total) : total;
        centerLabel.textContent = options.centerLabel || '';
        segment.classList.remove('is-active');
      });

      svg.appendChild(segment);
      offset += length;
    });

    svg.appendChild(centerValue);
    svg.appendChild(centerLabel);
    svgHost.appendChild(svg);

    centerValue.textContent = options.formatValue ? options.formatValue(total) : total;
    centerLabel.textContent = options.centerLabel || '';

    /* المفتاح (legend) بالـ HTML عشان يلتف بشكل طبيعي على الشاشات الضيقة */
    if (legendHost) {
      items.forEach(function (item) {
        var percent = (item.value / total) * 100;
        var row = document.createElement('div');
        row.className = 'legend__row';

        var dot = document.createElement('span');
        dot.className = 'legend__dot';
        dot.style.background = item.color || 'var(--brand)';

        var name = document.createElement('span');
        name.className = 'legend__name';
        name.textContent = item.label;

        var value = document.createElement('span');
        value.className = 'legend__value';
        value.textContent = percent.toFixed(1) + '%';

        row.appendChild(dot);
        row.appendChild(name);
        row.appendChild(value);
        legendHost.appendChild(row);
      });
    }
  }

  global.Charts = { line: line, bars: bars, donut: donut };
})(window);
