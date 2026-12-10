  /* ---------------- overview board: distribution, movers, volume, watchlist heat map, pre-market summary ---------------- */
  let PMN = null, boardSig = "";
  function paintBoard() {
    const box = $("#dpOverview .board"); if (!box) return;
    if (!DB.list.length) { if (DB.failed) {  } return; }
    const live = DB.list.filter(s => ok(s.price) && s.price > 0 && ok(s.pct)), liq = live.filter(s => s.vol >= 500 && s.mkt !== "esb");
    const sig = live.length + ":" + live.reduce((a, s) => a + s.pct, 0).toFixed(1) + ":" + (PMN ? PMN.at : 0) + ":" + WATCH.join();
    const first = !boardSig; if (sig === boardSig) return; boardSig = sig;
    /* distribution: ≤-9, -9..-6, -6..-3, -3..0, 0, 0..3, 3..6, 6..9, ≥9 */
    const B = DIST;
    const cnt = B.map(b => live.filter(s => b[1](s.pct)).length), mx = Math.max(1, ...cnt);
    if ($(".bd-bars", box)) { $(".bd-n", box).textContent = `${fmt(live.length)} 檔`;
    TWDom.html($(".bd-bars", box), B.map((b, i) => `<button type="button" class="bd-col" data-dist="${i}" aria-label="漲跌幅 ${b[0]}：${cnt[i]} 檔，點一下在股票清單列出"><span class="bd-c">${fmt(cnt[i])}</span><i class="bd-b ${b[2]}" style="--h:${(cnt[i] / mx * 100).toFixed(1)}%"></i><span class="bd-l">${b[0]}</span></button>`).join("")); }
    const row = (s, v, t) => `<button type="button" class="bd-row" data-code="${esc(s.code)}"><span class="bd-nm"><b>${esc(s.name)}</b><i>${esc(s.code)}</i></span><span class="bd-px">${fmt(s.price, dig(s.price))}</span><span class="bd-v ${t}">${v}</span></button>`;
    const up = liq.slice().sort((a, b) => b.pct - a.pct).slice(0, 15), dn = liq.slice().sort((a, b) => a.pct - b.pct).slice(0, 15), vol = live.slice().sort((a, b) => b.vol - a.vol).slice(0, 10), vmx = vol.length ? vol[0].vol : 1;
    TWDom.html($(".bd-up .bd-list"), up.map(s => row(s, pct(s.pct), "up")).join(""));
    TWDom.html($(".bd-down .bd-list"), dn.map(s => row(s, pct(s.pct), "down")).join(""));
    { const lu = live.filter(s => s.pct >= 9.4).sort((x, y) => y.vol - x.vol), ld = live.filter(s => s.pct <= -9.4).sort((x, y) => y.vol - x.vol), lc = $("#dpOverview .bd-lim"), lr = (s, t, tg) => `<button type="button" class="bd-row" data-code="${esc(s.code)}"><span class="bd-nm"><b>${esc(s.name)}</b><i>${esc(s.code)}</i></span><span class="bd-px">${fmt(s.price, dig(s.price))}</span><span class="bd-v ${t}">${tg}</span></button>`;
      if (lc) { $(".bd-n", lc).textContent = `漲停 ${lu.length}・跌停 ${ld.length}`; TWDom.html($(".bd-list", lc), lu.length || ld.length ? lu.map(s => lr(s, "up", "漲停")).join("") + ld.map(s => lr(s, "down", "跌停")).join("") : `<p class="sub">目前沒有漲停或跌停的股票。</p>`); } }
    TWDom.html(($("#dpOverview .bd-vol .bd-list") || {}), vol.map(s => `<button type="button" class="bd-row bd-vrow" data-code="${esc(s.code)}" style="--w:${(s.vol / vmx * 100).toFixed(1)}%"><span class="bd-nm"><b>${esc(s.name)}</b><i>${esc(s.code)}</i></span><span class="bd-px ${tone(s.chg)}">${pct(s.pct)}</span><span class="bd-v">${fmt(s.vol)}</span></button>`).join(""));
    const a = PMN && PMN.analysis;
    TWDom.html(($(".bd-pmout", box) || {}), a ? `<div class="bd-call"><span class="aitag ${/高/.test(a.call) ? "up" : /低/.test(a.call) ? "down" : ""}">${esc(a.call)}</span><span class="sub">預測 ${esc(String(PMN.day).slice(5).replace("-", "/"))} 開盤・${esc(a.gap || "")}</span>${a.close && a.close.call ? `<span class="aitag ${/紅/.test(a.close.call) ? "up" : /黑/.test(a.close.call) ? "down" : ""}">${esc(a.close.call)}</span><span class="sub">收盤 ${esc(a.close.range || "")}</span>` : ""}</div><p class="bd-head">${esc(a.headline || "")}</p>
      ${Array.isArray(a.picks) && a.picks.length ? `<div class="bd-picks">${a.picks.slice(0, 8).map(x => `<button type="button" class="bd-row" data-code="${esc(x.code)}"><span class="bd-nm"><b>${esc(x.name)}</b><i>${esc(x.code)}</i></span><span class="bd-px">${esc(x.tag || "")}</span><span class="bd-v ${/買|續抱/.test(x.action || "") ? "up" : /賣|減/.test(x.action || "") ? "down" : ""}">${esc(actFor(x.code, x.action || ""))}</span></button>`).join("")}</div>` : ""}<div class="bd-ch">${["開高", "平盤", "開低"].map(k => `<div><span>${k}</span><b class="${k === "開高" ? "up" : k === "開低" ? "down" : ""}">${esc((a.chances || {})[k] || "—")}</b></div>`).join("")}</div>` : `<p class="sub">05:30 自動產生。</p>`);
    if (first || cur === "dpOverview") boardIn(box, first);
  }
  /* the reading over a distribution bar: how many, and the busiest stocks in that bucket */
  function distTip(e) {
    const card = e.currentTarget, col = e.target.closest && e.target.closest(".bd-col");
    let tip = $(".bdtip", card);
    if (!col) { if (tip) TWDom.hide(tip, true); return; }
    if (!tip) { tip = document.createElement("div"); tip.className = "hmtip bdtip"; card.appendChild(tip); }
    const b = DIST[+col.dataset.dist], list = DB.list.filter(x => ok(x.price) && x.price > 0 && ok(x.pct) && b[1](x.pct));
    const top = list.slice().sort((a, c) => c.vol - a.vol).slice(0, 5);
    TWDom.html(tip, `<b>漲跌幅 ${esc(b[0])}${/~/.test(b[0]) ? "%" : ""} <em>${fmt(list.length)} 檔</em></b>${top.length ? `<ul>${top.map(x => `<li><span>${esc(x.name)}</span><em class="${tone(x.chg)}">${pct(x.pct)}</em></li>`).join("")}</ul>` : ""}<p>點一下在股票清單列出全部</p>`);
    TWDom.hide(tip, false);
    const r = card.getBoundingClientRect(), cr = col.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.transform = `translate(${Math.round(clamp(cr.left - r.left + cr.width / 2 - w / 2, 6, r.width - w - 6))}px, ${Math.round(Math.max(6, cr.top - r.top + 24))}px)`;
  }
  /* bars grow from the baseline, list rows slide in one after another, tiles pop in */
  function boardIn(box, full) {
    $$(".bd-b", box).forEach((b, i) => TWDom.animate(b, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 700, delay: full ? 150 + i * 60 : 0, easing: "cubic-bezier(.2,.9,.3,1.1)", fill: "backwards" }));
    if (!full) return;
    $$(".bd-row", box).forEach((r, i) => TWDom.animate(r, [{ opacity: 0, transform: "translateX(-8px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: 250 + (i % 8) * 45, fill: "backwards" }));
    $$(".bd-vrow", box).forEach((r, i) => TWDom.animate(r, [{ backgroundSize: "0% 100%" }, { backgroundSize: "var(--w) 100%" }], { duration: 900, delay: 400 + i * 60, easing: "ease-out", fill: "backwards" }));
    $$(".bd-tile", box).forEach((t, i) => TWDom.animate(t, [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 300 + i * 50, easing: "cubic-bezier(.2,.9,.3,1.3)", fill: "backwards" }));
  }

  /* ---------------- index cards: intraday sparklines and a detail chart (Yahoo Taiwan through the Worker) ---------------- */
  const CH = {};                                   /* "k:r" → chart data */
  const IXV = { k: null, r: "tick" };
  const usOpen = () => { const m = taipei().mins; return m >= 21 * 60 + 30 || m < 5 * 60; };
  const sessOpen = k => { const S = window.TWSet; return isFut(k) ? (S ? S.live("fut", 90000, marketOpen() || nightOpen()) : marketOpen() || nightOpen()) : /^(dji|spx|ixic|sox)$/.test(k) ? (S ? S.live("us", 6 * 60000, S.usOpen()) : usOpen()) : marketOpen(); };
  /* when Yahoo's chart service has nothing for a US index, the Worker's month of daily closes stands in for the chart */
  function histChart(it, r) {
    const h = it && it.hist; if (!h || h.length < 3) return null;
    const pts = h.map(x => [x[0], x[1], 0, null, null, null]), v = h.map(x => x[1]);
    return { k: it.k, r, name: it.name, prev: v[0], last: v[v.length - 1], open: NaN, high: Math.max(...v), low: Math.min(...v), volume: NaN, pts, synthetic: true };
  }
  async function loadChart(k, r) {
    const j = await J(`${WORKER}/tw/chart?k=${k}&r=${r}`);
    if (j && Array.isArray(j.pts)) {
      /* no intraday series: draw the daily closes instead */
      CH[k + ":" + r] = j;
      if (r === "tick" && j.pts.length < 2 && !CH[k + ":sday"]) loadChart(k, "day").then(dj => { if (dj && dj.pts && dj.pts.length > 2) { CH[k + ":sday"] = dj; paintSparks(); } }).catch(() => null);
    }
    return CH[k + ":" + r];
  }
  async function loadCharts(first) {
    if (!first && TWDom.hidden(document)) { setTimeout(() => loadCharts(false), 5000); return; }
    await Promise.all(IDX.map(i => (first || sessOpen(i.k) || !CH[i.k + ":tick"] ? loadChart(i.k, "tick").catch(() => null) : null)));
    paintSparks(); if (first && cur === "dpOverview") drawSpark();
    if (IXV.k && IXV.r === "tick" && sessOpen(IXV.k)) ixPaint(false);
    setTimeout(() => loadCharts(false), marketOpen() ? 60000 : nightOpen() ? 120000 : 600000);
  }
  function paintSparks() {
    IDX.forEach(i => {
      let svg = $(`.ixcard[data-k="${i.k}"] .spark`), tk = CH[i.k + ":tick"], sd = CH[i.k + ":sday"], d = (tk && tk.pts && tk.pts.length > 1 ? tk : null) || (sd ? { pts: sd.pts.slice(-30).map(h => [h[0], h[1]]), prev: sd.pts[Math.max(0, sd.pts.length - 30)][1] } : null) || (i.hist && i.hist.length > 2 ? { pts: i.hist.map(h => [h[0], h[1]]), prev: i.hist[0][1] } : null); if (!svg || !d || d.pts.length < 2) return;
      /* an open futures session whose last trade was a while ago: carry the last price on to now, so the line keeps running like the number does */
      if (isFut(i.k) && sessOpen(i.k) && d === tk) { const nowS = Math.floor(Date.now() / 1000), L = d.pts[d.pts.length - 1]; if (nowS - L[0] > 120) d = { pts: d.pts.concat([[nowS, L[1]]]), prev: d.prev }; }
      const sg = d.pts.length + ":" + d.pts[d.pts.length - 1][1] + ":" + d.prev + ":" + d.pts[0][0] + ":" + Math.floor(d.pts[d.pts.length - 1][0] / 60); if (svg.dataset.sg === sg) return; svg.dataset.sg = sg;
      { const card = svg.closest(".ixcard"); let ax = $(".spax", card); if (!ax) { ax = document.createElement("div"); ax.className = "spax"; TWDom.html(ax, "<span></span><span></span>"); card.appendChild(ax); } const L = axLabels(d.pts); ax.children[0].textContent = L[0]; ax.children[1].textContent = L[1]; }
      const ys = d.pts.map(p => p[1]), base = ok(d.prev) ? d.prev : ys[0], lo = Math.min(base, ...ys), hi = Math.max(base, ...ys), span = hi - lo || 1, n = ys.length - 1;
      const Y = v => (26 - (v - lo) / span * 24).toFixed(1);
      /* a single-colour line (red when the day is above yesterday's close, green when below) */
      $$(".cd", svg).forEach(x => TWDom.remove(x));
      let pth = $("path", svg); if (!pth) { pth = document.createElementNS("http://www.w3.org/2000/svg", "path"); svg.appendChild(pth); }
      pth.setAttribute("d", ys.map((v, k) => (k ? "L" : "M") + (k / n * 76).toFixed(2) + " " + Y(v)).join(""));
      const b = $(".spbase", svg); b.setAttribute("y1", Y(base)); b.setAttribute("y2", Y(base));
      svg.setAttribute("class", "spark up");
      if (!svg.dataset.drawn) { svg.dataset.drawn = "1"; pth.setAttribute("pathLength", "1"); window.twSparkIn && window.twSparkIn(svg.closest(".ixcard")); }
    });
    if (!paintSparks.busy && $(".ixcard.ixwait:not([data-shown])")) { paintSparks.busy = true; try { paintIdx(); } finally { paintSparks.busy = false; } }   /* a card was waiting for its line: show number and line together now */
  }
  /* the detail panel sits right under the row of the card that was opened */
  function ixPlace(panel, k) {
    const grid = $("#dpOverview .ixgrid"), cards = $$(".ixcard", grid), i = cards.findIndex(c => c.dataset.k === k); if (i < 0) return;
    const cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(" ").length), last = Math.min(cards.length - 1, (Math.floor(i / cols) + 1) * cols - 1);
    panel.style.gridColumn = "1 / -1"; panel.style.marginTop = "0"; cards[last].after(panel);
  }
  addEventListener("resize", () => { const p = $("#dpOverview .ixdetail"); if (p && !TWDom.hidden(p) && IXV.k) ixPlace(p, IXV.k); });
  function ixOpen(k) {
    const panel = $("#dpOverview .ixdetail");
    $$(".ixcard").forEach(c => c.setAttribute("aria-expanded", "false"));
    if (IXV.k === k && !TWDom.hidden(panel)) { IXV.k = null; window.twCollapse ? window.twCollapse(panel, () => { if (!IXV.k) TWDom.hide(panel, true); }) : (TWDom.hide(panel, true)); return; }
    const wasHidden = TWDom.hidden(panel); IXV.k = k; IXV.r = (IDX.find(i => i.k === k) || {}).us ? "3mo" : "tick"; ixPlace(panel, k); TWDom.hide(panel, false);
    $(`.ixcard[data-k="${k}"]`).setAttribute("aria-expanded", "true");
    ixPaint(true);
    if ((wasHidden || panel.__run) && window.twExpand) window.twExpand(panel);
    panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  /* warm the chart data as soon as the pointer reaches a card, so the panel has something to draw the moment it opens */
  const ixWarm = e => { const c = e.target.closest && e.target.closest(".ixcard"); if (!c) return; const k = c.dataset.k, it = IDX.find(i => i.k === k); if (!it) return; const r = it.us ? "3mo" : "tick", key = k + ":" + (r === "tick" ? "tick" : "day"); if (!CH[key] && !ixWarm.p[key]) { ixWarm.p[key] = 1; Promise.resolve().then(() => loadChart(k, r === "tick" ? "tick" : "day")).catch(() => {}).finally(() => { delete ixWarm.p[key]; }); } };
  ixWarm.p = {}; ["pointerover", "pointerdown", "touchstart"].forEach(t => document.addEventListener(t, ixWarm, { capture: true, passive: true }));
  async function ixPaint(animate) {
    const panel = $("#dpOverview .ixdetail"), k = IXV.k, r = IXV.r; if (!k || TWDom.hidden(panel)) return;
    const it = IDX.find(i => i.k === k), key = k + ":" + (r === "tick" ? "tick" : "day");
    if (!CH[key] || (r !== "tick" && !CH[key].pts.length)) { TWDom.html(panel, `<p class="sub">載入走勢…</p>`); try { await loadChart(k, r === "tick" ? "tick" : "day"); } catch (e) { const syn = histChart(it, r); if (syn) CH[key] = syn; else { TWDom.html(panel, `<p class="sub">走勢讀不到，請稍後再試。</p>`); return; } } }
    if (IXV.k !== k || IXV.r !== r) return;
    const d = CH[key], pts = r === "tick" ? d.pts : d.pts.slice(r === "3mo" ? -66 : -250);
    const z = ok(it.z) ? it.z : d.last, y = ok(it.y) ? it.y : d.prev, ch = z - y, t = tone(ch), dg = 2;
    const sessName = isFut(k) ? (nightOpen() || (taipei().mins < 525) ? "夜盤（15:00 起）" : "日盤（08:45 起）") : "當日（09:00–13:30）";
    const vol = isFut(k) ? (ok(it.v) || ok(d.volume) ? fmt(ok(d.volume) ? d.volume : it.v) + " 口" : "—") : ok(d.volume) ? fmt(d.volume / 1e8, 1) + " 億股" : "—";
    const kv = (a, b, c) => `<div class="snap ixkv"><span>${a}</span><b class="${c || ""}">${b}</b></div>`;
    TWDom.html(panel, `
      <div class="ixdhead"><div><h3>${esc(it.name)}<em class="ixen">${it.en}</em>${it.label ? " (" + esc(it.label.replace(/^臺指期\s*/, "")) + ")" : ""}</h3>
          <div class="ixdnow"><b class="big ${t}">${ok(z) ? fmt(z, dg) : "—"}</b><span class="${t}">${ok(ch) ? `${arrow(ch)} ${fmt(Math.abs(ch), dg)} (${pct(ch / y * 100)})` : ""}</span><span class="sub">${esc(twStamp(it))}</span></div></div>
        <div class="chips">${[["tick", sessName.replace(/（.*/, "") + "走勢"], ["3mo", "日線 3 個月"], ["1y", "日線 1 年"]].map(([v, l]) => `<button type="button" class="chip" data-ixr="${v}" aria-pressed="${v === r}">${l}</button>`).join("")}
          <button type="button" class="btn ixclose" aria-label="關閉">×</button></div></div>
      <div class="ixdbody"><div class="ixdchart">${ixSVG(pts, r === "tick" ? y : null, r, k)}<p class="sub ixread"></p></div>
        <div class="ixdstats">${kv("開盤", ok(d.open) ? fmt(d.open, dg) : "—")}${kv("最高", ok(it.h) ? fmt(it.h, dg) : ok(d.high) ? fmt(d.high, dg) : "—", "up")}${kv("最低", ok(it.l) ? fmt(it.l, dg) : ok(d.low) ? fmt(d.low, dg) : "—", "down")}
          ${kv(isFut(k) ? "參考價" : "昨收", ok(y) ? fmt(y, dg) : "—")}${kv("振幅", ok(d.high) && ok(d.low) && ok(y) ? pct((d.high - d.low) / y * 100).replace("+", "") : "—")}${kv("成交量", vol)}
          ${isFut(k) && ok(d.limitUp) ? kv("漲停／跌停", `${fmt(d.limitUp, 0)}／${fmt(d.limitDown, 0)}`) : ""}${r !== "tick" && pts.length > 1 ? kv("區間漲跌", pct((pts[pts.length - 1][1] / pts[0][1] - 1) * 100), tone(pts[pts.length - 1][1] - pts[0][1])) + kv("區間最高", fmt(Math.max(...pts.map(p => p[1])), 0), "up") + kv("區間最低", fmt(Math.min(...pts.map(p => p[1])), 0), "down") : ""}</div></div>${IXDESC[k] ? `<div class="ixdesc"><p><b>這是什麼</b>${esc(IXDESC[k][0])}</p><p><b>怎麼看</b>${esc(IXDESC[k][1])}</p></div>` : ""}`);
    ixHover(panel, pts, r);
    if (animate) ixAnimate(panel);
  }
  /* what each index card is, in plain words (shown in the opened panel) */
  const IXDESC = {
    t00: ["臺灣證券交易所所有上市股票按市值加權計算的指數，也就是一般說的「大盤」。", "台積電等大型權值股佔比很高，所以大盤漲跌常由少數幾檔大公司決定；看它要搭配成交量與法人買賣超。"],
    fut: ["以加權指數為標的的期貨（台指期，代號 TX），日盤 08:45–13:45，夜盤 15:00 到隔天 05:00。", "夜盤時現貨休市，它的漲跌是預告隔天開盤的重要線索；它和加權指數的差距叫價差，期貨比現貨貴是正價差。"],
    o00: ["櫃檯買賣中心（上櫃）所有股票的指數，以中小型公司、生技與電子零組件為主。", "它比加權指數更能反映中小型股和散戶資金的氣氛；兩者走勢分歧時，常代表資金集中在大型股。"],
    exf: ["以電子類股指數為標的的期貨（電子期，代號 EXF），因為台股電子股佔大盤近七成。", "成交量比台指期小很多，一小時沒成交很常見；它的漲跌反映市場對電子與半導體股的看法。"],
    dji: ["道瓊工業指數：30 檔美國大型績優股，以股價加權，歷史最悠久。", "偏傳統產業、金融與消費，波動比那斯達克小；時間以台北時間顯示，美股收盤是清晨約 04:00–05:00。"],
    spx: ["標普 500：500 檔美國大型股，按市值加權，涵蓋美國股市約八成市值。", "最常用來代表美股整體；外資判斷全球風險氣氛、決定台股買賣超時常參考它。"],
    ixic: ["那斯達克綜合指數：那斯達克交易所全部上市公司，科技股比重很高。", "漲跌多半由蘋果、微軟、輝達等科技巨頭帶動，台股電子股常跟著連動。"],
    sox: ["費城半導體指數：30 檔美國上市的半導體公司（輝達、博通、超微等）。", "台股半導體與 AI 供應鏈很常跟著它走，前一晚大漲大跌，隔天台股電子股常有反應。"],
  };
  function ixSVG(pts, base, r, k) {
    const W = 760, H = 300, PL = 62, PR = 12, PT = 12, PB = 26;
    if (pts.length < 2) return `<p class="mempty">${r === "tick" ? "這個時段還沒有成交。" : "沒有資料。"}</p>`;
    const ys = pts.map(p => p[1]), lo0 = Math.min(...ys, ok(base) ? base : Infinity), hi0 = Math.max(...ys, ok(base) ? base : -Infinity), pad = (hi0 - lo0) * 0.08 || 1, lo = lo0 - pad, hi = hi0 + pad;
    /* the session's own time span for the intraday chart, so a morning line only fills part of the width */
    let x0 = pts[0][0], x1 = pts[pts.length - 1][0];
    if (r === "tick") { const d0 = new Date((pts[0][0] + 8 * 3600) * 1000), mid = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate()) / 1000 - 8 * 3600, h = d0.getUTCHours();
      if (isFut(k) && h >= 15) { x0 = mid + 15 * 3600; x1 = mid + 29 * 3600; } else if (isFut(k)) { x0 = mid + 8.75 * 3600; x1 = mid + 13.75 * 3600; } else { x0 = mid + 9 * 3600; x1 = mid + 13.5 * 3600; } }
    const X = (p, i) => PL + (r === "tick" ? (p[0] - x0) / (x1 - x0) : i / (pts.length - 1)) * (W - PL - PR), Y = v => PT + (hi - v) / (hi - lo) * (H - PT - PB);
    const ticks = [0, 1, 2, 3].map(j => lo + pad + (hi0 - lo0) * j / 3);
    const xl = r === "tick" ? [0, 0.25, 0.5, 0.75, 1].map(f => { const ts = x0 + (x1 - x0) * f, d = new Date((ts + 8 * 3600) * 1000); return [PL + f * (W - PL - PR), String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0")]; })
      : [0, 0.33, 0.66, 1].map(f => { const p = pts[Math.round(f * (pts.length - 1))], d = new Date((p[0] + 8 * 3600) * 1000); return [PL + f * (W - PL - PR), (d.getUTCMonth() + 1) + "/" + d.getUTCDate()]; });
    const line = pts.map((p, i) => `${i ? "L" : "M"}${X(p, i).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(""), last = pts[pts.length - 1];
    const up = ok(base) ? last[1] >= base : last[1] >= pts[0][1];
    const area = line + `L${X(last, pts.length - 1).toFixed(1)} ${H - PB}L${X(pts[0], 0).toFixed(1)} ${H - PB}Z`;
    return `<svg class="ixfig ${up ? "up" : "down"}" viewBox="0 0 ${W} ${H}" role="img" aria-label="走勢圖">
      <g class="ixbk">${ticks.map(v => `<line class="gridl" x1="${PL}" x2="${W - PR}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${PL - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${fmt(v, 0)}</text>`).join("")}
        ${xl.map(([x, l]) => `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle">${l}</text>`).join("")}
        ${ok(base) ? `<line class="ixbase" x1="${PL}" x2="${W - PR}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}"/>` : ""}</g>
      <path class="ixarea" d="${area}"/><path class="ixline" d="${line}"/>
      <g class="ixcur" style="display:none"><line class="ixvl" y1="${PT}" y2="${H - PB}"/><circle r="4"/></g>
      <rect class="ixhit" x="${PL}" y="${PT}" width="${W - PL - PR}" height="${H - PT - PB}" fill="transparent"/></svg>`;
  }
  function ixHover(panel, pts, r) {
    const svg = $(".ixfig", panel), read = $(".ixread", panel); if (!svg) return;
    const g = $(".ixcur", svg), vl = $(".ixvl", svg), dot = $("circle", svg), line = $(".ixline", svg), txt = read.textContent;
    const segs = line.getAttribute("d").match(/[ML][^ML]+/g).map(s => s.slice(1).trim().split(" ").map(Number));
    const move = e => {
      const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 760;
      let i = 0, best = Infinity; segs.forEach((s, j) => { const dd = Math.abs(s[0] - x); if (dd < best) { best = dd; i = j; } });
      const p = pts[i], d = new Date((p[0] + 8 * 3600) * 1000);
      g.style.display = ""; vl.setAttribute("x1", segs[i][0]); vl.setAttribute("x2", segs[i][0]); dot.setAttribute("cx", segs[i][0]); dot.setAttribute("cy", segs[i][1]);
      read.textContent = (r === "tick" ? String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0") : `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`) + `　${fmt(p[1], 2)}` + (p[2] ? `　量 ${fmt(p[2])}` : "");
    };
    svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", () => { g.style.display = "none"; read.textContent = txt; });
  }
  /* backdrop (grid, axis, reference line) first, then the line draws from left to right, then the shaded area and the figures */
  function ixAnimate(panel) {
    const svg = $(".ixfig", panel);
    if (svg) {
      $$(".ixbk > *", svg).forEach((el, i) => TWDom.animate(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: i * 25, fill: "backwards" }));
      const ln = $(".ixline", svg), L = ln.getTotalLength(), t0 = 350;
      ln.style.strokeDasharray = L; TWDom.animate(ln, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 1100, delay: t0, easing: "ease-out", fill: "backwards" });
      TWDom.animate($(".ixarea", svg), [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: t0 + 1000, fill: "backwards" });
    }
    rise($$(".ixkv", panel), 50, 300);
  }

