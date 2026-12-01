// Filters, sort, display currency and the motion of the plans page. The page works without this script:
// every row and every list item is in the HTML.
(function () {
  var doc = document.documentElement;
  doc.classList.add('js');
  var form = document.getElementById('controls');
  var tbody = document.querySelector('#plans tbody');
  if (!form || !tbody) return;
  var S = window.__S || {};
  var calm = !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(.22,1,.36,1)';
  var rows = Array.prototype.slice.call(tbody.rows);
  var state = { cat: 'all', region: 'all', vendor: 'all', price: 'all', cur: 'orig', sort: 'default', team: false };
  var KEY = 'ai-plans:prefs';
  var PAGE = 12;
  var limit = PAGE;
  var mobile = matchMedia('(max-width: 760px)');
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved.cur) state.cur = saved.cur;
  } catch (e) {}

  // ---- long lists: three lines, then "+N more" opens the row
  rows.forEach(function (tr) {
    var extra = 0;
    tr.querySelectorAll('td.c-list ul').forEach(function (ul) { extra = Math.max(extra, ul.children.length - 3); });
    if (extra <= 0) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'lmore';
    b.textContent = (S.more || '+{n}').replace('{n}', extra);
    b.addEventListener('click', function () {
      var open = tr.classList.toggle('is-open');
      b.textContent = open ? S.less || '−' : (S.more || '+{n}').replace('{n}', extra);
    });
    var cell = tr.querySelector('td.c-list:last-child') || tr.lastElementChild;
    cell.appendChild(b);
  });

  // ---- the $20 cards: two rows, then "show all"
  var fold = document.getElementById('fold');
  var foldBtn = document.getElementById('foldBtn');
  function twoRows() {
    var cards = fold.querySelectorAll('.card');
    if (!cards.length) return 0;
    var tops = [];
    for (var i = 0; i < cards.length; i++) if (tops.indexOf(cards[i].offsetTop) < 0) tops.push(cards[i].offsetTop);
    if (tops.length <= 2) return 0;
    return tops[2] - 6;
  }
  function setFold(open, animate) {
    var h = twoRows();
    if (!h) {
      fold.classList.remove('is-folded');
      fold.style.height = '';
      foldBtn.hidden = true;
      return;
    }
    foldBtn.hidden = false;
    foldBtn.setAttribute('aria-expanded', String(open));
    foldBtn.querySelector('span').textContent = open ? foldBtn.dataset.less : foldBtn.dataset.more;
    var from = fold.offsetHeight;
    var to = open ? fold.scrollHeight : h;
    fold.classList.add('is-folded');
    fold.style.height = to + 'px';
    if (animate && !calm) {
      fold.animate({ height: [from + 'px', to + 'px'] }, { duration: open ? 620 : 420, easing: open ? EASE : 'cubic-bezier(.65,0,.35,1)' }).onfinish = function () {
        if (open) { fold.classList.remove('is-folded'); fold.style.height = ''; }
      };
      if (open) {
        Array.prototype.forEach.call(fold.querySelectorAll('.card'), function (c) {
          if (c.offsetTop >= h) c.animate({ opacity: [0, 1], transform: ['translateY(12px)', 'none'] }, { duration: 520, delay: (c.offsetTop - h) / 6, easing: EASE, fill: 'backwards' });
        });
      }
    } else if (open) {
      fold.classList.remove('is-folded');
      fold.style.height = '';
    }
  }
  var foldOpen = false;
  if (fold && foldBtn) {
    setFold(false, false);
    fold.classList.add('is-ready');
    foldBtn.addEventListener('click', function () {
      foldOpen = !foldOpen;
      setFold(foldOpen, true);
      if (!foldOpen) document.getElementById('tier').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    });
    addEventListener('resize', function () { if (!foldOpen) setFold(false, false); });
  }

  // ---- segmented controls: one sliding indicator
  function placeInd(seg, animate) {
    var on = seg.querySelector('button[aria-checked="true"]');
    var ind = seg.querySelector('.seg__ind');
    if (!on || !ind) return;
    if (!animate) ind.style.transition = 'none';
    ind.style.width = on.offsetWidth + 'px';
    ind.style.transform = 'translateX(' + (on.offsetLeft - 3) + 'px)';
    ind.style.left = '3px';
    if (!animate) { ind.offsetWidth; ind.style.transition = ''; }
    seg.classList.add('is-live');
  }

  function inPrice(tr) {
    if (state.price === 'all') return true;
    var free = tr.dataset.free === '1';
    var usd = tr.dataset.usd === '' ? null : Number(tr.dataset.usd);
    if (state.price === 'free') return free || usd === 0;
    if (usd === null || free || usd === 0) return false;
    var p = state.price.split('-');
    var lo = Number(p[0]);
    var hi = p[1] === '' ? Infinity : Number(p[1]);
    return usd >= lo && usd < hi;
  }

  // FLIP: rows that stay slide from where they were, rows that arrive rise in. Only rows in view move.
  var wrap = document.getElementById('tblWrap');
  function snapshot() {
    if (calm) return null;
    var view = wrap.getBoundingClientRect();
    var top = Math.max(view.top, 0);
    var bottom = Math.min(view.bottom, innerHeight);
    var m = new Map();
    rows.forEach(function (tr) {
      if (tr.hidden) return;
      var r = tr.getBoundingClientRect();
      if (r.bottom > top - 40 && r.top < bottom + 40) m.set(tr, r.top);
    });
    return { m: m, top: top, bottom: bottom };
  }
  function play(prev) {
    if (!prev) return;
    var k = 0;
    rows.forEach(function (tr) {
      if (tr.hidden || tr.classList.contains('is-more')) return;
      var r = tr.getBoundingClientRect();
      if (!(r.bottom > prev.top && r.top < prev.bottom)) return;
      var was = prev.m.get(tr);
      if (was !== undefined) {
        var dy = was - r.top;
        if (Math.abs(dy) > 1) tr.animate({ transform: ['translateY(' + dy + 'px)', 'none'] }, { duration: 560, easing: EASE });
      } else {
        tr.animate({ opacity: [0, 1], transform: ['translateY(14px)', 'none'] }, { duration: 460, delay: Math.min(k++, 10) * 28, easing: EASE, fill: 'backwards' });
      }
    });
  }
  var countEl = document.getElementById('count');
  var lastShown = null;
  function countTo(n) {
    var tpl = S.shown || '{n} / {t}';
    var set = function (v) { countEl.textContent = tpl.replace('{n}', v).replace('{t}', rows.length); };
    if (calm || lastShown === null || lastShown === n) { set(n); lastShown = n; return; }
    var from = lastShown, t0 = performance.now();
    lastShown = n;
    (function step(t) {
      var p = Math.min(1, (t - t0) / 480);
      var e = 1 - Math.pow(1 - p, 3);
      set(Math.round(from + (n - from) * e));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  var pageBtn = document.getElementById('pageBtn');
  function apply(animate) {
    var prev = animate ? snapshot() : null;
    var shown = 0;
    rows.forEach(function (tr) {
      var ok =
        (state.cat === 'all' || tr.dataset.cat === state.cat) &&
        (state.region === 'all' || tr.dataset.region === state.region) &&
        (state.vendor === 'all' || tr.dataset.vendor === state.vendor) &&
        (state.team || tr.dataset.aud !== 'team') &&
        inPrice(tr);
      tr.hidden = !ok;
      if (ok) shown++;
    });
    var order = rows.slice();
    if (state.sort !== 'default') {
      var dir = state.sort === 'asc' ? 1 : -1;
      order.sort(function (a, b) {
        var x = a.dataset.usd === '' ? null : Number(a.dataset.usd);
        var y = b.dataset.usd === '' ? null : Number(b.dataset.usd);
        if (x === null && y === null) return a.dataset.i - b.dataset.i;
        if (x === null) return 1;
        if (y === null) return -1;
        return (x - y) * dir || a.dataset.i - b.dataset.i;
      });
    } else {
      order.sort(function (a, b) { return a.dataset.i - b.dataset.i; });
    }
    order.forEach(function (tr) { tbody.appendChild(tr); });
    // Phones: a page of rows at a time.
    var n = 0;
    order.forEach(function (tr) {
      if (tr.hidden) return;
      tr.classList.toggle('is-more', n++ >= limit);
    });
    pageBtn.hidden = !(mobile.matches && shown > limit);
    document.querySelectorAll('.pv').forEach(function (el) { el.hidden = el.dataset.cur !== state.cur; });
    document.getElementById('fxnote').hidden = state.cur === 'orig';
    document.getElementById('none').hidden = shown > 0;
    countTo(shown);
    try { localStorage.setItem(KEY, JSON.stringify({ cur: state.cur })); } catch (e) {}
    play(prev);
  }

  form.querySelectorAll('.seg').forEach(function (seg) {
    placeInd(seg, false);
    seg.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
      placeInd(seg, true);
      state[seg.dataset.name] = b.dataset.v;
      limit = PAGE;
      apply(true);
    });
  });
  form.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t.name) return;
    state[t.name] = t.type === 'checkbox' ? t.checked : t.value;
    limit = PAGE;
    apply(t.name !== 'cur');
    if (t.name === 'cur' && !calm) {
      document.querySelectorAll('.pv:not([hidden])').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) el.animate({ opacity: [0, 1], transform: ['translateY(5px)', 'none'] }, { duration: 380, easing: EASE });
      });
    }
  });
  pageBtn.addEventListener('click', function () {
    limit += PAGE;
    apply(false);
  });
  mobile.addEventListener && mobile.addEventListener('change', function () { apply(false); });
  addEventListener('resize', function () { form.querySelectorAll('.seg').forEach(function (s) { placeInd(s, false); }); });
  if (document.fonts) document.fonts.ready.then(function () { form.querySelectorAll('.seg').forEach(function (s) { placeInd(s, false); }); if (fold && !foldOpen) setFold(false, false); });
  form.elements.cur.value = state.cur;
  apply(false);
})();
