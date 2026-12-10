  /* ================= every chart and table animates when it scrolls into view ================= */
  function visAnim() {
    const SKIP = ".spark, .gbsp, .gbbig, .wdsp, .ixfig, .side, .sbtog, .topbar, .thbtn, .ftspark, button, .ptr, .kbhelp, .xghost";
    const E = "cubic-bezier(.215,.61,.355,1)", seenAt = new WeakMap(), done = new WeakSet();
    const quiet = host => { const t = seenAt.get(host); return t && Date.now() - t < 30000; };   /* live refreshes re-render a chart: only play it again after 30 s */
    function chart(svg) {
      const r = svg.getBoundingClientRect(); if (r.width < 90 || r.height < 36) return;
      const host = svg.parentElement || svg; if (quiet(host) && Date.now() - lastAct > 1500) return; seenAt.set(host, Date.now());
      let n = 0;
      $$("path, polyline, line, rect, circle, polygon", svg).forEach(el => {
        if (el.closest(SKIP) || n > 400) return; n++;
        const cs = getComputedStyle(el), stroke = cs.stroke !== "none" && cs.fill === "none" || (el.tagName !== "rect" && el.tagName !== "circle" && cs.fill === "none"), tag = el.tagName;
        try {
          if ((tag === "path" || tag === "polyline") && cs.fill === "none" && cs.stroke !== "none") {
            el.setAttribute("pathLength", "1"); const a0 = el.style.strokeDasharray; el.style.strokeDasharray = "1";
            const a = TWDom.animate(el, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: E }); a.onfinish = () => { el.style.strokeDasharray = a0; };
          } else if (tag === "rect") {
            const b = el.getBBox ? el.getBBox() : { height: 0 }; if (b.height > r.height * 0.95 && b.width > r.width * 0.9) return;   /* the hit area or backdrop */
            el.style.transformBox = "fill-box"; el.style.transformOrigin = "50% 100%";
            TWDom.animate(el, [{ transform: "scaleY(0)", opacity: .2 }, { transform: "scaleY(1)", opacity: 1 }], { duration: 650, delay: Math.min(n, 30) * 18, easing: E, fill: "backwards" });
          } else if (tag === "circle") {
            el.style.transformBox = "fill-box"; el.style.transformOrigin = "center";
            TWDom.animate(el, [{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, delay: 300 + Math.min(n, 30) * 15, easing: "cubic-bezier(.2,.9,.3,1.4)", fill: "backwards" });
          } else if (tag === "path" || tag === "polygon") {
            TWDom.animate(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 250, easing: "ease-out", fill: "backwards" });
          } else if (tag === "line") {
            TWDom.animate(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: "backwards" });
          }
        } catch (e) {}
      });
    }
    const ROWS = "tbody tr, .bd-row, .sk-row, .fl-row, .cl-row, .fgr, .ftrow, .wdcell, .mcell, .newsitem, .levent, .lscen, .pnlrow, .dvday, .hrow";
    function rows(host) {
      const list = $$(ROWS, host).filter(el => !el.closest(".side, .xghost")).slice(0, 60), bars = $$(".bd-b, .hmb, .vbar", host), cnt = $$(".bd-c", host), fills = $$(".fgb i, .ftbar i, .bd-bar i", host);
      if (!list.length && !bars.length && !fills.length) return;   /* nothing rendered yet: wait for it */
      if (quiet(host) && Date.now() - lastAct > 1500) return; seenAt.set(host, Date.now());
      bars.forEach((el, i) => { try { el.style.transformOrigin = "bottom"; TWDom.animate(el, [{ transform: "scaleY(0)", opacity: .3 }, { transform: "scaleY(1)", opacity: 1 }], { duration: 750, delay: i * 55, easing: "cubic-bezier(.2,.9,.3,1.1)", fill: "backwards" }); } catch (e) {} });
      if (!(window.TWSet && window.TWSet.calm())) cnt.forEach((el, i) => { const txt = el.textContent, v = parseFloat(txt.replace(/,/g, "")); if (!Number.isFinite(v)) return; const SK = (window.TWSet && window.TWSet.k()) || 1, t0 = performance.now() + i * 55 * SK, dur = 750 * SK; el.dataset.txt = txt;
        const step = now => { if (el.dataset.txt !== txt || !el.isConnected) return; const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3); el.textContent = k < 1 ? Math.round(v * e).toLocaleString("en-US") : txt; if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); });
      list.forEach((el, i) => { try { TWDom.animate(el, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: Math.min(i, 20) * 35, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }); } catch (e) {} });
      fills.forEach(el => { try { el.style.transformOrigin = "left"; TWDom.animate(el, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: 120, easing: E, fill: "backwards" }); } catch (e) {} });
    }
    let lastAct = 0; ["click", "keydown", "pointerup", "change"].forEach(t => document.addEventListener(t, () => { lastAct = Date.now(); }, true));
    const io = new IntersectionObserver(es => es.forEach(en => {
      const el = en.target;
      if (!en.isIntersecting) { if (!(window.twShifting && window.twShifting())) gone.set(el, performance.now()); return; }
      /* drawn the first time it is seen, and again each time it is scrolled back into view (away for under 0.1 s does not count) */
      const was = gone.get(el); gone.delete(el); if (done.has(el) && !(was && performance.now() - was >= 100)) return; done.add(el);
      if (el.tagName.toLowerCase() === "svg") chart(el); else rows(el);
    }), { threshold: 0.15 });
    const gone = new WeakMap();
    const watch = root => {
      if (!root.querySelectorAll) return;
      const up = root.closest && root.closest("table, .bd-bars, .bd-tiles, .bd-list, .wdgrid, .fgrid, .fqgrid, .ftgrid, .newslist, .mstrip, .ixdstats, .snapgrid"); if (up) { done.delete(up); io.observe(up); }
      const svgs = root.matches && root.matches("svg") ? [root] : $$("svg", root), hosts = (root.matches && root.matches("table, .bd-bars, .bd-tiles, .bd-list, .wdgrid, .fgrid, .fqgrid, .ftgrid, .newslist, .mstrip, .ixdstats, .snapgrid") ? [root] : []).concat($$("table, .bd-bars, .bd-tiles, .bd-list, .wdgrid, .fgrid, .fqgrid, .ftgrid, .newslist, .mstrip, .ixdstats, .snapgrid", root));
      svgs.forEach(el => { if (!done.has(el) && !el.closest(SKIP) && !el.matches(SKIP)) io.observe(el); });
      hosts.forEach(el => { if (!done.has(el) && !el.closest(".side, .xghost")) io.observe(el); });
    };
    let queued = new Set(), tick = 0;
    new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) queued.add(n); })); if (!tick) tick = requestAnimationFrame(() => { tick = 0; const q = queued; queued = new Set(); q.forEach(watch); }); }).observe(document.querySelector(".app") || document.body, { subtree: true, childList: true });
    watch(document.body);
  }
  /* tables sort when a column heading is clicked (numbers by value, text alphabetically); rows slide to their new places */
  function sortTables() {
    document.addEventListener("click", e => {
      const th = e.target.closest && e.target.closest("table thead th"); if (!th) return;
      const table = th.closest("table"), tb = table.tBodies[0]; if (!tb || table.hasAttribute("data-nosort") || tb.rows.length < 3) return;
      const idx = th.cellIndex, dir = th.dataset.dir === "asc" ? "desc" : "asc";
      $$("th", table).forEach(x => { delete x.dataset.dir; x.removeAttribute("aria-sort"); }); th.dataset.dir = dir; th.setAttribute("aria-sort", dir === "asc" ? "ascending" : "descending");
      const val = tr => { const t = (tr.cells[idx] ? tr.cells[idx].textContent : "").trim(), n = parseFloat(t.replace(/[,%+＋\s]/g, "").replace(/[−–]/g, "-")); return Number.isFinite(n) ? n : t; };
      const rs = Array.from(tb.rows), first = new Map(rs.map(r => [r, r.getBoundingClientRect().top]));
      rs.sort((a, b) => { const x = val(a), y = val(b); const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "zh-Hant"); return dir === "asc" ? c : -c; }).forEach(r => tb.appendChild(r));
      rs.forEach(r => { const dy = first.get(r) - r.getBoundingClientRect().top; if (dy) TWDom.animate(r, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" }); });
    });
  }
  /* the left menu opens and closes; the choice is remembered. Closed: the top tabs take over navigation. */
  function sideToggle() {
    if ($(".sbtog")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "sbtog"; TWDom.html(b, '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/></svg>');
    const set = hide => { document.body.classList.toggle("sbhide", hide); b.setAttribute("aria-label", hide ? "開啟左側選單" : "關閉左側選單"); b.title = b.getAttribute("aria-label"); b.setAttribute("aria-expanded", String(!hide)); try { localStorage.setItem("tw.sbhide", hide ? "1" : "0"); } catch (e) {} };
    let h = false; try { h = localStorage.getItem("tw.sbhide") === "1"; } catch (e) {}
    b.addEventListener("click", () => set(!document.body.classList.contains("sbhide")));
    document.body.appendChild(b); set(h);
  }
  /* everything that pops open animates: detail panels, menus, tips and dialogs; chart lines inside the index panel draw in */
  /* mouse: act on press instead of release, so the animation starts ~80 ms sooner (touch and keyboard unchanged) */
  function instant() {
    const SEL = ".dtabs [data-p], .side nav [data-p], .ixcard, .chip, .sbc, [data-cmode], [data-cmine], button[data-sub]";
    let swallow = null;
    document.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target.closest && e.target.closest(SEL); if (!t || t.disabled || t.getAttribute("aria-disabled") === "true") return;
      swallow = t; setTimeout(() => { if (swallow === t) swallow = null; }, 600);
      t.click();
    }, true);
    document.addEventListener("click", e => {
      if (!swallow || !e.isTrusted) return;
      const t = e.target.closest && e.target.closest(SEL);
      if (t === swallow) { swallow = null; e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
  }
  function popAnim() {
    const POP = ".ixdetail, .hmtip, .ktip, .kbcard, .sresults, .searchbox, [role=dialog], [role=menu], [role=listbox], [role=tooltip], .popover, .menu-pop";
    const seen = new WeakMap(), isOpen = el => !TWDom.hidden(el) && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden" && +getComputedStyle(el).opacity > 0.01;
    const IN = [{ opacity: 0, transform: "translateY(14px) scale(.97)" }, { opacity: 1, transform: "none" }];
    const pop = el => { if (el.matches(".ixdetail")) return; try { TWDom.animate(el, IN, { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" }); } catch (e) {} };
    let clk = 0; document.addEventListener("click", e => { if (e.target.closest && e.target.closest(".ixcard, .ixdetail button")) clk = Date.now(); }, true);
    const draw = root => {
      if (Date.now() - clk > 1500) return;   /* live refreshes redraw the chart quietly; only a click on a card or range plays the animation */
      $$(".ixline", root).forEach(l => { if (l.dataset.dr) return; l.dataset.dr = "1"; l.setAttribute("pathLength", "1"); l.style.strokeDasharray = "1"; const a = TWDom.animate(l, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 800, easing: "cubic-bezier(.215,.61,.355,1)" }); a.onfinish = () => { l.style.strokeDasharray = ""; }; });
      $$(".ixarea", root).forEach(a => { if (a.dataset.dr) return; a.dataset.dr = "1"; TWDom.animate(a, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 250, easing: "ease-out", fill: "backwards" }); });
      $$(".ixbk", root).forEach(g => { if (g.dataset.dr) return; g.dataset.dr = "1"; TWDom.animate(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); });
    };
    const check = el => { const now = isOpen(el), was = seen.get(el); seen.set(el, now); if (now && was === false) { pop(el); if (el.matches(".ixdetail")) draw(el); } };
    $$(POP).forEach(el => seen.set(el, isOpen(el)));
    new MutationObserver(ms => {
      const todo = new Set();
      ms.forEach(m => {
        if (m.type === "attributes") { const t = m.target; if (t.matches && t.matches(POP)) todo.add(t); if (m.attributeName === "aria-expanded" && t.getAttribute("aria-expanded") === "true" && t.classList && t.classList.contains("ixcard")) { try { TWDom.animate(t, [{ transform: "scale(.96)" }, { transform: "scale(1.02)" }, { transform: "none" }], { duration: 360, easing: "ease-out" }); } catch (e) {} } }
        else m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.matches(POP)) { seen.set(n, false); todo.add(n); } else if (n.querySelectorAll) n.querySelectorAll(POP).forEach(x => { seen.set(x, false); todo.add(x); }); const d = n.closest && n.closest(".ixdetail"); if (d && (n.matches(".ixfig") || n.querySelector(".ixfig"))) draw(d); });
      });
      todo.forEach(check);
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "class", "style", "aria-expanded"] });
  }
  if (window.TWDash && window.TWDash.api) start(); else document.addEventListener("twdash:ready", start);
})();

