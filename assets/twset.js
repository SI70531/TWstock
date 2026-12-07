/* TWstock settings: one small store (twmain-set, kept by the backup) that other files read.
   ud    "tw" 紅漲綠跌 (default) | "intl" 綠漲紅跌
   home  tab opened on a fresh visit ("" = 總覽)
   lst   默認 sub-tab of 股票      cmode / cmine  日曆 default view and scope
   poll  "auto" | "5" | "10" | "manual"       speed  animation time scale
   motion "0" full motion (default) | "1" reduce motion: the ticker and backdrop stand still, no count-up or tilt. Only this setting decides it; the system setting is not followed */
(function () {
  const K = "twmain-set", DEF = { ud: "tw", home: "", lst: "ls", cmode: "list", cmine: "0", poll: "auto", speed: "2", motion: "0", acc: "os" };
  let S = {}; try { S = JSON.parse(localStorage.getItem(K) || "{}") || {}; } catch (e) {}
  const get = k => (k === "speed" ? DEF.speed : S[k] == null ? DEF[k] : S[k]);   /* the animation speed is fixed (no setting): every animation runs at twice its base duration */
  function apply() {
    document.documentElement.dataset.ud = get("ud");
    if (get("motion") === "1") document.documentElement.dataset.calm = "1"; else delete document.documentElement.dataset.calm;
    if (get("acc") === "os" && accOK()) document.documentElement.dataset.acc = "os"; else delete document.documentElement.dataset.acc;
  }
  /* the computer's own accent colour: only on a computer (fine pointer that hovers, not a phone or tablet) and only where the browser hands it to pages.
     Chrome and Edge give it only to the site installed as an app; Firefox gives it in an ordinary tab too */
  const accPC = () => { try { return matchMedia("(hover: hover) and (pointer: fine)").matches && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); } catch (e) { return false; } };
  const accApp = () => { try { return matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)").matches; } catch (e) { return false; } };
  const accOK = () => { try { if (!accPC() || !CSS.supports("color", "AccentColor") || !CSS.supports("color", "oklch(from red l c h)")) return false; return /Firefox\//.test(navigator.userAgent) || accApp(); } catch (e) { return false; } };
  const accWhy = () => !accPC() ? "只在電腦上跟隨電腦的強調色。" : accOK() ? "" : /Chrome|Edg\//.test(navigator.userAgent) ? "Chrome／Edge 只在把網站安裝成 App 時才讀得到電腦的強調色，現在用網站預設色。" : "這個瀏覽器讀不到電腦的強調色，現在用網站預設色。";
  function set(k, v) {
    S[k] = v; try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) {}
    apply(); document.dispatchEvent(new CustomEvent("twset:change", { detail: { k, v } }));
  }
  /* a repaint with exactly the same markup (a live tick that changed nothing, a second load of the same data) leaves the existing nodes alone, so nothing grows, draws or counts a second time */
  (function () {
    const d = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML"); if (!d || !d.set) return;
    let tabAt = -1e9; document.addEventListener("twdash:tab", () => { tabAt = performance.now(); }, true);   /* opening a tab repaints for real, so its figures play again */
    Object.defineProperty(Element.prototype, "innerHTML", {
      configurable: true, enumerable: d.enumerable, get: d.get,
      set(v) {
        if (typeof v === "string" && v.length > 60 && performance.now() - tabAt > 900 && this.__ih === v && this.isConnected && this.firstChild === this.__if && this.lastChild === this.__il && this.childNodes.length === this.__in && !/^(SCRIPT|STYLE|TEXTAREA|SELECT)$/.test(this.tagName) && d.get.call(this).length === this.__il2) return;
        d.set.call(this, v);
        if (typeof v === "string" && v.length > 60) { this.__ih = v; this.__if = this.firstChild; this.__il = this.lastChild; this.__in = this.childNodes.length; this.__il2 = d.get.call(this).length; } else this.__ih = null;
      }
    });
  })();
  /* animation speed: every Web Animations call (almost all motion here) has its duration and delay scaled */
  const orig = Element.prototype.animate;
  /* every large animation (base duration of 350 ms or more) runs the same length: 750 ms, which is 1.5 s after the x2 scale; short touches (hover, press) keep their own */
  const BIG = 350, STD = 750;
  /* rows, bars and tiles of one list all start (and, with equal durations, end) together: the first one's delay is used for its siblings created in the same moment */
  const GRP = new Map(); let grpT = 0;
  const groupKey = el => {
    if (!el || !el.closest || el.namespaceURI === "http://www.w3.org/2000/svg" && el.tagName !== "rect") return null;
    const host = el.closest(".dcard, .mcard, .card, .ixdetail, .board, .dpanel") || el.parentElement; if (!host) return null;
    const id = host.__gid || (host.__gid = ++grpId);
    return id + "|" + el.tagName + "|" + (String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).split(" ")[0]);
  };
  let grpId = 0;
  function syncDelay(el, kf, o) {
    if (!o || typeof o !== "object" || !Array.isArray(kf) || (o.delay != null && typeof o.delay !== "number")) return o;
    const d0 = o.delay || 0;
    const k0 = groupKey(el); if (!k0) return o;
    const now = performance.now(); if (now - grpT > 40) { GRP.clear(); }
    const k = k0 + "|" + Object.keys(kf[0] || {}).join(",");
    const g = GRP.get(k);
    if (g === undefined) { GRP.set(k, d0); grpT = now; return o; }
    return g === d0 ? o : Object.assign({}, o, { delay: g });
  }
  Element.prototype.animate = function (kf, o) {
    const f = +get("speed") || 1;
    o = syncDelay(this, kf, o);
    if (o != null && typeof o === "object" && typeof o.duration === "number" && o.duration >= BIG) o = Object.assign({}, o, { duration: STD });
    else if (typeof o === "number" && o >= BIG) o = STD;
    if (f !== 1 && o != null) {
      if (typeof o === "number") o = o * f;
      else { o = Object.assign({}, o); if (typeof o.duration === "number") o.duration *= f; if (typeof o.delay === "number") o.delay *= f; }
    }
    /* a fade-out must stay faded until its element is removed, or Safari flashes it back for one frame */
    if (Array.isArray(kf) && kf.length > 1 && kf[kf.length - 1] && +kf[kf.length - 1].opacity === 0 && String(kf[kf.length - 1].opacity) === "0") {
      if (o == null) o = { duration: 400, fill: "forwards" };
      else if (typeof o === "number") o = { duration: o, fill: "forwards" };
      else if (!o.fill) o = Object.assign({}, o, { fill: "forwards" });
    }
    return orig.call(this, kf, o);
  };
  /* the CSS animations and transitions (hover, tabs, sheets…) run on the same scale: each one is slowed or sped up the moment it starts */
  function scaleCss(e) {
    const f = +get("speed") || 1; if (f === 1) return;
    const t = e.target; if (!t || !t.getAnimations || (t.classList && t.classList.contains("tape-track"))) return;
    t.getAnimations().forEach(a => { const n = a.constructor && a.constructor.name; if ((n === "CSSAnimation" || n === "CSSTransition") && !a.__sc) { a.__sc = 1; try { const d = a.effect.getTiming().duration; if (typeof d === "number" && d >= BIG && d !== STD && isFinite(a.effect.getTiming().iterations) && a.effect.getTiming().iterations === 1) a.effect.updateTiming({ duration: STD }); } catch (x) {} a.playbackRate = 1 / f; } });
  }
  document.addEventListener("animationstart", scaleCss, true); document.addEventListener("transitionrun", scaleCss, true);
  /* NYSE regular session 09:30-16:00 New York (13:00 close on the day after Thanksgiving and on Christmas Eve), Mon-Fri, minus market holidays */
  const nth = (y, m, wd, n) => { let d = new Date(Date.UTC(y, m, 1)), c = 0; while (true) { if (d.getUTCDay() === wd && ++c === n) return d.getUTCDate(); d = new Date(d.getTime() + 864e5); } };
  const lastMon = (y, m) => { let d = new Date(Date.UTC(y, m + 1, 0)); while (d.getUTCDay() !== 1) d = new Date(d.getTime() - 864e5); return d.getUTCDate(); };
  function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451); return [Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1]; }
  function nyseHolidays(y) {
    const obs = (m, d) => { const w = new Date(Date.UTC(y, m, d)).getUTCDay(); return w === 6 ? [m, d - 1] : w === 0 ? [m, d + 1] : [m, d]; };
    const [em, ed] = easter(y), gf = new Date(Date.UTC(y, em, ed - 2));
    return new Set([obs(0, 1), [0, nth(y, 0, 1, 3)], [1, nth(y, 1, 1, 3)], [gf.getUTCMonth(), gf.getUTCDate()], [4, lastMon(y, 4)], obs(5, 19), obs(6, 4), [8, nth(y, 8, 1, 1)], [10, nth(y, 10, 4, 4)], obs(11, 25)].map(x => x[0] + "-" + x[1]));
  }
  function usOpen(now) {
    const p = {}; new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short" }).formatToParts(new Date(now || Date.now())).forEach(x => { p[x.type] = x.value; });
    const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), y = +p.year, m = +p.month - 1, d = +p.day, t = +p.hour * 60 + +p.minute;
    if (wd < 1 || wd > 5 || nyseHolidays(y).has(m + "-" + d)) return false;
    const tg = nth(y, 10, 4, 4), early = (m === 10 && d === tg + 1) || (m === 11 && d === 24);
    return t >= 570 && t < (early ? 780 : 960);
  }
  /* Taiwan exchange holidays (TWSE schedule, read for this year and next and kept for the day) decide whether the Taiwan stock and futures sessions run;
     until they are read only weekends count. Nobody can know a typhoon day in advance. */
  const TWH = {}, pad2 = n => String(n).padStart(2, "0"), iso = (y, m0, d) => y + "-" + pad2(m0 + 1) + "-" + pad2(d);
  function twHolidays(y) {
    const key = "twset-twhol-" + y, today = new Date().toISOString().slice(0, 10);
    try { const c = JSON.parse(localStorage.getItem(key) || "null"); if (c && c.at === today && Array.isArray(c.d)) { c.d.forEach(d => { TWH[d] = 1; }); return; } } catch (e) {}
    fetch(`https://www.twse.com.tw/rwd/zh/holidaySchedule/holidaySchedule?response=json&queryYear=${y}`, { cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject()).then(j => {
      const out = []; (j.data || []).forEach(r => { const c = String(r[0]); let d = ""; const a = c.match(/(\d{4})-(\d{2})-(\d{2})/), b = c.match(/(\d{2,3})年(\d{1,2})月(\d{1,2})日/); if (a) d = c.slice(0, 10); else if (b) d = iso(+b[1] + 1911, +b[2] - 1, +b[3]); if (d && !/開始交易|最後交易/.test(String(r[1] || ""))) out.push(d); });
      if (out.length) { out.forEach(d => { TWH[d] = 1; }); try { localStorage.setItem(key, JSON.stringify({ at: today, d: out })); } catch (e) {} }
    }).catch(() => {});
  }
  { const y = new Date(Date.now() + 8 * 3600e3).getUTCFullYear(); twHolidays(y); twHolidays(y + 1); }
  /* is this Taipei calendar date (YYYY-MM-DD) a day the Taiwan exchange trades: a weekday that is not a listed holiday */
  const twTrading = d => { const w = new Date(d + "T00:00:00Z").getUTCDay(); return w >= 1 && w <= 5 && !TWH[d]; };
  const twDay = off => new Date(Date.now() + 8 * 3600e3 + (off || 0) * 864e5).toISOString().slice(0, 10);
  /* US index futures (CME Globex): Sunday 18:00 to Friday 17:00 New York time, closed 17:00-18:00 daily; on an NYSE holiday they stay shut until the 18:00 reopening */
  function usFutOpen() {
    try {
      const p = {}; new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short" }).formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
      const d = p.weekday, m = +p.hour * 60 + +p.minute, hol = nyseHolidays(+p.year).has((+p.month - 1) + "-" + +p.day);
      if (d === "Sat") return false;
      if (d === "Sun") return m >= 1080;
      if (d === "Fri") return m < 1020 && !hol;
      return hol ? m >= 1080 : (m < 1020 || m >= 1080);
    } catch (e) { return false; }
  }
  /* what the market data itself says (set by the code that reads it): a state older than its limit is dropped, and the clock-and-holiday rules answer instead */
  const LIVE = {};
  const setLive = (k, v) => { if (v === undefined || v === null) delete LIVE[k]; else LIVE[k] = { v: !!v, at: Date.now() }; };
  const live = (k, ttl, fallback) => { const x = LIVE[k]; return x && Date.now() - x.at < ttl ? x.v : fallback; };
  apply();
  window.TWSet = { get, set, DEF, accPC, accOK, accWhy, usOpen, usFutOpen, setLive, live, twTrading, twDay, calm: () => get("motion") === "1", k: () => +get("speed") || 1 };
})();
