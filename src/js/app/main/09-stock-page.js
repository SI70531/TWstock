  /* ---------------- 個股分析 ---------------- */
  const INDS = [["ma", "均線"], ["boll", "布林通道"], ["vol", "成交量"], ["kd", "KD"], ["macd", "MACD"], ["rsi", "RSI"]];
  /* more indicators (assets/twind.js, TradingView's list): [{ id, k, p: params }] in the order they were added */
  let IND2 = (store.get("twmain-ind2", []) || []).filter(x => x && window.TWInd && window.TWInd.BY[x.k]);
  const saveInd2 = () => store.set("twmain-ind2", IND2);
  /* 更多指標: pick from the list (searchable, grouped like TradingView's), or change one's settings */
  function ind2Dialog(editId) {
    if (!window.TWInd || document.querySelector(".i2-ov")) return;
    const T = window.TWInd, ov = document.createElement("div"); ov.className = "wlcf-ov i2-ov";
    const groups = ["趨勢", "動能", "波動", "量能"];
    const listHTML = q => { q = String(q || "").trim().toLowerCase(); return groups.map(g => { const items = T.LIST.filter(d => d.g === g && (!q || (d.n + " " + d.en + " " + d.k).toLowerCase().includes(q))); return items.length ? `<h4>${g}</h4><div class="i2list">${items.map(d => { const on = IND2.filter(x => x.k === d.k).length; return `<button type="button" class="i2item" data-add="${d.k}"><b>${esc(d.n)}</b><span>${esc(d.en)}${d.kind === "over" ? "・疊在 K 線上" : "・獨立窗格"}${on ? `・已加 ${on}` : ""}</span></button>`; }).join("")}</div>` : ""; }).join("") || `<p class="sub">找不到「${esc(q)}」。</p>`; };
    const formHTML = x => { const d = T.BY[x.k], p = Object.assign(T.defaults(x.k), x.p || {}); return `<h3>${esc(d.n)}</h3><p class="sub">${esc(d.en)}${d.ps.length ? "" : "・這個指標沒有可調的參數"}</p><form class="i2form">${d.ps.map(q => `<label>${esc(q.label)}<input class="in" type="number" name="${q.k}" value="${p[q.k]}" min="${q.min}" max="${q.max}" step="${q.step}" inputmode="decimal" required></label>`).join("")}<div class="wlcf-act"><button type="button" class="btn" data-a="del">移除</button><button type="button" class="btn" data-a="def">預設值</button><button type="submit" class="btn wlcf-ok">套用</button></div></form>`; };
    TWDom.html(ov, `<div class="wlcf-box i2box" role="dialog" aria-label="技術指標"></div>`);
    const box = ov.firstElementChild;
    const showList = () => { TWDom.html(box, `<h3>技術指標</h3><p class="sub">點一下加到圖上；已加的指標在圖上方，點它可以改參數。</p><input class="in i2q" type="search" placeholder="搜尋指標，例如 RSI、布林、ATR" aria-label="搜尋指標" autocomplete="off"><div class="i2all">${listHTML("")}</div><div class="wlcf-act"><button type="button" class="btn" data-a="no">關閉</button></div>`); const q = $(".i2q", box); q.addEventListener("input", () => { TWDom.html($(".i2all", box), listHTML(q.value)); }); setTimeout(() => q.focus(), 30); };
    let cur = editId ? IND2.find(x => x.id === editId) : null;
    const showForm = x => { cur = x; TWDom.html(box, formHTML(x)); const f = $(".i2form", box); f.addEventListener("submit", e => { e.preventDefault(); const d = T.BY[x.k], np = {}; d.ps.forEach(q => { const v = parseFloat(f.elements[q.k].value); np[q.k] = Number.isFinite(v) ? clamp(v, q.min, q.max) : q.def; }); x.p = np; saveInd2(); drawChart(false); close(); }); const first = f.querySelector("input"); if (first) setTimeout(() => first.focus(), 30); };
    document.body.appendChild(ov);
    TWDom.animate(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    let done = null, closing = false;
    const close = () => { if (closing) return; closing = true; done(); TWDom.animate(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).onfinish = () => TWDom.remove(ov); };
    ov.addEventListener("click", e => {
      if (e.target === ov) { close(); return; }
      const add = e.target.closest("[data-add]");
      if (add) { const x = { id: Math.random().toString(36).slice(2, 9), k: add.dataset.add, p: T.defaults(add.dataset.add) }; IND2.push(x); IND2 = IND2.slice(-12); saveInd2(); drawChart(false); if (window.twSay) window.twSay("已加入 " + T.label(x.k, x.p)); if (T.BY[x.k].ps.length) showForm(x); else close(); return; }
      const b = e.target.closest("[data-a]"); if (!b) return;
      if (b.dataset.a === "no") close();
      else if (b.dataset.a === "del" && cur) { IND2 = IND2.filter(x => x !== cur); saveInd2(); drawChart(false); close(); }
      else if (b.dataset.a === "def" && cur) { cur.p = T.defaults(cur.k); showForm(cur); }
    });
    if (cur) showForm(cur); else showList();
    done = window.twDialog(ov, close);
  }
  function buildStock() {
    TWDom.html($("#dpStock"), `
      <div class="dcard shead"><i class="sglow" aria-hidden="true"></i>

        <div class="stitle"><button type="button" class="sback" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span></span></button><h2></h2><button type="button" class="chip swl" data-swl>加入自選股</button></div>
        <p class="sflagline" hidden></p>
        <div class="spx"><span class="big">—</span><span class="schg"></span><span class="sub stime"></span></div>
        <div class="sohlc"></div>
        <div class="srange"></div>
      </div>
      <div class="scol">
      <div class="dcard schart">
        <div class="chips civs" role="group" aria-label="K 線週期"><span class="clab">週期</span>${IVS.map(([k, t]) => `<button type="button" class="chip" data-iv="${k}" aria-pressed="false">${t}</button>`).join("")}<button type="button" class="chip" data-adj aria-pressed="false" title="把除權息前的股價依參考價等比例調整，配息不會看起來像下跌">還原權息</button></div>
        <div class="chips"><span class="clab">區間</span>${[[60, "60"], [120, "120"]].map(([n, t]) => `<button type="button" class="chip" data-span="${n}"><span>${t}</span> <em class="spanu">日</em></button>`).join("")}
          <span class="clab">指標</span>${INDS.map(([k, t]) => `<button type="button" class="chip" data-ind="${k}">${t}</button>`).join("")}<span class="ind2"></span><button type="button" class="chip ind2add" data-ind2add aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>更多指標</button>
          <span class="clab">畫線</span><button type="button" class="chip" data-draw aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19L20 5"/><circle cx="4" cy="19" r="2"/><circle cx="20" cy="5" r="2"/></svg>趨勢線</button><button type="button" class="chip" data-clrline hidden>清除</button></div>
        <div class="cbox"><p class="mempty">載入中…</p></div>
        <p class="sub cread"></p>
        <div class="cfoot"><p class="sub clegend">紅漲綠跌；均線：<i class="lg ma5"></i>MA5 <i class="lg ma20"></i>MA20 <i class="lg ma60"></i>MA60</p><p class="sub chint"><span class="czoom"></span>拖曳平移・滾輪縮放・雙擊還原</p></div>
      </div>
      <div class="dcard sai">
        <div class="aihead"><div><h3>分析團隊</h3></div>
          <button type="button" class="aigo">開始分析</button></div>
        <p class="sub aimsg"></p><div class="aiout"></div>
        
        <details class="slab"><summary>研究工具（自動送出）</summary><div id="dpLab" class="on"></div></details>
      </div>
      <div class="dcard sask">
        <div class="aihead"><div><h3>提問</h3></div></div>
        <div class="askchips">${["最近為什麼漲／跌？", "現在適合進場嗎？", "法人在買還是在賣？", "最大的風險是什麼？"].map(q => `<button type="button" class="chip" data-q="${q}">${q}</button>`).join("")}</div>
        <form class="askform"><input class="askin" type="text" maxlength="200" placeholder="問這檔股票任何問題" autocomplete="off" aria-label="提問"><button type="submit" class="aigo">問</button></form>
        <div class="askout"></div>
      </div>
      <div class="dcard sx smg"><div class="aihead"><div><h3>融資融券</h3></div><span class="sub sxn"></span></div><div class="sxout"><p class="sub">載入中…</p></div></div>
      <div class="dcard sx shd"><div class="aihead"><div><h3>股權分散</h3></div><span class="sub sxn"></span></div><div class="sxout"><p class="sub">載入中…</p></div></div>
      <div class="dcard sx spe"><div class="aihead"><div><h3>本益比河流圖</h3></div><span class="sub sxn"></span></div><div class="sxout"><p class="sub">載入中…</p></div></div>
      <div class="dcard sx sfin"><div class="aihead"><div><h3>財報速覽</h3></div><span class="sub sxn"></span></div><div class="sxout"><p class="sub">載入中…</p></div></div>
      <div class="dcard sx sinst"><div class="aihead"><div><h3>三大法人買賣超</h3></div><span class="sub sxn"></span></div><div class="sxout"><p class="sub">載入中…</p></div></div>
      </div>
      <div class="sgrid" tabindex="0" aria-label="個股資料">
        <div class="dcard ssnap"><h3>技術面快照</h3><div class="snaplist"><p class="sub">載入中…</p></div></div>
        <div class="dcard sfund"><h3>基本面與籌碼</h3><div class="fundlist"><p class="sub">載入中…</p></div></div>
        <div class="dcard snews"><h3>新聞與公告</h3><div class="newslist"><p class="sub">載入中…</p></div></div>
      </div>`);
    const box = $("#dpStock");
    chartInput($(".cbox", box), box);
    $(".askform", box).addEventListener("submit", e => { e.preventDefault(); askRun($(".askin", box).value); });
    $(".askchips", box).addEventListener("click", e => { const c = e.target.closest("[data-q]"); if (c) askRun(c.dataset.q); });
    box.addEventListener("keydown", e => { const c = e.target.closest && e.target.closest(".i2chip"); if (c && e.target === c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ind2Dialog(c.dataset.ind2); } });
    box.addEventListener("hold:done", e => { if (!e.target.closest("[data-swl]")) return; const i = LISTS.findIndex(l => l.includes(CODE)); if (i >= 0) toggleWatch(CODE, i); swlPaint(); });
    box.addEventListener("click", e => {
      if (e.target.closest("#dpLab")) return;                 /* the research tools handle their own clicks */
      if (e.target.closest(".sback")) { goBack(); return; }
      if (e.target.closest("[data-swl]")) { swlClick(); return; }
      const sp = e.target.closest("[data-span]"); if (sp) { SPAN = +sp.dataset.span; KV.span = SPAN; KV.end = 0; store.set("twmain-span", SPAN); KV.morph = true; drawChart(false); return; }
      if (e.target.closest("[data-draw]")) { KV.draw = !KV.draw; drawChart(false); return; }
      const iv = e.target.closest("[data-iv]"); if (iv) { setIv(iv.dataset.iv); return; }
      if (e.target.closest("[data-adj]")) { KV.adj = !KV.adj; store.set("twmain-adj", KV.adj); KV.sig = null; drawChart(true); navSync(); return; }
      if (e.target.closest("[data-ind2add]")) { ind2Dialog(); return; }
      const i2 = e.target.closest("[data-ind2]"); if (i2) { if (e.target.closest(".i2x")) { IND2 = IND2.filter(x => x.id !== i2.dataset.ind2); saveInd2(); drawChart(false); } else ind2Dialog(i2.dataset.ind2); return; }
      if (e.target.closest("[data-clrline]")) { store.set(linesKey(), []); drawChart(false); return; }
      const ind = e.target.closest("[data-ind]"); if (ind) { IND[ind.dataset.ind] = !IND[ind.dataset.ind]; store.set("twmain-ind", IND); drawChart(true); return; }
      if (e.target.closest(".aigo")) analyze();
    });
  }
  const HEADLAST = { code: "", px: NaN };
  function paintHead() {
    const box = $("#dpStock"), s = DB.by.get(CODE); if (!$(".shead", box)) return;
    swlPaint();
    TWDom.html($(".stitle h2", box), s ? `${esc(s.name)} <span>${esc(s.code)}</span>${flagTag(s.code)}` : esc(CODE));
    const fl = FLAGS.get(CODE), fe = $(".sflagline", box);
    TWDom.hide(fe, !fl); fe.className = "sflagline" + (fl ? " " + fl.k : "");
    fe.textContent = fl ? (fl.k === "punish" ? `處置股：${fl.info}。交易受限制，下單前先確認撮合方式與是否要預收款券。` : `注意股：${fl.info}。`) : "";
    if (!s) { $(".spx .big", box).textContent = "—"; $(".schg", box).textContent = DB.list.length ? "找不到這檔上市股票" : ""; TWDom.html($(".sohlc", box), ""); return; }
    if (s.rtWait) { $(".spx .big", box).textContent = "讀取中…"; $(".spx .big", box).className = "big"; $(".schg", box).textContent = ""; $(".schg", box).className = "schg"; $(".stime", box).textContent = ""; TWDom.html($(".sohlc", box), ""); return; }
    const d = dig(s.price), t = tone(s.chg), sh = $(".shead", box);
    sh.dataset.tone = t || "flat"; sh.dataset.lim = s.pct >= 9.4 ? "up" : s.pct <= -9.4 ? "down" : ""; sh.classList.toggle("live", !!s.rt && inSession(s.day));
    if (HEADLAST.code === CODE && ok(HEADLAST.px) && s.price !== HEADLAST.px) { const g = $(".sglow", sh); g.classList.remove("hit"); void g.offsetWidth; g.classList.add("hit"); }
    HEADLAST.code = CODE; HEADLAST.px = s.price;
    $(".spx .big", box).textContent = fmt(s.price, d); $(".spx .big", box).className = "big " + t;
    $(".schg", box).textContent = `${arrow(s.chg)} ${fmt(Math.abs(s.chg), d)}（${pct(s.pct)}）`; $(".schg", box).className = "schg " + t;
    $(".stime", box).textContent = s.rt ? quoteNote(s) : DB.live ? `收盤 ${slash(DB.date)}` : "讀不到資料";
    TWDom.html($(".sohlc", box), [["開", fmt(s.open, d)], ["高", fmt(s.high, d)], ["低", fmt(s.low, d)], ["昨收", fmt(s.prev, d)], ["量（張）", fmt(s.vol)]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join(""));
    /* the empty lower left: where the price sits in today's range, the 52-week range and the ±10% limit band */
    (() => {
      const rg = $(".srange", box), rec = HIST.get(CODE), yr = rec && rec.cs ? rec.cs.slice(-250) : [], P = s.price;
      const rows = [["今日", s.low, s.high], ["52 週", yr.length > 20 ? Math.min(...yr.map(b => b[3]).filter(v => v > 0), s.low > 0 ? s.low : Infinity) : NaN, yr.length > 20 ? Math.max(...yr.map(b => b[2]), s.high > 0 ? s.high : 0) : NaN], ["漲跌停", ok(s.prev) ? Math.round(s.prev * 0.9 * 100) / 100 : NaN, ok(s.prev) ? Math.round(s.prev * 1.1 * 100) / 100 : NaN]].filter(r => ok(r[1]) && ok(r[2]) && r[2] > r[1] && ok(P));
      const html = rows.map(([k, lo, hi]) => { const f = Math.max(0, Math.min(1, (P - lo) / (hi - lo))); return `<div class="srr"><span class="srk">${k}</span><span class="srl">${fmt(lo, d)}</span><span class="srb"><i style="width:${(f * 100).toFixed(1)}%"></i><b style="left:${(f * 100).toFixed(1)}%"></b></span><span class="srl">${fmt(hi, d)}</span></div>`; }).join("");
      if (rg.dataset.h !== html) { const first = !rg.dataset.h; rg.dataset.h = html; TWDom.html(rg, html); if (first) $$(".srb i", rg).forEach((el, k) => TWDom.animate(el, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: k * 90, easing: "cubic-bezier(.215,.61,.355,1)" })); }
      rg.dataset.tone = t;
    })();
  }
  /* today's bar from the live quote is added to the history, or replaces today's bar */
  /* ---------------- the chart's period (日 週 月 and minutes) and the dividend adjustment (還原權息) ----------------
     日 is the TWSE / Yahoo daily history the page already keeps; 週 and 月 (years of them) and the minute bars come from Yahoo Taiwan
     through the Worker (1 分 is today's session; 5–60 分 are built from 5-minute bars of the last ~8 sessions).
     還原權息 scales every bar before each ex-dividend / ex-rights day by (reference price ÷ the close before it), from FinMind's list of
     ex-dividend results, so a dividend does not show as a drop; volume is left as traded. */
  const IVX = new Map();
  function ivRows(code, iv) {
    const p = { w: "w", m: "m", 1: "1m" }[iv] || "5d", k = code + ":" + p, mkt = (DB.by.get(code) || {}).mkt;
    if (!IVX.has(k)) IVX.set(k, J(`${WORKER}/tw/hist?c=${encodeURIComponent(code)}&x=${mkt === "otc" || mkt === "esb" ? "TWO" : "TW"}&p=${p}`).then(j => { if (!j.rows || !j.rows.length) throw new Error("沒有資料"); return { at: Date.now(), rows: j.rows }; }).catch(e => { IVX.delete(k); throw e; }));
    return IVX.get(k);
  }
  /* 5-minute bars (labelled by their end) into 15 / 30 / 60: each bucket is labelled by its end too, the session's last bar at 13:30 */
  function aggregate(rows, mins) {
    if (mins <= 5) return rows;
    const out = []; let cur = null;
    rows.forEach(r => {
      const t = String(r[0]), m = +t.slice(8, 10) * 60 + +t.slice(10, 12), b = Math.min(810, 540 + Math.ceil(Math.max(1, m - 540) / mins) * mins), key = t.slice(0, 8) + String(Math.floor(b / 60)).padStart(2, "0") + String(b % 60).padStart(2, "0");
      if (!cur || cur[0] !== key) { cur = [key, r[1], r[2], r[3], r[4], r[5] || 0]; out.push(cur); }
      else { cur[2] = Math.max(cur[2], r[2]); cur[3] = Math.min(cur[3], r[3]); cur[4] = r[4]; cur[5] += r[5] || 0; }
    });
    return out;
  }
  const ADJ = new Map();
  function adjEvents(code) {
    if (!ADJ.has(code)) ADJ.set(code, J(`https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockDividendResult&data_id=${encodeURIComponent(code)}&start_date=1995-01-01`)
      .then(j => (Array.isArray(j.data) ? j.data : []).map(r => ({ d: String(r.date || "").replace(/-/g, ""), f: r.before_price > 0 && r.after_price > 0 ? r.after_price / r.before_price : 1 })).filter(e => e.d && e.f > 0 && e.f < 1.0001).sort((a, b) => (a.d < b.d ? -1 : 1)))
      .catch(e => { ADJ.delete(code); throw e; }));
    return ADJ.get(code);
  }
  function adjust(bars, ev) {
    if (!ev || !ev.length) return bars;
    /* walking back from the newest bar, every ex-day passed multiplies the factor for the bars before it */
    let k = 1, j = ev.length - 1; const out = bars.slice();
    for (let i = bars.length - 1; i >= 0; i--) {
      const day = String(bars[i][0]).slice(0, 8);
      while (j >= 0 && day < ev[j].d) { k *= ev[j].f; j--; }
      if (k !== 1) { const b = bars[i]; out[i] = [b[0], b[1] * k, b[2] * k, b[3] * k, b[4] * k, b[5]]; }
    }
    return out;
  }
  const IVSTATE = { msg: "" };
  /* the bars the chart shows now; null while they are being read (the chart is drawn again when they arrive) */
  function viewBars() {
    const code = CODE; let bars;
    if (KV.iv === "d") bars = barsOf(code);
    else {
      const p = { w: "w", m: "m", 1: "1m" }[KV.iv] || "5d", hit = IVX.get(code + ":" + p);
      if (!hit || !hit.v) {
        IVSTATE.msg = "讀取中…";
        if (!hit || !hit.wait) { const pr = ivRows(code, KV.iv); pr.wait = true; pr.then(v => { pr.v = v; if (CODE === code) drawChart(true); }, e => { IVSTATE.msg = "這個週期的 K 線讀不到（" + whyOf(e) + "）。"; if (CODE === code) drawChart(false); }); }
        return null;
      }
      /* minute bars go stale: read them again after a minute while the session is open */
      if (/^\d+$/.test(KV.iv) && Date.now() - hit.v.at > 60000 && DB.live && mdOpenNow()) { const p2 = { 1: "1m" }[KV.iv] || "5d"; IVX.delete(code + ":" + p2); const pr = ivRows(code, KV.iv); pr.then(v => { pr.v = v; if (CODE === code) drawChart(false); }, () => {}); }
      bars = /^\d+$/.test(KV.iv) ? aggregate(hit.v.rows, +KV.iv) : hit.v.rows;
      /* this week's / month's bar carries on with today's live price */
      const s = DB.by.get(code), last = bars[bars.length - 1];
      if (s && s.rt && s.price > 0 && last && !/^\d+$/.test(KV.iv) && String(last[0]).slice(0, 8) === String(s.day || "")) {
        bars = bars.slice(); const b = last.slice(); b[2] = Math.max(b[2], s.price); b[3] = Math.min(b[3], s.price); b[4] = s.price; bars[bars.length - 1] = b;
      }
    }
    if (!bars) return null;
    if (KV.adj) {
      const ev = ADJ.get(code);
      if (!ev || !ev.v) {
        if (!ev || !ev.wait) { const pr = adjEvents(code); pr.wait = true; pr.then(v => { pr.v = v; if (CODE === code) drawChart(false); }, e => { pr.v = []; IVSTATE.adjErr = whyOf(e); if (CODE === code) drawChart(false); }); }
        IVSTATE.msg = "讀取除權息資料…"; return null;
      }
      bars = adjust(bars, ev.v);
    }
    IVSTATE.msg = ""; return bars;
  }
  /* the time label of a bar for the axis and the readout */
  const isMin = t => String(t).length > 8;
  const tLab = (t, full) => { t = String(t); if (isMin(t)) return (full || KV.iv !== "1" ? +t.slice(4, 6) + "/" + +t.slice(6, 8) + " " : "") + t.slice(8, 10) + ":" + t.slice(10, 12); if (KV.iv === "m") return t.slice(0, 4) + "/" + +t.slice(4, 6); if (KV.iv === "w") return (full ? t.slice(0, 4) + "/" : t.slice(2, 4) + "/") + +t.slice(4, 6) + "/" + +t.slice(6, 8); return full ? slash(t) : shortDay(t); };
  const IVSPAN = { d: 0, w: 104, m: 120, 1: 270, 5: 108, 15: 72, 30: 54, 60: 40 };
  function setIv(iv) {
    if (!IVS.some(x => x[0] === iv) || iv === KV.iv) return;
    KV.iv = iv; store.set("twmain-iv", iv); KV.span = IVSPAN[iv] || SPAN; KV.end = 0; KV.sig = null; KV.morph = false;
    drawChart(true); navSync();
  }
  function barsOf(code) {
    const rec = HIST.get(code), s = DB.by.get(code); if (!rec) return null;
    const cs = rec.cs.slice();
    if (s && s.rt && s.day && s.open > 0) {
      const bar = [s.day, s.open, s.high, s.low, s.price, s.vol], last = cs[cs.length - 1];
      if (last && last[0] === s.day) cs[cs.length - 1] = bar; else if (last && last[0] < s.day) cs.push(bar);
    }
    return cs;
  }
  let chartTok = 0;
  /* the chart's window: how many days (span) and how far back from the latest (end); dragged, zoomed with the wheel, double-click resets */
  const KV = { span: SPAN, end: 0, code: null, c: null, len: 0, drag: null, draw: false, pen: null, iv: store.get("twmain-iv", "d"), adj: !!store.get("twmain-adj", false) };
  if (!IVS.some(x => x[0] === KV.iv)) KV.iv = "d";
  const linesKey = () => "twlines:" + CODE + (KV.iv !== "d" ? ":" + KV.iv : "");
  const NSL = (tag, attrs, cls, parent) => { const e = document.createElementNS(NS, tag); for (const a in attrs) e.setAttribute(a, attrs[a]); if (cls) e.setAttribute("class", cls); parent.appendChild(e); return e; };
  /* one trend line: the drawn part solid, carried on to the right edge dashed (where the trend would be now) */
  function lineEls(c, x1, y1, x2, y2, cls) {
    const g = NSL("g", {}, "tl " + (cls || ""), c.tg);
    NSL("line", { x1, y1, x2, y2 }, "tl-s", g);
    if (Math.abs(x2 - x1) > 0.5) { const xr = c.plot.x1, yr = y2 + (y2 - y1) / (x2 - x1) * (xr - x2); if (x2 < xr) NSL("line", { x1: x2, y1: y2, x2: xr, y2: yr }, "tl-x", g); }
    [[x1, y1], [x2, y2]].forEach(([x, y]) => NSL("circle", { cx: x, cy: y, r: 3 }, "tl-p", g));
    return g;
  }
  function paintLines(c) {
    const L = store.get(linesKey(), []) || [], ix = new Map(c.all.map((b, i) => [b[0], i]));
    L.forEach(l => { const a = ix.get(l.d1), b = ix.get(l.d2); if (a == null || b == null) return; const up = l.p2 >= l.p1; lineEls(c, c.xOf(a), c.yOf(l.p1), c.xOf(b), c.yOf(l.p2), up ? "rise" : "fall"); });
    const box = $("#dpStock"), clr = $("[data-clrline]", box);
    if (clr) { TWDom.hide(clr, !L.length); clr.textContent = `清除 ${L.length} 條`; }
    $$("[data-draw]", box).forEach(b => b.setAttribute("aria-pressed", String(KV.draw)));
    $(".cbox", box).classList.toggle("drawing", KV.draw);
  }
  function drawChart(animate, quick) {
    const box = $("#dpStock"), host = $(".cbox", box), read = $(".cread", box);
    { const q0 = DB.by.get(CODE); if (q0 && q0.rtWait) return; }   /* still reading: nothing is drawn yet */
    if (KV.code !== CODE) { KV.code = CODE; KV.span = KV.iv === "d" ? SPAN : IVSPAN[KV.iv] || SPAN; KV.end = 0; }
    $$("[data-iv]", box).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.iv === KV.iv)));
    $$("[data-adj]", box).forEach(b => b.setAttribute("aria-pressed", String(KV.adj)));
    $$(".spanu", box).forEach(u => { u.textContent = KV.iv === "d" ? "日" : "根"; });
    { const w = $(".ind2", box); if (w) { const h = IND2.map(x => `<span class="chip i2chip" data-ind2="${esc(x.id)}" role="button" tabindex="0" aria-label="${esc(window.TWInd.label(x.k, x.p))}，點一下改參數"><span>${esc(window.TWInd.label(x.k, x.p))}</span><button type="button" class="i2x" aria-label="移除 ${esc(window.TWInd.label(x.k, x.p))}">×</button></span>`).join(""); if (w.innerHTML !== h) TWDom.html(w, h); } }
    const cs = viewBars();
    if (!cs) { if (IVSTATE.msg && (!KV.c || KV.c.iv !== KV.iv + KV.adj)) { TWDom.html(host, `<p class="mempty">${esc(IVSTATE.msg)}</p>`); KV.c = null; KV.sig = null; } return; }
    { const sb = $$("[data-span]", box), near = sb.reduce((m, b) => (Math.abs(+b.dataset.span - KV.span) < Math.abs(+m.dataset.span - KV.span) ? b : m), sb[0]); sb.forEach(b => b.setAttribute("aria-pressed", String(b === near))); }
    $$("[data-ind]", box).forEach(b => b.setAttribute("aria-pressed", String(!!IND[b.dataset.ind])));
    TWDom.hide($(".clegend", box), !IND.ma);
    if (!cs) return;
    KV.len = cs.length; KV.span = clamp(KV.span, Math.min(20, cs.length), cs.length); KV.end = clamp(KV.end, 0, Math.max(0, cs.length - KV.span));
    const oldC = KV.c, oldSvg = KV.morph && oldC && $("svg.kchart", host) || (KV.morph && oldC && oldC.svg) || null;
    const oldBox = oldSvg && oldSvg.getBoundingClientRect(), hostBox = host.getBoundingClientRect();
    KV.w = chartW(host);
    /* a redraw with nothing new (the same bars, range, width and settings, e.g. a live tick that changed no price) leaves the drawing alone */
    const last0 = cs[cs.length - 1], sig = [CODE, KV.iv, KV.adj ? 1 : 0, cs.length, last0 && last0.join(","), KV.span, KV.end, KV.w, JSON.stringify(IND), JSON.stringify(IND2), KV.draw ? 1 : 0, (store.get(linesKey(), []) || []).length].join("|");
    if (!animate && !KV.morph && !quick && oldC && KV.sig === sig && oldC.svg && oldC.svg.isConnected) return;
    KV.sig = sig;
    const c = chartSVG(cs, KV.span, KV.end, KV.w); KV.c = c; c.iv = KV.iv + KV.adj;
    if (!host.dataset.ro && window.ResizeObserver) {
      /* turning the phone or resizing the window (or showing a page drawn while hidden): draw again at the new width */
      host.dataset.ro = "1";
      new ResizeObserver(() => { if (KV.c && host.clientWidth && Math.abs(chartW(host) - KV.w) > 24) drawChart(false); }).observe(host);
    }
    host.replaceChildren(c.svg, ktip);
    /* a new range: the old drawing squeezes (or stretches) toward the latest day while it fades, the new one settles in from the opposite scale */
    if (KV.morph) {
      KV.morph = false;
      if (oldSvg && oldBox && oldBox.width && oldC.N !== c.N && box.classList.contains("on") && oldSvg !== c.svg) {
        const k = c.N / oldC.N, org = "93% 50%";
        oldSvg.style.cssText = `position:absolute;left:${(oldBox.left - hostBox.left + host.scrollLeft).toFixed(1)}px;top:${(oldBox.top - hostBox.top).toFixed(1)}px;width:${oldBox.width.toFixed(1)}px;height:${oldBox.height.toFixed(1)}px;pointer-events:none;transform-origin:${org}`;
        host.appendChild(oldSvg);
        TWDom.animate(oldSvg, [{ transform: "none", opacity: 1, filter: "none" }, { transform: `scaleX(${(1 / k).toFixed(3)})`, opacity: 0, filter: "blur(3px)" }], { duration: 480, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).onfinish = () => TWDom.remove(oldSvg);
        c.svg.style.transformOrigin = org;
        TWDom.animate(c.svg, [{ transform: `scaleX(${k.toFixed(3)})`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 560, easing: "cubic-bezier(.16,1,.3,1)" });
      }
    }
    paintLines(c);
    document.dispatchEvent(new Event("twdash:chart"));
    const unit = KV.iv === "d" ? "日" : "根", zl = $(".czoom", box); if (zl) zl.textContent = `${c.N} ${unit}${KV.end ? `・往前 ${KV.end} ${unit}` : ""}${KV.adj ? "・還原權息" + (IVSTATE.adjErr ? "（除權息資料讀不到，未調整）" : "") : ""}`;
    if (quick) return;
    read.textContent = c.read(c.N - 1); c.unmark(); TWDom.hide(ktip, true);
    /* the drawing is revealed from the left as one layer (cheap on a tablet), oldest day first */
    /* one reveal per opening: a second drawing right after the first (cached bars, then the fresh ones) carries on from where the reveal is instead of starting it over */
    if (box.classList.contains("on")) {
      const nowT = performance.now(), D = 750 * ((window.TWSet && window.TWSet.k()) || 1), el = nowT - (KV.animAt || 0), run = KV.animCode === CODE && el < D, fresh = KV.animCode === CODE && el < 8000;
      const reveal = () => TWDom.animate(c.svg, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 700, easing: "cubic-bezier(.3,.7,.3,1)" });
      if (run) { const an = reveal(); try { an.currentTime = el; } catch (e) {} }
      else if ((animate || !oldC) && !fresh) { KV.animCode = CODE; KV.animAt = nowT; reveal(); }
    }
    if (KV.iv === "d" && !KV.adj) paintSnap(cs); else { const d0 = barsOf(CODE); if (d0) paintSnap(d0); }
  }
  /* what the numbers say, in plain rules; the same figures are handed to the AI team */
  function facts(cs) {
    const I = calc(cs), n = cs.length, i = n - 1, last = cs[i], s = DB.by.get(CODE) || {};
    const hi = k => Math.max(...cs.slice(-k).map(c => c[2])), lo = k => Math.min(...cs.slice(-k).map(c => c[3]));
    const ret = k => (n > k ? (last[4] / cs[i - k][4] - 1) * 100 : NaN), r2 = v => (v == null || !ok(v) ? null : Math.round(v * 100) / 100);
    const cross = I.K[i] > I.D[i] && I.K[i - 3] <= I.D[i - 3] ? "golden" : I.K[i] < I.D[i] && I.K[i - 3] >= I.D[i - 3] ? "dead" : "none";
    const f = FUND.map && FUND.map.get(CODE), ch = CHIP.map && CHIP.map.get(CODE);
    return {
      date: last[0], dataKind: s.rt ? "intraday" : DB.live ? "close" : "sample", close: r2(last[4]), changePct: r2(s.pct), open: r2(last[1]), high: r2(last[2]), low: r2(last[3]), volumeLots: last[5],
      ma5: r2(I.ma5[i]), ma20: r2(I.ma20[i]), ma60: r2(I.ma60[i]), bollUpper: r2(I.bu[i]), bollLower: r2(I.bl[i]),
      K: r2(I.K[i]), D: r2(I.D[i]), kdCross3d: cross, rsi14: r2(I.rsi[i]), macdDif: r2(I.dif[i]), macdSignal: r2(I.dea[i]), macdHist: r2(I.hist[i]), macdHistPrev: r2(I.hist[i - 1]),
      volumeVs20dAvg: I.vma20[i] ? r2(last[5] / I.vma20[i]) : null, high20: r2(hi(20)), low20: r2(lo(20)), high60: n >= 60 ? r2(hi(60)) : null, low60: n >= 60 ? r2(lo(60)) : null,
      return5dPct: r2(ret(5)), return20dPct: r2(ret(20)), return60dPct: r2(ret(60)), bars: n,
      last10Closes: cs.slice(-10).map(c => r2(c[4])),
      fundamentals: f ? { pe: r2(f.pe), dividendYieldPct: r2(f.yld), pb: r2(f.pb), monthlyRevenueYi: r2(f.rev), revenueYoYPct: r2(f.yoy), revenueMonth: f.ym || null } : null,
      institutionsLots: ch ? { date: CHIP.date, foreign: Math.round(ch.f), trust: Math.round(ch.t), dealers: ok(ch.d) ? Math.round(ch.d) : null, total: Math.round(ch.a) } : null,
      market: { taiex: r2(IDX[0].z), taiexChangePct: ok(IDX[0].z) && ok(IDX[0].y) ? r2((IDX[0].z / IDX[0].y - 1) * 100) : null,
        foreignYi: MKT.inst ? r2(MKT.inst.f) : null, trustYi: MKT.inst ? r2(MKT.inst.t) : null, dealersYi: MKT.inst ? r2(MKT.inst.d) : null },
    };
  }
  function paintSnap(cs) {
    const el = $("#dpStock .snaplist"); if (!el) return;
    if (cs.length < 30) { TWDom.html(el, `<p class="sub">歷史資料不足 30 日，暫不判讀。</p>`); return; }
    const F = facts(cs), d = dig(F.close), v = x => (x == null ? "—" : fmt(x, d)), rows = [];
    const row = (k, text, t) => rows.push(`<div class="snap"><span>${k}</span><b class="${t || ""}">${text}</b></div>`);
    const above20 = F.ma20 != null && F.close >= F.ma20, above60 = F.ma60 != null && F.close >= F.ma60;
    row("趨勢", F.ma60 == null ? (above20 ? "站上月線（MA20）" : "在月線（MA20）之下") : F.ma5 > F.ma20 && F.ma20 > F.ma60 ? "多頭排列（MA5 > MA20 > MA60）" : F.ma5 < F.ma20 && F.ma20 < F.ma60 ? "空頭排列（MA5 < MA20 < MA60）" : `均線糾結，${above20 ? "站上" : "跌破"}月線、${above60 ? "站上" : "跌破"}季線`,
      F.ma60 == null ? (above20 ? "up" : "down") : F.ma5 > F.ma20 && F.ma20 > F.ma60 ? "up" : F.ma5 < F.ma20 && F.ma20 < F.ma60 ? "down" : "");
    row("KD", `K ${fmt(F.K, 1)} / D ${fmt(F.D, 1)}` + (F.kdCross3d === "golden" ? "，近 3 日黃金交叉" : F.kdCross3d === "dead" ? "，近 3 日死亡交叉" : "") + (F.K > 80 ? "，高檔區" : F.K < 20 ? "，低檔區" : ""), F.kdCross3d === "golden" ? "up" : F.kdCross3d === "dead" ? "down" : "");
    if (F.rsi14 != null) row("RSI(14)", fmt(F.rsi14, 1) + (F.rsi14 >= 70 ? "，偏熱" : F.rsi14 <= 30 ? "，偏冷" : "，中性"), "");
    row("MACD", `柱狀 ${signed(F.macdHist, 2)}，${F.macdHist > F.macdHistPrev ? "動能增強" : "動能減弱"}`, F.macdHist > 0 ? "up" : "down");
    if (F.bollUpper != null) row("布林位置", `${fmt(clamp((F.close - F.bollLower) / (F.bollUpper - F.bollLower) * 100, 0, 100), 0)}%（0 下軌，100 上軌）`, "");
    if (F.volumeVs20dAvg != null) row("量能", `今日量為 20 日均量的 ${fmt(F.volumeVs20dAvg, 2)} 倍`, "");
    const sup = [["MA20", F.ma20], ["MA60", F.ma60], ["20 日低點", F.low20], ["布林下軌", F.bollLower]].filter(x => x[1] != null && x[1] < F.close).sort((a, b) => b[1] - a[1]).slice(0, 2);
    const res = [["MA20", F.ma20], ["MA60", F.ma60], ["20 日高點", F.high20], ["60 日高點", F.high60], ["布林上軌", F.bollUpper]].filter(x => x[1] != null && x[1] > F.close).sort((a, b) => a[1] - b[1]).slice(0, 2);
    row("支撐", sup.length ? sup.map(x => `${v(x[1])}（${x[0]}）`).join("、") : "下方近期沒有明確支撐", "");
    row("壓力", res.length ? res.map(x => `${v(x[1])}（${x[0]}）`).join("、") : "已在近 60 日高點附近", "");
    row("報酬", [[5, F.return5dPct], [20, F.return20dPct], [60, F.return60dPct]].filter(([d, v]) => d < 60 || ok(v)).map(([d, v]) => `<span class="nw">${d} 日 ${pct(v)}</span>`).join("　"), "");
    TWDom.html(el, rows.join(""));
  }
  function paintFund() {
    const el = $("#dpStock .fundlist"); if (!el) return;
    if (!DB.live) { TWDom.html(el, `<p class="sub">讀不到資料。</p>`); return; }
    let f = FUND.map && FUND.map.get(CODE), ch = CHIP.map && CHIP.map.get(CODE), chDate = CHIP.date; const rows = [];
    const mk = (DB.by.get(CODE) || {}).mkt;
    if ((mk === "otc" || mk === "esb") && !f && !ch) {   /* 上櫃 / 興櫃: per stock from FinMind, drawn again when it arrives */
      const code = CODE, hit = OTCF.get(code);
      if (!hit || !hit.v) {
        if (!hit || !hit.wait) { const pr = otcFund(code); pr.wait = true; pr.then(v => { pr.v = v; if (CODE === code) paintFund(); }, () => { pr.v = {}; if (CODE === code) paintFund(); }); }
        TWDom.html(el, `<p class="sub">讀取中…</p>`); return;
      }
      f = hit.v; ch = hit.v.ch || null; chDate = ch ? ch.date : "";
      if (mk === "esb" && !ch) ch = null;
    }
    const row = (k, val, t) => rows.push(`<div class="snap"><span>${k}</span><b class="${t || ""}">${val}</b></div>`);
    const lots = x => (ok(x) ? signed(Math.round(x), 0) + " 張" : "—");
    row("本益比", f && ok(f.pe) ? fmt(f.pe, 2) : "—"); row("殖利率", f && ok(f.yld) ? fmt(f.yld, 2) + "%" : "—"); row("股價淨值比", f && ok(f.pb) ? fmt(f.pb, 2) : "—");
    row("月營收（億）" + (f && f.ym ? " " + f.ym : ""), f && ok(f.rev) ? fmt(f.rev, 1) : "—"); row("營收年增率", f && ok(f.yoy) ? pct(f.yoy) : "—", f ? tone(f.yoy) : "");
    row("外資買賣超" + (chDate ? " " + shortDay(chDate) : ""), ch ? lots(ch.f) : mk === "esb" ? "興櫃沒有" : "—", ch ? tone(ch.f) : ""); row("投信買賣超", ch ? lots(ch.t) : "—", ch ? tone(ch.t) : "");
    row("自營商買賣超", ch ? lots(ch.d) : "—", ch ? tone(ch.d) : ""); row("三大法人合計", ch ? lots(ch.a) : "—", ch ? tone(ch.a) : "");
    TWDom.html(el, rows.join(""));
  }
  const NEWS = new Map();
  const when = t => { if (!t) return ""; const d = new Date(t); return (d.getMonth() + 1) + "/" + d.getDate(); };
  const newsHTML = (news, ann) =>
    (ann && ann.length ? ann.map(a => `<div class="nrow"><span class="ntag">公告</span><span class="ntext">${esc(a.t)}</span><i>${esc(shortRoc(a.d))}</i></div>`).join("") : "") +
    (news && news.length ? news.map(x => `<a class="nrow" href="${esc(x.u)}" target="_blank" rel="noopener"><span class="ntext">${esc(x.t)}</span><i>${esc(x.src)} ${when(x.at)}</i></a>`).join("") : "");
  const shortRoc = d => { const s = ymd(d); return s ? shortDay(s) : String(d || ""); };
  async function loadNews(code) {
    const el = $("#dpStock .newslist"), s = DB.by.get(code); if (!el) return;
    if (NEWS.has(code)) { TWDom.html(el, NEWS.get(code)); return; }
    TWDom.html(el, `<p class="sub">載入中…</p>`);
    try {
      const j = await J(`${WORKER}/tw/news?c=${encodeURIComponent(code)}&n=${encodeURIComponent(s ? s.name : "")}`);
      const real = newsHTML(j.news, j.ann), html = real || `<p class="sub">近一個月沒有找到相關新聞或公告。</p>`;
      if (real) NEWS.set(code, html);          /* an empty answer is not kept, so opening the stock again asks again */
      if (code === CODE) TWDom.html(el, html);
    } catch (e) { if (code === CODE) TWDom.html(el, `<p class="sub">新聞需要部署新版 Worker 後才會出現。</p>`); }
  }
  async function setStock(code, animate) {
    CODE = code; store.set("twmain-code", CODE);
    document.dispatchEvent(new CustomEvent("twdash:stock", { detail: code }));
    const box = $("#dpStock"), tok = ++chartTok;
    const qs = DB.by.get(code); if (qs && DB.live) qs.rtWait = true;
    paintHead();
    KV.c = null; KV.sig = null; TWDom.html($(".cbox", box), `<p class="mempty">讀取中…</p>`); $(".cread", box).textContent = "";
    try { store.set("twrecent", [code, ...(store.get("twrecent", []) || []).filter(c => c !== code)].slice(0, 8)); } catch (e) {}
    TWDom.html($(".snaplist", box), `<p class="sub">讀取中…</p>`);
    paintAI(); askRestore(code);
    if (!DB.list.length) return;
    if (!DB.by.get(code)) { TWDom.html($(".cbox", box), `<p class="mempty">找不到這檔上市股票，請按右上角的搜尋（Ctrl K）換一檔。</p>`); TWDom.html($(".snaplist", box), ""); return; }
    rtPoll();
    TWDom.html($(".fundlist", box), `<p class="sub">讀取中…</p>`);   /* drawn once, when the fundamentals and the chip figures are both in */
    Promise.all([loadFund(), loadChip()]).then(() => { if (tok === chartTok) paintFund(); });
    loadNews(code); stockExtras(code, tok);
    /* nothing is drawn until everything is in: the quote and every month of bars (the head shows 讀取中… meanwhile) */
    const got = (async () => { const c = await loadHist(code); const r = HIST.get(code); if (r && r.done) await r.done; return c; })();
    const [cs] = await Promise.all([got, quoteWait(code)]);
    if (tok !== chartTok) return;                 /* a newer opening owns the waiting state */
    if (qs) qs.rtWait = false;
    paintHead();
    if (!cs) { TWDom.html($(".cbox", box), `<p class="mempty">這檔的歷史資料讀不到，請稍後再試。</p>`); TWDom.html($(".snaplist", box), `<p class="sub">沒有歷史資料。</p>`); return; }
    drawChart(animate !== false);
  }
  /* opening a stock from a row or a card: the header grows out of the thing that was tapped */
  /* browser back / forward: every tab and every stock opened is a history entry (#/dpList, #stock/2454).
     The slash matters: "#dpList" is also a panel id, so the browser would scroll the page to it after loading */
  let navLock = false;
  /* pages with sub-tabs: the address says which one is open ("#/dpList/rk"); the ordinary one is left out */
  const SUBS = {
    dpList: { def: "ls", get: () => LST, set: k => lstSub(k, false) },
    dpPre: { def: "", get: () => ANA, set: k => anaSub(k, false) },
  };
  const PENDING = {};   /* a page whose switch is not built yet takes its sub-tab when it is */
  /* a stock's address carries its open section and the chart's period: #stock/2330/fin?iv=w&adj=1 */
  const stockQuery = () => { const q = []; if (KV.iv !== "d") q.push("iv=" + KV.iv); if (KV.adj) q.push("adj=1"); const x = window.TWUrl ? window.TWUrl.get("dpStock") : ""; if (x) q.push(x); return q.length ? "?" + q.join("&") : ""; };
  const navHash = () => {
    if (cur === "dpStock") { const s0 = SUBS.dpStock, k = s0 && s0.get(); return "#stock/" + CODE + (k && k !== s0.def ? "/" + k : "") + stockQuery(); }
    const s = SUBS[cur], k = s && s.get(), q = window.TWUrl ? window.TWUrl.get(cur) : "";
    return "#/" + (cur || "dpOverview") + (k && k !== s.def ? "/" + k : "") + (q ? "?" + q : "");
  };
  function navSync() {
    if (navLock || !cur || !history.state || !history.state.tw) return;
    const h = navHash(); if (location.hash !== h) try { history.replaceState({ tw: 1, p: cur, code: CODE }, "", h); } catch (e) {}
  }
  function subRoute(tab, def, get, set) {
    SUBS[tab] = { def, get, set };
    if (PENDING[tab]) { const k = PENDING[tab]; delete PENDING[tab]; set(k); navSync(); }
  }
  function navPush() {
    if (navLock || !cur) return;
    const h = navHash(); if (location.hash === h) return;
    try { history[history.state && history.state.tw ? "pushState" : "replaceState"]({ tw: 1, p: cur, code: CODE }, "", h); } catch (e) {}
  }
  function navGo(h) {
    h = String(h || "").replace(/^#\/dp/, "#dp");   /* older bookmarks have no slash */
    const part = /^#(dp\w+)(?:\/([a-z]+))?(?:\?(.*))?$/.exec(h);
    const m = /^#stock\/([0-9A-Z]{4,6})(?:\/([a-z]+))?(?:\?(.*))?$/.exec(h || ""), p = m ? "dpStock" : (part ? "#" + part[1] : h || "").slice(1).replace(/^dpWatch$/, "dpList").replace(/^dpMid$/, "dpPre"), k = part && part[2];
    if (m) {   /* the chart's period and adjustment from the address */
      const q = new URLSearchParams(m[3] || ""), iv = q.get("iv") || "d", adj = q.get("adj") === "1";
      if (IVS.some(x => x[0] === iv) && iv !== KV.iv) { KV.iv = iv; store.set("twmain-iv", iv); KV.span = IVSPAN[iv] || SPAN; KV.end = 0; KV.sig = null; }
      if (adj !== KV.adj) { KV.adj = adj; store.set("twmain-adj", adj); KV.sig = null; }
    }
    if (h === "#dpMid") anaSub("md", false);
    navLock = true;
    try {
      if (m) { if (CODE !== m[1] || !HIST.get(m[1])) setStock(m[1], true); else drawChart(false); open("dpStock", true); const S0 = SUBS.dpStock; if (S0) S0.set(m[2] || S0.def); else if (m[2]) PENDING.dpStock = m[2]; }
      else if (tabs.some(t => t.dataset.p === p)) { open(p, true); if (SUBS[p]) { if (k || SUBS[p].def) SUBS[p].set(k || SUBS[p].def); } else if (k) PENDING[p] = k; }
      else open("dpOverview", true);
    } finally { navLock = false; }
    if (window.TWUrl) window.TWUrl.apply(m ? "dpStock" : part ? part[1] : "", m ? m[3] : part && part[3]);
  }
  addEventListener("popstate", () => { const bk = BACK; navGo(location.hash); if (bk && cur === bk.tab) backTo(bk); });
  /* where a stock was opened from: the 返回 button (and the browser's back) returns there, at the same scroll position */
  let BACK = null;
  function showBack() {
    const b = $("#dpStock .sback"); if (!b) return;
    TWDom.hide(b, !BACK);
    if (BACK) { const t = tabs.find(x => x.dataset.p === BACK.tab); const name = t ? t.textContent.trim() : ""; $("span", b).textContent = "返回" + name; b.setAttribute("aria-label", "返回" + name); }
  }
  function backTo(bk) {
    requestAnimationFrame(() => {
      scrollTo({ top: bk.y, behavior: "instant" in window ? "instant" : "auto" });
      const row = document.querySelector(`#${bk.tab} [data-code="${CSS.escape(bk.code)}"], #${bk.tab} [data-pick="${CSS.escape(bk.code)}"]`);
      if (row && row.animate) TWDom.animate(row, [{ boxShadow: "inset 0 0 0 2px var(--color-accent)" }, { boxShadow: "inset 0 0 0 2px transparent" }], { duration: 1400, easing: "ease-out" });
      /* the way back: the row grows out of where the stock header was (the opening animation in reverse) */
      if (row && row.animate && bk.hb) { const r = row.getBoundingClientRect(); if (r.width > 0) TWDom.animate(row, [{ transformOrigin: "0 0", transform: `translate(${bk.hb.left - r.left}px,${bk.hb.top - r.top}px) scale(${bk.hb.width / r.width},${Math.min(3, bk.hb.height / r.height)})`, opacity: .4 }, { transformOrigin: "0 0", transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.3,.7,.2,1)" }); }
    });
  }
  function goBack() { const bk = BACK; if (!bk) return; const hd = $("#dpStock .shead"); if (hd) bk.hb = hd.getBoundingClientRect(); open(bk.tab, true); backTo(bk); }
  function openStock(code, from) {
    const a = from && from.getBoundingClientRect();
    if (cur && cur !== "dpStock") BACK = { tab: cur, y: scrollY, code };
    navLock = true; open("dpStock", true, true); navLock = false;
    setStock(code, true); navPush(); showBack();
    const head = $("#dpStock .shead");
    scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    if (a && head) {
      const b = head.getBoundingClientRect();
      TWDom.animate(head, [{ transformOrigin: "0 0", transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})`, opacity: .5 }, { transformOrigin: "0 0", transform: "none", opacity: 1 }],
        { duration: 420, easing: "cubic-bezier(.3,.7,.2,1)" });
      rise(Array.from($("#dpStock").children).slice(1), 80, 180);
    }
  }



  /* the watchlist and the held codes (codes only, never shares or costs) go to the Worker, which watches them during trading hours */
  let alertTimer = 0;
  let lineFullP = null;   /* whether this account gets the trading-hours alerts (asked once per page) */
  const lineFull = () => lineFullP || (lineFullP = TWDom.fetch(WORKER + "/tw/line", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(r => r.json()).then(j => !!j.full).catch(() => false));
  function alertSync() {
    clearTimeout(alertTimer);
    alertTimer = setTimeout(async () => {
      const el = $("#dpPre .pmalert");
      const hold = (store.get("twlab-hold", []) || []).map(h => h.code);
      let state = { ok: false };
      try {
        const opt = store.get("twalert-opt", {}) || {};
        const r = await TWDom.fetch(WORKER + "/tw/alerts/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ d: DEVICE, watch: WATCH, hold, opt }) });
        const j = await r.json().catch(() => ({}));
        /* a Worker from before the switches answers without "opt": they are not applied yet */
        state = j.ok ? { ok: true, old: j.opt === undefined } : j.owner === false ? { ok: false, owner: false } : { ok: false };
        if (el) el.textContent = j.ok ? (await lineFull() ? `盤中警示：監控大盤、台指期與 ${j.n} 檔股票，有大漲跌或重大消息會傳 LINE。` : "")
          : j.owner === false ? "盤中警示只監控擁有者裝置的股票。" : "盤中警示：同步失敗。";
      } catch (e) { if (el) el.textContent = "盤中警示：同步失敗。"; }
      document.dispatchEvent(new CustomEvent("twdash:alertsync", { detail: state }));
    }, 1500);
  }
  document.addEventListener("twlab:hold", alertSync);
  document.addEventListener("twalert:change", alertSync);



  /* the distribution's buckets (% change); also a filter for the stock list */
  const DIST = [["跌停", p => p <= -9.4, "down"], ["-9~-6", p => p > -9.4 && p <= -6, "down"], ["-6~-3", p => p > -6 && p <= -3, "down"], ["-3~0", p => p > -3 && p < 0, "down"], ["平", p => p === 0, ""],
      ["0~3", p => p > 0 && p < 3, "up"], ["3~6", p => p >= 3 && p < 6, "up"], ["6~9", p => p >= 6 && p < 9.4, "up"], ["漲停", p => p >= 9.4, "up"]];