/* every bar chart's fill grows from the left when its card first shows (and again each time it scrolls back into view), whatever drew it: a bar that was drawn without its own entrance gets this one */
(function () {
  const SEL = ".ftbar > i, .mgbar > i, .gpbar > i, .ibar > i, .lbar > i, .hdbar > i, .rngbar > i, .hmc-bar > i, .mbar > i";
  const last = new WeakMap(), out = new WeakMap(); let busy = false;
  const E = "cubic-bezier(.16,1,.3,1)";
  const inView = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width + r.height > 0; };
  /* every bar is its own animation: it draws when it comes into view, and again each time it is scrolled back to */
  const fout = new WeakMap(), fwatch = new WeakSet();
  const fio = new IntersectionObserver(es => es.forEach(en => {
    const el = en.target;
    if (!en.isIntersecting) { if (!(window.twShifting && window.twShifting())) fout.set(el, performance.now()); return; }
    const was = fout.get(el); fout.delete(el); const now = performance.now();
    if (el.__ga && now - el.__ga < 500) return;
    if (el.__ga && !(was && now - was > 100)) return;
    if (el.getAnimations().length || el.closest(".fxjig:not(.fxdrag)")) return;
    el.__ga = now; el.__lv = 1;
    try { el.style.transformOrigin = "left"; TWDom.animate(el, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, easing: E, fill: "backwards" }); } catch (e) {}
    const c = el.closest(".dcard, .mcard, .card"); if (c) { last.set(c, now); c.__bw = [...c.querySelectorAll(SEL)].map(pctOf); }
  }), { threshold: 0.05 });
  function grow(card) {
    const now = performance.now(); if (last.get(card) && now - last.get(card) < 500) return;
    const fills = [...card.querySelectorAll(SEL)].filter(el => !el.getAnimations().length && !el.closest(".fxjig:not(.fxdrag)") && inView(el));   /* only what is on screen: the rest draws when it is scrolled to */
    if (!fills.length) return; last.set(card, now);
    fills.forEach((el, i) => { try { el.__lv = 1; el.__ga = now; el.style.transformOrigin = "left"; TWDom.animate(el, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: 60 + Math.min(i, 12) * 40, easing: E, fill: "backwards" }); } catch (e) {} });
    card.__bw = [...card.querySelectorAll(SEL)].map(pctOf);
  }
  const seen = new WeakSet();
  const io = new IntersectionObserver(es => es.forEach(en => {
    const c = en.target;
    if (en.isIntersecting) { const was = out.get(c); if (!seen.has(c) || (was && performance.now() - was > 100)) { seen.add(c); setTimeout(() => grow(c), 30); } out.delete(c); }
    else if (!(window.twShifting && window.twShifting())) out.set(c, performance.now());
  }), { threshold: 0.05 });
  /* opening a tab: every bar in it grows again, however recently it was seen */
  document.addEventListener("twdash:tab", e => setTimeout(() => {
    const pane = document.getElementById(e.detail); if (!pane) return;
    const cards = new Set(); pane.querySelectorAll(SEL).forEach(el => { const c = el.closest(".dcard, .mcard, .card") || (el.parentElement && el.parentElement.parentElement); if (c) cards.add(c); });
    cards.forEach(c => { last.delete(c); grow(c); });
  }, 140));
  const watched = new WeakSet();
  const scan = () => { busy = false; document.querySelectorAll(SEL).forEach(el => { if (!fwatch.has(el)) { fwatch.add(el); fio.observe(el); } const c = el.closest(".dcard, .mcard, .card") || el.parentElement.parentElement; if (c && !watched.has(c)) { watched.add(c); io.observe(c); } else if (c && seen.has(c) && !last.get(c) && !c.dataset.bg) { /* bars added after the card was first seen (late data) */ c.dataset.bg = "1"; setTimeout(() => { c.dataset.bg = ""; grow(c); }, 60); } }); };
  /* a bar that is redrawn with a new value (live quotes, a new day) stretches or shrinks from its old width to the new one, instead of growing in again */
  const pctOf = el => { const pw = el.parentElement && el.parentElement.offsetWidth; return pw > 0 ? el.offsetWidth / pw * 100 : NaN; };
  function live(card) {
    if (!last.get(card)) return;
    const fills = [...card.querySelectorAll(SEL)], prev = card.__bw || [], next = [];
    fills.forEach((el, i) => {
      const w = pctOf(el); next[i] = w;
      if (el.__lv || !Number.isFinite(w)) return; el.__lv = 1;
      const o = prev[i]; if (!Number.isFinite(o) || Math.abs(o - w) < 0.5 || el.getAnimations().length) return;
      try { TWDom.animate(el, [{ width: o.toFixed(2) + "%" }, { width: w.toFixed(2) + "%" }], { duration: 600, easing: E }); } catch (e) {}
    });
    card.__bw = next;
  }
  const cardOf = el => el.closest(".dcard, .mcard, .card") || (el.parentElement && el.parentElement.parentElement);
  new MutationObserver(ms => {
    if (!busy) { busy = true; setTimeout(scan, 120); }
    const cards = new Set();
    ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; const f = n.matches && n.matches(SEL) ? n : n.querySelector && n.querySelector(SEL); if (f) { const c = cardOf(f); if (c) cards.add(c); } }));
    cards.forEach(live);
  }).observe(document.body, { subtree: true, childList: true });
  setTimeout(() => { scan(); document.querySelectorAll(SEL).forEach(el => { const c = cardOf(el); if (c) { c.__bw = c.__bw || []; } }); }, 600);
})();

