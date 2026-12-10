/* ======== from twapp.js ======== */
/* TWstock app shell: builds the floating bottom pill from the dashboard tabs.
   The pill is a view of the existing .dtabs, so clicking it runs the same tab switch. */
(function () {
  var ICONS = {
    dpOverview: '<path d="M3 12l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    dpPre: '<path d="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M19 12h2M17 7l1.4-1.4"/><path d="M7 16a5 5 0 0 1 10 0"/><path d="M3 20h18"/>',
    dpMid: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    dpList: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    dpWatch: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    dpChip: '<path d="M4 18V9M10 18V5M16 18v-7M21 18H3"/><circle cx="19" cy="6" r="2"/>',
    dpInd: '<rect x="3.5" y="3.5" width="7" height="9" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="5" rx="1.5"/><rect x="13.5" y="11.5" width="7" height="9" rx="1.5"/><rect x="3.5" y="15.5" width="7" height="5" rx="1.5"/>',
    dpRev: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4.5h4.5"/><path d="M12 8v4.5l3 1.5"/>',
    dpStock: '<path d="M6 4v4M6 12v8M12 6v10M18 3v5M18 12v9"/>',
    dpAlert: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    dpHold: '<rect x="3.5" y="7" width="17" height="12" rx="2.5"/><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7M3.5 12.5h17"/>',
    dpCal: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    dpEtf: '<circle cx="8" cy="9" r="4.5"/><circle cx="16" cy="15" r="4.5"/><path d="M8 13.5V20M16 4v6.5"/>',
    dpDeriv: '<path d="M3 17l5-6 4 3 6-8 3 3"/><path d="M3 21h18"/>',
    dpNew: '<path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5L12 14.4 7.5 16.8l.9-5L4.8 8.3l5-.7z"/><path d="M5 21h14"/>',
    dpLab: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/>',
  };
  var DEFAULT_ICON = '<circle cx="12" cy="12" r="3"/>';

  /* a phone has room for these four; the other pages are in 更多 */
  var MAIN = ['dpOverview', 'dpList', 'dpHold', 'dpPre'];
  var SHORT = { dpHold: '持股' };   /* a label that would wrap in a fifth of a phone's width */

  function init() {
    var tabs = document.querySelector('.dtabs');
    if (!tabs || document.querySelector('.apppill')) return;
    var all = Array.prototype.slice.call(tabs.querySelectorAll('button[role="tab"]'));
    /* a hidden tab (個股分析) has no button of its own: it lights the tab it belongs under (data-under) */
    var real = all.filter(function (t) { return !TWDom.hidden(t); });
    if (!real.length) return;

    var nav = document.createElement('nav');
    nav.className = 'apppill';
    nav.setAttribute('aria-label', '主要導覽');
    var hl = document.createElement('i');
    hl.className = 'ap-hl';
    nav.appendChild(hl);

    var sheet = document.createElement('div');
    sheet.className = 'apmore';
    sheet.id = 'apmore';
    TWDom.hide(sheet, true);

    function button(parent, cls, icon, label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      TWDom.html(b, '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg><span></span>');
      b.querySelector('span').textContent = label;
      parent.appendChild(b);
      return b;
    }
    function entry(parent, cls, t) {
      var b = button(parent, cls, ICONS[t.dataset.p] || DEFAULT_ICON, SHORT[t.dataset.p] || t.textContent.trim());
      b.dataset.p = t.dataset.p;
      b.addEventListener('click', function () { openMore(false); t.click(); });
      return b;
    }
    var main = MAIN.map(function (p) { return real.find(function (t) { return t.dataset.p === p; }); }).filter(Boolean);
    var rest = real.filter(function (t) { return main.indexOf(t) < 0; });
    var items = main.map(function (t) { return entry(nav, 'ap-item', t); });
    var more = button(nav, 'ap-item', '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', '更多');
    more.setAttribute('aria-expanded', 'false');
    more.setAttribute('aria-controls', sheet.id);
    var others = rest.map(function (t) { return entry(sheet, 'apm-item', t); });
    function openMore(on) {
      TWDom.hide(sheet, !on);
      more.setAttribute('aria-expanded', String(on));
    }
    more.addEventListener('click', function () { openMore(TWDom.hidden(sheet)); });
    document.addEventListener('pointerdown', function (e) { if (!TWDom.hidden(sheet) && !sheet.contains(e.target) && !nav.contains(e.target)) openMore(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !TWDom.hidden(sheet)) { openMore(false); more.focus(); } });
    document.body.appendChild(sheet);
    document.body.appendChild(nav);

    function place() {
      var sel = all.find(function (t) { return t.getAttribute('aria-selected') === 'true'; });
      var key = sel ? (TWDom.hidden(sel) ? sel.dataset.under : sel.dataset.p) : '';
      if (!real.some(function (t) { return t.dataset.p === key; })) key = real[0].dataset.p;
      var target = items.find(function (b) { return b.dataset.p === key; }) || more;
      items.concat(more).forEach(function (b) { b.setAttribute('aria-current', b === target ? 'true' : 'false'); });
      others.forEach(function (b) { b.setAttribute('aria-current', b.dataset.p === key ? 'true' : 'false'); });
      openMore(false);
      hl.style.width = target.offsetWidth + 'px';
      hl.style.transform = 'translateX(' + target.offsetLeft + 'px)';
    }

    var mo = new MutationObserver(place);
    all.forEach(function (t) { mo.observe(t, { attributes: true, attributeFilter: ['aria-selected'] }); });
    window.addEventListener('resize', place);
    place();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

