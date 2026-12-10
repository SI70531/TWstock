import { TW_UA, twCached, twFetch } from "../core.js";
import { twNum } from "./shared.js";

/* ---------- index and futures charts (Yahoo Taiwan): 1-minute bars of the session, or daily bars for about a year ---------- */
export const CHART_SYM = { t00: "^TWII", fut: "WTX&", o00: "^TWOII", exf: "WTE&", dji: "^DJI", spx: "^GSPC", ixic: "^IXIC", sox: "^SOX", t13: "^TELI", t17: "^TFNI" };
export async function twChart(url, json, fail) {
  const k = url.searchParams.get("k"), r = url.searchParams.get("r") === "day" ? "day" : "tick", sym = CHART_SYM[k];
  if (!sym) return fail(400, "BAD_CODE", "Unknown chart");
  const out = await twCached("ch:" + k + ":" + r, r === "tick" ? 5000 : 3600000, async () => {
    const u = "https://tw.stock.yahoo.com/_td-stock/api/resource/FinanceChartService.ApacLibraCharts;symbols=" + encodeURIComponent(JSON.stringify([sym])) + ";type=" + r + (r === "day" ? ";period=d" : "");
    const res = await fetch(u, { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
    if (!res.ok) throw new Error("Yahoo " + res.status);
    const c = ((await res.json())[0] || {}).chart || {}, q = (c.indicators && c.indicators.quote && c.indicators.quote[0]) || {}, m = c.meta || {}, qq = c.quote || {};
    const t = c.timestamp || [], pts = [];
    t.forEach((ts, i) => { const v = q.close && q.close[i]; if (v > 0) pts.push([ts, Math.round(v * 100) / 100, q.volume ? q.volume[i] || 0 : 0, q.high ? q.high[i] : null, q.low ? q.low[i] : null, q.open ? q.open[i] : null]); });
    return { k, r, name: m.name || "", prev: twNum(m.previousClose) || twNum(qq.previousClose), last: twNum(m.regularMarketPrice) || twNum(qq.price), open: twNum(qq.openPrice), high: twNum(qq.dayHighPrice), low: twNum(qq.dayLowPrice),
      volume: twNum(qq.volume), limitUp: twNum(m.limitUpPrice), limitDown: twNum(m.limitDownPrice), at: (m.regularMarketTime || 0) * 1000, pts };
  }).catch(e => ({ error: String(e.message || e) }));
  return out.error ? fail(502, "SOURCE", out.error) : json(out, 200, { "Cache-Control": "no-store" });
}

/* ---------- 上櫃 and 興櫃 lists (TPEx open data does not allow pages on other sites to read it, so the Worker does) ---------- */
export async function twOtc(json, fail) {
  const out = await twCached("otc", 120000, async () => {
    /* TPEx is slow or silent towards Cloudflare: try the Asia relay, then directly, each with a time limit */
    const get = async u => {
      for (const via of ["relay", "direct"]) {
        try {
          const init = { headers: { "User-Agent": TW_UA, Accept: "application/json" }, signal: AbortSignal.timeout(9000) };
          const r = via === "relay" ? await Promise.race([twFetch(u, { headers: init.headers }), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 9000))]) : await fetch(u, init);
          if (r.ok) return await r.json();
        } catch (e) {}
      }
      throw new Error("TPEx did not answer");
    };
    const [main, esb] = await Promise.all([get("https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes").catch(() => []), get("https://www.tpex.org.tw/openapi/v1/tpex_esb_latest_statistics").catch(() => [])]);
    const keep = c => /^(\d{4}|00\d{3,4}[A-Z]?)$/.test(c);
    const n = v => twNum(String(v == null ? "" : v).replace(/^\+/, ""));
    let date = "";
    const list = [];
    (Array.isArray(main) ? main : []).forEach(x => {
      const c = String(x.SecuritiesCompanyCode || "").trim(); if (!keep(c)) return;
      if (!date && x.Date) date = String(x.Date);
      list.push([c, String(x.CompanyName || "").trim(), n(x.Close), n(x.Change), n(x.Open), n(x.High), n(x.Low), Math.round((n(x.TradingShares) || 0) / 1000), "otc"]);
    });
    (Array.isArray(esb) ? esb : []).forEach(x => {
      const c = String(x.SecuritiesCompanyCode || "").trim(); if (!/^\d{4}$/.test(c)) return;
      const last = n(x.LatestPrice), prev = n(x.PreviousAveragePrice);
      list.push([c, String(x.CompanyName || "").trim(), last, last != null && prev != null ? Math.round((last - prev) * 100) / 100 : null, null, n(x.Highest), n(x.Lowest), Math.round((n(x.TransactionVolume) || 0) / 1000), "esb"]);
    });
    if (!list.length) throw new Error("TPEx answered nothing");
    return { date, list };
  }).catch(e => ({ error: String(e.message || e) }));
  return out.error ? fail(502, "SOURCE", out.error) : json(out, 200, { "Cache-Control": "no-store" });
}
/* bars of one stock from Yahoo Taiwan (上櫃 and 興櫃 have no TWSE report pages can read; 上市 uses it for weeks, months and minutes):
   p=d about a year and a half of days, w about 7 years of weeks, m about 30 years of months, 1m today's 1-minute bars, 5d the last ~8 sessions' 1-minute bars.
   Rows are [yyyymmdd or yyyymmddHHMM, open, high, low, close, shares]. The prices are as traded (not adjusted for dividends). */
