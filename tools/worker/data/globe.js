import { TW_UA, twCache, twCached } from "../core.js";
import { twClip, twNum } from "./shared.js";

/* ---------- 他國股市: indices, index futures, other gauges and the leading companies of one country (Yahoo Finance) ---------- */
export const GLOBE = {
  us: { n: "美國", main: "^GSPC", g: [
    ["idx", "指數", [["^DJI", "道瓊工業"], ["^GSPC", "S&P 500"], ["^IXIC", "那斯達克"], ["^SOX", "費城半導體"]]],
    ["fut", "指數期貨", [["YM=F", "道瓊期貨"], ["ES=F", "S&P 500 期貨"], ["NQ=F", "那斯達克期貨"], ["RTY=F", "羅素 2000 期貨"]]],
    ["oth", "其他指標", [["^RUT", "羅素 2000"], ["^VIX", "VIX 恐慌指數"], ["^TNX", "10 年債殖利率"], ["DX-Y.NYB", "美元指數"]]],
    ["stk", "龍頭股", [["NVDA", "輝達"], ["AAPL", "蘋果"], ["MSFT", "微軟"], ["GOOGL", "Alphabet"], ["AMZN", "亞馬遜"], ["META", "Meta"], ["AVGO", "博通"], ["TSLA", "特斯拉"]]]] },
  cn: { n: "中國", main: "000001.SS", g: [
    ["idx", "指數", [["000001.SS", "上證指數"], ["399001.SZ", "深證成指"], ["000300.SS", "滬深 300"], ["399006.SZ", "創業板指"]]],
    ["fut", "指數期貨", [["IF=F", "滬深 300 期貨"], ["HSI=F", "恆生指數期貨"]]],
    ["oth", "其他指標", [["^HSI", "恆生指數"], ["^HSCE", "恆生國企"], ["000688.SS", "科創 50"], ["CNY=X", "美元兌人民幣"]]],
    ["stk", "龍頭股", [["600519.SS", "貴州茅台"], ["300750.SZ", "寧德時代"], ["601398.SS", "工商銀行"], ["002594.SZ", "比亞迪"], ["0700.HK", "騰訊"], ["9988.HK", "阿里巴巴"], ["1810.HK", "小米"], ["3690.HK", "美團"]]]] },
  jp: { n: "日本", main: "^N225", g: [
    ["idx", "指數", [["^N225", "日經 225"], ["^TOPX", "東證 TOPIX"]]],
    ["fut", "指數期貨", [["NIY=F", "日經期貨（日圓）"], ["NKD=F", "日經期貨（美元）"]]],
    ["oth", "其他指標", [["JPY=X", "美元兌日圓"], ["EWJ", "日本 ETF（EWJ）"]]],
    ["stk", "龍頭股", [["7203.T", "豐田"], ["6758.T", "索尼"], ["8035.T", "東京威力科創"], ["9984.T", "軟銀集團"], ["6861.T", "基恩斯"], ["9983.T", "迅銷"], ["8306.T", "三菱日聯"], ["6501.T", "日立"]]]] },
  kr: { n: "韓國", main: "^KS11", g: [
    ["idx", "指數", [["^KS11", "KOSPI"], ["^KQ11", "KOSDAQ"], ["^KS200", "KOSPI 200"]]],
    ["fut", "指數期貨", [["KS200=F", "KOSPI 200 期貨"]]],
    ["oth", "其他指標", [["KRW=X", "美元兌韓元"], ["EWY", "韓國 ETF（EWY）"]]],
    ["stk", "龍頭股", [["005930.KS", "三星電子"], ["000660.KS", "SK 海力士"], ["373220.KS", "LG 新能源"], ["207940.KS", "三星生物"], ["005380.KS", "現代汽車"], ["000270.KS", "起亞"], ["035420.KS", "NAVER"], ["068270.KS", "賽特瑞恩"]]]] },
};
const GB_R = { "1d": ["1d", "5m"], "5d": ["5d", "30m"], "1mo": ["1mo", "1d"], "6mo": ["6mo", "1d"] };
async function gbSpark(syms, range, interval) {
  const out = {};
  for (let i = 0; i < syms.length; i += 20) {
    const part = syms.slice(i, i + 20);
    const r = await fetch(`https://query1.finance.yahoo.com/v7/finance/spark?range=${range}&interval=${interval}&symbols=` + encodeURIComponent(part.join(",")), { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
    if (!r.ok) throw new Error("Yahoo " + r.status);
    const j = await r.json();
    const rows = j && j.spark && Array.isArray(j.spark.result) ? j.spark.result.map(x => ({ s: x.symbol, d: (x.response || [])[0] || {} })) : Object.entries(j || {}).map(([s, d]) => ({ s, d: d || {} }));
    rows.forEach(({ s, d }) => {
      const m = d.meta || d, q = (d.indicators && d.indicators.quote && d.indicators.quote[0]) || {}, c = q.close || d.close || [], ts = d.timestamp || m.timestamp || [];
      const pts = ts.map((t, k) => [t, c[k]]).filter(x => x[0] > 0 && x[1] > 0).map(x => [x[0], Math.round(x[1] * 1e4) / 1e4]);
      const tp = m.currentTradingPeriod && m.currentTradingPeriod.regular;
      out[s] = { pts, last: twNum(m.regularMarketPrice) || (pts.length ? pts[pts.length - 1][1] : null), prev: twNum(m.previousClose) || twNum(m.chartPreviousClose), at: (m.regularMarketTime || (pts.length ? pts[pts.length - 1][0] : 0)) * 1000,
        ses: tp && tp.start && tp.end ? [tp.start * 1000, tp.end * 1000] : null, cur: m.currency || "" };
    });
  }
  return out;
}
export async function twGlobe(url, json, fail) {
  const c = url.searchParams.get("c"), C = GLOBE[c], rk = GB_R[url.searchParams.get("r")] ? url.searchParams.get("r") : "1d";
  if (!C) return fail(400, "BAD_CODE", "Unknown country");
  const syms = C.g.flatMap(g => g[2].map(x => x[0]));
  const got = await twCached("gb:" + c + ":" + rk, rk === "1d" ? 15000 : rk === "5d" ? 300000 : 3600000, async () => {
    const day = await gbSpark(syms, "1d", "5m");
    const ser = rk === "1d" ? day : await gbSpark(syms, ...GB_R[rk]);
    return { day, ser };
  }).catch(e => ({ error: String(e.message || e) }));
  if (got.error) { twCache.delete("gb:" + c + ":" + rk); return fail(502, "SOURCE", "Yahoo Finance 讀不到（" + twClip(got.error, 60) + "）"); }
  const now = Date.now(), groups = C.g.map(([k, t, list]) => ({ k, t, rows: list.map(([s, n]) => {
    const d = got.day[s], x = got.ser[s];
    if (!d || !(d.last > 0)) return { s, n, miss: true };
    /* trading now: inside the exchange's regular session, or (futures, FX) a quote from the last 20 minutes */
    const open = d.ses ? now >= d.ses[0] && now <= d.ses[1] && now - d.at < 30 * 60000 : now - d.at < 20 * 60000;
    return { s, n, last: d.last, prev: d.prev, pct: d.prev > 0 ? Math.round((d.last / d.prev - 1) * 1e4) / 100 : null, at: d.at, open, cur: d.cur, pts: (x && x.pts.length > 1 ? x : d).pts };
  }) }));
  const all = groups.flatMap(g => g.rows).filter(r => !r.miss);
  if (!all.length) return fail(502, "NO_DATA", "Yahoo Finance 沒有回傳" + C.n + "的報價");
  const mainRow = all.find(r => r.s === C.main);
  return json({ c, n: C.n, r: rk, main: C.main, open: !!(mainRow && mainRow.open), at: Math.max(...all.map(r => r.at || 0)), groups }, 200, { "Cache-Control": "no-store" });
}
