/* Loop control kit, behaviour half (styles: kit.css; rules: docs/DESIGN.md). Runs on every page, before the page's own
 * scripts finish, and only enhances markup that is already there: without it every control still works.
 *
 * Adapted in part from UI Moments originals (https://github.com/guanmo-ai/ui-moments, gallery/originals, commit a82d469):
 * the knob squash of Ink Switch, the Copy Button state, the digit roll of Like Burst / Odometer Stepper.
 * Copyright (c) 2026 guanmo-ai, MIT licence: see scripts/ui/LICENSE-ui-moments.txt.
 * The thumb's two edges and the menu's gliding highlight follow React Bits RubberSegment / GlideSelect in behaviour only;
 * no React Bits code is copied.
 *
 * window.LoopUI: roll(el, text) · copied(button) · shake(el) · refresh(). __TOKENS__ is replaced at build time. */
(function () {
  if (window.LoopUI) return;
  var T = __TOKENS__;
  var doc = document;
  var RM = matchMedia('(prefers-reduced-motion: reduce)');
  var calm = function () { return RM.matches || !Element.prototype.animate; };
  var ON = '[aria-pressed="true"],[aria-checked="true"],[aria-selected="true"]';
  var zh = (doc.documentElement.lang || '').indexOf('zh') === 0;

  /* ---------- press ---------- */
  var PRESS = '.btn,.more-btn,button.b,.k-copy,.copy,.cp,.calc__share,.k-sel__btn,.chip,.seg button,.chips button,.aa-side button,.aa-tick__x,.pc__btn,.board__row,[data-k-press]';
  doc.addEventListener('pointerdown', function (e) {
    if (e.button || calm()) return;
    var el = e.target.closest && e.target.closest(PRESS);
    if (!el || el.disabled) return;
    if (el.__kp) el.__kp.cancel();
    el.__kp = el.animate([{ scale: '1' }, { scale: String(T.press) }], { duration: T.d.press, easing: T.e.out, fill: 'forwards' });
    var up = function () {
      removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true);
      var held = el.__kp;
      el.__kp = el.animate([{ scale: String(T.press) }, { scale: '1' }], { duration: T.d.slow, easing: T.e.spring });
      if (held) held.cancel();
    };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  }, true);

  /* ---------- thumb: segmented controls, tabs, filter rows ---------- */
  function thumb(c) {
    if (c.__kt || !c.querySelector('button')) return;
    c.__kt = 1;
    // Attributes, not classes: a React root may rewrite className on re-render, never an attribute it did not set.
    c.setAttribute('data-kt', c.classList.contains('tabs') ? 'line' : c.matches('.chips[role=tablist]') ? 'ink' : 'seg');
    var place = function (animate) {
      var s = null;
      for (var i = 0; i < c.children.length; i++) if (c.children[i].matches(ON)) { s = c.children[i]; break; }
      if (!s || !s.offsetWidth) { c.style.setProperty('--k-o', '0'); return; }
      var l = s.offsetLeft, r = l + s.offsetWidth;
      var still = !animate || calm() || c.__l == null;
      c.dataset.kDir = c.__l == null || l + r >= c.__l + c.__r ? 'r' : 'l';
      if (still) c.removeAttribute('data-k-live');
      c.style.setProperty('--k-l', l + 'px');
      c.style.setProperty('--k-rr', (c.clientWidth - r) + 'px');
      c.style.setProperty('--k-t', s.offsetTop + 'px');
      c.style.setProperty('--k-h', s.offsetHeight + 'px');
      c.style.setProperty('--k-o', '1');
      c.__l = l; c.__r = r;
      if (still) { void c.offsetWidth; c.setAttribute('data-k-live', ''); }
    };
    place(false);
    new MutationObserver(function () { place(true); }).observe(c, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-checked', 'aria-selected'] });
    if (window.ResizeObserver) new ResizeObserver(function () { place(false); }).observe(c);
    if (doc.fonts) doc.fonts.ready.then(function () { place(false); });
  }

  /* ---------- ink toggles remember where they were pressed ---------- */
  doc.addEventListener('pointerdown', function (e) {
    var c = e.target.closest && e.target.closest('.chip[aria-pressed],[data-k-ink]');
    if (!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty('--k-x', e.clientX - r.left + 'px');
    c.style.setProperty('--k-y', e.clientY - r.top + 'px');
  }, true);
  doc.addEventListener('keydown', function (e) {
    var c = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.chip[aria-pressed],[data-k-ink]');
    if (c) { c.style.removeProperty('--k-x'); c.style.removeProperty('--k-y'); }
  }, true);

  /* ---------- switches ---------- */
  function sw(input) {
    if (input.__ks) return;
    input.__ks = 1;
    input.classList.add('k-sw-in');
    input.setAttribute('role', 'switch');
    var s = doc.createElement('span');
    s.className = 'k-sw';
    s.setAttribute('aria-hidden', 'true');
    s.appendChild(doc.createElement('i'));
    input.insertAdjacentElement('afterend', s);
    input.addEventListener('change', function () {
      if (calm()) return;
      s.firstChild.animate([{ scale: '1 1' }, { scale: '1.3 .84', offset: 0.32 }, { scale: '.94 1.06', offset: 0.68 }, { scale: '1 1' }], { duration: T.d.ink, easing: 'cubic-bezier(.3,.7,.4,1)' });
    });
  }
  // A checkbox or radio that changes pops a little as its ink lands.
  doc.addEventListener('change', function (e) {
    var i = e.target;
    if (calm() || !i.matches || !i.matches('input[type=checkbox]:not(.k-sw-in),input[type=radio]')) return;
    i.animate([{ scale: '.8' }, { scale: '1' }], { duration: T.d.slow, easing: T.e.spring });
  }, true);

  /* ---------- copy ---------- */
  var live = null;
  function say(text) {
    if (!live) { live = doc.createElement('span'); live.className = 'k-sr'; live.setAttribute('aria-live', 'polite'); doc.body.appendChild(live); }
    live.textContent = ''; setTimeout(function () { live.textContent = text; }, 30);
  }
  function copied(b) {
    b.setAttribute('data-done', '');
    var l = b.querySelector('.k-swap > :last-child');
    say(l ? l.textContent : zh ? '已复制' : 'Copied');
    clearTimeout(b.__kc);
    b.__kc = setTimeout(function () { b.removeAttribute('data-done'); }, T.d.done);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      var t = doc.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
      doc.body.appendChild(t); t.select();
      try { doc.execCommand('copy') ? ok() : no(); } catch (err) { no(err); } t.remove();
    });
  }
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-k-copy],[data-k-copy-from]');
    if (!b) return;
    var text = b.getAttribute('data-k-copy');
    var from = b.getAttribute('data-k-copy-from');
    if (from) {
      var src = from === 'prev' ? b.previousElementSibling : from === 'code' ? b.parentElement.querySelector('pre,code') : doc.querySelector(from);
      text = src ? src.textContent : '';
    }
    if (text == null) return;
    copyText(text).then(function () { copied(b); }, function () { shake(b); });
  });

  /* ---------- rolling digits ---------- */
  function numOf(s) { var m = /-?[0-9][0-9,]*(\.[0-9]+)?/.exec(s || ''); return m ? Number(m[0].replace(/,/g, '')) : NaN; }
  function roll(el, text) {
    text = String(text);
    var old = el.__kv;
    el.__kv = text;
    if (old == null || old === text || calm()) { el.textContent = text; return; }
    var up = !(numOf(text) < numOf(old));
    // Characters line up from the right, like digits on a counter: 170 → 98 rolls only the changed places.
    var shift = text.length - old.length;
    var units = text.split('').map(function (c, i) { var j = i - shift; return [j >= 0 ? old[j] : '', c]; });
    // A number that lost places (126 → 80): the dropped leading characters roll out of cells that then close.
    for (var k = -shift - 1; k >= 0; k--) units.unshift([old[k], '']);
    var sr = doc.createElement('span'); sr.className = 'k-sr'; sr.textContent = text;
    var vis = doc.createElement('span'); vis.className = 'k-roll'; vis.setAttribute('aria-hidden', 'true');
    var n = units.length;
    units.forEach(function (u, i) {
      var cell = doc.createElement('span'); cell.className = 'k-cell';
      var nb = doc.createElement('span'); nb.textContent = u[1]; cell.appendChild(nb);
      if (!u[1]) cell.__gone = 1;
      vis.appendChild(cell);
      if (u[0] === u[1]) return;
      var ob = doc.createElement('span'); ob.textContent = u[0] || ' '; cell.appendChild(ob);
      var o = { duration: T.d.roll, delay: (n - 1 - i) * 18, easing: T.e.settle };
      nb.animate([{ transform: 'translateY(' + (up ? 100 : -100) + '%)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], Object.assign({ fill: 'backwards' }, o));
      ob.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(' + (up ? -100 : 100) + '%)', opacity: 0 }], Object.assign({ fill: 'forwards' }, o)).onfinish = function () { if (cell.__gone) cell.remove(); else ob.remove(); };
    });
    el.textContent = '';
    el.appendChild(sr); el.appendChild(vis);
  }

  function shake(el) {
    if (calm()) return;
    el.classList.remove('k-shake'); void el.offsetWidth; el.classList.add('k-shake');
    setTimeout(function () { el.classList.remove('k-shake'); }, T.d.slow);
  }

  /* ---------- glide select ---------- */
  var CHEV = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  var gid = 0;
  var sels = [];
  function nameOf(sel) {
    if (sel.getAttribute('aria-label')) return sel.getAttribute('aria-label');
    var lab = sel.labels && sel.labels[0];
    if (!lab) return '';
    var t = '';
    lab.childNodes.forEach(function (n) { if (n.nodeType === 3) t += n.nodeValue; else if (n.nodeType === 1 && n !== sel && !n.contains(sel) && !n.classList.contains('k-sel__btn')) t += n.textContent; });
    return t.trim();
  }
  function glideSelect(sel) {
    if (sel.__kg || sel.multiple || sel.size > 1 || !fine.matches) return;
    sel.__kg = 1;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'k-sel__btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="k-sel__v"></span>' + CHEV;
    var w = sel.getBoundingClientRect().width;
    if (w > 60) btn.style.minWidth = Math.round(w) + 'px';
    sel.setAttribute('data-k-native', '');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    sel.insertAdjacentElement('afterend', btn);
    var name = nameOf(sel);
    var sync = function () {
      var o = sel.options[sel.selectedIndex];
      var v = o ? o.text : '';
      btn.firstChild.textContent = v;
      btn.setAttribute('aria-label', name ? name + ': ' + v : v);
    };
    sel.__ksync = sync;
    sync();
    sels.push(sel);
    sel.addEventListener('change', sync);
    ['value', 'selectedIndex'].forEach(function (p) {
      var d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, p);
      Object.defineProperty(sel, p, { configurable: true, get: function () { return d.get.call(this); }, set: function (v) { d.set.call(this, v); sync(); } });
    });
    btn.addEventListener('click', function () { if (btn.getAttribute('aria-expanded') === 'true') close(); else open(sel, btn); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(sel, btn); }
    });
  }
  // A label around an enhanced select sends its clicks to the button, not to the hidden select.
  doc.addEventListener('click', function (e) {
    var lab = e.target.closest && e.target.closest('label');
    var sel = lab && lab.querySelector('[data-k-native]');
    if (sel && !e.target.closest('.k-sel__btn')) { e.preventDefault(); var b = sel.nextElementSibling; if (b) b.focus(); }
    requestAnimationFrame(function () { sels.forEach(function (s) { if (s.isConnected) s.__ksync(); }); });
  });

  var menu = null;
  function close(keepFocus) {
    if (!menu) return;
    var m = menu, btn = m.__btn;
    menu = null;
    btn.setAttribute('aria-expanded', 'false');
    removeEventListener('pointerdown', outside, true);
    removeEventListener('resize', closeNow); removeEventListener('scroll', onScroll, true);
    if (keepFocus) btn.focus();
    if (calm()) { m.remove(); return; }
    m.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.98)' }], { duration: 120, easing: T.e.exit, fill: 'forwards' }).onfinish = function () { m.remove(); };
  }
  function closeNow() { close(false); }
  // The page may scroll while a menu is open (smooth scrolling, a sticky bar settling): the menu follows its button
  // and closes only once the button has left the screen.
  function onScroll(e) {
    if (!menu || menu.contains(e.target)) return;
    var b = menu.__btn.getBoundingClientRect();
    if (b.bottom < 0 || b.top > innerHeight) { close(false); return; }
    place(menu, b);
  }
  function place(m, b) {
    var h = m.offsetHeight, below = innerHeight - b.bottom - 8, up = below < Math.min(h, 220) && b.top > below;
    m.style.left = Math.max(8, Math.min(b.left, innerWidth - m.offsetWidth - 8)) + 'px';
    m.style.top = m.style.bottom = '';
    if (up) { m.style.bottom = innerHeight - b.top + 6 + 'px'; m.style.transformOrigin = 'left bottom'; } else { m.style.top = b.bottom + 6 + 'px'; m.style.transformOrigin = 'left top'; }
    return up;
  }
  function outside(e) { if (menu && !menu.contains(e.target) && e.target !== menu.__btn && !menu.__btn.contains(e.target)) close(false); }
  function glide(m, row) {
    if (!row) { m.style.setProperty('--k-ho', '0'); return; }
    m.style.setProperty('--k-hy', row.offsetTop + 'px');
    m.style.setProperty('--k-hh', row.offsetHeight + 'px');
    m.style.setProperty('--k-ho', '1');
  }
  function open(sel, btn) {
    close(false);
    var m = doc.createElement('div');
    m.className = 'k-menu';
    m.id = 'k-menu-' + ++gid;
    m.setAttribute('role', 'listbox');
    m.setAttribute('aria-label', nameOf(sel) || '');
    m.tabIndex = -1;
    m.__btn = btn;
    var rows = [];
    var add = function (o, parent) {
      var r = doc.createElement('div');
      r.setAttribute('role', 'option');
      r.id = m.id + '-' + rows.length;
      r.textContent = o.text;
      r.__i = o.index;
      r.setAttribute('aria-selected', String(o.index === sel.selectedIndex));
      if (o.disabled) r.setAttribute('aria-disabled', 'true');
      parent.appendChild(r);
      rows.push(r);
    };
    Array.prototype.forEach.call(sel.children, function (c) {
      if (c.tagName === 'OPTGROUP') {
        var g = doc.createElement('div'); g.className = 'k-menu__g'; g.setAttribute('role', 'presentation'); g.textContent = c.label; m.appendChild(g);
        Array.prototype.forEach.call(c.children, function (o) { add(o, m); });
      } else if (c.tagName === 'OPTION') add(c, m);
    });
    doc.body.appendChild(m);
    var b = btn.getBoundingClientRect();
    m.style.minWidth = Math.max(b.width, 160) + 'px';
    var up = place(m, b);
    menu = m;
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-controls', m.id);
    var cur = Math.max(0, rows.findIndex(function (r) { return r.__i === sel.selectedIndex; }));
    var go = function (i) {
      cur = i;
      rows.forEach(function (r, k) { r.classList.toggle('is-active', k === i); });
      m.setAttribute('aria-activedescendant', rows[i].id);
      glide(m, rows[i]);
      var top = rows[i].offsetTop, bot = top + rows[i].offsetHeight;
      if (top < m.scrollTop + 6) m.scrollTop = top - 6; else if (bot > m.scrollTop + m.clientHeight - 6) m.scrollTop = bot - m.clientHeight + 6;
    };
    var step = function (from, d) { for (var i = from + d; i >= 0 && i < rows.length; i += d) if (!rows[i].hasAttribute('aria-disabled')) return i; return from; };
    var choose = function (i) {
      var r = rows[i];
      if (!r || r.hasAttribute('aria-disabled')) return;
      if (r.__i !== sel.selectedIndex) {
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex').set.call(sel, r.__i);
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        sel.__ksync();
      }
      close(true);
    };
    m.style.setProperty('--k-ho', '0');
    void m.offsetWidth;
    go(cur);
    m.focus({ preventScroll: true });
    var typed = '', typedAt = 0;
    m.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowDown') go(step(cur, 1));
      else if (k === 'ArrowUp') go(step(cur, -1));
      else if (k === 'Home') go(step(-1, 1));
      else if (k === 'End') go(step(rows.length, -1));
      else if (k === 'PageDown') go(Math.min(rows.length - 1, cur + 8));
      else if (k === 'PageUp') go(Math.max(0, cur - 8));
      else if (k === 'Enter' || k === ' ') choose(cur);
      else if (k === 'Escape') close(true);
      else if (k === 'Tab') { close(false); return; }
      else if (k.length === 1) {
        var now = Date.now(); typed = now - typedAt > 700 ? k.toLowerCase() : typed + k.toLowerCase(); typedAt = now;
        for (var j = 1; j <= rows.length; j++) { var q = (cur + j) % rows.length; if (rows[q].textContent.toLowerCase().indexOf(typed) === 0) { go(q); break; } }
      } else return;
      e.preventDefault();
    });
    m.addEventListener('pointermove', function (e) { var r = e.target.closest('[role=option]'); if (r && rows.indexOf(r) !== cur && !r.hasAttribute('aria-disabled')) go(rows.indexOf(r)); });
    m.addEventListener('click', function (e) { var r = e.target.closest('[role=option]'); if (r) choose(rows.indexOf(r)); });
    addEventListener('pointerdown', outside, true);
    addEventListener('resize', closeNow);
    addEventListener('scroll', onScroll, true);
    if (!calm()) m.animate([{ opacity: 0, transform: 'translateY(' + (up ? 4 : -4) + 'px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: T.d.menu, easing: T.e.out });
  }

  /* ---------- the bar's "More" menu: same opening, same gliding highlight ---------- */
  function moreMenu(d) {
    if (d.__km) return;
    d.__km = 1;
    var m = d.querySelector('.aa-more__menu');
    if (!m) return;
    d.addEventListener('toggle', function () {
      if (d.open && !calm()) m.animate([{ opacity: 0, transform: 'translateY(-4px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: T.d.menu, easing: T.e.out });
      m.style.setProperty('--k-ho', '0');
    });
    m.addEventListener('pointerover', function (e) { var a = e.target.closest('a'); if (a) glide(m, a); });
    m.addEventListener('pointerleave', function () { glide(m, null); });
    m.addEventListener('focusin', function (e) { glide(m, e.target.closest('a')); });
  }

  /* ---------- wiring ---------- */
  // A server-rendered React root carries data-k-hydrate until it has hydrated: nothing is added inside it before then.
  function each(root, sel, fn) {
    root.querySelectorAll(sel).forEach(function (el) { if (!el.closest('[data-k-hydrate]')) fn(el); });
  }
  function refresh(root) {
    root = root || doc;
    each(root, '.seg,.tabs,.chips[role=tablist],[data-k-thumb]', thumb);
    each(root, 'label.chk-ctl input[type=checkbox],label.tog input[type=checkbox],input[type=checkbox][data-k-switch]', sw);
    each(root, 'select', glideSelect);
    each(root, 'details.aa-more', moreMenu);
  }
  var pending = 0;
  function boot() {
    refresh();
    new MutationObserver(function (recs) {
      if (pending) return;
      for (var i = 0; i < recs.length; i++) if (recs[i].addedNodes.length) { pending = requestAnimationFrame(function () { pending = 0; refresh(); }); return; }
    }).observe(doc.body, { childList: true, subtree: true });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();

  window.LoopUI = { roll: roll, copied: copied, shake: shake, refresh: refresh, copyText: copyText };
})();
