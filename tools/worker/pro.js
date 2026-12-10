/* More market data for the stock page and the new pages (ETF, 期權, 新股與可轉債):
     GET /tw/book?c=2330                five-level bid / ask, the last trade and the day's volume of one security (TWSE market information system)
     GET /tw/tpex?p=<dataset>&c=6488     one TPEx open-data set (a fixed list), only one company's rows when c is given
     GET /tw/open?p=<dataset>&c=2330     (in data.js) the same for TWSE open data
     GET /tw/taifex?k=pcr|fut|opt[&c=TX] put/call ratio history, every futures month of one contract, the TAIEX options' open interest by strike
     GET /tw/etf                         every ETF's estimated NAV and premium / discount (TWSE)
     GET /tw/etf?c=0050                  one ETF's profile: holdings, industry weights, size, fees, returns (Yahoo Taiwan's ETF page)
     GET /tw/ipo                         public-offering lottery schedule (TWSE 公開申購公告)
     GET /tw/cb                          convertible bonds in issue (TPEx bond issue data) */
import { TW_UA, twCached, twFetch } from "./core.js";
import { twNum } from "./data.js";

const okCode = c => /^[0-9A-Z]{4,6}$/.test(c);
/* TPEx and TAIFEX are often slow towards Cloudflare: the Asia relay first, then directly, each with a time limit */
async function getJSON(u, ms = 12000) {
  let last = null;
  for (const via of ["relay", "direct"]) {
    try {
      const init = { headers: { "User-Agent": TW_UA, Accept: "application/json, text/plain, */*" } };
      const p = via === "relay" ? twFetch(u, init) : fetch(u, { ...init, signal: AbortSignal.timeout(ms) });
      const r = await Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
      if (!r.ok) { last = new Error("HTTP " + r.status); continue; }
      const t = (await r.text()).replace(/^﻿/, "");
      return JSON.parse(t);
    } catch (e) { last = e; }
  }
  throw last || new Error("no answer");
}

/* ---------- 五檔 and the last trade ---------- */
export async function twBook(url, json, fail) {
  const c = String(url.searchParams.get("c") || "").trim().toUpperCase(); if (!okCode(c)) return fail(400, "BAD_CODE", "Bad code");
  try {
    const v = await twCached("book:" + c, 900, async () => {
      const r = await twFetch("https://mis.twse.com.tw/stock/api/getStockInfo.jsp?json=1&delay=0&ex_ch=" + encodeURIComponent(`tse_${c}.tw|otc_${c}.tw`) + "&_=" + Date.now(),
        { headers: { "User-Agent": TW_UA, Accept: "application/json, text/plain, */*", Referer: "https://mis.twse.com.tw/stock/fibest.jsp?lang=zh_tw" } });
      const j = await r.json(), x = (Array.isArray(j.msgArray) ? j.msgArray : []).find(m => String(m.c) === c);
      if (!x) return null;
      const lv = (p, q) => { const P = String(p || "").split("_"), Q = String(q || "").split("_"); return P.map((v, i) => [twNum(v), twNum(Q[i])]).filter(a => a[0] > 0 && a[1] != null).slice(0, 5); };
      return { c, n: String(x.n || ""), ex: String(x.ex || ""), z: twNum(x.z), tv: twNum(x.tv), v: twNum(x.v), y: twNum(x.y), o: twNum(x.o), h: twNum(x.h), l: twNum(x.l), u: twNum(x.u), w: twNum(x.w),
        tm: String(x.t || ""), d: String(x.d || ""), tlong: twNum(x.tlong), a: lv(x.a, x.f), b: lv(x.b, x.g) };
    });
    if (!v) return fail(404, "NO_DATA", "證交所沒有這檔的五檔資料");
    return json(v, 200, { "Cache-Control": "no-store" });
  } catch (e) { return fail(502, "SOURCE", "證交所五檔讀不到"); }
}

/* ---------- TPEx open data (pages on other sites cannot read it) ---------- */
export const TPEX_OPEN = new Set(["mopsfin_t187ap11_O", "mopsfin_t187ap12_O", "mopsfin_t187ap13_O", "mopsfin_t187ap09_O", "mopsfin_t187ap11_R",
  "tpex_mainboard_peratio_analysis", "tpex_mainboard_margin_balance", "tpex_3insti_daily_trading", "t187ap05_R", "tpex_esb_latest_statistics"]);
