  /* ---------------- 股票 tab: 清單 / 選股 / 營收 / 族群 / 法人, one shown at a time ---------------- */
  let LST = "ls";
  function lstSub(k, animate) {
    const dl = $("#dpList"), bar = $(".lsub", dl); if (!bar) return;
    const order = ["ls", "rk", "cp", "sc", "rv"];
    if (!order.includes(k)) k = "ls";
    const prev = LST; LST = k;
    try { if (animate) sessionStorage.setItem("twlst", k); } catch (e) {}
    if (animate) navSync();
    const bs = $$("[data-sub]", bar), b = bs.find(x => x.dataset.sub === k) || bs[0];
    bs.forEach(x => x.setAttribute("aria-selected", String(x === b)));
    anaMark(bar);
    if (!bar._ro && window.ResizeObserver) { bar._ro = new ResizeObserver(() => anaMark(bar, true)); bar._ro.observe(bar); }
    const dir = order.indexOf(k) >= order.indexOf(prev) ? 1 : -1;
    $$(":scope > .dcard[data-sub]", dl).forEach(c => {
      const on = c.dataset.sub === k; TWDom.hide(c, !on);
      if (on && animate) TWDom.animate(c, [{ opacity: 0, transform: `translateX(${dir * 40}px)` }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.16,1,.3,1)" });
    });
    if (k === "sc") scGo(); else if (k === "rv") rvGo();
    document.dispatchEvent(new CustomEvent("twdash:lstsub", { detail: k }));
  }
  const stockish = s => /^\d{4}$/.test(s.code) && s.mkt !== "esb";
  const rowBtn = (s, right, sub) => `<button type="button" class="instrow" data-code="${esc(s.code)}"><span class="nm"><b>${esc(s.name)}</b><em>${esc(s.code)}${sub ? "・" + sub : ""}</em></span><span class="rr">${right}</span></button>`;
  function lstBuild(dl) {
    dl.insertAdjacentHTML("beforeend", `
      <div class="dcard sc" data-sub="sc"><div class="aihead"><div><h3>選股器</h3></div><span class="sub scn"></span></div>
        <div class="scform">${SC_F.map(f => `<label><span>${f.l}</span><select data-f="${f.k}">${f.o.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>`).join("")}</div>
        <details class="scfx"${store.get("twmain-scfx", "") ? " open" : ""}><summary>自訂公式</summary>
          <div class="scfxrow"><input class="in" name="scfx" type="text" spellcheck="false" autocomplete="off" placeholder="例如：close > ma(20) and rsi(14) < 70" aria-describedby="scfxhelp"><button type="button" class="chip scfxgo">套用</button></div>
          <p class="sub scfxerr" role="status"></p>
          <p class="sub" id="scfxhelp">序列：close open high low volume（收盤 開盤 最高 最低 成交量）、k d macd signal osc change。收盤價的指標：ma(20) ema(20) wma(20) rsi(14) bias(20) roc(12)；其他：cci(20) willr(14) atr(14) adx(14) pdi(14) mdi(14) mfi(14) highest(20) lowest(20) avgvol(20)。任一序列：avg(x,n) hhv(x,n) llv(x,n) ref(x,n) abs(x)、cross(a,b) crossdown(a,b) count(條件,n) every(條件,n)、pattern("晨星")。基本面：pe yield pb rev_yoy（本益比 殖利率 淨值比 營收年增）。運算：+ - * /、> < >= <= = !=、and or not（且 或 非）。例：<code>cross(ma(5), ma(20)) and volume > avgvol(20)*1.5</code>、<code>count(close > ref(close,1), 5) >= 4</code>。只含上市股票，用最近 61 個交易日的收盤資料。</p>
          <div class="chips scfxex">${[["均線多頭排列", "ma(5) > ma(20) and ma(20) > ma(60)"], ["量增突破 20 日高", "close >= highest(20) and volume > avgvol(20)*1.5"], ["RSI 超賣回升", "cross(rsi(14), 30)"], ["KD 低檔黃金交叉", "cross(k, d) and k < 30"], ["連 3 紅 K＋低本益比", "every(close > open, 3) and pe < 15"], ["近 5 日出現晨星", "count(pattern(\"morning\"), 5) >= 1"]].map(([n, f]) => `<button type="button" class="chip" data-fxex="${esc(f)}">${n}</button>`).join("")}</div>
        </details>
        <div class="scpre"><button type="button" class="chip scclr">清除目前條件</button><span class="scpl" hidden></span></div>
        <div class="scout"></div></div>
      <div class="dcard rv" data-sub="rv"><div class="aihead"><div><h3>月營收排行</h3></div><span class="sub rvn"></span></div>
        <div class="hmseg rvseg" role="group" aria-label="營收">${[["yu", "年增 ↑"], ["yd", "年增 ↓"], ["mu", "月增 ↑"], ["md", "月增 ↓"]].map(([k, l]) => `<button type="button" data-g="${k}" aria-pressed="${k === "yu"}">${l}</button>`).join("")}<i></i></div>
        <p class="sub rvnote">只列當月營收 1 億元以上的公司（太小的公司比例會失真）。</p>
        <div class="rvout"></div></div>
      <div class="dcard gp" data-sub="gp"><div class="aihead"><div><h3>族群／概念股</h3></div><span class="sub">自訂參考分類・今日平均漲跌</span></div><div class="gpout"></div></div>`);
    const sc = $(".sc", dl), st = store.get("twmain-sc", {});
    const fxIn = $('[name="scfx"]', sc); fxIn.value = store.get("twmain-scfx", "") || "";
    const fxSet = src => { fxIn.value = src; store.set("twmain-scfx", src.trim()); scPaint(true); };
    sc.addEventListener("click", e => { if (e.target.closest(".scfxgo")) fxSet(fxIn.value); const ex = e.target.closest("[data-fxex]"); if (ex) fxSet(ex.dataset.fxex); });
    sc.addEventListener("click", e => { if (e.target.closest(".scclr")) { fxIn.value = ""; store.set("twmain-scfx", ""); } }, true);
    fxIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); fxSet(fxIn.value); } });
    $$("select", sc).forEach(sel => { if (st[sel.dataset.f] != null && [...sel.options].some(o => o.value === st[sel.dataset.f])) sel.value = st[sel.dataset.f]; });
    sc.addEventListener("change", e => { const o = {}; $$("select", sc).forEach(x => (o[x.dataset.f] = x.value)); store.set("twmain-sc", o); if (e.target.tagName === "SELECT") $$("[data-bi]", sc).forEach(x => x.setAttribute("aria-pressed", "false")); scPaint(true); });
    /* saved conditions: one tap brings a whole set of filters back (kept in this browser, up to 8) */
    const PK = "twmain-sc-presets", defOf = f => f.o[0][0];
    const presets = () => store.get(PK, []) || [];
    const preName = v => { const parts = SC_F.filter(f => f.k !== "sort" && v[f.k] != null && v[f.k] !== defOf(f)).map(f => { const o = f.o.find(x => x[0] === v[f.k]); return o ? (f.k === "ind" ? o[1] : f.l + " " + o[1]) : ""; }).filter(Boolean); return parts.length ? parts.slice(0, 3).join("＋") : "全部股票"; };
    const prePaint = () => { TWDom.html($(".scpl", sc), presets().map((p, i) => `<span class="scp"><button type="button" class="chip" data-pi="${i}">${esc(p.n)}</button><button type="button" class="scx" data-px="${i}" aria-label="刪除這組條件">×</button></span>`).join("")); };
    prePaint();
    /* built-in strategies: one tap sets the whole form (everything else back to 不限) */
    const BI = [["高殖利率", { yld: "5", pe: "20", sort: "yld" }], ["營收創高", { yoy: "30", vol: "1000", sort: "yoy" }], ["法人買超＋站上月線", { chip: "a", ma: "above20", vol: "1000", sort: "vol" }],
      ["強勢突破", { sig: "high60", volx: "1.5", sort: "pct" }], ["低本益比價值", { pe: "10", yld: "3", sort: "pe" }], ["量增上攻", { pct: "3", volx: "2", vol: "1000", sort: "pct" }]];
    $(".scpre", sc).insertAdjacentHTML("beforebegin", `<div class="scpre scbi">${BI.map(([n], i) => `<button type="button" class="chip" data-bi="${i}">${n}</button>`).join("")}</div>`);
    sc.addEventListener("click", e => {
      const bi = e.target.closest("[data-bi]"); if (!bi) return;
      const v = BI[+bi.dataset.bi][1];
      $$("select", sc).forEach(sel => { const f = SC_F.find(x => x.k === sel.dataset.f), want = v[sel.dataset.f] != null ? v[sel.dataset.f] : f.o[0][0]; if ([...sel.options].some(o => o.value === want)) sel.value = want; });
      $$("[data-bi]", sc).forEach(x => x.setAttribute("aria-pressed", String(x === bi)));
      sc.dispatchEvent(new Event("change"));
    });
    sc.addEventListener("click", e => {
      const sv = e.target.closest(".scclr");
      if (sv) { $$("select", sc).forEach(x => { x.value = x.options[0].value; }); $$("[data-bi]", sc).forEach(x => x.setAttribute("aria-pressed", "false")); sc.dispatchEvent(new Event("change")); TWDom.animate(sv, [{ transform: "scale(1)" }, { transform: "scale(.94)" }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.34,1.4,.5,1)" }); return; }
      const x = e.target.closest("[data-px]"); if (x) { const L = presets(), at = +x.dataset.px, [gone] = L.splice(at, 1); store.set(PK, L); prePaint(); if (gone) window.twUndo(`已刪除選股條件「${gone.n}」`, () => { const now = presets(); now.splice(Math.min(at, now.length), 0, gone); store.set(PK, now); prePaint(); }); return; }
      const pb = e.target.closest("[data-pi]"); if (pb) { const p = presets()[+pb.dataset.pi]; if (!p) return; $$("select", sc).forEach(sel => { if (p.v[sel.dataset.f] != null && [...sel.options].some(o => o.value === p.v[sel.dataset.f])) sel.value = p.v[sel.dataset.f]; }); sc.dispatchEvent(new Event("change")); }
    });
    sc.addEventListener("click", e => { const r = e.target.closest(".instrow"); if (r) openStock(r.dataset.code, r); });
    const rv = $(".rv", dl), seg = $(".rvseg", rv);
    seg.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return; $$("[data-g]", seg).forEach(x => x.setAttribute("aria-pressed", String(x === b))); RV.g = b.dataset.g; segMark(seg); rvPaint(true); });
    if (window.ResizeObserver) new ResizeObserver(() => segMark(seg)).observe(seg);
    rv.addEventListener("click", e => { const r = e.target.closest(".instrow"); if (r) openStock(r.dataset.code, r); });
    $(".gp", dl).addEventListener("click", e => {
      const m = e.target.closest("[data-code]"); if (m) { openStock(m.dataset.code, m); return; }
      const h = e.target.closest(".gphead"); if (h) { h.parentElement.classList.toggle("open"); }
    });
  }
  /* 選股器 */
  const SC_F = [
    { k: "yld", l: "殖利率", o: [["0", "不限"], ["3", "≥ 3%"], ["4", "≥ 4%"], ["5", "≥ 5%"], ["6", "≥ 6%"]] },
    { k: "pe", l: "本益比", o: [["0", "不限"], ["10", "≤ 10"], ["15", "≤ 15"], ["20", "≤ 20"], ["25", "≤ 25"]] },
    { k: "yoy", l: "月營收年增", o: [["-999", "不限"], ["0", "≥ 0%"], ["10", "≥ 10%"], ["20", "≥ 20%"], ["30", "≥ 30%"], ["50", "≥ 50%"]] },
    { k: "pct", l: "今日漲跌幅", o: [["-99", "不限"], ["0", "上漲"], ["3", "≥ +3%"], ["5", "≥ +5%"], ["-3", "≤ -3%（下跌）"]] },
    { k: "vol", l: "成交量", o: [["0", "不限"], ["1000", "≥ 1,000 張"], ["5000", "≥ 5,000 張"], ["20000", "≥ 20,000 張"]] },
    { k: "chip", l: "法人（最近一日）", o: [["", "不限"], ["a", "三大法人買超"], ["f", "外資買超"], ["t", "投信買超"]] },
    { k: "ma", l: "均線（上市）", o: [["", "不限"], ["above20", "站上月線"], ["above60", "站上季線"]] },
    { k: "sig", l: "訊號（上市）", o: [["", "不限"], ["gold", "KD 黃金交叉（近 3 日）"], ["high60", "收盤創 60 日新高"]] },
    { k: "volx", l: "量能（上市）", o: [["0", "不限"], ["1.5", "≥ 20 日均量 1.5 倍"], ["2", "≥ 2 倍"], ["3", "≥ 3 倍"]] },
    { k: "pat", l: "K 線型態（上市，今天）", o: [["", "不限"], ...(window.TWInd ? TWInd.PATS.map(([k, n]) => [k, n]) : [])] },
    { k: "px", l: "股價", o: [["", "不限"], ["le50", "≤ 50 元"], ["le100", "≤ 100 元"], ["le300", "≤ 300 元"], ["ge300", "≥ 300 元"], ["ge1000", "≥ 1,000 元"]] },
    { k: "ind", l: "產業", o: [["", "不限"], ...Object.entries(INDN).filter(([id]) => !/^(80|91)$/.test(id)).sort((a, b) => a[1].localeCompare(b[1], "zh-TW")).map(([id, n]) => [id, n])] },
    { k: "sort", l: "排序", o: [["vol", "成交量"], ["pct", "漲跌幅"], ["yld", "殖利率"], ["yoy", "營收年增"], ["pe", "本益比（低→高）"]] },
  ];
  /* dry: made-up bars to try a formula on, so a wrong argument shows before any data is read */
  const SCFX = { src: "", ast: null, dry: Array.from({ length: 61 }, (_, i) => ["d" + i, 100 + i % 7, 103 + i % 7, 98 + i % 7, 101 + i % 5, 1000 + i]) };
  async function scGo() { const el = $(".scout"); if (el && !FUND.map) TWDom.html(el, `<p class="sub">讀取財務與法人資料…</p>`); await Promise.all([loadFund(), loadChip()]); scPaint(false); }
  function scPaint(animate) {
    const card = $("#dpList .sc"), el = $(".scout", card); if (!card) return;
    if (!DB.live) { TWDom.html(el, `<p class="sub">讀不到資料。</p>`); return; }
    const v = {}; $$("select", card).forEach(x => (v[x.dataset.f] = x.value));
    const F = FUND.map || new Map(), C = CHIP.map || new Map(), rows = [];
    const src = store.get("twmain-scfx", "") || "", errEl = $(".scfxerr", card); if (errEl) errEl.textContent = "";
    if (src && window.TWInd) { try { if (SCFX.src !== src) { const ast = TWInd.parse(src); TWInd.test(ast, SCFX.dry, { pe: 10, yield: 3, pb: 1, rev_yoy: 5 }); SCFX.ast = ast; SCFX.src = src; } v.fx = SCFX.ast; } catch (e) { SCFX.src = ""; if (errEl) errEl.textContent = "公式有誤：" + (e.message || e); TWDom.html(el, ""); $(".scn", card).textContent = ""; return; } }
    const scalOf = code => { const f = F.get(code) || {}; return { pe: f.pe, yield: f.yld, pb: f.pb, rev_yoy: f.yoy }; };
    const tw = window.TWExtra && TWExtra.screenWants(v);
    if (tw && !TWExtra.screenReady(v, el, () => scPaint(false))) { $(".scn", card).textContent = ""; return; }
    DB.list.forEach(s => {
      if (tw && !TWExtra.screenPass(s.code, v, scalOf(s.code))) return;
      if (!stockish(s) || !(s.price > 0) || !(s.vol > 0)) return;
      const f = F.get(s.code) || {}, c = C.get(s.code) || {};
      if (+v.yld > 0 && !(f.yld >= +v.yld)) return;
      if (+v.pe > 0 && !(f.pe > 0 && f.pe <= +v.pe)) return;
      if (+v.yoy > -999 && !(f.yoy >= +v.yoy)) return;
      if (+v.pct > -99) { if (+v.pct === -3 ? !(s.pct <= -3) : !(s.pct >= (+v.pct === 0 ? 0.0001 : +v.pct))) return; }
      if (+v.vol > 0 && !(s.vol >= +v.vol)) return;
      if (v.chip && !(c[v.chip] > 0)) return;
      if (v.ind && !(INDMAP && INDMAP[s.code] === v.ind)) return;
      if (v.px) { const n = +v.px.slice(2); if (v.px.startsWith("le") ? !(s.price <= n) : !(s.price >= n)) return; }
      rows.push({ s, f, c });
    });
    const key = { vol: r => -r.s.vol, pct: r => -r.s.pct, yld: r => -(r.f.yld || -1), yoy: r => -(Number.isFinite(r.f.yoy) ? r.f.yoy : -1e9), pe: r => (r.f.pe > 0 ? r.f.pe : 1e9) }[v.sort] || (r => -r.s.vol);
    rows.sort((a, b) => key(a) - key(b));
    $(".scn", card).textContent = `符合 ${rows.length.toLocaleString("zh-TW")} 檔${rows.length > 40 ? "，列前 40" : ""}`;
    if (!FUND.map && (+v.yld > 0 || +v.pe > 0 || +v.yoy > -999)) { TWDom.html(el, `<p class="sub">財務資料還沒讀到，稍後再試。</p>`); return; }
    TWDom.html(el, rows.length ? rows.slice(0, 40).map(r => rowBtn(r.s, `<b>${fmt(r.s.price, dig(r.s.price))}</b> <i class="${tone(r.s.pct)}">${pct(r.s.pct)}</i>`, [r.f.yld > 0 ? "殖利 " + r.f.yld.toFixed(2) + "%" : "", r.f.pe > 0 ? "本益比 " + r.f.pe.toFixed(1) : "", Number.isFinite(r.f.yoy) ? "年增 " + r.f.yoy.toFixed(0) + "%" : ""].filter(Boolean).join("・"))).join("") : `<p class="sub">沒有符合的股票，放寬一些條件試試。</p>`);
    if (animate) rise($$(".instrow", el).slice(0, 14), 20);
  }
  /* 月營收排行 */
  const RV = { g: "yu" };
  async function rvGo() { const el = $(".rvout"); if (el && !FUND.map) TWDom.html(el, `<p class="sub">讀取月營收…</p>`); await loadFund(); rvPaint(false); }
  function rvPaint(animate) {
    const card = $("#dpList .rv"), el = $(".rvout", card); if (!card) return;
    if (!FUND.map) { TWDom.html(el, `<p class="sub">月營收資料還沒讀到，稍後再試。</p>`); return; }
    const k = RV.g[0] === "y" ? "yoy" : "mom", up = RV.g[1] === "u";
    const rows = DB.list.filter(stockish).map(s => ({ s, f: FUND.map.get(s.code) })).filter(r => r.f && r.f.rev >= 1 && Number.isFinite(r.f[k]));
    rows.sort((a, b) => (up ? b.f[k] - a.f[k] : a.f[k] - b.f[k]));
    const ym = (rows[0] && rows[0].f.ym) || "", ymt = /^\d{5}$/.test(ym) ? `${+ym.slice(0, 3) + 1911}/${ym.slice(3)}` : ym;
    $(".rvn", card).textContent = ymt ? ymt + " 營收" : "";
    TWDom.html(el, rows.slice(0, 30).map(r => rowBtn(r.s, `<b class="${tone(r.f[k])}">${r.f[k] > 0 ? "+" : ""}${r.f[k].toFixed(1)}%</b>`, `營收 ${r.f.rev.toFixed(1)} 億・${k === "yoy" ? "月增 " + (Number.isFinite(r.f.mom) ? r.f.mom.toFixed(0) + "%" : "—") : "年增 " + (Number.isFinite(r.f.yoy) ? r.f.yoy.toFixed(0) + "%" : "—")}`)).join("") || `<p class="sub">沒有資料。</p>`);
    if (animate) rise($$(".instrow", el).slice(0, 14), 20);
  }
  /* 族群／概念股 */
  const GROUPS = [
    ["AI 伺服器", ["2317", "2382", "3231", "6669", "2356", "3706", "2376", "2301"]],
    ["散熱", ["3017", "3324", "2421", "6230", "3653", "8210"]],
    ["矽光子／CPO", ["3081", "3450", "6442", "4979", "3363", "3380"]],
    ["半導體", ["2330", "2303", "3711", "2454", "3034", "2379", "3443", "5269"]],
    ["記憶體", ["2408", "2337", "2344", "3006", "8299", "3260"]],
    ["PCB／載板", ["3037", "8046", "3189", "2368", "4958", "6213"]],
    ["網通", ["2345", "3596", "2332", "5388", "6285", "3704"]],
    ["重電／電網", ["1519", "1513", "1503", "1504", "1514", "1609"]],
    ["被動元件", ["2327", "2492", "2456", "6173", "3026"]],
    ["航運", ["2603", "2609", "2615", "2605", "2606", "5608"]],
    ["金融", ["2881", "2882", "2891", "2886", "2884", "2892", "5880", "2887"]],
    ["軍工／航太", ["2634", "8033", "3005", "2645"]],
    ["生技", ["6446", "4743", "1760", "4147", "6547"]],
    ["營建", ["2504", "2515", "2520", "2538", "2542", "5534"]],
    ["鋼鐵", ["2002", "2014", "2015", "2006", "2027"]],
  ];
  function gpPaint() {
    const el = $(".gpout"); if (!el) return;
    if (!DB.live || !DB.list.length) { TWDom.html(el, `<p class="sub">讀不到資料。</p>`); return; }
    const open = new Set($$(".gpg.open .gpname").map(x => x.textContent));
    const gs = GROUPS.map(([n, cs]) => { const ms = cs.map(c => DB.by.get(c)).filter(s => s && s.price > 0 && ok(s.pct)); return { n, ms, avg: ms.length ? ms.reduce((t, s) => t + s.pct, 0) / ms.length : null, up: ms.filter(s => s.chg > 0).length }; }).filter(g => g.ms.length >= 3).sort((a, b) => b.avg - a.avg);
    const mx = Math.max(1, ...gs.map(g => Math.abs(g.avg)));
    TWDom.html(el, gs.map(g => `<div class="gpg${open.has(g.n) ? " open" : ""}"><button type="button" class="gphead"><span class="gpname">${esc(g.n)}</span><span class="gpbar"><i class="${tone(g.avg)}" style="width:${Math.max(4, Math.abs(g.avg) / mx * 100).toFixed(0)}%"></i></span><b class="${tone(g.avg)}">${pct(g.avg)}</b><em>${g.up}/${g.ms.length} 漲</em></button><div class="gpmem">${g.ms.slice().sort((a, b) => b.pct - a.pct).map(s => `<button type="button" data-code="${esc(s.code)}"><span>${esc(s.name)}</span><i class="${tone(s.pct)}">${pct(s.pct)}</i></button>`).join("")}</div></div>`).join(""));
  }

  /* ---------------- 法人買賣超排行 (TWSE T86 through the Worker) ---------------- */
  const INST = { g: "a", data: null };
  function instInit(card) {
    const seg = $(".instseg", card);
    seg.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return; $$("[data-g]", seg).forEach(x => x.setAttribute("aria-pressed", String(x === b))); INST.g = b.dataset.g; segMark(seg); instPaint(true); });
    if (window.ResizeObserver) new ResizeObserver(() => segMark(seg)).observe(seg);
    card.addEventListener("click", e => { const r = e.target.closest(".instrow"); if (r) openStock(r.dataset.code, r); });
  }
  async function instLoad() {
    const el = $(".instout"); if (!el) return;
    try { INST.data = await J(`${WORKER}/tw/instrank`); } catch (e) { TWDom.html(el, `<p class="sub">法人買賣超讀不到資料（${esc(whyOf(e))}）。</p>`); return; }
    instPaint(true);
  }
  function instPaint(animate) {
    const card = $(".inst"), D = INST.data; if (!card || !D) return;
    const el = $(".instout", card), g = (D.groups || {})[INST.g] || { buy: [], sell: [] };
    $(".instday", card).textContent = String(D.day).slice(5).replace("-", "/") + "・單位：張";
    const col = (title, arr, cls) => `<div class="instcol"><h4>${title}</h4>${arr.length ? arr.map(([c, n, v]) => `<button type="button" class="instrow" data-code="${esc(c)}"><span class="nm"><b>${esc(n)}</b><em>${esc(c)}</em></span><span class="${cls}">${v > 0 ? "+" : ""}${Number(v).toLocaleString("zh-TW")}</span></button>`).join("") : `<p class="sub">沒有資料</p>`}</div>`;
    TWDom.html(el, `<div class="instcols">${col("買超", g.buy, "up")}${col("賣超", g.sell, "down")}</div>`);
    if (animate) rise($$(".instrow", el), 25);
  }

  /* ---------------- 國際行情 and 期貨籌碼 on 總覽 (through the Worker) ---------------- */
  /* the four US indices, second row of the index cards: last close (or the live quote while Wall Street trades) and the day's change */
  function usPaint(rows) {
    /* is Wall Street (and its futures) trading right now? read from how fresh each quote's own time is; a stock quote only counts together with the clock and holiday rules (it stays "fresh" a while after the close) */
    if (window.TWSet) {
      const age = sym => { const r = rows.find(x => x.symbol === sym); const t = r && r.asOfTaipei ? Date.parse(r.asOfTaipei.replace(" ", "T") + ":00+08:00") : NaN; return Number.isFinite(t) ? Date.now() - t : NaN; };
      const a = age("^GSPC"), f = age("ES=F");
      window.TWSet.setLive("us", Number.isFinite(a) ? a < 20 * 60000 && window.TWSet.usOpen() : undefined);
      window.TWSet.setLive("usf", Number.isFinite(f) ? (f < 90 * 60000 && window.TWSet.usFutOpen()) : undefined);   /* Yahoo's futures quotes run about 10 minutes late and the Worker keeps them 5 more, so only a quote that is far behind counts as closed */
    }
    IDX.filter(i => i.us).forEach(it => {
      const r = rows.find(x => x.symbol === it.us); if (!r) return;
      const p = r.changePct, y = ok(p) ? r.last / (1 + p / 100) : NaN, t = r.asOfTaipei ? r.asOfTaipei.slice(5).replace("-", "/") : "";
      Object.assign(it, { z: r.last, y, tm: "", src: "美股 UTC+8", rt: true, hist: Array.isArray(r.hist) ? r.hist : null });
    });
    paintIdx(); paintSparks();
  }
  /* the daily closes of the last month under each 國際行情 cell; the day before the last close is the dashed base line */
  /* the small time axis under a trend line: the first and last point as HH:MM (one day) or M/D (several days); Taipei time */
  const axLabels = pts => {
    const a = pts[0] && +pts[0][0], b = pts.length && +pts[pts.length - 1][0]; if (!(a > 0) || !(b > 0)) return ["", ""];
    const f = t => new Date((t + 8 * 3600) * 1000).toISOString(), day = b - a > 36 * 3600;
    return [a, b].map(t => day ? (+f(t).slice(5, 7)) + "/" + (+f(t).slice(8, 10)) : f(t).slice(11, 16));
  };
  function wdSpark(r) {
    const hp = Array.isArray(r.hist) ? r.hist.filter(x => ok(x[1])).slice(-10) : [], h = hp.map(x => x[1]);
    if (h.length < 3) return '<small class="wdnone">讀不到走勢</small>';
    const lo = Math.min(...h), hi = Math.max(...h), span = hi - lo || 1, n = h.length - 1, Y = v => (36 - (v - lo) / span * 32).toFixed(1);
    const d = h.map((v, k) => (k ? "L" : "M") + (k / n * 120).toFixed(1) + " " + Y(v)).join(""), base = Y(h[n - 1 >= 0 ? n - 1 : 0]);
    const ax = axLabels(hp);
    return `<svg class="wdsp" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><line class="spbase" x1="0" x2="120" y1="${base}" y2="${base}"/><path d="${d}" pathLength="1"/></svg><div class="spax"><span>${ax[0]}</span><span>${ax[1]}</span></div>`;
  }
  /* one 國際行情 cell laid out like the index cards: name and its own update time, big number, ▲/▼ change (percent), trend line with its time axis; framed while the quote is fresh */
  let wdStamp = "";
  function wdCell(r, dg) {
    const inv = /VIX/.test(r.name), p = r.changePct, hasP = ok(p), y = hasP ? r.last / (1 + p / 100) : NaN, d = hasP ? r.last - y : NaN, t = hasP ? tone(inv ? -p : p) : "";
    const at = r.asOfTaipei ? String(r.asOfTaipei) : "", ms = at ? Date.parse(at.replace(" ", "T").slice(0, 16) + ":00+08:00") : NaN;
    const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), stamp = wdStamp;
    const live = ok(ms) && Date.now() - ms < 20 * 60000, cls = "wdcell dcard" + (live ? " wdlive" + (t === "up" ? " wdlive-up" : t === "down" ? " wdlive-down" : "") : "");
    return `<div class="${cls}" data-s="${esc(r.symbol || r.name)}" tabindex="0" role="button" aria-expanded="false"><h3><span class="ixn">${esc(r.name)}</span><span class="ixsrc">${esc(stamp)}</span></h3><div class="big ${t}">${fmt(r.last, dg)}</div><div class="sub ixchg ${t}">${hasP ? arrow(d) + " " + fmt(Math.abs(d), dg) + " (" + pct(p) + ")" : "—"}</div>${wdSpark(r)}</div>`;
  }
  let wdDrawn = false;
  async function wdLoad() {
    const el = $("#dpOverview .wdout"); if (!el) return;
    try {
      const j = await J(`${WORKER}/tw/world`), rows = j.rows || [];
      if (!rows.length) throw 0;
      { const pt = nowTM(); IDX.filter(i => i.us).forEach(i => { i.pollAt = pt; }); }
      wdStamp = nowTM();
      usPaint(rows);
      const dg = r => (/殖利率/.test(r.name) ? 3 : r.last >= 1000 ? 0 : 2);
      TWDom.html(el, `<div class="wdgrid${wdDrawn ? "" : " wdin"}">${rows.filter(r => !/^(S&P 500|Nasdaq|道瓊|費城半導體|加權指數)$/.test(r.name) && !/^(\^(GSPC|IXIC|DJI|SOX|TWII)|ES=F)$/.test(r.symbol || "")).map(r => wdCell(r, dg(r))) .join("")}</div>`);
      wdDrawn = true; window.TWWd = rows; document.dispatchEvent(new Event("twwd:paint"));
      const t = rows.map(r => r.asOfTaipei).filter(Boolean).sort().pop(); $("#dpOverview .wdn").textContent = wdStamp + " 更新";
    } catch (e) { const why = e === 0 ? "Worker 沒有回傳美股資料" : whyOf(e); IDX.filter(i => i.us).forEach(i => Object.assign(i, { why, z: NaN, y: NaN, h: NaN, l: NaN, src: "", rt: false, hist: null })); try { paintIdx(); } catch (er) {} TWDom.html(el, `<p class="sub">讀不到資料（${why}）。</p>`); }
  }
  async function ftLoad() {
    const el = $(".ftout"); if (!el) return;
    try {
      const j = await J(`${WORKER}/tw/futchip`), who = [["f", "外資"], ["t", "投信"], ["d", "自營商"]];
      const mx = Math.max(1, ...who.map(([k]) => Math.abs((j[k] || {}).net || 0)));
      const h = (j.history || []).filter(x => Number.isFinite(x.f));
      let spark = "";
      if (h.length >= 2) {
        const v = h.map(x => x.f), lo = Math.min(...v, 0), hi = Math.max(...v, 0), sp = hi - lo || 1, Y = y => (34 - (y - lo) / sp * 30).toFixed(1);
        spark = `<div class="ftspark"><span>外資淨部位 近 ${h.length} 天</span><svg viewBox="0 0 120 38" preserveAspectRatio="none"><line x1="0" x2="120" y1="${Y(0)}" y2="${Y(0)}"/><polyline points="${v.map((y, i) => `${(i / (v.length - 1) * 120).toFixed(1)},${Y(y)}`).join(" ")}"/></svg></div>`;
      }
      TWDom.html(el, who.map(([k, l]) => { const x = j[k]; if (!x || x.net == null) return ""; return `<div class="ftrow"><span>${l}</span><span class="ftbar"><i class="${tone(x.net)}" style="width:${Math.max(3, Math.abs(x.net) / mx * 100).toFixed(0)}%"></i></span><b class="${tone(x.net)}">${x.net > 0 ? "+" : ""}${x.net.toLocaleString("zh-TW")}</b><em>多 ${(x.long || 0).toLocaleString("zh-TW")}／空 ${(x.short || 0).toLocaleString("zh-TW")}</em></div>`; }).join("") + spark + `<p class="sub ftfoot">${esc(String(j.date).slice(5).replace("-", "/"))} 收盤後，單位：口。淨口數為正代表偏多、為負代表偏空。</p>`);
    } catch (e) { TWDom.html(el, `<p class="sub">期貨籌碼讀不到資料（${esc(whyOf(e))}）。</p>`); }
  }
  let wdAt = Date.now();   /* US session: every 10 s; otherwise every 5 minutes */
  setInterval(() => { if (TWDom.hidden(document) || cur !== "dpOverview") return; const gap = window.TWSet && window.TWSet.usOpen() ? 30000 : 300000; if (Date.now() - wdAt >= gap - 500) { wdAt = Date.now(); wdLoad(); } }, 5000);
  /* cards that other files add to 股票 after the first paint (比較, 疊圖 ...) follow the sub-tab that is on, and open straight away when their sub-tab was the one a reload came back to */
  (function () {
    const $ = TWU.$, $$ = TWU.$$;
    let on = false, touched = false; document.addEventListener("pointerdown", () => { touched = true; }, true);
    const fix = () => {
      const dl = $("#dpList"); if (!dl) return;
      if (performance.now() < 9000 && !touched) { let w = ""; try { w = sessionStorage.getItem("twlst") || ""; } catch (e) {} const sel = $(".lsub [aria-selected=true]", dl); if (w && sel && sel.dataset.sub !== w && $(".lsub [data-sub=\"" + w + "\"]", dl)) { lstSub(w, true); return; } }
      const b = $(".lsub [aria-selected=true]", dl); if (!b) return; const k = b.dataset.sub; let changed = false;
      $$(":scope > .dcard[data-sub]", dl).forEach(c => { const want = c.dataset.sub !== k; if (TWDom.hidden(c) !== want) { TWDom.hide(c, want); if (!want) changed = true; } });
      if (changed) document.dispatchEvent(new CustomEvent("twdash:lstsub", { detail: k }));
    };
    const start = () => { const dl = $("#dpList"); if (!dl || on) return; on = true; new MutationObserver(fix).observe(dl, { childList: true }); fix(); };
    document.addEventListener("twdash:ready", start); new MutationObserver(() => { if (!on) start(); }).observe(document.body, { childList: true, subtree: true });
  })();
