  /* ---------- right-click (or long-press) on any stock: open it, add it to 自選1–5, copy its code ---------- */
  let ctxEl = null, lp = null, swallow = false;
  const ctxClose = () => { if (ctxEl) { const el = ctxEl; ctxEl = null; TWDom.animate(el, [{ opacity: 1 }, { opacity: 0, transform: "scale(.96)" }], { duration: 120 }).onfinish = () => TWDom.remove(el); } };
  function ctxMenu(code, x, y) {
    ctxClose(); if (menuEl) { TWDom.remove(menuEl); menuEl = null; }
    const s = DB.by.get(code); if (!s) return;
    const el = document.createElement("div"); el.className = "ctxmenu"; el.setAttribute("role", "menu");
    const paint = () => {
      TWDom.html(el, `<div class="cx-h"><b>${esc(s.name)}</b><i>${esc(code)}</i><em class="${tone(s.chg)}">${fmt(s.price, dig(s.price))}　${pct(s.pct)}</em></div>
        <button type="button" role="menuitem" data-a="open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V5M5 19h14M8 15l4-5 3 3 4-6"/></svg>個股分析</button>
        <div class="cx-l">${LISTS.map((l, i) => `<button type="button" role="menuitemcheckbox" aria-checked="${l.includes(code)}" data-a="w" data-i="${i}">自選${i + 1}<i>${l.includes(code) ? "✓" : "＋"}</i></button>`).join("")}</div>
        <button type="button" role="menuitem" data-a="copy"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>複製代號</button>`);
    };
    paint(); document.body.appendChild(el); ctxEl = el;
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = clamp(x, 8, innerWidth - w - 8) + "px"; el.style.top = clamp(y, 8, innerHeight - h - 8) + "px";
    el.style.transformOrigin = `${x > innerWidth - w - 8 ? "right" : "left"} ${y > innerHeight - h - 8 ? "bottom" : "top"}`;
    TWDom.animate(el, [{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "cubic-bezier(.16,1,.3,1)" });
    el.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; e.stopPropagation();
      if (b.dataset.a === "open") { ctxClose(); openStock(code); }
      else if (b.dataset.a === "w") { toggleWatch(code, +b.dataset.i); paint(); }
      else if (b.dataset.a === "copy") { try { navigator.clipboard.writeText(code); } catch (er) {} b.lastChild.textContent = "已複製"; setTimeout(ctxClose, 500); }
    });
    $("button", el).focus({ preventScroll: true });
  }
  const codeAt = t => { const el = t.closest && t.closest("[data-code]"); return el && DB.by.has(el.dataset.code) ? el : null; };
  document.addEventListener("contextmenu", e => { const el = codeAt(e.target); if (!el || !el.closest("#dash")) return; e.preventDefault(); ctxMenu(el.dataset.code, e.clientX, e.clientY); });
  document.addEventListener("pointerdown", e => {
    if (ctxEl && !e.target.closest(".ctxmenu")) ctxClose();
    if (e.pointerType !== "touch") return;
    const el = codeAt(e.target); if (!el || !el.closest("#dash")) return;
    if (lp) clearTimeout(lp.t);
    const x = e.clientX, y = e.clientY;
    lp = { x, y, t: setTimeout(() => { lp = null; swallow = true; if (navigator.vibrate) navigator.vibrate(12); ctxMenu(el.dataset.code, x, y); }, 520) };
  }, true);
  document.addEventListener("pointermove", e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) { clearTimeout(lp.t); lp = null; } }, { passive: true });
  document.addEventListener("pointerup", () => { if (lp) { clearTimeout(lp.t); lp = null; } });
  document.addEventListener("pointercancel", () => { if (lp) { clearTimeout(lp.t); lp = null; } });
  document.addEventListener("click", e => { if (swallow) { swallow = false; if (!e.target.closest(".ctxmenu")) { e.preventDefault(); e.stopPropagation(); } } }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape") ctxClose(); });
  addEventListener("scroll", ctxClose, { passive: true });

  /* ---------- the command palette (Ctrl+K): any stock, any tab, light / dark ---------- */
  let pal = null;
  const PAGES = [["dpOverview", "總覽", "大盤、國際行情"], ["dpList", "股票", "清單與自選1–5、點股票看個股分析"], ["dpHold", "持股與損益", "持股、損益、風險"], ["dpPre", "分析", "收盤摘要、盤前與盤中分析"], ["dpRev", "復盤", "預測對帳與命中率"], ["dpChip", "籌碼", "籌碼溫度、法人、融資融券、注意股"], ["dpInd", "產業", "類股熱力圖、產業輪動、族群"], ["dpBoard", "3D 看板", "資料管線與自選股大樓的 3D 畫面"], ["dpGlobe", "他國股市概況", "美國、中國、日本、韓國的指數、期貨與龍頭股"], ["dpDeriv", "期權", "期貨各月份、選擇權 P/C 比與未平倉、權證搜尋"], ["dpEtf", "ETF", "所有 ETF 的折溢價、規模與單位增減"], ["dpNew", "新股與可轉債", "公開申購抽籤、可轉債轉換價值與溢價率"], ["dpCal", "市場日曆", "除權息、股東會、法說會、結算日"]];
  function palOpen() {
    if (pal) { $("input", pal).focus(); return; }
    pal = document.createElement("div"); pal.className = "pal"; pal.setAttribute("role", "dialog"); pal.setAttribute("aria-modal", "true"); pal.setAttribute("aria-label", "搜尋");
    TWDom.html(pal, `<div class="pal-box"><div class="pal-in"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="text" placeholder="代號、名稱或頁面…" aria-label="搜尋股票或頁面" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="pal-list" role="listbox"></div><p class="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 選擇</span><span><kbd>Enter</kbd> 開啟</span><span>右鍵任何股票可加自選</span></p></div>`);
    document.body.appendChild(pal);
    { const bud = document.createElement("span"); bud.className = "pal-bud"; bud.setAttribute("aria-live", "polite"); $(".pal-in", pal).appendChild(bud); }
    const inp = $("input", pal), list = $(".pal-list", pal);
    let items = [], on = 0;
    const T = window.__twTheme;
    const paint = () => {
      const q = inp.value.trim().toLowerCase();
      const row = (k, ic, a, b, c, cls) => `<button type="button" role="option" class="pal-it" data-k="${esc(k)}"><span class="pi-ic">${ic}</span><b>${a}</b><span class="pi-sub">${b}</span>${c ? `<em class="${cls || ""}">${c}</em>` : ""}</button>`;
      const stk = s => ({ k: "s:" + s.code, h: row("s:" + s.code, esc(s.code), esc(s.name), FLAGS.get(s.code) ? flagTag(s.code) : s.mkt === "otc" ? "上櫃" : s.mkt === "esb" ? "興櫃" : "上市", `${fmt(s.price, dig(s.price))}　${pct(s.pct)}`, tone(s.chg)) });
      let stocks;
      let wl = [];
      if (!q) { stocks = (store.get("twrecent", []) || []).map(c => DB.by.get(c)).filter(Boolean).slice(0, 4); wl = WATCH.map(c => DB.by.get(c)).filter(s => s && !stocks.includes(s)).slice(0, 4); }
      else stocks = DB.list.filter(s => s.code.toLowerCase().startsWith(q) || s.name.toLowerCase().includes(q))
        .sort((a, b) => (b.code.toLowerCase() === q) - (a.code.toLowerCase() === q) || (b.code.toLowerCase().startsWith(q)) - (a.code.toLowerCase().startsWith(q)) || b.vol - a.vol).slice(0, 8);
      const pages = PAGES.filter(p => !q || p[1].toLowerCase().includes(q) || p[2].toLowerCase().includes(q)).map(p => ({ k: "p:" + p[0], h: row("p:" + p[0], "→", p[1], p[2]) }));
      const QA = [["a:settings", "開啟設定", "⚙"], ["a:ud", "切換漲跌顏色（" + (window.TWSet && window.TWSet.get("ud") === "intl" ? "目前綠漲紅跌" : "目前紅漲綠跌") + "）", "◑"], ["a:top", "回到頂端", "↑"], ["a:install", "加到主畫面（安裝成 App）", "⤓"], ["a:ovl", "自訂總覽版面", "⇅"], ...[["rk", "股票・排行"], ["cp", "股票・比較"], ["sc", "股票・選股"], ["rv", "股票・營收"], ["cm", "股票・疊圖"], ["dv", "股票・除息"]].map(([k, l]) => ["l:" + k, l, "▤"])];
      const quick = QA.filter(a => !q || a[1].toLowerCase().includes(q)).slice(0, q ? 6 : 5).map(a => ({ k: a[0], h: row(a[0], a[2], a[1], "") }));
      const acts = [["t:dark", "深色模式"], ["t:light", "淺色模式"], ["t:system", "外觀跟隨裝置"]].filter(a => !q || a[1].includes(q) || /dark|light|theme|深|淺|外觀/.test(q)).map(a => ({ k: a[0], h: row(a[0], "◐", a[1], T && T.mode === a[0].slice(2) ? "目前" : "") }));
      const sec = (t, arr) => (arr.length ? `<p class="pal-sec">${t}</p>` + arr.map(x => x.h).join("") : "");
      items = [...stocks.map(stk), ...wl.map(stk), ...pages, ...quick, ...(q ? acts : [])];
      TWDom.html(list, sec(q ? "股票" : "最近看過", stocks.map(stk)) + sec("自選股", wl.map(stk)) + sec("頁面", pages) + sec("快速動作", quick) + (q ? sec("外觀", acts) : "") || `<p class="pal-empty">找不到「${esc(inp.value)}」。試試代號，例如 2330。</p>`);
      on = clamp(on, 0, Math.max(0, items.length - 1)); mark();
      /* a count bud rises above the box while typing: how many stocks match */
      { const n = q ? DB.list.filter(s => s.code.toLowerCase().startsWith(q) || s.name.toLowerCase().includes(q)).length : -1, bud = $(".pal-bud", pal), was = bud.dataset.n;
        bud.dataset.n = String(n); bud.classList.toggle("none", n === 0); bud.classList.toggle("on", n >= 0);
        TWDom.html(bud, n < 0 ? "" : `<i></i>${n ? n.toLocaleString("en-US") + " 檔股票" : "沒有符合的股票"}`);
        if (n >= 0 && was !== String(n) && !(window.TWSet && window.TWSet.calm())) TWDom.animate(bud, [{ transform: "translateY(-50%) scale(1)" }, { transform: "translateY(-62%) scale(1.08, .94)" }, { transform: "translateY(-50%) scale(1)" }], { duration: 300, easing: "cubic-bezier(.2,1.4,.4,1)" }); }
    };
    const mark = () => { $$(".pal-it", list).forEach((b, i) => { b.classList.toggle("on", i === on); b.setAttribute("aria-selected", String(i === on)); }); const b = $$(".pal-it", list)[on]; b && b.scrollIntoView({ block: "nearest" }); };
    const run = k => {
      palClose();
      if (k.startsWith("s:")) openStock(k.slice(2));
      else if (k.startsWith("p:")) open(k.slice(2), true);
      else if (k.startsWith("t:") && T) T.set(k.slice(2));
      else if (k === "a:settings") document.dispatchEvent(new Event("twdash:settings"));
      else if (k === "a:ud") { if (window.TWSet) window.TWSet.set("ud", window.TWSet.get("ud") === "intl" ? "tw" : "intl"); }
      else if (k === "a:top") scrollTo({ top: 0, behavior: "smooth" });
      else if (k === "a:install") document.dispatchEvent(new Event("twdash:install"));
      else if (k === "a:ovl") { open("dpOverview", true); setTimeout(() => document.dispatchEvent(new Event("twdash:overview-edit")), 120); }
      else if (k.startsWith("l:")) { open("dpList", true); setTimeout(() => lstSub(k.slice(2), true), 60); }
    };
    inp.addEventListener("input", () => { on = 0; paint(); });
    inp.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); on = clamp(on + (e.key === "ArrowDown" ? 1 : -1), 0, items.length - 1); mark(); }
      else if (e.key === "Enter") { e.preventDefault(); const b = $$(".pal-it", list)[on]; if (b) run(b.dataset.k); }
      else if (e.key === "Escape") { e.preventDefault(); palClose(); }
    });
    list.addEventListener("pointermove", e => { const b = e.target.closest(".pal-it"); if (!b) return; const i = $$(".pal-it", list).indexOf(b); if (i !== on) { on = i; mark(); } });
    list.addEventListener("click", e => { const b = e.target.closest(".pal-it"); if (b) run(b.dataset.k); });
    pal.addEventListener("pointerdown", e => { if (e.target === pal) palClose(); });
    paint();
    pal._done = window.twDialog(pal, palClose, inp);
    TWDom.animate(pal, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    TWDom.animate($(".pal-box", pal), [{ opacity: 0, transform: "translateY(-10px) scale(.97)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "none" }], { duration: 260, easing: "cubic-bezier(.16,1,.3,1)" });
    inp.focus();
  }
  function palClose() {
    if (!pal) return; const el = pal; pal = null; el.classList.add("closing"); if (el._done) el._done();
    TWDom.animate(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 120 }).onfinish = () => TWDom.remove(el);
  }
  document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); pal ? palClose() : palOpen(); } });
  document.addEventListener("twdash:palette", palOpen);
  document.addEventListener("visibilitychange", () => { if (!TWDom.hidden(document)) { rtPoll(); pmLoad(); pmLoad(true); clLoad(); } });
  /* "/" jumps to the search box from anywhere: the stock page's own box there, the list's everywhere else */
  document.addEventListener("keydown", e => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || "")) return;
    e.preventDefault();
    if (cur !== "dpStock" && cur !== "dpList") open("dpList", true);
    if (cur === "dpStock") { palOpen(); return; }
    const inp = $("#dpList .msearch");
    if (inp) { inp.focus(); inp.select(); }
  });

