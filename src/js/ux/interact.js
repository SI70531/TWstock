/* ======== from twplay.js ======== */
/* TWstock interaction layer: gestures, touch feedback and playable numbers / charts.
   - swipe left / right on the page switches tabs (phones and tablets), the page follows the finger
   - pull down at the top refreshes quotes and the AI notes
   - swipe a row of the stock list left to add it to / remove it from a 自選 list
   - press feedback on buttons and cards, with a short vibration where the device supports it
   - numbers roll digit by digit when a quote changes; rows of the ranking lists open a small inline chart
   - every switch (bottom pill, 分析 sub-tabs, filters) can be pressed and dragged: the highlight lifts and follows the finger
   Reads the dashboard through window.TWDash.api and drives it only by clicking its own controls. */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  const touchy = matchMedia("(hover: none), (pointer: coarse)").matches;
  let A = null;
  const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };

  /* ---------- tabs in order, and which one is on ---------- */
  const tabs = () => $$('.dtabs button[role="tab"]').filter(t => !t.hidden);
  const curIdx = () => { const s = $('.dtabs button[aria-selected="true"]'), k = s ? (s.hidden ? s.dataset.under : s.dataset.p) : ""; return Math.max(0, tabs().findIndex(t => t.dataset.p === k)); };
  const panelOn = () => $(".dpanel.on") || $(".dpanel:not([hidden])");

  /* ---------- 1. swipe between tabs ---------- */
  function swipeTabs() {
    let sx = 0, sy = 0, st = 0, dir = 0, on = false, pnl = null, edge = null;
    const skip = el => el.closest("input, textarea, select, .hm, .kchart, .ixfig, svg, .mwrap, .chips, .hmseg, .dtabs, .apppill, .pmpgrid, .plan, .tape, .ticker, [data-noswipe], .hmcard, .pal, .ctxmenu");
    document.addEventListener("touchstart", e => {
      if (e.touches.length !== 1 || skip(e.target)) { on = false; return; }
      const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); dir = 0; on = true; pnl = panelOn();
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (!on) return;
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (!dir) { if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return; dir = Math.abs(dx) > Math.abs(dy) * 1.4 ? 1 : 2; }
      if (dir !== 1 || !pnl) return;
      const i = curIdx(), n = tabs().length, blocked = (dx > 0 && i === 0) || (dx < 0 && i === n - 1);
      const k = blocked ? dx * 0.18 : dx * 0.55;
      pnl.style.transition = "none"; pnl.style.transform = `translateX(${k}px)`; pnl.style.opacity = String(1 - Math.min(Math.abs(k) / 600, 0.35));
      if (!edge) { edge = document.createElement("div"); edge.className = "swedge"; document.body.appendChild(edge); }
      const nxt = tabs()[i + (dx < 0 ? 1 : -1)];
      edge.className = "swedge " + (dx < 0 ? "r" : "l") + (Math.abs(dx) > 80 && !blocked ? " go" : "");
      edge.textContent = nxt && !blocked ? (dx < 0 ? nxt.textContent.trim() + " ›" : "‹ " + nxt.textContent.trim()) : "";
      edge.style.opacity = String(Math.min(Math.abs(dx) / 80, 1));
    }, { passive: true });
    document.addEventListener("touchend", e => {
      if (!on) return; on = false;
      if (edge) { edge.remove(); edge = null; }
      if (dir !== 1 || !pnl) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, fast = Math.abs(dx) > 50 && Date.now() - st < 280;
      const i = curIdx(), list = tabs(), j = i + (dx < 0 ? 1 : -1);
      const back = () => { pnl.style.transition = "transform .35s cubic-bezier(.2,.9,.3,1), opacity .35s"; pnl.style.transform = ""; pnl.style.opacity = ""; setTimeout(() => { pnl.style.transition = ""; }, 400); };
      if ((Math.abs(dx) > 90 || fast) && list[j]) {
        buzz(8);
        pnl.style.transition = "transform .18s cubic-bezier(.23,1,.32,1), opacity .18s"; pnl.style.transform = `translateX(${dx < 0 ? -60 : 60}px)`; pnl.style.opacity = "0";
        const old = pnl;
        setTimeout(() => { old.style.transition = ""; old.style.transform = ""; old.style.opacity = ""; list[j].click();
          const np = panelOn(); if (np && np !== old) np.animate([{ transform: `translateX(${dx < 0 ? 50 : -50}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" }); }, 170);
      } else back();
    }, { passive: true });
  }

  /* ---------- 2. pull down to refresh ---------- */
  function pullRefresh() {
    let sy = 0, on = false, d = 0, busy = false;
    const ring = document.createElement("div");
    ring.className = "ptr"; ring.setAttribute("aria-hidden", "true");   /* a gesture cue, only seen while pulling */ ring.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="14"/><path d="M18 4a14 14 0 0 1 14 14"/></svg><span>放開更新</span>';
    document.body.appendChild(ring);
    const set = v => { ring.style.transform = `translate(-50%, ${Math.min(v, 90) - 60}px) rotate(${v * 3}deg)`; ring.style.opacity = String(Math.min(v / 70, 1)); ring.classList.toggle("ready", v > 75); };
    document.addEventListener("touchstart", e => { if (busy || scrollY > 2 || e.touches.length !== 1 || e.target.closest("input, textarea, .hm, .kchart, .ixfig, .hmcard, .pal")) { on = false; return; } sy = e.touches[0].clientY; d = 0; on = true; }, { passive: true });
    document.addEventListener("touchmove", e => { if (!on) return; d = (e.touches[0].clientY - sy) * 0.5; if (d <= 0 || scrollY > 2) { set(0); return; } set(d); }, { passive: true });
    document.addEventListener("touchend", async () => {
      if (!on) return; on = false;
      if (d > 75 && A && A.refresh) {
        busy = true; buzz([10, 40, 10]); ring.classList.add("spin"); set(80);
        try { await A.refresh(); } catch (e) {}
        await new Promise(r => setTimeout(r, 500));
        ring.classList.remove("spin"); busy = false;
      }
      ring.style.transition = "transform .35s, opacity .35s"; set(0); setTimeout(() => { ring.style.transition = ""; }, 380);
    }, { passive: true });
  }

  /* ---------- 3. swipe a stock row left: add to / remove from 自選 ---------- */
  function swipeRows() {
    let row = null, sx = 0, sy = 0, dir = 0, dx = 0, tag = null;
    document.addEventListener("touchstart", e => {
      const r = e.target.closest("#dpList tr[data-code]"); row = null; if (!r || e.touches.length !== 1) return;
      row = r; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dir = 0; dx = 0;
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (!row) return;
      const t = e.touches[0]; dx = Math.min(0, t.clientX - sx); const dy = t.clientY - sy;
      if (!dir) { if (Math.abs(t.clientX - sx) < 10 && Math.abs(dy) < 10) return; dir = Math.abs(t.clientX - sx) > Math.abs(dy) * 1.3 && t.clientX < sx ? 1 : 2; }
      if (dir !== 1) { row = null; return; }
      const btn = $(".wlbtn", row), adding = !btn || btn.classList.contains("wladd");
      if (!tag) { tag = document.createElement("div"); tag.className = "rowact"; document.body.appendChild(tag); }
      const rr = row.getBoundingClientRect();
      tag.style.top = rr.top + "px"; tag.style.height = rr.height + "px"; tag.style.width = Math.max(0, -dx) + "px";
      tag.className = "rowact " + (adding ? "add" : "del") + (dx < -90 ? " go" : "");
      tag.textContent = -dx > 40 ? (adding ? "＋ 自選" : "－ 移除") : "";
      row.style.transition = "none"; row.style.transform = `translateX(${dx * 0.6}px)`;
    }, { passive: true });
    document.addEventListener("touchend", () => {
      if (!row) return;
      const r = row, go = dir === 1 && dx < -90; row = null;
      if (tag) { const t = tag; tag = null; t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 }).onfinish = () => t.remove(); }
      r.style.transition = "transform .35s cubic-bezier(.2,.9,.3,1.2)"; r.style.transform = ""; setTimeout(() => { r.style.transition = ""; }, 400);
      if (go) { buzz(12); const b = $(".wlbtn", r); if (b) b.click(); }
    }, { passive: true });
  }

  /* ---------- 4. press feedback: a springy push on buttons and cards, a tick of vibration ---------- */
  function pressFeel() {
    const SEL = "button, .btn, .chip, .dcard[role=button], .ixcard, .bd-row, .hmt, tr[data-code], .sb-row, .wcard, .pal-it";
    document.addEventListener("pointerdown", e => {
      const el = e.target.closest(SEL); if (!el || el.disabled) return;
      el.classList.add("pressing");
      if (e.pointerType !== "mouse" && el.matches("button, .btn, .chip, .apppill a, .apppill button")) buzz(6);
      const up = () => { el.classList.remove("pressing"); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
      addEventListener("pointerup", up); addEventListener("pointercancel", up);
    }, { passive: true });
  }

  /* ---------- 6. numbers roll digit by digit when a quote changes ---------- */
  function rollNumbers() {
    const SEL = ".hmc-p b";
    const seen = new WeakMap();
    const roll = el => {
      const txt = el.textContent, prev = seen.get(el);
      if (txt === prev || el.dataset.rolling) return;
      seen.set(el, txt);
      if (prev == null || prev.length !== txt.length) return;
      const up = parseFloat(txt.replace(/,/g, "")) >= parseFloat(prev.replace(/,/g, ""));
      el.dataset.rolling = "1";
      el.innerHTML = [...txt].map((c, i) => c !== prev[i] && /\d/.test(c) ? `<span class="rd ${up ? "o-up" : "o-dn"}"><i>${prev[i]}</i><i>${c}</i></span>` : c).join("");
      setTimeout(() => { if (el.querySelector(".rd")) el.textContent = txt; delete el.dataset.rolling; }, 700);
    };
    new MutationObserver(ms => ms.forEach(m => { const el = m.target.nodeType === 3 ? m.target.parentElement : m.target; if (el && el.matches && el.matches(SEL)) roll(el); }))
      .observe(document.body, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- 7. ranking rows open a small inline chart instead of leaving the page ---------- */
  function rowPeek() {
    document.addEventListener("click", async e => {
      const go = e.target.closest(".peek .pk-go"); if (go) { e.stopPropagation(); A && A.openStock(go.dataset.code); return; }
      if (e.target.closest(".peek")) { e.stopPropagation(); return; }
      const row = e.target.closest(".bd-up .bd-row, .bd-down .bd-row, .bd-flag .bd-row, .bd-strk .bd-row");
      if (!row || !A) return;
      e.stopPropagation(); e.preventDefault();
      const open = row.nextElementSibling && row.nextElementSibling.classList.contains("peek") ? row.nextElementSibling : null;
      $$("#dpOverview .peek").forEach(p => { p.animate([{ opacity: 1, maxHeight: p.offsetHeight + "px" }, { opacity: 0, maxHeight: "0px" }], { duration: 220, easing: "cubic-bezier(.23,1,.32,1)" }).onfinish = () => p.remove(); });
      $$("#dpOverview .bd-row.peeking").forEach(r => r.classList.remove("peeking"));
      if (open) return;
      const s = A.DB.by.get(row.dataset.code); if (!s) return;
      row.classList.add("peeking"); buzz(6);
      const pk = document.createElement("div"); pk.className = "peek";
      const d = A.dig(s.price), tn = A.tone(s.chg);
      pk.innerHTML = `<div class="pk-chart"><svg viewBox="0 0 300 90" preserveAspectRatio="none"><path class="pk-ln" d=""/></svg><span class="pk-read sub">載入近 3 個月走勢…</span></div>
        <div class="pk-kv"><span>成交價</span><b class="${tn}">${A.fmt(s.price, d)}</b><span>漲跌幅</span><b class="${tn}">${A.pct(s.pct)}</b><span>成交量</span><b>${A.fmt(s.vol)} 張</b></div>
        <button type="button" class="btn pk-go" data-code="${A.esc(s.code)}">看個股 →</button>`;
      row.after(pk);
      pk.animate([{ opacity: 0, maxHeight: "0px" }, { opacity: 1, maxHeight: "200px" }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" });
      /* about 3 months of closes, drawn left to right; drag a finger across to read a day */
      try {
        const got = await A.loadHist(s.code), h = A.HIST.get(s.code), cs = (Array.isArray(got) ? got : h && h.cs ? h.cs : []).slice(-63);
        if (cs.length < 2 || !pk.isConnected) throw 0;
        const cl = cs.map(c => c[4]), lo = Math.min(...cl), hi = Math.max(...cl), X = i => i / (cl.length - 1) * 300, Y = v => 84 - (v - lo) / (hi - lo || 1) * 78;
        const ln = $(".pk-ln", pk), rd = $(".pk-read", pk), svg = $("svg", pk);
        ln.setAttribute("d", cl.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(""));
        ln.classList.add(cl[cl.length - 1] >= cl[0] ? "up" : "down");
        const L = ln.getTotalLength(); ln.style.strokeDasharray = L; ln.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 800, easing: "ease-out", fill: "backwards" });
        const base = `近 3 個月 ${A.pct((cl[cl.length - 1] / cl[0] - 1) * 100)}`; rd.textContent = base;
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle"); dot.setAttribute("r", "3.5"); dot.setAttribute("class", "pk-dot"); dot.style.display = "none"; svg.appendChild(dot);
        const mv = ev => { const b = svg.getBoundingClientRect(), i = Math.round(Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width)) * (cl.length - 1));
          dot.style.display = ""; dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(cl[i])); rd.textContent = `${cs[i][0] ? String(cs[i][0]).replace(/^(\d{4})(\d{2})(\d{2})$/, "$2/$3") : ""}　${A.fmt(cl[i], d)}`; };
        svg.addEventListener("pointermove", mv); svg.addEventListener("pointerdown", mv);
        svg.addEventListener("pointerleave", () => { dot.style.display = "none"; rd.textContent = base; });
      } catch (err) { const rd = $(".pk-read", pk); if (rd) rd.textContent = "沒有走勢資料"; }
    }, true);
  }

  /* ---------- 6. every switch can be pressed and dragged: the highlight lifts like glass and follows the finger,
     the segment under it lights up, and letting go picks it (a plain tap still works as before) ---------- */
  const SEGS = [[".apppill", ".ap-item", ".ap-hl"], [".anasub", "[data-sub]", ":scope > i"], [".hmseg", "button", ":scope > i"], [".dtabs", 'button[role="tab"]', null]];
  function dragSeg() {
    document.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse" && e.button) return;
      let box = null, itemSel, hlSel;
      for (const [b, i, h] of SEGS) { const x = e.target.closest(b); if (x) { box = x; itemSel = i; hlSel = h; break; } }
      if (!box) return;
      const btn = e.target.closest(itemSel); if (!btn || !box.contains(btn)) return;
      const items = () => $$(itemSel, box).filter(b => !b.hidden && b.offsetWidth), hl = hlSel ? $(hlSel, box) : null;
      const isCur = b => ["aria-selected", "aria-pressed", "aria-current"].some(a => b.getAttribute(a) === "true");
      const id = e.pointerId, x0 = e.clientX; let moved = false, hot = btn, lastX = x0;
      if (isCur(btn)) box.classList.add("lift");
      const under = x => { const it = items(); let best = it[0], bd = 1e9; it.forEach(b => { const r = b.getBoundingClientRect(), d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0; if (d < bd) { bd = d; best = b; } }); return best; };
      const snap = b => { if (!hl || !b) return; hl.style.width = b.offsetWidth + "px"; hl.style.transform = `translateX(${b.offsetLeft}px)`; };
      const light = b => { if (b === hot) return; $$(".hot", box).forEach(n => n.classList.remove("hot")); hot = b; b.classList.add("hot"); buzz(6); };
      const mv = ev => {
        if (ev.pointerId !== id) return; lastX = ev.clientX;
        if (!moved && Math.abs(ev.clientX - x0) > 5) { moved = true; box.classList.add("dragging"); box.classList.remove("lift"); }
        if (!moved) return;
        const it = items(), b = under(ev.clientX), br = box.getBoundingClientRect();
        light(b);
        if (hl) { const w = b.offsetWidth, lo = it[0].offsetLeft, hi = it[it.length - 1].offsetLeft + it[it.length - 1].offsetWidth - w;
          hl.style.width = w + "px"; hl.style.transform = `translateX(${Math.max(lo, Math.min(hi, ev.clientX - br.left + box.scrollLeft - w / 2))}px)`; }
        if (!hl && b !== btn && ev.pointerType) { /* no highlight to drag (top tabs): just preview */ }
      };
      const end = ev => {
        if (ev.pointerId !== id) return;
        removeEventListener("pointermove", mv); removeEventListener("pointerup", end); removeEventListener("pointercancel", end);
        box.classList.remove("lift", "dragging"); $$(".hot", box).forEach(n => n.classList.remove("hot"));
        if (!moved) return;
        const t = ev.type === "pointercancel" ? btn : under(ev.clientX != null ? ev.clientX : lastX);
        const stop = c => { if (c.isTrusted) { c.stopPropagation(); c.preventDefault(); } };
        addEventListener("click", stop, true); setTimeout(() => removeEventListener("click", stop, true), 80);
        snap(t); if (t && ev.type !== "pointercancel") t.click();
      };
      addEventListener("pointermove", mv); addEventListener("pointerup", end); addEventListener("pointercancel", end);
    });
  }

  function boot() {
    A = window.TWDash && window.TWDash.api;
    pressFeel(); rollNumbers(); rowPeek(); dragSeg();
    if (touchy) { swipeTabs(); pullRefresh(); swipeRows(); }
  }
  if (window.TWDash) boot(); else document.addEventListener("twdash:ready", boot, { once: true });
})();

/* ======== from twfx.js ======== */
/* TWstock finishing touches: direction-aware page transitions, touch gestures (swipe between pages, swipe a list row,
   pull the stock page down to go back), limit-up / new-high effects. Everything is layered on window.TWDash.api. */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  let A = null, prevTab = null;
  const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };
  const tabIds = () => $$(".dtabs [data-p]").map(b => b.dataset.p).filter(p => p !== "dpStock");

  /* ---------- page transitions: the new page slides in from the side it sits on in the menu ---------- */
  function slideIn(cur) {
    const old = prevTab; prevTab = cur;
    const t = tabIds(), a = t.indexOf(old), b = t.indexOf(cur);
    if (!old || old === cur || a < 0 || b < 0) return;
    const p = document.getElementById(cur); if (!p) return;
    const dir = b > a ? 1 : -1;
    p.animate([{ transform: `translateX(${dir * 46}px) scale(.985)`, opacity: 0, filter: "blur(6px)" }, { transform: "none", opacity: 1, filter: "none" }], { duration: 520, easing: "cubic-bezier(.16,1,.3,1)" });
    const sw = document.createElement("i"); sw.className = "fxsweep"; sw.style.setProperty("--d", dir); document.body.appendChild(sw);
    sw.animate([{ transform: `translateX(${-dir * 100}%)`, opacity: .9 }, { transform: `translateX(${dir * 100}%)`, opacity: 0 }], { duration: 620, easing: "cubic-bezier(.4,0,.2,1)" }).onfinish = () => sw.remove();
  }

  /* ---------- touch gestures ---------- */
  const NOSW = ".hm, .cbox, .kchart, .xscroll, input, textarea, select, .pal, .setdlg, .kbcard, .ixdetail, .cpbar, .lsub, .anasub, .dtabs, .sfind, [data-noswipe], .hmcard";
  const scrollsX = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { const ox = getComputedStyle(n).overflowX; if ((ox === "auto" || ox === "scroll") && n.scrollWidth > n.clientWidth + 4) return true; } return false; };
  let g = null, hint = null, pull = null;
  const ensureHint = () => { if (!hint) { hint = document.createElement("div"); hint.className = "swfx"; document.body.appendChild(hint); } return hint; };
  const toast = txt => {
    const t = document.createElement("div"); t.className = "fxtoast"; t.textContent = txt; document.body.appendChild(t);
    t.animate([{ opacity: 0, transform: "translate(-50%, 14px) scale(.9)" }, { opacity: 1, transform: "translate(-50%, 0) scale(1)", offset: .2 }, { opacity: 1, transform: "translate(-50%, 0)", offset: .8 }, { opacity: 0, transform: "translate(-50%, -8px)" }], { duration: 1500 }).onfinish = () => t.remove();
  };
  function resetRow(tr) { if (!tr) return; const cur = tr.style.transform; tr.style.transform = ""; tr.animate([{ transform: cur || "none" }, { transform: "none" }], { duration: 360, easing: "cubic-bezier(.16,1,.3,1)" }); }
  function hideHint() { if (!hint) return; const h = hint; hint = null; h.animate([{ opacity: +h.style.opacity || 1 }, { opacity: 0 }], { duration: 200 }).onfinish = () => h.remove(); }
  function start(e) {
    if (e.touches.length !== 1) { g = null; return; }
    const t = e.touches[0], el = e.target;
    g = { x: t.clientX, y: t.clientY, t: Date.now(), mode: null, row: el.closest && el.closest("#dpList .mtbl tbody tr[data-code]"), no: !!(el.closest && el.closest(NOSW)) || scrollsX(el), tab: A.tabNow() };
  }
  function move(e) {
    if (!g) return;
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.mode && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) g.mode = Math.abs(dx) > Math.abs(dy) * 1.5 ? "h" : "v";
    if (g.mode === "h" && g.row && !g.no) {
      const r = g.row.getBoundingClientRect(), k = Math.min(1, Math.abs(dx) / 110), code = g.row.dataset.code;
      g.row.style.transform = `translateX(${(dx * 0.55).toFixed(1)}px)`;
      const h = ensureHint(); h.style.cssText = `top:${r.top}px;height:${r.height}px;left:${r.left}px;width:${r.width}px;opacity:${(0.25 + k * 0.75).toFixed(2)}`;
      const inW = (A.watch() || []).includes(code);
      h.dataset.side = dx < 0 ? "l" : "r"; h.dataset.ready = k >= 1 ? "1" : "";
      h.innerHTML = dx < 0 ? `<span>${inW ? "☆ 移除自選" : "★ 加入自選"}</span>` : `<span>看個股 →</span>`;
    } else if (g.mode === "v" && g.tab === "dpStock" && dy > 0 && scrollY <= 0 && !g.no && $("#dpStock .sback:not([hidden])")) {
      const p = $("#dpStock"), k = Math.min(1, dy / 130);
      p.style.transform = `translateY(${(dy * 0.45).toFixed(1)}px) scale(${(1 - k * 0.03).toFixed(3)})`; p.style.opacity = (1 - k * 0.35).toFixed(2);
      if (!pull) { pull = document.createElement("div"); pull.className = "fxpull"; pull.innerHTML = `<i></i><span></span>`; document.body.appendChild(pull); }
      pull.style.opacity = Math.min(1, dy / 60).toFixed(2); pull.style.transform = `translate(-50%, ${Math.min(dy * 0.5, 70).toFixed(0)}px)`; pull.dataset.ready = k >= 1 ? "1" : "";
      $("span", pull).textContent = k >= 1 ? "放開返回" : "下拉返回"; $("i", pull).style.transform = `rotate(${(k * 180).toFixed(0)}deg)`;
    }
  }
  function end(e) {
    const s = g; g = null; if (!s) return;
    const t = (e.changedTouches && e.changedTouches[0]) || { clientX: s.x, clientY: s.y }, dx = t.clientX - s.x, dy = t.clientY - s.y, dt = Date.now() - s.t;
    if (s.mode === "h" && s.row) {
      const code = s.row.dataset.code; hideHint();
      if (Math.abs(dx) > 110) {
        buzz(12);
        if (dx < 0) { const on = A.rowStar(code); const nm = (A.DB.by.get(code) || {}).name || code; toast(on ? `★ 已加入自選：${nm}` : `☆ 已移出自選：${nm}`); resetRow($(`#dpList .mtbl tbody tr[data-code="${code}"]`) || s.row); }
        else { s.row.style.transform = ""; A.openStock(code, s.row); }
      } else resetRow(s.row);
      return;
    }
    if (pull || $("#dpStock").style.transform) {
      const p = $("#dpStock"), ready = dy > 130; if (pull) { const x = pull; pull = null; x.animate([{ opacity: +x.style.opacity || 1 }, { opacity: 0 }], { duration: 220 }).onfinish = () => x.remove(); }
      const cur = p.style.transform; p.style.transform = ""; p.style.opacity = "";
      if (cur) p.animate([{ transform: cur, opacity: 0.7 }, { transform: "none", opacity: 1 }], { duration: 360, easing: "cubic-bezier(.16,1,.3,1)" });
      if (ready) { buzz(12); A.goBackNow(); }
      return;
    }
    if (s.mode === "h" && !s.no && s.tab !== "dpStock" && Math.abs(dx) > 90 && Math.abs(dy) < 55 && dt < 700) {
      const ids = tabIds(), i = ids.indexOf(s.tab), n = i + (dx < 0 ? 1 : -1);
      if (i >= 0 && n >= 0 && n < ids.length) { buzz(10); A.openTab(ids[n]); }
    }
  }

  /* ---------- 創 60 日新高 on the stock page ---------- */
  function newHigh() {
    if (A.tabNow() !== "dpStock") return;
    const code = A.code(), h = A.HIST.get(code), s = A.DB.by.get(code), box = $("#dpStock .stitle");
    if (!box || !h || !h.cs || !s || !(s.price > 0)) return;
    const prior = h.cs.slice(-61, -1).map(b => b[2]).filter(Number.isFinite);
    const is = prior.length >= 40 && s.price >= Math.max(...prior), tag = $(".nhtag", box);
    if (is && !tag) { const t = document.createElement("span"); t.className = "nhtag"; t.textContent = "▲ 創 60 日新高"; box.appendChild(t); t.animate([{ opacity: 0, transform: "scale(.4) rotate(-8deg)" }, { opacity: 1, transform: "scale(1.15)", offset: .6 }, { opacity: 1, transform: "none" }], { duration: 640, easing: "cubic-bezier(.2,.9,.3,1)" }); }
    else if (!is && tag) tag.remove();
  }

  function boot() {
    if (A) return; A = window.TWDash && window.TWDash.api; if (!A) return;
    prevTab = A.tabNow();
    document.addEventListener("twdash:tab", e => slideIn(e.detail));
    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchmove", move, { passive: true });
    document.addEventListener("touchend", end, { passive: true });
    document.addEventListener("touchcancel", () => { if (g && g.row) resetRow(g.row); g = null; hideHint(); }, { passive: true });
    ["twdash:live", "twdash:list"].forEach(n => document.addEventListener(n, () => setTimeout(newHigh, 0))); newHigh();
  }
  document.addEventListener("twdash:ready", boot);
  if (window.TWDash && window.TWDash.api) boot();
})();

/* ======== from twfx2.js ======== */
/* TWstock interaction layer 2: preview card (hover / long-press), drag to reorder the watchlist,
   customisable 總覽 layout, and the compact bar that follows you down the stock page. */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let A = null;
  const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };

  /* ---------- a vertical drag-to-reorder helper: the others slide out of the way, the dropped item settles into its slot ---------- */
  function dragSort(down, item, getItems, commit) {
    const items = getItems(), from = items.indexOf(item); if (from < 0) return;
    const rects = items.map(el => el.getBoundingClientRect()), me = rects[from], startY = down.clientY, h = me.height;
    const gap = rects[from + 1] ? rects[from + 1].top - me.bottom : rects[from - 1] ? me.top - rects[from - 1].bottom : 0;
    const handle = down.currentTarget || down.target; let to = from, dead = false, moved = false;
    try { handle.setPointerCapture(down.pointerId); } catch (e) {}
    item.classList.add("fxdrag"); items.forEach(el => { if (el !== item) el.style.transition = "transform .28s cubic-bezier(.16,1,.3,1)"; });
    buzz(8);
    const move = e => {
      if (Math.abs(e.clientY - startY) > 4) moved = true;
      const dy = Math.max(rects[0].top - me.top, Math.min(rects[rects.length - 1].bottom - me.bottom, e.clientY - startY));
      item.style.transform = `translateY(${dy}px) scale(1.02)`;
      const mid = me.top + dy + h / 2;
      to = from; rects.forEach((r, i) => { if (i < from && mid <= r.top + r.height / 2 + 1) to = Math.min(to, i); if (i > from && mid >= r.top + r.height / 2 - 1) to = Math.max(to, i); });
      items.forEach((el, i) => { if (el === item) return; const sh = (from < to && i > from && i <= to) ? -(h + gap) : (from > to && i < from && i >= to) ? (h + gap) : 0; el.style.transform = sh ? `translateY(${sh}px)` : ""; });
    };
    const up = () => {
      if (dead) return; dead = true;
      handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); handle.removeEventListener("pointercancel", up);
      if (!moved) { items.forEach(el => { el.style.transition = ""; el.style.transform = ""; el.classList.remove("fxdrag"); }); return; }   /* a tap: let the click open the menu */
      const noClick = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener("click", noClick, true); setTimeout(() => document.removeEventListener("click", noClick, true), 450);   /* letting go is not a tap on the row */
      const slot = (to > from ? rects[to].bottom - me.bottom : to < from ? rects[to].top - me.top : 0);
      item.style.transition = "transform .3s cubic-bezier(.34,1.4,.5,1)"; item.style.transform = `translateY(${slot}px)`; buzz(6);
      setTimeout(() => {
        items.forEach(el => { el.style.transition = "none"; el.style.transform = ""; el.classList.remove("fxdrag"); });
        const order = items.slice(); order.splice(from, 1); order.splice(to, 0, item);
        if (to !== from) commit(order);
        requestAnimationFrame(() => items.forEach(el => { el.style.transition = ""; }));
      }, 320);
    };
    handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", up); handle.addEventListener("pointercancel", up);
  }

  /* ---------- the watchlist rows: drag the grip ---------- */
  document.addEventListener("pointerdown", e => {
    const grip = e.target.closest && e.target.closest(".dgrip"); if (!grip || !A || e.button > 0) return;
    const tr = grip.closest("tr[data-code]"), tb = tr && tr.closest("tbody"); if (!tb || !A.canSort()) return;
    e.preventDefault(); e.stopPropagation();
    dragSort({ clientY: e.clientY, pointerId: e.pointerId, currentTarget: grip }, tr, () => $$("tr[data-code]", tb), order => {
      const seen = order.map(r => r.dataset.code), rest = A.listCodes().filter(c => !seen.includes(c));
      A.setOrder(seen.concat(rest));
    });
  }, true);

  /* the same reorder by keys (↑ ↓ on the grip) or by a tap on it */
  function moveRow(code, step) {
    const tr = $(`#dpList tr[data-code="${code}"]`), tb = tr && tr.closest("tbody"); if (!tb || !A.canSort()) return;
    const seen = $$("tr[data-code]", tb).map(r => r.dataset.code), from = seen.indexOf(code), to = Math.max(0, Math.min(seen.length - 1, step === "top" ? 0 : from + step));
    if (from < 0 || to === from) return;
    seen.splice(from, 1); seen.splice(to, 0, code);
    A.setOrder(seen.concat(A.listCodes().filter(c => !seen.includes(c))));
    const g = $(`#dpList tr[data-code="${code}"] .dgrip`); if (g) g.focus();
    window.twSay(`已移到第 ${to + 1} 個`);
  }
  document.addEventListener("click", e => {
    const grip = e.target.closest && e.target.closest(".dgrip"); if (!grip || !A) return;
    e.preventDefault(); e.stopPropagation();   /* not a tap on the row: the stock does not open */
    const code = grip.closest("tr[data-code]").dataset.code;
    window.twMoveMenu(grip, "調整順序", [["上移", () => moveRow(code, -1)], ["下移", () => moveRow(code, 1)], ["移到最上面", () => moveRow(code, "top")]]);
  }, true);
  document.addEventListener("keydown", e => {
    const grip = e.target.closest && e.target.closest(".dgrip"); if (!grip || !A || !/^(ArrowUp|ArrowDown)$/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    moveRow(grip.closest("tr[data-code]").dataset.code, e.key === "ArrowUp" ? -1 : 1);
  }, true);

  /* ---------- a small chart of the last ~40 trading days ---------- */
  const BARS = new Map();
  const ym = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0");
  function bars(code) {
    const h = A.HIST.get(code); if (h && h.cs && h.cs.length) return Promise.resolve(h.cs.slice(-45));
    if (BARS.has(code)) return BARS.get(code);
    const now = new Date(), prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const pr = Promise.all([A.histMonth(code, ym(prev), true), A.histMonth(code, ym(now), false)]).then(([a, b]) => [...a, ...b].slice(-45), e => { BARS.delete(code); throw e; });
    BARS.set(code, pr); return pr;
  }
  function spark(cs, w, h) {
    const v = cs.map(b => b[4]), lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1, n = v.length - 1 || 1;
    const X = i => (i / n * (w - 8) + 4).toFixed(1), Y = x => (h - 6 - (x - lo) / sp * (h - 14)).toFixed(1);
    const d = v.map((x, i) => (i ? "L" : "M") + X(i) + " " + Y(x)).join(""), up = v[v.length - 1] >= v[0], hi_i = v.indexOf(hi), lo_i = v.indexOf(lo);
    return { hi, lo, up, svg: `<svg class="pkspark ${up ? "up" : "down"}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="${d}L${X(n)} ${h}L${X(0)} ${h}Z"/><path class="ln" pathLength="1" d="${d}"/><circle cx="${X(v.length - 1)}" cy="${Y(v[v.length - 1])}" r="3.2"/><circle class="mx" cx="${X(hi_i)}" cy="${Y(hi)}" r="2"/><circle class="mn" cx="${X(lo_i)}" cy="${Y(lo)}" r="2"/></svg>` };
  }
  async function fillSpark(host, code) {
    host.innerHTML = `<p class="sub">載入走勢…</p>`;
    try {
      const cs = await bars(code); if (!host.isConnected) return;
      if (!cs || cs.length < 5) { host.innerHTML = `<p class="sub">走勢讀不到資料。</p>`; return; }
      const r = spark(cs, 260, 64), f = A.fmt;
      host.innerHTML = r.svg + `<div class="pkrng"><span>近 ${cs.length} 日低 <b>${f(r.lo, A.dig(r.lo))}</b></span><span>高 <b>${f(r.hi, A.dig(r.hi))}</b></span><span class="${A.tone(cs[cs.length - 1][4] - cs[0][4])}">${A.pct((cs[cs.length - 1][4] / cs[0][4] - 1) * 100)}</span></div>`;
      const ln = $(".ln", host); if (ln) ln.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 800, easing: "ease-out", fill: "backwards" });
      const ar = $(".ar", host); if (ar) ar.animate([{ opacity: 0 }, { opacity: 0.14 }], { duration: 700, delay: 500, fill: "backwards" });
    } catch (e) { if (host.isConnected) host.innerHTML = `<p class="sub">走勢讀不到資料（${esc(A.whyOf(e))}）。</p>`; }
  }

  /* hover preview (mouse): rest on a stock for half a second */
  let pk = null, pkT = 0, pkFor = null;
  const PKSEL = "#dash tr[data-code], .sb-row[data-code], .instrow[data-code], .wcard[data-code]";
  function pkHide() { clearTimeout(pkT); pkFor = null; if (!pk) return; const el = pk; pk = null; el.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.96)" }], { duration: 140, fill: "forwards" }).onfinish = () => el.remove(); }
  function pkShow(code, x, y) {
    const s = A.DB.by.get(code); if (!s) return;
    const t = A.tone(s.chg), d = A.dig(s.price);
    const el = document.createElement("div"); el.className = "fxpeek";
    el.innerHTML = `<div class="pkh"><b>${esc(s.name)}</b><i>${esc(code)}</i></div><div class="pkp"><strong class="${t}">${Number.isFinite(s.price) ? A.fmt(s.price, d) : "—"}</strong><em class="${t}">${Number.isFinite(s.pct) ? A.pct(s.pct) : ""}</em></div><div class="pkc"></div>
      <div class="pkv"><span>成交量 <b>${A.fmt(s.vol)} 張</b></span>${Number.isFinite(s.open) ? `<span>開 <b>${A.fmt(s.open, d)}</b></span>` : ""}</div>`;
    document.body.appendChild(el); pk = el;
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 18)) + "px"; el.style.top = Math.max(8, Math.min(innerHeight - h - 8, y + 14)) + "px";
    el.animate([{ opacity: 0, transform: "translateY(8px) scale(.94)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "none" }], { duration: 300, easing: "cubic-bezier(.16,1,.3,1)" });
    fillSpark($(".pkc", el), code);
  }
  document.addEventListener("pointerover", e => {
    if (!A || e.pointerType !== "mouse") return;
    const el = e.target.closest && e.target.closest(PKSEL); if (!el) return;
    if (pkFor === el) return; pkHide(); pkFor = el;
    const x = e.clientX, y = e.clientY;
    pkT = setTimeout(() => { if (pkFor === el && el.isConnected && !el.closest(".fxdrag")) pkShow(el.dataset.code, x, y); }, 520);
  });
  document.addEventListener("pointerout", e => { if (e.pointerType !== "mouse" || !pkFor) return; const to = e.relatedTarget; if (to && pkFor.contains(to)) return; if (to && to.closest && to.closest(".fxpeek")) return; pkHide(); });
  ["pointerdown", "wheel", "keydown", "scroll"].forEach(ev => addEventListener(ev, () => { if (pk || pkFor) pkHide(); }, { passive: true, capture: true }));

  /* touch long-press: the context menu gets the same little chart */
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (!(n instanceof Element) || !n.classList.contains("ctxmenu")) return;
    const code = ($(".cx-h i", n) || {}).textContent; if (!code || !A) return;
    const host = document.createElement("div"); host.className = "pkc cxpk"; $(".cx-h", n).after(host); fillSpark(host, code);
    const r = n.getBoundingClientRect(); if (r.bottom > innerHeight - 8) n.style.top = Math.max(8, innerHeight - n.offsetHeight - 8) + "px";
  }))).observe(document.body, { childList: true });

  /* ---------- 總覽 layout: reorder and hide whole blocks ---------- */
  const OV = [["ixgrid", "四大指數與國際指數"], ["mstrip", "市場概況"], ["bd-vol", "成交量前 10"], ["bd-lim", "漲停／跌停"], ["bs", "期現貨價差"], ["wd", "國際行情"]];
  const blk = (k, panel) => $(":scope > ." + k, panel) || $(":scope > .board3 > ." + k + ", :scope > .board2 > ." + k, panel);
  const OK = "twmain-ovl";
  const ovSet = () => { const o = A.store.get(OK, null) || {}; return { order: Array.isArray(o.order) ? o.order : [], hide: Array.isArray(o.hide) ? o.hide : [] }; };
  function ovApply() {
    const panel = $("#dpOverview"); if (!panel) return;
    const S = ovSet(), order = [...S.order.filter(k => OV.some(x => x[0] === k)), ...OV.map(x => x[0]).filter(k => !S.order.includes(k))];
    const editing = panel.classList.contains("fxedit");
    order.forEach((k, i) => { const el = blk(k, panel); if (!el) return; el.style.order = (i + 1) * 10; el.classList.toggle("fxhid", S.hide.includes(k)); el.classList.toggle("fxdim", editing && S.hide.includes(k)); });
    const ix = $(":scope > .ixdetail", panel); if (ix) ix.style.order = (order.indexOf("ixgrid") + 1) * 10 + 5;
  }
  /* dragging a block in a grid (two across): it follows the finger, the block under it lights up, and on release they trade places with a smooth slide */
  function dragGrid(down, handle, item, getItems, commit) {
    const items = getItems(), from = items.indexOf(item); if (from < 0) return;
    const rects = items.map(el => el.getBoundingClientRect()), sx = down.clientX, sy = down.clientY; let tgt = null, dead = false, moved = false;
    try { handle.setPointerCapture(down.pointerId); } catch (e) {}
    item.classList.add("fxdrag"); buzz(8);
    const at = (x, y) => items.find((el, i) => i !== from && x >= rects[i].left && x <= rects[i].right && y >= rects[i].top && y <= rects[i].bottom) || null;
    const move = e => {
      if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 4) moved = true;
      item.style.transform = `translate(${e.clientX - sx}px, ${e.clientY - sy}px) scale(1.03)`;
      const t = at(e.clientX, e.clientY); if (t !== tgt) { if (tgt) tgt.classList.remove("fxtarget"); tgt = t; if (t) { t.classList.add("fxtarget"); buzz(4); } }
    };
    const up = () => {
      if (dead) return; dead = true;
      if (moved) { const noClick = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener("click", noClick, true); setTimeout(() => document.removeEventListener("click", noClick, true), 450); }
      handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); handle.removeEventListener("pointercancel", up);
      if (tgt) tgt.classList.remove("fxtarget");
      item.style.transform = ""; item.classList.remove("fxdrag");
      if (tgt) {
        const before = items.map(el => el.getBoundingClientRect()), order = items.slice(); order.splice(from, 1); order.splice(order.indexOf(tgt) + (items.indexOf(tgt) > from ? 1 : 0), 0, item);
        commit(order); buzz(6);
        items.forEach((el, i) => { const r = el.getBoundingClientRect(), o = before[i], dx = o.left - r.left, dy = o.top - r.top; if (dx || dy) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" }); });
      }
    };
    handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", up); handle.addEventListener("pointercancel", up);
  }

  /* iOS-style edit mode: the real blocks jiggle, each gets a − / ＋ badge to hide or show it and a grip to drag it to a new place; 完成 sits at the bottom */
  function ovEditor() {
    const panel = $("#dpOverview"); if (!panel) return;
    if (panel.classList.contains("fxedit")) { closeEditor(); return; }
    panel.classList.add("fxedit");
    const blocks = () => OV.map(([k]) => blk(k, panel)).filter(Boolean).sort((a, b) => (+a.style.order || 0) - (+b.style.order || 0));
    const save = () => { const bs = blocks(), o = { order: bs.map(b => OV.find(([k]) => b.classList.contains(k))[0]), hide: bs.filter(b => b.classList.contains("fxdim")).map(b => OV.find(([k]) => b.classList.contains(k))[0]) }; A.store.set(OK, o); ovApply(); };
    const S = ovSet();
    OV.forEach(([k, name], n) => {
      const el = blk(k, panel); if (!el) return;
      el.classList.add("fxjig"); el.style.setProperty("--jd", (-n * 0.11).toFixed(2) + "s");
      el.insertAdjacentHTML("afterbegin", `<button type="button" class="fxbadge" aria-label="隱藏或顯示：${name}">−</button><button type="button" class="fxgrip" aria-label="排序 ${name}：按方向鍵移動，或按下開選單">⠿</button>`);
      const bd = $(".fxbadge", el); bd.animate([{ transform: "scale(0)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }], { duration: 380, delay: 80 + n * 60, fill: "backwards", easing: "cubic-bezier(.34,1.56,.64,1)" });
      if (S.hide.includes(k)) { el.classList.add("fxdim"); bd.textContent = "＋"; bd.classList.add("add"); }
    });
    ovApply();
    const shift = (el, step) => {
      const bs = blocks(), i = bs.indexOf(el), j = Math.max(0, Math.min(bs.length - 1, i + step)); if (j === i) return;
      bs.splice(i, 1); bs.splice(j, 0, el); bs.forEach((b, n) => { b.style.order = (n + 1) * 10; }); save();
      const g = $(":scope > .fxgrip", el); if (g) { g.focus({ preventScroll: true }); el.scrollIntoView({ block: "nearest" }); }
      window.twSay(`已移到第 ${j + 1} 個`);
    };
    panel.addEventListener("keydown", panel._fxk = e => {
      const g = e.target.closest(".fxgrip"); if (!g || !/^Arrow/.test(e.key)) return;
      e.preventDefault(); e.stopPropagation(); shift(g.parentElement, /Up|Left/.test(e.key) ? -1 : 1);
    });
    panel.addEventListener("click", panel._fxc = e => {
      const grip = e.target.closest(".fxgrip"); if (grip) { e.preventDefault(); e.stopPropagation(); const el = grip.parentElement; window.twMoveMenu(grip, "調整順序", [["往前移", () => shift(el, -1)], ["往後移", () => shift(el, 1)]]); return; }
      const bd = e.target.closest(".fxbadge"); if (!bd) return; e.preventDefault(); e.stopPropagation();
      const el = bd.parentElement, off = !el.classList.contains("fxdim");
      el.classList.toggle("fxdim", off); bd.textContent = off ? "＋" : "−"; bd.classList.toggle("add", off);
      bd.animate([{ transform: "scale(.6)" }, { transform: "scale(1.2)" }, { transform: "scale(1)" }], { duration: 300, easing: "cubic-bezier(.34,1.56,.64,1)" });
      save();
    }, true);
    panel.addEventListener("pointerdown", panel._fxp = e => {
      const g = e.target.closest(".fxgrip"); if (!g || e.button > 0) return; e.preventDefault();
      const el = g.parentElement; panel.classList.add("fxdragging"); const endDrag = () => { setTimeout(() => panel.classList.remove("fxdragging"), 340); document.removeEventListener("pointerup", endDrag, true); document.removeEventListener("pointercancel", endDrag, true); }; document.addEventListener("pointerup", endDrag, true); document.addEventListener("pointercancel", endDrag, true);
      dragGrid(e, g, el, blocks, order => { order.forEach((b, i) => { b.style.order = (i + 1) * 10; }); save(); });
    });
    const bar = document.createElement("div"); bar.className = "fxdonebar"; bar.innerHTML = `<span>拖曳 ⠿ 排序，點 − 隱藏</span><button type="button" class="btn fxdone">完成</button>`;
    document.body.appendChild(bar); bar.addEventListener("click", e => { if (e.target.closest(".fxdone")) closeEditor(); });
    bar.animate([{ opacity: 0, transform: "translate(-50%, 24px)" }, { opacity: 1, transform: "translate(-50%, 0)" }], { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" });
  }
  function closeEditor() {
    const panel = $("#dpOverview"); if (!panel) return;
    panel.removeEventListener("click", panel._fxc, true); panel.removeEventListener("pointerdown", panel._fxp); panel.removeEventListener("keydown", panel._fxk);
    panel.classList.remove("fxedit"); ovApply();
    $$(".fxjig", panel).forEach(el => { el.classList.remove("fxjig"); $$(":scope > .fxbadge, :scope > .fxgrip", el).forEach(x => x.remove()); });
    const bar = $(".fxdonebar"); if (bar) bar.animate([{ opacity: 1, transform: "translate(-50%, 0)" }, { opacity: 0, transform: "translate(-50%, 24px)" }], { duration: 240, fill: "forwards", easing: "cubic-bezier(.23,1,.32,1)" }).onfinish = () => bar.remove();
  }
  function ovButton() {
    const panel = $("#dpOverview"); if (!panel || $(":scope > .fxovbtn", panel)) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "chip fxovbtn"; b.style.order = 9999; b.textContent = "⇅ 自訂總覽"; b.addEventListener("click", ovEditor); panel.appendChild(b);
  }
  document.addEventListener("twdash:overview-edit", ovEditor);

  /* ---------- the compact bar that follows you down the stock page ---------- */
  let mini = null;
  function miniBar() {
    const on = A.tabNow() === "dpStock", head = $("#dpStock .shead");
    const show = on && head && head.getBoundingClientRect().bottom < 56;
    if (show && !mini) {
      mini = document.createElement("div"); mini.className = "fxmini"; mini.setAttribute("role", "button"); mini.setAttribute("aria-label", "回到頂端"); document.body.appendChild(mini);
      mini.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
      mini.animate([{ transform: "translate(-50%, -140%)", opacity: 0 }, { transform: "translate(-50%, 0)", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
    }
    if (!show && mini) { const el = mini; mini = null; el.animate([{ transform: "translate(-50%, 0)", opacity: 1 }, { transform: "translate(-50%, -140%)", opacity: 0 }], { duration: 260, fill: "forwards", easing: "cubic-bezier(.23,1,.32,1)" }).onfinish = () => el.remove(); }
    if (mini) {
      const s = A.DB.by.get(A.code()); if (!s) return;
      const t = A.tone(s.chg), html = `<b>${esc(s.name)}</b><i>${esc(s.code)}</i><strong class="${t}">${Number.isFinite(s.price) ? A.fmt(s.price, A.dig(s.price)) : "—"}</strong><em class="${t}">${Number.isFinite(s.pct) ? A.pct(s.pct) : ""}</em>`;
      if (mini.dataset.h !== html) { mini.dataset.h = html; mini.innerHTML = html; }
    }
  }

  function boot() {
    if (A) return; A = window.TWDash && window.TWDash.api; if (!A) return;
    ovApply(); ovButton();
    ["twdash:live", "twdash:list", "twdash:tab", "twdash:chart"].forEach(n => document.addEventListener(n, () => setTimeout(() => { ovButton(); miniBar(); }, 0)));
    let raf = 0; addEventListener("scroll", () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; miniBar(); }); }, { passive: true });
    document.addEventListener("twdash:tab", () => { setTimeout(ovApply, 0); miniBar(); });
  }
  document.addEventListener("twdash:ready", boot);
  if (window.TWDash && window.TWDash.api) boot();
})();

/* ======== from twfx3.js ======== */
/* TWstock layer 3: price-alert lines on the K-line chart, share as an image card, install as an app (PWA). */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  const NS = "http://www.w3.org/2000/svg", esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let A = null, alertMode = false;
  const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };
  const toast = (txt, ms = 2200) => {
    const t = document.createElement("div"); t.className = "fxtoast"; t.textContent = txt; document.body.appendChild(t);
    t.animate([{ opacity: 0, transform: "translate(-50%, 14px) scale(.9)" }, { opacity: 1, transform: "translate(-50%, 0) scale(1)", offset: .12 }, { opacity: 1, transform: "translate(-50%, 0)", offset: .88 }, { opacity: 0, transform: "translate(-50%, -8px)" }], { duration: ms }).onfinish = () => t.remove();
  };

  /* ================= price alerts ================= */
  const AK = "twfx-palert";
  const alerts = () => A.store.get(AK, {}) || {};
  const saveAlerts = o => A.store.set(AK, o);
  const rnd = p => (p < 1000 ? Math.round(p * 100) / 100 : Math.round(p));
  const mk = (tag, attrs, cls, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (cls) e.setAttribute("class", cls); if (parent) parent.appendChild(e); return e; };
  function alertEl(c, p, cls, id) {
    const y = c.yOf(p); if (!(y >= c.plot.y0 - 1 && y <= c.plot.y1 + 1)) return null;
    const g = mk("g", { transform: `translate(0 ${y.toFixed(1)})` }, "kalert " + (cls || ""), c.svg); if (id) g.dataset.id = id;
    mk("line", { x1: c.plot.x0, x2: c.plot.x1, y1: 0, y2: 0 }, "kal", g);
    const w = 78, tg = mk("g", { transform: `translate(${(c.plot.x1 - w - 4).toFixed(1)} 0)` }, "kat", g);
    mk("rect", { x: 0, y: -11, width: w, height: 22, rx: 11 }, "", tg);
    const tx = mk("text", { x: w / 2, y: 4, "text-anchor": "middle" }, "", tg); tx.textContent = "🔔 " + A.fmt(p, p < 100 ? 2 : 0);
    return g;
  }
  function paintAlerts() {
    const c = A.chartC(); if (!c || !c.svg.isConnected) return;
    $$(".kalert:not(.tmp)", c.svg).forEach(x => x.remove());
    (alerts()[A.code()] || []).forEach(a => { const g = alertEl(c, a.p, a.dir, a.id); if (g) g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420 }); });
  }
  function ensureChip() {
    const d = $("#dpStock [data-draw]"); if (!d || $("#dpStock [data-fxalert]")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.dataset.fxalert = ""; b.setAttribute("aria-pressed", String(alertMode));
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4"/></svg>提醒線`;
    d.after(b);
  }
  function setMode(on) {
    alertMode = on; const b = $("#dpStock [data-fxalert]"); if (b) b.setAttribute("aria-pressed", String(on));
    const cb = $("#dpStock .cbox"); if (cb) cb.classList.toggle("alerting", on);
    if (on) { const d = $("#dpStock [data-draw][aria-pressed=true]"); if (d) d.click(); if (window.Notification && Notification.permission === "default") { try { Notification.requestPermission(); } catch (e) {} } }
  }
  function addAlert(code, p) {
    const s = A.DB.by.get(code); if (!s || !(s.price > 0)) { toast("讀不到現價，無法設定提醒"); return; }
    const o = alerts(), list = (o[code] = o[code] || []);
    if (list.length >= 6) { toast("每檔最多 6 條提醒線"); return; }
    p = rnd(p); list.push({ id: Date.now().toString(36), p, dir: p > s.price ? "up" : "down" }); saveAlerts(o); buzz(12);
    toast(`🔔 ${A.DB.by.get(code).name} 到 ${A.fmt(p, p < 100 ? 2 : 0)} 時提醒（頁面開著時）`); paintAlerts();
  }
  function bindChart() {
    const box = $("#dpStock"); if (!box || box._fxb) return; box._fxb = true;
    box.addEventListener("click", e => {
      const b = e.target.closest("[data-fxalert]"); if (b) { setMode(!alertMode); return; }
      const t = e.target.closest(".kalert .kat"); if (t) {
        const g = t.closest(".kalert"), id = g.dataset.id, o = alerts(), code = A.code();
        o[code] = (o[code] || []).filter(a => a.id !== id); saveAlerts(o); buzz(8);
        g.animate([{ opacity: 1 }, { opacity: 0, transform: g.getAttribute("transform") + " scale(.96)" }], { duration: 240, fill: "forwards" }).onfinish = () => g.remove();
      }
    });
    box.addEventListener("pointerdown", e => {
      if (!alertMode || e.button > 0) return;
      const cb = e.target.closest && e.target.closest(".cbox"); if (!cb) return;
      let c = A.chartC(); if (!c) return; let a = c.at(e); if (!a.inPrice) return;
      e.stopPropagation(); e.preventDefault();
      let tmp = alertEl(c, a.price, "tmp"), last = a.price;
      const mv = ev => { ev.preventDefault(); c = A.chartC() || c; const b = c.at(ev); last = b.price; if (tmp) tmp.remove(); tmp = alertEl(c, b.price, "tmp"); };
      const up = ev => {
        document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
        c = A.chartC() || c; const b = c.at(ev); if (tmp) tmp.remove();
        if (ev.type !== "pointercancel" && b.inPrice) addAlert(A.code(), b.price);
        setMode(false);
      };
      document.addEventListener("pointermove", mv, { passive: false }); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
    }, true);
  }
  function checkAlerts() {
    const o = alerts(); let changed = false;
    Object.keys(o).forEach(code => {
      const s = A.DB.by.get(code); if (!s || !(s.price > 0)) return;
      o[code] = o[code].filter(a => {
        const hit = a.dir === "up" ? s.price >= a.p : s.price <= a.p; if (!hit) return true;
        changed = true; buzz([200, 80, 200]);
        const msg = `🔔 ${s.name} 已${a.dir === "up" ? "漲到" : "跌到"} ${A.fmt(s.price, A.dig(s.price))}（提醒線 ${A.fmt(a.p, a.p < 100 ? 2 : 0)}）`;
        toast(msg, 4200);
        try { if (window.Notification && Notification.permission === "granted") new Notification("TWstock 到價提醒", { body: msg, icon: "./assets/icon-192.png", tag: "twfx-" + a.id }); } catch (e) {}
        const g = $(`.kalert[data-id="${a.id}"]`); if (g) g.animate([{ opacity: 1 }, { opacity: .2 }, { opacity: 1 }, { opacity: 0 }], { duration: 1200, fill: "forwards" });
        return false;
      });
      if (!o[code].length) delete o[code];
    });
    if (changed) { saveAlerts(o); setTimeout(paintAlerts, 1300); }
  }

  /* ================= share as an image ================= */
  const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei","Heiti TC",sans-serif';
  const udCols = () => { const intl = document.documentElement.dataset.ud === "intl"; return intl ? { up: "#2fb36d", down: "#ef4b52" } : { up: "#ef4b52", down: "#2fb36d" }; };
  const rr = (x, y, w, h, r, c) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  function frame(W, H, glow) {
    const S = 2;   /* drawn at twice the size so the shared picture stays sharp on phone screens */
    const cv = document.createElement("canvas"); cv.width = W * S; cv.height = H * S; const c = cv.getContext("2d"); c.scale(S, S);
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#1a2340"); g.addColorStop(1, "#0a0e18"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const rg = c.createRadialGradient(W * .85, H * .12, 10, W * .85, H * .12, W * .8); rg.addColorStop(0, glow + "66"); rg.addColorStop(1, glow + "00"); c.fillStyle = rg; c.fillRect(0, 0, W, H);
    c.fillStyle = "#f6c177"; c.font = `700 34px ${FONT}`; c.textBaseline = "alphabetic"; c.fillText("TWstock", 64, 92);
    return { cv, c };
  }
  const foot = (c, W, H, date) => { c.fillStyle = "rgba(255,255,255,.45)"; c.font = `400 24px ${FONT}`; c.textAlign = "left"; c.fillText(`資料日期 ${date}・僅供參考，不是投資建議`, 64, H - 52); };
  async function barsFor(code) {
    const h = A.HIST.get(code); if (h && h.cs && h.cs.length > 5) return h.cs.slice(-60);
    const now = new Date(), ym = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0"), prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const [a, b] = await Promise.all([A.histMonth(code, ym(prev), true), A.histMonth(code, ym(now), false)]); return [...a, ...b].slice(-60);
  }
  async function stockCard(code) {
    const s = A.DB.by.get(code); if (!s || !(s.price > 0)) throw new Error("讀不到現價");
    const cs = await barsFor(code); if (!cs || cs.length < 5) throw new Error("讀不到走勢");
    const col = udCols(), up = s.chg >= 0, tc = up ? col.up : col.down, W = 1080, H = 1350, d = A.dig(s.price);
    const { cv, c } = frame(W, H, tc);
    c.fillStyle = "#fff"; c.font = `700 84px ${FONT}`; c.fillText(s.name, 64, 210);
    c.fillStyle = "rgba(255,255,255,.55)"; c.font = `500 36px ${FONT}`; c.fillText(`${code}・${s.mkt === "otc" ? "上櫃" : s.mkt === "esb" ? "興櫃" : "上市"}`, 64, 264);
    c.fillStyle = tc; c.font = `700 190px ${FONT}`; c.fillText(A.fmt(s.price, d), 64, 460);
    c.font = `600 56px ${FONT}`; c.fillText(`${s.chg >= 0 ? "▲" : "▼"} ${A.fmt(Math.abs(s.chg), d)}　${A.pct(s.pct)}`, 64, 540);
    const x0 = 64, x1 = W - 64, y0 = 610, y1 = 960, v = cs.map(b => b[4]), lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1, n = v.length - 1;
    const X = i => x0 + i / n * (x1 - x0), Y = x => y1 - (x - lo) / sp * (y1 - y0 - 30) - 10;
    const ar = c.createLinearGradient(0, y0, 0, y1); ar.addColorStop(0, tc + "55"); ar.addColorStop(1, tc + "00");
    c.beginPath(); v.forEach((x, i) => (i ? c.lineTo(X(i), Y(x)) : c.moveTo(X(i), Y(x)))); c.lineTo(x1, y1); c.lineTo(x0, y1); c.closePath(); c.fillStyle = ar; c.fill();
    c.beginPath(); v.forEach((x, i) => (i ? c.lineTo(X(i), Y(x)) : c.moveTo(X(i), Y(x)))); c.strokeStyle = tc; c.lineWidth = 6; c.lineJoin = "round"; c.lineCap = "round"; c.stroke();
    c.beginPath(); c.arc(X(n), Y(v[n]), 11, 0, 7); c.fillStyle = "#fff"; c.fill();
    c.fillStyle = "rgba(255,255,255,.5)"; c.font = `400 26px ${FONT}`; c.fillText(`近 ${cs.length} 日　低 ${A.fmt(lo, d)}　高 ${A.fmt(hi, d)}`, 64, y1 + 52);
    const F = (A.FUND.map && A.FUND.map.get(code)) || {}, ret = (cs[cs.length - 1][4] / cs[0][4] - 1) * 100;
    const cells = [["開盤", Number.isFinite(s.open) ? A.fmt(s.open, d) : "—"], ["最高", Number.isFinite(s.high) ? A.fmt(s.high, d) : "—"], ["最低", Number.isFinite(s.low) ? A.fmt(s.low, d) : "—"], ["昨收", Number.isFinite(s.prev) ? A.fmt(s.prev, d) : "—"],
      ["成交量", A.fmt(s.vol) + " 張"], ["近期報酬", A.pct(ret)], ["本益比", F.pe > 0 ? F.pe.toFixed(1) : "—"], ["殖利率", F.yld > 0 ? F.yld.toFixed(2) + "%" : "—"]];
    cells.forEach(([k, val], i) => {
      const cx = 64 + (i % 4) * 232, cy = 1080 + Math.floor(i / 4) * 110;
      c.fillStyle = "rgba(255,255,255,.5)"; c.font = `400 26px ${FONT}`; c.fillText(k, cx, cy); c.fillStyle = "#fff"; c.font = `600 36px ${FONT}`; c.fillText(val, cx, cy + 48);
    });
    foot(c, W, H, cs[cs.length - 1][0].replace(/(\d{4})(\d{2})(\d{2})/, "$1/$2/$3"));
    return cv;
  }
  async function compareCard() {
    const codes = $$("#dpList .cpchips [data-open]").map(b => b.dataset.open).filter(x => A.DB.by.has(x)).slice(0, 4); if (codes.length < 2) throw new Error("先在比較分頁選 2 檔以上");
    const all = await Promise.all(codes.map(c => barsFor(c).catch(() => null))); if (all.some(x => !x || x.length < 5)) throw new Error("走勢讀不到");
    const COL = ["#f6c177", "#5aa9ff", "#c084fc", "#34d399"], W = 1080, H = 1350, { cv, c } = frame(W, H, "#5aa9ff");
    c.fillStyle = "#fff"; c.font = `700 68px ${FONT}`; c.fillText("個股並排比較", 64, 190);
    const len = Math.min(...all.map(x => x.length)), ser = all.map(x => x.slice(-len).map(b => (b[4] / x[x.length - len][4] - 1) * 100));
    const lo = Math.min(0, ...ser.flat()), hi = Math.max(0, ...ser.flat()), sp = hi - lo || 1, x0 = 64, x1 = W - 64, y0 = 260, y1 = 820;
    const Y = v => y1 - (v - lo) / sp * (y1 - y0), X = i => x0 + i / (len - 1) * (x1 - x0);
    c.strokeStyle = "rgba(255,255,255,.25)"; c.setLineDash([8, 10]); c.lineWidth = 2; c.beginPath(); c.moveTo(x0, Y(0)); c.lineTo(x1, Y(0)); c.stroke(); c.setLineDash([]);
    ser.forEach((v, k) => { c.beginPath(); v.forEach((x, i) => (i ? c.lineTo(X(i), Y(x)) : c.moveTo(X(i), Y(x)))); c.strokeStyle = COL[k]; c.lineWidth = 6; c.lineJoin = "round"; c.lineCap = "round"; c.stroke(); c.beginPath(); c.arc(X(len - 1), Y(v[len - 1]), 10, 0, 7); c.fillStyle = COL[k]; c.fill(); });
    const col = udCols();
    codes.forEach((code, k) => {
      const s = A.DB.by.get(code), r = ser[k][len - 1], y = 900 + k * 96;
      c.fillStyle = COL[k]; rr(64, y - 30, 14, 56, 7, c); c.fill();
      c.fillStyle = "#fff"; c.font = `600 40px ${FONT}`; c.textAlign = "left"; c.fillText(`${s.name}`, 100, y + 6); c.fillStyle = "rgba(255,255,255,.5)"; c.font = `400 28px ${FONT}`; c.fillText(code, 100, y + 40);
      c.textAlign = "right"; c.fillStyle = r >= 0 ? col.up : col.down; c.font = `700 46px ${FONT}`; c.fillText(A.pct(r), W - 64, y + 12); c.fillStyle = "rgba(255,255,255,.55)"; c.font = `400 28px ${FONT}`; c.fillText(`現價 ${A.fmt(s.price, A.dig(s.price))}`, W - 64, y + 46); c.textAlign = "left";
    });
    c.fillStyle = "rgba(255,255,255,.5)"; c.font = `400 26px ${FONT}`; c.fillText(`近 ${len} 日相對漲跌（起點 = 0%）`, 64, 240);
    foot(c, W, H, all[0][all[0].length - 1][0].replace(/(\d{4})(\d{2})(\d{2})/, "$1/$2/$3"));
    return cv;
  }
  function shareDialog(cv, name) {
    const ov = document.createElement("div"); ov.className = "fxshare-ov";
    const url = cv.toDataURL("image/png");
    ov.innerHTML = `<div class="fxshare-box" role="dialog" aria-label="分享圖片"><img alt="分享圖片預覽" width="${cv.width}" height="${cv.height}" src="${url}"><div class="fxshare-act"><button type="button" class="btn" data-a="share">分享</button><button type="button" class="btn" data-a="save">下載</button><button type="button" class="btn" data-a="x">關閉</button></div></div>`;
    document.body.appendChild(ov);
    ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    $(".fxshare-box", ov).animate([{ opacity: 0, transform: "translateY(24px) scale(.94)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "none" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
    let closing = false;
    const close = () => { if (closing) return; closing = true; done(); ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).onfinish = () => ov.remove(); };
    const done = window.twDialog(ov, close);
    const blob = () => new Promise(r => cv.toBlob(r, "image/png"));
    ov.addEventListener("click", async e => {
      if (e.target === ov) { close(); return; }
      const b = e.target.closest("[data-a]"); if (!b) return;
      if (b.dataset.a === "x") close();
      else if (b.dataset.a === "save") { const a = document.createElement("a"); a.href = url; a.download = `${name}.png`; a.click(); }
      else if (b.dataset.a === "share") {
        try { const f = new File([await blob()], `${name}.png`, { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: "TWstock" }); else { const a = document.createElement("a"); a.href = url; a.download = `${name}.png`; a.click(); } } catch (er) { if (er && er.name !== "AbortError") toast("分享讀不到可用的方式，已改成下載"); }
      }
    });
  }
  async function makeShare(kind, btn) {
    if (btn) { btn.disabled = true; btn.dataset.l = btn.textContent; btn.textContent = "產生中…"; }
    try { const code = A.code(), cv = kind === "cmp" ? await compareCard() : await stockCard(code); shareDialog(cv, kind === "cmp" ? "TWstock-比較" : `TWstock-${code}`); }
    catch (e) { toast(e && e.message ? e.message : "讀不到資料"); }
    if (btn) { btn.disabled = false; btn.textContent = btn.dataset.l; }
  }
  function ensureShare() {
    const head = $("#dpStock .shead");
    if (head && !$(".fxshare", head)) { const b = document.createElement("button"); b.type = "button"; b.className = "chip fxshare"; b.textContent = "分享圖片"; b.addEventListener("click", () => makeShare("stock", b)); head.appendChild(b); }
    const bar = $("#dpList .cpbar");
    if (bar && !$(".fxshare", bar)) { const b = document.createElement("button"); b.type = "button"; b.className = "chip fxshare cp"; b.textContent = "分享圖片"; b.addEventListener("click", () => makeShare("cmp", b)); bar.appendChild(b); }
  }

  /* ================= install as an app ================= */
  let deferred = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });
  addEventListener("appinstalled", () => { deferred = null; toast("已安裝 TWstock"); });
  async function install() {
    if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch (e) {} deferred = null; return; }
    if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) { toast("已經是 App 模式"); return; }
    toast(/iPhone|iPad|iPod/.test(navigator.userAgent) ? "點瀏覽器的「分享」→「加入主畫面」" : "用瀏覽器選單的「安裝 App」或「加到主畫面」", 4200);
  }
  document.addEventListener("twdash:install", install);
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));

  /* a panel that is rewritten by a refresh must not undo what the reader is doing in it:
     - open <details> stay open (matched by their heading)
     - the same content written again while the reader is pressing or typing inside is left alone
     - a box being typed in keeps its focus, caret and text, and scrolled lists keep their place */
  (function () {
    const d = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML"); if (!d || !d.set) return;
    const key = x => { const s = x.querySelector(":scope > summary"); return s ? s.textContent.trim() : ""; };
    const last = new WeakMap(); let pressed = null;
    document.addEventListener("pointerdown", e => { pressed = e.target; }, true);
    const clear = () => setTimeout(() => { pressed = null; }, 80); document.addEventListener("pointerup", clear, true); document.addEventListener("pointercancel", clear, true);
    const path = (root, el) => { const p = []; while (el && el !== root) { const par = el.parentElement; if (!par) return null; p.unshift(Array.prototype.indexOf.call(par.children, el)); el = par; } return el === root ? p : null; };
    const walk = (root, p) => { let el = root; for (const i of p) { el = el && el.children[i]; } return el; };
    Object.defineProperty(Element.prototype, "innerHTML", { configurable: true, enumerable: d.enumerable, get: d.get, set(v) {
      const ae = document.activeElement, inside = x => x && x !== this && this.contains && this.contains(x);
      const busy = inside(pressed) || (inside(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName));
      if (busy && last.get(this) === v && this.isConnected) return;
      last.set(this, v);
      let open = null, foc = null, scr = null;
      try { const o = this.querySelectorAll ? this.querySelectorAll("details[open]") : []; if (o.length) { open = {}; o.forEach(x => { const k = key(x); open[k] = (open[k] || 0) + 1; }); } } catch (e) {}
      if (inside(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) { const p = path(this, ae); if (p) foc = { p, v: ae.value, s: ae.selectionStart, e: ae.selectionEnd, n: ae.name, c: ae.className }; }
      try { if (this.isConnected && this.getElementsByTagName("*").length < 2500) { const sc = []; this.querySelectorAll(".bd-list, .xscroll, .irout, .cptbl, .hm, .rkgrid, .cpchart, .rotout, .sresults").forEach(x => { if (x.scrollTop > 0 || x.scrollLeft > 0) { const p = path(this, x); if (p) sc.push([p, x.scrollTop, x.scrollLeft, x.className]); } }); if (sc.length) scr = sc; } } catch (e) {}
      d.set.call(this, v);
      if (open) try { const seen = {}; this.querySelectorAll("details").forEach(x => { const k = key(x); seen[k] = (seen[k] || 0) + 1; if (open[k] >= seen[k]) x.setAttribute("open", ""); }); } catch (e) {}
      if (foc) try { const n = walk(this, foc.p); if (n && /^(INPUT|TEXTAREA)$/.test(n.tagName) && n.name === foc.n && n.className === foc.c) { if (!n.value) n.value = foc.v; n.focus({ preventScroll: true }); try { n.setSelectionRange(foc.s, foc.e); } catch (e) {} } } catch (e) {}
      if (scr) try { scr.forEach(([p, t, l, c]) => { const n = walk(this, p); if (n && n.className === c) { n.scrollTop = t; n.scrollLeft = l; } }); } catch (e) {}
    } });
  })();

  /* one way to read what was typed into any stock box: a code, "code name", or a name; a well-formed code not in today's list is still taken */
  function findStock(v) {
    v = String(v || "").trim(); if (!v) return null; const tok = v.split(/\s+/)[0].toUpperCase(), by = A.DB.by;
    return by.get(tok) || A.DB.list.find(x => x.name === v) || A.DB.list.find(x => x.name.includes(v)) || (/^\d{4,6}[A-Z]?$/.test(tok) ? { code: tok, name: tok } : null);
  }
  /* ================= stock picker: replaces the browser's own list on every code box ================= */
  const SUG = { el: null, inp: null, rows: [], i: -1 };
  function sugRows(q) {
    q = q.trim().toLowerCase(); const by = A.DB.by, out = [];
    if (!q) { A.watch().forEach(c => by.has(c) && out.push(by.get(c))); return out.slice(0, 8); }
    const code = q.split(/\s+/)[0];
    for (const s of A.DB.list) { if (s.code.toLowerCase() === code || s.code.toLowerCase().startsWith(code) || s.name.toLowerCase().includes(q)) { out.push(s); if (out.length >= 40) break; } }
    out.sort((a, b) => (a.code.toLowerCase() === code ? -1 : b.code.toLowerCase() === code ? 1 : 0) || (a.code.length - b.code.length) || (a.code < b.code ? -1 : 1));
    if (!out.length && /^\d{4,6}[a-z]?$/.test(code)) out.push({ code: code.toUpperCase(), name: "加入 " + code.toUpperCase(), price: NaN, chg: 0, pct: NaN, extra: 1 });
    return out.slice(0, 8);
  }
  function sugPaint() {
    const el = SUG.el, inp = SUG.inp; if (!el || !inp) return;
    SUG.rows = sugRows(inp.value);
    if (!SUG.rows.length) { sugClose(); return; }
    const r = inp.getBoundingClientRect(), below = innerHeight - r.bottom > 280;
    const wMin = Math.min(310, innerWidth * .94), wW = Math.max(r.width, wMin); el.style.cssText = `left:${Math.max(8, Math.min(r.left, innerWidth - wW - 8))}px;width:${wW}px;${below ? `top:${r.bottom + 6}px` : `bottom:${innerHeight - r.top + 6}px`}`;
    el.innerHTML = SUG.rows.map((s, k) => `<button type="button" class="fxs-row${k === SUG.i ? " on" : ""}" data-k="${k}"><b>${A.esc(s.name)}</b><i>${s.extra ? "" : A.esc(s.code)}</i><span class="${A.tone(s.chg)}">${s.extra ? "" : Number.isFinite(s.price) ? A.fmt(s.price, A.dig(s.price)) : "讀不到"}</span><em class="${A.tone(s.chg)}">${Number.isFinite(s.pct) ? A.pct(s.pct) : ""}</em></button>`).join("");
  }
  function sugOpen(inp) {
    if (!SUG.el) { SUG.el = document.createElement("div"); SUG.el.className = "fxsug"; SUG.el.setAttribute("role", "listbox"); document.body.appendChild(SUG.el);
      SUG.el.addEventListener("mousedown", e => { e.preventDefault(); const b = e.target.closest(".fxs-row"); if (b) sugPick(+b.dataset.k); }); }
    const was = SUG.el.classList.contains("shown"); SUG.inp = inp; SUG.i = -1; SUG.el.classList.add("shown"); sugPaint();
    if (!was && SUG.rows.length) SUG.el.animate([{ opacity: 0, transform: "translateY(-6px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.16,1,.3,1)" });
  }
  function sugClose() {
    const el = SUG.el; if (!el || !el.classList.contains("shown")) return; el.classList.remove("shown");
    const c = el.cloneNode(true); c.classList.add("shown", "out"); document.body.appendChild(c);
    c.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-4px)" }], { duration: 140, fill: "forwards" }).onfinish = () => c.remove(); el.innerHTML = "";
  }
  function sugPick(k) {
    const s = SUG.rows[k], inp = SUG.inp; if (!s || !inp) return;
    inp.value = inp._full && !s.extra ? s.code + " " + s.name : s.code; sugClose(); SUG.skip = true; inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); SUG.skip = false;
  }
  function sugBind(inp) {
    if (inp._fxs) return; inp._fxs = 1; inp._full = inp.getAttribute("list") === "twstocks"; inp.removeAttribute("list"); inp.setAttribute("autocomplete", "off"); inp.removeAttribute("title");
    inp.addEventListener("focus", () => { inp.select(); sugOpen(inp); });
    inp.addEventListener("input", () => { if (!SUG.skip && document.activeElement === inp) sugOpen(inp); });
    inp.addEventListener("blur", () => setTimeout(() => { if (SUG.inp === inp && document.activeElement !== inp) sugClose(); }, 120));
    inp.addEventListener("keydown", e => {
      if (!SUG.el || !SUG.el.classList.contains("shown")) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = SUG.rows.length; SUG.i = (SUG.i + (e.key === "ArrowDown" ? 1 : -1) + n) % n; $$(".fxs-row", SUG.el).forEach((b, k) => b.classList.toggle("on", k === SUG.i)); }
      else if (e.key === "Enter" && SUG.i >= 0) { e.preventDefault(); sugPick(SUG.i); }
      else if (e.key === "Escape") { e.stopPropagation(); sugClose(); }
    });
  }
  addEventListener("scroll", () => { if (SUG.el && SUG.el.classList.contains("shown")) sugClose(); }, true);
  addEventListener("resize", () => { if (SUG.el && SUG.el.classList.contains("shown")) sugPaint(); });

  /* ================= a × inside the order boxes ================= */
  function clearBind(inp) {
    if (inp._fxc) return; inp._fxc = 1;
    const cs = getComputedStyle(inp), pf = getComputedStyle(inp.parentNode).display.includes("flex"), w = document.createElement("span"); w.className = "fxclr"; if (pf) { w.style.flex = cs.flex; w.style.minWidth = "0"; } const had = document.activeElement === inp, ss = had ? inp.selectionStart : 0, se = had ? inp.selectionEnd : 0; inp.parentNode.insertBefore(w, inp); w.appendChild(inp); if (had) { inp.focus(); try { inp.setSelectionRange(ss, se); } catch (e) {} }
    const b = document.createElement("button"); b.type = "button"; b.className = "fxclr-x"; b.setAttribute("aria-label", "清除"); b.tabIndex = -1; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>'; w.appendChild(b);
    const sync = () => w.classList.toggle("has", inp.value !== "");
    inp.addEventListener("input", sync); inp.addEventListener("change", sync);
    b.addEventListener("mousedown", e => e.preventDefault());
    b.addEventListener("click", () => { inp.value = ""; sync(); inp.dispatchEvent(new Event("input", { bubbles: true })); inp.focus(); });
    const pd = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    Object.defineProperty(inp, "value", { configurable: true, get() { return pd.get.call(this); }, set(v) { pd.set.call(this, v); sync(); } }); sync();
  }

  /* the sliding highlight of the sub-tabs follows every change in the width of the tabs themselves: late-added tabs, fonts arriving, a reload */
  function hlBind(bar) {
    if (bar._fxh) return; bar._fxh = 1;
    const place = () => { const b = $("[aria-selected=true]", bar), hl = $(":scope > i", bar); if (!b || !hl || !b.offsetWidth) return; const w = b.offsetWidth + "px", t = `translateX(${b.offsetLeft}px)`; if (hl.style.width === w && hl.style.transform === t) return; hl.style.transition = "none"; hl.style.width = w; hl.style.transform = t; void hl.offsetWidth; hl.style.transition = ""; };
    if (window.ResizeObserver) { const ro = new ResizeObserver(place), watch = () => { ro.observe(bar); $$("[data-sub]", bar).forEach(x => ro.observe(x)); }; watch(); new MutationObserver(watch).observe(bar, { childList: true }); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    addEventListener("load", place); setTimeout(place, 400); setTimeout(place, 1500);
  }

  /* ================= a press that lands is a click: when the browser drops the click (the thing pressed was repainted by a live refresh between press and release, or the click was sent to a container), send it to the control that was pressed ================= */
  (function () {
    const ACT = "button, a[href], summary, [role=tab], [role=button], tr[data-code], .chip, .ixcard, .wcard, .hmt, .sb-row, .instrow, label";
    const SKIP = ".dgrip, .cbox, .kchart, .hm .hmcard, input, select, textarea, [data-noclick]";
    const sig = el => el ? el.tagName + "|" + Array.from(el.attributes).filter(a => /^data-/.test(a.name)).map(a => a.name + "=" + a.value).join(",") + "|" + (el.textContent || "").trim().slice(0, 24) : "";
    let dn = null, cks = [];
    document.addEventListener("click", e => { cks.push({ at: performance.now(), t: e.target }); if (cks.length > 12) cks.shift(); }, true);
    document.addEventListener("pointerdown", e => {
      dn = null; if (e.button > 0 || !e.isTrusted || !e.target.closest) return;
      const el = e.target.closest(ACT); if (!el || el.disabled || el.closest(SKIP)) return;
      dn = { el, sig: sig(el), x: e.clientX, y: e.clientY, t: performance.now() };
    }, true);
    document.addEventListener("pointerup", e => {
      const d = dn; dn = null; if (!d || !e.isTrusted) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 700) return;
      const x = e.clientX, y = e.clientY;
      setTimeout(() => {
        const under = document.elementFromPoint(x, y), tg = under && under.closest && under.closest(ACT); if (!tg || tg.disabled) return;
        const same = tg === d.el || (!d.el.isConnected && sig(tg) === d.sig); if (!same) return;
        const got = cks.some(ck => ck.at > d.t - 80 && ck.t && (d.el.contains(ck.t) || tg.contains(ck.t) || (ck.t.closest && sig(ck.t.closest(ACT)) === d.sig)));
        if (!got) tg.click();
      }, 160);
    }, true);
  })();

  /* cards that are built after the first paint (比較, 疊圖 ...) must open straight away when their sub-tab was the one a reload came back to */
  (function () {
    let on = false, touched = false; document.addEventListener("pointerdown", () => { touched = true; }, true);
    const fix = () => {
      const dl = $("#dpList"); if (!dl) return;
      if (performance.now() < 9000 && !touched) { let w = ""; try { w = sessionStorage.getItem("twlst") || ""; } catch (e) {} const sel = $(".lsub [aria-selected=true]", dl); if (w && sel && sel.dataset.sub !== w && $(".lsub [data-sub=\"" + w + "\"]", dl)) { A.lstSub(w); return; } }
      const b = $(".lsub [aria-selected=true]", dl); if (!b) return; const k = b.dataset.sub; let changed = false;
      $$(":scope > .dcard[data-sub]", dl).forEach(c => { const want = c.dataset.sub !== k; if (c.hidden !== want) { c.hidden = want; if (!want) changed = true; } });
      if (changed) document.dispatchEvent(new CustomEvent("twdash:lstsub", { detail: k }));
    };
    const start = () => { const dl = $("#dpList"); if (!dl || on) return; on = true; new MutationObserver(fix).observe(dl, { childList: true }); fix(); };
    document.addEventListener("twdash:ready", start); new MutationObserver(() => { if (!on) start(); }).observe(document.body, { childList: true, subtree: true });
  })();

  /* script errors go to the Worker (once per message per page load) */
  (function () {
    const sent = new Set(); let n = 0;
    const send = (m, w) => { if (/ResizeObserver loop/i.test(m)) return; const k = m + w; if (sent.has(k) || n++ > 8 || !window.TWDash || !TWDash.api) return; sent.add(k); try { fetch(TWDash.api.worker + "/tw/err", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ m, w, ua: navigator.userAgent }) }).catch(() => {}); } catch (e) {} };
    addEventListener("error", e => send(e.message || "error", (e.filename || "").split("/").pop() + ":" + (e.lineno || 0)));
    addEventListener("unhandledrejection", e => send("promise: " + String((e.reason && e.reason.message) || e.reason), ""));
  })();

  function boot() {
    if (A) return; A = window.TWDash && window.TWDash.api; if (!A) return;
    bindChart(); ensureChip(); ensureShare();
    document.addEventListener("twdash:chart", () => { ensureChip(); paintAlerts(); const cb = $("#dpStock .cbox"); if (cb) cb.classList.toggle("alerting", alertMode); });
    A.findStock = findStock;
    const STK = 'input[list="twstocks"], .cpq, input[name="code"], .lcode, .lpcode, [data-stock]', CLR = '.lform [name="code"], .lform [name="qty"], .cpq, .msearch, .ssearch, .pal-in input, ' + STK;
    let q = 0; const scan = () => { q = 0; ensureChip(); ensureShare(); $$(STK).forEach(sugBind); $$(".anasub").forEach(hlBind); $$(CLR).forEach(clearBind); };
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(scan); }).observe(document.body, { childList: true, subtree: true }); scan();
    setInterval(() => { if (!document.hidden) checkAlerts(); }, 1500);
    document.addEventListener("twdash:tab", () => { if (alertMode) setMode(false); });
  }
  document.addEventListener("twdash:ready", boot);
  if (window.TWDash && window.TWDash.api) boot();
})();

