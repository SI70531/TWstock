  /* ---------------- intraday quotes through the Worker ---------------- */
  let rtTimer = 0, rtBusy = false, rtFailAt = 0, rtFails = 0;
  /* live quotes stopped arriving: show "讀不到" instead of the last live numbers */
  function rtDrop() {
    DB.list.forEach(s => { if (s.rt) Object.assign(s, { price: NaN, chg: 0, pct: 0, rt: false, flash: "" }); });
    IDX.forEach(i => { if (i.rt && !i.us) Object.assign(i, { z: NaN, y: NaN, h: NaN, l: NaN, tm: "", src: "", rt: false }); });
    try { paintLive(); paintIdx(); } catch (e) {}
  }
  function rtCodes() {
    if (cur === "dpWatch") return WATCH.slice(0, 80);
    if (cur === "dpStock") return [CODE];
    if (cur === "dpHold" && window.TWExtra) { const c = TWExtra.liveCodes(); if (c.length) return c; }
    return $$("#dpList .mtbl tbody tr[data-code]").slice(0, 70).map(r => r.dataset.code);
  }
  function rtApply(x) {
    const s = DB.by.get(x.c); if (!s || !(x.z > 0) || !(x.y > 0)) return false;
    const had = s.rt, was = s.pct;
    s.flash = x.z > s.price ? "up" : x.z < s.price ? "down" : "";
    s.price = x.z; s.prev = x.y; s.chg = x.z - x.y; s.pct = (x.z / x.y - 1) * 100;
    if (x.o > 0) s.open = x.o; if (x.h > 0) s.high = x.h; if (x.l > 0) s.low = x.l; if (ok(x.v)) s.vol = x.v;
    s.tm = x.tm; s.day = x.d; s.rt = true;
    if (had && marketOpen()) moveAlert(s, was);
    return true;
  }
  /* the levels: limit up / down, then ±5%; a card appears when one of your stocks reaches a higher level than before (once per day) */
  const lvOf = p => (!ok(p) ? 0 : p >= 9.4 ? 2 : p >= 5 ? 1 : p <= -9.4 ? -2 : p <= -5 ? -1 : 0);
  function moveAlert(s, was) {
    if (!LISTS.some(l => l.includes(s.code))) return;
    const lv = lvOf(s.pct), pv = lvOf(was);
    if (!lv || (Math.sign(lv) === Math.sign(pv) && Math.abs(lv) <= Math.abs(pv))) return;
    const key = "twtoast-" + (s.day || "") + ":" + s.code + ":" + lv;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch (e) {}
    toast(s, lv);
  }
  let toastHost = null;
  function toast(s, lv) {
    if (!toastHost) { toastHost = document.createElement("div"); toastHost.className = "toasts"; toastHost.setAttribute("aria-live", "polite"); document.body.appendChild(toastHost); }
    const up = lv > 0, lim = Math.abs(lv) === 2, label = lim ? (up ? "漲停" : "跌停") : (up ? "漲逾 5%" : "跌逾 5%");
    const el = document.createElement("div");
    el.className = `toast ${up ? "up" : "down"}${lim ? " lim" : ""}`; el.dataset.code = s.code;
    TWDom.html(el, `<span class="tt-badge">${label}</span><button type="button" class="tt-body" data-go="${esc(s.code)}"><b>${esc(s.name)} <i>${esc(s.code)}</i></b><span><em>${fmt(s.price, dig(s.price))}</em> <em>${pct(s.pct)}</em>　${esc((s.tm || "").slice(0, 5))}</span></button><button type="button" class="tt-x" aria-label="關閉">✕</button><i class="tt-life"></i>`);
    toastHost.prepend(el);
    while (toastHost.children.length > 4) TWDom.remove(toastHost.lastElementChild);
    TWDom.animate(el, [{ opacity: 0, transform: "translateX(28px) scale(.96)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "none" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
    if (lim) sparks($(".tt-badge", el), up);
    const life = TWDom.animate($(".tt-life", el), [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: 9000, easing: "linear", fill: "forwards" });
    const close = () => { if (!el.isConnected) return; TWDom.animate(el, [{ opacity: 1 }, { opacity: 0, transform: "translateX(24px)" }], { duration: 200, fill: "forwards" }).onfinish = () => TWDom.remove(el); };
    life.onfinish = close;
    el.addEventListener("pointerenter", () => life.pause()); el.addEventListener("pointerleave", () => life.play());
    $(".tt-x", el).addEventListener("click", close);
    $(".tt-body", el).addEventListener("click", () => { close(); openStock(s.code); });
  }
  /* sparks fly out of the limit badge */
  function sparks(from, up) {
    const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let k = 0; k < 16; k++) {
      const d = document.createElement("i"); d.className = "spark " + (up ? "up" : "down"); d.style.left = cx + "px"; d.style.top = cy + "px"; document.body.appendChild(d);
      const ang = Math.random() * Math.PI * 2, dist = 30 + Math.random() * 70, sz = 0.6 + Math.random() * 0.8;
      TWDom.animate(d, [{ transform: `translate(-50%,-50%) scale(${sz})`, opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist + 18}px)) scale(0)`, opacity: 0 }],
        { duration: 650 + Math.random() * 450, easing: "cubic-bezier(.16,1,.3,1)" }).onfinish = () => TWDom.remove(d);
    }
  }
  /* a stock just opened during trading hours: fetch its quote right away, outside the regular poll,
     and keep yesterday's close off the header until it arrives */
  /* the stock page asks for the quote itself and waits for the answer (up to 5 s) before it shows any number */
  async function quoteWait(code) {
    if (!DB.live) return;
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
      const j = await TWDom.fetch(`${WORKER}/tw/rt?c=${encodeURIComponent(code)}`, { cache: "no-store", signal: ctl.signal }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).finally(() => clearTimeout(t));
      (j.q || []).forEach(rtApply); DB.rtSrc = j.src || DB.rtSrc;
    } catch (e) {}
  }
  async function quoteNow(code) {
    const s = DB.by.get(code); if (!s || s.rt || !DB.live || !marketOpen()) return;
    s.rtWait = true;
    try {
      const j = await J(`${WORKER}/tw/rt?c=${encodeURIComponent(code)}`);
      (j.q || []).forEach(rtApply);
      DB.rtSrc = j.src || DB.rtSrc;
    } catch (e) {}
    s.rtWait = false;
    if (CODE === code) { paintHead(); if (HIST.get(code)) drawChart(false); }
  }
  async function rtPoll() {
    if (rtBusy || !DB.live || TWDom.hidden(document)) return;
    if (DB.rt === false && Date.now() - rtFailAt < (marketOpen() || nightOpen() ? 2000 : 300000)) return;
    rtBusy = true;
    try {
      const codes = rtCodes(), wantIdx = cur === "dpOverview" || !IDX[0].rt;
      const j = await J(`${WORKER}/tw/rt?c=${codes.join(",")}${wantIdx ? "&idx=1" : ""}`);
      let any = false;
      (j.q || []).forEach(x => { if (rtApply(x)) any = true; });
      IDX.forEach(i => { if (!i.us) i.why = ""; });
      if (wantIdx) { const got = new Set((j.idx || []).filter(x => x.z > 0).map(x => x.c)); ["t00", "o00"].forEach(k => { const it = IDX.find(i => i.k === k); if (it && !got.has(k)) it.why = marketOpen() ? "證交所即時報價沒有回傳這個指數" : "非盤中，證交所沒有即時報價"; }); }
      if (j.exf && !(j.exf.z > 0)) IDX[3].why = j.exf.why || "Worker 沒有電子期報價"; else if (!j.exf && wantIdx) IDX[3].why = "Worker 沒有回傳電子期（可能還是舊版）";
      if (j.fut && !(j.fut.z > 0)) IDX[1].why = j.fut.why || "Worker 沒有台指期報價"; else if (!j.fut && wantIdx) IDX[1].why = "Worker 沒有回傳台指期（可能還是舊版）";
      (j.idx || []).forEach(x => {
        const it = IDX.find(i => i.k === x.c); if (!it || !(x.z > 0)) return;
        any = true; if (x.tm !== it.tm || x.z !== it.z) it.movedAt = Date.now();
        Object.assign(it, { z: x.z, y: x.y, h: x.h, l: x.l, tm: x.tm, src: inSession(x.d) ? "盤中" : "收盤", day: x.d || "", rt: true });
        if (x.d) DB.rtDay = x.d;
      });
      if (j.exf && j.exf.z > 0) { any = true; if (j.exf.tm !== IDX[3].tm || j.exf.z !== IDX[3].z) IDX[3].movedAt = Date.now(); Object.assign(IDX[3], { z: j.exf.z, y: j.exf.y, h: j.exf.h, l: j.exf.l, v: j.exf.v, tm: j.exf.tm, src: futSrc(j.exf), day: j.exf.d || (j.exf.src === "night" || j.exf.src === "rt" ? taipei().ymd : ""), rt: true, label: "" }); }
      if (j.fut && j.fut.z > 0) { any = true; if (j.fut.tm !== IDX[1].tm || j.fut.z !== IDX[1].z) IDX[1].movedAt = Date.now(); Object.assign(IDX[1], { z: j.fut.z, y: j.fut.y, h: j.fut.h, l: j.fut.l, tm: j.fut.tm, src: futSrc(j.fut), day: j.fut.d || (j.fut.src === "night" || j.fut.src === "rt" ? taipei().ymd : ""), rt: true, label: j.fut.n }); }
      if (window.TWSet && j.fut) window.TWSet.setLive("fut", j.fut.z > 0 ? (j.fut.src === "night" || j.fut.src === "rt") : undefined);   /* the futures quote says itself whether a session is running */
      if (wantIdx) IDX.filter(i => i.us).forEach(i => { const q = j.usf && j.usf[i.k]; if (q && q.z > 0 && (q.src === "night" || q.src === "rt")) { i.fq = q; i.fqAt = Date.now(); } else delete i.fq; });   /* TAIFEX's US index future while Wall Street is shut */
      DB.rtSrc = j.src || "mis";
      rtFails = 0; DB.rtErr = "";
      { const pt = nowTM(); IDX.forEach(i => { if (i.rt && ok(i.z)) i.pollAt = pt; }); }
      if (any) { DB.rt = true; DB.rtAt = new Date().toLocaleTimeString("zh-TW", { hour12: false }); paintLive(); }
      else if (DB.rt == null) DB.rt = false;
    } catch (e) { DB.rt = false; DB.rtErr = whyOf(e); rtFailAt = Date.now(); if (++rtFails >= 2) rtDrop(); }
    rtBusy = false; note();
  }
  document.addEventListener("twset:change", e => { if (e.detail.k === "poll") { clearTimeout(rtTimer); rtLoop(); } });
  /* Cloudflare's free Worker plan allows 100,000 requests a day. Budget for 5 devices left open through both sessions:
     about 19,000 requests each = quotes every 2 s by day (8,100) and every 10 s at night (5,040), index lines every 60 s by day
     and 120 s at night (~3,600), 國際行情 every 30 s while Wall Street trades (~780), the rest for page loads. */
  const RT_DAY = 2000, RT_NIGHT = 10000;
  function rtLoop() {
    clearTimeout(rtTimer);
    const pl = "auto";
    rtPoll().then(() => { if (pl === "manual") return; rtTimer = setTimeout(rtLoop, pl === "5" || pl === "10" ? (marketOpen() || nightOpen() ? +pl * 1000 : 120000) : marketOpen() ? RT_DAY : nightOpen() ? RT_NIGHT : 120000); });
  }

  /* ---------------- banner ---------------- */
  function note() {
    const el = $(".dash-note"); if (!el) return;
    if (!DB.list.length && !DB.failed) { TWDom.html(el, `<b>載入中</b>正在讀取證交所公開資料…`); return; }
    if (!DB.live) { TWDom.html(el, `<b>讀不到</b>讀不到證交所資料。`); return; }
    if (DB.rt && inSession(DB.rtDay)) TWDom.html(el, `<b class="live">即時</b>${esc(DB.rtAt)} 更新・每 2 秒更新`);
    else if (DB.rt && nightOpen()) TWDom.html(el, `<b class="live">夜盤</b>${esc(DB.rtAt)} 更新・股票已收盤，台指期夜盤更新中`);
    else if (DB.rt) TWDom.html(el, `<b>收盤</b>${slash(DB.rtDay || DB.date)} 收盤資料・${esc(DB.rtAt)} 讀取`);
    else TWDom.html(el, `<b>收盤</b>${slash(DB.date)} 收盤資料${DB.rt === false ? "（即時報價讀不到）" : ""}`);
  }

