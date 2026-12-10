/* TWstock 研究室: research tools that work on real closing data and on what the user enters in this browser.
   持股風險   holdings (kept only in this browser), P&L at the latest price, concentration by stock and industry,
              correlation and beta against 0050 from daily bars, a market −20% stress test and three rebalancing plans.
   交易日誌   trades (kept only in this browser): win rate, payoff, profit factor, expectancy, streaks, hold time of
              winners vs losers, trades without a stop or against the plan, and rules derived only from the record.
   技術情境   daily and weekly structure for one stock: support, resistance, trend line, moving averages, momentum,
              and bull / range / bear scenarios with the conditions that make or break each one (not a forecast).
   策略回測   four rule sets on up to 36 months of daily bars, signals on the close and fills at the next open,
              fees, tax and slippage, in-sample vs out-of-sample, buy-and-hold for comparison, CSV export.
   同業比較   P/E, P/B, yield and revenue growth side by side, with the industry so non-comparable rows stand out.
   敏感度     a small free-cash-flow model with three cases and a discount-rate × growth grid (no probabilities).
   事件日曆   events with source and the hypothesis to check, a weekly checklist, fact and guess kept apart.
   提示詞     the 12 research prompts, filled in with this page's data, ready to copy into Claude.
   Nothing here places orders or promises a result. */
