/* TWstock: the whole app in three tabs.
   總覽      four indices (TAIEX, TAIEX futures, electronics, finance), a market strip, and every TWSE-listed stock in one
             searchable, sortable list (price, change, volume, ★ to follow).
   自選股    the followed stocks as cards.
   個股分析  one stock: price, K-line with moving averages, Bollinger bands, volume, KD, MACD and RSI, a rule-based
             technical snapshot, fundamentals and institutional flows, news and announcements, and the AI analyst team.

   Data
   - Closing data straight from TWSE open data (works without any backend): STOCK_DAY_ALL, MI_INDEX, FMTQIK, BFI82U,
     STOCK_DAY (history), BWIBBU_ALL, t187ap05_L, T86.
   - Intraday quotes, the futures quote, headlines and the AI analysis come from the Worker (/tw/rt, /tw/news,
     /tw/analyze in the EZexams repo, tools/ezexams-worker.js). When the Worker does not answer, the page keeps
     working on closing data and says what could not be read.
   - Anything that cannot be read is shown as "讀不到": no sample numbers, no stale or fallback values.
   No accounts: the watchlist stays in this browser, and a random device id (twstock-device) tells the Worker which
   device's saved analyses and alert list are which. */
(function () {
  "use strict";
  const root = document.getElementById("dash");
  if (!root) return;
  const WORKER = "https://twstock-ai.ta77199ta.workers.dev";
  /* this browser's random id, made once; the Worker keys today's saved analyses and the alert list by it */
  const DEVICE = (() => {
    let d = null; try { d = localStorage.getItem("twstock-device"); } catch (e) {}
    if (!/^[0-9a-f]{32}$/.test(d || "")) {
      d = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
      try { localStorage.setItem("twstock-device", d); } catch (e) {}
    }
    return d;
  })();
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));
  const ok = Number.isFinite;
  const { clamp } = TWU;
  const { esc } = TWU;
  const num = v => { const n = parseFloat(String(v == null ? "" : v).replace(/[,\s%]/g, "").replace(/^\+/, "")); return ok(n) ? n : NaN; };
  const fmt = (n, d = 0) => (ok(n) ? n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
  const dig = p => (p >= 1000 ? 0 : p >= 100 ? 1 : 2);
  const signed = (v, d = 2) => (ok(v) ? (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), d) : "—");
  const pct = v => (ok(v) ? signed(v, 2) + "%" : "—");
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const arrow = v => (v > 0 ? "▲" : v < 0 ? "▼" : "");
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const whyOf = e => (e && /^HTTP (\d+)/.test(e.message || "") ? "Worker 或來源回應錯誤，" + e.message : e && e.message && !/Failed to fetch|Load failed|NetworkError/i.test(e.message) ? e.message : "網路連不上 Worker 或來源");
  /* analysis results are kept for 5 minutes (survive a refresh), then dropped: key -> { t, v } in localStorage */
  const RES_TTL = 5 * 60 * 1000;
  const resGet = k => { try { const o = JSON.parse(localStorage.getItem("twres:" + k) || "null"); if (o && Date.now() - o.t < RES_TTL) return o; localStorage.removeItem("twres:" + k); } catch (e) {} return null; };
  const resSet = (k, v) => { try { localStorage.setItem("twres:" + k, JSON.stringify({ t: Date.now(), v })); } catch (e) {} };
  try { Object.keys(localStorage).filter(k => k.startsWith("twres:")).forEach(k => resGet(k.slice(6))); } catch (e) {}   /* expired ones go at start-up */
  /* a request that never answers would leave "讀取中…" on screen for ever: give up after 12 seconds */
  const J = url => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000); return TWDom.fetch(url, { cache: "no-store", signal: ac.signal }).then(async r => { if (!r.ok) { let m = ""; try { const j = await r.json(); m = j && j.error && j.error.message ? String(j.error.message) : ""; } catch (e) {} throw new Error(m ? m + "（HTTP " + r.status + "）" : "HTTP " + r.status); } return r.json(); }).catch(e => { throw e && e.name === "AbortError" ? new Error("逾時（12 秒沒有回應）") : e; }).finally(() => clearTimeout(t)); };
  /* "115/11/03" (ROC year), "2026/11/03" and "1151103" all become "20261103" */
  const ymd = v => { const m = String(v).match(/(\d{2,4})\D?(\d{2})\D?(\d{2})/); if (!m) return ""; let y = +m[1]; if (y < 1911) y += 1911; return y + m[2] + m[3]; };
  const slash = ds => (ds ? `${ds.slice(0, 4)}/${ds.slice(4, 6)}/${ds.slice(6)}` : "");
  /* "收盤 13:33", with the date in front whenever the quote is not from today (e.g. read the next morning) */
  const nowTM = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(11, 19);   /* a card's time is when it last asked the source, every poll, even when the market is shut or the number did not change */
  const twStamp = it => { if (!it || !it.src) return ""; const t = it.pollAt ? " " + it.pollAt : (it.tm ? " " + it.tm.slice(0, 5) : ""), d = !it.pollAt && it.day && it.day !== taipei().ymd && !/\d+\/\d+/.test(it.src) ? shortDay(it.day) + " " : ""; return d + it.src + t; };
  window.twStamp = twStamp; window.twStampAt = it => { if (it && it.pollAt) return it.pollAt + " 更新"; if (!it || !it.tm) return ""; const d = it.day || taipei().ymd; return shortDay(d) + " " + it.tm.slice(0, 5) + " 更新"; };
  const shortDay = ds => +ds.slice(4, 6) + "/" + +ds.slice(6);
  const pick = (o, ...subs) => { const k = Object.keys(o).find(x => subs.every(s => x.includes(s))); return k ? o[k] : undefined; };
  /* Taipei wall clock, wherever the device is */
  function taipei() {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Taipei", weekday: "short", hour: "2-digit", minute: "2-digit", year: "numeric", month: "2-digit", day: "2-digit", hour12: false }).formatToParts(new Date());
    const g = t => (p.find(x => x.type === t) || {}).value || "";
    return { wd: g("weekday"), mins: +g("hour") % 24 * 60 + +g("minute"), ymd: g("year") + g("month") + g("day") };
  }
  const twT = off => { const S = window.TWSet; return !S || S.twTrading(S.twDay(off)); };   /* is today (or yesterday: -1) a Taiwan trading day, holidays included */
  const nightOpen = () => { const t = taipei(); return (!/Sat|Sun/.test(t.wd) && twT(0) && t.mins >= 900) || (!/Sun|Mon/.test(t.wd) && twT(-1) && t.mins < 300); };   /* futures night session 15:00–05:00 */
  const marketOpen = () => { const t = taipei(); return !/Sat|Sun/.test(t.wd) && twT(0) && t.mins >= 525 && t.mins <= 825; };   /* 08:45–13:45 */
  /* when the futures session running now began (Taipei: day 08:45, night 15:00 of today, or of yesterday after midnight) */
  const futSessStart = () => { const t = taipei(), base = Date.parse(t.ymd.slice(0, 4) + "-" + t.ymd.slice(4, 6) + "-" + t.ymd.slice(6) + "T00:00:00+08:00"); return nightOpen() ? (t.mins >= 900 ? base + 15 * 3600e3 : base - 9 * 3600e3) : base + 525 * 60e3; };
  /* the label for a futures quote: while its session is still open but nothing has traded for a while it is the last trade, not a close */
  const futSrc = f => f.src === "night" ? "夜盤" : f.src === "rt" ? "盤中" : ((f.sess === "夜盤" && nightOpen()) || (f.sess === "日盤" && marketOpen())) ? f.sess + " 最後成交" : (f.sess || "") + "收盤";
  /* may a quote be called 盤中? only 09:00–13:35 (the closing auction prints a little late) and only when it is dated today: on a holiday the quotes that arrive are the last session's */
  const inSession = day => { const t = taipei(); return !/Sat|Sun/.test(t.wd) && t.mins >= 540 && t.mins <= 815 && (!day || day === t.ymd); };
  const quoteNote = s => (inSession(s.day) ? `盤中 ${s.tm || ""}` : `收盤 ${slash(s.day || DB.date)}`);

  /* ---------------- state ---------------- */
  const DEFAULT_WATCH = ["2330", "2317", "2454", "2308", "2881", "0050"];
  const DB = { list: [], by: new Map(), live: false, date: "", rt: null, rtAt: "", err: "" };
  const IDX = [{ k: "t00", name: "加權指數", en: "TAIEX" }, { k: "fut", name: "台指期", en: "TX" }, { k: "o00", name: "櫃買指數", en: "TPEx" }, { k: "exf", name: "電子期", en: "EXF" },
    { k: "dji", name: "道瓊", en: "DJIA", us: "^DJI" }, { k: "spx", name: "標普 500", en: "S&P 500", us: "^GSPC" }, { k: "ixic", name: "那斯達克", en: "NASDAQ", us: "^IXIC" }, { k: "sox", name: "費城半導體", en: "SOX", us: "^SOX" }];
  const T_START = Date.now(); setTimeout(() => { try { paintIdx(); } catch (e) {} }, 31000); setTimeout(() => { try { paintIdx(); } catch (e) {} }, 6200);   /* "讀不到資料" only after 30 seconds of trying */
  const isFut = k => k === "fut" || k === "exf";
  const MKT = { rows: null, inst: null };          /* TAIEX history rows and the institutions of the day */
  let WATCH = store.get("twtrade-watch", DEFAULT_WATCH);
  /* five watchlists 自選1–自選5; 自選1 is WATCH (the 自選股 tab, sidebar, alerts) */
  const WL_SEED = [
    ["6770", "2383", "3260", "4967", "5475", "8358", "3131", "6187", "3583", "2330", "2454", "2317", "2303", "3037", "2515", "1711", "2103", "3231", "2408", "2382", "1301", "6285", "2883", "1314", "2485", "3481", "3017", "1802", "2308", "2449", "2327", "4916", "2367", "5309", "7742"],
    ["2887", "0050", "0056", "00878", "00919", "00929", "006208", "00403A", "0052"]];
  let LISTS = store.get("twtrade-wl", null);
  if (!Array.isArray(LISTS) || LISTS.length !== 5) LISTS = [WATCH.slice(), [], [], [], []];
  if (!store.get("twtrade-wl-seed", 0)) { LISTS[0] = WL_SEED[0].slice(); LISTS[1] = WL_SEED[1].slice(); WATCH = LISTS[0]; store.set("twtrade-watch", WATCH); store.set("twtrade-wl", LISTS); store.set("twtrade-wl-seed", 1); }
  LISTS[0] = WATCH;
  const listIdx = () => (/^w[1-5]$/.test(VIEW.preset) ? +VIEW.preset[1] - 1 : 0);
  const IND = Object.assign({ ma: true, boll: false, vol: true, kd: true, macd: false, rsi: false }, store.get("twmain-ind", {}));
  const IVS = [["d", "日"], ["w", "週"], ["m", "月"], ["1", "1分"], ["5", "5分"], ["15", "15分"], ["30", "30分"], ["60", "60分"]];
  let SPAN = store.get("twmain-span", 60);
  const VIEW = { q: "", preset: "w1", key: "ord", dir: 1, shown: 50 };
  let CODE = store.get("twmain-code", "2330");