/* ======== from twpill.js ======== */
/* Liquid pill controls, used across the site:
   - hold to confirm (重設帳戶, 登出, 清除本機資料): press and hold, the pill fills, a percentage chip rides above it, then ✓ and bubbles
   - slide to confirm (模擬交易 下單): drag the knob to the end, the track floods with colour and turns into a ✓ pill
   - quantity stepper (模擬交易 股數): − / ＋ one lot, a "+1 張" chip pops off the button
   - a count bud that rises above the search box (搜尋): "12 檔股票"
   - a knob that slides and stretches between the choices of a settings row
   - share bloom on a stock page: satellites bud out of the button (複製連結, 分享, 複製代號), copying lifts a "已複製" chip
   Every animation follows 減少動態效果 (TWSet.calm). */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = () => !!(window.TWSet && window.TWSet.calm && window.TWSet.calm());
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* ---------- small bubbles that float off a pill after a success ---------- */
  function bubbles(el, n = 4) {
    if (calm() || !el || !el.isConnected) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const b = document.createElement("i"); b.className = "pbub"; const s = 5 + Math.random() * 6;
      b.style.cssText = `left:${r.right - 18 - Math.random() * 26}px;top:${r.top + 4}px;width:${s}px;height:${s}px`;
      document.body.appendChild(b);
      const dx = (Math.random() - .3) * 40, dy = -(30 + Math.random() * 46);
      b.animate([{ transform: "translate(0,0) scale(.3)", opacity: 0 }, { transform: `translate(${dx * .4}px,${dy * .4}px) scale(1)`, opacity: 1, offset: .25 }, { transform: `translate(${dx}px,${dy}px) scale(.8)`, opacity: 0 }],
        { duration: 900 + Math.random() * 500, delay: i * 70, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" }).onfinish = () => b.remove();
    }
  }
  /* ---------- a chip that lifts off an element (copied, +1 張, a count) ---------- */
  function lift(el, text, tone) {
    if (!el || !el.isConnected) return;
    const r = el.getBoundingClientRect(), c = document.createElement("span");
    c.className = "plift" + (tone ? " " + tone : ""); c.textContent = text; document.body.appendChild(c);
    c.style.left = (r.left + r.width / 2) + "px"; c.style.top = (r.top - 6) + "px";
    if (calm()) { setTimeout(() => c.remove(), 900); return; }
    c.animate([{ transform: "translate(-50%, 0) scale(.6, .3)", opacity: 0 }, { transform: "translate(-50%, -26px) scale(1.08, .92)", opacity: 1, offset: .35 }, { transform: "translate(-50%, -30px) scale(1)", opacity: 1, offset: .7 }, { transform: "translate(-50%, -44px) scale(.96)", opacity: 0 }],
      { duration: 1100, easing: "cubic-bezier(.2,.8,.3,1)" }).onfinish = () => c.remove();
  }
  /* ---------- a pill turns into a ✓ result for a moment ---------- */
  function done(el, text, tone, ms = 1500) {
    if (!el) return;
    const keep = el.innerHTML;
    el.classList.add("pdone"); if (tone) el.classList.add(tone);
    el.innerHTML = CHECK + `<span>${text}</span>`;
    if (!calm()) el.animate([{ transform: "scale(.86)" }, { transform: "scale(1.06)", offset: .55 }, { transform: "scale(1)" }], { duration: 480, easing: "cubic-bezier(.2,1.4,.4,1)" });
    bubbles(el);
    return new Promise(res => setTimeout(() => { if (el.isConnected) { el.classList.remove("pdone", tone || "_"); el.innerHTML = keep; } res(); }, ms));
  }

  /* ---------- hold to confirm: any [data-hold] button; when the hold completes it fires "hold:done" ---------- */
  let holding = null;
  function holdStart(btn) {
    if (holding || btn.disabled || btn.classList.contains("pdone")) return;
    const ms = +btn.dataset.hold || 1100, t0 = performance.now(), chip = document.createElement("span");
    chip.className = "pholdpct"; btn.appendChild(chip); btn.classList.add("pholding");
    const h = holding = { btn, chip, raf: 0, ok: false };
    const step = now => {
      if (holding !== h) return;
      const p = Math.min(1, (now - t0) / ms);
      btn.style.setProperty("--hp", (p * 100).toFixed(1) + "%"); chip.textContent = Math.round(p * 100) + "%";
      if (!calm()) btn.style.transform = `translateX(${(Math.sin(now / 22) * p * 1.6).toFixed(2)}px)`;   /* a small tremor that grows as it fills */
      if (p >= 1) { h.ok = true; holdEnd(true); return; }
      h.raf = requestAnimationFrame(step);
    };
    h.raf = requestAnimationFrame(step);
  }
  function holdEnd(fire) {
    const h = holding; if (!h) return; holding = null; cancelAnimationFrame(h.raf);
    const { btn, chip } = h; chip.remove(); btn.style.transform = "";
    if (fire && h.ok) {
      btn.classList.remove("pholding"); btn.style.removeProperty("--hp");
      done(btn, btn.dataset.holdDone || "完成", "danger", 900).then(() => btn.dispatchEvent(new CustomEvent("hold:done", { bubbles: true })));
    } else {
      btn.classList.remove("pholding");
      if (!calm()) btn.animate([{ "--hp": getComputedStyle(btn).getPropertyValue("--hp") || "0%" }, { "--hp": "0%" }], { duration: 280, easing: "ease-out" });
      btn.style.removeProperty("--hp");
    }
  }
  document.addEventListener("pointerdown", e => { const b = e.target.closest && e.target.closest("[data-hold]"); if (b && e.button === 0) { e.preventDefault(); holdStart(b); } });
  ["pointerup", "pointercancel", "pointerleave"].forEach(t => document.addEventListener(t, () => { if (holding && !holding.ok) holdEnd(false); }, true));
  document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { const b = e.target.closest && e.target.closest("[data-hold]"); if (b) { e.preventDefault(); holdStart(b); } } });
  document.addEventListener("keyup", e => { if ((e.key === "Enter" || e.key === " ") && holding && !holding.ok) holdEnd(false); });
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-hold]"); if (b && !b.classList.contains("pdone")) { e.stopImmediatePropagation(); e.preventDefault(); if (!holding && e.detail) lift(b, "按住不放", "warn"); } }, true);   /* a plain click does nothing on a hold button */

  /* ---------- slide to confirm: resolves true when the knob reaches the end, false on ✕ ---------- */
  function slide(host, { label, tone = "buy", doneText }) {
    return new Promise(resolve => {
      host.innerHTML = `<div class="pslide ${tone}" role="group" aria-label="${label}"><span class="psfill"></span><button type="button" class="psknob" aria-label="${label}：向右滑或按 Enter 確認"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><span class="pslabel">${label}</span><span class="psring" aria-hidden="true"></span></div><button type="button" class="pscancel" aria-label="取消">✕</button>`;
      host.hidden = false;
      const tr = $(".pslide", host), kn = $(".psknob", tr), fill = $(".psfill", tr), lab = $(".pslabel", tr);
      if (!calm()) tr.animate([{ opacity: 0, transform: "scaleX(.6)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,1.2,.4,1)" });
      let x = 0, dragging = false, sx = 0, max = 0, fin = false;
      const set = v => { x = Math.max(0, Math.min(max, v)); const f = max ? x / max : 0; kn.style.transform = `translateX(${x}px) scale(${1 + .08 * Math.sin(f * Math.PI)})`; fill.style.width = (x + kn.offsetWidth) + "px"; lab.style.opacity = String(1 - f * 1.2); tr.style.setProperty("--sf", f.toFixed(3)); };
      const measure = () => { max = tr.clientWidth - kn.offsetWidth - 8; };
      measure(); set(0);
      const finish = async ok => {
        if (fin) return; fin = true;
        if (ok) {
          set(max); tr.classList.add("ok"); lab.style.opacity = "1"; lab.textContent = doneText || "已確認"; kn.innerHTML = CHECK;
          if (!calm()) tr.animate([{ transform: "scale(1)" }, { transform: "scale(1.04, .94)", offset: .4 }, { transform: "scale(1)" }], { duration: 420, easing: "cubic-bezier(.2,1.4,.4,1)" });
          bubbles(tr, 5);
        }
        resolve(ok);
      };
      kn.addEventListener("pointerdown", e => { measure(); dragging = true; sx = e.clientX - x; kn.setPointerCapture(e.pointerId); tr.classList.add("drag"); });
      kn.addEventListener("pointermove", e => { if (dragging) set(e.clientX - sx); });
      const up = () => {
        if (!dragging) return; dragging = false; tr.classList.remove("drag");
        if (x > max * .86) finish(true);
        else { const from = x, t0 = performance.now(); const back = now => { const k = Math.min(1, (now - t0) / 380), e = 1 - Math.pow(1 - k, 3) * Math.cos(k * 6) * (1 - k); set(from * (1 - e)); if (k < 1 && !fin) requestAnimationFrame(back); }; requestAnimationFrame(back); }
      };
      kn.addEventListener("pointerup", up); kn.addEventListener("pointercancel", up);
      kn.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); measure(); finish(true); } if (e.key === "Escape") { e.preventDefault(); finish(false); } });
      $(".pscancel", host).addEventListener("click", () => finish(false));
      setTimeout(() => kn.focus({ preventScroll: true }), 60);
    });
  }

  /* ---------- the knob that slides and stretches between the choices of a settings row ---------- */
  function knob(row) {
    if (row.__pk) return; row.__pk = true; row.classList.add("pk");
    const k = document.createElement("span"); k.className = "pknob"; k.setAttribute("aria-hidden", "true"); row.prepend(k);
    let last = null;
    const place = anim => {
      const on = $(".chip[aria-pressed=\"true\"]", row); if (!on) { k.style.opacity = "0"; return; }
      const to = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
      k.style.opacity = "1"; k.style.width = to.w + "px"; k.style.height = to.h + "px"; k.style.transform = `translate(${to.x}px,${to.y}px)`;
      if (anim && last && !calm() && (last.x !== to.x || last.y !== to.y)) {
        const mx = Math.min(last.x, to.x), mw = Math.max(last.x + last.w, to.x + to.w) - mx;   /* stretched across both on the way, squashed a little in height */
        k.animate([{ transform: `translate(${last.x}px,${last.y}px)`, width: last.w + "px" },
          { transform: `translate(${mx}px,${(last.y + to.y) / 2 + 2}px) scaleY(.82)`, width: mw + "px", offset: .45 },
          { transform: `translate(${to.x}px,${to.y}px) scaleY(1.06)`, width: to.w + "px", offset: .8 },
          { transform: `translate(${to.x}px,${to.y}px)`, width: to.w + "px" }], { duration: 520, easing: "cubic-bezier(.3,.9,.3,1)" });
      }
      last = to;
    };
    place(false);
    new MutationObserver(() => place(true)).observe(row, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    new ResizeObserver(() => { last = null; place(false); }).observe(row);
  }
  /* settings rows, and any row of chips where exactly one is chosen (sub-menus such as 外資連買 / 外資連賣) */
  const knobbable = r => { const c = $$(":scope > .chip[aria-pressed]", r); return c.length > 1 && c.length === $$(":scope > .chip", r).length && c.filter(x => x.getAttribute("aria-pressed") === "true").length === 1; };
  const scanKnobs = root => {
    (root.matches && root.matches(".setrow") ? [root] : $$(".setrow", root)).forEach(r => { if ($$(".chip[data-v]", r).length > 1) knob(r); });
    (root.matches && root.matches(".chips") ? [root] : $$(".chips", root)).forEach(r => { if (knobbable(r)) knob(r); });
  };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scanKnobs(n); }))).observe(document.body, { childList: true, subtree: true });
  scanKnobs(document.body);

  /* ---------- the menus' own sliding highlights (sidebar, bottom bar, sub-tabs) stretch along the way, like a liquid switch ---------- */
  const HL = ".side nav .sb-hl, .apppill > .ap-hl, .anasub > i, .hmseg > i";
  const pos = el => { const m = (el.style.transform || "").match(/translate([XY]?)\(\s*(-?[\d.]+)px(?:\s*,\s*(-?[\d.]+)px)?/); if (!m) return null; return m[1] === "Y" ? { x: 0, y: +m[2] } : { x: +m[2], y: m[3] ? +m[3] : 0 }; };
  function stretchy(el) {
    if (el.__ps) return; el.__ps = true; let last = pos(el);
    new MutationObserver(() => {
      const p = pos(el); if (!p) return;
      const was = last; last = p; if (!was || calm()) return;
      const dx = p.x - was.x, dy = p.y - was.y, d = Math.hypot(dx, dy); if (d < 4) return;
      if (el.parentElement && el.parentElement.classList.contains("dragging")) return;   /* a finger is dragging it: it follows the finger */
      const k = Math.min(.45, .12 + d / 600), vert = Math.abs(dy) > Math.abs(dx);
      const a = vert ? `${1 - k * .35} ${1 + k}` : `${1 + k} ${1 - k * .35}`, b = vert ? `${1 + k * .12} ${1 - k * .2}` : `${1 - k * .2} ${1 + k * .12}`;
      el.animate([{ scale: "1 1" }, { scale: a, offset: .38 }, { scale: b, offset: .75 }, { scale: "1 1" }], { duration: 560, easing: "cubic-bezier(.3,.8,.3,1)" });
    }).observe(el, { attributes: true, attributeFilter: ["style"] });
  }
  const scanHl = root => $$(HL, root).forEach(stretchy);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches(HL)) stretchy(n); scanHl(n); } }))).observe(document.body, { childList: true, subtree: true });
  scanHl(document.body);

  /* ---------- share bloom on a stock page ---------- */
  const SAT = [["copy", '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>', "複製連結"],
    ["share", '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>', "分享"],
    ["code", '<svg viewBox="0 0 24 24"><path d="M5 8h14M5 16h14M10 4 8 20M16 4l-2 16"/></svg>', "複製代號"]];
  const curCode = () => { const m = location.hash.match(/#stock\/([0-9A-Za-z]+)/); return m ? m[1].toUpperCase() : ""; };
  async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { try { const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); return ok; } catch (e2) { return false; } } }
  function shareBtn() {
    const t = $(".stitle"); if (!t || $(".pshare", t)) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "chip pshare"; b.setAttribute("aria-expanded", "false");
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg><span>分享</span>';
    const wl = $(".swl", t); (wl || t.lastElementChild).after(b);
    let orb = null;
    const close = () => {
      if (!orb) return; const o = orb; orb = null; b.setAttribute("aria-expanded", "false"); b.lastChild.textContent = "分享";
      $$(".psat", o).forEach((s, i) => s.animate([{ transform: s.style.getPropertyValue("--to"), opacity: 1 }, { transform: "translate(0,0) scale(.3)", opacity: 0 }], { duration: calm() ? 1 : 260, delay: i * 30, easing: "ease-in", fill: "forwards" }));
      setTimeout(() => o.remove(), calm() ? 0 : 400);
    };
    b.addEventListener("click", e => {
      e.stopPropagation(); if (orb) return close();
      const r = b.getBoundingClientRect(); orb = document.createElement("div"); orb.className = "psorb";
      orb.style.left = (r.left + r.width / 2) + "px"; orb.style.top = (r.top + r.height / 2) + "px";
      const list = SAT.filter(s => s[0] !== "share" || navigator.share);
      orb.innerHTML = list.map(([k, ic, tt]) => `<button type="button" class="psat" data-k="${k}" aria-label="${tt}" title="${tt}">${ic}</button>`).join("");
      document.body.appendChild(orb); b.setAttribute("aria-expanded", "true"); b.lastChild.textContent = "關閉";
      const n = list.length, R = 64, below = r.top < 150;
      $$(".psat", orb).forEach((s, i) => {
        const a = (below ? 1 : -1) * (Math.PI / 2) + (i - (n - 1) / 2) * .78, to = `translate(${(Math.cos(a) * R).toFixed(1)}px,${(Math.sin(a) * R).toFixed(1)}px) scale(1)`;
        s.style.setProperty("--to", to); s.style.transform = to;
        if (!calm()) s.animate([{ transform: "translate(0,0) scale(.2)", opacity: 0 }, { transform: to.replace("scale(1)", "scale(1.15)"), opacity: 1, offset: .7 }, { transform: to, opacity: 1 }], { duration: 520, delay: i * 70, easing: "cubic-bezier(.2,1.3,.4,1)", fill: "backwards" });
      });
      orb.addEventListener("click", async ev => {
        const s = ev.target.closest(".psat"); if (!s) return; ev.stopPropagation();
        const code = curCode(), url = location.origin + location.pathname + "#stock/" + code, name = (($(".stitle h2") || {}).textContent || code).trim();
        if (s.dataset.k === "share") { try { await navigator.share({ title: name + " · TWstock", url }); } catch (x) {} close(); return; }
        const ok = await copyText(s.dataset.k === "code" ? code : url);
        lift(s, ok ? (s.dataset.k === "code" ? "已複製 " + code : "已複製連結") : "複製失敗", ok ? "" : "warn");
        if (ok) { bubbles(s, 3); s.animate([{ transform: s.style.getPropertyValue("--to") }, { transform: s.style.getPropertyValue("--to").replace("scale(1)", "scale(1.25)") }, { transform: s.style.getPropertyValue("--to") }], { duration: 360, easing: "cubic-bezier(.2,1.4,.4,1)" }); }
        setTimeout(close, 700);
      });
    });
    document.addEventListener("click", e => { if (orb && !orb.contains(e.target) && e.target !== b) close(); });
    addEventListener("scroll", close, { passive: true }); addEventListener("hashchange", close);
  }
  new MutationObserver(() => { if ($(".stitle") && !$(".stitle .pshare")) shareBtn(); }).observe(document.body, { childList: true, subtree: true });

  window.twPill = { bubbles, lift, done, slide };
})();

