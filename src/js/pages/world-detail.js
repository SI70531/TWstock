/* TWstock: 總覽 → 國際行情: a card opens into a panel under its row with the chart, the period's numbers and what the gauge is. */
(() => {
  "use strict";
  let A;
  const { $, $$ } = TWU;
  const EASE = "cubic-bezier(.215,.61,.355,1)", DUR = () => 750 * ((window.TWSet && window.TWSet.k()) || 1);
  const { esc } = TWU;
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const dg = r => (r.s === "^TNX" ? 3 : /^(KRW|JPY)$/.test(r.cur) && !/^\^|=/.test(r.s) ? 0 : 2);
  const { fmt } = TWU;
  const pct = v => (Number.isFinite(v) ? (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + "%" : "—");
  const tpe = (ms, withDate) => { const t = new Date(ms + 8 * 3600e3).toISOString(); return (withDate ? +t.slice(5, 7) + "/" + +t.slice(8, 10) + " " : "") + t.slice(11, 16); };
  /* ---------- what each gauge is, in plain words (shown when a card is opened) ---------- */
  const FUT = "指數期貨是用指數當標的的合約，幾乎整天都在交易，所以現貨收盤後，它的漲跌常被當成隔天開盤的預告。";
  const DESC = {
    "^DJI": ["30 檔美國大型績優股組成，用股價（不是市值）加權，歷史最悠久。", "偏傳統產業、金融與消費，漲跌比 S&P 500 慢，常被新聞當作「美股」的代名詞。"],
    "^GSPC": ["500 檔美國大型股，按市值加權，涵蓋美國股市約八成市值。", "最常用來代表美股整體表現，也是外資判斷風險氣氛的主要指標。"],
    "^IXIC": ["那斯達克交易所全部上市公司，科技股比重很高（蘋果、微軟、輝達等）。", "它漲得比道瓊多，通常代表資金偏好科技與成長股，台股電子股常跟著連動。"],
    "^SOX": ["30 檔美國上市的半導體公司（輝達、博通、超微等）。", "台股半導體與 AI 供應鏈很常跟著它走，前一晚大漲大跌，隔天台股電子股常有反應。"],
    "ES=F": [FUT, "對應 S&P 500，美股盤後最常被拿來看市場情緒。"],
    "^VIX": ["預期未來 30 天 S&P 500 會震盪多大，又叫恐慌指數。", "數字越高代表越恐慌，大跌時會快速飆升；一般 20 以下算平靜，30 以上市場偏緊張。注意它「漲」是壞消息。"],
    "^TNX": ["美國 10 年期公債殖利率，等於借錢給美國政府十年的年利率。", "利率越高，債券越有吸引力，對成長股、科技股的估值越不利；它急升時，股市常承壓。"],
    "DX-Y.NYB": ["美元對歐元、日圓、英鎊等六種主要貨幣的強弱。", "美元走強時，資金常回流美國，新興市場（包括台股）較容易遇到外資賣超。"],
    "^N225": ["東京交易所 225 檔大型股，按股價加權，出口與電子股影響大。", "日圓貶值常讓日經上漲（出口股獲利變好）；它也是亞洲早盤的重要風向。"],
    "TWD=X": ["1 美元可以換多少新台幣。", "數字越大新台幣越貶值；外資賣超台股時，台幣常跟著貶。"],
    "TSM": ["台積電在美國上市的存託憑證（1 單位 = 5 股普通股）。", "台股夜間休市時，它的漲跌是隔天台積電開盤最重要的參考。"],
    "NVDA": ["全球 AI 晶片龍頭。", "它的財報與股價常帶動台灣 AI 伺服器與半導體供應鏈（台積電、廣達、緯創等）。"],
    "CL=F": ["WTI 原油期貨，國際油價的主要指標。", "油價上漲會推升通膨與運輸成本，也影響塑化、航運類股。"],
  };
  const descOf = s => DESC[s] || ["這是 Yahoo Finance 提供的行情。", ""];

  /* ---------- a line chart with a value axis, a time axis and a pointer read-out; used by the opened card ---------- */
  function chart(wrap, animate) {
    const r = wrap.__r; if (!r) return;
    const svg = $("svg", wrap), tip = $(".bstip", wrap);
    const p = r.pts || [], W = wrap.clientWidth; if (!(W > 60) || p.length < 2) { TWDom.html(svg, ""); return; } wrap.__w = W;
    const H = wrap.classList.contains("gbsmall") ? 200 : 240, pl = 58, pr = 12, pt = 12, pb = 24, pw = W - pl - pr, ph = H - pt - pb, base = wrap.__base;
    let lo = Math.min(...p.map(x => x[1]), Number.isFinite(base) ? base : Infinity), hi = Math.max(...p.map(x => x[1]), Number.isFinite(base) ? base : -Infinity); const pad = (hi - lo) * .08 || 1; lo -= pad; hi += pad;
    const t0 = p[0][0], t1 = p[p.length - 1][0], X = t => pl + (t - t0) / (t1 - t0 || 1) * pw, Y = v => pt + (hi - v) / (hi - lo) * ph, cls = tone(r.last - (Number.isFinite(base) ? base : p[0][1])), d = r.d != null ? r.d : dg(r);
    const nice = x => { const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e; }, vs = nice((hi - lo) / 4);
    let grid = ""; for (let v = Math.ceil(lo / vs) * vs; v <= hi; v += vs) grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="gl"/><text x="${pl - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" class="gt">${fmt(v, vs < 1 ? Math.min(3, d + 1) : 0)}</text>`;
    const long = t1 - t0 > 36 * 3600, nT = Math.max(2, Math.min(6, Math.floor(pw / 90)));
    for (let i = 0; i <= nT; i++) { const t = t0 + (t1 - t0) * i / nT, x = X(t); grid += `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === nT ? "end" : "middle"}" class="gt">${long ? tpe(t * 1000, true).split(" ")[0] : tpe(t * 1000)}</text>`; }
    if (Number.isFinite(base)) grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" class="gz"/>`;
    const ln = p.map((x, k) => (k ? "L" : "M") + X(x[0]).toFixed(1) + " " + Y(x[1]).toFixed(1)).join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H);
    TWDom.html(svg, `${grid}<g class="gbln"><path d="${ln}L${X(t1).toFixed(1)} ${H - pb}L${X(t0).toFixed(1)} ${H - pb}Z" class="ar ${cls}"/><path d="${ln}" class="ln ${cls}"/></g><circle cx="${X(t1).toFixed(1)}" cy="${Y(p[p.length - 1][1]).toFixed(1)}" r="4" class="dt ${cls}"/><g class="bshv" opacity="0"><line y1="${pt}" y2="${H - pb}"/><circle r="4" class="${cls}"/></g>`);
    wrap.__geo = { lo, hi, pl, pr, pt, pb, H, W, d };
    if (!wrap.dataset.on) {
      wrap.dataset.on = "1";
      const hv = e => {
        const q = wrap.__r, P = q && q.pts, g0 = wrap.__geo; if (!P || P.length < 2 || !g0) return;
        const rc = svg.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - rc.left - g0.pl) / Math.max(1, rc.width - g0.pl - g0.pr))), a = P[0][0], b = P[P.length - 1][0], tt = a + (b - a) * f;
        let k = 0, bd = Infinity; P.forEach((x, i) => { const dd = Math.abs(x[0] - tt); if (dd < bd) { bd = dd; k = i; } });
        const g = $(".bshv", svg); if (!g) return;
        const x = g0.pl + (P[k][0] - a) / (b - a || 1) * (g0.W - g0.pl - g0.pr), y = g0.pt + (g0.hi - P[k][1]) / (g0.hi - g0.lo) * (g0.H - g0.pt - g0.pb);
        g.setAttribute("opacity", "1"); const l = $("line", g); l.setAttribute("x1", x); l.setAttribute("x2", x); const c = $("circle", g); c.setAttribute("cx", x); c.setAttribute("cy", y);
        TWDom.hide(tip, false); tip.textContent = tpe(P[k][0] * 1000, (b - a) > 36 * 3600) + "　" + fmt(P[k][1], g0.d); const tw = tip.offsetWidth; tip.style.left = Math.max(4, Math.min(g0.W - tw - 4, x - tw / 2)) + "px";
      };
      const off = () => { const g = $(".bshv", svg); if (g) g.setAttribute("opacity", "0"); TWDom.hide(tip, true); };
      wrap.addEventListener("pointermove", hv); wrap.addEventListener("pointerdown", hv); wrap.addEventListener("pointerleave", off); wrap.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") off(); });
    }
    TWDom.hide(tip, true);
    if (animate && !(window.TWSet && window.TWSet.calm())) { const g = $(".gbln", svg); if (g) TWDom.animate(g, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: DUR(), easing: EASE }); }
  }
  /* ---------- a card opens into a panel right under its row: chart, the day's numbers and what the gauge is ---------- */
  function detHTML(r) {
    const p = r.pts || [], ys = p.map(x => x[1]), d = r.d, hi = ys.length ? Math.max(...ys) : NaN, lo = ys.length ? Math.min(...ys) : NaN;
    const chg = Number.isFinite(r.prev) && r.prev > 0 ? (r.last / r.prev - 1) * 100 : NaN, [what, how] = descOf(r.s), span = "近一個月";
    const tile = (t, v, c) => `<div><span>${t}</span><b class="${c || ""}">${v}</b></div>`;
    return `<div class="gbdh"><div><span class="gbnm">${esc(r.n)}・${esc(r.s)}</span><b class="gbv">${fmt(r.last, d)}</b><i class="gbp ${tone(r.pct)}">${pct(r.pct)}</i><span class="sub">${r.at ? tpe(r.at, true) + " 更新" : ""}${r.open ? "・交易中" : ""}</span></div><button type="button" class="chip gbx" aria-label="關閉">收起</button></div>
      <div class="gbdc"><div class="gbbig bscw gbsmall" data-s="${esc(r.s)}"><svg class="bsc" aria-hidden="true"></svg><div class="bstip" hidden></div></div>
      <div class="gbdt">${tile("前一日收盤", fmt(r.prev, d))}${tile(span + "最高", fmt(hi, d), "up")}${tile(span + "最低", fmt(lo, d), "down")}${tile(span + "漲跌", pct(chg), tone(chg))}</div></div>
      <div class="gbdd"><p><b>這是什麼</b>${esc(what)}</p>${how ? `<p><b>怎麼看</b>${esc(how)}</p>` : ""}</div>`;
  }
  function openDet(cell, r, animate) {
    const scope = $("#dpOverview"), old = $(".gbdet", scope), same = old && old.dataset.s === r.s;
    $$(".wdcell[aria-expanded=true]").forEach(c => c.setAttribute("aria-expanded", "false"));
    if (same && animate) { WD = ""; window.twCollapse(old, () => TWDom.remove(old)); return null; }
    if (old) TWDom.remove(old);
    /* under the end of the clicked row, inside the grid: no card changes size or place */
    const grid = cell.parentElement, cells = $$(".wdcell", grid), cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(" ").length), row = Math.floor(cells.indexOf(cell) / cols), after = cells[Math.min(cells.length - 1, (row + 1) * cols - 1)];
    const det = document.createElement("div"); det.className = "gbdet"; det.dataset.s = r.s; TWDom.html(det, detHTML(r));
    det.addEventListener("click", e => { if (e.target.closest(".gbx")) { cell.setAttribute("aria-expanded", "false"); WD = ""; window.twCollapse(det, () => TWDom.remove(det)); } });
    after.after(det); cell.setAttribute("aria-expanded", "true");
    const w = $(".gbbig", det); w.__r = r; w.__base = r.prev;
    if (animate) window.twExpand(det);
    chart(w, animate);
    if (animate) det.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return det;
  }
  let WD = "";
  function wdRow(s) {
    const r = (window.TWWd || []).find(x => (x.symbol || x.name) === s); if (!r || !Array.isArray(r.hist) || r.hist.length < 2) return null;
    const pts = r.hist.filter(x => x[1] > 0), prev = pts.length > 1 ? pts[pts.length - 2][1] : NaN;
    return { s: r.symbol || r.name, n: r.name, last: r.last, prev, pct: r.changePct, at: (r.asOfTaipei ? Date.parse(r.asOfTaipei.replace(" ", "T") + ":00+08:00") : 0), open: false, pts, d: /殖利率/.test(r.name) ? 3 : r.last >= 1000 ? 0 : 2 };
  }
  function wire() {
    const ov = $("#dpOverview");
    ov.addEventListener("click", e => {
      const c = e.target.closest(".wdcell"); if (!c || e.target.closest(".gbdet")) return;
      const r = wdRow(c.dataset.s); if (!r) return; const d = openDet(c, r, true); WD = d ? r.s : "";
    });
    ov.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("wdcell")) { e.preventDefault(); e.target.click(); } });
    /* the 國際行情 grid is rewritten on every refresh: an opened card opens again */
    document.addEventListener("twwd:paint", () => { if (!WD) return; const c = $(`#dpOverview .wdcell[data-s="${CSS.escape(WD)}"]`), r = wdRow(WD); if (c && r) openDet(c, r, false); else WD = ""; });
  }
  function init() {
    A = window.TWDash && window.TWDash.api; if (!A || !$("#dpOverview")) return;
    wire();
    let t = 0; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { const w = $("#dpOverview .gbdet .gbbig"); if (w) chart(w, false); }, 150); });
  }
  if (window.TWDash && window.TWDash.api) init(); else document.addEventListener("twdash:ready", init, { once: true });
})();
