import { TW_UA, twCache, twCached, twFetch } from "../core.js";
import { pmStore } from "../do.js";
import { twYahooTW } from "./charts.js";
import { twClip, twNum } from "./shared.js";

export async function twMis(chs) {
  const r = await twFetch("https://mis.twse.com.tw/stock/api/getStockInfo.jsp?json=1&delay=0&ex_ch=" + encodeURIComponent(chs.join("|")) + "&_=" + Date.now(),
    { headers: { "User-Agent": TW_UA, Accept: "application/json, text/plain, */*", Referer: "https://mis.twse.com.tw/stock/fibest.jsp?lang=zh_tw" } });
  if (!r.ok) throw new Error("MIS " + r.status);
  const j = await r.json();
  const first = v => { const n = twNum(String(v == null ? "" : v).split("_")[0]); return n > 0 ? n : null; };
  return (Array.isArray(j.msgArray) ? j.msgArray : []).map(x => {
    let z = twNum(x.z);                                   /* "-" when nothing traded in this snapshot: take the best bid or ask */
    if (!(z > 0)) z = first(x.b) || first(x.a) || null;
    return { c: String(x.c || ""), n: String(x.n || ""), z, y: twNum(x.y), o: twNum(x.o), h: twNum(x.h), l: twNum(x.l), v: twNum(x.v), tm: String(x.t || ""), d: String(x.d || "") };
  }).filter(x => x.c);
}
/* front-month TAIEX futures: the futures exchange's live quote list, or its daily report when that fails */
export async function twFut(cid = "TXF") {
  /* day session 08:45–13:45, night session 15:00–05:00 (Taipei). TAIFEX's own quote list often refuses Cloudflare,
     so Yahoo Taiwan and cnyes (both carry the front-month TAIEX future, night session included) are tried next */
  const t = new Date(Date.now() + 8 * 3600e3), m = t.getUTCHours() * 60 + t.getUTCMinutes();
  const night = m >= 15 * 60 || m < 5 * 60 + 5, day = m >= 8 * 60 + 45 && m < 13 * 60 + 45;
  /* a thin contract (the electronics future at night) may not trade for an hour: its last trade still counts as live while it belongs to the session that is running now */
  const base = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - 8 * 3600e3, sessStart = night ? (m >= 15 * 60 ? base + 15 * 3600e3 : base - 9 * 3600e3) : base + (8 * 60 + 45) * 60e3;
  const tag = (o, live) => Object.assign(o, { src: live ? (night ? "night" : "rt") : "eod", sess: night || m < 8 * 60 + 45 ? "夜盤" : "日盤" });
  const why = [];   /* what each source said, so the page can show why there is no quote */
  for (const mt of night || (cid !== "TXF" && cid !== "EXF") ? ["1"] : ["0", "1"]) {
    for (const direct of [false, true]) {
      try {
        const init = { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": TW_UA, Referer: "https://mis.taifex.com.tw/futures/" },
          body: JSON.stringify({ MarketType: mt, SymbolType: "F", KindID: "1", CID: cid, ExpireMonth: "", RowSize: "全部", PageNo: "", SortColumn: "", AscDesc: "A" }) };
        const r = direct ? await fetch("https://mis.taifex.com.tw/futures/api/getQuoteList", init) : await twFetch("https://mis.taifex.com.tw/futures/api/getQuoteList", init);
        const j = await r.json(), list = (j && j.RtData && j.RtData.QuoteList) || [];
        const q = list.find(x => new RegExp("^" + cid + "[A-Z]\\d-[FM]$").test(String(x.SymbolID || "")) && twNum(x.CLastPrice) > 0);
        if (q) {
          const tt = String(q.CTime || "").replace(/\D/g, "");
          return tag({ n: twClip(q.DispCName || "臺指期", 20), z: twNum(q.CLastPrice), y: twNum(q.CRefPrice), o: twNum(q.COpenPrice), h: twNum(q.CHighPrice), l: twNum(q.CLowPrice), v: twNum(q.CTotalVolume),
            tm: tt.length >= 6 ? tt.slice(0, 2) + ":" + tt.slice(2, 4) + ":" + tt.slice(4, 6) : "", via: "taifex" }, mt === "1" ? night : day);
        }
        why.push("期交所" + (direct ? "直連" : "") + (mt === "1" ? "夜盤" : "日盤") + "沒有" + cid + "報價（" + list.length + " 筆）");
      } catch (e) { why.push("期交所" + (direct ? "直連" : "") + "連不上（" + twClip(e && e.message, 40) + "）"); }
    }
  }
  if (cid !== "TXF" && cid !== "EXF") return { z: null, why: why.join("；") };   /* the US index futures exist only on TAIFEX's own quote list */
  const ysym = cid === "TXF" ? "WTX%26" : "WTE%26", nm = cid === "TXF" ? "臺指期" : "電子期";
  try {
    const r = await fetch("https://tw.stock.yahoo.com/_td-stock/api/resource/StockServices.stockList;fields=avgPrice;symbols=" + ysym, { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
    const x = (await r.json())[0], raw = k => (x && x[k] && x[k].raw != null ? twNum(x[k].raw) : null);
    const lu = raw("limitUpPrice"), ld = raw("limitDownPrice");
    if (x && raw("price") > 0 && raw("price") !== lu && raw("price") !== ld) {   /* a quote sitting exactly on the limit price is Yahoo's placeholder, not a trade */
      const at = Date.parse(x.regularMarketTime || ""), tm = at ? new Date(at + 8 * 3600e3).toISOString().slice(11, 19) : "";
      return tag({ n: nm + "近一", z: raw("price"), y: raw("regularMarketPreviousClose"), o: raw("regularMarketOpen"), h: raw("regularMarketDayHigh"), l: raw("regularMarketDayLow"), v: twNum(x.volume), tm, via: "yahoo" },
        (night || day) && at && at >= sessStart);
    }
    why.push("Yahoo 沒有有效報價（" + (x ? (raw("price") > 0 ? "價格停在漲跌停價" : "價格為空") : "查無商品") + "）");
  } catch (e) { why.push("Yahoo 連不上（" + twClip(e && e.message, 40) + "）"); }
  try {
    const r = await fetch("https://ws.api.cnyes.com/ws/api/v1/quote/quotes/TWF:" + cid + ":FUTURES?column=I", { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
    const x = ((await r.json()).data || [])[0];
    if (x && twNum(x["6"]) > 0) {
      const at = (+x["200007"] || 0) * 1000, tm = at ? new Date(at + 8 * 3600e3).toISOString().slice(11, 19) : "";
      return tag({ n: nm, z: twNum(x["6"]), y: twNum(x["21"]), o: twNum(x["19"]), h: twNum(x["12"]), l: twNum(x["13"]), v: twNum(x["800001"]), tm, via: "cnyes" },
        (night || day) && at && at >= sessStart);
    }
    why.push("鉅亨網沒有報價");
  } catch (e) { why.push("鉅亨網連不上（" + twClip(e && e.message, 40) + "）"); }
  try {
    const a = await (await twFetch("https://openapi.taifex.com.tw/v1/DailyMarketReportFut", { headers: { "User-Agent": TW_UA, Accept: "application/json" } })).json();
    const month = x => String(x["ContractMonth(Week)"] || "").trim();
    const x = a.find(r => String(r.Contract).trim() === (cid === "TXF" ? "TX" : "TE") && /^\d{6}$/.test(month(r)) && !/盤後|After/i.test(String(r.TradingSession || "")) && twNum(r.Last) > 0);
    if (x) {
      const last = twNum(x.Last), chg = twNum(x.Change) || 0;
      return { src: "eod", sess: "日盤", n: nm + " " + month(x), z: last, y: last - chg, o: twNum(x.Open), h: twNum(x.High), l: twNum(x.Low), v: twNum(x.Volume), tm: "", d: String(x.Date || "") };
    }
    why.push("期交所日報表沒有" + (cid === "TXF" ? "TX" : "TE") + "資料");
  } catch (e) { why.push("期交所日報表連不上（" + twClip(e && e.message, 40) + "）"); }
  return { z: null, why: why.join("；") };
}
export async function twRt(url, json) {
  const codes = [...new Set((url.searchParams.get("c") || "").split(",").map(v => v.trim()).filter(v => /^[0-9A-Z]{4,6}$/.test(v)))].slice(0, 80);
  const out = { at: Date.now(), q: [], idx: [], fut: null };
  const jobs = [], wantIdx = url.searchParams.get("idx") === "1";
  /* the page asks every 2 seconds in the day session: the stocks and the indices go to TWSE as ONE request (kept 2 seconds),
     so each open page costs TWSE about one request every 2 seconds, as before (TWSE blocks an address that asks too often) */
  const IDX_CH = ["tse_t00.tw", "otc_o00.tw"], IDX_C = new Set(["t00", "o00"]);
  if (codes.length || wantIdx) {
    const chs = codes.flatMap(c => ["tse_" + c + ".tw", "otc_" + c + ".tw"]).concat(wantIdx ? IDX_CH : []);
    jobs.push(twCached("mis:" + codes.join(",") + (wantIdx ? "|idx" : ""), 900, () => twMis(chs)).then(v => {
      out.q = v.filter(x => !IDX_C.has(x.c) || codes.includes(x.c));
      if (wantIdx) out.idx = v.filter(x => IDX_C.has(x.c));
    }));
  }
  /* TAIFEX's US index futures (Dow, S&P 500, Nasdaq-100, SOX): a live quote while the US cash market is shut, in the Taiwan night (15:00-05:00) */
  if (wantIdx && (new Date(Date.now() + 8 * 3600e3).getUTCHours() >= 15 || new Date(Date.now() + 8 * 3600e3).getUTCHours() < 6)) {
    out.usf = {};
    [["dji", "UDF"], ["spx", "SPF"], ["ixic", "UNF"], ["sox", "SXF"]].forEach(([k, cid]) => jobs.push(twCached("usf:" + cid, 3000, () => twFut(cid)).then(v => { out.usf[k] = v; })));
  }
  if (wantIdx) { jobs.push(twCached("fut", 900, twFut).then(v => { out.fut = v; })); jobs.push(twCached("exf", 900, () => twFut("EXF")).then(v => { out.exf = v; })); }
  await Promise.all(jobs.map(p => p.catch(e => { out.err = twClip(e && e.message, 80); })));
  /* TWSE's MIS often refuses or answers empty to cloud servers outside Taiwan (this Worker runs in the US):
     every code still without a price is filled from Yahoo Finance (delayed a little, but the right day's price) */
  const have = new Set(out.q.filter(x => x.z > 0).map(x => x.c)), miss = codes.filter(c => !have.has(c));
  if (miss.length) {
    try {
      /* 興櫃 is not in TWSE's system at all: Yahoo Taiwan's quote list carries it (and 上市 / 上櫃 when TWSE refuses) */
      let y = await twCached("ytw:" + miss.join(","), 2000, () => twYahooTW(miss)).catch(() => []);
      const got = new Set(y.map(x => x.c)), rest = miss.filter(c => !got.has(c));
      if (rest.length) y = y.concat(await twCached("yq:" + rest.join(","), 15000, () => twYahoo(rest)).catch(() => []));
      const fromMis = out.q.filter(x => x.z > 0);
      out.q = fromMis.concat(y); if (y.length && !fromMis.length) out.src = "yahoo";   /* the banner only says "Yahoo" when TWSE gave nothing */
    }
    catch (e) { out.err = (out.err ? out.err + "; " : "") + twClip(e && e.message, 60); }
  }
  if (url.searchParams.get("idx") === "1" && !out.idx.some(x => x.c === "t00" && x.z > 0)) {
    try { const y = await twCached("yidx", 15000, () => twYahoo(["^TWII"])); y.forEach(x => { x.c = "t00"; }); out.idx = out.idx.filter(x => x.c !== "t00").concat(y); } catch (e) { /* keep the close */ }
  }
  return json(out, 200, { "Cache-Control": "no-store" });
}
/* Yahoo Finance quotes, 20 symbols per request; a code not found as listed (.TW) is tried as OTC (.TWO) */
export async function twYahoo(codes) {
  const sym = c => (c.startsWith("^") ? c : c + ".TW"), out = [], tried = new Set();
  async function batch(list) {
    for (let i = 0; i < list.length; i += 20) {
      const part = list.slice(i, i + 20);
      const r = await fetch("https://query1.finance.yahoo.com/v7/finance/spark?range=1d&interval=5m&symbols=" + encodeURIComponent(part.join(",")), { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
      if (!r.ok) throw new Error("Yahoo " + r.status);
      const j = await r.json();
      const rows = j && j.spark && Array.isArray(j.spark.result) ? j.spark.result.map(x => ({ s: x.symbol, d: (x.response || [])[0] || {} })) : Object.entries(j || {}).map(([s, d]) => ({ s, d: d || {} }));
      rows.forEach(({ s, d }) => {
        const m = d.meta || d, q = (d.indicators && d.indicators.quote && d.indicators.quote[0]) || {}, rawc = q.close || d.close || [], tsA = d.timestamp || m.timestamp || [], cl = rawc.filter(v => v > 0), prs = rawc.map((v, i) => [tsA[i], v]).filter(x => x[1] > 0 && x[0]);
        const z = twNum(m.regularMarketPrice) || cl[cl.length - 1] || null, y = twNum(m.previousClose) || twNum(m.chartPreviousClose);
        if (!(z > 0) || !(y > 0)) return;
        const hi = (q.high || []).filter(v => v > 0), lo = (q.low || []).filter(v => v > 0), op = (q.open || []).find(v => v > 0);
        const vs = (q.volume || []).filter(v => v > 0), t = m.regularMarketTime ? new Date((m.regularMarketTime + 8 * 3600) * 1000) : null;
        out.push({ c: String(s).replace(/^\^TWII$/, "^TWII").replace(/\.TWO?$/, ""), n: "", z, y,
          o: twNum(m.regularMarketOpen) || op || null, h: twNum(m.regularMarketDayHigh) || (hi.length ? Math.max(...hi) : null), l: twNum(m.regularMarketDayLow) || (lo.length ? Math.min(...lo) : null),
          v: twNum(m.regularMarketVolume) != null ? Math.round(m.regularMarketVolume / 1000) : vs.length ? Math.round(vs.reduce((a, b) => a + b, 0) / 1000) : null,
          tm: t ? t.toISOString().slice(11, 19) : "", d: t ? t.toISOString().slice(0, 10).replace(/-/g, "") : "" });
      });
    }
  }
  await batch(codes.map(sym)); codes.forEach(c => tried.add(c));
  const got = new Set(out.map(x => x.c)), otc = codes.filter(c => !c.startsWith("^") && !got.has(c));
  if (otc.length) { try { await batch(otc.map(c => c + ".TWO")); } catch (e) { /* listed codes already answered */ } }
  return out;
}
/* headlines from Google News (RSS search); q may carry "when:14d" to keep them recent */
/* us: the US English edition of Google News (Reuters, Bloomberg, CNBC, WSJ, AP and the rest), for US news that moves Taiwan */
export async function twHeadlines(q, n, us) {
  const r = await fetch("https://news.google.com/rss/search?q=" + encodeURIComponent(q) + (us ? "&hl=en-US&gl=US&ceid=US:en" : "&hl=zh-TW&gl=TW&ceid=TW:zh-Hant"), { headers: { "User-Agent": TW_UA } });
  if (!r.ok) return [];
  const xml = await r.text(), items = [];
  const un = v => v.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").trim();
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const g = t => { const k = m[1].match(new RegExp("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">")); return k ? un(k[1]) : ""; };
    const src = g("source"); let title = g("title");
    if (src && title.endsWith(" - " + src)) title = title.slice(0, -src.length - 3);
    const at = Date.parse(g("pubDate")) || 0;
    if (title) items.push({ t: twClip(title, 160), src: twClip(src, 40), u: g("link").slice(0, 600), at });
  }
  return items.sort((a, b) => b.at - a.at).slice(0, n);
}
/* the company's own material announcements: TWSE open data lists only today's, so each day's list is also kept (titles only, 30 days)
   in the Durable Object and merged back in. Without it most stocks show nothing: a company files a few a year. */
export const twTaipeiDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
export async function twAnnouncements(code, env) {
  const all = await twCached("ann", 600000, async () => {
    const r = await twFetch("https://openapi.twse.com.tw/v1/opendata/t187ap04_L", { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
    return r.ok ? await r.json() : [];
  });
  const pick = (o, sub) => { const k = Object.keys(o).find(x => x.includes(sub)); return k ? o[k] : ""; };
  const rows = Array.isArray(all) ? all : [], today = twTaipeiDay();
  const mine = rows.filter(x => String(pick(x, "公司代號")).trim() === code).map(x => ({ d: twClip(pick(x, "發言日期"), 12), t: twClip(pick(x, "主旨"), 200), body: twClip(pick(x, "說明"), 500) }));
  if (!env || !env.DAILY) return mine.slice(0, 6);
  try {
    if (rows.length) await twCached("annsave:" + today, 3600000, async () => {     /* once an hour at most: the whole market's titles for today */
      const map = {}; rows.forEach(x => { const c = String(pick(x, "公司代號")).trim(); if (c) (map[c] = map[c] || []).push([twClip(pick(x, "發言日期"), 12), twClip(pick(x, "主旨"), 80)]); });
      await pmStore(env, "kv", { k: "ann:" + today, set: map }); return 1;
    });
    const out = mine.slice();
    const days = []; for (let i = 1; i <= 30; i++) days.push(new Date(Date.now() + 8 * 3600e3 - i * 864e5).toISOString().slice(0, 10).replace(/-/g, ""));
    const got = await Promise.all(days.map(d => twCached("annday:" + d, 3600000, async () => (await pmStore(env, "kv", { k: "ann:" + d })).v || {}).catch(() => ({}))));
    got.forEach(m => (m[code] || []).forEach(([d, t]) => { if (!out.some(o => o.t.slice(0, 80) === t)) out.push({ d, t, body: "" }); }));
    return out.slice(0, 10);
  } catch (e) { return mine.slice(0, 6); }
}
export async function twNewsRoute(url, json, fail, env) {
  const code = (url.searchParams.get("c") || "").trim(), name = twClip(url.searchParams.get("n"), 20);
  if (!/^[0-9A-Z]{4,6}$/.test(code)) return fail(400, "BAD_CODE", "Bad stock code");
  const key = "news:" + code;
  const v = await twCached(key, 300000, async () => {
    /* the company name alone finds more than name + code; widen the window and the wording until something turns up */
    const heads = async () => {
      for (const q of [(name ? '"' + name + '" ' : code + " ") + "when:30d", (name ? name + " " : "") + code + " 股票", name || code]) {
        const h = await twHeadlines(q, 12).catch(() => []); if (h.length >= 3) return h;
        if (q === name || q === code) return h;
      }
      return [];
    };
    const [news, ann] = await Promise.all([heads(), twAnnouncements(code, env).catch(() => [])]);
    return { news, ann };
  });
  if (!v.news.length && !v.ann.length) twCache.delete(key);          /* an empty answer may be a refusal from the source: ask again next time */
  return json({ at: Date.now(), ...v }, 200, { "Cache-Control": "no-store" });
}
/* the same device's analysis of a stock is kept for the rest of the Taipei day, so opening it again costs no AI call
   (kept per device because the page sends the user's own position and trades with it) */
