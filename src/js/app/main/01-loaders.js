  /* ---------------- loaders: closing data from TWSE open data ---------------- */
  function setList(list, live, date) {
    DB.list = list; DB.by = new Map(list.map(s => [s.code, s])); DB.live = live; DB.date = date || DB.date;
  }
  /* every listed stock at the close. Two TWSE sources are read side by side and the newer one wins:
     the exchange's own daily report (MI_INDEX, same evening) and the open-data copy (STOCK_DAY_ALL, often a day late).
     Stocks without a trade that day are kept (price shown as —) so every listed code can still be searched. */
  const mk = (code, name, price, chg, open, high, low, lots) => {
    const prev = ok(price) && ok(chg) ? price - chg : NaN;
    return { code: String(code).trim(), name: String(name).trim(), price, prev, chg: ok(chg) ? chg : 0, pct: prev ? chg / prev * 100 : 0, open, high, low, vol: ok(lots) ? lots : 0 };
  };
  async function listOpenData() {
    const rows = await J("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL");
    let date = "";
    const list = rows.map(x => { if (!date && x.Date) date = ymd(x.Date);
      return mk(x.Code, x.Name, num(x.ClosingPrice), num(x.Change), num(x.OpeningPrice), num(x.HighestPrice), num(x.LowestPrice), Math.round(num(x.TradeVolume) / 1000)); });
    return { list, date };
  }
  async function listDaily() {
    const t = taipei(), start = new Date(+t.ymd.slice(0, 4), +t.ymd.slice(4, 6) - 1, +t.ymd.slice(6));
    if (t.mins < 14 * 60 + 30) start.setDate(start.getDate() - 1);       /* today's report appears after about 14:30 */
    for (let back = 0; back < 6; back++) {
      const d = new Date(start.getTime() - back * 864e5); if (d.getDay() % 6 === 0) continue;
      const ds = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
      const j = await J(`https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date=${ds}&type=ALLBUT0999&response=json`);
      const tb = (j.tables || []).find(x => Array.isArray(x.fields) && x.fields.includes("證券代號") && x.fields.includes("收盤價") && (x.data || []).length > 100);
      if (j.stat !== "OK" || !tb) { await wait(400); continue; }
      const f = k => tb.fields.findIndex(x => x.includes(k)), iC = f("證券代號"), iN = f("證券名稱"), iV = f("成交股數"), iO = f("開盤價"), iH = f("最高價"), iL = f("最低價"), iZ = f("收盤價"), iS = f("漲跌(+/-)"), iD = f("漲跌價差");
      const list = tb.data.map(r => { const sign = /-|－|green/.test(String(r[iS])) ? -1 : 1;
        return mk(r[iC], r[iN], num(r[iZ]), sign * Math.abs(num(r[iD]) || 0), num(r[iO]), num(r[iH]), num(r[iL]), Math.round(num(r[iV]) / 1000)); });
      idxFromReport(j, ds);
      return { list, date: ds };
    }
    throw new Error("no daily report");
  }
  /* 上櫃 and 興櫃 at the close, through the Worker (TPEx open data cannot be read by pages on other sites) */
  async function listOTC() {
    /* published every 10 minutes by the "OTC list" GitHub Actions job (TPEx refuses both the page and the Worker) */
    let j = null;
    try { j = await J("https://raw.githubusercontent.com/SI70531/TWstock/data/otc.json"); } catch (e) { j = await J(`${WORKER}/tw/otc`); }
    if (j && j.ind && typeof j.ind === "object") INDMAP = j.ind;
    return (j.list || []).map(([c, n, z, ch, o, h, l, v, m]) => Object.assign(mk(c, n, z == null ? NaN : z, ch == null ? NaN : ch, o == null ? NaN : o, h == null ? NaN : h, l == null ? NaN : l, v), { mkt: m }))
      .filter(s => s.code && s.name);
  }
  async function loadList() {
    const otc = listOTC().catch(() => []);
    const got = (await Promise.allSettled([listDaily(), listOpenData()])).filter(r => r.status === "fulfilled" && r.value.list.length > 100).map(r => r.value);
    if (!got.length) throw new Error("no list");
    got.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.list.length - a.list.length));
    const best = got[0], names = new Map(best.list.map(s => [s.code, s]));
    got.slice(1).forEach(g => g.list.forEach(s => { if (!names.has(s.code)) names.set(s.code, Object.assign(s, { price: NaN, chg: 0, pct: NaN, vol: 0, stale: true })); }));
    (await Promise.race([otc, wait(6000).then(() => [])])).forEach(s => { if (!names.has(s.code)) names.set(s.code, s); });
    setList([...names.values()].filter(s => s.code && s.name), true, best.date);
  }
  /* TAIEX at the close (used until the Worker supplies intraday values), from the index table of the same daily report as the stock list.
     openapi.twse.com.tw is not used for this: it sends no CORS header, so a page cannot read it. */
  function idxFromReport(j, ds) {
    const r = (j.tables || []).flatMap(t => t.data || []).find(x => x[0] === "發行量加權股價指數"), it = IDX[0];
    if (!r || it.rt) return;
    const z = num(r[1]), d = (/-|－|green/.test(String(r[2])) ? -1 : 1) * Math.abs(num(r[3]));
    if (ok(z)) Object.assign(it, { z, y: ok(d) ? z - d : NaN, h: NaN, l: NaN, tm: "", src: "收盤 " + shortDay(ds) });
  }
  /* TAIEX and turnover by day: rows [yyyymmdd, 億股, 億元, 萬筆, index, change]; finished months are kept in this browser */
  async function loadMonth(ym, finished) {
    const key = "twdash-m-" + ym, hit = finished && store.get(key, null);
    if (hit && hit.length) return hit;
    const j = await J(`https://www.twse.com.tw/rwd/zh/afterTrading/FMTQIK?date=${ym}01&response=json`);
    if (j.stat !== "OK" || !Array.isArray(j.data)) return [];
    const rows = j.data.map(r => [ymd(r[0]), num(r[1]) / 1e8, num(r[2]) / 1e8, num(r[3]) / 1e4, num(r[4]), num(r[5])]).filter(r => r[0] && r[4] > 0);
    if (finished && rows.length) store.set(key, rows);
    return rows;
  }
  const monthsBack = n => { const now = new Date(), out = []; for (let i = 0; i < n; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push(d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0")); } return out; };
  async function loadMarket() {
    const out = [];
    const ms = monthsBack(4);
    for (let i = 0; i < ms.length; i++) {
      if (i && !store.get("twdash-m-" + ms[i], null)) await wait(450);
      try { out.unshift(...(await loadMonth(ms[i], i > 0))); } catch (e) { if (!out.length) return; break; }
    }
    if (out.length < 2) return;
    MKT.rows = out;
    for (const ds of [out[out.length - 1][0], out[out.length - 2][0]]) {
      try {
        const j = await J(`https://www.twse.com.tw/rwd/zh/fund/BFI82U?type=day&dayDate=${ds}&response=json`);
        if (j.stat !== "OK" || !Array.isArray(j.data) || !j.data.length) { await wait(450); continue; }
        const o = { date: ds, f: 0, t: 0, d: 0 }; let seen = 0;
        j.data.forEach(r => {
          const n = String(r[0]).replace(/\s/g, ""), v = num(r[3]) / 1e8; if (!ok(v) || n.includes("合計")) return;
          if (n.includes("外資")) { o.f += v; seen++; } else if (n.includes("投信")) { o.t += v; seen++; } else if (n.includes("自營")) { o.d += v; seen++; }
        });
        if (seen) { MKT.inst = o; break; }
      } catch (e) { break; }
    }
  }

  /* ---------------- loaders: one stock ---------------- */
  /* daily bars [yyyymmdd, open, high, low, close, lots]; finished months are kept in this browser */
  const YH = new Map();                                       /* code → promise of a year of daily bars (上櫃 / 興櫃) */
  async function histMonth(code, ym, finished) {
    const key = `twh:${code}:${ym}`, hit = finished && store.get(key, null);
    if (hit) return hit;
    const mkt = (DB.by.get(code) || {}).mkt;
    if (mkt === "otc" || mkt === "esb") {                       /* 上櫃 / 興櫃: about a year of daily bars from Yahoo Taiwan through the Worker */
      if (!YH.has(code)) YH.set(code, J(`${WORKER}/tw/hist?c=${code}`).then(j => j.rows || [], e => { YH.delete(code); throw e; }));
      const rows = (await YH.get(code)).filter(r => r[0].startsWith(ym)).map(r => [r[0], r[1], r[2], r[3], r[4], Math.round(r[5] > 1e5 ? r[5] / 1000 : r[5])]);
      if (finished && rows.length) store.set(key, rows);
      return rows;
    }
    const j = await J(`https://www.twse.com.tw/exchangeReport/STOCK_DAY?response=json&date=${ym}01&stockNo=${code}`);
    const rows = (j.data || []).map(r => [ymd(r[0]), num(r[3]), num(r[4]), num(r[5]), num(r[6]), Math.round(num(r[1]) / 1000)]).filter(r => r[0] && r.slice(1, 5).every(v => v > 0));
    if (finished) store.set(key, rows);
    return rows;
  }
  const HIST = new Map();                          /* code → { cs, full } */
  async function loadHist(code, onMore) {
    const hit = HIST.get(code);
    if (hit) return hit.cs;
    const s = DB.by.get(code);
    if (!DB.live) return null;
    const ms = monthsBack(7);
    let cs = [];
    try { cs = [...(await histMonth(code, ms[1], true)), ...(await histMonth(code, ms[0], false))]; } catch (e) { return null; }
    if (cs.length < 5) return null;
    const rec = { cs, full: false }; HIST.set(code, rec);
    rec.done = (async () => {                      /* the older months (120-day view, MA60): the stock page waits for them before it draws anything */
      for (let i = 2; i < ms.length; i++) {
        if (!store.get(`twh:${code}:${ms[i]}`, null)) await wait(600);
        try { rec.cs = [...(await histMonth(code, ms[i], true)), ...rec.cs]; } catch (e) { break; }
      }
      rec.full = true; onMore && onMore(rec.cs);
    })();
    return cs;
  }
  /* TWSE open data: through the worker first (no CORS problem there), straight from the browser as the fallback */
  const openJ = async p => { try { const a = await J(`${WORKER}/tw/open?p=${encodeURIComponent(p)}`); if (Array.isArray(a) && a.length) return a; } catch (e) {} return J("https://openapi.twse.com.tw/v1/" + p); };
  const FUND = { map: null, busy: null };
  function loadFund() {
    if (FUND.map || !DB.live) return Promise.resolve();
    if (FUND.busy) return FUND.busy;
    FUND.busy = (async () => {
      const m = new Map();
      try { (await openJ("exchangeReport/BWIBBU_ALL")).forEach(x => m.set(String(x.Code), { pe: num(x.PEratio), yld: num(x.DividendYield), pb: num(x.PBratio) })); } catch (e) {}
      try {
        (await openJ("opendata/t187ap05_L")).forEach(x => {
          const c = String(pick(x, "公司代號") || ""), o = m.get(c) || {};
          o.rev = num(pick(x, "當月營收")) / 1e5; o.yoy = num(pick(x, "去年同月增減")); o.mom = num(pick(x, "上月比較增減")); o.ytd = num(pick(x, "前期比較增減")); o.ym = String(pick(x, "資料年月") || "");
          if (c) m.set(c, o);
        });
      } catch (e) {}
      if (![...m.values()].some(o => o.pe > 0 || o.yld > 0 || o.pb > 0)) {
        /* openapi unreachable or empty: fall back on the same www.twse.com.tw host that already serves the chips */
        const start = DB.date ? new Date(+DB.date.slice(0, 4), +DB.date.slice(4, 6) - 1, +DB.date.slice(6)) : new Date();
        for (let back = 0; back < 6; back++) {
          const d = new Date(start.getTime() - back * 864e5), ds = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
          try {
            const j = await J(`https://www.twse.com.tw/rwd/zh/afterTrading/BWIBBU_d?date=${ds}&selectType=ALL&response=json`);
            const F = j && j.fields, R = j && j.data; if (!F || !R || !R.length) continue;
            const f = k => F.findIndex(x => String(x).includes(k)), iC = f("代號"), iP = f("本益比"), iY = f("殖利率"), iB = f("淨值比");
            R.forEach(r => { const c = String(r[iC]).trim(), o = m.get(c) || {}; o.pe = num(r[iP]); o.yld = num(r[iY]); o.pb = num(r[iB]); m.set(c, o); });
            break;
          } catch (e) {}
        }
      }
      if (m.size) FUND.map = m; else setTimeout(() => { FUND.busy = null; }, 60000);
      if (m.size) FUND.busy = null;
    })();
    return FUND.busy;
  }
  const CHIP = { map: null, date: "", busy: null };
  function loadChip() {
    if (CHIP.map || !DB.live) return Promise.resolve();
    if (CHIP.busy) return CHIP.busy;
    CHIP.busy = (async () => {
      const start = DB.date ? new Date(+DB.date.slice(0, 4), +DB.date.slice(4, 6) - 1, +DB.date.slice(6)) : new Date();
      for (let back = 0; back < 6; back++) {
        const d = new Date(start.getTime() - back * 864e5), ds = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
        try {
          const j = await J(`https://www.twse.com.tw/rwd/zh/fund/T86?date=${ds}&selectType=ALLBUT0999&response=json`);
          if (j.stat !== "OK" || !j.data || !j.data.length) { await wait(400); continue; }
          const ix = (...subs) => j.fields.findIndex(f => subs.every(s => f.includes(s)));
          const iF = ix("外陸資買賣超股數", "不含"), iF2 = ix("外資", "買賣超"), iT = ix("投信買賣超"), iD = ix("自營商買賣超股數"), iA = ix("三大法人買賣超");
          const m = new Map();
          j.data.forEach(r => m.set(String(r[0]).trim(), { f: num(r[iF >= 0 ? iF : iF2]) / 1000, t: num(r[iT]) / 1000, d: iD >= 0 ? num(r[iD]) / 1000 : NaN, a: num(r[iA]) / 1000 }));
          if (m.size) { CHIP.map = m; CHIP.date = ds; break; }
        } catch (e) { break; }
      }
      CHIP.busy = null;
    })();
    return CHIP.busy;
  }

