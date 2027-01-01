  /* ---------------- 總覽 ---------------- */
  const PRESETS = [["w1", "自選1"], ["w2", "自選2"], ["w3", "自選3"], ["w4", "自選4"], ["w5", "自選5"], ["strong", "強勢股"], ["weak", "弱勢股"]];
  const COLS = [["price", "成交價"], ["chg", "漲跌"], ["pct", "漲跌幅"], ["vol", "成交量"]];
  function buildOverview() {
    TWDom.html($("#dpOverview"), `
      <div class="ixgrid">${IDX.map(i => `<div class="dcard ixcard" data-k="${i.k}" role="button" tabindex="0" aria-expanded="false"><h3><span class="ixn">${i.name}<em class="ixen">${i.en}</em></span><span class="ixsrc"></span></h3>
        <div class="big">—</div><div class="sub ixchg">載入中…</div><div class="sub ixhl"></div><svg class="spark" viewBox="0 0 76 28" preserveAspectRatio="none" aria-hidden="true"><line class="spbase" x1="0" x2="76"/><path/></svg></div>`).join("")}</div>
      <div class="dcard ixdetail" hidden></div>
      <div class="dcard pm"><div class="aihead"><div><h3>盤前分析</h3></div>
        <button type="button" class="btn pmgo">分析</button></div><div class="pmout"><p class="sub">載入中…</p></div><p class="sub pmalert" hidden></p></div>
      <div class="dcard pm md"><div class="aihead"><div><h3>盤中分析</h3></div>
        <button type="button" class="btn mdgo">分析</button><span class="sub mdclosed" hidden>非開盤時間，盤中無法分析</span></div><div class="mdout"><p class="sub">載入中…</p></div></div>
      <div class="dcard mstrip"></div>
      <div class="board3">
        <div class="dcard wd"><div class="bd-h"><h3>國際行情</h3><span class="sub wdn"></span></div><div class="wdout"><p class="sub">載入中…</p></div></div>
        <div class="dcard ft"><div class="bd-h"><h3>期貨籌碼</h3><span class="sub ftn">台指期 未平倉淨口數</span></div><div class="ftout"><p class="sub">載入中…</p></div></div>
      </div>
      <div class="board">
        <div class="dcard bd-up"><div class="bd-h"><h3>漲幅排行</h3></div><div class="bd-list"></div></div>
        <div class="dcard bd-down"><div class="bd-h"><h3>跌幅排行</h3></div><div class="bd-list"></div></div>
      </div>
      <div class="board board2">
        <div class="dcard bd-strk"><div class="bd-h"><h3>法人連續買賣超</h3><span class="sub bd-n"></span></div>
          <div class="chips">${[["f1", "外資連買"], ["f0", "外資連賣"], ["t1", "投信連買"], ["t0", "投信連賣"]].map(([k, t]) => `<button type="button" class="chip" data-stk="${k}" aria-pressed="${k === "f1"}">${t}</button>`).join("")}</div>
          <div class="bd-list"><p class="sub">載入中…</p></div></div>
        <div class="dcard bd-flag"><div class="bd-h"><h3>注意股・處置股</h3><span class="sub bd-n"></span></div><div class="bd-list"><p class="sub">載入中…</p></div><p class="sub fl-foot">證交所公告的上市股票；處置股交易受限制（分盤撮合，可能要預收款券）。</p></div>
      </div>
      <div class="board board2">
        <div class="dcard bd-vol"><div class="bd-h"><h3>成交量前 10</h3><span class="sub">單位：張</span></div><div class="bd-list"><p class="sub">載入中…</p></div></div>
        <div class="dcard bd-lim"><div class="bd-h"><h3>漲停／跌停</h3><span class="sub bd-n"></span></div><div class="bd-list"><p class="sub">載入中…</p></div></div>
      </div>
      <div class="dcard cl"><div class="aihead"><div><h3>收盤摘要</h3></div></div><div class="clout"><p class="sub">載入中…</p></div></div>
      <div class="dcard wk"><div class="aihead"><div><h3>週回顧</h3></div><button type="button" class="btn wkgo" hidden>產生</button></div><div class="wkout"><p class="sub">載入中…</p></div></div>
      <div class="dcard inst"><div class="aihead"><div><h3>法人買賣超排行</h3></div><span class="sub instday"></span></div>
        <div class="hmseg instseg" role="group" aria-label="法人">${[["a", "三大法人"], ["f", "外資"], ["t", "投信"], ["d", "自營商"]].map(([k, l]) => `<button type="button" data-g="${k}" aria-pressed="${k === "a"}">${l}</button>`).join("")}<i></i></div>
        <div class="instout"><p class="sub">載入中…</p></div></div>
      <div class="dcard mkt">
        <div class="mbar"><input class="msearch msfull" type="search" placeholder="搜尋代號或名稱" aria-label="搜尋股票" autocomplete="off">
          <div class="chips">${PRESETS.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === VIEW.preset}">${t}</button>`).join("")}</div>
          <span class="sub mcount"></span></div>
        <div class="mwrap"><table class="mtbl ttbl mktab"><thead><tr><th class="l">股票</th>${COLS.map(([k, t]) => `<th class="sort" data-key="${k}">${t}<i></i></th>`).join("")}<th><span class="sr-only">自選</span></th></tr></thead><tbody></tbody></table></div>
        <button type="button" class="mmore" hidden>顯示更多</button>
      </div>`);
    const box = $("#dpOverview");
    $(".msearch", box).addEventListener("input", e => { VIEW.q = e.target.value.trim(); VIEW.dist = null; VIEW.shown = 50; paintTable(true); });
    root.addEventListener("hold:done", e => { const st = e.target.closest(".wlbtn.in"); if (st) { toggleWatch(st.dataset.code, listIdx()); paintTable(false); } });   /* − held down: out of this list */
    root.addEventListener("click", e => {
      if (!e.target.closest("#dpOverview, #dpPre, #dpList, #dpChip, #dpInd")) return;
      const p = e.target.closest("[data-preset]");
      if (p) {
        VIEW.q = ""; $("#dpList .msearch").value = ""; VIEW.dist = null;
        VIEW.preset = p.dataset.preset; VIEW.shown = 50;
        const o = { all: ["vol", -1], w1: ["ord", 1], w2: ["ord", 1], w3: ["ord", 1], w4: ["ord", 1], w5: ["ord", 1], strong: ["pct", -1], weak: ["pct", 1], volume: ["vol", -1] }[VIEW.preset];
        VIEW.key = o[0]; VIEW.dir = o[1]; paintTable(true); return;
      }
      const th = e.target.closest("th.sort");
      if (th) { const k = th.dataset.key; if (VIEW.key === k) VIEW.dir *= -1; else { VIEW.key = k; VIEW.dir = -1; } paintTable(true); return; }
      if (e.target.closest(".mmore")) { VIEW.shown += 100; paintTable(false); return; }
      const st = e.target.closest(".wlbtn");
      if (st) { if (st.classList.contains("wladd")) wlMenu(st); else wlRemove(st); return; }
      const tr = e.target.closest("tr[data-code]");
      if (tr) openStock(tr.dataset.code, tr);
      if (e.target.closest(".pmgo")) pmRun(e.target.closest(".pmgo"));
      if (e.target.closest(".mdgo")) { pmRun(e.target.closest(".mdgo"), true); return; }
      if (e.target.closest(".clgo")) { clRun(e.target.closest(".clgo")); return; }
      if (e.target.closest(".hmback")) { heatZoom(null); return; }
      const hv = e.target.closest(".hmseg [data-hv]");
      if (hv) { const k = hv.closest(".hmseg").dataset.hk; if (HEAT[k] !== hv.dataset.hv) { HEAT[k] = hv.dataset.hv; heatCardClose($(".hm")); paintHeat(false); } return; }
      const hcg = e.target.closest(".hmc-go"); if (hcg) { const c = hcg.closest(".hmcard"); openStock(c.dataset.code, c); return; }
      if (e.target.closest(".hmc-x")) { heatCardClose($(".hm")); return; }
      if (e.target.closest(".hmcard")) return;
      const hmt = e.target.closest(".hmt"); if (hmt) { heatRipple(hmt, e); if (hmt.dataset.code) heatCard(hmt); else setTimeout(() => heatZoom(hmt), 160); return; }
      if (e.target.closest(".hm")) { heatCardClose($(".hm")); return; }
      const sk = e.target.closest("[data-stk]"); if (sk) { STRK.tab = sk.dataset.stk; paintStreak(true); return; }
      const dc = e.target.closest("[data-dist]");
      if (dc) { VIEW.q = ""; $("#dpList .msearch").value = ""; VIEW.dist = +dc.dataset.dist; VIEW.key = "vol"; VIEW.dir = -1; VIEW.shown = 50; open("dpList", true); paintTable(true); return; }
      if (e.target.closest(".distclr")) { VIEW.dist = null; VIEW.key = "ord"; VIEW.dir = 1; paintTable(true); return; }
      const pk = e.target.closest("[data-pick]"); if (pk) { openStock(pk.dataset.pick, pk); return; }
      const gt = e.target.closest("[data-goto]"); if (gt) { open(gt.dataset.goto, true); return; }
      const bd = e.target.closest(".bd-row, .bd-tile"); if (bd) { openStock(bd.dataset.code, bd); return; }
      const xc = e.target.closest(".ixcard"); if (xc) { ixOpen(xc.dataset.k); return; }
      const xr = e.target.closest("[data-ixr]"); if (xr) { IXV.r = xr.dataset.ixr; ixPaint(true); return; }
      if (e.target.closest(".ixclose")) { ixOpen(IXV.k); return; }
    });
    /* the pre-market note and the stock list each have their own tab */
    /* 分析: one tab with three parts (收盤摘要, 盤前分析, 盤中分析), one shown at a time */
    const pre = $("#dpPre");
    pre.insertAdjacentHTML("beforeend", `<div class="anasub" role="tablist" aria-label="分析">${[["pm", "盤前"], ["md", "盤中"], ["cl", "收盤"], ["wk", "週回顧"], ["ar", "存檔"]].map(([k, l]) => `<button type="button" role="tab" data-sub="${k}">${l}</button>`).join("")}<i></i></div>`);
    const pmc = $(".pm:not(.md)", box), mdc = $(".pm.md", box), clc = $(".cl", box), wkc = $(".wk", box);
    clc.dataset.sub = "cl"; pmc.dataset.sub = "pm"; mdc.dataset.sub = "md"; wkc.dataset.sub = "wk";
    pre.appendChild(clc); pre.appendChild(pmc); pre.appendChild(mdc); pre.appendChild(wkc);
    $(".anasub", pre).addEventListener("click", e => { const b = e.target.closest("[data-sub]"); if (b) anaSub(b.dataset.sub, true); });
    anaSub(anaDefault(), false); mdGate();
    const instc = $(".inst", box), mktc = $(".mkt", box), dl = $("#dpList");
    dl.insertAdjacentHTML("afterbegin", `<div class="anasub lsub" role="tablist" aria-label="股票">${[["ls", "清單"], ["rk", "排行"], ["cp", "比較"], ["sc", "選股"], ["rv", "營收"]].map(([k, l]) => `<button type="button" role="tab" data-sub="${k}">${l}</button>`).join("")}<i></i></div>`);
    mktc.dataset.sub = "ls"; dl.appendChild(mktc); instInit(instc); lstBuild(dl);
    $(".lsub", dl).addEventListener("click", e => { const b = e.target.closest("[data-sub]"); if (b) lstSub(b.dataset.sub, true); });
    lstSub((() => { try { const rl = (performance.getEntriesByType("navigation")[0] || {}).type === "reload"; return (rl && sessionStorage.getItem("twlst")) || "ls"; } catch (e) { return "ls"; } })(), false);
    $(".wkgo", wkc).addEventListener("click", e => wkRun(e.currentTarget));
    pmLoad(); pmLoad(true); clLoad(); wkLoad(); wdLoad(); ftLoad();
    const dd = $(".bd-dist", box); if (dd) { dd.addEventListener("pointermove", distTip); dd.addEventListener("pointerleave", () => { const t = $(".bdtip", dd); if (t) TWDom.hide(t, true); }); }
    const hm = $(".hm", box); hm && hm.addEventListener("pointermove", e => { if (!$(".hmcard", hm)) heatTip(e); heatFocus(e); }); hm && hm.addEventListener("pointerleave", e => { const t = $(".hmtip", hm); if (t) TWDom.hide(t, true); heatFocus(e); }); setTimeout(alertSync, 2500); loadCharts(true);
    box.addEventListener("keydown", e => { const xc = e.target.closest && e.target.closest(".ixcard"); if (xc && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ixOpen(xc.dataset.k); } });
  }
  function rowsNow() {
    const q = VIEW.q.toLowerCase();
    let rows = DB.list;
    const L = /^w[1-5]$/.test(VIEW.preset) && VIEW.dist == null ? LISTS[listIdx()] : null;
    if (!q && VIEW.dist != null && DIST[VIEW.dist]) {
      const f = DIST[VIEW.dist][1], v = x => (ok(x) ? x : -Infinity);
      return DB.list.filter(x => ok(x.price) && x.price > 0 && ok(x.pct) && f(x.pct)).sort((a, b) => (v(a[VIEW.key]) - v(b[VIEW.key])) * VIEW.dir || a.code.localeCompare(b.code));
    }
    if (q) return DB.list.filter(s => s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))   /* a search looks through every stock */
      .sort((a, b) => (a.code.toLowerCase() === q ? -1 : 0) - (b.code.toLowerCase() === q ? -1 : 0) || (ok(b.vol) ? b.vol : 0) - (ok(a.vol) ? a.vol : 0));
    if (L) rows = rows.filter(s => L.includes(s.code));
    if (VIEW.preset === "strong" || VIEW.preset === "weak") rows = rows.filter(s => s.vol >= 500);   /* thin stocks are left out, as broker apps do */
    if (q) rows = rows.filter(s => s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
    const k = VIEW.key, d = VIEW.dir;
    const v = x => (ok(x) ? x : -Infinity);
    if (k === "ord") return L ? rows.slice().sort((a, b) => L.indexOf(a.code) - L.indexOf(b.code)) : rows.slice();
    return rows.slice().sort((a, b) => (v(a[k]) - v(b[k])) * d || a.code.localeCompare(b.code));
  }
  const rowHTML = s => {
    const d = dig(s.price), t = tone(s.chg);
    return `<tr data-code="${esc(s.code)}" tabindex="0"><td class="l nm">${/^w[1-5]$/.test(VIEW.preset) && VIEW.key === "ord" && !VIEW.q ? `<button type="button" class="dgrip" aria-label="排序 ${esc(s.name)}：按上下鍵移動，或按下開選單" title="拖曳或按上下鍵排序">⋮⋮</button>` : ""}<b>${esc(s.name)}${flagTag(s.code)}</b><span>${esc(s.code)}${s.mkt === "otc" ? " 櫃" : s.mkt === "esb" ? " 興櫃" : ""}<i class="msubv">・${fmt(s.vol)} 張</i></span></td>
      <td><span class="pxpill ${t}${s.pct >= 9.4 || s.pct <= -9.4 ? " lim" : ""}"${s.pct >= 9.4 ? ' title="漲停"' : s.pct <= -9.4 ? ' title="跌停"' : ""}>${fmt(s.price, d)}</span></td><td class="${t}">${arrow(s.chg)}${fmt(Math.abs(s.chg), d)}</td><td class="${t} pctc" style="--w:${ok(s.pct) ? Math.min(Math.abs(s.pct) / 10, 1).toFixed(3) : 0}">${pct(s.pct)}<i class="msubc">${arrow(s.chg)}${fmt(Math.abs(s.chg), d)}</i></td>
      <td class="vol">${fmt(s.vol)}</td><td>${wlBtn(s)}</td></tr>`;
  };
  /* inside 自選1–5: ＋ adds a searched stock to that list, − takes one out */
  const wlBtn = s => {
    if (VIEW.q || VIEW.dist != null) { const has = LISTS.some(l => l.includes(s.code)); return `<button type="button" class="wlbtn wladd${has ? " in" : ""}" data-code="${esc(s.code)}" aria-label="加入自選 ${esc(s.name)}">＋</button>`; }
    if (!/^w[1-5]$/.test(VIEW.preset)) return "";
    const n = listIdx() + 1, inL = LISTS[n - 1].includes(s.code);
    if (inL && ARM.code === s.code && ARM.list === n - 1) return `<button type="button" class="wlbtn in arm" data-code="${esc(s.code)}" aria-label="確定從自選${n}移除 ${esc(s.name)}">確定移除</button>`;
    return inL ? `<button type="button" class="wlbtn in phold" data-code="${esc(s.code)}" data-hold="900" data-hold-done="已移除" title="按住移除" aria-label="按住從自選${n}移除 ${esc(s.name)}">−</button>`   /* hold to remove (twpill.js) */
      : `<button type="button" class="wlbtn" data-code="${esc(s.code)}" aria-label="加入自選${n} ${esc(s.name)}">＋</button>`;
  };
  /* the ＋ on a search result opens a small menu: tap 自選1–5 to add or remove */
  let menuEl = null;
  function wlMenu(btn) {
    const code = btn.dataset.code;
    if (menuEl && menuEl.dataset.code === code) { TWDom.remove(menuEl); menuEl = null; return; }
    if (menuEl) TWDom.remove(menuEl);
    menuEl = document.createElement("div"); menuEl.className = "wlmenu"; menuEl.dataset.code = code;
    const paint = () => { TWDom.html(menuEl, LISTS.map((l, i) => `<button type="button" data-i="${i}" aria-pressed="${l.includes(code)}">自選${i + 1}<i>${l.includes(code) ? "✓" : "＋"}</i></button>`).join("")); };
    paint(); document.body.appendChild(menuEl);
    const r = btn.getBoundingClientRect(), w = menuEl.offsetWidth, h = menuEl.offsetHeight;
    menuEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px";
    menuEl.style.top = (r.bottom + h + 8 > innerHeight ? r.top - h - 6 : r.bottom + 6) + "px";
    menuEl.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; e.stopPropagation(); toggleWatch(code, +b.dataset.i); paint(); });
  }
  document.addEventListener("click", e => { if (menuEl && !e.target.closest(".wlmenu, .wladd")) { TWDom.remove(menuEl); menuEl = null; } }, true);
  addEventListener("scroll", () => { if (menuEl) { TWDom.remove(menuEl); menuEl = null; } }, { passive: true });
  /* − asks once before removing: the first tap turns it into 確定移除, a second tap within 3 seconds removes */
  /* the armed one is kept here, not only on the button, so the live repaint every 2 seconds draws it armed too */
  const ARM = { code: "", list: -1, t: 0 };
  function disarm() {
    clearTimeout(ARM.t); const c = ARM.code; ARM.code = ""; ARM.list = -1;
    if (c) $$(`.wlbtn.arm[data-code="${c}"]`).forEach(b => { b.classList.remove("arm"); b.textContent = "−"; });
  }
  /* one animated dialog for the watchlist questions: html holds the question and the buttons (data-a); pick(a) runs for a button, 取消 / backdrop / Esc just close */
  function wlAsk(label, html, pick) {
    if (document.querySelector(".wlcf-ov")) return;
    const ov = document.createElement("div"); ov.className = "wlcf-ov";
    TWDom.html(ov, `<div class="wlcf-box" role="alertdialog" aria-label="${label}">${html}</div>`);
    document.body.appendChild(ov);
    TWDom.animate(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    const box = ov.firstElementChild;
    TWDom.animate(box, [{ opacity: 0, transform: "translateY(18px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.16,1,.3,1)" });
    let done = null, closing = false;
    const close = () => { if (closing) return; closing = true; done(); TWDom.animate(box, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(10px) scale(.96)" }], { duration: 150, fill: "forwards" }); TWDom.animate(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).onfinish = () => TWDom.remove(ov); };
    ov.addEventListener("click", e => { if (e.target === ov) { close(); return; } const b = e.target.closest("[data-a]"); if (!b || b.disabled) return; if (b.dataset.a !== "no") pick(b.dataset.a); close(); });
    done = window.twDialog(ov, close, ov.querySelector('[data-a="no"]'));
  }
  function wlRemove(btn) {
    const code = btn.dataset.code, li = listIdx(), st = DB.by && DB.by.get(code), nm = st ? st.name : code;
    wlAsk("移除自選股", `<h3>移除自選股</h3><p>要把 <b>${esc(nm)}</b> ${esc(code)} 從自選${li + 1}移除嗎？</p><div class="wlcf-act"><button type="button" class="btn" data-a="no">取消</button><button type="button" class="btn wlcf-ok" data-a="ok">移除</button></div>`, () => toggleWatch(code, li));
  }
  /* the stock page's own button: 加入自選股 asks which list; 移出自選股 asks to confirm (and which list when it is in several) */
  function swlPaint() {
    const b = $("#dpStock .swl"); if (!b) return;
    const ins = LISTS.map((l, i) => l.includes(CODE) ? i : -1).filter(i => i >= 0), inn = ins.length > 0, one = ins.length === 1, t = one ? "按住移出自選股" : inn ? "移出自選股" : "加入自選股";
    b.setAttribute("aria-pressed", String(inn));
    /* in one list: hold to take it out (twpill.js); in several, a click still asks which */
    if (one) { b.dataset.hold = "1000"; b.dataset.holdDone = "已移出自選" + (ins[0] + 1); b.classList.add("phold"); } else { delete b.dataset.hold; delete b.dataset.holdDone; b.classList.remove("phold"); }
    if (b.textContent !== t) b.textContent = t;
  }
  function swlClick() {
    const code = CODE, st = DB.by && DB.by.get(code), nm = st ? st.name : code, head = `<b>${esc(nm)}</b> ${esc(code)}`;
    const inn = LISTS.map((l, i) => l.includes(code) ? i : -1).filter(i => i >= 0);
    if (!inn.length) {
      wlAsk("加入自選股", `<h3>加入自選股</h3><p>要把 ${head} 加入哪一個自選？</p><div class="wlcf-lists">${LISTS.map((l, i) => `<button type="button" class="btn" data-a="${i}">自選${i + 1}<i>${l.length} 檔</i></button>`).join("")}</div><div class="wlcf-act"><button type="button" class="btn" data-a="no">取消</button></div>`, a => { toggleWatch(code, +a); swlPaint(); });
    } else if (inn.length === 1) {
      wlAsk("移出自選股", `<h3>移出自選股</h3><p>要把 ${head} 從自選${inn[0] + 1}移出嗎？</p><div class="wlcf-act"><button type="button" class="btn" data-a="no">取消</button><button type="button" class="btn wlcf-ok" data-a="ok">移出</button></div>`, () => { toggleWatch(code, inn[0]); swlPaint(); });
    } else {
      wlAsk("移出自選股", `<h3>移出自選股</h3><p>${head} 在好幾個自選裡，要從哪一個移出？</p><div class="wlcf-lists">${inn.map(i => `<button type="button" class="btn wlcf-ok" data-a="${i}">自選${i + 1}</button>`).join("")}</div><div class="wlcf-act"><button type="button" class="btn" data-a="no">取消</button></div>`, a => { toggleWatch(code, +a); swlPaint(); });
    }
  }
  function paintTable(animate) {
    const box = $("#dpList"); if (!$(".mtbl", box)) return;
    const rows = rowsNow(), show = rows.slice(0, VIEW.shown);
    TWDom.html($(".mtbl tbody", box), show.map(rowHTML).join("") ||
      `<tr><td class="mempty" colspan="6">${DB.failed ? "讀不到資料。" : /^w[1-5]$/.test(VIEW.preset) && !VIEW.q ? `自選${listIdx() + 1} 還沒有股票。`  : DB.list.length ? "找不到符合的股票。" : "載入中…"}</td></tr>`);
    TWDom.hide($(".mmore", box), rows.length <= VIEW.shown);
    const dl = VIEW.dist != null && !VIEW.q && DIST[VIEW.dist];
    TWDom.html($(".mcount", box), !DB.list.length ? "" : dl ? `<button type="button" class="chip distclr" aria-pressed="true">漲跌幅 ${esc(dl[0])}${/~/.test(dl[0]) ? "%" : ""}<i aria-hidden="true">✕</i></button> ${fmt(rows.length)} 檔`
      : `${fmt(rows.length)} 檔${VIEW.preset === "strong" || VIEW.preset === "weak" ? "（成交量 500 張以上）" : ""}`);
    $$("[data-preset]", box).forEach(b => b.setAttribute("aria-pressed", String(!VIEW.q && !dl && b.dataset.preset === VIEW.preset)));
    $$("th.sort", box).forEach(th => { th.dataset.dir = th.dataset.key === VIEW.key ? (VIEW.dir < 0 ? "desc" : "asc") : ""; });
    if (animate && box.classList.contains("on")) rise($$(".mtbl tbody tr", box).slice(0, 24), 18);
    if (animate) rtPoll();
  }
  /* a US index card in the Taiwan night shows TAIFEX's live future for that index (marked as 期貨) instead of the cash close; otherwise the card as it is */
  const ixView = i => { const q = i.us && i.fq && Date.now() - (i.fqAt || 0) < 60000 && i.fq, S = window.TWSet; return q && !(S && S.usOpen()) ? Object.assign({}, i, { z: q.z, y: q.y, h: q.h, l: q.l, tm: q.tm, day: taipei().ymd, src: "期貨夜盤", rt: true, hist: i.hist }) : i; };
  function paintIdx() {
    IDX.forEach(i0 => {
      const i = ixView(i0);
      const c = $(`.ixcard[data-k="${i.k}"]`); if (!c) return;
      const cd = CH[i.k + ":tick"];
      /* no quote from the Worker: take the chart's last real bar, only if it is fresh (within 20 minutes of a session) or is the last session's close, shown with its date; otherwise "讀不到" */
      if (!i.us && !i.rt && cd && cd.last > 0 && cd.at) {
        const age = Date.now() - cd.at, live = age < 20 * 60000 || (isFut(i.k) && sessOpen(i.k) && cd.at >= futSessStart()), tz = new Date(cd.at + 8 * 3600e3).toISOString();   /* a futures bar from the session running now is live even when it traded a while ago */
        if (live || age < 4 * 864e5) Object.assign(i, { z: cd.last, y: cd.prev, h: cd.high, l: cd.low, day: tz.slice(0, 10).replace(/-/g, ""), tm: live ? tz.slice(11, 19) : "", src: live ? (sessOpen(i.k) ? (isFut(i.k) && nightOpen() ? "夜盤" : "盤中") : "收盤") : "收盤 " + tz.slice(5, 10).replace("-", "/") });
      }
      /* the first time a card shows its number, its line must be ready too, so the count-up and the line draw start together and end together (give up waiting after 6 s) */
      if (ok(i.z) && !c.dataset.shown) { const sp = $(".spark path", c); if (!(sp && sp.getAttribute("d")) && Date.now() - T_START < 6000) { c.classList.add("ixwait"); return; } c.dataset.shown = "1"; }
      const d = ok(i.z) && ok(i.y) ? i.z - i.y : NaN, t = tone(d), big = $(".big", c);
      { const lv = ok(i.z) && sessOpen(i.k); c.classList.toggle("ixlive", lv); c.classList.toggle("ixlive-up", lv && d > 0); c.classList.toggle("ixlive-down", lv && d < 0); }   /* framed while its own session is open, the time its number moves live */
      if (i.label) { const sub = i.label.replace(/^[臺台]指期\s*/, "").trim(); const ix = $(".ixn", c), tt = sub ? i.name + " (" + sub + ")" : i.name; if (ix.dataset.t !== tt) { ix.dataset.t = tt; TWDom.html(ix, esc(tt) + `<em class="ixen">${i.en}</em>`); } }
      $(".ixsrc", c).textContent = twStamp(i);
      const bt = ok(i.z) ? fmt(i.z, 2) : "—";
      if (big.dataset.txt !== bt) { const was = big.dataset.z ? +big.dataset.z : NaN; big.dataset.txt = bt; big.textContent = bt; if (ok(was) && ok(i.z) && was !== i.z) { big.classList.remove("fl-up", "fl-down"); void big.offsetWidth; big.classList.add(i.z > was ? "fl-up" : "fl-down"); } }
      big.dataset.z = ok(i.z) ? i.z : ""; big.className = "big " + t + (big.classList.contains("fl-up") ? " fl-up" : big.classList.contains("fl-down") ? " fl-down" : "");
      const ct = ok(d) ? `${arrow(d)} ${fmt(Math.abs(d), 2)} (${pct(d / i.y * 100)})` : (DB.failed || (Date.now() - T_START > 30000 && DB.list.length) ? "讀不到資料" + (DB.failed ? "（證交所連不上）" : i.us ? (i.why ? "（" + i.why + "）" : "") : DB.rtErr ? "（" + DB.rtErr + "）" : i.why ? "（" + i.why + "）" : "") : "載入中…"), cg = $(".ixchg", c); c.classList.toggle("ixwait", !ok(d));
      if (cg.textContent !== ct) cg.textContent = ct;
      cg.className = "sub ixchg " + t;
      const ht = i.h > 0 && i.l > 0 ? `高\u00a0${fmt(i.h, 2)}　低\u00a0${fmt(i.l, 2)}` : "", hl = $(".ixhl", c); if (hl.textContent !== ht) hl.textContent = ht;
    });
    paintSparks();
  }
  function paintStrip() {
    try { paintBoard(); } catch (e) {}
    try { paintHeat(false); } catch (e) {}
    const el = $("#dpOverview .mstrip"); if (!el) return;
    const last = MKT.rows && MKT.rows[MKT.rows.length - 1], prev = MKT.rows && MKT.rows[MKT.rows.length - 2], I = MKT.inst;
    let up = 0, down = 0, flat = 0; DB.list.forEach(s => { if (s.chg > 0) up++; else if (s.chg < 0) down++; else flat++; });
    const cell = (k, v, c, sub, extra) => `<div class="mcell"><span>${k}</span><b class="${c || ""}">${v}</b>${sub ? `<i>${sub}</i>` : ""}${extra || ""}</div>`;
    TWDom.html(el, [
      cell("上市成交金額（億）", last ? fmt(last[2]) : "—", "", last && prev ? `較前日 ${pct((last[2] / prev[2] - 1) * 100)}` : (last ? "" : "")),
      cell("外資（億）", I ? signed(I.f, 1) : "—", I ? tone(I.f) : "", I && last && I.date !== last[0] ? shortDay(I.date) : ""),
      cell("投信（億）", I ? signed(I.t, 1) : "—", I ? tone(I.t) : ""),
      cell("自營商（億）", I ? signed(I.d, 1) : "—", I ? tone(I.d) : ""),
      cell("上漲 / 下跌 / 平盤", DB.list.length ? `<em class="up">${fmt(up)}</em><s>/</s><em class="down">${fmt(down)}</em><s>/</s>${fmt(flat)}` : "—", "brd", DB.live ? `${["上市", DB.list.some(s => s.mkt === "otc") && "上櫃", DB.list.some(s => s.mkt === "esb") && "興櫃"].filter(Boolean).join("・")}，含 ETF` : "讀不到", DB.list.length ? breadthBar(up, flat, down) : ""),
    ].join(""));
  }

  /* ---------------- 類股熱力圖: every listed and 上櫃 stock grouped by industry, area = turnover, colour = turnover-weighted change ---------------- */
  let INDMAP = null;                               /* code → TWSE / TPEx industry code, published with otc.json */
  const INDN = { "01": "水泥", "02": "食品", "03": "塑膠", "04": "紡織纖維", "05": "電機機械", "06": "電器電纜", "08": "玻璃陶瓷", "09": "造紙", "10": "鋼鐵", "11": "橡膠", "12": "汽車",
    "14": "建材營造", "15": "航運", "16": "觀光餐旅", "17": "金融保險", "18": "貿易百貨", "19": "綜合", "20": "其他", "21": "化學", "22": "生技醫療", "23": "油電燃氣", "24": "半導體",
    "25": "電腦週邊", "26": "光電", "27": "通信網路", "28": "電子零組件", "29": "電子通路", "30": "資訊服務", "31": "其他電子", "32": "文化創意", "33": "農業科技", "34": "電子商務",
    "35": "綠能環保", "36": "數位雲端", "37": "運動休閒", "38": "居家生活", "80": "管理股票", "91": "存託憑證" };
  const HEAT = { sel: null, sig: "", w: 0, f: "all", sort: "val" };   /* f: all | up | down; sort: val (turnover) | pct (change) */
  /* squarified treemap: values sorted largest first → [x, y, w, h] for each */
  function squarify(vals, W, H) {
    const total = vals.reduce((a, b) => a + b, 0), out = new Array(vals.length);
    if (!(total > 0)) return out;
    let x = 0, y = 0, w = W, h = H, row = [];
    const items = vals.map((v, i) => ({ i, a: v * W * H / total }));
    const worst = (r, side) => { const s = r.reduce((a, q) => a + q.a, 0); let mx = 0, mn = Infinity; r.forEach(q => { mx = Math.max(mx, q.a); mn = Math.min(mn, q.a); }); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); };
    const lay = r => {
      const s = r.reduce((a, q) => a + q.a, 0);
      if (w >= h) { const cw = s / h; let yy = y; r.forEach(q => { out[q.i] = [x, yy, cw, q.a / cw]; yy += q.a / cw; }); x += cw; w -= cw; }
      else { const ch = s / w; let xx = x; r.forEach(q => { out[q.i] = [xx, y, q.a / ch, ch]; xx += q.a / ch; }); y += ch; h -= ch; }
    };
    items.forEach(it => { const side = Math.min(w, h); if (!row.length || worst(row.concat(it), side) <= worst(row, side)) row.push(it); else { lay(row); row = [it]; } });
    if (row.length) lay(row);
    return out;
  }
  function heatGroups() {
    const G = new Map();
    DB.list.forEach(s => {
      const id = INDMAP && INDMAP[s.code]; if (!id || !INDN[id] || s.mkt === "esb" || !(s.price > 0) || !(s.vol > 0) || !ok(s.pct)) return;
      const v = s.price * s.vol * 1000;
      let g = G.get(id); if (!g) G.set(id, g = { id, name: INDN[id], val: 0, wp: 0, up: 0, dn: 0, list: [] });
      g.val += v; g.wp += v * s.pct; g.list.push(s); if (s.chg > 0) g.up++; else if (s.chg < 0) g.dn++;
    });
    return [...G.values()].map(g => Object.assign(g, { pct: g.wp / g.val })).sort((a, b) => b.val - a.val);
  }
  function paintHeat(animate) {
    const card = $(".bd-heat"); if (!card) return;
    const hm = $(".hm", card), head = $(".hmsel", card);
    if (!DB.list.length) return;
    if (!INDMAP) { TWDom.html(hm, `<p class="sub hmwait">${DB.live ? "產業分類還沒發布，稍後會出現。" : "讀不到資料。"}</p>`); return; }
    const groups = heatGroups(), g = HEAT.sel && groups.find(x => x.id === HEAT.sel); HEAT.groups = groups;
    if (HEAT.sel && !g) HEAT.sel = null;
    let items = g ? g.list.slice().sort((a, b) => b.price * b.vol - a.price * a.vol).slice(0, 60).map(s => ({ key: s.code, name: s.name, val: s.price * s.vol * 1000, pct: s.pct, sub: fmt(s.price, dig(s.price)) }))
      : groups.map(x => ({ key: x.id, name: x.name, val: x.val, pct: x.pct, sub: `${x.list.length} 檔` }));
    /* layout uses coarse (~12%) steps of turnover, so every live tick does not reshuffle and resize the tiles */
    items.forEach(i => { i.val = i.val > 0 ? Math.exp(Math.round(Math.log(i.val) / 0.12) * 0.12) : 0; });
    if (HEAT.f !== "all") items = items.filter(i => (HEAT.f === "up" ? i.pct > 0 : i.pct < 0));
    items.sort(HEAT.sort === "pct" ? (a, b) => (HEAT.f === "down" ? a.pct - b.pct : b.pct - a.pct) || (a.key < b.key ? -1 : 1) : (a, b) => b.val - a.val || (a.key < b.key ? -1 : 1));
    const W = hm.clientWidth || 800, H = hm.clientHeight || 380;
    const sig = (HEAT.sel || "") + HEAT.f + HEAT.sort + W + ":" + items.map(i => i.key + (i.pct || 0).toFixed(2) + Math.round(Math.log(i.val + 1) / 0.12)).join();
    if (!animate && sig === HEAT.sig) return; HEAT.sig = sig;
    const R = squarify(items.map(i => i.val), W, H), lim = g ? 7 : 3.5;
    const seg = (k, opts) => `<span class="hmseg" data-hk="${k}">${opts.map(([v, l]) => `<button type="button" data-hv="${v}" aria-pressed="${HEAT[k] === v}">${l}</button>`).join("")}<i></i></span>`;
    const ctl = seg("f", [["all", "全部"], ["up", "只看漲"], ["down", "只看跌"]]) + seg("sort", [["val", "依成交值"], ["pct", "依漲跌幅"]]);
    TWDom.html(head, (g ? `<button type="button" class="chip hmback">← 全部類股</button><b>${esc(g.name)}</b><span class="sub">${g.list.length} 檔・<em class="${tone(g.pct)}">${pct(g.pct)}</em>・上漲 ${g.up}／下跌 ${g.dn}</span>`
      : `<span class="sub">面積 = 成交金額，顏色 = 漲跌幅</span>`) + `<span class="hmctl">${ctl}</span>`);
    requestAnimationFrame(() => $$(".hmseg", head).forEach(segMark));
    if (!items.length) { TWDom.html(hm, `<p class="sub hmwait">${HEAT.f === "up" ? "目前沒有上漲的" : "目前沒有下跌的"}${g ? "個股" : "類股"}。</p>`); return; }
    const tiles = items.map((it, i) => {
      const r = R[i] || [0, 0, 0, 0], a = clamp(Math.abs(it.pct || 0) / lim, 0.08, 1) * 0.9, sz = r[2] < 58 || r[3] < 30 ? " xs" : r[2] < 96 || r[3] < 48 ? " sm" : "";
      return { it, cls: `hmt ${tone(it.pct)}${sz}${g && Math.abs(it.pct || 0) >= 9.4 ? " lim" : ""}`, st: `left:${(r[0] / W * 100).toFixed(3)}%;top:${(r[1] / H * 100).toFixed(3)}%;width:${(r[2] / W * 100).toFixed(3)}%;height:${(r[3] / H * 100).toFixed(3)}%;--a:${a.toFixed(3)}` };
    });
    /* tiles already on the map (a live update, a filter or a re-sort): move and recolour them in place so they glide to their new place;
       new ones fade in, gone ones fade out, and a tile whose change moved flashes and pulses */
    const old = new Map($$(".hmt", hm).map(t => [t.dataset.k, t]));
    const level = g ? "s" : "g";
    if (!animate && old.size && hm.dataset.level === level) {
      const keep = new Set();
      const from = new Map([...old].map(([key, el]) => [key, [el.offsetLeft, el.offsetTop]]));
      tiles.forEach(({ it, cls, st }, i) => {
        let t = old.get(it.key);
        if (!t) {
          hm.insertAdjacentHTML("beforeend", `<button type="button" class="${cls}" data-k="${esc(it.key)}"${g ? ` data-code="${esc(it.key)}"` : ""} style="${st}"><b>${esc(it.name)}</b><span>${pct(it.pct)}</span><i>${esc(it.sub)}</i></button>`);
          t = hm.lastElementChild; t.dataset.p = (it.pct || 0).toFixed(2);
          TWDom.animate(t, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 120 + Math.min(i, 20) * 15, easing: "cubic-bezier(.2,.9,.3,1.2)", fill: "backwards" });
        } else {
          const was = +t.dataset.p, now = +(it.pct || 0).toFixed(2);
          t.setAttribute("style", st); t.className = cls; $("span", t).textContent = pct(it.pct); $("i", t).textContent = it.sub;
          if (Number.isFinite(was) && Math.abs(now - was) >= 0.1) heatFlash(t, now > was);
          t.dataset.p = now;
        }
        t.title = it.name + " " + pct(it.pct); t.setAttribute("aria-label", t.title + " " + it.sub); keep.add(it.key);
      });
      from.forEach(([x, y], key) => { const el = old.get(key); if (!el || !keep.has(key)) return; const dx = x - el.offsetLeft, dy = y - el.offsetTop; if (dx || dy) TWDom.animate(el, [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 600, easing: "cubic-bezier(.16,1,.3,1)" }); });
      old.forEach((t, k) => { if (keep.has(k)) return; t.style.pointerEvents = "none"; TWDom.animate(t, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.4)" }], { duration: 300, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" }).onfinish = () => TWDom.remove(t); });
      return;
    }
    hm.dataset.level = level;
    const keepTip = $(".hmtip", hm);
    TWDom.html(hm, tiles.map(({ it, cls, st }) => `<button type="button" class="${cls}" data-k="${esc(it.key)}" data-p="${(it.pct || 0).toFixed(2)}" aria-label="${esc(it.name)} ${pct(it.pct)} ${esc(it.sub)}"${g ? ` data-code="${esc(it.key)}"` : ""} style="${st}"><b>${esc(it.name)}</b><span>${pct(it.pct)}</span><i>${esc(it.sub)}</i></button>`).join(""));
    if (keepTip) { TWDom.hide(keepTip, true); hm.appendChild(keepTip); }
    if (animate) $$(".hmt", hm).forEach((t, i) => TWDom.animate(t, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: Math.min(i, 30) * 22, easing: "cubic-bezier(.2,.9,.3,1.2)", fill: "backwards" }));
  }
  function heatTip(e) {
    const hm = e.currentTarget, t = e.target.closest && e.target.closest(".hmt");
    let tip = $(".hmtip", hm);
    if (!t) { if (tip) TWDom.hide(tip, true); return; }
    if (!tip) { tip = document.createElement("div"); tip.className = "hmtip"; hm.appendChild(tip); }
    const yi = v => fmt(v / 1e8, v >= 1e10 ? 0 : 1) + " 億";
    if (t.dataset.code) {
      const s = DB.by.get(t.dataset.code); if (!s) return;
      TWDom.html(tip, `<b>${esc(s.name)} <i>${esc(s.code)}</i>${flagTag(s.code)}</b><div><span>成交價</span><em class="${tone(s.chg)}">${fmt(s.price, dig(s.price))}</em><span>漲跌幅</span><em class="${tone(s.chg)}">${pct(s.pct)}</em><span>成交量</span><em>${fmt(s.vol)} 張</em><span>成交金額</span><em>${yi(s.price * s.vol * 1000)}</em></div><p>點一下看個股分析・右鍵加自選</p>`);
    } else {
      const g = (HEAT.groups || []).find(x => x.id === t.dataset.k); if (!g) return;
      const top = g.list.slice().sort((a, b) => b.price * b.vol - a.price * a.vol).slice(0, 4);
      TWDom.html(tip, `<b>${esc(g.name)} <em class="${tone(g.pct)}">${pct(g.pct)}</em></b><div><span>成交金額</span><em>${yi(g.val)}</em><span>上漲／下跌</span><em><i class="up">${g.up}</i>／<i class="down">${g.dn}</i></em></div>
        <ul>${top.map(s => `<li><span>${esc(s.name)}</span><em class="${tone(s.chg)}">${pct(s.pct)}</em></li>`).join("")}</ul><p>點一下看這個類股的個股</p>`);
    }
    TWDom.hide(tip, false);
    const r = hm.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.transform = `translate(${Math.round(x + 16 + w > r.width ? x - w - 14 : x + 16)}px, ${Math.round(y + 16 + h > r.height ? Math.max(4, y - h - 12) : y + 16)}px)`;
  }
  function heatZoom(tile) {
    const hm = $(".hm"); if (!hm) return;
    $(".hmcard", hm) && TWDom.remove($(".hmcard", hm)); hm.classList.remove("focus");
    const hr = hm.getBoundingClientRect(), from = HEAT.sel;
    const box = el => { const r = el.getBoundingClientRect(); return { x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height, bg: getComputedStyle(el).backgroundColor }; };
    const veil = (b, grow) => {
      const v = document.createElement("div"); v.className = "hmveil"; v.style.background = b.bg; hm.appendChild(v);
      const small = `translate(${b.x}px, ${b.y}px) scale(${Math.max(0.01, b.w / hr.width)}, ${Math.max(0.01, b.h / hr.height)})`;
      const a = TWDom.animate(v, grow ? [{ transform: small, borderRadius: "6px" }, { transform: "none", borderRadius: "14px" }] : [{ transform: "none", opacity: 0.95 }, { transform: small, opacity: 0.95 }], { duration: grow ? 460 : 420, easing: "cubic-bezier(.16,1,.3,1)", fill: "forwards" });
      a.onfinish = () => TWDom.animate(v, [{ opacity: grow ? 1 : 0.95 }, { opacity: 0 }], { duration: 260, fill: "forwards" }).onfinish = () => TWDom.remove(v);
    };
    const fadeIn = delay => $$(".hmt", hm).forEach((t, i) => TWDom.animate(t, [{ opacity: 0, filter: "blur(6px)", transform: "scale(.94)" }, { opacity: 1, filter: "none", transform: "none" }], { duration: 420, delay: delay + Math.min(i, 30) * 14, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }));
    if (tile) {
      const b = box(tile); HEAT.sel = tile.dataset.k; HEAT.sig = ""; paintHeat(false); veil(b, true); fadeIn(260);
    } else {
      HEAT.sel = null; HEAT.sig = ""; paintHeat(false);
      const t = from && $(`.hmt[data-k="${from}"]`, hm);
      if (t) { const b = box(t); veil(b, false); }
      fadeIn(120);
    }
  }
  /* a live change: the tile flashes brighter and pulses once, with a small arrow for the direction */
  function heatFlash(t, up) {
    const nw = Date.now(); if (nw - (+t.dataset.fl || 0) < 6000) return; t.dataset.fl = nw;   /* at most one flash per tile every 6 s */
    TWDom.animate(t, [{ filter: "brightness(1.3)" }, { filter: "none" }], { duration: 1200, easing: "cubic-bezier(.2,.8,.3,1)" });
    const a = document.createElement("em"); a.className = "hmarw " + (up ? "up" : "down"); a.textContent = up ? "▲" : "▼"; t.appendChild(a);
    TWDom.animate(a, [{ opacity: 0, transform: `translateY(${up ? 6 : -6}px)` }, { opacity: 1, transform: "none", offset: .25 }, { opacity: 0, transform: `translateY(${up ? -8 : 8}px)` }], { duration: 1400, easing: "ease-out" }).onfinish = () => TWDom.remove(a);
  }
  /* the sliding highlight behind the pressed button of a filter / sort switch */
  function segMark(sg) {
    const b = $("[aria-pressed=true]", sg), hl = $("i", sg); if (!b || !hl) return;
    hl.style.width = b.offsetWidth + "px"; hl.style.transform = `translateX(${b.offsetLeft}px)`;
  }
  /* hover focus: the tile under the pointer lifts and glows, the rest dim */
  function heatFocus(e) {
    const hm = e.currentTarget, t = e.target.closest && e.target.closest(".hmt");
    const was = $(".hmt.on", hm); if (was === t) return;
    if (was) was.classList.remove("on");
    if (t) t.classList.add("on");
    hm.classList.toggle("focus", !!t);
  }
  /* a tap: a ripple spreads from the finger; a 類股 then zooms in, a stock opens a small card */
  function heatRipple(t, e) {
    const r = t.getBoundingClientRect(), d = document.createElement("span"), R = Math.hypot(r.width, r.height) * 1.2;
    d.className = "hmrip"; d.style.left = ((e && e.clientX ? e.clientX : r.left + r.width / 2) - r.left) + "px"; d.style.top = ((e && e.clientY ? e.clientY : r.top + r.height / 2) - r.top) + "px";
    t.appendChild(d);
    TWDom.animate(d, [{ width: "0px", height: "0px", opacity: .55 }, { width: R + "px", height: R + "px", opacity: 0 }], { duration: 650, easing: "cubic-bezier(.2,.8,.3,1)" }).onfinish = () => TWDom.remove(d);
  }
  function heatCard(t) {
    const hm = t.closest(".hm"), s = DB.by.get(t.dataset.code); if (!s) return;
    let c = $(".hmcard", hm);
    if (c && c.dataset.code === s.code) { heatCardClose(hm); return; }
    if (!c) { c = document.createElement("div"); c.className = "hmcard"; hm.appendChild(c); }
    const tip = $(".hmtip", hm); if (tip) TWDom.hide(tip, true);
    const d = dig(s.price), tn = tone(s.chg), lo = s.low, hi = s.high, rng = hi > lo;
    const P = v => clamp((v - lo) / (hi - lo) * 100, 0, 100).toFixed(1) + "%";
    c.dataset.code = s.code;
    TWDom.html(c, `<button type="button" class="hmc-x" aria-label="關閉">×</button>
      <div class="hmc-h"><b>${esc(s.name)}</b><i>${esc(s.code)}</i>${flagTag(s.code)}</div>
      <div class="hmc-p"><b class="${tn}">${fmt(s.price, d)}</b><span class="${tn}">${s.chg > 0 ? "▲" : s.chg < 0 ? "▼" : ""}${fmt(Math.abs(s.chg || 0), d)}（${pct(s.pct)}）</span></div>
      ${rng ? `<div class="hmc-r"><span>${fmt(lo, d)}</span><div class="hmc-bar"><i class="hmc-fill ${tn}" style="--from:${ok(s.prev) ? P(Math.max(lo, Math.min(hi, s.prev))) : "0%"};--to:${P(s.price)}"></i>${ok(s.open) ? `<i class="hmc-o" style="left:${P(s.open)}" title="開盤"></i>` : ""}<i class="hmc-dot ${tn}" style="left:${P(s.price)}"></i></div><span>${fmt(hi, d)}</span></div>` : ""}
      <div class="hmc-kv"><span>成交量</span><b>${fmt(s.vol)} 張</b><span>成交金額</span><b>${fmt(s.price * s.vol / 1e5, 1)} 億</b>${ok(s.open) ? `<span>開盤</span><b>${fmt(s.open, d)}</b>` : ""}${ok(s.prev) ? `<span>昨收</span><b>${fmt(s.prev, d)}</b>` : ""}</div>
      <button type="button" class="btn hmc-go">看個股 →</button>`);
    /* beside the tile, inside the map */
    const hr = hm.getBoundingClientRect(), tr = t.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight;
    let x = tr.right - hr.left + 8; if (x + w > hr.width - 6) x = tr.left - hr.left - w - 8; if (x < 6) x = clamp(tr.left - hr.left + tr.width / 2 - w / 2, 6, hr.width - w - 6);
    const y = clamp(tr.top - hr.top + tr.height / 2 - h / 2, 6, Math.max(6, hr.height - h - 6));
    c.style.left = x + "px"; c.style.top = y + "px";
    TWDom.animate(c, [{ opacity: 0, transform: "scale(.85) translateY(6px)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "none" }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" });
    const f = $(".hmc-fill", c); if (f) TWDom.animate(f, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 600, delay: 120, easing: "ease-out", fill: "backwards" });
    const dt = $(".hmc-dot", c); if (dt) TWDom.animate(dt, [{ transform: "translate(-50%, -50%) scale(.6)", opacity: 0 }, { transform: "translate(-50%, -50%) scale(1.4)", offset: .7 }, { transform: "translate(-50%, -50%) scale(1)" }], { duration: 420, delay: 600, fill: "backwards" });
    $$(".hmt.picked", hm).forEach(x => x.classList.remove("picked")); t.classList.add("picked");
  }
  function heatCardClose(hm) {
    const c = $(".hmcard", hm); $$(".hmt.picked", hm).forEach(x => x.classList.remove("picked"));
    if (c) TWDom.animate(c, [{ opacity: 1 }, { opacity: 0, transform: "scale(.9)" }], { duration: 160 }).onfinish = () => TWDom.remove(c);
  }
  let heatRT = 0;
  addEventListener("resize", () => { clearTimeout(heatRT); heatRT = setTimeout(() => { const hm = $(".hm"); if (hm && hm.clientWidth !== HEAT.w) { HEAT.w = hm.clientWidth; HEAT.sig = ""; paintHeat(false); } }, 200); });

  /* ---------------- 注意股 / 處置股 (TWSE announcements; TPEx refuses other sites, so 上櫃 stocks are not covered) ---------------- */
  const FLAGS = new Map();                         /* code → { k: "punish" | "notice", t, info } */
  async function loadFlags() {
    if (!DB.live) return;
    const get = u => J(u).then(j => (j && j.stat === "OK" && Array.isArray(j.fields) ? j : null)).catch(() => null);
    const [n, p] = await Promise.all([get(`https://www.twse.com.tw/rwd/zh/announcement/notice?response=json&startDate=${DB.date}&endDate=${DB.date}`), get("https://www.twse.com.tw/rwd/zh/announcement/punish?response=json")]);
    FLAGS.clear();
    const col = (j, k) => j.fields.indexOf(k), cell = (j, r, k) => String(col(j, k) >= 0 ? r[col(j, k)] : "").trim();
    if (n) n.data.forEach(r => { const c = cell(n, r, "證券代號"); if (DB.by.has(c)) FLAGS.set(c, { k: "notice", t: "注意", info: cell(n, r, "注意交易資訊").replace(/﹝.*?﹞/g, "").replace(/。$/, ""), cnt: cell(n, r, "累計次數") }); });
    if (p) p.data.forEach(r => { const c = cell(p, r, "證券代號"); if (DB.by.has(c)) FLAGS.set(c, { k: "punish", t: "處置", info: `${cell(p, r, "處置起迄時間")}・${cell(p, r, "處置措施")}`, cond: cell(p, r, "處置條件") }); });
    FLAGS.ready = !!(n || p);
    paintTable(false); paintHead(); paintFlagCard(true);
  }
  const flagTag = code => { const f = FLAGS.get(code); return f ? `<em class="sflag ${f.k}" title="${esc(f.t + "股：" + f.info)}">${f.t}</em>` : ""; };
  function paintFlagCard(animate) {
    const card = $(".bd-flag"); if (!card) return;
    const list = [...FLAGS.entries()].map(([c, f]) => ({ s: DB.by.get(c), f })).filter(x => x.s).sort((a, b) => (a.f.k === "punish" ? 0 : 1) - (b.f.k === "punish" ? 0 : 1) || b.s.vol - a.s.vol);
    const mineSet = new Set(LISTS.flat());
    $(".bd-n", card).textContent = FLAGS.ready ? `處置 ${list.filter(x => x.f.k === "punish").length}・注意 ${list.filter(x => x.f.k === "notice").length}` : "";
    TWDom.html($(".bd-list", card), !FLAGS.ready ? `<p class="sub">${DB.live ? "載入中…" : "讀不到資料。"}</p>` : !list.length ? `<p class="sub">今天沒有上市股票被列入。</p>`
      : list.map(({ s, f }) => `<button type="button" class="bd-row fl-row" data-code="${esc(s.code)}"><span class="bd-nm"><b>${esc(s.name)}</b><i>${esc(s.code)}</i>${mineSet.has(s.code) ? `<i class="fl-mine">自選</i>` : ""}</span><span class="fl-info">${esc(f.info)}</span><span class="bd-v"><em class="sflag ${f.k}">${f.t}</em></span></button>`).join(""));
    if (animate) $$(".fl-row", card).forEach((r, i) => TWDom.animate(r, [{ opacity: 0, transform: "translateX(-8px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: Math.min(i, 12) * 40, fill: "backwards" }));
  }

  /* ---------------- 法人連續買賣超: the last 10 trading days of TWSE's T86, each day kept in this browser once read ---------------- */
  const STRK = { days: null, busy: false, tab: "f1" };
  const instKey = ds => "twinst-" + ds;
  function instRead(ds) {
    let v = null; try { v = localStorage.getItem(instKey(ds)); } catch (e) {}
    if (!v) return null;
    const m = new Map(); v.split(";").forEach(x => { const [c, f, t] = x.split(":"); if (c) m.set(c, [+f || 0, +t || 0]); });
    return m;
  }
  function instWrite(ds, m) {
    try {
      localStorage.setItem(instKey(ds), [...m].map(([c, v]) => c + ":" + v[0] + ":" + v[1]).join(";"));
      const cut = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
      Object.keys(localStorage).filter(k => k.startsWith("twinst-") && k.slice(7) < cut).forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }
  async function loadStreak() {
    if (STRK.busy || STRK.days || !DB.live || !MKT.rows) return;
    STRK.busy = true;
    let dates = MKT.rows.map(r => String(r[0])).filter(d => /^\d{8}$/.test(d));
    if (DB.date && DB.date > dates[dates.length - 1]) dates.push(DB.date);
    dates = dates.slice(-10).reverse();             /* newest first */
    const days = [];
    for (let i = 0; i < dates.length; i++) {
      const ds = dates[i];
      let m = instRead(ds);
      if (!m) {
        try {
          const j = await J(`https://www.twse.com.tw/rwd/zh/fund/T86?date=${ds}&selectType=ALLBUT0999&response=json`);
          if (j.stat === "OK" && Array.isArray(j.data) && j.data.length) {
            const ix = (...subs) => j.fields.findIndex(f => subs.every(s => f.includes(s)));
            const iF = ix("外陸資買賣超股數", "不含"), iF2 = ix("外資", "買賣超"), iT = ix("投信買賣超");
            m = new Map();
            j.data.forEach(r => { const c = String(r[0]).trim(), f = Math.round(num(r[iF >= 0 ? iF : iF2]) / 1000) || 0, t = Math.round(num(r[iT]) / 1000) || 0; if (f || t) m.set(c, [f, t]); });
            instWrite(ds, m);
          }
        } catch (e) {}
        await wait(350);
      }
      if (m) days.push({ ds, m });
      else if (i > 0 || days.length) break;         /* a missing day in the middle breaks the run; today's may not be out yet */
      paintStreakNote(`讀取法人資料 ${i + 1}/${dates.length}…`);
    }
    STRK.days = days; STRK.busy = false;
    paintStreak(true);
  }
  const paintStreakNote = t => { const el = $(".bd-strk .bd-list"); if (el && !STRK.days) TWDom.html(el, `<p class="sub">${esc(t)}</p>`); };
  function streakRows(k, sg) {
    const D = STRK.days, out = [];
    D[0].m.forEach((v, c) => {
      if (Math.sign(v[k]) !== sg || !DB.by.has(c)) return;
      let n = 0, sum = 0;
      for (const d of D) { const x = (d.m.get(c) || [0, 0])[k]; if (Math.sign(x) !== sg) break; n++; sum += x; }
      if (n >= 2) out.push({ s: DB.by.get(c), n, sum });
    });
    return out.sort((a, b) => b.n - a.n || Math.abs(b.sum) - Math.abs(a.sum)).slice(0, 10);
  }
  function paintStreak(animate) {
    const card = $(".bd-strk"); if (!card) return;
    $$("[data-stk]", card).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.stk === STRK.tab)));
    if (!STRK.days) return;
    const D = STRK.days, el = $(".bd-list", card);
    if (!D.length) { TWDom.html(el, `<p class="sub">讀不到證交所的法人資料。</p>`); return; }
    $(".bd-n", card).textContent = `近 ${D.length} 個交易日・至 ${shortDay(D[0].ds)}`;
    const k = STRK.tab[0] === "f" ? 0 : 1, sg = STRK.tab[1] === "1" ? 1 : -1, rows = streakRows(k, sg), mx = Math.max(1, ...rows.map(r => Math.abs(r.sum)));   /* the bar is the lots bought or sold, the longest in the list = full */
    TWDom.html(el, rows.length ? rows.map(r => `<button type="button" class="bd-row sk-row" data-code="${esc(r.s.code)}" style="--w:${(Math.abs(r.sum) / mx * 100).toFixed(1)}%"><span class="bd-nm"><b>${esc(r.s.name)}</b><i>${esc(r.s.code)}</i></span><span class="bd-px ${sg > 0 ? "up" : "down"}">${signed(r.sum, 0)} 張</span><span class="bd-v sk-n">${r.n} 天</span></button>`).join("")
      : `<p class="sub">沒有連續 2 天以上的股票。</p>`);
    card.dataset.sg = sg > 0 ? "up" : "down";
    if (animate) $$(".sk-row", card).forEach((r, i) => TWDom.animate(r, [{ opacity: 0, backgroundSize: "0% 100%" }, { opacity: 1, backgroundSize: "var(--w) 100%" }], { duration: 650, delay: i * 45, easing: "ease-out", fill: "backwards" }));
  }

