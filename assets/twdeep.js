/* TWstock 個股分析 → 深度資料: one card under the chart with its own tabs (each has its own address, #stock/2330/fin):
     盤中   five-level bid / ask (TWSE, every 2 seconds in the session), the trades and 內外盤 recorded from when the page opened,
            and today's volume at each price (from 1-minute bars)
     財報   five years of quarterly statements (FinMind): income statement, balance sheet, cash flow, and the trends:
            EPS, margins, ROE / ROA, 本業 vs 業外, free cash flow, monthly revenue
     籌碼   60 days of margin and short balances, securities-lending short sales, foreign holding and institutional flows,
            and the weekly 集保 big-holder trend (kept week by week on the `daily` branch from when it started)
     董監   directors' holdings and pledges, insiders' transfer filings, treasury shares from the balance sheet
     權證   every warrant on the stock (TWSE / TPEx warrant basics, the `daily` branch), filtered and sorted
     ETF    (ETFs) size, fees, the index, premium / discount, top holdings, industry weights, returns and distributions
   Nothing is made up: what a source does not give is shown as 讀不到 or 沒有資料, with the date each figure is from. */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  let A = null;
  const ok = v => v != null && Number.isFinite(v);
  const RAW = "https://raw.githubusercontent.com/SI70531/TWstock/daily/";
  const isEtf = c => /^00/.test(String(c));
  const mktOf = c => ((A.DB.by.get(c) || {}).mkt) || "tse";
  const taipeiNow = () => new Date(Date.now() + 8 * 3600e3);
  const openNow = () => { const t = taipeiNow(), m = t.getUTCHours() * 60 + t.getUTCMinutes(), wd = t.getUTCDay(); return wd >= 1 && wd <= 5 && m >= 8 * 60 + 30 && m <= 13 * 60 + 35; };
  const yi = v => (ok(v) ? (v / 1e8).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "—");
  const n0 = v => (ok(v) ? Math.round(v).toLocaleString("en-US") : "—");
  const p1 = v => (ok(v) ? v.toFixed(1) + "%" : "—");
  const fmFrom = days => new Date(Date.now() + 8 * 3600e3 - days * 864e5).toISOString().slice(0, 10);
  const FMC = new Map();
  const fm = (ds, code, days) => {
    const k = ds + ":" + code + ":" + days;
    if (!FMC.has(k)) FMC.set(k, A.J(`https://api.finmindtrade.com/api/v4/data?dataset=${ds}&data_id=${encodeURIComponent(code)}&start_date=${fmFrom(days)}`).then(j => { if (j.status && j.status !== 200) throw new Error(j.msg || "FinMind"); return Array.isArray(j.data) ? j.data : []; }).catch(e => { FMC.delete(k); throw e; }));
    return FMC.get(k);
  };
  const MEMO = new Map();
  const memo = (k, f) => { if (MEMO.size > 300) MEMO.clear(); if (!MEMO.has(k)) MEMO.set(k, f().catch(e => { MEMO.delete(k); throw e; })); return MEMO.get(k); };
  const raw = p => memo("raw:" + p, () => fetch(RAW + p, { cache: "no-cache" }).then(r => { if (r.status === 404) return null; if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }));
  const miss = (m, e) => `<p class="sub">${A.esc(m)}${e ? "（" + A.esc(A.whyOf(e)) + "）" : ""}</p>`;
  const quarter = d => { const m = +String(d).slice(5, 7); return String(d).slice(2, 4) + "Q" + Math.ceil(m / 3); };

  /* ---------------- a small chart: bars and lines over shared x labels ---------------- */
  /* series: [{ n: name, v: [..], type: "bar" | "line", c: 1-8, axis: "r" for a second scale, unit }] */
  function mini(labels, series, o = {}) {
    const W = o.w || 640, H = o.h || 190, L = 10, R = series.some(s => s.axis === "r") ? 46 : 12, T = 22, B = 22, n = labels.length;
    if (!n) return "";
    const step = (W - L - R) / n, cx = i => L + step * (i + 0.5);
    const scale = list => { const v = list.flatMap(s => s.v).filter(ok); if (!v.length) return null; let lo = Math.min(...v), hi = Math.max(...v); if (list.some(s => s.type === "bar")) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); } if (lo === hi) { lo -= 1; hi += 1; } const pad = (hi - lo) * 0.08; return { lo: lo - (lo < 0 || !list.some(s => s.type === "bar") ? pad : 0), hi: hi + pad }; };
    const left = scale(series.filter(s => s.axis !== "r")), right = scale(series.filter(s => s.axis === "r"));
    const Y = (sc, v) => T + (H - T - B) * (1 - (v - sc.lo) / (sc.hi - sc.lo));
    let g = "";
    if (left) { [left.hi, (left.hi + left.lo) / 2, left.lo].forEach(v => { const y = Y(left, v); g += `<line class="gridl" x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }); if (left.lo < 0 && left.hi > 0) g += `<line class="fin-ax" x1="${L}" x2="${W - R}" y1="${Y(left, 0).toFixed(1)}" y2="${Y(left, 0).toFixed(1)}"/>`; }
    const bars = series.filter(s => s.type === "bar"), bw = step * 0.7 / Math.max(1, bars.length);
    bars.forEach((s, k) => { const sc = s.axis === "r" ? right : left; if (!sc) return; s.v.forEach((v, i) => { if (!ok(v)) return; const y0 = Y(sc, Math.max(sc.lo, Math.min(sc.hi, 0))), y = Y(sc, v), x = cx(i) - step * 0.35 + k * bw; g += `<rect class="mb c${s.c || 1}${s.tone ? (v >= 0 ? " up" : " dn") : ""}" x="${x.toFixed(1)}" y="${Math.min(y, y0).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${Math.max(1, Math.abs(y - y0)).toFixed(1)}"><title>${A.esc(labels[i])} ${A.esc(s.n)}：${fmtV(v, s)}</title></rect>`; }); });
    series.filter(s => s.type !== "bar").forEach(s => { const sc = s.axis === "r" ? right : left; if (!sc) return; let d = ""; s.v.forEach((v, i) => { if (!ok(v)) return; d += (d && ok(s.v[i - 1]) ? "L" : "M") + cx(i).toFixed(1) + " " + Y(sc, v).toFixed(1); }); g += `<path class="ml c${s.c || 2}${s.dash ? " dash" : ""}" d="${d}"/>`; s.v.forEach((v, i) => { if (ok(v) && (n <= 24 || i === n - 1)) g += `<circle class="md c${s.c || 2}" cx="${cx(i).toFixed(1)}" cy="${Y(sc, v).toFixed(1)}" r="${i === n - 1 ? 3 : 2}"><title>${A.esc(labels[i])} ${A.esc(s.n)}：${fmtV(v, s)}</title></circle>`; }); });
    const lab = (sc, v, x, anchor) => `<text class="mt" x="${x}" y="${(Y(sc, v) + (v === sc.lo ? -4 : 4)).toFixed(1)}" text-anchor="${anchor}">${fmtAxis(v, sc)}</text>`;
    if (left) g += lab(left, left.hi, W - R - 2, "end") + lab(left, left.lo, W - R - 2, "end");
    if (right) g += lab(right, right.hi, W - 2, "end") + lab(right, right.lo, W - 2, "end");
    const every = Math.max(1, Math.ceil(n / (W / 64)));
    labels.forEach((t, i) => { if ((n - 1 - i) % every === 0) g += `<text class="mx" x="${cx(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${A.esc(t)}</text>`; });
    const leg = `<div class="mleg">${series.map(s => `<span><i class="${s.tone ? "tone" : "c" + (s.c || 1)}${s.type === "bar" ? " sq" : ""}"></i>${A.esc(s.n)}${s.unit ? "（" + A.esc(s.unit) + "）" : ""}</span>`).join("")}</div>`;
    return `<figure class="mini">${o.title ? `<figcaption>${A.esc(o.title)}</figcaption>` : ""}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${A.esc(o.title || "")}">${g}</svg>${leg}</figure>`;
  }
  const fmtV = (v, s) => (s.unit === "%" ? v.toFixed(2) + "%" : Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(2)) + (s.unit && s.unit !== "%" ? " " + s.unit : "");
  const fmtAxis = (v, sc) => { const span = sc.hi - sc.lo; return Math.abs(v) >= 1e4 ? Math.round(v).toLocaleString("en-US") : span < 5 ? v.toFixed(2) : span < 50 ? v.toFixed(1) : Math.round(v).toLocaleString("en-US"); };
  const table = (head, rows, cls) => `<div class="dtwrap"><table class="dtbl ${cls || ""}"><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;

  /* ---------------- the card ---------------- */
  const TABS = [["pan", "盤中"], ["fin", "財報"], ["chip", "籌碼"], ["gov", "董監與內部人"], ["war", "權證"], ["etf", "ETF"]];
  let TAB = "pan", CUR = "", TOK = 0;
  const tabsFor = c => (isEtf(c) ? ["etf", "pan", "chip", "war"] : ["pan", "fin", "chip", "gov", "war"]);
  function mount() {
    const box = $("#dpStock"), chart = box && $(".schart", box);
    if (!chart || $(".sdeep", box)) return !!(box && $(".sdeep", box));
    chart.insertAdjacentHTML("afterend", `<section class="dcard sdeep" aria-label="深度資料"><div class="aihead"><div><h3>深度資料</h3></div><span class="sub sdn"></span></div>
      <div class="hmseg dseg" role="tablist" aria-label="深度資料分頁">${TABS.map(([k, t]) => `<button type="button" role="tab" data-dt="${k}" aria-selected="false" aria-pressed="false">${t}</button>`).join("")}<i></i></div>
      <div class="dout" role="tabpanel"></div></section>`);
    const card = $(".sdeep", box), seg = $(".dseg", card);
    seg.addEventListener("click", e => { const b = e.target.closest("[data-dt]"); if (b) { show(b.dataset.dt, true); A.navSync(); } });
    seg.addEventListener("keydown", e => {
      if (!/^Arrow(Left|Right)$/.test(e.key)) return;
      const vis = $$("[data-dt]:not([hidden])", seg), i = vis.indexOf(document.activeElement); if (i < 0) return;
      const nb = vis[(i + (e.key === "ArrowRight" ? 1 : -1) + vis.length) % vis.length]; nb.focus(); nb.click(); e.preventDefault();
    });
    card.addEventListener("click", onClick); card.addEventListener("change", onChange); card.addEventListener("input", onInput);
    if (window.ResizeObserver) new ResizeObserver(() => A.segMark && A.segMark(seg)).observe(seg);
    return true;
  }
  function show(k, animate) {
    if (!mount()) { TAB = k; return; }
    const c = A.code(), allowed = tabsFor(c);
    if (!allowed.includes(k)) k = allowed.includes(TAB) ? TAB : allowed[0];
    TAB = k;
    const card = $("#dpStock .sdeep"), seg = $(".dseg", card);
    $$("[data-dt]", seg).forEach(b => { b.hidden = !allowed.includes(b.dataset.dt); b.setAttribute("aria-selected", String(b.dataset.dt === k)); b.setAttribute("aria-pressed", String(b.dataset.dt === k)); b.tabIndex = b.dataset.dt === k ? 0 : -1; });
    if (A.segMark) A.segMark(seg);
    render(animate);
  }
  function render(animate) {
    const c = A.code(), card = $("#dpStock .sdeep"); if (!card || !c) return;
    if (CUR !== c) { CUR = c; stopPan(); }
    const tok = ++TOK, out = $(".dout", card), put = (html, note) => { if (tok !== TOK || A.code() !== c) return false; out.innerHTML = html; $(".sdn", card).textContent = note || ""; if (animate) A.rise(Array.from(out.children), 50); animate = false; return true; };
    put(miss("讀取中…"));
    ({ pan: pPan, fin: pFin, chip: pChip, gov: pGov, war: pWar, etf: pEtf }[TAB] || pPan)(c, put, tok);
  }
  /* per-tab state the clicks change */
  const ST = { finView: "trend", finYear: false, warCp: "all", warSort: "value", warQ: "", warDays: 0 };
  function onClick(e) {
    const s = e.target.closest("[data-fv]"); if (s) { ST.finView = s.dataset.fv; render(false); return; }
    const y = e.target.closest("[data-fy]"); if (y) { ST.finYear = y.dataset.fy === "y"; render(false); return; }
    const w = e.target.closest("[data-wcp]"); if (w) { ST.warCp = w.dataset.wcp; render(false); return; }
    const o = e.target.closest("[data-open]"); if (o) { A.openStock(o.dataset.open); return; }
    const pr = e.target.closest("[data-pan-reset]"); if (pr) { const k = tickKey(A.code()); try { sessionStorage.removeItem(k); } catch (er) {} TK.code = ""; render(false); }
  }
  function onChange(e) { const t = e.target; if (t.name === "wsort") { ST.warSort = t.value; render(false); } if (t.name === "wdays") { ST.warDays = +t.value || 0; render(false); } }
  let inT = 0;
  function onInput(e) { if (e.target.name === "wq") { ST.warQ = e.target.value; clearTimeout(inT); inT = setTimeout(() => { const pos = e.target.selectionStart; render(false); const n = $('#dpStock .sdeep [name="wq"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) {} } }, 250); } }

  /* ================= 盤中: 五檔, trades, 內外盤, volume by price ================= */
  const TK = { code: "", day: "", rows: [], inner: 0, outer: 0, mid: 0, from: "", last: null };
  const tickKey = c => "twtick:" + c;
  function tickLoad(c, day) {
    if (TK.code === c && TK.day === day) return;
    let o = null; try { o = JSON.parse(sessionStorage.getItem(tickKey(c)) || "null"); } catch (e) {}
    Object.assign(TK, o && o.day === day ? o : { rows: [], inner: 0, outer: 0, mid: 0, from: "", last: null }, { code: c, day });
  }
  const tickSave = () => { try { sessionStorage.setItem(tickKey(TK.code), JSON.stringify({ day: TK.day, rows: TK.rows.slice(0, 400), inner: TK.inner, outer: TK.outer, mid: TK.mid, from: TK.from, last: TK.last })); } catch (e) {} };
  /* a new snapshot: the volume that traded since the last one is one trade; at or above the ask it is 外盤 (buyers paid up), at or below the bid 內盤 */
  function tickAdd(b) {
    const prev = TK.last, v = b.v, z = b.z;
    if (prev && ok(v) && ok(prev.v) && v > prev.v && ok(z)) {
      const q = v - prev.v, a1 = prev.a && prev.a[0] ? prev.a[0][0] : null, b1 = prev.b && prev.b[0] ? prev.b[0][0] : null;
      const side = ok(a1) && z >= a1 ? "o" : ok(b1) && z <= b1 ? "i" : "m";
      if (side === "o") TK.outer += q; else if (side === "i") TK.inner += q; else TK.mid += q;
      TK.rows.unshift([b.tm || "", z, q, side]); TK.rows.length = Math.min(TK.rows.length, 400);
    }
    if (!TK.from && ok(v) && openNow()) TK.from = b.tm || "";
    TK.last = { v, a: b.a, b: b.b }; tickSave();
  }
  let panTimer = 0;
  function stopPan() { clearTimeout(panTimer); panTimer = 0; }
  async function pPan(c, put, tok) {
    stopPan();
    const day = taipeiNow().toISOString().slice(0, 10).replace(/-/g, "");
    tickLoad(c, day);
    let b = null, err = null;
    try { b = await A.J(`${A.worker}/tw/book?c=${encodeURIComponent(c)}`); } catch (e) { err = e; }
    if (tok !== TOK) return;
    if (b && b.d === day && openNow()) tickAdd(b);
    const [pv] = await Promise.allSettled([memo("pv:" + c + ":" + Math.floor(Date.now() / 60000), () => A.J(`${A.worker}/tw/hist?c=${encodeURIComponent(c)}&x=${mktOf(c) === "tse" ? "TW" : "TWO"}&p=1m`))]);
    if (tok !== TOK) return;
    put(panHTML(c, b, err, pv.status === "fulfilled" ? pv.value : null), b ? `${b.d ? A.esc(b.d.slice(4, 6) + "/" + b.d.slice(6)) : ""} ${A.esc(b.tm || "")} 證交所` : "");
    /* again in 2 seconds while the session is open, this tab is showing and the page is in view */
    if (openNow() && !document.hidden && A.tabNow() === "dpStock" && TAB === "pan") panTimer = setTimeout(() => { if (TAB === "pan" && A.code() === c) { const t2 = ++TOK; pPan(c, (h, n) => { if (t2 !== TOK) return false; const out = $("#dpStock .sdeep .dout"); if (out) { const y = out.scrollTop; out.innerHTML = h; out.scrollTop = y; } const sd = $("#dpStock .sdeep .sdn"); if (sd) sd.textContent = n || ""; return true; }, t2); } }, 2000);
  }
  function panHTML(c, b, err, pv) {
    const dg = b && ok(b.z) ? A.dig(b.z) : 2, F = v => (ok(v) ? A.fmt(v, dg) : "—"), y = b && b.y;
    const tcls = v => (ok(v) && ok(y) ? A.tone(v - y) : "");
    let book;
    if (!b) book = miss("五檔讀不到", err);
    else {
      const mx = Math.max(1, ...b.a.map(x => x[1]), ...b.b.map(x => x[1])), rows = [];
      for (let i = 0; i < 5; i++) {
        const bb = b.b[i], aa = b.a[i];
        rows.push(`<div class="bkrow"><span class="bkq bid"><i style="width:${bb ? (bb[1] / mx * 100).toFixed(0) : 0}%"></i><b>${bb ? n0(bb[1]) : ""}</b></span><span class="bkp ${bb ? tcls(bb[0]) : ""}">${bb ? F(bb[0]) : "—"}</span><span class="bkp ${aa ? tcls(aa[0]) : ""}">${aa ? F(aa[0]) : "—"}</span><span class="bkq ask"><i style="width:${aa ? (aa[1] / mx * 100).toFixed(0) : 0}%"></i><b>${aa ? n0(aa[1]) : ""}</b></span></div>`);
      }
      const sb = b.b.reduce((t, x) => t + x[1], 0), sa = b.a.reduce((t, x) => t + x[1], 0);
      book = `<div class="bk"><div class="bkrow bkh"><span>委買量</span><span>買價</span><span>賣價</span><span>委賣量</span></div>${rows.join("")}<div class="bkrow bksum"><span>${n0(sb)}</span><span>五檔合計（張）</span><span>${n0(sa)}</span></div></div>
        <div class="bkinfo"><span>成交 <b class="${tcls(b.z)}">${F(b.z)}</b></span><span>單量 <b>${n0(b.tv)}</b> 張</span><span>總量 <b>${n0(b.v)}</b> 張</span><span>漲停 <b class="up">${F(b.u)}</b></span><span>跌停 <b class="down">${F(b.w)}</b></span><span>昨收 <b>${F(b.y)}</b></span></div>`;
    }
    const tot = TK.inner + TK.outer + TK.mid, io = tot ? `<div class="iobar" role="img" aria-label="內盤 ${(TK.inner / tot * 100).toFixed(0)}%，外盤 ${(TK.outer / tot * 100).toFixed(0)}%"><i class="in" style="width:${(TK.inner / tot * 100).toFixed(1)}%"></i><i class="mid" style="width:${(TK.mid / tot * 100).toFixed(1)}%"></i><i class="out" style="width:${(TK.outer / tot * 100).toFixed(1)}%"></i></div>
      <div class="iolab"><span class="down">內盤 ${n0(TK.inner)} 張（${(TK.inner / tot * 100).toFixed(1)}%）</span><span>${TK.mid ? "介於買賣價之間 " + n0(TK.mid) + " 張" : ""}</span><span class="up">外盤 ${n0(TK.outer)} 張（${(TK.outer / tot * 100).toFixed(1)}%）</span></div>` : "";
    const ticks = TK.rows.length ? table(["時間", "成交價", "單量（張）", "內外盤"], TK.rows.slice(0, 40).map(r => `<tr><td>${A.esc(r[0])}</td><td class="${tcls(r[1])}">${F(r[1])}</td><td>${n0(r[2])}</td><td class="${r[3] === "o" ? "up" : r[3] === "i" ? "down" : ""}">${r[3] === "o" ? "外盤" : r[3] === "i" ? "內盤" : "—"}</td></tr>`), "ticks") : `<p class="sub">${openNow() ? "還沒有記錄到成交，開著這一頁會每 2 秒記錄一次。" : "現在不是交易時間。開盤時開著這一頁，會每 2 秒記錄成交與內外盤。"}</p>`;
    let pvh = "";
    if (pv && pv.rows && pv.rows.length) {
      const day = pv.rows[pv.rows.length - 1][0].slice(0, 8), m = new Map();
      pv.rows.filter(r => r[0].startsWith(day)).forEach(r => { const k = r[4]; m.set(k, (m.get(k) || 0) + (r[5] || 0)); });
      const arr = [...m.entries()].sort((a, b2) => b2[0] - a[0]), mx = Math.max(1, ...arr.map(x => x[1])), top = arr.reduce((a, x) => (x[1] > a[1] ? x : a), [0, 0]);
      pvh = `<h4>分價量表 <small>${A.esc(+day.slice(4, 6) + "/" + +day.slice(6))}・依每分鐘收盤價歸類（近似）</small></h4><div class="pvt">${arr.slice(0, 40).map(([p, v]) => `<div class="pvrow${p === top[0] ? " top" : ""}"><span class="${tcls(p)}">${F(p)}</span><span class="pvbar"><i style="width:${(v / mx * 100).toFixed(1)}%"></i></span><b>${n0(v)}</b></div>`).join("")}</div>${arr.length > 40 ? `<p class="sub">只列出最高的 40 個價位。</p>` : ""}`;
    }
    return `<div class="pangrid"><div><h4>最佳五檔</h4>${book}</div>
      <div><h4>內外盤 <small>${TK.from ? "從 " + A.esc(TK.from) + " 開著這頁起記錄" : "開著這頁時記錄"}</small></h4>${io || ""}${ticks}${TK.rows.length ? `<button type="button" class="btn sm" data-pan-reset>清除記錄</button>` : ""}
      <p class="sub">證交所的公開行情每 2–5 秒才給一次快照，一次快照裡的多筆成交會併成一筆，不是交易所的完整逐筆資料。</p></div>
      <div>${pvh || miss("今天的分鐘資料讀不到。")}</div></div>`;
  }

  /* ================= 財報 ================= */
  async function finData(c) {
    return memo("fin:" + c, async () => {
      const [is, bs, cf, rev] = await Promise.all([fm("TaiwanStockFinancialStatements", c, 365 * 5 + 120), fm("TaiwanStockBalanceSheet", c, 365 * 5 + 120), fm("TaiwanStockCashFlowsStatement", c, 365 * 5 + 120), fm("TaiwanStockMonthRevenue", c, 1200).catch(() => [])]);
      const pivot = a => { const by = {}; a.forEach(r => { (by[r.date] = by[r.date] || {})[r.type] = +r.value; }); return by; };
      const I = pivot(is), Bs = pivot(bs), Craw = pivot(cf), dates = Object.keys(I).sort();
      /* the cash-flow statement is year to date: each quarter is the difference from the one before in the same year */
      const C = {};
      Object.keys(Craw).sort().forEach(d => { const y = d.slice(0, 4), q = Math.ceil(+d.slice(5, 7) / 3), prevD = q > 1 ? Object.keys(Craw).find(x => x.slice(0, 4) === y && Math.ceil(+x.slice(5, 7) / 3) === q - 1) : null; C[d] = {}; Object.keys(Craw[d]).forEach(k => { const v = Craw[d][k], pv = prevD ? Craw[prevD][k] : 0; C[d][k] = q > 1 && prevD ? v - (ok(pv) ? pv : 0) : q > 1 ? null : v; }); });
      return { I, B: Bs, C, Craw, dates, rev };
    });
  }
  const IS_ROWS = [["Revenue", "營業收入"], ["CostOfGoodsSold", "營業成本"], ["GrossProfit", "營業毛利"], ["OperatingExpenses", "營業費用"], ["OperatingIncome", "營業利益"], ["TotalNonoperatingIncomeAndExpense", "營業外收支"], ["PreTaxIncome", "稅前淨利"], ["TAX", "所得稅"], ["IncomeAfterTaxes", "本期淨利"], ["EquityAttributableToOwnersOfParent", "歸屬母公司淨利"], ["EPS", "每股盈餘（元）"]];
  const BS_ROWS = [["CashAndCashEquivalents", "現金及約當現金"], ["AccountsReceivableNet", "應收帳款"], ["Inventories", "存貨"], ["CurrentAssets", "流動資產"], ["PropertyPlantAndEquipment", "不動產廠房設備"], ["TotalAssets", "資產總額"], ["CurrentLiabilities", "流動負債"], ["NoncurrentLiabilities", "非流動負債"], ["Liabilities", "負債總額"], ["OrdinaryShare", "普通股股本"], ["RetainedEarnings", "保留盈餘"], ["EquityAttributableToOwnersOfParent", "母公司業主權益"], ["Equity", "權益總額"]];
  const CF_ROWS = [["CashFlowsFromOperatingActivities", "營業活動現金流"], ["CashProvidedByInvestingActivities", "投資活動現金流"], ["CashFlowsProvidedFromFinancingActivities", "籌資活動現金流"], ["PropertyAndPlantAndEquipment", "資本支出"], ["FCF", "自由現金流"], ["Depreciation", "折舊費用"], ["CashBalancesEndOfPeriod", "期末現金"]];
  async function pFin(c, put) {
    let D; try { D = await finData(c); } catch (e) { put(miss("財報讀不到", e)); return; }
    if (!D.dates.length) { put(miss("沒有財報資料（ETF、興櫃或剛上市的公司可能沒有）。")); return; }
    const qs = D.dates.slice(-20), I = D.I, B = D.B, C = D.C;
    const fcf = d => { const o = C[d] || {}; return ok(o.CashFlowsFromOperatingActivities) ? o.CashFlowsFromOperatingActivities + (ok(o.PropertyAndPlantAndEquipment) ? o.PropertyAndPlantAndEquipment : 0) : null; };
    const prevQ = d => { const i = D.dates.indexOf(d); return i > 0 ? D.dates[i - 1] : null; };
    const avgEq = (d, k) => { const a = (B[d] || {})[k], p = prevQ(d) && (B[prevQ(d)] || {})[k]; return ok(a) && ok(p) ? (a + p) / 2 : ok(a) ? a : null; };
    const ratio = (d, num, den) => { const n = (I[d] || {})[num], r = (I[d] || {})[den]; return ok(n) && r ? n / r * 100 : null; };
    const roe = d => { const n = (I[d] || {}).EquityAttributableToOwnersOfParent, e = avgEq(d, "EquityAttributableToOwnersOfParent"); return ok(n) && e ? n / e * 400 : null; };
    const roa = d => { const n = (I[d] || {}).IncomeAfterTaxes, e = avgEq(d, "TotalAssets"); return ok(n) && e ? n / e * 400 : null; };
    const seg = `<div class="chips dfv">${[["trend", "趨勢圖"], ["is", "損益表"], ["bs", "資產負債表"], ["cf", "現金流量表"]].map(([k, t]) => `<button type="button" class="chip" data-fv="${k}" aria-pressed="${ST.finView === k}">${t}</button>`).join("")}<span class="sep"></span>${ST.finView !== "trend" ? [["q", "季"], ["y", "年"]].map(([k, t]) => `<button type="button" class="chip" data-fy="${k}" aria-pressed="${ST.finYear === (k === "y")}">${t}</button>`).join("") : ""}</div>`;
    const note = `最新 ${quarter(qs[qs.length - 1])}・FinMind（公開資訊觀測站財報）`;
    if (ST.finView === "trend") {
      const L = qs.map(quarter);
      const parts = [
        mini(L, [{ n: "EPS", v: qs.map(d => (I[d] || {}).EPS), type: "bar", c: 1, unit: "元", tone: 1 }], { title: "每季 EPS" }),
        mini(L, [{ n: "毛利率", v: qs.map(d => ratio(d, "GrossProfit", "Revenue")), c: 1, unit: "%" }, { n: "營業利益率", v: qs.map(d => ratio(d, "OperatingIncome", "Revenue")), c: 2, unit: "%" }, { n: "稅後淨利率", v: qs.map(d => ratio(d, "IncomeAfterTaxes", "Revenue")), c: 4, unit: "%" }], { title: "三率" }),
        mini(L, [{ n: "ROE（年化）", v: qs.map(roe), c: 3, unit: "%" }, { n: "ROA（年化）", v: qs.map(roa), c: 7, unit: "%" }], { title: "股東權益報酬率與資產報酬率" }),
        mini(L, [{ n: "本業（營業利益）", v: qs.map(d => { const o = I[d] || {}; return ok(o.OperatingIncome) && o.PreTaxIncome ? o.OperatingIncome / o.PreTaxIncome * 100 : null; }), type: "bar", c: 2, unit: "%" }, { n: "業外收支", v: qs.map(d => { const o = I[d] || {}; return ok(o.TotalNonoperatingIncomeAndExpense) && o.PreTaxIncome ? o.TotalNonoperatingIncomeAndExpense / o.PreTaxIncome * 100 : null; }), type: "bar", c: 6, unit: "%" }], { title: "本業與業外占稅前淨利" }),
        mini(L, [{ n: "營業現金流", v: qs.map(d => ok((C[d] || {}).CashFlowsFromOperatingActivities) ? C[d].CashFlowsFromOperatingActivities / 1e8 : null), type: "bar", c: 4, unit: "億" }, { n: "自由現金流", v: qs.map(d => ok(fcf(d)) ? fcf(d) / 1e8 : null), type: "bar", c: 1, unit: "億", tone: 1 }], { title: "現金流（單季）" }),
      ];
      if (D.rev && D.rev.length) {
        const rv = D.rev.slice(-24), yoy = rv.map(r => { const ly = D.rev.find(x => +x.revenue_year === +r.revenue_year - 1 && +x.revenue_month === +r.revenue_month); return ly && +ly.revenue > 0 ? (+r.revenue / +ly.revenue - 1) * 100 : null; });
        parts.push(mini(rv.map(r => String(r.revenue_year).slice(2) + "/" + r.revenue_month), [{ n: "月營收", v: rv.map(r => +r.revenue / 1e8), type: "bar", c: 7, unit: "億" }, { n: "年增率", v: yoy, c: 3, unit: "%", axis: "r" }], { title: "月營收" }));
      }
      put(seg + `<div class="minigrid">${parts.join("")}</div><p class="sub">ROE、ROA 是單季數字乘以 4 的年化值，分母用前後兩季的平均。</p>`, note);
      return;
    }
    /* the tables: newest first; 年 = the four quarters added (損益、現金流) or the year end (資產負債) */
    let cols, val;
    const years = [...new Set(D.dates.map(d => d.slice(0, 4)))].filter(y => D.dates.filter(d => d.slice(0, 4) === y).length === 4).slice(-5).reverse();
    if (ST.finYear) {
      cols = years.map(y => [y, y]);
      val = (src, d, k) => { if (src === "B") { const q4 = D.dates.find(x => x.slice(0, 4) === d && x.slice(5, 7) === "12"); return q4 ? (B[q4] || {})[k] : null; } const Q = D.dates.filter(x => x.slice(0, 4) === d), S = src === "I" ? I : C; if (k === "FCF") return Q.reduce((t, x) => t + (fcf(x) || 0), 0); if (k === "CashBalancesEndOfPeriod") { const q4 = Q[Q.length - 1]; return (D.Craw[q4] || {})[k]; } const vs = Q.map(x => (S[x] || {})[k]); return vs.every(ok) ? vs.reduce((a, b) => a + b, 0) : null; };
    } else {
      cols = qs.slice(-12).reverse().map(d => [d, quarter(d)]);
      val = (src, d, k) => (k === "FCF" ? fcf(d) : k === "CashBalancesEndOfPeriod" ? (D.Craw[d] || {})[k] : ((src === "I" ? I : src === "B" ? B : C)[d] || {})[k]);
    }
    const [src, rowsDef, title] = ST.finView === "is" ? ["I", IS_ROWS, "損益表"] : ST.finView === "bs" ? ["B", BS_ROWS, "資產負債表"] : ["C", CF_ROWS, "現金流量表"];
    const body = rowsDef.map(([k, t]) => `<tr><th scope="row">${t}</th>${cols.map(([d]) => { const v = val(src, d, k); return `<td class="${k === "EPS" || /Income|FCF|Cash/.test(k) ? A.tone(v) : ""}">${k === "EPS" ? (ok(v) ? v.toFixed(2) : "—") : yi(v)}</td>`; }).join("")}</tr>`);
    if (src === "I") body.push(`<tr class="sub2"><th scope="row">毛利率</th>${cols.map(([d]) => { const g = val("I", d, "GrossProfit"), r = val("I", d, "Revenue"); return `<td>${ok(g) && r ? p1(g / r * 100) : "—"}</td>`; }).join("")}</tr>`, `<tr class="sub2"><th scope="row">營業利益率</th>${cols.map(([d]) => { const g = val("I", d, "OperatingIncome"), r = val("I", d, "Revenue"); return `<td>${ok(g) && r ? p1(g / r * 100) : "—"}</td>`; }).join("")}</tr>`);
    if (src === "B") body.push(`<tr class="sub2"><th scope="row">負債比</th>${cols.map(([d]) => { const l = val("B", d, "Liabilities"), a = val("B", d, "TotalAssets"); return `<td>${ok(l) && a ? p1(l / a * 100) : "—"}</td>`; }).join("")}</tr>`, `<tr class="sub2"><th scope="row">流動比</th>${cols.map(([d]) => { const l = val("B", d, "CurrentAssets"), a = val("B", d, "CurrentLiabilities"); return `<td>${ok(l) && a ? p1(l / a * 100) : "—"}</td>`; }).join("")}</tr>`);
    put(seg + `<div class="dtwrap"><table class="dtbl fin"><caption class="sr-only">${title}</caption><thead><tr><th scope="col">單位：億元</th>${cols.map(([, t]) => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody>${body.join("")}</tbody></table></div>${ST.finYear && !years.length ? miss("還沒有完整四季的年度。") : ""}`, note);
  }

  /* ================= 籌碼 ================= */
  async function pChip(c, put) {
    const [mg, sbl, fh, inst, hw, hl] = await Promise.allSettled([fm("TaiwanStockMarginPurchaseShortSale", c, 95), fm("TaiwanDailyShortSaleBalances", c, 95), fm("TaiwanStockShareholding", c, 95), fm("TaiwanStockInstitutionalInvestorsBuySell", c, 95), raw("h/" + c + ".json"), A.J(`${A.worker}/tw/holders?c=${encodeURIComponent(c)}`)]);
    const parts = [];
    const last60 = a => a.slice(-60), md = d => +String(d).slice(5, 7) + "/" + +String(d).slice(8, 10);
    if (mg.status === "fulfilled" && mg.value.length) {
      const a = last60(mg.value);
      parts.push(mini(a.map(r => md(r.date)), [{ n: "融資餘額", v: a.map(r => +r.MarginPurchaseTodayBalance), c: 3, unit: "張" }, { n: "融券餘額", v: a.map(r => +r.ShortSaleTodayBalance), c: 4, unit: "張", axis: "r" }], { title: "融資融券（近 60 日）" }));
    } else parts.push(`<figure class="mini">${miss(isEtf(c) ? "這檔沒有融資融券資料。" : "融資融券讀不到", mg.reason)}</figure>`);
    if (sbl.status === "fulfilled" && sbl.value.length) {
      const a = last60(sbl.value);
      parts.push(mini(a.map(r => md(r.date)), [{ n: "借券賣出餘額", v: a.map(r => +r.SBLShortSalesCurrentDayBalance / 1000), c: 6, unit: "張" }, { n: "當日借券賣出", v: a.map(r => +r.SBLShortSalesShortSales / 1000), type: "bar", c: 8, unit: "張", axis: "r" }], { title: "借券賣出（近 60 日）" }));
    }
    if (fh.status === "fulfilled" && fh.value.length) {
      const a = last60(fh.value);
      parts.push(mini(a.map(r => md(r.date)), [{ n: "外資持股比率", v: a.map(r => +r.ForeignInvestmentSharesRatio), c: 2, unit: "%" }], { title: "外資持股（近 60 日）" }));
    }
    if (inst.status === "fulfilled" && inst.value.length) {
      const by = new Map(); inst.value.forEach(r => { const o = by.get(r.date) || { f: 0, t: 0, d: 0 }, v = ((+r.buy || 0) - (+r.sell || 0)) / 1000, n = String(r.name); if (/^Foreign/.test(n)) o.f += v; else if (n === "Investment_Trust") o.t += v; else if (/^Dealer/.test(n)) o.d += v; by.set(r.date, o); });
      const days = [...by.keys()].sort().slice(-60), cum = k => { let s = 0; return days.map(d => (s += by.get(d)[k])); };
      parts.push(mini(days.map(md), [{ n: "外資累計", v: cum("f"), c: 2, unit: "張" }, { n: "投信累計", v: cum("t"), c: 1, unit: "張" }, { n: "自營商累計", v: cum("d"), c: 5, unit: "張" }], { title: "三大法人累計買賣超（近 60 日）" }));
    }
    /* 集保: the weekly history kept on the daily branch, and this week's from the Worker */
    let hold = "";
    const H = hw.status === "fulfilled" && hw.value && Array.isArray(hw.value.rows) ? hw.value.rows.slice() : [];
    if (hl.status === "fulfilled" && hl.value && hl.value.date) { const w = String(hl.value.date).replace(/-/g, ""); if (!H.some(r => r[0] === w)) { const L = hl.value.levels || []; H.push([w, hl.value.totalPeople, hl.value.big1000, hl.value.big400, hl.value.small10, hl.value.bigPeople, (L.find(x => x.lv === 15) || {}).people]); H.sort((a, b) => (a[0] < b[0] ? -1 : 1)); } }
    if (H.length >= 2) hold = mini(H.map(r => +r[0].slice(4, 6) + "/" + +r[0].slice(6)), [{ n: "千張大戶持股", v: H.map(r => r[2]), c: 1, unit: "%" }, { n: "400 張以上", v: H.map(r => r[3]), c: 2, unit: "%" }, { n: "股東人數", v: H.map(r => r[1]), type: "bar", c: 8, unit: "人", axis: "r" }], { title: "集保大戶週變化" }) + `<p class="sub">集保的公開資料只有最新一週，所以這裡從 ${A.esc(H[0][0].slice(0, 4) + "/" + +H[0][0].slice(4, 6) + "/" + +H[0][0].slice(6))} 起每週累積一筆。</p>`;
    else if (H.length === 1) { const r = H[0]; hold = `<figure class="mini"><figcaption>集保大戶週變化</figcaption><div class="hdtiles"><div><span>千張大戶持股</span><b>${r[2].toFixed(2)}%</b></div><div><span>400 張以上</span><b>${r[3].toFixed(2)}%</b></div><div><span>股東人數</span><b>${n0(r[1])}</b></div><div><span>千張大戶人數</span><b>${n0(r[6])}</b></div></div><p class="sub">${A.esc(r[0].slice(4, 6) + "/" + r[0].slice(6))} 週資料。集保的公開資料只有最新一週，週變化要從現在起每週累積，下週起就會有趨勢。</p></figure>`; }
    else hold = `<figure class="mini">${miss("集保資料讀不到", hl.reason)}</figure>`;
    parts.push(hold);
    put(`<div class="minigrid">${parts.join("")}</div><p class="sub">券商分點進出：證交所的「買賣日報表」要輸入驗證碼才查得到，沒有開放給程式讀取的免費來源，所以這裡不提供分點與主力買賣超。</p>`, "FinMind・集保結算所");
  }

  /* ================= 董監與內部人 ================= */
  async function pGov(c, put) {
    const mk = mktOf(c), src = mk === "tse" ? ["open", "opendata/t187ap11_L", "opendata/t187ap12_L"] : mk === "otc" ? ["tpex", "mopsfin_t187ap11_O", "mopsfin_t187ap12_O"] : ["tpex", "mopsfin_t187ap11_R", null];
    const [dir, ins, sh, fin] = await Promise.allSettled([A.J(`${A.worker}/tw/${src[0]}?p=${src[1]}&c=${encodeURIComponent(c)}`), src[2] ? A.J(`${A.worker}/tw/${src[0]}?p=${src[2]}&c=${encodeURIComponent(c)}`) : Promise.resolve([]), fm("TaiwanStockShareholding", c, 10), finData(c)]);
    const parts = [], num = v => { const n = parseFloat(String(v == null ? "" : v).replace(/[,%\s]/g, "")); return Number.isFinite(n) ? n : null; }, g = (o, ...ks) => { for (const k of ks) { const kk = Object.keys(o).find(x => x.trim() === k); if (kk) return o[kk]; } return ""; };
    const issued = sh.status === "fulfilled" && sh.value.length ? +sh.value[sh.value.length - 1].NumberOfSharesIssued : null;
    if (dir.status === "fulfilled" && dir.value.length) {
      const a = dir.value, ym = String(g(a[0], "資料年月"));
      const tot = a.reduce((t, r) => t + (num(g(r, "目前持股")) || 0), 0), pl = a.reduce((t, r) => t + (num(g(r, "設質股數")) || 0), 0);
      parts.push(`<div class="hdtiles"><div><span>董監經理人持股</span><b>${n0(tot / 1000)} 張</b></div><div><span>占已發行股數</span><b>${issued ? (tot / issued * 100).toFixed(2) + "%" : "—"}</b></div><div><span>設質（質押）</span><b>${n0(pl / 1000)} 張</b></div><div><span>質押比</span><b class="${tot && pl / tot > 0.3 ? "down" : ""}">${tot ? (pl / tot * 100).toFixed(2) + "%" : "—"}</b></div></div>`);
      parts.push(table(["職稱", "姓名", "目前持股（張）", "設質（張）", "設質比"], a.slice().sort((x, y) => (num(g(y, "目前持股")) || 0) - (num(g(x, "目前持股")) || 0)).map(r => { const h = num(g(r, "目前持股")) || 0, p = num(g(r, "設質股數")) || 0; return `<tr><td class="l">${A.esc(g(r, "職稱"))}</td><td class="l">${A.esc(g(r, "姓名"))}</td><td>${n0(h / 1000)}</td><td>${p ? n0(p / 1000) : "0"}</td><td class="${h && p / h > 0.3 ? "down" : ""}">${A.esc(g(r, "設質股數佔持股比例") || (h ? (p / h * 100).toFixed(2) + "%" : "—"))}</td></tr>`; }), "gov"));
      parts.push(`<p class="sub">董監事、經理人與大股東的持股與設質，${ym ? A.esc(String(+ym.slice(0, 3) + 1911) + " 年 " + +ym.slice(3) + " 月") : "最新一期"}申報（每月更新）。</p>`);
    } else parts.push(miss(dir.status === "fulfilled" ? "沒有董監持股資料。" : "董監持股讀不到", dir.reason));
    parts.push(`<h4>內部人持股轉讓事前申報</h4>`);
    if (ins.status === "fulfilled" && ins.value.length) parts.push(table(["申報人", "姓名", "轉讓方式", "預定轉讓（張）", "受讓人"], ins.value.map(r => `<tr><td class="l">${A.esc(g(r, "申報人身分"))}</td><td class="l">${A.esc(g(r, "姓名"))}</td><td class="l">${A.esc(g(r, "預定轉讓方式及股數-轉讓方式", "轉讓方式"))}</td><td>${n0((num(g(r, "預定轉讓總股數-自有持股")) || num(g(r, "預定轉讓方式及股數-轉讓股數")) || 0) / 1000)}</td><td class="l">${A.esc(g(r, "受讓人"))}</td></tr>`), "gov"));
    else parts.push(miss(ins.status === "fulfilled" ? (src[2] ? "最新一天沒有這家公司的轉讓申報。" : "興櫃沒有這份公開資料。") : "轉讓申報讀不到", ins.reason));
    parts.push(`<p class="sub">交易所的公開資料只提供最新一天的申報，看不到更早的紀錄。</p>`);
    /* treasury shares: the balance sheet's count of the company's own shares held by it and its subsidiaries */
    parts.push(`<h4>庫藏股</h4>`);
    if (fin.status === "fulfilled") {
      const D = fin.value, qs = D.dates.slice(-12), v = qs.map(d => (D.B[d] || {}).NumberOfSharesInEntityHeldByEntityAndByItsSubsidiaries);
      if (v.some(x => ok(x) && x > 0)) parts.push(mini(qs.map(quarter), [{ n: "庫藏股", v: v.map(x => (ok(x) ? x / 1000 : null)), type: "bar", c: 5, unit: "張" }], { title: "母公司及子公司持有的庫藏股（季報）", h: 150 }));
      else parts.push(miss("近 12 季的資產負債表沒有庫藏股。"));
    } else parts.push(miss("財報讀不到", fin.reason));
    /* buy-back decisions, investor conferences and recent announcements: gathered every evening from the exchanges' material-information lists */
    const [bb, cf, nw] = await Promise.allSettled([raw("m/buyback.json"), raw("m/conf.json"), raw("n/" + c + ".json")]);
    const ymdS = d => (d && d.length === 8 ? d.slice(0, 4) + "/" + d.slice(4, 6) + "/" + d.slice(6) : "—");
    const bbr = bb.status === "fulfilled" && bb.value ? (bb.value.rows || []).filter(r => r.c === c) : [];
    parts.push(`<h4>庫藏股買回決議</h4>`);
    if (bbr.length) parts.push(table(["董事會", "目的", "預定期間", "預定張數", "價格區間", "占已發行"], bbr.map(r => `<tr><td>${ymdS(r.board)}</td><td class="l">${A.esc(r.why)}</td><td>${ymdS(r.from)}–${ymdS(r.to)}</td><td>${ok(r.shares) ? n0(r.shares / 1000) : "—"}</td><td>${ok(r.lo) ? r.lo + "–" + (ok(r.hi) ? r.hi : "—") : "—"}</td><td>${ok(r.pct) ? r.pct.toFixed(2) + "%" : "—"}</td></tr>`), "gov"));
    else parts.push(miss(bb.status === "fulfilled" && bb.value ? "收集期間內沒有這家公司的買回決議。" : await noneWhy("買回決議讀不到")));
    const T = todayYmd(), cfr = cf.status === "fulfilled" && cf.value ? (cf.value.rows || []).filter(r => r.c === c).sort((x, y) => (x.d < y.d ? 1 : -1)) : [];
    parts.push(`<h4>法說會</h4>`);
    if (cfr.length) parts.push(table(["日期", "時間", "地點", "內容"], cfr.slice(0, 12).map(r => `<tr${r.d >= T ? ' class="soon"' : ""}><td>${ymdS(r.d)}${r.d >= T ? " ・即將舉行" : ""}</td><td>${A.esc(r.tm || "")}</td><td class="l">${A.esc(r.at || "")}</td><td class="l wrap">${A.esc(r.memo || r.subj || "")}</td></tr>`), "gov"));
    else parts.push(miss(cf.status === "fulfilled" && cf.value ? "收集期間內沒有這家公司的法說會公告。" : await noneWhy("法說會資料讀不到")));
    const nwr = nw.status === "fulfilled" && nw.value ? nw.value.rows || [] : [];
    parts.push(`<h4>最近的重大訊息</h4>`);
    if (nwr.length) parts.push(table(["日期", "時間", "主旨"], nwr.slice(0, 20).map(([d, t, sj]) => `<tr><td>${ymdS(d)}</td><td>${t && t.length >= 4 ? t.slice(0, 2) + ":" + t.slice(2, 4) : ""}</td><td class="l wrap">${A.esc(sj)}</td></tr>`), "gov"));
    else parts.push(miss(await noneWhy("收集期間內沒有這家公司的重大訊息。")));
    parts.push(`<p class="sub">買回決議、法說會與重大訊息每天晚上從證交所、櫃買中心的「每日重大訊息」公開資料收集，從開始收集那天起累積（買回保留 3 年、法說會 1 年、重大訊息 180 天）。完整公告請看<a href="https://mops.twse.com.tw/mops/#/web/t05st01" target="_blank" rel="noopener">公開資訊觀測站</a>。</p>`);
    put(parts.join(""), mk === "tse" ? "證交所公開資料" : "櫃買中心公開資料");
  }

  /* ================= 權證 ================= */
  const todayYmd = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
  async function warData(c) { return raw("w/" + c + ".json"); }
  /* the daily files (warrants, 集保, ETF size) come from a scheduled job: before its first run there is nothing at all */
  async function noneWhy(msg) { try { if (!(await raw("meta.json"))) return "這份資料每個交易日收盤後由排程更新，第一次更新完成前還沒有資料。"; } catch (e) {} return msg; }
  async function pWar(c, put) {
    let D; try { D = await warData(c); } catch (e) { put(miss("權證資料讀不到", e)); return; }
    if (!D || !D.rows || !D.rows.length) { put(miss(await noneWhy("沒有以這檔為標的的權證。"))); return; }
    put(warHTML(D, c, ST), "證交所・櫃買中心權證資料");
  }
  /* shared with the 期權 page's warrant search */
  function warHTML(D, c, st) {
    const s = A.DB.by.get(c), S = s && s.price > 0 ? s.price : null, today = taipeiNow().toISOString().slice(0, 10).replace(/-/g, "");
    const days = d => { if (!d || d.length !== 8) return null; return Math.round((Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6)) - Date.UTC(+today.slice(0, 4), +today.slice(4, 6) - 1, +today.slice(6))) / 864e5); };
    let rows = D.rows.map(r => { const [code, name, cp, kind, last, strike, ratio, units, mkt, vol, value, px] = r, dl = days(last), mny = S && strike ? (cp === "C" ? (S - strike) / strike : (strike - S) / strike) * 100 : null, lev = S && px > 0 && ratio ? S * ratio / 1000 / px : null; return { code, name, cp, kind, last, strike, ratio, units, vol, value, px, dl, mny, lev }; }).filter(r => r.dl == null || r.dl >= 0);
    if (st.warCp !== "all") rows = rows.filter(r => r.cp === st.warCp);
    if (st.warDays) rows = rows.filter(r => r.dl != null && r.dl >= st.warDays);
    if (st.warQ) { const q = st.warQ.trim(); rows = rows.filter(r => r.name.includes(q) || r.code.includes(q)); }
    const key = { value: r => -(r.value || 0), days: r => r.dl == null ? 1e9 : r.dl, mny: r => (r.mny == null ? 1e9 : Math.abs(r.mny)), lev: r => -(r.lev || 0), strike: r => r.strike || 0 }[st.warSort] || (r => -(r.value || 0));
    rows.sort((a, b) => key(a) - key(b));
    const cnt = D.rows.length, calls = D.rows.filter(r => r[2] === "C").length;
    const ctl = `<div class="warctl"><div class="chips">${[["all", "全部 " + cnt], ["C", "認購 " + calls], ["P", "認售 " + (cnt - calls)]].map(([k, t]) => `<button type="button" class="chip" data-wcp="${k}" aria-pressed="${st.warCp === k}">${t}</button>`).join("")}</div>
      <label>排序 <select class="in" name="wsort">${[["value", "成交金額"], ["days", "到期日近"], ["mny", "最接近價平"], ["lev", "槓桿高"], ["strike", "履約價"]].map(([k, t]) => `<option value="${k}"${st.warSort === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <label>剩餘天數至少 <select class="in" name="wdays">${[0, 30, 60, 90, 180].map(d => `<option value="${d}"${st.warDays === d ? " selected" : ""}>${d ? d + " 天" : "不限"}</option>`).join("")}</select></label>
      <label>搜尋 <input class="in" name="wq" type="search" value="${A.esc(st.warQ)}" placeholder="發行券商或代號" autocomplete="off"></label></div>`;
    return ctl + (rows.length ? table(["代號", "名稱", "類別", "履約價", "價內外", "到期", "剩餘", "行使比例", "成交均價", "槓桿", "成交金額"], rows.slice(0, 80).map(r => `<tr><td>${A.esc(r.code)}</td><td class="l">${A.esc(r.name)}</td><td class="${r.cp === "C" ? "up" : "down"}">${r.cp === "C" ? "認購" : "認售"}${r.kind && r.kind !== "一般型" ? "・" + A.esc(r.kind) : ""}</td><td>${ok(r.strike) ? A.fmt(r.strike, 2) : "—"}</td><td class="${A.tone(r.mny)}">${ok(r.mny) ? (r.mny > 0 ? "價內 " : r.mny < 0 ? "價外 " : "") + Math.abs(r.mny).toFixed(1) + "%" : "—"}</td><td>${r.last ? A.esc(r.last.slice(2, 4) + "/" + r.last.slice(4, 6) + "/" + r.last.slice(6)) : "—"}</td><td>${r.dl != null ? r.dl + " 天" : "—"}</td><td>${ok(r.ratio) ? (r.ratio / 1000).toFixed(3) : "—"}</td><td>${ok(r.px) ? r.px.toFixed(2) : "—"}</td><td>${ok(r.lev) ? r.lev.toFixed(1) + " 倍" : "—"}</td><td>${r.value ? n0(r.value / 1e4) + " 萬" : "0"}</td></tr>`), "war") + `<p class="sub">顯示 ${Math.min(80, rows.length)} / ${rows.length} 檔。槓桿＝標的價 × 行使比例 ÷ 權證成交均價（簡單槓桿，未考慮 Delta）；成交均價＝成交金額 ÷ 成交量，是前一個交易日的資料。${S ? "" : "標的現價讀不到，價內外與槓桿無法計算。"}</p>` : miss("沒有符合條件的權證。"));
  }

  /* ================= ETF ================= */
  async function pEtf(c, put) {
    const ex = mktOf(c) === "tse" ? "TW" : "TWO";
    const [pf, all, div] = await Promise.allSettled([A.J(`${A.worker}/tw/etf?c=${encodeURIComponent(c)}&x=${ex}`), memo("alletf:" + Math.floor(Date.now() / 60000), () => A.J(`${A.worker}/tw/etf`)), fm("TaiwanStockDividendResult", c, 365 * 6)]);
    const P = pf.status === "fulfilled" ? pf.value : null, row = all.status === "fulfilled" ? (all.value.rows || []).find(r => r.c === c) : null, parts = [];
    if (!P && !row) { put(miss("ETF 資料讀不到", pf.reason)); return; }
    const tile = (t, v, cls) => `<div><span>${t}</span><b class="${cls || ""}">${v}</b></div>`;
    parts.push(`<div class="hdtiles">${tile("資產規模", P && ok(P.size) ? yi(P.size) + " 億" : "—")}${tile("預估淨值", row && ok(row.nav) ? row.nav.toFixed(2) : "—")}${tile("折溢價", row && ok(row.prem) ? (row.prem > 0 ? "+" : "") + row.prem.toFixed(2) + "%" : P && P.prem && ok(P.prem.v) ? P.prem.v.toFixed(2) + "%" : "—", row ? A.tone(row.prem) : "")}${tile("受益權單位增減", row && ok(row.unitsChg) ? (row.unitsChg > 0 ? "+" : "") + n0(row.unitsChg / 1000) + " 張" : "—", row ? A.tone(row.unitsChg) : "")}</div>`);
    if (P) parts.push(`<dl class="etfdl">${[["追蹤指數", P.index], ["發行公司", P.issuer], ["成立日", P.start], ["類型", [P.cat, P.region].filter(Boolean).join("・")], ["經理費", P.fee], ["保管費", P.custody], ["配息頻率", { "Semi-Annual": "半年配", Quarterly: "季配", Annual: "年配", Monthly: "月配" }[P.freq] || P.freq || "—"], ["經理人", P.mgr]].filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${A.esc(v)}</dd></div>`).join("")}</dl>`);
    if (row) parts.push(`<p class="sub">預估淨值、折溢價與受益權單位是證交所 ${A.esc(row.d.slice(4, 6) + "/" + row.d.slice(6))} ${A.esc(row.tm)} 的資料；規模是 Yahoo ${A.esc(P ? P.sizeDate : "")} 的資產總額。</p>`);
    const grid = [];
    if (P && P.top.length) grid.push(`<div><h4>前十大持股 <small>${A.esc(P.topDate)}</small></h4>${P.top.map(h => `<button type="button" class="instrow etfh" ${/^\d{4}/.test(h.c) ? `data-open="${A.esc(h.c)}"` : "disabled"}><span class="nm"><b>${A.esc(h.n)}</b><em>${A.esc(h.c)}</em></span><span class="mgbar"><i class="up" style="width:${Math.min(100, (h.w || 0) / Math.max(...P.top.map(x => x.w || 0)) * 100).toFixed(0)}%"></i></span><span class="rr"><b>${ok(h.w) ? h.w.toFixed(2) + "%" : "—"}</b></span></button>`).join("")}</div>`);
    if (P && P.ind.length) grid.push(`<div><h4>產業配置</h4>${P.ind.map(h => `<div class="hdrow"><span>${A.esc(h.n)}</span><span class="hdbar"><i style="width:${Math.max(1, Math.min(100, h.w || 0)).toFixed(0)}%"></i></span><b>${ok(h.w) ? h.w.toFixed(2) + "%" : "—"}</b></div>`).join("")}${P.alloc ? `<p class="sub">資產配置：股票 ${p1(P.alloc.stock)}・債券 ${p1(P.alloc.bond)}・現金 ${p1(P.alloc.cash)}（${A.esc(P.alloc.date)}）</p>` : ""}</div>`);
    if (grid.length) parts.push(`<div class="etfgrid">${grid.join("")}</div>`);
    if (P && P.ret && (P.ret.total || P.ret.nav)) {
      const K = [["1w", "1 週"], ["1m", "1 個月"], ["3m", "3 個月"], ["6m", "6 個月"], ["ytd", "今年"], ["1y", "1 年"], ["3yl", "3 年年化"], ["5yl", "5 年年化"], ["10yl", "10 年年化"]];
      parts.push(`<h4>報酬率 <small>${A.esc(P.ret.date)}</small></h4>` + table(["", ...K.map(k => k[1])], [["含息市價報酬", P.ret.total], ["淨值報酬", P.ret.nav]].filter(x => x[1]).map(([t, o]) => `<tr><th scope="row">${t}</th>${K.map(([k]) => `<td class="${A.tone(o[k])}">${ok(o[k]) ? o[k].toFixed(2) + "%" : "—"}</td>`).join("")}</tr>`), "ret"));
    }
    parts.push(`<h4>配息紀錄</h4>`);
    if (div.status === "fulfilled" && div.value.length) {
      const a = div.value.slice().reverse().slice(0, 24);
      parts.push(table(["除息日", "配息（元）", "除息前收盤", "殖利率（單次）"], a.map(r => `<tr><td>${A.esc(r.date)}</td><td>${ok(+r.stock_and_cache_dividend) ? (+r.stock_and_cache_dividend).toFixed(3) : "—"}</td><td>${ok(+r.before_price) ? (+r.before_price).toFixed(2) : "—"}</td><td>${+r.before_price > 0 ? (+r.stock_and_cache_dividend / +r.before_price * 100).toFixed(2) + "%" : "—"}</td></tr>`), "div"));
      const yearSum = {}; div.value.forEach(r => { const y = String(r.date).slice(0, 4); yearSum[y] = (yearSum[y] || 0) + (+r.stock_and_cache_dividend || 0); });
      const ys = Object.keys(yearSum).sort().slice(-6); if (ys.length > 1) parts.push(mini(ys, [{ n: "每年配息合計", v: ys.map(y => yearSum[y]), type: "bar", c: 1, unit: "元" }], { title: "每年配息", h: 150 }));
    } else parts.push(miss(div.status === "fulfilled" ? "近 6 年沒有配息紀錄。" : "配息紀錄讀不到", div.reason));
    const hist = await raw("e/" + c + ".json").catch(() => null);
    if (hist && hist.rows && hist.rows.length > 1) parts.push(mini(hist.rows.map(r => +r[0].slice(4, 6) + "/" + +r[0].slice(6)), [{ n: "規模", v: hist.rows.map(r => (ok(r[1]) && ok(r[2]) ? r[1] * r[2] / 1e8 : null)), type: "bar", c: 7, unit: "億" }, { n: "受益權單位", v: hist.rows.map(r => (ok(r[1]) ? r[1] / 1e6 : null)), c: 2, unit: "百萬", axis: "r" }], { title: "規模變化", h: 160 }) + `<p class="sub">規模＝受益權單位 × 淨值，從 ${A.esc(hist.rows[0][0].slice(0, 4) + "/" + +hist.rows[0][0].slice(4, 6) + "/" + +hist.rows[0][0].slice(6))} 起每個交易日記錄一筆。</p>`);
    else parts.push(`<p class="sub">規模變化：從現在起每個交易日記錄一筆受益權單位與淨值，累積幾天後就會出現趨勢圖。</p>`);
    put(parts.join(""), "證交所・Yahoo 奇摩股市・FinMind");
  }

  /* ---------------- start ---------------- */
  function onStock() { if (!$("#dpStock .sdeep")) { if (!mount()) return; } show(TAB, false); }
  function init() {
    if (A) return; A = window.TWDash && window.TWDash.api; if (!A) return;
    A.subRoute("dpStock", "pan", () => TAB, k => { TAB = TABS.some(t => t[0] === k) ? k : "pan"; if (A.tabNow() === "dpStock") show(TAB, false); });
    document.addEventListener("twdash:stock", () => setTimeout(onStock, 0));
    document.addEventListener("twdash:tab", e => { if (e.detail === "dpStock") setTimeout(onStock, 0); else stopPan(); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && TAB === "pan" && A.tabNow() === "dpStock") render(false); else if (document.hidden) stopPan(); });
    if (A.tabNow() === "dpStock") onStock();
  }
  window.TWPro = { noneWhy, mini, table, warHTML, raw, memo, fm };
  if (window.TWDash) init(); else document.addEventListener("twdash:ready", init, { once: true });
})();