/* ======== from twflow.js ======== */
/* Flow layer: smooth wheel scrolling, a particle sweep when a page changes, and a soft light that follows the cursor.
   All three stand still when "reduce motion" is on, and none touches touch screens or trackpads (they already glide). */
(function () {
  "use strict";
  const root = document.documentElement, calm = () => !!(window.TWSet && window.TWSet.calm());
  const t0 = performance.now();

  /* ---------- smooth scrolling for a mouse wheel ---------- */
  let target = 0, cur = 0, raf = 0, own = false, pad = false, lastWheel = 0;
  const maxY = () => Math.max(0, root.scrollHeight - innerHeight);
  const SKIP = ".pal, .kbhelp, .wlcf-ov, .ctxmenu, textarea, input[type=range], select";
  function inner(el, dy) {   if (!(el instanceof Element)) return false;   /* an element in between that can scroll itself this way takes the wheel */
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      const c = getComputedStyle(el);
      if (/(auto|scroll)/.test(c.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
      }
    }
    return false;
  }
  function loop() {
    const d = target - cur;
    if (Math.abs(d) < 0.5) { cur = target; own = true; scrollTo(0, cur); raf = 0; setTimeout(() => { own = false; }, 30); return; }
    cur += d * 0.14; own = true; scrollTo(0, cur);
    raf = requestAnimationFrame(loop);
  }
  addEventListener("wheel", e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || calm() || document.hidden) return;
    /* a touchpad sends a stream of small, uneven (often fractional or sideways) steps, with bigger ones when flicked:
       once a stream shows any of that, the whole stream is left to the browser, or the two would fight and the page shakes */
    const now = performance.now(), dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    if (now - lastWheel > 400) pad = false; lastWheel = now;
    if (e.deltaMode === 0 && (e.deltaX !== 0 || !Number.isInteger(e.deltaY) || Math.abs(dy) < 50)) pad = true;
    if (pad) { if (raf) { cancelAnimationFrame(raf); raf = 0; own = false; } cur = target = scrollY; return; }
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (e.target.closest && e.target.closest(SKIP)) return;
    if (inner(e.target, dy)) return;
    if (!raf) { cur = target = scrollY; }
    const next = Math.min(maxY(), Math.max(0, target + dy));
    if (next === target && !raf) return;
    e.preventDefault(); target = next;
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: false });
  addEventListener("scroll", () => { if (!own && !raf) cur = target = scrollY; }, { passive: true });

  /* ---------- particles gather into the new page ---------- */
  let cv = null, ctx = null, anim = 0;
  function sweep() {
    if (calm() || document.hidden || performance.now() - t0 < 2500) return;
    if (!cv) { cv = document.createElement("canvas"); cv.className = "twsweep"; cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-noi18n", ""); document.body.appendChild(cv); ctx = cv.getContext("2d"); }
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    const left = W > 900 ? 280 : 0, top = 90, cols = Math.round((W - left) / 46), rows = Math.round((H - top) / 46);
    const cs = getComputedStyle(root), cols2 = [cs.getPropertyValue("--color-accent").trim() || "#5b8cff", cs.getPropertyValue("--aur-b").trim() || cs.getPropertyValue("--color-accent").trim() || "#2bd4c4"];
    const P = [];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = left + (i + .5) * (W - left) / cols, y = top + (j + .5) * (H - top) / rows, a = Math.random() * 6.283, r = 80 + Math.random() * 260;
      P.push({ x, y, sx: x + Math.cos(a) * r, sy: y + Math.sin(a) * r, d: Math.random() * 0.25, c: cols2[(i + j) & 1] });
    }
    cancelAnimationFrame(anim);
    const T0 = performance.now(), DUR = 760;
    (function f(now) {
      const k = (now - T0) / DUR;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (k >= 1.25) { cv.style.display = "none"; return; }
      cv.style.display = "";
      for (const p of P) {
        const t = Math.min(1, Math.max(0, (k - p.d) / 0.75)), e = 1 - Math.pow(1 - t, 3);
        ctx.globalAlpha = Math.sin(Math.PI * t) * 0.8; ctx.fillStyle = p.c;
        ctx.fillRect(p.sx + (p.x - p.sx) * e - 1.5, p.sy + (p.y - p.sy) * e - 1.5, 3, 3);
      }
      anim = requestAnimationFrame(f);
    })(T0);
  }
  /* the particle sweep on a page change was removed at the user's request (sweep() is kept but not called) */

  /* ---------- a soft light that follows the cursor ---------- */
  let glow = null, gx = -999, gy = -999, tx = -999, ty = -999, graf = 0;
  function gloop() {
    gx += (tx - gx) * 0.16; gy += (ty - gy) * 0.16;
    glow.style.transform = `translate(${gx - 280}px,${gy - 280}px)`;
    graf = Math.abs(tx - gx) + Math.abs(ty - gy) > 0.8 ? requestAnimationFrame(gloop) : 0;
  }
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || calm()) return;
    if (!glow) { glow = document.createElement("div"); glow.className = "twglow"; glow.setAttribute("aria-hidden", "true"); document.body.appendChild(glow); gx = e.clientX; gy = e.clientY; }
    glow.style.opacity = "1"; tx = e.clientX; ty = e.clientY;
    if (!graf) graf = requestAnimationFrame(gloop);
  }, { passive: true });
  document.addEventListener("pointerleave", () => { if (glow) glow.style.opacity = "0"; });

  const css = document.createElement("style");
  css.textContent = `.twsweep{position:fixed;inset:0;z-index:60;pointer-events:none}
.twglow{position:fixed;left:0;top:0;width:560px;height:560px;z-index:1;pointer-events:none;opacity:0;transition:opacity .4s;border-radius:50%;
 background:radial-gradient(circle,color-mix(in oklab,var(--color-accent) 16%,transparent),transparent 65%);will-change:transform}
[data-calm] .twglow,[data-calm] .twsweep{display:none}
@media (hover:none){.twglow{display:none}}`;
  document.head.appendChild(css);
})();