export async function twHist(url, json, fail) {
  const code = String(url.searchParams.get("c") || ""), ex = url.searchParams.get("x") === "TW" ? "TW" : "TWO";
  const P = { d: ["day", "d"], w: ["day", "w"], m: ["day", "m"], "1m": ["tick", "1m"], "5d": ["tick", "5m"] }, pk = P[url.searchParams.get("p")] ? url.searchParams.get("p") : "d", [type, period] = P[pk];
  if (!/^[0-9A-Z]{4,6}$/.test(code)) return fail(400, "BAD_CODE", "Bad stock code");
  const intra = type === "tick";
  const out = await twCached("hist:" + code + ex + pk, intra ? 20000 : 1800000, async () => {
    const u = "https://tw.stock.yahoo.com/_td-stock/api/resource/FinanceChartService.ApacLibraCharts;symbols=" + encodeURIComponent(JSON.stringify([code + "." + ex])) + ";type=" + type + ";period=" + period;
    const r = await fetch(u, { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
    if (!r.ok) throw new Error("Yahoo " + r.status);
    const c = ((await r.json())[0] || {}).chart || {}, q = (c.indicators && c.indicators.quote && c.indicators.quote[0]) || {}, t = c.timestamp || [];
    const rows = [];
    t.forEach((ts, i) => {
      const iso = new Date((ts + 8 * 3600) * 1000).toISOString(), d = iso.slice(0, 10).replace(/-/g, "") + (intra ? iso.slice(11, 16).replace(":", "") : "");
      const o = q.open && q.open[i], h = q.high && q.high[i], l = q.low && q.low[i], cl = q.close && q.close[i];
      if (o > 0 && h > 0 && l > 0 && cl > 0) rows.push([d, o, h, l, cl, q.volume ? q.volume[i] || 0 : 0]);
    });
    return { code, p: pk, rows };
  }).catch(e => ({ error: String(e.message || e) }));
  return out.error ? fail(502, "SOURCE", out.error) : json(out, 200, { "Cache-Control": "no-store" });
}

/* Yahoo Taiwan quote list: real-time for 上市, 上櫃 and 興櫃 alike; each code is asked as .TWO, then the rest as .TW */
export async function twYahooTW(codes) {
  const out = [];
  const ask = async (list, ex) => {
    for (let i = 0; i < list.length; i += 30) {
      const part = list.slice(i, i + 30);
      const r = await fetch("https://tw.stock.yahoo.com/_td-stock/api/resource/StockServices.stockList;fields=avgPrice;symbols=" + encodeURIComponent(part.map(c => c + "." + ex).join(",")), { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
      if (!r.ok) continue;
      const a = await r.json().catch(() => []);
      (Array.isArray(a) ? a : []).forEach(x => {
        const raw = k => (x && x[k] && x[k].raw != null ? twNum(x[k].raw) : null), z = raw("price"), y = raw("regularMarketPreviousClose");
        if (!(z > 0) || !(y > 0)) return;
        const at = Date.parse(x.regularMarketTime || ""), t = at ? new Date(at + 8 * 3600e3).toISOString() : "";
        out.push({ c: String(x.symbol || "").replace(/\.TWO?$/, ""), n: String(x.symbolName || ""), z, y, o: raw("regularMarketOpen"), h: raw("regularMarketDayHigh"), l: raw("regularMarketDayLow"),
          v: ex === "TWO" && twNum(x.volume) >= 100000 ? Math.round(twNum(x.volume) / 1000) : twNum(x.volume), tm: t.slice(11, 19), d: t.slice(0, 10).replace(/-/g, ""), src: "yahoo-tw" });
      });
    }
  };
  await ask(codes, "TWO");
  const got = new Set(out.map(x => x.c)), rest = codes.filter(c => !got.has(c));
  if (rest.length) await ask(rest, "TW");
  return out;
}