const CODE_KEYS = ["公司代號", "SecuritiesCompanyCode", "CompanyCode", "Code", "證券代號"];
export const byCode = (rows, c) => rows.filter(r => CODE_KEYS.some(k => r && String(r[k] == null ? "" : r[k]).trim() === c));
export async function twTpex(url, json, fail) {
  const p = String(url.searchParams.get("p") || ""), c = String(url.searchParams.get("c") || "").trim().toUpperCase();
  if (!TPEX_OPEN.has(p)) return fail(400, "bad_request", "not allowed");
  if (c && !okCode(c)) return fail(400, "BAD_CODE", "Bad code");
  try {
    const a = await twCached("tpex:" + p, 3 * 3600e3, async () => { const v = await getJSON("https://www.tpex.org.tw/openapi/v1/" + p, 15000); if (!Array.isArray(v)) throw new Error("bad data"); return v; });
    return json(c ? byCode(a, c) : a, 200, { "Cache-Control": "public, max-age=1800" });
  } catch (e) { return fail(502, "SOURCE", "櫃買中心的資料讀不到"); }
}

/* ---------- TAIFEX: put / call ratio, futures months, options open interest by strike ---------- */
const csvRows = t => {
  const L = String(t).replace(/^﻿/, "").split(/\r?\n/).filter(Boolean), H = L.shift().split(",").map(s => s.trim());
  return L.map(l => { const v = l.split(","); const o = {}; H.forEach((h, i) => { o[h] = (v[i] || "").trim(); }); return o; });
};
async function taifexText(p) {
  const r = await twFetch("https://openapi.taifex.com.tw/v1/" + p, { headers: { "User-Agent": TW_UA, Accept: "application/json, text/csv, */*" } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  /* TAIFEX sometimes serves the file in Big5 instead of UTF-8; read the bytes and decode whichever is right */
  const b = new Uint8Array(await r.arrayBuffer());
  let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(b); } catch (e) { t = new TextDecoder("big5").decode(b); }
  return t.replace(/^\uFEFF/, "");
}
const asRows = t => { const s = t.trim(); return s.startsWith("[") ? JSON.parse(s) : csvRows(s); };
const pick = (o, ...ks) => { for (const k of ks) { if (o[k] != null && o[k] !== "") return o[k]; } return ""; };
export async function twTaifex(url, json, fail) {
  const k = url.searchParams.get("k"), c = String(url.searchParams.get("c") || "TX").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "TX";
  try {
    if (k === "pcr") {
      const v = await twCached("pcr", 3 * 3600e3, async () => asRows(await taifexText("PutCallRatio")).map(r => ({ d: String(pick(r, "Date", "日期")), pv: twNum(pick(r, "PutVolume")), cv: twNum(pick(r, "CallVolume")), vr: twNum(pick(r, "PutCallVolumeRatio%")), po: twNum(pick(r, "PutOI")), co: twNum(pick(r, "CallOI")), or: twNum(pick(r, "PutCallOIRatio%")) })).filter(r => r.d).sort((a, b) => (a.d < b.d ? -1 : 1)));
      return json({ rows: v }, 200, { "Cache-Control": "public, max-age=1800" });
    }
    if (k === "fut") {
      const all = await twCached("futrep2", 1800e3, async () => asRows(await taifexText("DailyMarketReportFut")));
      const rows = all.filter(r => String(pick(r, "Contract", "契約", "商品代號")).trim().toUpperCase() === c).map(r => ({
        d: String(pick(r, "Date", "日期")), m: String(pick(r, "ContractMonth(Week)", "到期月份(週別)")).trim(), sess: /盤後|After/i.test(String(pick(r, "TradingSession", "交易時段"))) ? "盤後" : "一般",
        o: twNum(pick(r, "Open", "開盤價")), h: twNum(pick(r, "High", "最高價")), l: twNum(pick(r, "Low", "最低價")), last: twNum(pick(r, "Last", "最後成交價")), chg: twNum(pick(r, "Change", "漲跌價")),
        vol: twNum(pick(r, "Volume", "成交量")), settle: twNum(pick(r, "SettlementPrice", "結算價")), oi: twNum(pick(r, "OpenInterest", "未沖銷契約量")) })).filter(r => r.m);
      if (!all.length) return fail(502, "SOURCE", "期交所的期貨日報表是空的（可能還沒公布，或期交所暫時沒有提供）");
      if (!rows.length) return fail(404, "NO_DATA", "期交所日報表沒有這個契約（共 " + all.length + " 筆，欄位：" + Object.keys(all[0] || {}).slice(0, 4).join("、") + "）");
      return json({ c, rows }, 200, { "Cache-Control": "public, max-age=900" });
    }
    if (k === "opt") {
      const v = await twCached("optoi:" + c, 1800e3, async () => {
        const all = asRows(await taifexText("DailyMarketReportOpt")).filter(r => String(pick(r, "Contract", "契約")).trim() === (c === "TX" ? "TXO" : c) && !/盤後|After/i.test(String(pick(r, "TradingSession", "交易時段"))));
        const months = [...new Set(all.map(r => String(pick(r, "ContractMonth(Week)", "到期月份(週別)")).trim()))].filter(Boolean).sort();
        const out = { d: all.length ? String(pick(all[0], "Date", "日期")) : "", months: [] };
        months.forEach(m => {
          const by = new Map();
          all.filter(r => String(pick(r, "ContractMonth(Week)", "到期月份(週別)")).trim() === m).forEach(r => {
            const s = twNum(pick(r, "StrikePrice", "履約價")); if (!(s > 0)) return;
            const o = by.get(s) || { s, c: 0, p: 0, cv: 0, pv: 0, cl: null, pl: null };
            const call = /call|買/i.test(String(pick(r, "CallPut", "買賣權"))), oi = twNum(pick(r, "OpenInterest", "未沖銷契約量")) || 0, vol = twNum(pick(r, "Volume", "成交量")) || 0, last = twNum(pick(r, "SettlementPrice", "結算價")) || twNum(pick(r, "Last", "最後成交價"));
            if (call) { o.c = oi; o.cv = vol; o.cl = last; } else { o.p = oi; o.pv = vol; o.pl = last; }
            by.set(s, o);
          });
          const strikes = [...by.values()].sort((a, b) => a.s - b.s);
          if (strikes.length) out.months.push({ m, strikes });
        });
        return out;
      });
      if (!v.months.length) return fail(404, "NO_DATA", "期交所日報表沒有選擇權資料");
      return json(v, 200, { "Cache-Control": "public, max-age=900" });
    }
    return fail(400, "bad_request", "k must be pcr, fut or opt");
  } catch (e) { return fail(502, "SOURCE", "期交所資料讀不到"); }
}

/* ---------- ETFs ---------- */
export async function twEtf(url, json, fail) {
  const c = String(url.searchParams.get("c") || "").trim().toUpperCase();
  if (!c) {
    try {
      const v = await twCached("alletf", 60000, async () => {
        const r = await twFetch("https://mis.twse.com.tw/stock/data/all_etf.txt?" + Date.now(), { headers: { "User-Agent": TW_UA, Accept: "application/json, text/plain, */*" } });
        const j = JSON.parse((await r.text()).replace(/^﻿/, "")), rows = [];
        (j.a1 || []).forEach(g => (g.msgArray || []).forEach(x => rows.push({ c: String(x.a || ""), n: String(x.b || ""), units: twNum(x.c), unitsChg: twNum(x.d), px: twNum(x.e), nav: twNum(x.f), prem: twNum(x.g), navPrev: twNum(x.h), d: String(x.i || ""), tm: String(x.j || "") })));
        return rows.filter(x => x.c);
      });
      return json({ rows: v }, 200, { "Cache-Control": "public, max-age=60" });
    } catch (e) { return fail(502, "SOURCE", "證交所的 ETF 淨值資料讀不到"); }
  }
  if (!okCode(c)) return fail(400, "BAD_CODE", "Bad code");
  const ex = url.searchParams.get("x") === "TWO" ? "TWO" : "TW";
  try {
    const v = await twCached("etfp:" + c + ex, 6 * 3600e3, async () => {
      const r = await fetch(`https://tw.stock.yahoo.com/quote/${c}.${ex}/holding`, { headers: { "User-Agent": TW_UA, Accept: "text/html" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return etfProfile(await r.text());
    });
    if (!v) return fail(404, "NO_DATA", "Yahoo 沒有這檔 ETF 的資料");
    return json(v, 200, { "Cache-Control": "public, max-age=3600" });
  } catch (e) { return fail(502, "SOURCE", "ETF 資料讀不到"); }
}
/* the profile sits in the page's state JSON: find each object by its key and read it with a bracket counter */
export function jsonAt(s, key) {
  const i = s.indexOf('"' + key + '":'); if (i < 0) return null;
  let j = i + key.length + 3; while (s[j] === " ") j++;
  const open = s[j], close = open === "{" ? "}" : open === "[" ? "]" : null; if (!close) return null;
  let depth = 0, str = false;
  for (let k = j; k < s.length && k < j + 400000; k++) {
    const ch = s[k];
    if (str) { if (ch === "\\") k++; else if (ch === '"') str = false; continue; }
    if (ch === '"') str = true; else if (ch === open) depth++; else if (ch === close && --depth === 0) { try { return JSON.parse(s.slice(j, k + 1)); } catch (e) { return null; } }
  }
  return null;
}
export function etfProfile(html) {
  const info = jsonAt(html, "etfInfo"), D = (info && info.data) || {}, B = D.basicInfo || {}, P = D.performance || {}, F = D.portfolio || {};
  const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const loc = v => (v && typeof v === "object" ? String(v.local || v.global || "") : String(v == null ? "" : v));
  const top = F.top10Holdings, ind = F.investIndustryWeights, alloc = F.assetAllocation, prem = P.premiumDiscount;
  const ret = o => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace(/^(price|nav)_?/, "").replace(/^Ytd$/i, "ytd"), num(v)])) : null);
  const out = {
    name: loc(B.name), full: loc(B.fundDisplayName), issuer: loc(B.providerCompanyName), index: loc(B.primaryProspectusBenchmark), start: String(B.inceptionDate || ""),
    cat: loc(B.category), region: loc(B.investRegion), mgr: loc(B.fundManagerName), fee: String(B.managementfeeMax || B.managementfee || ""), custody: loc(B.custodianfee), freq: String(B.divCashFreq || ""),
    size: num(B.totalAssets), sizeDate: String(B.totalAssetsDate || ""),
    top: top && Array.isArray(top.holdingDetail) ? top.holdingDetail.map(h => ({ c: String(h.ticker || "").replace(/\.TWO?$/, ""), n: String(h.name || ""), w: num(h.weighting) })) : [],
    topDate: top && top.date ? String(top.date) : "",
    ind: ind && Array.isArray(ind.detail) ? ind.detail.map(h => ({ n: String(h.name || ""), w: num(h.weighting) })) : [],
    alloc: alloc ? { stock: num(alloc.stock), bond: num(alloc.bond), cash: num(alloc.cash), other: num(alloc.other), date: String(alloc.date || "") } : null,
    prem: prem ? { d: String(prem.date || ""), v: num(prem.daily) } : null,
    ret: { total: ret(P.totalReturn), nav: ret(P.navReturn), date: String(P.returnDate || "") },
  };
  return out.top.length || out.ind.length || out.size != null ? out : null;
}

