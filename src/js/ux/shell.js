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
    var real = all.filter(function (t) { return !t.hidden; });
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
    sheet.hidden = true;

    function button(parent, cls, icon, label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg><span></span>';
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
      sheet.hidden = !on;
      more.setAttribute('aria-expanded', String(on));
    }
    more.addEventListener('click', function () { openMore(sheet.hidden); });
    document.addEventListener('pointerdown', function (e) { if (!sheet.hidden && !sheet.contains(e.target) && !nav.contains(e.target)) openMore(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) { openMore(false); more.focus(); } });
    document.body.appendChild(sheet);
    document.body.appendChild(nav);

    function place() {
      var sel = all.find(function (t) { return t.getAttribute('aria-selected') === 'true'; });
      var key = sel ? (sel.hidden ? sel.dataset.under : sel.dataset.p) : '';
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

/* ======== from twui.js ======== */
/* TWstock UI v3 widgets: sidebar and top bar, market clock, mini watchlist, market mood for the aurora,
   counting numbers with a colour flash, card tilt with a moving sheen, and loading skeletons.
   Reads the dashboard through window.TWDash.api (twmain.js) and never changes its data. */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  const root = document.documentElement;
  const ICONS = {
    dpOverview: '<path d="M3 13h4l3-8 4 14 3-6h4"/>',
    dpPre: '<path d="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M19 12h2M17 7l1.4-1.4"/><path d="M7 16a5 5 0 0 1 10 0"/><path d="M3 20h18"/>',
    dpMid: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    dpList: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    dpAlert: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    dpHold: '<rect x="3.5" y="7" width="17" height="12" rx="2.5"/><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7M3.5 12.5h17"/>',
    dpCal: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    dpEtf: '<circle cx="8" cy="9" r="4.5"/><circle cx="16" cy="15" r="4.5"/><path d="M8 13.5V20M16 4v6.5"/>',
    dpDeriv: '<path d="M3 17l5-6 4 3 6-8 3 3"/><path d="M3 21h18"/>',
    dpNew: '<path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5L12 14.4 7.5 16.8l.9-5L4.8 8.3l5-.7z"/><path d="M5 21h14"/>',
    dpWatch: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    dpGlobe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5s1.2-6.1 3.8-8.5z"/>',
    dpChip: '<path d="M4 18V9M10 18V5M16 18v-7M21 18H3"/><circle cx="19" cy="6" r="2"/>',
    dpInd: '<rect x="3.5" y="3.5" width="7" height="9" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="5" rx="1.5"/><rect x="13.5" y="11.5" width="7" height="9" rx="1.5"/><rect x="3.5" y="15.5" width="7" height="5" rx="1.5"/>',
    dpRev: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4.5h4.5"/><path d="M12 8v4.5l3 1.5"/>',
    dpStock: '<path d="M6 4v4M6 12v8M12 6v10M18 3v5M18 12v9"/><rect x="4.5" y="8" width="3" height="4" rx=".6"/><rect x="16.5" y="8" width="3" height="4" rx=".6"/>',
  };
  let A = null;

  /* ---------- session and clock (Taipei) ---------- */
  function taipei() {
    const t = new Date(Date.now() + 8 * 3600e3);
    return { wd: t.getUTCDay(), m: t.getUTCHours() * 60 + t.getUTCMinutes(), hms: t.toISOString().slice(11, 19), md: (t.getUTCMonth() + 1) + "/" + t.getUTCDate() };
  }
  function session() {
    const t = taipei(), wk = t.wd >= 1 && t.wd <= 5;
    const day = A && A.rtDay ? A.rtDay() : "", today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
    const tt = window.TWSet ? window.TWSet.twTrading : () => true, tradeToday = tt(window.TWSet ? window.TWSet.twDay(0) : ""), tradeYest = tt(window.TWSet ? window.TWSet.twDay(-1) : "");
    if (wk && tradeToday && t.m >= 540 && t.m <= 810 && (!day || day === today)) return ["day", "台股盤中"];   /* quotes dated earlier than today: an exchange holiday */
    if (wk && tradeToday && t.m >= 525 && t.m < 540) return ["pre", "試撮中"];
    if ((wk && tradeToday && t.m >= 900) || (t.wd >= 2 && t.wd <= 6 && tradeYest && t.m < 300)) return ["night", "期貨夜盤"];
    return ["closed", "休市"];
  }

  /* TAIFEX index futures: day session 08:45-13:45 (Mon-Fri), night session 15:00-05:00 (Mon evening to Sat morning) */
  function futSess() {
    const t = taipei(), wk = t.wd >= 1 && t.wd <= 5, S = window.TWSet, tradeToday = !S || S.twTrading(S.twDay(0)), tradeYest = !S || S.twTrading(S.twDay(-1));
    if (wk && tradeToday && t.m >= 525 && t.m < 825) return ["day", "日盤"];
    if ((wk && tradeToday && t.m >= 900) || (t.wd >= 2 && t.wd <= 6 && tradeYest && t.m < 300)) return ["night", "夜盤"];
    return ["closed", "休市"];
  }

  /* ---------- shell ---------- */
  function buildShell() {
    const allTabs = $$('.dtabs button[role="tab"]'), tabs = allTabs.filter(t => !t.hidden); if (!tabs.length || $(".side")) return;
    /* sidebar */
    const side = document.createElement("aside");
    /* the top tab bar (phones and tablets) gets the same icons as the sidebar */
    allTabs.forEach(t => { if (!$("svg", t) && ICONS[t.dataset.p]) t.insertAdjacentHTML("afterbegin", `<svg class="tabic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[t.dataset.p]}</svg>`); });
    window.dispatchEvent(new Event("resize"));
    side.className = "side"; side.setAttribute("aria-label", "側欄");
    side.innerHTML = `<div class="sb-clock"><div class="s"><span class="statuschip" data-s="closed"><i></i><span class="ss">—</span></span></div><div class="trow"><div class="t">--:--:--</div><span class="sd"></span></div>
        <div class="sb-prog" hidden><div class="bar"><i></i></div><span></span></div>
        <div class="sb-ix" data-k="t00"><span>加權</span><b>—</b></div><div class="sb-ix" data-k="fut"><span>台指期</span><b>—</b></div></div>
      <nav aria-label="主要導覽"><i class="sb-hl"></i>${tabs.map(t => `<button type="button" data-p="${t.dataset.p}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[t.dataset.p] || '<circle cx="12" cy="12" r="3"/>'}</svg>${t.textContent.trim()}</button>`).join("")}</nav>`;
    document.body.appendChild(side);
    side.addEventListener("click", e => {
      const b = e.target.closest("nav button"); if (b) { const t = tabs.find(x => x.dataset.p === b.dataset.p); t && t.click(); return; }
      const r = e.target.closest(".sb-row"); if (r && A) A.openStock(r.dataset.code);
    });
    const place = () => {
      const sel = allTabs.find(t => t.getAttribute("aria-selected") === "true"), key = sel ? (sel.hidden ? sel.dataset.under : sel.dataset.p) : "";
      const i = Math.max(0, tabs.findIndex(t => t.dataset.p === key));
      $$("nav button", side).forEach((b, k) => b.setAttribute("aria-current", String(k === i)));
      const hl = $(".sb-hl", side), btn = $$("nav button", side)[i]; if (btn) hl.style.transform = `translateY(${btn.offsetTop}px)`;
      const tt = $(".topbar .tb-title h2"); if (tt) tt.textContent = (sel && sel.hidden ? sel : tabs[i]).textContent.trim();
    };
    new MutationObserver(place).observe($(".dtabs"), { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });

    /* top bar: page title, market status, appearance */
    const main = $(".app main"), bar = document.createElement("div");
    bar.className = "topbar";
    bar.innerHTML = `<div class="tb-brand" translate="no">TWstock</div><div class="tb-title"><h2>總覽</h2></div>
      <span class="statuschip tbchip" data-s="closed"><i></i><span class="ss">—</span></span><div class="tb-right"></div>`;
    main.insertBefore(bar, main.firstChild);
    /* phones and tablets have no sidebar: the clock and the two quotes sit in a second row of the (sticky) top bar */
    const mc = document.createElement("div");
    mc.className = "mclock";
    mc.innerHTML = `<div class="mc-t"><b class="t">--:--:--</b><span class="sd"></span></div>
      <div class="sb-ix" data-k="t00"><span>加權</span><b>—</b></div><div class="sb-ix" data-k="fut"><span>台指期</span><b>—</b></div>
      <div class="sb-prog" hidden><div class="bar"><i></i></div><span></span></div>`;
    bar.appendChild(mc);
    let sf = 0;
    const onScroll = () => { if (sf) return; sf = requestAnimationFrame(() => {
      sf = 0;
      bar.classList.toggle("scrolled", scrollY > 24);
    }); };
    addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll); onScroll();
    const right = $(".tb-right", bar);
    /* search and 設定 (light / dark is inside 設定) */
    /* the command palette (twmain.js) also opens with Ctrl+K */
    const sb = document.createElement("button");
    sb.type = "button"; sb.className = "tbsearch"; sb.setAttribute("aria-label", "搜尋 Ctrl K：股票或頁面");
    sb.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>搜尋</span><kbd>Ctrl K</kbd>`;
    sb.addEventListener("click", () => document.dispatchEvent(new Event("twdash:palette")));
    right.appendChild(sb);
    const gb = document.createElement("button"); gb.type = "button"; gb.className = "thbtn tbset"; gb.setAttribute("aria-label", "設定"); gb.title = "設定";
    gb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
    gb.addEventListener("click", () => { gb.animate([{ transform: "rotate(0)" }, { transform: "rotate(90deg)" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" }); document.dispatchEvent(new Event("twdash:settings")); });
    right.appendChild(gb);
    requestAnimationFrame(place);
    addEventListener("resize", place);
  }
  function tickClock() {
    const t = taipei(), [s, label] = session(), [fk0, fl] = futSess(), S = window.TWSet, fk = S && S.live("fut", 90000, true) === false ? "closed" : fk0;
    const us = !!(S && S.live("us", 6 * 60000, S.usOpen())), usf = !!(S && S.live("usf", 6 * 60000, S.usFutOpen()));
    /* four fixed places: 台股 (top left), 台指期 (top right), 美股 (bottom left), 美股期貨 (bottom right). A place shows only while its market trades;
       when none of the four does, 休市 takes the top left. The places stay reserved (hidden, not removed) so nothing moves. */
    const ux = !us && S && S.usExt ? S.usExt() : "", twOpen = s === "day" || s === "pre", futOpen = !!fk && fk !== "closed", none = !twOpen && !futOpen && !us && !ux && !usf;
    const slot = (base, cls, text, on, st) => { let c = base.parentNode.querySelector(":scope > ." + cls); if (!c) { c = document.createElement("span"); c.className = "statuschip " + cls; c.innerHTML = "<i></i><span class=\"ss\"></span>"; }
      const ss = $(".ss", c); if (ss.textContent !== text) ss.textContent = text; c.dataset.s = st; c.classList.toggle("off", !on); return c; };
    $$(".statuschip:not(.futchip):not(.uschip):not(.usfchip)").forEach(c => {
      c.dataset.s = twOpen ? s : "closed"; const ss = $(".ss", c); const tx = twOpen ? label : "休市"; if (ss && ss.textContent !== tx) ss.textContent = tx;
      c.classList.toggle("off", !(twOpen || none));
      const tt = $(".tt", c); if (tt) tt.textContent = t.hms;
      const f = slot(c, "futchip", "台指期" + (fl || "夜盤"), futOpen, fk || "closed"), u = slot(c, "uschip", us ? "美股盤中" : "美股" + (ux || "盤中"), us || !!ux, "night"), x = slot(c, "usfchip", "美股期貨", usf, "night");
      let prev = c; [f, u, x].forEach(e => { if (prev.nextElementSibling !== e) prev.after(e); prev = e; });
    });
    const mc = $(".mclock"); if (mc) { $(".t", mc).textContent = t.hms; $(".sd", mc).textContent = t.md; }
    const side = $(".side"); if (!side) return;
    $(".sb-clock .t", side).textContent = t.hms; $(".sb-clock .sd", side).textContent = t.md;
    /* how far the session has run, and how long until it ends (or opens) */
    const prs = $$(".sb-prog"), now = new Date(Date.now() + 8 * 3600e3), sec = t.m * 60 + now.getUTCSeconds();
    const span = s === "day" ? [540, 810, "距收盤"] : s === "pre" ? [525, 540, "距開盤"] : s === "night" ? [900, 1740, "距夜盤收盤"] : null;
    if (!span) { prs.forEach(pr => { pr.hidden = true; }); return; }
    const cur = s === "night" && sec < 300 * 60 ? sec + 1440 * 60 : sec, a = span[0] * 60, b = span[1] * 60, left = Math.max(0, b - cur);
    const hh = Math.floor(left / 3600), mm = Math.floor(left % 3600 / 60), ss = left % 60, two = n => String(n).padStart(2, "0");
    prs.forEach(pr => {
      pr.hidden = false; pr.dataset.s = s;
      $("i", pr).style.transform = `scaleX(${Math.min(1, Math.max(0, (cur - a) / (b - a))).toFixed(4)})`;
      $("span", pr).textContent = `${span[2]} ${hh ? hh + ":" + two(mm) : mm}:${two(ss)}`;
      pr.classList.toggle("ending", s === "day" && left <= 300);
    });
  }
  function paintSide() {
    const side = $(".side"); if (!side || !A) return;
    const sp = p => { const v = Number.isFinite(p) ? Math.round(p * 100) / 100 : 0; return (p < 0 && v === 0 ? "-0.00" : (v < 0 ? "" : "+") + (v || 0).toFixed(2)) + "%"; };
    const fmt = (v, d) => (Number.isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
    A.IDX.slice(0, 2).forEach(i => {
      const p = Number.isFinite(i.z) && Number.isFinite(i.y) ? (i.z / i.y - 1) * 100 : NaN;
      $$(`.sb-ix[data-k="${i.k}"] b`).forEach(el => {
        /* price and percentage are two spans, so each one rolls on its own and a running animation is left alone until it ends */
        if (!Number.isFinite(i.z)) { const t = i.why ? "讀不到" : "—"; if (el.textContent !== t) el.textContent = t; el.title = i.why || ""; } else {
          if (el.children.length !== 2) el.innerHTML = '<i class="ixp"></i><i class="ixc"></i>';
          [fmt(i.z, 2), sp(p)].forEach((t, n) => { const e = el.children[n]; if (!RUN.has(e) && e.textContent !== t) e.textContent = t; });
        }
        el.className = p > 0 ? "up" : p < 0 ? "down" : "";
      });
    });
    const W = (A.watch ? A.watch() : A.store.get("twtrade-watch", []) || []).slice(0, 12), box = $(".sb-watch", side);
    if (box && A.DB.list.length) box.innerHTML = W.length ? W.map(c => {
      const s = A.DB.by.get(c); if (!s) return "";
      const t = s.chg > 0 ? "up" : s.chg < 0 ? "down" : "";
      return `<button type="button" class="sb-row" data-code="${A.esc(c)}"><b>${A.esc(s.name)}</b><span class="p ${t}">${fmt(s.price, s.price < 50 ? 2 : s.price < 1000 ? 1 : 0)}</span><span>${A.esc(c)}</span><span class="p ${t}">${sp(s.pct)}</span></button>`;
    }).join("") : `<p class="sb-empty">還沒有自選股。在清單點 ★ 加入。</p>`;
    /* the aurora leans red or green with the TAIEX */
    const ix = A.IDX[0], p = Number.isFinite(ix.z) && Number.isFinite(ix.y) ? (ix.z / ix.y - 1) * 100 : 0;
    root.dataset.mood = p > 0.3 ? "up" : p < -0.3 ? "down" : "flat";
    /* how hard the market moves sets how strongly (and how fast) the backdrop breathes */
    root.style.setProperty("--mood", Math.max(0, Math.min(1, Math.abs(p) / 2.5)).toFixed(3));
  }

  /* ---------- opening and closing a panel: its height grows from 0 (and shrinks back), together with a fade ----------
     Driven frame by frame from the panel's own content height, so a chart that is drawn while the panel opens never makes it jump,
     and the glass blur is switched off while it moves (a blurred layer that changes size every frame is what flickers). */
  const easeOut = t => 1 - Math.pow(1 - t, 4), easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  /* while a panel moves, the cards below it slide out of and back into view: that is not a scroll, so it must not replay their animations */
  window.twShifting = () => performance.now() < (window.__twShiftUntil || 0);
  function boxRun(el, to, dur, ease, done) {
    window.__twShiftUntil = performance.now() + dur + 900;
    /* a run that is interrupted (a card clicked again while its panel is closing) hands over where it had got to, and its end action never fires */
    const busy = !!el.__run, p0 = busy ? el.__p : (to ? 0 : 1), target = to ? 1 : 0;
    if (busy) cancelAnimationFrame(el.__run);
    el.__col = false;
    const cs = getComputedStyle(el), pt = el.__pt != null ? el.__pt : parseFloat(cs.paddingTop) || 0, pb = el.__pb != null ? el.__pb : parseFloat(cs.paddingBottom) || 0, mt = el.__mt != null ? el.__mt : parseFloat(cs.marginTop) || 0, mb = el.__mb != null ? el.__mb : parseFloat(cs.marginBottom) || 0;
    Object.assign(el, { __pt: pt, __pb: pb, __mt: mt, __mb: mb });
    const startH = busy ? el.__nat : el.getBoundingClientRect().height, t0 = performance.now(), span = Math.max(80, dur * Math.abs(target - p0));
    el.classList.add("twmoving"); el.style.overflow = "hidden"; el.style.boxSizing = "border-box";
    /* the padding moves onto the first child as a margin while the panel moves, so the height really reaches 0 and the content never shifts */
    const fc = el.firstElementChild;
    if (!busy && fc) { fc.__mt0 = fc.style.marginTop; fc.style.marginTop = (parseFloat(getComputedStyle(fc).marginTop) || 0) + pt + "px"; el.__fc = fc; }
    el.style.paddingTop = "0px"; el.style.paddingBottom = "0px";
    const fin = () => {
      window.__twShiftUntil = performance.now() + 900; el.__run = 0; el.__p = null; el.__pt = el.__pb = el.__mt = el.__mb = null;
      /* a closed panel is hidden or removed while it is still 0 high: the older fade-out and ghost-copy effects (which would draw it at full size again) skip it */
      if (!to) { el.__noClose = true; try { done && done(); } finally { el.__noClose = false; } }
      el.classList.remove("twmoving"); ["overflow", "boxSizing", "height", "opacity", "paddingTop", "paddingBottom"].forEach(k => { el.style[k] = ""; }); if (el.__fc) { el.__fc.style.marginTop = el.__fc.__mt0 || ""; el.__fc = null; }
      if (to && done) done();
    };
    const step = now => {
      const t = Math.min(1, (now - t0) / span), p = p0 + (target - p0) * ease(t);
      /* the natural height of the content right now (border added, padding is part of scrollHeight) */
      const f2 = el.firstElementChild; if (f2 && f2 !== el.__fc) { if (el.__fc && el.__fc.isConnected) el.__fc.style.marginTop = el.__fc.__mt0 || ""; f2.__mt0 = f2.style.marginTop; f2.style.marginTop = (parseFloat(getComputedStyle(f2).marginTop) || 0) + pt + "px"; el.__fc = f2; }
      let nat = startH; if (to) { const h0 = el.style.height; el.style.height = "auto"; nat = el.getBoundingClientRect().height + pb; el.style.height = h0; }
      el.__p = p; el.__nat = nat;
      el.style.height = Math.max(0, nat * p) + "px"; el.style.opacity = Math.min(1, p * (to ? 1.6 : 1.4));
      if (t < 1) el.__run = requestAnimationFrame(step); else fin();
    };
    if (!busy && to) { el.style.opacity = "0"; el.style.height = "0px"; }
    else if (!busy) el.style.height = startH + "px";
    el.__p = p0; el.__nat = startH; el.__run = requestAnimationFrame(step);
  }
  window.twExpand = function (el) {
    if (!el || (window.TWSet && window.TWSet.calm())) return;
    boxRun(el, true, 460 * ((window.TWSet && window.TWSet.k()) || 1), easeOut);
  };
  window.twCollapse = function (el, done) {
    if (!el || (window.TWSet && window.TWSet.calm())) { done && done(); return; }
    if (el.__col) return; el.__col = true;
    boxRun(el, false, 380 * ((window.TWSet && window.TWSet.k()) || 1), easeIO, () => { el.__col = false; done && done(); });
  };


  /* ---------- numbers: count from the old value to the new one, then flash in the market colour ---------- */
  const LAST = new Map(), RUN = new WeakSet();
  const num = s => { const m = String(s).replace(/,/g, "").match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
  const decs = s => { const m = String(s).replace(/,/g, "").match(/\.(\d+)/); return m ? m[1].length : 0; };
  function keyOf(el, i) {
    const host = el.closest("[data-code],[data-k]"), id = host ? (host.dataset.code || host.dataset.k) : "";
    const pane = el.closest(".dpanel"); return (pane ? pane.id : "") + ":" + id + ":" + (el.className.split(" ")[0]) + ":" + (host ? "" : i);
  }
  /* an index card's line draws on the same clock as its number: same start, same 700 ms, same ease-out-cubic, so both finish together */
  window.twSparkIn = function (card) {
    const svg = card && card.querySelector(".spark"), pp = svg && svg.querySelector("path"); if (!pp || !pp.getAttribute("d")) return;
    const now = performance.now(); if (svg.__sk && now - svg.__sk < 250) return; svg.__sk = now;
    if (svg.__sa) try { svg.__sa.cancel(); } catch (e) {}
    svg.__sa = svg.animate([{ clipPath: "inset(-4px 100% -4px 0)" }, { clipPath: "inset(-4px -4px -4px 0)" }], { duration: 700, easing: "cubic-bezier(.215,.61,.355,1)" });
  };
  function countTo(el, from, to, text, force) {
    if (window.TWSet && window.TWSet.calm()) { el.textContent = text; return; }
    let t0 = 0; const d = decs(text), dur = 750 * ((window.TWSet && window.TWSet.k()) || 1), prefix = text.match(/^[^\d-]*/)[0], suffix = text.match(/[^\d.,]*$/)[0];
    /* a count-up from 0 plays once per thing shown: the same number counted from 0 again within 8 s (a second paint of the same page) just stands */
    const who0 = el.closest("#dpStock") && A && A.code ? A.code() : "", now0 = performance.now();
    if (from === 0) { if (!force && el.__c0 && el.__c0.who === who0 && now0 - el.__c0.t < 8000) { el.textContent = text; return; } el.__c0 = { who: who0, t: now0 }; }
    RUN.add(el); if (el.closest(".ixcard") && from === 0) window.twSparkIn(el.closest(".ixcard"));
    const nf = new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); el.style.willChange = "contents";
    let shown = "";
    const step = now => {
      if (el.dataset.txt && el.dataset.txt !== text) { RUN.delete(el); return; }   /* a newer quote arrived: let it stand */
      if (!t0) t0 = now;   /* the clock starts on the first frame drawn, so a busy start (a scroll in progress) never eats the opening of the count */
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e, out = k < 1 ? prefix + nf.format(v) + suffix : text;
      if (out !== shown) { shown = out; el.textContent = out; }
      if (k < 1) requestAnimationFrame(step); else { RUN.delete(el); el.style.willChange = ""; }
    };
    requestAnimationFrame(step);
  }
  /* odometer: only the digits that changed slide (old up, new in); a longer or shorter number just swaps */
  function roll(el, old, text, up) {
    if (!old || old.length !== text.length) return;
    RUN.add(el);
    { const cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight); el.style.setProperty("--odh", (Number.isFinite(lh) ? lh : parseFloat(cs.fontSize) * 1.25).toFixed(2) + "px"); }
    el.innerHTML = [...text].map((c, i) => (c !== old[i] && /\d/.test(c) ? `<span class="odo ${up ? "o-up" : "o-dn"}"><span>${up ? `<i>${old[i]}</i><i>${c}</i>` : `<i>${c}</i><i>${old[i]}</i>`}</span></span>` : c)).join("");
    setTimeout(() => { el.textContent = text; RUN.delete(el); }, 750 * ((window.TWSet && window.TWSet.k()) || 1));
  }
  /* switching to a tab: its big numbers count up again from 0, and an index card's line draws along with its number */
  const NUMSEL = ".big, .mcell b:not(.brd)";
  window.twNumIn = function (root) {
    $$(NUMSEL, root).forEach(el => {
      if (RUN.has(el) || el.closest("[hidden]")) return;
      const text = el.textContent, v = num(text); if (!Number.isFinite(v) || !/\d/.test(text)) return;
      if (!el.getBoundingClientRect().width) return;
      countTo(el, 0, v, text, true);
    });
  };
  document.addEventListener("twdash:tab", e => { setTimeout(() => { const pane = document.getElementById(e.detail); if (pane) window.twNumIn(pane); }, 60); });
  /* a card that scrolls out of view and comes back (after more than 1.5 s away) draws itself again: its numbers count up, an index line draws, the price chart reveals */
  if (window.IntersectionObserver) {
    const out = new WeakMap(), seen = new WeakSet(), watched = new WeakSet(), T0 = performance.now();
    const io = new IntersectionObserver(es => es.forEach(en => {
      const c = en.target;
      if (en.isIntersecting) {
        const was = out.get(c); out.delete(c);
        const first = !seen.has(c); seen.add(c);
        if (first && performance.now() < T0 + 3000) return;               /* in view from the start: its own entrance has just played */
        if (first || (was && performance.now() - was > 100)) {
          requestAnimationFrame(() => window.twNumIn(c));
          const svg = c.querySelector(".cbox svg.kchart");
          if (svg && svg.animate) svg.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 750, easing: "cubic-bezier(.3,.7,.3,1)" });
        }
      } else if (!(window.twShifting && window.twShifting())) out.set(c, performance.now());
    }), { threshold: 0.05 });
    const scan = () => document.querySelectorAll(".ixcard, .dcard, .mstrip").forEach(c => { if (!watched.has(c)) { watched.add(c); io.observe(c); } });
    setInterval(scan, 1500); setTimeout(scan, 600);
  }
  function scanNumbers() {
    $$(".dash .big, .side .sb-ix b i").forEach((el, i) => {
      if (RUN.has(el)) return;
      /* who: the stock now shown on the 個股分析 page; switching to another stock counts up from 0 */
      const text = el.textContent, v = num(text), k = keyOf(el, i), who = el.closest("#dpStock") && A && A.code ? A.code() : el.closest(".ixdetail") && A && A.ixk ? A.ixk() : "", prev = LAST.get(k);
      LAST.set(k, { v, who, text });
      if (!Number.isFinite(v) || !prev) return;
      /* the same stock or index moving: count from the value that was on screen (37,000 → 36,800); another stock or index (or a first value): count up from 0 */
      const from = prev.who !== who || !Number.isFinite(prev.v) ? 0 : prev.v;
      if (from === v) return;
      /* the same quote ticking by a little: odometer; a big jump, another stock or a first value: count */
      if (prev.who === who && prev.text && prev.text.length === text.length && Math.abs(v - from) / Math.max(1, Math.abs(from)) < 0.05) roll(el, prev.text, text, v > from); else countTo(el, from, v, text);
    });
    $$(".dash .pxpill").forEach(el => {
      const tr = el.closest("[data-code]"), k = "px:" + (tr ? tr.dataset.code : ""), v = num(el.textContent), old = LAST.get(k);
      LAST.set(k, v);
      if (!Number.isFinite(old) || old === v) return;
      el.classList.add(v > old ? "pxflash-up" : "pxflash-down");
      setTimeout(() => el.classList.remove("pxflash-up", "pxflash-down"), 1100 * ((window.TWSet && window.TWSet.k()) || 1));
    });
  }

  /* ---------- skeletons for anything still loading ---------- */
  const LOADING = /^(載入中…?|載入走勢…|讀取中…?)$/;
  function scanSkeletons() {
    $$(".app p, .app .mempty, .app .sub, .app .big, .app td, .side .sb-empty").forEach(el => {
      if (el.children.length > 1) return;
      const t = el.textContent.trim(), loading = LOADING.test(t) || (el.classList.contains("big") && t === "—" && A && !A.DB.list.length);
      const was = el.classList.contains("skel");
      if (loading && t !== "讀取中…" && !el.children.length) el.textContent = "讀取中…";
      el.classList.toggle("skel", loading);
      /* data arrived: the real content melts in where the bars were */
      if (was && !loading && el.isConnected) el.animate([{ opacity: 0, filter: "blur(6px)", transform: "translateY(6px)" }, { opacity: 1, filter: "none", transform: "none" }], { duration: 520, easing: "cubic-bezier(.16,1,.3,1)" });
      if (loading && (el.tagName === "P" || el.classList.contains("mempty"))) el.classList.add("block"); else el.classList.remove("block");
    });
  }

  /* ---------- tilt and sheen on cards ---------- */
  const TILT = ".ixcard, .wcard, .pmf, .aiteam > .dcard, .aiscen > .dcard, .lcard, .snap, .mcell, .aiorder, .pmchance > div";
  function tilt(e) {
    if (window.TWSet && window.TWSet.calm()) return;
    const el = e.target.closest && e.target.closest(TILT);
    $$(".tilting").forEach(x => { if (x !== el) untilt(x); });
    if (!el) return;
    el.classList.add("tilt", "tilting");
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const amp = Math.max(1.5, Math.min(8, 1400 / Math.max(r.width, 1)));
    el.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    el.style.setProperty("--rx", ((0.5 - y) * amp).toFixed(2) + "deg"); el.style.setProperty("--ry", ((x - 0.5) * amp).toFixed(2) + "deg");
  }
  function untilt(el) { el.classList.remove("tilting"); el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); }


  /* ---------- a soft light that follows the pointer across a card, and brightens its ring ---------- */
  let spotEl = null;
  function spot(e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const el = e.target.closest && e.target.closest(".dcard:not(.dcard .dcard)");
    if (spotEl && spotEl !== el) spotEl.classList.remove("spot");
    spotEl = el; if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--sx", (e.clientX - r.left).toFixed(0) + "px"); el.style.setProperty("--sy", (e.clientY - r.top).toFixed(0) + "px");
    el.classList.add("spot");
  }
  /* ---------- pressing anything that acts: a ripple from the exact point, clipped to the control's own shape ---------- */
  const PRESS = "button, [role=tab], .chip, tr[data-code], .bd-row, .hmt, .tp, .sb-row, .wcard";
  function ripple(e) {
    if (e.button > 0) return;
    const el = e.target.closest && e.target.closest(PRESS); if (!el || el.disabled || el.closest(".pal, .ctxmenu")) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const cs = getComputedStyle(el), host = document.createElement("span"), dot = document.createElement("i");
    host.className = "rp"; host.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius}`;
    const d = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
    dot.style.cssText = `left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px;width:${d}px;height:${d}px`;
    host.appendChild(dot); document.body.appendChild(host);
    const a = dot.animate([{ transform: "scale(.15)", opacity: 0.5 }, { transform: "scale(1)", opacity: 0 }], { duration: 650, easing: "cubic-bezier(.16,1,.3,1)" });
    a.onfinish = () => host.remove();
    if (el.matches("button, .chip, .bd-row, .tp, .sb-row")) el.animate([{ transform: "scale(1)" }, { transform: "scale(.96)" }, { transform: "scale(1)" }], { duration: 260, easing: "cubic-bezier(.16,1,.3,1)" });
  }

  /* ---------- hot cards: a brighter ring and glow for big moves, a pulse at limit up / down ---------- */
  function scanHot() {
    $$(".ixcard, .wcard, .bd-tile").forEach(el => {
      const m = el.textContent.replace(/,/g, "").match(/([+-−]?\d+(?:\.\d+)?)%/); if (!m) return;
      const p = parseFloat(m[1].replace("−", "-")), idx = el.classList.contains("ixcard"), th = idx ? 1.5 : 4;
      const dn = /▼/.test(el.textContent) || p < 0, v = dn ? -Math.abs(p) : p;
      if (idx) { el.classList.remove("hot-up", "hot-down"); } else { el.classList.toggle("hot-up", v >= th); el.classList.toggle("hot-down", v <= -th); }   /* index cards are framed while their session is open (twmain paintIdx), not by size of move */
      el.classList.toggle("limit", !idx && Math.abs(v) >= 9.4);
      el.style.color = ""; if (!idx && Math.abs(v) >= 9.4) el.style.setProperty("color", v > 0 ? "var(--color-up)" : "var(--color-down)");
    });
  }

  /* ---------- start ---------- */
  let pending = false;
  const schedule = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; scanNumbers(); scanSkeletons(); scanHot(); }); };
  function start() {
    A = window.TWDash && window.TWDash.api;
    buildShell(); tickClock(); paintSide(); scanSkeletons(); scanHot();
    setInterval(() => { if (!document.hidden) tickClock(); }, 1000);
    ["twdash:live", "twdash:list", "twdash:tab"].forEach(n => document.addEventListener(n, () => setTimeout(paintSide, 0)));
    document.addEventListener("twdash:list", paintSide);
    document.addEventListener("twdash:live", paintSide);
    new MutationObserver(schedule).observe(document.querySelector(".app") || document.body, { subtree: true, childList: true, characterData: true });
    document.addEventListener("pointermove", tilt, { passive: true });
    document.addEventListener("pointermove", spot, { passive: true });
    document.addEventListener("pointerdown", ripple, { passive: true });
    document.addEventListener("pointerleave", () => { if (spotEl) { spotEl.classList.remove("spot"); spotEl = null; } });
    document.addEventListener("pointerleave", () => $$(".tilting").forEach(untilt));
    document.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") $$(".tilting").forEach(untilt); });
    document.addEventListener("pointercancel", () => $$(".tilting").forEach(untilt));
  }
  if (window.TWDash && window.TWDash.api) start(); else document.addEventListener("twdash:ready", start, { once: true });
})();

