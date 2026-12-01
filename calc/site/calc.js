// Monthly cost calculator. The same render code runs at build time (static HTML) and in the browser.
// State is kept in the URL hash (#r=…&i=…&c=…&o=…&m=a/b,c/d&cur=USD), so a copied link opens the same comparison.
(function () {
  var DEFAULT_MODELS = ['anthropic/claude-sonnet-5-5', 'openai/gpt-6.2-sol', 'google/gemini-4-neon', 'deepseek/deepseek-v4-pro', 'alibaba/qwen4-max'];
  var MAX = 8, ROW_H = 58, SYM = { USD: '$', CNY: '¥', EUR: '€' };
  var MONO = { anthropic: 1, openai: 1, xai: 1, moonshot: 1, xiaomi: 1, ai21: 1, reka: 1, liquid: 1, inception: 1 };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function money(v, cur, conv) {
    var d = v === 0 ? 0 : v < 0.1 ? 3 : v < 10 ? 2 : v < 100 ? 1 : 0;
    return (conv ? '≈' : '') + SYM[cur] + v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
  }
  function priceIn(m, cur) {
    if (m.c === cur) return { v: m.v, conv: false };
    return m[cur] ? { v: m[cur], conv: true } : null;
  }
  function compute(st, byKey) {
    var rows = st.models.map(function (k) {
      var m = byKey[k];
      var p = m && priceIn(m, st.cur);
      if (!p) return { k: k, m: m, total: null };
      var days = 30 * st.r, inp = p.v[0], cr = p.v[2] == null ? inp : p.v[2];
      var parts = [((st.i - st.c) * inp * days) / 1e6, (st.c * cr * days) / 1e6, (st.o * p.v[1] * days) / 1e6];
      return { k: k, m: m, parts: parts, total: parts[0] + parts[1] + parts[2], conv: p.conv };
    });
    rows.sort(function (a, b) { return (a.total === null) - (b.total === null) || (a.total || 0) - (b.total || 0); });
    return rows;
  }
  function rowHtml(r, top, st, t, lang, root) {
    var fmt = function (v) { return v === null ? t.nil : money(v, st.cur, r.conv); };
    var m = r.m || { n: r.k, p: '', pn: '' };
    var bar = r.parts
      ? '<span class="calc__fill" style="transform:scaleX(' + (r.total / top).toFixed(4) + ')">' + r.parts.map(function (p, j) { return '<i class="p' + j + '" style="flex-grow:' + (r.total ? (p / r.total).toFixed(4) : 0) + '"></i>'; }).join('') + '</span>'
      : '';
    return '<div class="calc__name"><img class="logo' + (MONO[m.p] ? ' logo--mono' : '') + '" src="' + root + 'prices/icons/' + esc(m.p) + '.svg" alt="" width="18" height="18" onerror="this.style.visibility=\'hidden\'"><span><b>' + esc(m.n) + '</b><small>' + esc(lang === 'zh' && m.pz ? m.pz : m.pn) + '</small></span></div>' +
      '<div class="calc__bar" aria-hidden="true">' + bar + '</div>' +
      '<div class="calc__v"><b>' + fmt(r.total) + '</b><small>' + (r.total === null ? '' : fmt(r.total / 30) + ' ' + esc(t.perDay)) + '</small></div>' +
      '<button type="button" class="calc__x" data-rm="' + esc(r.k) + '" aria-label="' + esc(t.remove + ' ' + m.n) + '"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>';
  }
  function listHtml(st, data, t, lang, root) {
    var byKey = {};
    data.models.forEach(function (m) { byKey[m.k] = m; });
    var rows = compute(st, byKey);
    var top = Math.max.apply(null, rows.map(function (r) { return r.total || 0; }).concat([1e-9]));
    return rows.map(function (r, i) { return '<li class="calc__row" data-k="' + esc(r.k) + '" style="transform:translateY(' + i * ROW_H + 'px)">' + rowHtml(r, top, st, t, lang, root) + '</li>'; }).join('');
  }
  function defaults(lang, data) {
    var have = {};
    data.models.forEach(function (m) { have[m.k] = 1; });
    return { r: 1000, i: 2000, c: 0, o: 500, cur: lang === 'zh' ? 'CNY' : 'USD', models: DEFAULT_MODELS.filter(function (k) { return have[k]; }) };
  }
  var core = { listHtml: listHtml, defaults: defaults, ROW_H: ROW_H };

  if (typeof document === 'undefined') {
    globalThis.__calcCore = core;
    return;
  }

  var B = JSON.parse(document.getElementById('boot').textContent), data = B.data, t = B.t, lang = B.lang;
  var root = lang === 'zh' ? '../../' : '../';
  var byKey = {};
  data.models.forEach(function (m) { byKey[m.k] = m; });
  var st = defaults(lang, data);
  var list = document.getElementById('list'), add = document.getElementById('add'), dl = document.getElementById('calc-models');
  var F = { r: document.getElementById('f-r'), i: document.getElementById('f-i'), c: document.getElementById('f-c'), o: document.getElementById('f-o') };
  var label = function (m) { return (lang === 'zh' && m.pz ? m.pz : m.pn) + ' · ' + m.n; };

  function fromHash() {
    var h = location.hash.replace(/^#(cost\??)?/, '');
    if (!h) return;
    var q = new URLSearchParams(h);
    ['r', 'i', 'c', 'o'].forEach(function (k) {
      var v = Number(q.get(k));
      if (q.has(k) && isFinite(v) && v >= 0) st[k] = Math.round(v);
    });
    st.c = Math.min(st.c, st.i);
    var ms = (q.get('m') || '').split(',').filter(function (k) { return byKey[k]; }).slice(0, MAX);
    if (ms.length) st.models = ms;
    if (q.get('cur') === 'USD' || q.get('cur') === 'CNY') st.cur = q.get('cur');
  }
  function hash() {
    return '#r=' + st.r + '&i=' + st.i + '&c=' + st.c + '&o=' + st.o + '&m=' + st.models.join(',') + '&cur=' + st.cur;
  }

  // Rows are keyed: existing rows keep their element and slide to the new place; bars ease to the new length.
  function render() {
    var tmp = document.createElement('ol');
    tmp.innerHTML = listHtml(st, data, t, lang, root);
    var old = {};
    [].forEach.call(list.children, function (li) { old[li.getAttribute('data-k')] = li; });
    var next = [].map.call(tmp.children, function (n) {
      var li = old[n.getAttribute('data-k')];
      if (!li) {
        n.style.opacity = '0';
        requestAnimationFrame(function () { n.style.opacity = ''; });
        return n;
      }
      delete old[n.getAttribute('data-k')];
      li.style.transform = n.style.transform;
      var fill = li.querySelector('.calc__fill'), nf = n.querySelector('.calc__fill');
      li.querySelector('.calc__v').innerHTML = n.querySelector('.calc__v').innerHTML;
      if (fill && nf) {
        fill.style.transform = nf.style.transform;
        [].forEach.call(nf.children, function (c, j) { fill.children[j].style.flexGrow = c.style.flexGrow; });
      } else li.querySelector('.calc__bar').innerHTML = n.querySelector('.calc__bar').innerHTML;
      return li;
    });
    Object.keys(old).forEach(function (k) { old[k].remove(); });
    next.forEach(function (li) { list.appendChild(li); });
    list.style.height = st.models.length * ROW_H + 'px';
    dl.innerHTML = data.models.filter(function (m) { return st.models.indexOf(m.k) < 0; }).map(function (m) { return '<option value="' + esc(label(m)) + '">'; }).join('');
    add.parentElement.hidden = st.models.length >= MAX;
    [].forEach.call(document.querySelectorAll('[data-cur]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cur') === st.cur); });
    F.c.max = st.i;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search + hash());
  }

  fromHash();
  Object.keys(F).forEach(function (k) { F[k].value = st[k]; });
  list.innerHTML = '';
  render();

  Object.keys(F).forEach(function (k) {
    F[k].addEventListener('input', function () {
      var v = Math.max(0, Math.round(Number(F[k].value) || 0));
      st[k] = v;
      if (k === 'i' && st.c > v) { st.c = v; F.c.value = v; }
      if (k === 'c' && v > st.i) { st.c = st.i; F.c.value = st.i; }
      render();
    });
  });
  [].forEach.call(document.querySelectorAll('[data-cur]'), function (b) {
    b.addEventListener('click', function () { st.cur = b.getAttribute('data-cur'); render(); });
  });
  list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rm]');
    if (!b) return;
    st.models = st.models.filter(function (k) { return k !== b.getAttribute('data-rm'); });
    render();
  });
  function tryAdd() {
    var v = add.value.trim();
    var m = data.models.find(function (x) { return label(x) === v || x.k === v || x.k.split('/')[1] === v; });
    if (!m || st.models.indexOf(m.k) >= 0 || st.models.length >= MAX) return;
    st.models.push(m.k);
    add.value = '';
    render();
  }
  add.addEventListener('input', tryAdd);
  add.addEventListener('keydown', function (e) { if (e.key === 'Enter') tryAdd(); });
  var timer = 0, shareBtn = document.getElementById('share');
  shareBtn.addEventListener('click', function () {
    var url = location.origin + location.pathname + location.search + hash();
    history.replaceState(null, '', url);
    var done = function () {
      shareBtn.querySelector('span').textContent = t.copied;
      clearTimeout(timer);
      timer = setTimeout(function () { shareBtn.querySelector('span').textContent = t.share; }, 1600);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () {});
  });
})();