(function () {
  "use strict";
  let A = null;                                       /* twmain's shared helpers, set on twdash:ready */
  const box = () => document.getElementById("dpLab");
  const $ = (s, r = box()) => (r ? r.querySelector(s) : null);
  const $$ = (s, r = box()) => (r ? Array.from(r.querySelectorAll(s)) : []);
  const ok = Number.isFinite;
  const r2 = v => (ok(v) ? Math.round(v * 100) / 100 : null);
  const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const today = () => { const d = new Date(Date.now() + 8 * 3600e3); return d.toISOString().slice(0, 10); };
  const dayNum = s => Date.parse(String(s).replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3") + "T00:00:00Z") / 864e5;
  const iso = ds => ds.slice(0, 4) + "-" + ds.slice(4, 6) + "-" + ds.slice(6);
  const K = { hold: "twlab-hold", cash: "twlab-cash", pref: "twlab-pref", trades: "twlab-trades", events: "twlab-events", tool: "twlab-tool", dcf: "twlab-dcf", bt: "twlab-bt", peers: "twlab-peers", mc: "twlab-mc", check: "twlab-check" };
  const get = (k, d) => A.store.get(k, d), set = (k, v) => { A.store.set(k, v); if (k === K.hold) document.dispatchEvent(new Event("twlab:hold")); };

  const TOOLS = [
    ["hold", "持股風險", "集中度、相關性、β、市場下跌 20% 壓力測試與再平衡比較", "#5"],
    ["journal", "交易日誌", "勝率、盈虧比、獲利因子、持有時間與違反規則的交易", "#6"],
    ["tech", "技術情境", "日線＋週線的支撐壓力、趨勢線與偏多／盤整／偏空條件", "#2"],
    ["bt", "策略回測", "含手續費、證交稅、滑價，樣本內外分開看", "#4"],
    ["mc", "時光機", "拿過去 N 天的真實走勢隨機重播一萬次：先碰停利、先碰停損、還是都沒碰到", "#4+"],
    ["pnl", "損益日曆", "持股每天的損益用月曆熱度顯示，點一天看當天每檔的貢獻", "#7"],
    ["peer", "同業比較", "本益比、淨值比、殖利率、營收年增並排，標出不可比", "#9"],
    ["dcf", "敏感度分析", "保守／基準／樂觀三種假設與折現率×成長率表", "#10"],
    ["cal", "事件日曆", "財報、法說、股東會：日期、來源、要驗證的假設", "#11"],
    ["prompt", "提示詞", "12 個研究提示詞，自動帶入本頁資料，一鍵複製", "#1–12"],
  ];

  /* ---------------- shared data ---------------- */
  const IND_NAME = { "01": "水泥", "02": "食品", "03": "塑膠", "04": "紡織纖維", "05": "電機機械", "06": "電器電纜", "08": "玻璃陶瓷", "09": "造紙", "10": "鋼鐵", "11": "橡膠", "12": "汽車", "14": "建材營造", "15": "航運", "16": "觀光餐旅", "17": "金融保險", "18": "貿易百貨", "19": "綜合", "20": "其他", "21": "化學", "22": "生技醫療", "23": "油電燃氣", "24": "半導體", "25": "電腦及週邊", "26": "光電", "27": "通信網路", "28": "電子零組件", "29": "電子通路", "30": "資訊服務", "31": "其他電子", "35": "綠能環保", "36": "數位雲端", "37": "運動休閒", "38": "居家生活" };
  const INDUSTRY = { map: null, busy: null };
  function loadIndustry() {
    if (INDUSTRY.map) return Promise.resolve(INDUSTRY.map);
    if (INDUSTRY.busy) return INDUSTRY.busy;
    INDUSTRY.busy = A.J("https://openapi.twse.com.tw/v1/opendata/t187ap03_L").then(rows => {
      const m = new Map();
      rows.forEach(x => { const c = String(x["公司代號"] || "").trim(), k = String(x["產業別"] || "").trim().padStart(2, "0"); if (c) m.set(c, IND_NAME[k] || ("產業 " + k)); });
      INDUSTRY.map = m; return m;
    }, () => { INDUSTRY.map = new Map(); return INDUSTRY.map; });
    return INDUSTRY.busy;
  }
  const industryOf = (code, manual) => manual || (/^00/.test(code) ? "ETF" : INDUSTRY.map && INDUSTRY.map.get(code)) || "未知";
  const nameOf = code => { const s = A.DB.by.get(code); return s ? s.name : code; };
  const priceOf = h => (ok(h.px) && h.px > 0 ? h.px : (A.DB.by.get(h.code) || {}).price);

  /* daily bars for `months` months, finished months cached by twmain; spaced out so TWSE does not refuse us */
  const BARS = new Map();
  async function bars(code, months, onStep) {
    const key = code + ":" + months, hit = BARS.get(key);
    if (hit) return hit;
    if (!A.DB.live) { const cs = await A.loadHist(code); return cs || []; }
    const ms = A.monthsBack(months);
    let out = [];
    for (let i = ms.length - 1; i >= 0; i--) {
      const cached = i > 0 && A.store.get(`twh:${code}:${ms[i]}`, null);
      if (!cached) await A.wait(650);
      try { out = out.concat(await A.histMonth(code, ms[i], i > 0)); } catch (e) { /* skip a month TWSE refused */ }
      onStep && onStep(ms.length - i, ms.length);
    }
    out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    out = out.filter((c, i) => !i || c[0] !== out[i - 1][0]);
    if (out.length) BARS.set(key, out);
    return out;
  }

  /* ---------------- small drawing helpers (figures draw themselves when shown) ---------------- */
  function drawIn(scope) {
    const root = scope || box(); if (!root || !box().classList.contains("on")) return;
    $$(".lbar i", root).forEach((b, i) => TWDom.animate(b, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 600, delay: 120 + i * 50, easing: "cubic-bezier(.2,.9,.3,1)", fill: "backwards" }));
    $$("path.ldraw", root).forEach((p, i) => { const L = p.getTotalLength ? p.getTotalLength() : 0; if (!L) return; p.style.strokeDasharray = L; TWDom.animate(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 1000, delay: 250 + i * 200, easing: "ease-out", fill: "backwards" }); });
    $$(".lheat td[data-v]", root).forEach((c, i) => TWDom.animate(c, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100 + i * 25, fill: "backwards" }));
    A.rise($$(".lrise", root), 50, 60);
  }
  const away = new WeakMap(), drawn = new WeakSet();   /* each figure redraws whenever it is scrolled back into view (away for 0.1 s or more) */
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { const f = e.target; if (!e.isIntersecting) { if (!(window.twShifting && window.twShifting())) away.set(f, performance.now()); return; } const w = away.get(f); away.delete(f); if (!drawn.has(f) || (w && performance.now() - w >= 100)) { drawn.add(f); drawIn(f); } }), { threshold: 0.2 }) : null;
  function watchIn(root) { if (!root) return; if (io) $$(".lfig", root).forEach(f => io.observe(f)); else drawIn(root); }
  const bar = (v, max, cls) => `<span class="lbar"><i class="${cls || ""}" style="width:${Math.max(0, Math.min(100, max ? v / max * 100 : 0)).toFixed(1)}%"></i></span>`;
  function lineSVG(series, opt = {}) {
    const W = 640, H = opt.h || 200, P = 30, all = series.flatMap(s => s.v.filter(ok));
    if (all.length < 2) return "";
    let lo = Math.min(...all), hi = Math.max(...all); if (hi === lo) { hi += 1; lo -= 1; }
    const n = Math.max(...series.map(s => s.v.length)), X = i => P + i / Math.max(1, n - 1) * (W - P - 6), Y = v => 8 + (hi - v) / (hi - lo) * (H - 26);
    const ticks = [lo, (lo + hi) / 2, hi].map(v => `<line class="gridl" x1="${P}" x2="${W - 6}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="0" y="${(Y(v) + 4).toFixed(1)}">${opt.fmt ? opt.fmt(v) : A.fmt(v, 0)}</text>`).join("");
    const paths = series.map(s => `<path class="ldraw ${s.cls}" d="${s.v.map((v, i) => (ok(v) ? (i && ok(s.v[i - 1]) ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1) : "")).join("")}"/>`).join("");
    const base = ok(opt.base) && opt.base > lo && opt.base < hi ? `<line class="lbase" x1="${P}" x2="${W - 6}" y1="${Y(opt.base)}" y2="${Y(opt.base)}"/>` : "";
    const split = ok(opt.split) ? `<line class="lsplit" x1="${X(opt.split)}" x2="${X(opt.split)}" y1="4" y2="${H - 16}"/><text x="${X(opt.split) + 4}" y="${H - 4}">樣本外 →</text>` : "";
    return `<svg class="lfig" viewBox="0 0 ${W} ${H}" role="img" aria-label="${A.esc(opt.label || "")}">${ticks}${base}${split}${paths}</svg>`;
  }
  const kv = (k, v, t) => `<div class="snap lrise"><span>${k}</span><b class="${t || ""}">${v}</b></div>`;
  const note = t => "";   /* explanations are not shown (the user asked for none) */
  const csvCell = v => { const s = String(v == null ? "" : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  function download(name, text) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); TWDom.remove(a); }, 500);
  }
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }

  /* ---------------- costs (Taiwan cash equities) ---------------- */
  function prefs() { return Object.assign({ fee: 0.1425, disc: 1, minFee: 20, slip: 0.1, tol: 20 }, get(K.pref, {})); }
  const taxOf = code => (/^00/.test(code) ? 0.1 : 0.3);