/* A chart that is rebuilt because new data arrived (a live refresh, not a click, tab switch or page load) does not draw itself again:
   its entrance animations are dropped, the plot slides left by one step and only the newest piece at the right end grows in. */
(function () {
  "use strict";
  if (!document.body || !Element.prototype.animate) return;
  let act = 0; const T0 = performance.now();
  ["pointerdown", "click", "keydown", "change", "wheel"].forEach(t => document.addEventListener(t, () => { act = performance.now(); }, true));
  document.addEventListener("twdash:tab", () => { act = performance.now(); });
  const seen = new Map();   /* where a chart sits (page, card, its class) -> when it was last drawn */
  const keyOf = svg => { const pane = svg.closest("[id]"), card = svg.closest(".dcard, .ixdetail, .gbdet, .gbcell, .wdcell, .ixcard"); return (pane ? pane.id : "") + "|" + (card ? card.className.split(" ")[0] + (card.dataset.k || card.dataset.s || "") : "") + "|" + (svg.getAttribute("class") || ""); };
  const live = el => { const s = el.closest && el.closest("svg"); return !!(s && s.__twLive && performance.now() - s.__twLive < 2500); };
  /* any entrance a module starts on a live-refreshed chart (now or a moment later) is skipped */
  const anim = Element.prototype.animate;
  Element.prototype.animate = function (k, o) { if (live(this) && !this.__twOwn) return anim.call(this, k, Object.assign({}, typeof o === "number" ? {} : o, { duration: 0, delay: 0 })); return anim.call(this, k, o); };
  const css = document.createElement("style");
  css.textContent = "svg.twlive, svg.twlive * { animation: none !important; }";
  document.head.appendChild(css);
  const E = "cubic-bezier(.22,.8,.3,1)";
  function slide(svg) {
    const W = svg.getBoundingClientRect().width; if (!W) return;
    const vb = svg.viewBox && svg.viewBox.baseVal, sc = vb && vb.width ? vb.width / W : 1;
    /* one step: the spacing of the candles / bars when there are any (a line chart's x range is fixed, so it only grows) */
    const bars = [...svg.querySelectorAll("rect")].filter(r => { try { const b = r.getBBox(); return b.width > 0 && b.width < (vb && vb.width ? vb.width : W) * 0.04; } catch (e) { return false; } });
    const xs = [...new Set(bars.map(r => Math.round(r.getBBox().x)))].sort((a, b) => a - b);
    const step = xs.length > 4 ? (xs[xs.length - 1] - xs[0]) / (xs.length - 1) : 0;
    const right = (vb && vb.width ? vb.x + vb.width : W * sc);
    svg.querySelectorAll("path, polyline, rect, line, circle, polygon").forEach(el => {
      if (el.closest("text, defs, clipPath")) return;
      let b; try { b = el.getBBox(); } catch (e) { return; }
      el.__twOwn = true;
      try {
        if (step && b.width < step * 1.5 && b.x > right - step * 2.5) {   /* the newest candle / bar: grows in at the right end */
          el.style.transformBox = "fill-box"; el.style.transformOrigin = "50% 100%";
          el.animate([{ opacity: 0, transform: "scaleY(.2)" }, { opacity: 1, transform: "none" }], { duration: 600, easing: E });
        } else if (step && (b.width < step * 1.5 || /path|polyline/i.test(el.tagName))) {
          el.animate([{ transform: "translateX(" + step + "px)" }, { transform: "none" }], { duration: 600, easing: E });
        } else if (/path|polyline/i.test(el.tagName) && b.width > 20) {   /* a line: its newest stretch draws on */
          const cut = Math.max(0, Math.min(100, (b.x + b.width - (b.x + b.width - Math.min(b.width, (vb && vb.width ? vb.width : W) * 0.04))) / b.width * 100));
          el.animate([{ clipPath: "inset(-10px " + cut.toFixed(1) + "% -10px -10px)" }, { clipPath: "inset(-10px -10px -10px -10px)" }], { duration: 600, easing: E });
        }
      } catch (e) {}
      el.__twOwn = false;
    });
  }
  function check(svg) {
    if (svg.closest(".xghost, .side, .topbar, button, .fxpeek, .ctxmenu, .cxpk") || !svg.isConnected) return;   /* a hover or long-press preview is a new popup each time: it always draws itself */
    const r = svg.getBoundingClientRect(); if (r.width < 60 || r.height < 24) return;
    const k = keyOf(svg), was = seen.get(k), now = performance.now(); seen.set(k, now);
    /* drawn before at this place, and nobody asked for it just now: a data refresh */
    if (!was || now - act < 1500 || now - T0 < 4000 || (window.TWSet && window.TWSet.calm())) return;
    svg.__twLive = now; svg.classList.add("twlive"); setTimeout(() => svg.classList.remove("twlive"), 2500);
    try { svg.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch (e) { a.cancel(); } }); } catch (e) {}
    slide(svg);
  }
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    if (n.tagName && n.tagName.toLowerCase() === "svg") check(n); else if (n.querySelectorAll) n.querySelectorAll("svg").forEach(check);
  }))).observe(document.body, { subtree: true, childList: true });
})();
