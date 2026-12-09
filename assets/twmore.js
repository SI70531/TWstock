/* TWstock extras: 走勢疊圖 and 除權息日曆 (two more sub-tabs of 股票), the opening / closing ritual,
   swipe between watchlist stocks, pull to refresh and keyboard shortcuts. Everything reads from TWDash.api. */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  const ok = Number.isFinite, RM = false;
  let A = null;
  const taipei = () => { const d = new Date(Date.now() + 8 * 3600e3); return { wd: d.getUTCDay(), m: d.getUTCHours() * 60 + d.getUTCMinutes(), s: d.getUTCSeconds(), md: (d.getUTCMonth() + 1) + "/" + d.getUTCDate(), iso: d.toISOString().slice(0, 10) }; };

  /* ================= 走勢疊圖 ================= */
  const COL = [2, 1, 5, 4, 6, 8].map(n => `var(--series-${n})`);
  const CM = { sel: null, span: 60 };
  function cmBuild(dl) {
    const card = document.createElement("div"); card.className = "dcard cm"; card.dataset.sub = "cm"; card.hidden = true;
    card.innerHTML = `<div class="aihead"><div><h3>走勢疊圖</h3></div><span class="sub cmn">起點＝0%</span></div>
      <div class="chips cmspan">${[[20, "20 日"], [60, "60 日"], [120, "120 日"]].map(([n, t]) => `<button type="button" class="chip" data-span="${n}">${t}</button>`).join("")}</div>
      <div class="chips cmpick"></div><div class="cmadd"><input class="in cmq" type="text" list="twstocks" autocomplete="off" placeholder="輸入代號或名稱，加入疊圖" aria-label="加入疊圖"></div><div class="cmout"><p class="sub">載入中…</p></div>`;
    dl.appendChild(card);
    $(".cmq", card).addEventListener("change", e => {
      const inp = e.target, v = inp.value.trim(); if (!v) return;
      const by = A.DB.by, tok = v.split(/\s+/)[0].toUpperCase(), hit = by.get(tok) || A.DB.list.find(x => x.name === v || x.code === tok) || A.DB.list.find(x => x.code.toUpperCase().startsWith(tok) || x.name.includes(v)) || (/^\d{4,6}[A-Z]?$/.test(tok) ? { code: tok } : null);
      if (!hit) { inp.classList.add("bad"); inp.animate([{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "none" }], { duration: 260 }); setTimeout(() => inp.classList.remove("bad"), 600); return; }
      inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true }));
      if (!CM.sel) CM.sel = [];
      if (CM.sel.includes(hit.code)) return;
      if (CM.sel.length >= 5) CM.sel.shift();
      CM.sel.push(hit.code); A.store.set("twmore-cmsel", CM.sel); cmPaint(true);
    });
    $(".cmq", card).addEventListener("keydown", e => { if (e.key === "Enter" && !e.defaultPrevented) { e.preventDefault(); e.target.dispatchEvent(new Event("change", { bubbles: true })); } });
    card.addEventListener("click", e => {
      const sp = e.target.closest("[data-span]"); if (sp) { CM.span = +sp.dataset.span; A.store.set("twmore-cmspan", CM.span); cmPaint(true); return; }
      const c = e.target.closest("[data-pick]"); if (!c) return;
      const k = c.dataset.pick, i = CM.sel.indexOf(k);
      if (i >= 0) CM.sel.splice(i, 1); else if (CM.sel.length < 5) CM.sel.push(k);
      A.store.set("twmore-cmsel", CM.sel); cmPaint(true);
    });
  }
  async function cmPaint(anim) {
    const card = $("#dpList .cm"); if (!card || card.hidden && !anim) return;
    const W = A.watch().slice(0, 12);
    if (!CM.sel || (!CM.sel.length && A.store.get("twmore-cmsel", null) == null)) CM.sel = (A.store.get("twmore-cmsel", null) || W.slice(0, 4)).filter(c => A.DB.by.get(c));
    CM.span = A.store.get("twmore-cmspan", CM.span);
    $$("[data-span]", card).forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.span === CM.span)));
    $(".cmpick", card).innerHTML = CM.sel.map((c, i) => `<button type="button" class="chip" data-pick="${A.esc(c)}" aria-pressed="true" style="--cmc:${COL[i % COL.length]}" aria-label="移除 ${A.esc((A.DB.by.get(c) || {}).name || c)}">${A.esc((A.DB.by.get(c) || {}).name || c)} <span aria-hidden="true">×</span></button>`).join("");
    const out = $(".cmout", card);
    if (!CM.sel.length) { out.innerHTML = `<p class="sub">輸入代號或名稱，加入 2–5 檔。</p>`; return; }
    const sets = await Promise.all(CM.sel.map(async c => { try { const got = await A.loadHist(c), h = A.HIST.get(c); const cs = (Array.isArray(got) ? got : h && h.cs ? h.cs : []).slice(-CM.span); return { c, cs }; } catch (e) { return { c, cs: [] }; } }));
    const ok2 = sets.filter(s => s.cs.length > 5); if (!ok2.length) { out.innerHTML = `<p class="sub">沒有資料。</p>`; return; }
    const n = Math.max(...ok2.map(s => s.cs.length)), series = ok2.map((s, i) => ({ ...s, i, v: s.cs.map(r => (r[4] / s.cs[0][4] - 1) * 100) }));
    const all = series.flatMap(s => s.v), lo = Math.min(0, ...all), hi = Math.max(0, ...all), sp = hi - lo || 1, Wd = 320, H = 170, X = k => 8 + k / (n - 1) * (Wd - 70), Y = v => 10 + (hi - v) / sp * (H - 24);
    const grid = [lo, 0, hi].map(v => `<line x1="8" x2="${Wd - 62}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="cmg${v === 0 ? " z" : ""}"/><text x="${Wd - 58}" y="${(Y(v) + 3).toFixed(1)}">${v.toFixed(0)}%</text>`).join("");
    const lines = series.map(s => `<polyline class="cml" style="stroke:${COL[CM.sel.indexOf(s.c) % COL.length]}" points="${s.v.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(" ")}"/>`).join("");
    out.innerHTML = `<svg class="cmsvg" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none" role="img" aria-label="走勢疊圖">${grid}${lines}</svg>
      <div class="cmleg">${series.sort((a, b) => b.v[b.v.length - 1] - a.v[a.v.length - 1]).map(s => { const v = s.v[s.v.length - 1]; return `<span><i style="background:${COL[CM.sel.indexOf(s.c) % COL.length]}"></i>${A.esc((A.DB.by.get(s.c) || {}).name || s.c)} <b class="${A.tone(v)}">${v > 0 ? "+" : ""}${v.toFixed(1)}%</b></span>`; }).join("")}</div>`;
    if (!RM) $$(".cml", out).forEach((p, i) => { const L = p.getTotalLength ? p.getTotalLength() : 600; p.style.strokeDasharray = L; p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 900, delay: i * 120, easing: "ease-out", fill: "backwards" }).onfinish = () => { p.style.strokeDasharray = ""; }; });
  }

  /* ================= 除權息日曆 ================= */
  let DVROWS = null;
  function dvBuild(dl) {
    const card = document.createElement("div"); card.className = "dcard dv"; card.dataset.sub = "dv"; card.hidden = true;
    card.innerHTML = `<div class="aihead"><div><h3>除權息日曆</h3></div><span class="sub dvn"></span></div><div class="chips dvseg"><button type="button" class="chip" data-dv="w" aria-pressed="true">自選股</button><button type="button" class="chip" data-dv="a" aria-pressed="false">全部</button></div><div class="dvout"><p class="sub">載入中…</p></div>`;
    dl.appendChild(card);
    card.addEventListener("click", e => {
      const b = e.target.closest("[data-dv]"); if (b) { $$("[data-dv]", card).forEach(x => x.setAttribute("aria-pressed", String(x === b))); dvPaint(); return; }
      const r = e.target.closest("[data-code]"); if (r) A.openStock(r.dataset.code);
    });
  }
  const dvDate = v => { const m = String(v || "").match(/(\d{2,4})\D?(\d{2})\D?(\d{2})/); if (!m) return ""; let y = +m[1]; if (y < 1911) y += 1911; return `${y}-${m[2]}-${m[3]}`; };
