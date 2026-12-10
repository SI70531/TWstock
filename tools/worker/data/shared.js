import { TW_UA, twCache, twCached, twFetch } from "../core.js";
import { pmStore } from "../do.js";

export const twNum = v => { const n = parseFloat(String(v == null ? "" : v).replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
export const twClip = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
export const twToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
export const PM_SYMS = [["^GSPC", "S&P 500"], ["^IXIC", "Nasdaq"], ["^DJI", "道瓊"], ["^SOX", "費城半導體"], ["TSM", "台積電 ADR"], ["^VIX", "VIX"], ["^TNX", "美 10 年債殖利率"], ["TWD=X", "美元兌新台幣"], ["DX-Y.NYB", "美元指數"], ["CL=F", "原油"], ["NVDA", "輝達"], ["^TWII", "加權指數"], ["^N225", "日經"], ["ES=F", "美股期貨"]];
export const WD = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];
/* candidates for the pre-market picks: stocks recommended for an order today (screened below), the owner's holdings and watchlist;
   each with a few numbers from about a year of Yahoo Taiwan daily bars */
export const PM_FIXED = ["0050", "2330", "2454"];
export const hesc = v => String(v == null ? "" : v).replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]);
export const IDX_STEP = 1.5, STK_STEP = 5;
/* which session is open now (Taipei); weekends: no day session, night session runs Monday–Friday evenings into the next morning */
export function twSession(d) {
  const t = new Date(d.getTime() + 8 * 3600e3), wd = t.getUTCDay(), m = t.getUTCHours() * 60 + t.getUTCMinutes();
  if (wd >= 1 && wd <= 5 && m >= 9 * 60 && m <= 13 * 60 + 30) return { s: "day", day: t.toISOString().slice(0, 10), m };
  if ((wd >= 1 && wd <= 5 && m >= 15 * 60) || (wd >= 2 && wd <= 6 && m < 5 * 60)) {
    const start = m < 5 * 60 ? new Date(t.getTime() - 864e5) : t;
    return { s: "night", day: start.toISOString().slice(0, 10) + "N", m };
  }
  return null;
}
/* Telegram messages the owner can switch off on the site (all on unless set to false) */
export const ALERT_OPTS = ["stock", "index", "news", "bell", "notes"];
export const tgOn = async (env, k) => ((await pmStore(env, "wl").catch(() => ({}))).opt || {})[k] !== false;

/* ---------- the close summary: 15:30 Taipei on trading days (TWSE's daily report and the day's institutional flows are out by then) ---------- */
export const CLOSE_CRON = "30 7 * * MON-FRI", MID_CRON = "0 5 * * MON-FRI", WEEK_CRON = "0 1 * * SAT";   /* 15:30 and 13:00 Taipei */
export const pctOf = (z, ch) => (z > 0 && ch != null && z - ch > 0 ? Math.round(ch / (z - ch) * 10000) / 100 : null);
export const taipeiDays = (n, from) => { const out = []; let d = new Date((from || Date.now()) + 8 * 3600e3); while (out.length < n) { if (d.getUTCDay() % 6) out.push(d.toISOString().slice(0, 10).replace(/-/g, "")); d = new Date(d.getTime() - 864e5); } return out; };
export const codeOf = url => { const c = String(url.searchParams.get("c") || "").trim().toUpperCase(); return /^[0-9A-Z]{4,6}$/.test(c) ? c : ""; };

/* US indices, SOX, FX, oil and the 10-year yield (the same list the pre-market note reads) */
/* NYSE regular session, New York time: Mon-Fri 09:30-16:00 (holidays and early closes included), so the US rows can be kept fresh only while it matters */
export function twUsOpen(now) {
  const p = {}; new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short" }).formatToParts(new Date(now || Date.now())).forEach(x => { p[x.type] = x.value; });
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), y = +p.year, m = +p.month - 1, d = +p.day, t = +p.hour * 60 + +p.minute;
  if (wd < 1 || wd > 5) return false;
  const nth = (mo, w, n) => { let c = 0; for (let k = 1; k <= 31; k++) { const x = new Date(Date.UTC(y, mo, k)); if (x.getUTCMonth() !== mo) break; if (x.getUTCDay() === w && ++c === n) return k; } return 0; };
  const lastMon = mo => { for (let k = 31; k > 0; k--) { const x = new Date(Date.UTC(y, mo, k)); if (x.getUTCMonth() === mo && x.getUTCDay() === 1) return k; } return 0; };
  const obs = (mo, k) => { const w = new Date(Date.UTC(y, mo, k)).getUTCDay(); return w === 6 ? [mo, k - 1] : w === 0 ? [mo, k + 1] : [mo, k]; };
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k2 = c % 4, l = (32 + 2 * e + 2 * i - h - k2) % 7, mm = Math.floor((a + 11 * h + 22 * l) / 451);
  const gf = new Date(Date.UTC(y, Math.floor((h + l - 7 * mm + 114) / 31) - 1, ((h + l - 7 * mm + 114) % 31) + 1 - 2));
  const hol = new Set([obs(0, 1), [0, nth(0, 1, 3)], [1, nth(1, 1, 3)], [gf.getUTCMonth(), gf.getUTCDate()], [4, lastMon(4)], obs(5, 19), obs(6, 4), [8, nth(8, 1, 1)], [10, nth(10, 4, 4)], obs(11, 25)].map(x => x[0] + "-" + x[1]));
  if (hol.has(m + "-" + d)) return false;
  const early = (m === 10 && d === nth(10, 4, 4) + 1) || (m === 11 && d === 24);
  return t >= 570 && t < (early ? 780 : 960);
}
/* ---- three more TWSE day reports: day trading, securities lending, foreign holding. Each tries the last trading days until one has data. ---- */
export async function twRwdTable(path, ds, need) {
  return twCached("rwd:" + path + ds, 12 * 3600e3, async () => {
    const j = await (await twFetch(`https://www.twse.com.tw/rwd/zh/${path}${path.includes("?") ? "&" : "?"}date=${ds}&response=json`, { headers: { "User-Agent": TW_UA } })).json();
    const t = Array.isArray(j.tables) ? j.tables.find(x => x && Array.isArray(x.fields) && Array.isArray(x.data) && x.data.length > 50 && need(x.fields)) : (Array.isArray(j.fields) && Array.isArray(j.data) && need(j.fields) ? j : null);
    return j.stat === "OK" && t ? { fields: t.fields, data: t.data } : null;
  });
}
export async function twFirstDay(path, need, skip) {
  let n = 0;
  for (const ds of taipeiDays(14)) {
    let t = null; try { t = await twRwdTable(path, ds, need); } catch (e) { twCache.delete("rwd:" + path + ds); }
    if (!t) { twCache.delete("rwd:" + path + ds); continue; }
    if (n++ >= (skip || 0)) return { ds, t };
  }
  return null;
}
export const twDay8 = ds => ds.slice(0, 4) + "-" + ds.slice(4, 6) + "-" + ds.slice(6);
