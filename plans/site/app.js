// Filters, sort and display currency for the plans table. The page works without this script.
(function () {
  var form = document.getElementById('controls');
  var tbody = document.querySelector('#plans tbody');
  if (!form || !tbody) return;
  var rows = Array.prototype.slice.call(tbody.rows);
  var state = { cat: 'all', region: 'all', vendor: 'all', price: 'all', cur: 'orig', sort: 'default', team: false };
  var KEY = 'ai-plans:prefs';
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved.cur) state.cur = saved.cur;
  } catch (e) {}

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

  function apply() {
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
    }
    order.forEach(function (tr) { tbody.appendChild(tr); });
    document.querySelectorAll('.pv').forEach(function (el) { el.hidden = el.dataset.cur !== state.cur; });
    document.getElementById('fxnote').hidden = state.cur === 'orig';
    document.getElementById('none').hidden = shown > 0;
    document.getElementById('count').textContent = window.__S.shown.replace('{n}', shown).replace('{t}', rows.length);
    try { localStorage.setItem(KEY, JSON.stringify({ cur: state.cur })); } catch (e) {}
  }

  form.querySelectorAll('.seg').forEach(function (seg) {
    seg.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
      state[seg.dataset.name] = b.dataset.v;
      apply();
    });
  });
  form.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t.name) return;
    state[t.name] = t.type === 'checkbox' ? t.checked : t.value;
    apply();
  });
  form.elements.cur.value = state.cur;
  apply();
})();