const openJ = async p => { try { const a = await A.J(`${A.worker}/tw/open?p=${encodeURIComponent(p)}`); if (Array.isArray(a) && a.length) return a; } catch (e) {} return A.J("https://openapi.twse.com.tw/v1/" + p); };
      async function dvLoad() {
    if (DVROWS) return DVROWS;
    const a = await openJ("exchangeReport/TWT48U_ALL"), t = taipei().iso;
    DVROWS = (Array.isArray(a) ? a : []).map(x => {
      const ks = Object.keys(x), code = String(x[ks.find(k => /代號|Code/i.test(k))] || "").trim(), name = String(x[ks.find(k => /名稱|Name/i.test(k))] || "").trim();
      const dk = ks.find(k => /除(權|息)(交易)?日|ExRight|Exdiv|Ex.?date/i.test(k) && dvDate(x[k])) || ks.find(k => !/^(Date|資料日期)$/i.test(k) && /日期|Date/i.test(k) && dvDate(x[k])) || (dvDate(x.Date) ? "Date" : undefined);   /* TWT48U_ALL: Date = ex-date, Exdividend = 權/息 */
      const kind = String(x.Exdividend || x[ks.find(k => /權值|息值|權\/息|Rights|Type|類別/i.test(k))] || "").trim(), ck = ks.find(k => /現金|Cash/i.test(k) && ok(parseFloat(String(x[k]).replace(/,/g, "")))), sk = ks.find(k => /股票|Stock/i.test(k) && ok(parseFloat(String(x[k]).replace(/,/g, ""))));
      return { code, name, d: dk ? dvDate(x[dk]) : "", kind, cash: ck ? parseFloat(String(x[ck]).replace(/,/g, "")) : null, stock: sk ? parseFloat(String(x[sk]).replace(/,/g, "")) : null };
    }).filter(r => r.code && r.d && r.d >= t).sort((a, b) => (a.d < b.d ? -1 : 1));
    return DVROWS;
  }
  async function dvPaint() {
    const card = $("#dpList .dv"); if (!card) return; const out = $(".dvout", card);
    try {
      const rows = await dvLoad(), W = new Set(A.watch()), onlyW = $("[data-dv=w]", card).getAttribute("aria-pressed") === "true";
      if (onlyW && !rows.some(r => W.has(r.code)) && !card.dataset.auto) { card.dataset.auto = "1"; $$("[data-dv]", card).forEach(x => x.setAttribute("aria-pressed", String(x.dataset.dv === "a"))); dvPaint(); return; }   /* nothing of yours goes ex soon: show everyone */
      let list = rows.filter(r => !onlyW || W.has(r.code)); const total = list.length; list = list.slice(0, 120);
      $(".dvn", card).textContent = total ? `${total} 檔` : "";
      if (!list.length) { out.innerHTML = `<p class="sub">沒有資料。</p>`; return; }
      const by = {}; list.forEach(r => (by[r.d] = by[r.d] || []).push(r));
      const wd = "日一二三四五六";
      out.innerHTML = Object.entries(by).map(([d, rs]) => `<div class="dvday"><div class="dvdh"><b>${+d.slice(5, 7)}/${+d.slice(8)}</b><span>週${wd[new Date(d + "T00:00:00Z").getUTCDay()]}</span></div>${rs.map(r => `<button type="button" class="instrow dvrow" data-code="${A.esc(r.code)}"><span class="nm"><b>${A.esc(r.name)}</b><em>${A.esc(r.code)}</em></span><span class="dvk">${A.esc(r.kind || "")}</span><span class="dvv">${r.cash != null ? "現金 " + r.cash : ""}${r.stock != null && r.stock > 0 ? " 股票 " + r.stock : ""}</span></button>`).join("")}</div>`).join("");
      if (!RM) A.rise($$(".dvday", out).slice(0, 12), 40);
    } catch (e) { out.innerHTML = `<p class="sub">讀不到資料。</p>`; }
  }

  /* put the two cards and their buttons into 股票 */
  function mountList() {
    const dl = $("#dpList"), bar = dl && $(".lsub", dl); if (!dl || !bar || $(".dv", dl)) return !!$(".dv", dl);
    [["dv", "除息"]].forEach(([k, l]) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.dataset.sub = k; b.setAttribute("aria-selected", "false"); b.textContent = l; bar.appendChild(b); });
    dvBuild(dl);
    bar.addEventListener("click", e => { const b = e.target.closest("[data-sub]"); if (!b) return; if (b.dataset.sub === "cm") setTimeout(() => cmPaint(true), 30); if (b.dataset.sub === "dv") setTimeout(dvPaint, 30); });
    return true;
  }

  /* ================= opening / closing ritual ================= */
  let prevPhase = null;
  function ritualShow(kind) {
    if (document.hidden) return;
    const ix = A.IDX[0], p = ok(ix.z) && ok(ix.y) ? (ix.z / ix.y - 1) * 100 : null;
    const sw = document.createElement("div"); sw.className = "ritsweep"; document.body.appendChild(sw);
    const tx = document.createElement("div"); tx.className = "ritchip " + (p == null ? "" : p >= 0 ? "up" : "down");
    tx.innerHTML = `<b>${kind === "open" ? "台股開盤" : "台股收盤"}</b><span>加權 ${ok(ix.z) ? A.fmt(ix.z, 2) : "—"}${p == null ? "" : `　${p > 0 ? "+" : ""}${p.toFixed(2)}%`}</span>`;
    document.body.appendChild(tx);
    if (RM) { setTimeout(() => { sw.remove(); tx.remove(); }, 3500); return; }
    sw.animate([{ transform: "translateX(-110%)", opacity: 0 }, { opacity: 1, offset: .2 }, { transform: "translateX(110%)", opacity: 0 }], { duration: 1600, easing: "cubic-bezier(.4,0,.2,1)" }).onfinish = () => sw.remove();
    tx.animate([{ opacity: 0, transform: "translate(-50%,-14px) scale(.92)" }, { opacity: 1, transform: "translate(-50%,0) scale(1)", offset: .15 }, { opacity: 1, transform: "translate(-50%,0)", offset: .85 }, { opacity: 0, transform: "translate(-50%,-10px)" }], { duration: 4200, easing: "ease-out" }).onfinish = () => tx.remove();
  }
  function ritualTick() {
    const t = taipei(), wk = t.wd >= 1 && t.wd <= 5, ph = !wk ? "off" : t.m < 540 ? "pre" : t.m < 810 ? "day" : "post";
    if (prevPhase && ph !== prevPhase) { if (prevPhase === "pre" && ph === "day") ritualShow("open"); else if (prevPhase === "day" && ph === "post") ritualShow("close"); }
    prevPhase = ph;
  }

  /* ================= swipe to the next / previous watchlist stock (touch) ================= */
  function swipe() {
    let x0 = 0, y0 = 0, t0 = 0, ok0 = false;
    document.addEventListener("touchstart", e => {
      ok0 = false; if (A.tabNow() !== "dpStock" || e.touches.length !== 1) return;
      if (e.target.closest("svg, canvas, input, textarea, select, table, .ltblwrap, .kc, .peek, .ixdetail, [data-noswipe]")) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); ok0 = true;
    }, { passive: true });
    document.addEventListener("touchend", e => {
      if (!ok0) return; ok0 = false; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Date.now() - t0 > 700 || Math.abs(dx) < 80 || Math.abs(dy) > 45 || Math.abs(dx) < Math.abs(dy) * 2.2) return;
      stepStock(dx < 0 ? 1 : -1, true);
    }, { passive: true });
  }
  function stepStock(dir, swiped) {
    const W = A.watch(); if (!W.length) return;
    const i = W.indexOf(A.code()), nx = W[((i < 0 ? (dir > 0 ? -1 : 0) : i) + dir + W.length) % W.length];
    if (nx === A.code()) return;
    const host = $("#dpStock"); if (host && !RM && swiped) host.animate([{ transform: `translateX(${dir * 28}px)`, opacity: .4 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" });
    A.openStock(nx);
    if (navigator.vibrate) navigator.vibrate(8);
  }

  /* ================= pull down to refresh (touch, at the top of the page) ================= */
  /* ================= keyboard ================= */
  const KEYS = [["/", "跳到搜尋框"], ["Ctrl K", "搜尋股票、切換頁面或外觀"], ["1 至 9", "切換 總覽／他國股市概況／籌碼／產業／股票／持股與損益／分析／復盤／市場日曆"], ["↑ ↓", "在股票清單上下移動；在排序把手上移動順序"], ["Enter", "打開選到的股票"], ["J　K", "個股頁：下一檔／上一檔自選股"], ["R", "立即更新行情"], ["?", "顯示這份說明"], ["Esc", "關閉視窗"]];
  function keyHelp() {
    let el = $(".kbhelp:not(.setdlg)"); if (el) { el._close(); return; }
    el = document.createElement("div"); el.className = "kbhelp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "鍵盤快捷鍵");
    el.innerHTML = `<div class="kbcard"><h3>鍵盤快捷鍵</h3>${KEYS.map(([k, t]) => `<div><kbd>${k}</kbd><span>${t}</span></div>`).join("")}<button type="button" class="btn kbclose">關閉</button></div>`;
    let done = null;
    el._close = () => { if (!el.isConnected) return; done(); el.remove(); };
    el.addEventListener("click", () => el._close()); document.body.appendChild(el);
    done = window.twDialog(el, el._close);
    if (!RM) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); $(".kbcard", el).animate([{ transform: "scale(.94) translateY(8px)" }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.9,.3,1.2)" }); }
  }
  function keys() {
    document.addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "?") { e.preventDefault(); keyHelp(); return; }
      if (e.key === "/") { e.preventDefault(); document.dispatchEvent(new Event("twdash:palette")); return; }
      if (/^[1-9]$/.test(e.key)) { const p = ["dpOverview", "dpList", "dpHold", "dpPre", "dpRev", "dpChip", "dpInd", "dpGlobe", "dpDeriv"][+e.key - 1], b = $(`.dtabs button[data-p="${p}"]`); if (b && !b.hidden) b.click(); return; }
      if ((e.key === "j" || e.key === "k") && A.tabNow() === "dpStock" && !(t && t.matches && t.matches("tr[data-code]"))) { stepStock(e.key === "j" ? 1 : -1, false); return; }
      if (e.key === "r" || e.key === "R") { A.refresh && A.refresh(); }
    });
  }

  function start() {
    A = window.TWDash && window.TWDash.api; if (!A) return;
    setInterval(() => { if (!document.hidden) ritualTick(); }, 5000); ritualTick();
    swipe(); keys();
    sideToggle(); instant(); popAnim(); closeAnim(); actionAnim(); visAnim(); sortTables(); sidePlus(); syncInit();
    window.TWDash.ritual = ritualShow;      /* TWDash.ritual("open") plays the opening animation for a look */
  }
  /* closing animates too: setting .hidden = true on a pop-open element first plays a short fade/sink, then hides it */
  function closeAnim() {
    const POP = ".ixdetail, .hmtip, .ktip, .kbcard, .sresults, .searchbox, [role=dialog], [role=menu], [role=listbox], [role=tooltip], .popover, .menu-pop";
    const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "hidden"); if (!d || !d.set) return;
    const pend = new WeakMap();
    Object.defineProperty(HTMLElement.prototype, "hidden", { configurable: true, enumerable: d.enumerable, get() { return pend.has(this) ? true : d.get.call(this); }, set(v) {
      const el = this;
      if (pend.has(el)) { if (v) return; try { pend.get(el).cancel(); } catch (e) {} pend.delete(el); }
      if (v && !el.__noClose && !d.get.call(el) && el.matches(POP) && el.isConnected && el.getClientRects().length) {
        let a; try { a = el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(10px) scale(.98)" }], { duration: 140, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" }); } catch (e) { d.set.call(el, v); return; }
        pend.set(el, a);
        a.onfinish = () => { pend.delete(el); d.set.call(el, true); try { a.cancel(); } catch (e) {} };
        return;
      }
      d.set.call(el, v);
    } });
  }
  /* anything an action adds to the page (rows, cards, results, panels) rises in; live refreshes stay quiet */
  function actionAnim() {
    let at = 0; const mark = () => { at = Date.now(); };
    ["click", "keydown", "change", "submit", "pointerup"].forEach(t => document.addEventListener(t, mark, true));
    /* removed items leave too: a ghost copy collapses in place while the real node goes at once */
    const rm = Element.prototype.remove, rc = Node.prototype.removeChild;
    const ghost = el => {
      try {
        if (el.__noClose || Date.now() - at > 1200 || !(el instanceof HTMLElement) || !el.isConnected || !el.closest(".app") || el.closest(".side, .topbar, .sbtog, svg, .ixdetail, .xghost") || /^(SCRIPT|STYLE|TR|TD|TH|OPTION)$/.test(el.tagName)) return;
        const r = el.getBoundingClientRect(); if (r.height < 24 || r.width < 40 || !el.parentNode) return;
        const g = el.cloneNode(true); g.removeAttribute("id"); g.querySelectorAll("[id]").forEach(x => x.removeAttribute("id")); g.classList.add("xghost"); g.setAttribute("aria-hidden", "true"); g.style.cssText += `;pointer-events:none;overflow:hidden;box-sizing:border-box;height:${r.height}px`;
        el.parentNode.insertBefore(g, el);
        const a = g.animate([{ height: r.height + "px", opacity: 1, transform: "none" }, { height: "0px", opacity: 0, transform: "translateX(-14px)", marginTop: "0px", marginBottom: "0px", paddingTop: "0px", paddingBottom: "0px" }], { duration: 260, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" });
        a.onfinish = () => rm.call(g);
      } catch (e) {}
    };
    Element.prototype.remove = function () { ghost(this); return rm.call(this); };
    Node.prototype.removeChild = function (c) { ghost(c); return rc.call(this, c); };
    new MutationObserver(ms => {
      if (Date.now() - at > 1200) return;
      let n = 0;
      ms.forEach(m => m.addedNodes.forEach(el => {
        if (el.nodeType !== 1 || n > 40 || el.closest(".side, .topbar, .sbtog, svg, .ixdetail")) return;
        const h = el.getBoundingClientRect(); if (h.height < 24 || h.width < 40) return;
        try { el.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: Math.min(n, 12) * 28, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }); } catch (e) {} n++;
      }));
    }).observe(document.querySelector(".app") || document.body, { subtree: true, childList: true });
  }
  /* ================= the same data on every device of one account: holdings, cash, trades, alerts, watchlists (stored in the Worker under the account's login code) ================= */
  function syncInit() {
    /* every key of the owner's own data (watchlists, holdings, trades, alerts, simulated account, compare and screener picks, settings) — not the caches */
    const SKIP = /^(twh:|twinst-|twdash-m-|twlog-(?!ai$|pm$)|twstock-device|tw-sync|twmain-calc|twlab-backup-at|tw\.sbhide|twtrade-wl-seed|twres:|twbs$|twarch-close|twintro|twres)/, WATCHK = new Set(["twtrade-watch", "twtrade-wl"]);
    const mine = k => /^tw/.test(k) && !SKIP.test(k), TK = "tw-sync-t", SK = "tw-sync-seen";
    const rd = k => { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } }, wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const url = A.worker + "/tw/sync"; let pushT = 0, busy = false;
    const post = body => fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-TW": "1" }, body: JSON.stringify(body) }).then(r => r.json());
    const raw = A.store.set.bind(A.store);
    A.store.set = (k, v) => { raw(k, v); if (mine(k)) { clearTimeout(pushT); pushT = setTimeout(sync, 1500); } };
    async function sync() {
      if (window.twAcct && !window.twAcct.get()) return;   /* no account yet: nothing goes up or comes down */
      if (busy) { clearTimeout(pushT); pushT = setTimeout(sync, 1500); return; } busy = true;
      try {
        const first = localStorage.getItem(SK) == null, t = rd(TK), seen = rd(SK), push = {}, applied = [];
        /* a key whose text changed since the last sync was edited here (whatever wrote it) */
        Object.keys(localStorage).filter(mine).forEach(k => { const v = localStorage.getItem(k); if (v != null && v.length < 60000 && seen[k] !== v) { if (!first) t[k] = Date.now(); seen[k] = v; } });
        const r0 = await post({ set: {} }), rem = (r0 && r0.data) || {};
        if (!r0 || !r0.data) { window.__twSync = { err: (r0 && r0.error && (r0.error.message || r0.error.code)) || "Worker 沒有回應", t: Date.now() }; document.dispatchEvent(new Event("tw:syncstate")); busy = false; return; }
        new Set([...Object.keys(rem), ...Object.keys(t), ...Object.keys(localStorage).filter(mine)]).forEach(k => {   /* local keys too: a device's first sync uploads what only it has */
          if (!mine(k)) return; const r = rem[k], lt = t[k] || 0, lv = localStorage.getItem(k);
          if (r && r.t > lt) {   /* the account's copy wins over anything this device never synced (a new account takes the device's data at sign-in, when the account is still empty) */ const txt = JSON.stringify(r.v); try { localStorage.setItem(k, txt); } catch (e) {} t[k] = r.t; seen[k] = txt; applied.push(k); }
          else if (lv != null && lv.length < 60000 && (!r || lt > r.t)) { let v; try { v = JSON.parse(lv); } catch (e) { v = lv; } push[k] = { v, t: lt || Date.now() }; t[k] = push[k].t; }
        });
        wr(TK, t); wr(SK, seen);
        if (Object.keys(push).length) { const r1 = await post({ set: push }); if (r1 && r1.error) { window.__twSync = { err: r1.error.message || r1.error.code || "上傳失敗", t: Date.now() }; document.dispatchEvent(new Event("tw:syncstate")); busy = false; return; } }
        window.__twSync = { ok: Date.now() }; document.dispatchEvent(new Event("tw:syncstate"));
        if (applied.length) {
          if (applied.some(k => WATCHK.has(k) || k === "twmain-set")) { const last = +sessionStorage.getItem("tw-sync-rl") || 0; if (Date.now() - last > 60000) { sessionStorage.setItem("tw-sync-rl", String(Date.now())); location.reload(); return; } }
          document.dispatchEvent(new Event("twlab:hold")); document.dispatchEvent(new Event("tw:synced"));
        }
      } catch (e) { window.__twSync = { err: "連不上 Worker", t: Date.now() }; document.dispatchEvent(new Event("tw:syncstate")); } finally { busy = false; }
    }
    /* nothing is synced before an account is signed in (the intro asks for it) */
    const go = () => { sync(); setInterval(() => { if (!document.hidden && window.twAcct && window.twAcct.get()) sync(); }, 45000); };
    if (window.twAcct && !window.twAcct.get()) document.addEventListener("tw:acct", go, { once: true }); else go(); document.addEventListener("visibilitychange", () => { if (!document.hidden && window.twAcct && window.twAcct.get()) sync(); });
    addEventListener("pagehide", () => { clearTimeout(pushT); });
  }
  /* ================= sidebar extras: price alerts, holdings and P&L, market calendar, recently viewed ================= */
  function sidePlus() {
    const side = $(".side"), nav = side && $("nav", side); if (!side || !nav || $(".sb-tools", side)) { if (!side) setTimeout(sidePlus, 600); return; }
    const store = A.store, fmt = A.fmt, esc = A.esc, DB = A.DB;
    const IC = {
      alert: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
      hold: '<rect x="3.5" y="7" width="17" height="12" rx="2.5"/><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7M3.5 12.5h17"/>',
      cal: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'
    };
    const PID = { alert: "dpAlert", hold: "dpHold", cal: "dpCal" }, tools = nav;
    $$("nav button", side).forEach(bt => { if (/^(dpAlert|dpHold)$/.test(bt.dataset.p)) bt.insertAdjacentHTML("beforeend", '<em class="sbn" hidden></em>'); });
    const rec = document.createElement("div"); rec.className = "sb-recent"; rec.innerHTML = '<div class="sb-h">最近瀏覽</div><div class="sb-rlist"></div>'; nav.after(rec);
    const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "flat"), num = v => (Number.isFinite(v) ? v : NaN), sgn = (v, d = 0) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
    const px = c => { const x = DB.by.get(c); return x ? num(x.price) : NaN; };
    const nm = c => { const x = DB.by.get(c); return x ? x.name : c; };

    /* ----- recently viewed ----- */
    const RK = "tw-recent";
    const noteHash = () => { const m = location.hash.match(/#stock\/([0-9A-Za-z]+)/); if (!m) return; const c = m[1].toUpperCase(), L = (store.get(RK, []) || []).filter(x => x !== c); L.unshift(c); store.set(RK, L.slice(0, 8)); paintRecent(); };
    function paintRecent() {
      const L = (store.get(RK, []) || []).filter(c => DB.by.get(c)).slice(0, 6), box = $(".sb-rlist", rec); rec.hidden = !L.length;
      const html = L.map(c => { const x = DB.by.get(c), t = tone(x.pct); return `<button type="button" class="sb-row" data-code="${esc(c)}"><b>${esc(x.name)}</b><span class="p ${t}">${fmt(x.price, x.price < 50 ? 2 : x.price < 1000 ? 1 : 0)}</span><span>${esc(c)}</span><span class="p ${t}">${(x.pct > 0 ? "+" : "") + (x.pct || 0).toFixed(2)}%</span></button>`; }).join("");
      if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; }
    }
    window.addEventListener("hashchange", noteHash); noteHash();
    /* pushState / replaceState never fire hashchange, so hook them: opening a stock counts as a view at once */
    ["pushState", "replaceState"].forEach(f => { const o = history[f]; history[f] = function () { const r = o.apply(this, arguments); try { noteHash(); } catch (e) {} return r; }; });
    addEventListener("popstate", noteHash);

    /* ----- pages (each is a tab like 總覽 / 分析 / 股票) ----- */
    let cur = null;
    const isOn = k => A.tabNow && A.tabNow() === PID[k];
    function page(k, title, body) {
      const el = document.getElementById(PID[k]); if (!el) return null;
      if (!$(".sbpage", el)) el.innerHTML = `<div class="dcard sbpage"><div class="sbmb"></div></div>`;
      const b = $(".sbmb", el); b.innerHTML = body; el.dataset.k = k; cur = el; return el;
    }

    /* ----- price alerts ----- */
    const AK = "tw-palerts", alerts = () => store.get(AK, []) || [];
    function badge() {
      const act = 0, b = null;
      const H = store.get("twlab-hold", []) || [], hb = $('nav [data-p="dpHold"] .sbn', side);
      let net = 0, n = 0; H.forEach(h => { const p = px(h.code); if (Number.isFinite(p) && h.shares > 0) { const v = p * h.shares, c = sell(h.code, v, h.shares); net += v - c.fee - c.tax - h.cost; n++; } });
      hb.hidden = !n; hb.textContent = sgn(net); hb.className = "sbn " + tone(net);
    }
    function ping(a, now) {
      let host = $(".toasts"); if (!host) { host = document.createElement("div"); host.className = "toasts"; host.setAttribute("aria-live", "polite"); document.body.appendChild(host); }
      const el = document.createElement("div"); el.className = "toast " + (a.op === "above" ? "up" : "down");
      el.innerHTML = `<span class="tt-badge">價格提醒</span><button type="button" class="tt-body"><b>${esc(nm(a.code))} <i>${esc(a.code)}</i></b><span>現價 ${fmt(now, now < 50 ? 2 : 1)}，已${a.op === "above" ? "漲到" : "跌到"} ${fmt(a.px, a.px < 50 ? 2 : 1)}</span></button>`;
      el.addEventListener("click", () => { A.openStock(a.code); el.remove(); }); host.prepend(el); setTimeout(() => el.remove(), 15000);
      try { if (window.Notification && Notification.permission === "granted") new Notification("價格提醒 " + nm(a.code), { body: `現價 ${now}，已${a.op === "above" ? "漲到" : "跌到"} ${a.px}` }); } catch (e) {}
    }
    function checkAlerts() {
      const L = alerts(); let ch = false;
      L.forEach(a => { if (!a.on) return; const p = px(a.code); if (!Number.isFinite(p)) return; if ((a.op === "above" && p >= a.px) || (a.op === "below" && p <= a.px)) { a.on = false; a.at = Date.now(); a.hit = p; ch = true; ping(a, p); } });
      if (ch) { store.set(AK, L); if (isOn("alert")) alertView(); }
      badge();
    }
    function alertView() {
      const L = alerts(), body = `<h3 class="sbtitle">價格提醒</h3>
        <form class="sbf" data-f="alert"><input name="code" placeholder="代號，例如 2330" inputmode="text" autocomplete="off" aria-label="股票代號"><select name="op" aria-label="條件"><option value="above">漲到</option><option value="below">跌到</option></select><input name="px" type="number" step="any" min="0" placeholder="價格" aria-label="價格"><button type="submit" class="btn">新增</button></form>
        <p class="sub sbhint"></p>
        <div class="sbl">${L.length ? L.map((a, i) => `<div class="sbr${a.on ? "" : " done"}"><button type="button" class="sbl-go" data-go="${esc(a.code)}"><b>${esc(nm(a.code))}</b><span>${esc(a.code)}</span></button><span>${a.op === "above" ? "漲到" : "跌到"} <b>${fmt(a.px, a.px < 50 ? 2 : 1)}</b></span><span class="sbs">${a.on ? `監控中（現價 ${Number.isFinite(px(a.code)) ? fmt(px(a.code), px(a.code) < 50 ? 2 : 1) : "—"}）` : "已觸發 " + new Date(a.at).toLocaleString("zh-TW", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span><button type="button" class="sbdel" data-del="${i}" aria-label="刪除">×</button></div>`).join("") : '<p class="sub">還沒有提醒。輸入代號、條件和價格就會開始監控，頁面開著時到價會跳通知。</p>'}</div>`;
      return page("alert", "價格提醒", body);
    }

    /* ----- holdings and P&L ----- */
    const HK = "twlab-hold";
    /* selling now: broker fee (0.1425% x your discount, at least NT$20) and securities transaction tax (0.3% stocks, 0.1% ETFs) come off the profit */
    const sell = (code, mv, shares) => { const fee = Math.max(shares % 1000 ? 1 : 20, Math.round(mv * 0.001425)), tax = Math.round(mv * (/^00/.test(code) ? 0.001 : 0.003)); return { fee, tax }; };
    const dayNet = (code, p, chg, shares) => { if (!Number.isFinite(p) || !Number.isFinite(chg)) return NaN; const a = sell(code, p * shares, shares), b = sell(code, (p - chg) * shares, shares); return chg * shares - (a.fee + a.tax - b.fee - b.tax); };
    function holdBody() {
      const H = store.get(HK, []) || [];
      const rows = H.map(h => { const p = px(h.code), mv = Number.isFinite(p) ? p * h.shares : NaN, c = Number.isFinite(mv) ? sell(h.code, mv, h.shares) : { fee: 0, tax: 0 }, pl = mv - c.fee - c.tax - h.cost; return { h, p, mv, pl, c, rt: pl / h.cost * 100, day: dayNet(h.code, p, (DB.by.get(h.code) || {}).chg, h.shares) }; });
      const tot = rows.reduce((a, r) => { a.cost += r.h.cost; if (Number.isFinite(r.mv)) { a.mv += r.mv; a.fees += r.c.fee + r.c.tax; } if (Number.isFinite(r.day)) a.day += r.day; return a; }, { cost: 0, mv: 0, day: 0, fees: 0 });
      const net = tot.mv - tot.fees - tot.cost;
      return `<h3 class="sbtitle">持股與損益</h3>${rows.length ? `<div class="sbsum"><div><span>總市值</span><b data-s="mv">${Number.isFinite(tot.mv) && tot.mv ? Math.round(tot.mv).toLocaleString("en-US") : "—"}</b></div><div><span>預估損益</span><b data-s="pl" class="${tone(net)}">${rows.length ? sgn(net) : "—"}</b></div><div><span>報酬率</span><b data-s="rt" class="${tone(net)}">${tot.cost ? sgn(net / tot.cost * 100, 2) + "%" : "—"}</b></div><div><span>今日損益</span><b data-s="day" class="${tone(tot.day)}">${rows.length ? sgn(tot.day) : "—"}</b></div></div>` : ""}
        ${rows.length ? `<div class="sbtw"><table class="sbt"><thead><tr><th>股票</th><th>股數</th><th>均價</th><th>現價</th><th>市值</th><th>損益</th><th>報酬</th><th></th></tr></thead><tbody>${rows.map(r => `<tr data-c="${esc(r.h.code)}"><td><button type="button" class="sbl-go" data-go="${esc(r.h.code)}"><b>${esc(nm(r.h.code))}</b><span>${esc(r.h.code)}</span></button></td><td>${r.h.shares.toLocaleString("en-US")}</td><td>${(r.h.cost / r.h.shares).toFixed(2)}</td><td data-k="p" class="${tone((DB.by.get(r.h.code) || {}).chg)}">${Number.isFinite(r.p) ? fmt(r.p, r.p < 50 ? 2 : 1) : "—"}</td><td data-k="mv">${Number.isFinite(r.mv) ? Math.round(r.mv).toLocaleString("en-US") : "—"}</td><td data-k="pl" class="${tone(r.pl)}">${Number.isFinite(r.pl) ? sgn(Math.round(r.pl)) : "—"}</td><td data-k="rt" class="${tone(r.pl)}">${Number.isFinite(r.rt) ? sgn(r.rt, 2) + "%" : "—"}</td><td><button type="button" class="sbdel" data-hdel="${esc(r.h.code)}" aria-label="刪除">×</button></td></tr>`).join("")}</tbody></table></div>` : '<p class="sub">還沒有持股。在下面輸入代號、股數和總成本。</p>'}
        <form class="sbf" data-f="hold"><label class="flab"><span>代號</span><input name="code" placeholder="例如 2330" autocomplete="off"></label><label class="flab"><span>股數</span><input name="shares" type="number" inputmode="numeric" min="1" step="1" placeholder="例如 1000" autocomplete="off"></label><label class="flab"><span>總成本（元）</span><input name="cost" type="number" inputmode="decimal" min="1" step="any" placeholder="含買進手續費" autocomplete="off"></label><button type="submit" class="btn">新增／更新</button></form><p class="sub sbhint">損益是「現在全部賣出」的估算，已扣賣出手續費和證交稅。總成本請填含買進手續費的實際金額。股數以「股」計（1 張 = 1,000 股）。同一代號再輸入會覆蓋。</p>`;
    }
    function holdView() { return page("hold", "持股與損益", holdBody()); }
    function holdLive() {
      if (!isOn("hold")) return; const H = store.get(HK, []) || []; let mv = 0, cost = 0, day = 0, fees = 0;
      H.forEach(h => { const x = DB.by.get(h.code), p = px(h.code), tr = $(`tr[data-c="${h.code}"]`, cur); cost += h.cost; if (!Number.isFinite(p)) return; const v = p * h.shares, c = sell(h.code, v, h.shares), pl = v - c.fee - c.tax - h.cost; mv += v; fees += c.fee + c.tax; day += dayNet(h.code, p, x.chg || 0, h.shares) || 0;
        if (tr) { const set = (k, t, c) => { const td = $(`[data-k=${k}]`, tr); if (td && td.textContent !== t) { td.textContent = t; if (c) td.className = c; } }; set("p", fmt(p, p < 50 ? 2 : 1), tone(x.chg)); set("mv", Math.round(v).toLocaleString("en-US")); set("pl", sgn(Math.round(pl)), tone(pl)); set("rt", sgn(pl / h.cost * 100, 2) + "%", tone(pl)); } });
      const S = (k, t, c) => { const b = $(`[data-s=${k}]`, cur); if (b && b.textContent !== t) { b.textContent = t; if (c) b.className = c; } };
      S("mv", Math.round(mv).toLocaleString("en-US")); const nt = mv - fees - cost; S("pl", sgn(nt), tone(nt)); S("rt", cost ? sgn(nt / cost * 100, 2) + "%" : "—", tone(nt)); S("day", sgn(day), tone(day));
    }

    /* ----- market calendar ----- */
    let CY = new Date().getFullYear(), CM = new Date().getMonth(), CSEL = "", HOL = null, CMODE = "list", CMINE = true, AGM = null, CONF = null;
    const ymd = (y, m, d) => y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    async function holidays(y) {
      if (HOL && HOL.y === y) return HOL.m; const m = {};
      try { const j = await A.J(`https://www.twse.com.tw/rwd/zh/holidaySchedule/holidaySchedule?response=json&queryYear=${y}`);
        (j.data || []).forEach(r => { const c = String(r[0]); let d = ""; const a = c.match(/(\d{4})-(\d{2})-(\d{2})/), b = c.match(/(\d{2,3})年(\d{1,2})月(\d{1,2})日/); if (a) d = c.slice(0, 10); else if (b) d = ymd(+b[1] + 1911, +b[2] - 1, +b[3]); if (d && !/開始交易|最後交易/.test(String(r[1] || ""))) m[d] = String(r[1] || "休市").replace(/<[^>]*>/g, "").slice(0, 12); }); } catch (e) {}
      HOL = { y, m }; return m;
    }
    /* shareholder meetings (TWSE open data t187ap38_L, fall back on t187ap41_L) */
    async function agmLoad() {
      if (AGM) return AGM;
      const num = v => { const n = parseFloat(String(v || "").replace(/,/g, "")); return Number.isFinite(n) ? n : 0; };
      let rows = [];
      try { const a = await openJ("opendata/t187ap38_L");
        rows = (Array.isArray(a) ? a : []).map(x => ({ code: String(x["公司代號"] || "").trim(), name: String(x["公司名稱"] || "").trim(), d: dvDate(x["股東常(臨時)會日期-日期"]), kind: String(x["股東常(臨時)會日期-常或臨時"] || "").trim(), cash: num(x["預擬配發現金(股利)(元/股)-盈餘"]) + num(x["預擬配發現金(股利)(元/股)-法定盈餘公積、資本公積"]), stop1: dvDate(x["停止過戶起訖日期-起"]), stop2: dvDate(x["停止過戶起訖日期-訖"]) })); } catch (e) {}
      if (!rows.some(r => r.d)) { try { const a = await openJ("opendata/t187ap41_L");
        rows = (Array.isArray(a) ? a : []).map(x => ({ code: String(x["公司代號"] || "").trim(), name: String(x["公司名稱"] || "").trim(), d: dvDate(x["開會日期"]), kind: String(x["股東常(臨)會"] || "").trim(), cash: 0 })); } catch (e) {} }
      return (AGM = rows.filter(r => r.code && r.d));
    }
    /* 法說會 from the daily material-information job (yyyy-mm-dd like the other events) */
    async function confLoad() {
      const P = window.TWPro; if (!P) return [];
      const j = await P.raw("m/conf.json"); if (!j) return [];
      return (j.rows || []).map(r => ({ code: r.c, name: r.n, d: r.d.slice(0, 4) + "-" + r.d.slice(4, 6) + "-" + r.d.slice(6), tm: r.tm, at: r.at, memo: r.memo, subj: r.subj }));
    }
    function legal(y) {
      const E = {}, add = (d, t) => (E[d] = E[d] || []).push(t);
      add(ymd(y, 4, 15), "第一季財報申報期限"); add(ymd(y, 7, 14), "第二季財報申報期限"); add(ymd(y, 10, 14), "第三季財報申報期限"); add(ymd(y, 2, 31), "年度財報申報期限");
      for (let m = 0; m < 12; m++) add(ymd(y, m, 10), "上月營收公布期限");
      for (let m = 0; m < 12; m++) { const w = new Date(y, m, 1).getDay(); add(ymd(y, m, 1 + ((3 - w + 7) % 7) + 14), "台指期・選擇權結算日"); }
      return E;
    }
    async function calView() {
      const body = `<h3 class="sbtitle">市場日曆</h3><div class="sbcal"><div class="sbsm"></div><div class="sbch"><button type="button" class="chip" data-cm="-1" aria-label="上個月">‹</button><b></b><button type="button" class="chip" data-cm="1" aria-label="下個月">›</button><button type="button" class="chip" data-cm="0">今天</button></div><div class="sbctl"><div class="sbseg" role="group" aria-label="範圍"><button type="button" data-cmine="1" aria-pressed="true">我的</button><button type="button" data-cmine="0" aria-pressed="false">全部</button></div><div class="sbseg" role="group" aria-label="檢視"><button type="button" data-cmode="list" aria-pressed="true">列表</button><button type="button" data-cmode="grid" aria-pressed="false">月曆</button></div></div><div class="sbgrid"></div><div class="sbday"></div><p class="sub sbhint">紅點＝除權息　綠點＝股東會　藍點＝財報／營收申報期限　灰底＝週末或休市。「我的」只看持股和自選股的事件；除權息只列出尚未發生的場次，休市日取自證交所公告，抓不到時只標週末。股息發放日以公司公告為準；法說會沒有公開資料可抓，這裡沒有列。</p></div>`;
      const el = document.getElementById(PID.cal); if (!el || $(".sbcal", el)) { await calPaint(); return el; }
      const m = page("cal", "市場日曆", body); await calPaint(true); await calPaint(); return m;
    }
    async function calPaint(quick) {
      if (!isOn("cal")) return;
      const root = $(".sbcal", cur); if (!root) return;
      /* the three sources are read side by side, and the last answer is kept for the day so the page opens at once and refreshes behind it */
      const day = taipei().iso, CK = "twmain-calc", C = store.get(CK, null), fresh = C && C.day === day && C.y === CY;
      const pull = async () => {
        const [h, d, g, cf] = await Promise.all([holidays(CY).catch(() => ({})), dvLoad().catch(() => []), agmLoad().catch(() => []), confLoad().catch(() => [])]);
        CONF = cf;
        const m0 = day.slice(0, 8) + "01";
        if (d.length || g.length) store.set(CK, { day, y: CY, hol: h, dv: d.filter(r => !r.d || r.d >= m0), ag: g.filter(r => !r.d || r.d >= m0) });
        return [h, d, g];
      };
      let hol, dv, ag;
      if (quick) { hol = {}; dv = []; ag = []; }   /* the first paint shows what needs no download: the range, the filters and the fixed dates; the numbers read … until the data arrives */
      else if (fresh && !HOL) { hol = C.hol; dv = C.dv; ag = C.ag; HOL = { y: CY, m: hol }; pull().then(() => { if (isOn("cal")) calPaint(); }); }
      else { [hol, dv, ag] = await pull(); if (!dv.length && !ag.length && C && C.y === CY) { dv = C.dv; ag = C.ag; } }   /* the sources are down: keep showing the last answer */
      const L = legal(CY), W = new Set(A.watch()), Hd = store.get(HK, []) || [], HM = new Map(Hd.map(h => [h.code, h.shares])), mine = c => W.has(c) || HM.has(c);
      const ev = []; dv.forEach(r => ev.push({ ...r, t: "ex" })); ag.forEach(r => ev.push({ ...r, t: "agm" })); (CONF || []).forEach(r => ev.push({ ...r, t: "conf" }));
      const shown = ev.filter(e => !CMINE || mine(e.code)), byD = {}; shown.forEach(e => (byD[e.d] = byD[e.d] || []).push(e));
      const T0 = taipei().iso, T1 = (() => { const d = new Date(T0 + "T00:00:00"); d.setMonth(d.getMonth() + 1); return ymd(d.getFullYear(), d.getMonth(), d.getDate()); })(), mp = CY + "-" + String(CM + 1).padStart(2, "0"), inM = shown.filter(e => CMODE === "list" ? (e.d >= T0 && e.d <= T1) : e.d.startsWith(mp)), exM = inM.filter(e => e.t === "ex"), agM = inM.filter(e => e.t === "agm");
      const myEx = ev.filter(e => e.t === "ex" && (CMODE === "list" ? (e.d >= T0 && e.d <= T1) : e.d.startsWith(mp)) && HM.has(e.code) && e.cash > 0), income = myEx.reduce((a, e) => a + e.cash * HM.get(e.code), 0);
      $(".sbsm", root).innerHTML = `<div><span>${CMODE === "list" ? "未來一個月" : "本月"}除權息</span><b>${exM.length}</b><small>${CMINE ? "我的" : "全部"}檔數</small></div><div><span>${CMODE === "list" ? "未來一個月" : "本月"}股東會</span><b>${agM.length}</b><small>${CMINE ? "我的" : "全部"}場數</small></div><div><span>我的預估股息</span><b class="${income ? "up" : ""}">${income ? Math.round(income).toLocaleString("en-US") : "—"}</b><small>${myEx.length ? myEx.length + " 檔持股除息" : (CMODE === "list" ? "未來一個月" : "本月") + "沒有持股除息"}</small></div>`;
      if (quick || (!dv.length && !ag.length)) $$(".sbsm b", root).forEach(b => { b.textContent = quick ? "…" : "讀不到"; });
      $$("[data-cmine]", root).forEach(b => b.setAttribute("aria-pressed", String((b.dataset.cmine === "1") === CMINE))); $$("[data-cmode]", root).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cmode === CMODE)));
      $(".sbch b", root).textContent = CMODE === "list" ? `${T0.slice(5).replace("-", "/")} – ${T1.slice(5).replace("-", "/")}（未來一個月）` : `${CY} 年 ${CM + 1} 月`; $$("[data-cm]", root).forEach(b => { b.hidden = CMODE === "list"; });
      const evHTML = e => { const mineTag = mine(e.code) ? "<i>我的</i>" : "", sh = HM.get(e.code);
        if (e.t === "ex") return `<button type="button" class="sbev ex" data-go="${esc(e.code)}"><u class="dx"></u><b>${esc(e.name)}</b> ${esc(e.code)} 除${/權/.test(e.kind) && !/息/.test(e.kind) ? "權" : "息"}<span>${e.cash ? "現金 " + e.cash + " 元" : ""}${e.stock ? "　股票 " + e.stock : ""}${sh && e.cash > 0 ? "　預估領 " + Math.round(e.cash * sh).toLocaleString("en-US") + " 元（" + sh.toLocaleString("en-US") + " 股）" : ""}</span>${mineTag}</button>`;
        if (e.t === "conf") return `<button type="button" class="sbev ag cf" data-go="${esc(e.code)}"><u class="dc"></u><b>${esc(e.name)}</b> ${esc(e.code)} 法說會${e.tm ? " " + esc(e.tm.replace(/時/, ":").replace(/分/, "")) : ""}${mineTag}<span>${esc(e.at || "")}${e.memo ? "・" + esc(e.memo.slice(0, 60)) : ""}</span></button>`;
        return `<button type="button" class="sbev ag" data-go="${esc(e.code)}"><u class="da"></u><b>${esc(e.name)}</b> ${esc(e.code)} ${esc(e.kind || "股東會")}<span>${e.cash ? "預擬現金股利 " + e.cash + " 元" : ""}${e.stop1 ? "　停止過戶 " + e.stop1.slice(5).replace("-", "/") + "–" + (e.stop2 || "").slice(5).replace("-", "/") : ""}</span>${mineTag}</button>`; };
      const dayHead = d => { const dt = new Date(d + "T00:00:00"); return `${dt.getMonth() + 1}/${dt.getDate()}（週${"日一二三四五六"[dt.getDay()]}）`; };
      const g = $(".sbgrid", root), out = $(".sbday", root);
      if (CMODE === "list") {
        const y2 = +T1.slice(0, 4), LL = { ...legal(+T0.slice(0, 4)), ...(y2 !== +T0.slice(0, 4) ? legal(y2) : {}) };
        const hol2 = y2 !== CY ? { ...hol, ...(await holidays(y2)) } : hol;
        const inR = d => d >= T0 && d <= T1, all = [...new Set([...Object.keys(byD), ...Object.keys(LL)])].filter(inR).sort();
        g.hidden = true; g.innerHTML = "";
        out.innerHTML = all.length ? all.map(d => `<div class="sbld"><h4>${dayHead(d)}${hol2[d] ? "　休市：" + esc(hol2[d]) : ""}</h4>${(byD[d] || []).slice(0, 60).map(evHTML).join("")}${(LL[d] || []).map(t => `<p class="sbev lg"><u class="dl"></u><em class="sbt">${esc(t)}</em></p>`).join("")}</div>`).join("") : `<p class="sub">${CMINE ? "未來一個月沒有你的持股或自選股的事件。切到「全部」可以看所有公司。" : "未來一個月沒有已知的事件。"}</p>`;
        if (quick) root.dataset.q = "1"; else if (root.dataset.q) delete root.dataset.q; else out.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
        return;
      }
      g.hidden = false;
      const first = new Date(CY, CM, 1).getDay(), days = new Date(CY, CM + 1, 0).getDate(), today = taipei().iso;
      let cells = "日一二三四五六".split("").map(w => `<i class="sbw">${w}</i>`).join("");
      for (let i = 0; i < first; i++) cells += "<i></i>";
      for (let d = 1; d <= days; d++) { const k = ymd(CY, CM, d), wd = new Date(CY, CM, d).getDay(), es = byD[k] || [], ex = es.filter(e => e.t === "ex"), ag2 = es.filter(e => e.t === "agm"), cf2 = es.filter(e => e.t === "conf"), lg = L[k] || [], my = es.some(e => mine(e.code));
        cells += `<button type="button" class="sbc${wd % 6 === 0 || hol[k] ? " off" : ""}${k === today ? " today" : ""}${k === CSEL ? " sel" : ""}${my ? " mine" : ""}" data-d="${k}"><span>${d}</span><em>${ex.length ? `<u class="dx"></u>${ex.length > 1 ? "<q>" + ex.length + "</q>" : ""}` : ""}${ag2.length ? `<u class="da"></u>${ag2.length > 1 ? "<q>" + ag2.length + "</q>" : ""}` : ""}${cf2.length ? '<u class="dc"></u>' : ""}${lg.length ? '<u class="dl"></u>' : ""}</em>${hol[k] ? `<small>${esc(hol[k])}</small>` : ""}</button>`; }
      g.innerHTML = cells;
      g.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
      const sel = CSEL && CSEL.startsWith(mp) ? CSEL : "";
      if (!sel) { out.innerHTML = ""; return; }
      const es = (byD[sel] || []), lg = L[sel] || [];
      out.innerHTML = `<h4>${dayHead(sel)}</h4>` + (hol[sel] ? `<p class="sbev off"><em class="sbt">休市：${esc(hol[sel])}</em></p>` : "") + lg.map(t => `<p class="sbev lg"><u class="dl"></u><em class="sbt">${esc(t)}</em></p>`).join("") + es.slice(0, 80).map(evHTML).join("") + ((!es.length && !lg.length && !hol[sel]) ? `<p class="sub">${CMINE ? "這天沒有你的持股或自選股的事件。" : "這天沒有已知的事件。"}</p>` : "");
    }

    /* ----- clicks ----- */
    const show = () => { const t = A.tabNow && A.tabNow(); if (t === PID.alert) alertView(); else if (t === PID.hold) holdView(); else if (t === PID.cal) calView(); };
    new MutationObserver(show).observe($(".dtabs"), { subtree: true, attributes: true, attributeFilter: ["aria-selected"] }); setTimeout(show, 300);
    document.addEventListener("click", e => {
      if (!e.target.closest || !e.target.closest(".sbpage")) return;
      const go = e.target.closest("[data-go]"); if (go) { A.openStock(go.dataset.go); return; }
      const del = e.target.closest("[data-del]"); if (del) {
        const L = alerts(), at = +del.dataset.del, [gone] = L.splice(at, 1); store.set(AK, L); alertView(); badge();
        if (gone) window.twUndo(`已刪除 ${nm(gone.code)} 的價格提醒`, () => { const now = alerts(); now.splice(Math.min(at, now.length), 0, gone); store.set(AK, now); show(); badge(); });
        return;
      }
      const hd = e.target.closest("[data-hdel]"); if (hd) {
        const code = hd.dataset.hdel, H = store.get(HK, []) || [], at = H.findIndex(h => h.code === code), gone = H[at];
        store.set(HK, H.filter(h => h.code !== code)); document.dispatchEvent(new Event("twlab:hold")); holdView(); badge();
        if (gone) window.twUndo(`已刪除持股 ${nm(code)} ${code}`, () => {
          const now = store.get(HK, []) || []; if (now.some(h => h.code === code)) return;   /* added again in the meantime: keep the newer one */
          now.splice(Math.min(at, now.length), 0, gone); store.set(HK, now); document.dispatchEvent(new Event("twlab:hold")); show(); badge();
        });
        return;
      }
      const cm = e.target.closest("[data-cm]"); if (cm) { const v = +cm.dataset.cm; if (!v) { CY = new Date().getFullYear(); CM = new Date().getMonth(); CSEL = taipei().iso; } else { CM += v; if (CM < 0) { CM = 11; CY--; } if (CM > 11) { CM = 0; CY++; } } calPaint(); return; }
      const dd = e.target.closest("[data-d]"); if (dd) { CSEL = dd.dataset.d; calPaint(); }
      const cmn = e.target.closest("[data-cmine]"); if (cmn) { CMINE = cmn.dataset.cmine === "1"; calPaint(); return; }
      const cmo = e.target.closest("[data-cmode]"); if (cmo) { CMODE = cmo.dataset.cmode; calPaint(); }
    });
    document.addEventListener("submit", e => {
      const f = e.target.closest && e.target.closest(".sbf"); if (!f || !f.closest(".sbpage")) return; e.preventDefault();
      const code = f.code.value.trim().toUpperCase(), hint = $(".sbhint", f.closest(".sbpage"));
      if (!DB.by.get(code)) { if (hint) hint.textContent = "找不到這個代號（要先在股票清單裡）。"; return; }
      if (f.dataset.f === "alert") { const p = parseFloat(f.px.value); if (!(p > 0)) { hint.textContent = "請輸入價格。"; return; } const L = alerts(); L.unshift({ code, op: f.op.value, px: p, on: true }); store.set(AK, L.slice(0, 40)); try { if (window.Notification && Notification.permission === "default") Notification.requestPermission(); } catch (x) {} alertView(); badge(); checkAlerts(); }
      else { const sh = parseFloat(f.shares.value), cost = parseFloat(f.cost.value); if (!(sh > 0) || !(cost > 0)) { hint.textContent = "股數和總成本都要大於 0。"; return; } const H = (store.get(HK, []) || []).filter(h => h.code !== code); const x = DB.by.get(code); H.push({ code, shares: sh, cost, px: null, ind: "" }); store.set(HK, H); document.dispatchEvent(new Event("twlab:hold")); holdView(); badge(); }
    });
    document.addEventListener("twdash:live", () => { try { checkAlerts(); paintRecent(); holdLive(); } catch (e) {} });
    document.addEventListener("twdash:list", () => { paintRecent(); badge(); });
    document.addEventListener("twlab:hold", badge); document.addEventListener("tw:synced", () => { try { badge(); show(); } catch (e) {} });
    paintRecent(); badge();
  }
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
            const a = el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: E }); a.onfinish = () => { el.style.strokeDasharray = a0; };
          } else if (tag === "rect") {
            const b = el.getBBox ? el.getBBox() : { height: 0 }; if (b.height > r.height * 0.95 && b.width > r.width * 0.9) return;   /* the hit area or backdrop */
            el.style.transformBox = "fill-box"; el.style.transformOrigin = "50% 100%";
            el.animate([{ transform: "scaleY(0)", opacity: .2 }, { transform: "scaleY(1)", opacity: 1 }], { duration: 650, delay: Math.min(n, 30) * 18, easing: E, fill: "backwards" });
          } else if (tag === "circle") {
            el.style.transformBox = "fill-box"; el.style.transformOrigin = "center";
            el.animate([{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, delay: 300 + Math.min(n, 30) * 15, easing: "cubic-bezier(.2,.9,.3,1.4)", fill: "backwards" });
          } else if (tag === "path" || tag === "polygon") {
            el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 250, easing: "ease-out", fill: "backwards" });
          } else if (tag === "line") {
            el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: "backwards" });
          }
        } catch (e) {}
      });
    }
    const ROWS = "tbody tr, .bd-row, .sk-row, .fl-row, .cl-row, .fgr, .ftrow, .wdcell, .mcell, .newsitem, .levent, .lscen, .pnlrow, .dvday, .hrow";
    function rows(host) {
      const list = $$(ROWS, host).filter(el => !el.closest(".side, .xghost")).slice(0, 60), bars = $$(".bd-b, .hmb, .vbar", host), cnt = $$(".bd-c", host), fills = $$(".fgb i, .ftbar i, .bd-bar i", host);
      if (!list.length && !bars.length && !fills.length) return;   /* nothing rendered yet: wait for it */
      if (quiet(host) && Date.now() - lastAct > 1500) return; seenAt.set(host, Date.now());
      bars.forEach((el, i) => { try { el.style.transformOrigin = "bottom"; el.animate([{ transform: "scaleY(0)", opacity: .3 }, { transform: "scaleY(1)", opacity: 1 }], { duration: 750, delay: i * 55, easing: "cubic-bezier(.2,.9,.3,1.1)", fill: "backwards" }); } catch (e) {} });
      if (!(window.TWSet && window.TWSet.calm())) cnt.forEach((el, i) => { const txt = el.textContent, v = parseFloat(txt.replace(/,/g, "")); if (!Number.isFinite(v)) return; const SK = (window.TWSet && window.TWSet.k()) || 1, t0 = performance.now() + i * 55 * SK, dur = 750 * SK; el.dataset.txt = txt;
        const step = now => { if (el.dataset.txt !== txt || !el.isConnected) return; const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3); el.textContent = k < 1 ? Math.round(v * e).toLocaleString("en-US") : txt; if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); });
      list.forEach((el, i) => { try { el.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: Math.min(i, 20) * 35, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }); } catch (e) {} });
      fills.forEach(el => { try { el.style.transformOrigin = "left"; el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: 120, easing: E, fill: "backwards" }); } catch (e) {} });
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
      rs.forEach(r => { const dy = first.get(r) - r.getBoundingClientRect().top; if (dy) r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" }); });
    });
  }
  /* the left menu opens and closes; the choice is remembered. Closed: the top tabs take over navigation. */
  function sideToggle() {
    if ($(".sbtog")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "sbtog"; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/></svg>';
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
    const seen = new WeakMap(), isOpen = el => !el.hidden && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden" && +getComputedStyle(el).opacity > 0.01;
    const IN = [{ opacity: 0, transform: "translateY(14px) scale(.97)" }, { opacity: 1, transform: "none" }];
    const pop = el => { if (el.matches(".ixdetail")) return; try { el.animate(IN, { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" }); } catch (e) {} };
    let clk = 0; document.addEventListener("click", e => { if (e.target.closest && e.target.closest(".ixcard, .ixdetail button")) clk = Date.now(); }, true);
    const draw = root => {
      if (Date.now() - clk > 1500) return;   /* live refreshes redraw the chart quietly; only a click on a card or range plays the animation */
      $$(".ixline", root).forEach(l => { if (l.dataset.dr) return; l.dataset.dr = "1"; l.setAttribute("pathLength", "1"); l.style.strokeDasharray = "1"; const a = l.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 800, easing: "cubic-bezier(.215,.61,.355,1)" }); a.onfinish = () => { l.style.strokeDasharray = ""; }; });
      $$(".ixarea", root).forEach(a => { if (a.dataset.dr) return; a.dataset.dr = "1"; a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 250, easing: "ease-out", fill: "backwards" }); });
      $$(".ixbk", root).forEach(g => { if (g.dataset.dr) return; g.dataset.dr = "1"; g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); });
    };
    const check = el => { const now = isOpen(el), was = seen.get(el); seen.set(el, now); if (now && was === false) { pop(el); if (el.matches(".ixdetail")) draw(el); } };
    $$(POP).forEach(el => seen.set(el, isOpen(el)));
    new MutationObserver(ms => {
      const todo = new Set();
      ms.forEach(m => {
        if (m.type === "attributes") { const t = m.target; if (t.matches && t.matches(POP)) todo.add(t); if (m.attributeName === "aria-expanded" && t.getAttribute("aria-expanded") === "true" && t.classList && t.classList.contains("ixcard")) { try { t.animate([{ transform: "scale(.96)" }, { transform: "scale(1.02)" }, { transform: "none" }], { duration: 360, easing: "ease-out" }); } catch (e) {} } }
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
    try { el.style.transformOrigin = "left"; el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, easing: E, fill: "backwards" }); } catch (e) {}
    const c = el.closest(".dcard, .mcard, .card"); if (c) { last.set(c, now); c.__bw = [...c.querySelectorAll(SEL)].map(pctOf); }
  }), { threshold: 0.05 });
  function grow(card) {
    const now = performance.now(); if (last.get(card) && now - last.get(card) < 500) return;
    const fills = [...card.querySelectorAll(SEL)].filter(el => !el.getAnimations().length && !el.closest(".fxjig:not(.fxdrag)") && inView(el));   /* only what is on screen: the rest draws when it is scrolled to */
    if (!fills.length) return; last.set(card, now);
    fills.forEach((el, i) => { try { el.__lv = 1; el.__ga = now; el.style.transformOrigin = "left"; el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: 60 + Math.min(i, 12) * 40, easing: E, fill: "backwards" }); } catch (e) {} });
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
      try { el.animate([{ width: o.toFixed(2) + "%" }, { width: w.toFixed(2) + "%" }], { duration: 600, easing: E }); } catch (e) {}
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
    const a = card.__fa = card.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 500, easing: E });
    const body = [...card.children].filter(c => !c.classList.contains("aihead"));
    body.forEach(c => { const x = c.animate(fold ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: E, fill: "both" }); x.__fold = 1; });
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
        const b = document.createElement("button"); b.type = "button"; b.className = "chip foldbtn"; b.textContent = "收合"; b.setAttribute("aria-expanded", "true"); b.hidden = true;
        head.appendChild(b);
      }
      const b = card.querySelector(":scope > .aihead .foldbtn"), has = hasResult(card);
      if (b && b.hidden === has) b.hidden = !has;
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