/* ---------- 公開申購 (IPO lottery) ---------- */
export async function twIpo(url, json, fail) {
  try {
    const v = await twCached("ipo", 3 * 3600e3, async () => {
      const r = await twFetch("https://www.twse.com.tw/rwd/zh/announcement/publicForm?response=json", { headers: { "User-Agent": TW_UA, Accept: "application/json" } });
      const j = await r.json(); if (j.stat !== "OK" || !Array.isArray(j.fields) || !Array.isArray(j.data)) throw new Error("bad data");
      return { fields: j.fields.map(String), rows: j.data.map(r => r.map(x => String(x == null ? "" : x).trim())) };
    });
    return json(v, 200, { "Cache-Control": "public, max-age=1800" });
  } catch (e) { return fail(502, "SOURCE", "證交所的公開申購公告讀不到"); }
}

/* ---------- convertible bonds in issue ---------- */
export async function twCb(url, json, fail) {
  try {
    const v = await twCached("cbs", 6 * 3600e3, async () => {
      const a = await getJSON("https://www.tpex.org.tw/openapi/v1/bond_ISSBD5_data", 15000);
      if (!Array.isArray(a)) throw new Error("bad data");
      return a.filter(r => String(r.BondCode || "").trim()).map(r => ({ c: String(r.BondCode).trim(), n: String(r.ShortName || "").trim(), co: String(r.IssuerCode || "").trim(), con: String(r.IssuerName || "").trim(),
        issue: String(r.IssueDate || ""), mat: String(r.MaturityDate || ""), amt: twNum(r.IssueAmount), out: twNum(r.OutstandingAmount), conv: twNum(r["Conversion/ExchangePriceAtIssuance"]),
        cs: String(r["Conversion/ExchangePeriodStartDate"] || ""), ce: String(r["Conversion/ExchangePeriodEndDate"] || ""), put: String(r.PutOptionDate || ""), putPx: twNum(r.PutOptionPrice),
        coupon: twNum(r.CouponRate), list: String(r.ListingDate || ""), uw: String(r.Underwriter || "").replace(/^\w+?(?=[^\w])/, "").trim() }));
    });
    return json({ rows: v }, 200, { "Cache-Control": "public, max-age=3600" });
  } catch (e) { return fail(502, "SOURCE", "櫃買中心的可轉債資料讀不到"); }
}