/* ======== from twmotion.js ======== */
/* Shared motion layer (the same code in TWstock and EZexams; only CONFIG differs). It adds what the two animation
   guides ask for and that the pages did not have yet:
     1. popups, menus and tooltips that had no entrance get one: 180ms ease-out, growing from where they were opened
     2. press feedback on anything pressable that had none
     3. the content of a <details> fades in when it opens
     4. nothing animates when the keyboard did it (shortcuts and tab arrows are used too often to wait for)
     5. endless animations pause while they are off screen
   It never replaces an animation that is already there. */
(function () {
  "use strict";
  if (!document.body || !document.body.animate) return;
  const CONFIG = {
    /* [selector, kind, transform-origin] kind: menu | tip | dialog */
    popups: [
      [".ctxmenu", "menu"], [".ssug", "menu", "top center"], [".cpsug", "menu", "top right"], [".hmcard", "menu", "center"],
      [".kbhelp", "dialog"], [".pal-box", "dialog"], [".fxshare-box", "dialog"],
      [".ktip", "tip"], [".hmtip", "tip"], [".fxpeek", "menu"], [".toast", "menu", "bottom right"],
    ],
    shortcut: (e, typing) => ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || e.key === "Escape" ||
      (!typing && (/^[1-9/?]$/.test(e.key) || (/^Arrow/.test(e.key) && !!(e.target.closest && e.target.closest(".dtabs, [role=tablist]"))))),
  };
  const calm = { get matches() { return !!(window.TWSet && window.TWSet.calm()); } };
  const root = document.documentElement;

  const css = document.createElement("style");
  css.textContent = `
:root { --motion-out: cubic-bezier(.23, 1, .32, 1); --motion-in-out: cubic-bezier(.77, 0, .175, 1); }
/* zero specificity: anything that already has its own transition or press style keeps it */
:where(button, [role="button"], [role="tab"], summary) { transition: scale 140ms var(--motion-out); }
:where(button, [role="button"], summary):where(:active:not(:disabled)) { scale: .97; }
html.kb-now *, html.kb-now *::before, html.kb-now *::after { transition-duration: 0s !important; transition-delay: 0s !important; }
`;
  document.head.insertBefore(css, document.head.firstChild);

  /* ---------- keyboard ---------- */
  let kbUntil = 0, kbTimer = 0;
  const byKeyboard = () => performance.now() < kbUntil;
  addEventListener("keydown", e => {
    const t = e.target, typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""));
    if (!CONFIG.shortcut(e, typing)) return;
    kbUntil = performance.now() + 450; root.classList.add("kb-now");
    clearTimeout(kbTimer); kbTimer = setTimeout(() => root.classList.remove("kb-now"), 450);
  }, true);
  addEventListener("pointerdown", () => { kbUntil = 0; root.classList.remove("kb-now"); }, true);

  /* ---------- entrances for popups that have none ---------- */
  const KIND = { menu: [180, .96, -4], tip: [125, 1, 0], dialog: [220, .96, 8] };
  const shownState = new WeakMap();
  const visible = el => el.isConnected && !el.hidden && el.getClientRects().length > 0;
  function enter(el, kind, origin) {
    const was = shownState.get(el), now = visible(el);
    shownState.set(el, now);
    if (!now || was) return;
    /* its own entrance (CSS or script) wins */
    if (el.getAnimations().length) return;
    const [ms, from, dy] = KIND[kind];
    if (origin && !el.style.transformOrigin) el.style.transformOrigin = origin;
    const still = calm.matches;
    el.animate(still ? [{ opacity: 0 }, { opacity: getComputedStyle(el).opacity }]
      : [{ opacity: 0, scale: String(from), translate: "0 " + dy + "px" }, { opacity: getComputedStyle(el).opacity, scale: "1", translate: "0 0" }],
      { duration: ms, easing: "cubic-bezier(.23,1,.32,1)" });
  }
  const sweep = () => CONFIG.popups.forEach(([sel, kind, origin]) => document.querySelectorAll(sel).forEach(el => enter(el, kind, origin)));
  const ANY = CONFIG.popups.map(p => p[0]).join(",");
  let queued = false;
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sweep(); }); } };
  new MutationObserver(list => {
    if (list.some(m => (m.type === "attributes" ? m.target.matches(ANY) || !!m.target.querySelector(ANY)
      : [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1 && (n.matches(ANY) || !!n.querySelector(ANY)))))) queue();
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "open"] });
  /* a popup that closed must be able to come in again */
  sweep();

  /* ---------- <details> ---------- */
  document.addEventListener("toggle", e => {
    const d = e.target; if (!d || d.tagName !== "DETAILS" || !d.open || byKeyboard()) return;
    [...d.children].forEach((c, i) => {
      if (c.tagName === "SUMMARY" || c.getAnimations().length) return;
      c.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, translate: "0 -6px" }, { opacity: 1, translate: "0 0" }],
        { duration: 200, delay: Math.min(i - 1, 4) * 40, easing: "cubic-bezier(.23,1,.32,1)", fill: "backwards" });
    });
  }, true);

  /* ---------- endless animations rest while off screen ---------- */
  if (window.IntersectionObserver && document.getAnimations) {
    const paused = new WeakMap(), watched = new Set(), onScreen = new WeakMap();
    /* read from the document's list: animations on ::before / ::after are not returned by the element itself */
    const apply = (el, list) => list.forEach(a => {
      if (!a.effect || a.effect.target !== el || a.effect.getComputedTiming().iterations !== Infinity) return;
      if (el.closest && el.closest(".tape, .aurora")) return;   /* the 暫停 / 播放 button owns these through CSS; a script play() here would override it */
      if (onScreen.get(el) === false) { if (a.playState === "running") { a.pause(); paused.set(a, true); } }
      else if (paused.get(a)) { paused.delete(a); a.play(); }
    });
    const io = new IntersectionObserver(es => es.forEach(en => { onScreen.set(en.target, en.isIntersecting); apply(en.target, document.getAnimations()); }), { rootMargin: "120px" });
    setInterval(() => {
      if (document.hidden) return;
      const all = document.getAnimations();
      all.forEach(a => {
        const el = a.effect && a.effect.target;
        if (el && !watched.has(el) && a.effect.getComputedTiming().iterations === Infinity) { watched.add(el); io.observe(el); }
      });
      watched.forEach(el => { if (!el.isConnected) { io.unobserve(el); watched.delete(el); } else apply(el, all); });
    }, 2000);
  }
})();