/* cards that fill up after a run (分析團隊, 提問, 股利與填息, 盤前／盤中分析, 週回顧, …): a 收合／展開 button in the head; running something opens the card first */
(function () {
  const NAMES = new Set(["分析團隊", "提問", "股利與填息", "持股走勢與 0050 比較"]);
  const E = "cubic-bezier(.16,1,.3,1)";
  const isFolded = card => (card.__want != null ? card.__want : card.classList.contains("cfold"));
  function setFold(card, fold, animate) {
    if (isFolded(card) === fold && !card.__folding) return;
    card.__want = fold;
    const b = card.querySelector(":scope > .aihead .foldbtn"); if (b) { b.textContent = fold ? "展開" : "收合"; b.setAttribute("aria-expanded", String(!fold)); }
    const h0 = card.getBoundingClientRect().height;                     /* where the card is right now, even in the middle of a move */
    if (card.__fa) { try { card.__fa.cancel(); } catch (e) {} card.__fa = null; }
    [...card.children].forEach(c => { if (!c.classList.contains("aihead")) c.getAnimations().forEach(x => { if (x.__fold) x.cancel(); }); });
    card.classList.toggle("cfold", fold);                              /* measure the end state */
    const h1 = card.getBoundingClientRect().height;
    if (!animate || !card.animate || Math.abs(h1 - h0) < 2) { card.__folding = false; card.style.overflow = card.__ov || ""; return; }
    /* the content stays in place and is clipped while the card's height travels: it is hidden only once the card has closed, and shown from the start when opening */
    if (!card.__folding) card.__ov = card.style.overflow;
    card.__folding = true;
    if (fold) card.classList.remove("cfold");
    card.style.overflow = "hidden";
    const a = card.__fa = TWDom.animate(card, [{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 500, easing: E });
    const body = [...card.children].filter(c => !c.classList.contains("aihead"));
    body.forEach(c => { const x = TWDom.animate(c, fold ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: E, fill: "both" }); x.__fold = 1; });
    a.onfinish = () => { if (card.__fa !== a) return; card.style.overflow = card.__ov || ""; card.__folding = false; card.__fa = null; if (fold) card.classList.add("cfold"); body.forEach(c => c.getAnimations().forEach(x => { if (x.__fold) x.cancel(); })); };
  }
  /* a card shows 收合 only once it has something to fold: a result, not the idle button or the loading text */
  const OUT = { sai: ".aiout", sask: ".askout", sdiv: ".sxout", pm: ".pmout, .mdout", wk: ".wkout" };
  function hasResult(card) {
    const k = Object.keys(OUT).find(x => card.classList.contains(x)); if (!k) return card.dataset.fold === "2";
    const out = card.querySelector(OUT[k]); if (!out || out.querySelector(".aiwait")) return false;
    if (k === "sask") return !!out.querySelector(".askitem");
    if (k === "sdiv") return !!out.querySelector("table");
    const t = out.textContent.trim(); return t.length > 40 && !/^(載入中|讀取中)/.test(t);
  }
  function scan() {
    document.querySelectorAll(".dcard").forEach(card => {
      if (!card.dataset.fold) {
        const head = card.querySelector(":scope > .aihead"), h3 = head && head.querySelector("h3");
        if (!head || !h3 || !NAMES.has(h3.textContent.trim())) return;
        card.dataset.fold = "1";
        const b = document.createElement("button"); b.type = "button"; b.className = "chip foldbtn"; b.textContent = "收合"; b.setAttribute("aria-expanded", "true"); TWDom.hide(b, true);
        head.appendChild(b);
      }
      const b = card.querySelector(":scope > .aihead .foldbtn"), has = hasResult(card);
      if (b && TWDom.hidden(b) === has) TWDom.hide(b, !has);
      if (!has && card.classList.contains("cfold") && !card.__folding) { card.classList.remove("cfold"); card.__want = false; if (b) { b.textContent = "收合"; b.setAttribute("aria-expanded", "true"); } }   /* the result went away: nothing left to keep folded */
    });
  }
  document.addEventListener("click", e => {
    const b = e.target.closest(".foldbtn");
    if (b) { const card = b.closest(".dcard"); setFold(card, !isFolded(card), true); return; }
    const card = e.target.closest(".dcard[data-fold]"); if (!card || !isFolded(card)) return;
    if (e.target.closest("button, [data-xdivload], [data-xfill]")) setFold(card, false, true);   /* pressing 分析 / 問 / 產生 opens the card before the result lands */
  }, true);
  document.addEventListener("submit", e => { const card = e.target.closest && e.target.closest(".dcard[data-fold]"); if (card && isFolded(card)) setFold(card, false, true); }, true);
  let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 120); }).observe(document.body, { subtree: true, childList: true });
  setTimeout(scan, 800);
})();
