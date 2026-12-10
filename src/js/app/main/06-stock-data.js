  /* ---------------- stock page: 融資融券, 股權分散, 本益比河流圖 ---------------- */
  const XT = new Map();
  /* the Worker first (7 seconds at most); when TWSE / TDCC refuse the Worker's servers, this browser asks them itself */
  const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  const nz = v => { const n = parseFloat(String(v == null ? "" : v).replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
  const wdays = n => { const out = []; let d = new Date(Date.now() + 8 * 3600e3); for (let k = 0; k < n; k++, d = new Date(d.getTime() - 864e5)) if (d.getUTCDay() % 6) out.push(d.toISOString().slice(0, 10).replace(/-/g, "")); return out; };
  const MGD = new Map();
  async function directMargin(code) {
    const rows = [];
    for (const ds of wdays(14)) {
      if (rows.length >= 8) break;
      let m = MGD.get(ds);
      if (m === undefined) {
        try {
          const j = await J(`https://www.twse.com.tw/rwd/zh/marginTrading/MI_MARGN?date=${ds}&selectType=STOCK&response=json`), t = Array.isArray(j.tables) ? j.tables.find(x => x && Array.isArray(x.data) && Array.isArray(x.fields) && x.fields[0] === "代號") : null;
          m = j.stat === "OK" && t ? Object.fromEntries(t.data.map(r => [String(r[0]).trim(), [nz(r[5]), nz(r[6]), nz(r[11]), nz(r[12])]])) : null;
          if (m) MGD.set(ds, m);
        } catch (e) { m = null; }
      }
      const r = m && m[code]; if (!r) continue;
      rows.unshift({ d: ds.slice(0, 4) + "-" + ds.slice(4, 6) + "-" + ds.slice(6), fin: r[1], finChg: r[1] - r[0], sht: r[3], shtChg: r[3] - r[2] });
    }
    if (!rows.length) throw new Error("no margin");
    return { code, rows };
  }
  async function directPe(code, n) {
    const yms = []; let d = new Date(Date.now() + 8 * 3600e3);
    for (let k = 0; k < n; k++) { yms.unshift(d.toISOString().slice(0, 7).replace("-", "")); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)); }
    const out = [];
    for (let i = 0; i < yms.length; i += 4) {
      const part = await Promise.all(yms.slice(i, i + 4).map(async ym => {
        try {
          const j = await J(`https://www.twse.com.tw/rwd/zh/afterTrading/BWIBBU?date=${ym}01&stockNo=${code}&response=json`);
          if (j.stat !== "OK" || !Array.isArray(j.data) || !Array.isArray(j.fields)) return [];
          const F = j.fields, f = k => F.findIndex(x => String(x).includes(k)), iD = f("日期"), iP = f("本益比"), iY = f("殖利率"), iB = f("淨值比");
          return j.data.map(r => { const m = String(r[iD]).match(/(\d+)\D+(\d+)\D+(\d+)/); if (!m) return null; const y = +m[1] < 1911 ? +m[1] + 1911 : +m[1];
            return [y + "-" + String(m[2]).padStart(2, "0") + "-" + String(m[3]).padStart(2, "0"), iP >= 0 ? nz(r[iP]) : null, iY >= 0 ? nz(r[iY]) : null, iB >= 0 ? nz(r[iB]) : null]; }).filter(Boolean);
        } catch (e) { return []; }
      }));
      part.forEach(a => out.push(...a));
    }
    if (!out.length) throw new Error("no pe");
    return { code, rows: out };
  }
  /* 集保 distribution through FinMind (CORS open): the latest week, 15 levels */
  async function directHolders(code) {
    const from = new Date(Date.now() + 8 * 3600e3 - 40 * 864e5).toISOString().slice(0, 10);
    const j = await J(`https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockHoldingSharesPer&data_id=${encodeURIComponent(code)}&start_date=${from}`), a = Array.isArray(j.data) ? j.data : [];
    if (!a.length) throw new Error("no holders");
    const date = a.reduce((m, r) => (r.date > m ? r.date : m), ""), low = r => { const t = String(r.HoldingSharesLevel); if (/more|以上/i.test(t)) return 1e9; const m = t.replace(/,/g, "").match(/\d+/); return m ? +m[0] : -1; };
    const L = a.filter(r => r.date === date && /\d/.test(String(r.HoldingSharesLevel)) && !/total|合計|差異/i.test(String(r.HoldingSharesLevel))).sort((x, y) => low(x) - low(y)).slice(0, 15).map((r, i) => ({ lv: i + 1, people: nz(r.people), shares: nz(r.unit), pct: nz(r.percent) }));
    if (L.length < 10) throw new Error("no holders");
    const sum = (x, y, k) => Math.round(L.filter(o => o.lv >= x && o.lv <= y).reduce((t, o) => t + (o[k] || 0), 0) * 100) / 100;
    return { code, date, levels: L, big1000: sum(15, 15, "pct"), big400: sum(12, 15, "pct"), small10: sum(1, 3, "pct"), bigPeople: sum(12, 15, "people"), totalPeople: sum(1, 15, "people") };
  }
  /* 上櫃 and 興櫃: TWSE's reports do not have them, FinMind does (the same open data, per stock, readable from the page) */
  const fmFrom = days => new Date(Date.now() + 8 * 3600e3 - days * 864e5).toISOString().slice(0, 10);
  const fmData = (ds, code, days) => J(`https://api.finmindtrade.com/api/v4/data?dataset=${ds}&data_id=${encodeURIComponent(code)}&start_date=${fmFrom(days)}`).then(j => { if (j.status && j.status !== 200) throw new Error(j.msg || "FinMind"); return Array.isArray(j.data) ? j.data : []; });
  async function fmMargin(code) {
    const a = (await fmData("TaiwanStockMarginPurchaseShortSale", code, 20)).slice(-8);
    if (!a.length) throw new Error("no margin");
    return { code, rows: a.map(r => ({ d: r.date, fin: +r.MarginPurchaseTodayBalance || 0, finChg: (+r.MarginPurchaseTodayBalance || 0) - (+r.MarginPurchaseYesterdayBalance || 0), sht: +r.ShortSaleTodayBalance || 0, shtChg: (+r.ShortSaleTodayBalance || 0) - (+r.ShortSaleYesterdayBalance || 0) })) };
  }
  async function fmPe(code, n) {
    const a = await fmData("TaiwanStockPER", code, n * 31 + 5);
    if (!a.length) throw new Error("no pe");
    return { code, rows: a.map(r => [r.date, r.PER > 0 ? +r.PER : null, ok(+r.dividend_yield) ? +r.dividend_yield : null, ok(+r.PBR) ? +r.PBR : null]) };
  }
  const OTCF = new Map();
  function otcFund(code) {
    if (!OTCF.has(code)) OTCF.set(code, (async () => {
      const out = {};
      const [pe, rev, inst] = await Promise.allSettled([fmData("TaiwanStockPER", code, 14), fmData("TaiwanStockMonthRevenue", code, 430), fmData("TaiwanStockInstitutionalInvestorsBuySell", code, 12)]);
      if (pe.status === "fulfilled" && pe.value.length) { const r = pe.value[pe.value.length - 1]; out.pe = r.PER > 0 ? +r.PER : NaN; out.yld = +r.dividend_yield; out.pb = +r.PBR; }
      if (rev.status === "fulfilled" && rev.value.length) {
        const a = rev.value, r = a[a.length - 1], ly = a.find(x => +x.revenue_year === +r.revenue_year - 1 && +x.revenue_month === +r.revenue_month);
        out.rev = +r.revenue / 1e8; out.ym = String(r.revenue_year - 1911) + String(r.revenue_month).padStart(2, "0"); out.yoy = ly && +ly.revenue > 0 ? (+r.revenue / +ly.revenue - 1) * 100 : NaN;
      }
      if (inst.status === "fulfilled" && inst.value.length) {
        const a = inst.value, day = a.reduce((m, r) => (r.date > m ? r.date : m), ""), ch = { f: 0, t: 0, d: 0, a: 0, date: day.replace(/-/g, "") };
        a.filter(r => r.date === day).forEach(r => { const v = ((+r.buy || 0) - (+r.sell || 0)) / 1000, n = String(r.name); if (/^Foreign/.test(n)) ch.f += v; else if (n === "Investment_Trust") ch.t += v; else if (/^Dealer/.test(n)) ch.d += v; });
        ch.a = ch.f + ch.t + ch.d; out.ch = ch;
      }
      if (!Object.keys(out).length) throw new Error("no data");
      return out;
    })().catch(e => { OTCF.delete(code); throw e; }));
    return OTCF.get(code);
  }
  const xtGet = (kind, code, q) => {
    const k = kind + ":" + code + (q || "");
    const mk = (DB.by.get(code) || {}).mkt;
    if (!XT.has(k) && (mk === "otc" || mk === "esb") && kind !== "holders") {
      XT.set(k, (kind === "margin" ? fmMargin(code) : fmPe(code, +((q || "").match(/m=(\d+)/) || [0, 12])[1])).catch(e => { XT.delete(k); throw e; }));
    }
    if (!XT.has(k)) {
      const direct = kind === "margin" ? () => directMargin(code) : kind === "pe" ? () => directPe(code, +((q || "").match(/m=(\d+)/) || [0, 12])[1]) : () => directHolders(code);
      XT.set(k, within(J(`${WORKER}/tw/${kind}?c=${encodeURIComponent(code)}${q || ""}`), 7000).catch(() => direct()).catch(e => { XT.delete(k); throw e; }));
    }
    return XT.get(k);
  };
  function stockExtras(code, tok) {
    const box = $("#dpStock"), rawPut = (cls, html, note) => { if (tok !== chartTok || code !== CODE) return; const c = $("." + cls, box); if (!c) return; TWDom.html($(".sxout", c), html); $(".sxn", c).textContent = note || ""; };
    const miss = m => `<p class="sub">${m}</p>`, s0 = DB.by.get(code);
    /* the data cards (融資融券, 股權分散, 本益比, 財報, 法人) are shown together: one 讀取中… until every one of them has its data, then they all appear at once */
    const GRP = ["smg", "shd", "spe", "sfin", "sinst"], need = new Set(GRP); let hold = false;
    const unhold = () => { if (!hold) return; hold = false; box.classList.remove("xhold"); $$(".xhmsg", box).forEach(n => TWDom.remove(n)); if (tok === chartTok && code === CODE) rise(GRP.map(c => $("." + c, box)).filter(Boolean), 70); };
    $$(".xhmsg", box).forEach(n => TWDom.remove(n)); box.classList.remove("xhold");
    GRP.forEach(c => rawPut(c, miss("載入中…")));
    if (!s0 || !/^\d{4,6}[A-Z]?$/.test(code)) return;
    { const first = $(".smg", box); if (first && first.parentElement) { hold = true; box.classList.add("xhold"); first.insertAdjacentHTML("beforebegin", `<div class="dcard xhmsg"><p class="sub">讀取中…</p></div>`); setTimeout(unhold, 9000); } }
    const put = (cls, html, note) => { rawPut(cls, html, note); if (hold && !/載入中…/.test(html)) { need.delete(cls); if (!need.size) setTimeout(unhold, 60); } };
    if (/^00/.test(code)) { put("smg", miss("沒有資料。")); put("spe", miss("沒有資料。")); }   /* ETFs have no margin trading and no P/E */
    else xtGet("margin", code).then(j => {
      const r = (j.rows || []).slice().reverse(), sg = v => (v > 0 ? "+" : "") + Number(v).toLocaleString("zh-TW");
      put("smg", `<div class="mgtbl"><div class="mgh"><span>日期</span><span>融資餘額</span><span>增減</span><span>融券餘額</span><span>增減</span><span>券資比</span></div>${r.map(x => `<div><span>${esc(x.d.slice(5).replace("-", "/"))}</span><span>${x.fin.toLocaleString("zh-TW")}</span><span class="${tone(x.finChg)}">${sg(x.finChg)}</span><span>${x.sht.toLocaleString("zh-TW")}</span><span class="${tone(x.shtChg)}">${sg(x.shtChg)}</span><span>${x.fin > 0 ? (x.sht / x.fin * 100).toFixed(1) + "%" : "—"}</span></div>`).join("")}</div>`, "單位：張");
    }, () => put("smg", miss("讀不到資料。")));
    xtGet("holders", code).then(j => {
      const L = j.levels || [], g = (a, b) => Math.round(L.filter(x => x.lv >= a && x.lv <= b).reduce((t, x) => t + (x.pct || 0), 0) * 100) / 100;
      const bands = [["10 張以下", g(1, 3)], ["10–50 張", g(4, 8)], ["50–200 張", g(9, 10)], ["200–400 張", g(11, 11)], ["400–1,000 張", g(12, 14)], ["1,000 張以上", g(15, 15)]], mx = Math.max(1, ...bands.map(b => b[1]));
      put("shd", `<div class="hdtiles"><div><span>千張大戶持股</span><b>${j.big1000.toFixed(2)}%</b></div><div><span>400 張以上</span><b>${j.big400.toFixed(2)}%</b></div><div><span>10 張以下散戶</span><b>${j.small10.toFixed(2)}%</b></div><div><span>股東人數</span><b>${Number(j.totalPeople).toLocaleString("zh-TW")}</b></div></div>${bands.map(([n, v]) => `<div class="hdrow"><span>${n}</span><span class="hdbar"><i style="width:${Math.max(1, Math.min(100, v)).toFixed(0)}%"></i></span><b>${v.toFixed(2)}%</b></div>`).join("")}`, String(j.date).slice(5).replace("-", "/") + " 週資料");
    }, () => put("shd", miss("讀不到資料。")));
    if (!/^00/.test(code)) peRiver(code, tok, put);
    finGlance(code, put); instGlance(code, put);
  }
  /* 三大法人買賣超 (last 10 trading days): FinMind, as the other cards on this page */
  const FMC = new Map();
  const fmGet = (ds, code, days) => {
    const k = ds + ":" + code; if (!FMC.has(k)) { const from = new Date(Date.now() + 8 * 3600e3 - days * 864e5).toISOString().slice(0, 10); FMC.set(k, J(`https://api.finmindtrade.com/api/v4/data?dataset=${ds}&data_id=${encodeURIComponent(code)}&start_date=${from}`).catch(e => { FMC.delete(k); throw e; })); }
    return FMC.get(k);
  };
  async function instGlance(code, put) {
    const miss = m => `<p class="sub">${m}</p>`;
    try {
      const a = ((await fmGet("TaiwanStockInstitutionalInvestorsBuySell", code, 24)).data || []), by = new Map();
      a.forEach(r => { const o = by.get(r.date) || { f: 0, t: 0, d: 0 }, v = (Number(r.buy) || 0) - (Number(r.sell) || 0), n = String(r.name);
        if (/^Foreign/.test(n)) o.f += v; else if (n === "Investment_Trust") o.t += v; else if (/^Dealer/.test(n)) o.d += v; by.set(r.date, o); });
      const days = [...by.keys()].sort().slice(-10).map(d => { const o = by.get(d), L = x => Math.round(x / 1000); return { d, f: L(o.f), t: L(o.t), dl: L(o.d), a: L(o.f + o.t + o.d) }; });
      if (days.length < 2) { put("sinst", miss("沒有資料。")); return; }
      const mx = Math.max(1, ...days.map(x => Math.abs(x.a))), c = v => (v > 0 ? "up" : v < 0 ? "down" : ""), n = v => (v > 0 ? "+" : "") + v.toLocaleString("zh-TW");
      const sum = k => days.reduce((t, x) => t + x[k], 0);
      put("sinst", `<div class="mgtbl itbl"><div class="mgh"><span>日期</span><span>外資</span><span>投信</span><span>自營商</span><span>合計</span><span></span></div>${days.slice().reverse().map(x => `<div><span>${esc(x.d.slice(5).replace("-", "/"))}</span><span class="${c(x.f)}">${n(x.f)}</span><span class="${c(x.t)}">${n(x.t)}</span><span class="${c(x.dl)}">${n(x.dl)}</span><b class="${c(x.a)}">${n(x.a)}</b><span class="ibar"><i class="${c(x.a)}" style="width:${Math.max(3, Math.abs(x.a) / mx * 100).toFixed(0)}%"></i></span></div>`).join("")}<div class="isum"><span>${days.length} 日合計</span><span class="${c(sum("f"))}">${n(sum("f"))}</span><span class="${c(sum("t"))}">${n(sum("t"))}</span><span class="${c(sum("dl"))}">${n(sum("dl"))}</span><b class="${c(sum("a"))}">${n(sum("a"))}</b><span></span></div></div>`, "單位：張");
      setTimeout(() => { rise($$(".sinst .mgtbl > div:not(.mgh)"), 30); $$(".sinst .ibar i").forEach(b => TWDom.animate(b, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 650, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" })); }, 30);
    } catch (e) { put("sinst", miss("讀不到資料。")); }
  }
  /* 財報速覽: the last 8 quarters of EPS, gross margin and operating margin (FinMind's quarterly statements; ETFs have none) */
  const FING = new Map();
  const finGet = code => {
    if (!FING.has(code)) {
      const from = new Date(Date.now() + 8 * 3600e3 - 800 * 864e5).toISOString().slice(0, 10);
      FING.set(code, J(`https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockFinancialStatements&data_id=${encodeURIComponent(code)}&start_date=${from}`).catch(e => { FING.delete(code); throw e; }));
    }
    return FING.get(code);
  };
  /* the opening intro reads the data cards of the stocks most likely opened first (the open one, holdings, top of the watchlist) so they open without 讀取中… */
  window.twPreStocks = async () => {
    const hold = (store.get("twlab-hold", []) || []).map(h => String(h.code));
    const codes = [...new Set([CODE, ...hold, ...LISTS.flat()].map(String))].filter(c => /^\d{4,6}[A-Z]?$/.test(c));   /* every watchlist, all five */
    const one = c => { const t = [fmGet("TaiwanStockInstitutionalInvestorsBuySell", c, 24)]; if (!/^00/.test(c)) t.push(xtGet("margin", c), xtGet("pe", c, "&m=12"), finGet(c)); t.push(xtGet("holders", c)); return Promise.allSettled(t); };
    for (let i = 0; i < codes.length; i += 4) await Promise.all(codes.slice(i, i + 4).map(one));
  };
  async function finGlance(code, put) {
    const miss = m => `<p class="sub">${m}</p>`;
    if (/^00/.test(code)) { put("sfin", miss("沒有資料。")); return; }
    try {
      const a = ((await finGet(code)).data || []), by = {};
      a.forEach(r => { (by[r.date] = by[r.date] || {})[r.type] = Number(r.value); });
      const qs = Object.keys(by).sort().slice(-8).map(d => { const o = by[d], rev = o.Revenue; return { d, eps: o.EPS, gm: rev > 0 && Number.isFinite(o.GrossProfit) ? o.GrossProfit / rev * 100 : null, om: rev > 0 && Number.isFinite(o.OperatingIncome) ? o.OperatingIncome / rev * 100 : null }; }).filter(q => Number.isFinite(q.eps));
      if (qs.length < 2) { put("sfin", miss("沒有資料。")); return; }
      const qn = d => { const m = +d.slice(5, 7); return d.slice(2, 4) + "Q" + Math.ceil(m / 3); };
      const W = 250, H = 156, L = 14, R = 14, T = 26, B = 24, n = qs.length, step = (W - L - R) / n, cx = i => L + step * (i + .5);
      const panel = (title, vals, kind, unit) => {
        const ok2 = vals.filter(v => v != null), lo = Math.min(...ok2), hi = Math.max(...ok2);
        const base = kind === "col" ? Math.min(0, lo) : lo - (hi - lo || 1) * .35, top = kind === "col" ? Math.max(0, hi) : hi + (hi - lo || 1) * .2, span = top - base || 1;
        const y = v => T + (H - T - B) * (1 - (v - base) / span), y0 = y(kind === "col" ? 0 : base);
        const lab = (v, i, x, yy, cls) => `<text class="fin-v ${cls || ""}" x="${x.toFixed(1)}" y="${(yy - 6).toFixed(1)}" text-anchor="middle">${v.toFixed(unit ? 1 : 2)}${unit}</text>`;
        let g = "";
        if (kind === "col") {
          g += `<line class="fin-ax" x1="${L}" x2="${W - R}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}"/>`;
          g += vals.map((v, i) => { if (v == null) return ""; const yy = y(v), up = v >= 0, h = Math.max(2, Math.abs(yy - y0)), x = cx(i) - step * .3; return `<g class="fin-b"><rect class="${up ? "fin-up" : "fin-dn"}" x="${x.toFixed(1)}" y="${(up ? y0 - h : y0).toFixed(1)}" width="${(step * .6).toFixed(1)}" height="${h.toFixed(1)}" rx="3" style="transform-origin:${cx(i).toFixed(1)}px ${y0.toFixed(1)}px"><title>${qn(qs[i].d)}：${v.toFixed(2)} 元</title></rect>${n <= 6 || i % 2 === (n - 1) % 2 ? lab(v, i, cx(i), up ? y0 - h : y0 + h + 14, up ? "" : "dn") : ""}</g>`; }).join("");
        } else {
          const pts = vals.map((v, i) => v == null ? null : [cx(i), y(v)]).filter(Boolean);
          g += `<line class="fin-ax" x1="${L}" x2="${W - R}" y1="${(H - B).toFixed(1)}" y2="${(H - B).toFixed(1)}"/>`;
          g += `<path class="fin-area" d="M${pts[0][0].toFixed(1)},${(H - B).toFixed(1)} ${pts.map(q => "L" + q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ")} L${pts[pts.length - 1][0].toFixed(1)},${(H - B).toFixed(1)}Z"/>`;
          g += `<polyline class="fin-line" fill="none" points="${pts.map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ")}"/>`;
          /* value labels: latest, highest, first and lowest, in that order; one that would sit on top of another is left out */
          const named = [];
          [n - 1, vals.indexOf(hi), 0, vals.indexOf(lo)].forEach(i => { if (i >= 0 && vals[i] != null && !named.includes(i) && named.every(j => Math.abs(cx(i) - cx(j)) >= 36 || Math.abs(y(vals[i]) - y(vals[j])) >= 13)) named.push(i); });
          g += vals.map((v, i) => v == null ? "" : `<g class="fin-b"><circle class="fin-dot${i === n - 1 ? " last" : ""}" cx="${cx(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i === n - 1 ? 4 : 2.8}"><title>${qn(qs[i].d)}：${v.toFixed(1)}%</title></circle>${named.includes(i) ? lab(v, i, cx(i), y(v)) : ""}</g>`).join("");
        }
        const xl = qs.map((q, i) => (n <= 6 || i % 2 === (n - 1) % 2) ? `<text class="fin-q" x="${cx(i).toFixed(1)}" y="${H - 7}" text-anchor="middle">${qn(q.d)}</text>` : "").join("");
        return `<div class="finp"><h4>${title}</h4><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">${g}${xl}</svg></div>`;
      };
      put("sfin", `<div class="fqgrid">${panel("EPS（元）", qs.map(q => q.eps), "col", "")}${panel("毛利率", qs.map(q => q.gm), "line", "%")}${panel("營業利益率", qs.map(q => q.om), "line", "%")}</div>`, "近 " + qs.length + " 季");
      setTimeout(() => {
        $$(".fqgrid .fin-line:not([data-a])").forEach(l => { l.dataset.a = "1"; l.setAttribute("pathLength", "1"); l.style.strokeDasharray = "1"; TWDom.animate(l, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: "cubic-bezier(.215,.61,.355,1)", fill: "backwards" }); });
        $$(".fqgrid .fin-area:not([data-a])").forEach(a => { a.dataset.a = "1"; TWDom.animate(a, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 250, fill: "backwards" }); });
        $$(".fqgrid .fin-b").forEach((b, i) => { if (b.dataset.a) return; b.dataset.a = "1"; TWDom.animate(b, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 80 * (i % 8) + 200, fill: "backwards" }); });
        $$(".fqgrid rect.fin-up:not([data-a]), .fqgrid rect.fin-dn:not([data-a])").forEach((r, i) => { r.dataset.a = "1"; TWDom.animate(r, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 650, delay: 70 * (i % 8), easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }); });
      }, 30);
    } catch (e) { put("sfin", miss("讀不到資料。")); }
  }
  async function peRiver(code, tok, put) {
    const miss = m => `<p class="sub">${m}</p>`;
    try {
      const j = await xtGet("pe", code, "&m=12"), pes = (j.rows || []).filter(r => r[1] > 0);
      if (pes.length < 30) { put("spe", miss("沒有資料。")); return; }
      const px = new Map(); let ms = monthsBack(12);
      for (let i = 0; i < ms.length; i++) {
        if (tok !== chartTok) return;
        const key = `twh:${code}:${ms[i]}`, cached = i > 0 && store.get(key, null);
        let rows = []; try { rows = await histMonth(code, ms[i], i > 0); } catch (e) {}
        rows.forEach(r => px.set(String(r[0]).replace(/\D/g, ""), r[4]));
        if (!cached && i < ms.length - 1) await wait(500);
      }
      const pts = pes.map(r => ({ d: r[0].replace(/-/g, ""), pe: r[1], p: px.get(r[0].replace(/-/g, "")) })).filter(x => x.p > 0).map(x => ({ ...x, eps: x.p / x.pe }));
      if (pts.length < 30) { put("spe", miss("沒有資料。")); return; }
      const sorted = pts.map(x => x.pe).sort((a, b) => a - b), q = f => sorted[Math.min(sorted.length - 1, Math.floor(f * (sorted.length - 1)))];
      const lv = [[.1, "低"], [.3, ""], [.5, "中"], [.7, ""], [.9, "高"]].map(([f, n]) => ({ f, n, m: q(f) }));
      const all = pts.flatMap(x => [x.p, ...lv.map(l => l.m * x.eps)]), lo = Math.min(...all) * .97, hi = Math.max(...all) * 1.03, W = 640, H = 230, X = i => 8 + i / (pts.length - 1) * (W - 16), Y = v => 8 + (hi - v) / (hi - lo) * (H - 24);
      const cur = pts[pts.length - 1], rank = Math.round(sorted.filter(v => v <= cur.pe).length / sorted.length * 100);
      const cols = [1, 2, 3, 4, 5].map(n => `var(--band-${n})`);
      put("spe", `<svg class="river" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="本益比河流圖">${lv.map((l, k) => `<polyline fill="none" style="stroke:${cols[k]}" stroke-width="1.4" opacity=".85" points="${pts.map((x, i) => `${X(i).toFixed(1)},${Y(l.m * x.eps).toFixed(1)}`).join(" ")}"/>`).join("")}<polyline class="rvline" fill="none" stroke-width="2.2" points="${pts.map((x, i) => `${X(i).toFixed(1)},${Y(x.p).toFixed(1)}`).join(" ")}"/></svg>
        <div class="rvleg">${lv.map((l, k) => `<span><i style="background:${cols[k]}"></i>${l.m.toFixed(1)} 倍${l.n ? "（" + l.n + "）" : ""}</span>`).join("")}<span><i class="rvk"></i>股價</span></div>
        <p class="sub">目前本益比 ${cur.pe.toFixed(1)} 倍，在近 12 個月的區間裡高過約 ${rank}% 的日子。每條線是「近 12 個月這個本益比 × 當時每股盈餘」，只是歷史參考，不代表會漲或跌。</p>`, `${pts.length} 個交易日`);
    } catch (e) { put("spe", miss("讀不到資料。")); }
  }

  /* ---------------- 提問 (one question about the stock that is open) ---------------- */
  const ASK = { code: "" };
  async function askRun(q) {
    const box = $("#dpStock"), out = $(".askout", box), inp = $(".askin", box), go = $(".askform .aigo", box), code = CODE, s = DB.by.get(code), cs = barsOf(code);
    q = String(q || "").trim(); if (q.length < 2) return;
    if (!s || !cs || cs.length < 30) { out.insertAdjacentHTML("afterbegin", `<p class="runmsg sub warn">這檔的歷史資料還不夠，無法回答。</p>`); return; }
    if (!DB.live) { out.insertAdjacentHTML("afterbegin", `<p class="runmsg sub warn">讀不到資料。</p>`); return; }
    if (ASK.code !== code) { TWDom.html(out, ""); ASK.code = code; }
    $$(".runmsg", out).forEach(x => TWDom.remove(x));
    const item = document.createElement("div"); item.className = "askitem";
    TWDom.html(item, `<div class="askq">${esc(q)}</div><div class="aska"><div class="aiwait"><i></i><i></i><i></i><i></i><i></i></div></div>`);
    out.insertBefore(item, out.firstChild); inp.value = ""; go.disabled = true;
    try {
      await Promise.all([loadFund(), loadChip()]);
      const r = await TWDom.fetch(WORKER + "/tw/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ d: DEVICE, code, name: s.name, q, facts: facts(cs) }) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.a) throw new Error(aiLimitMsg(j) || (j && j.error && /[一-鿿]/.test(j.error.message || "") ? j.error.message : "暫時沒有回應，過幾分鐘再試"));
      TWDom.html($(".aska", item), `<p>${esc(j.a)}</p>${j.news && j.news.length ? `<details class="pmmore"><summary>參考的新聞</summary><div class="newslist">${newsHTML(j.news, null)}</div></details>` : ""}`);
    } catch (e) {
      TWDom.html($(".aska", item), `<p class="sub warn">${/[一-鿿]/.test(e.message || "") ? esc(e.message) : "連不到分析服務，請稍後再試。"}</p>`);
    }
    go.disabled = false;
    resSet("ask:" + code, out.innerHTML);
  }
  function askRestore(code) {
    const out = $("#dpStock .askout"); if (!out) return;
    const o = resGet("ask:" + code); TWDom.html(out, o && o.v ? o.v : ""); ASK.code = code;
  }

