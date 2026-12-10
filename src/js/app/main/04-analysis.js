  /* ---------------- 分析 tab: which part shows. By default the one that fits the hour: 盤前 before 09:00, 盤中 in the session, 收盤 after it ---------------- */
  let ANA = "pm";
  function anaDefault() {
    const t = new Date(Date.now() + 8 * 3600e3), m = t.getUTCHours() * 60 + t.getUTCMinutes(), wd = t.getUTCDay();
    if (wd === 6) return m >= 9 * 60 ? "wk" : "cl";   /* the weekly review is written on Saturday 09:00 */
    if (wd === 0) return "cl";
    return m < 9 * 60 ? "pm" : m < 13 * 60 + 30 ? "md" : "cl";
  }
  /* 盤中 can only be analysed while the day session is open (weekdays 09:00–13:30; the Worker also refuses on exchange holidays) */
  function mdOpenNow() { const t = new Date(Date.now() + 8 * 3600e3), m = t.getUTCHours() * 60 + t.getUTCMinutes(), wd = t.getUTCDay(); return wd >= 1 && wd <= 5 && m >= 9 * 60 && m <= 13 * 60 + 30; }
  function mdGate() {
    const b = $("#dpPre .mdgo"), n = $("#dpPre .mdclosed"); if (!b || !n) return;
    const open = mdOpenNow() && !MD_HOLIDAY; if (b.disabled && b.textContent !== "分析") return;   /* a run in progress */
    TWDom.hide(b, !open); TWDom.hide(n, open); if (!open) n.textContent = MD_HOLIDAY ? "今天沒有開盤，不做盤中分析" : "非開盤時間，盤中無法分析";
  }
  let MD_HOLIDAY = false;
  setInterval(mdGate, 30000);
  function anaMark(bar, snap) {
    const b = $("[aria-selected=true]", bar), hl = $("i", bar); if (!b || !hl || !b.offsetWidth) return;
    if (snap) { hl.style.transition = "none"; }
    hl.style.width = b.offsetWidth + "px"; hl.style.transform = `translateX(${b.offsetLeft}px)`;
    if (snap) { void hl.offsetWidth; hl.style.transition = ""; }
  }
  function anaSub(k, animate) {
    const pre = $("#dpPre"), bar = $(".anasub", pre); if (!bar) return;
    if (!["cl", "pm", "md", "wk", "ar"].includes(k)) k = "pm";
    const prev = ANA; ANA = k;
    try { if (animate) sessionStorage.setItem("twana", k); } catch (e) {}
    if (animate) navSync();
    const bs = $$("[data-sub]", bar), b = bs.find(x => x.dataset.sub === k) || bs[0];
    bs.forEach(x => x.setAttribute("aria-selected", String(x === b)));
    anaMark(bar);
    if (!bar._ro && window.ResizeObserver) { bar._ro = new ResizeObserver(() => anaMark(bar, true)); bar._ro.observe(bar); } /* the bar has no size while 分析 is hidden: place the highlight again once it shows */
    const order = ["pm", "md", "cl", "wk", "ar"], dir = order.indexOf(k) >= order.indexOf(prev) ? 1 : -1;
    $$(".dcard[data-sub]", pre).forEach(c => {
      const on = c.dataset.sub === k; TWDom.hide(c, !on);
      if (on && animate) { TWDom.animate(c, [{ opacity: 0, transform: `translateX(${dir * 40}px)` }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.16,1,.3,1)" }); rise($$(".lrise", c), 50, 120); }
    });
  }

  /* ---------------- 收盤摘要 (written by the Worker at 15:30 on trading days, or on request) ---------------- */
  function clPaint(j, animate) {
    const el = $("#dpPre .clout"); if (!el) return;
    const n = j && j.note;
    if (!n || !n.analysis) { TWDom.html(el, `<p class="sub">還沒有收盤摘要，交易日 15:30 會自動產生。</p>`); return; }
    document.dispatchEvent(new CustomEvent("twdash:close", { detail: n }));
    const a = n.analysis, d = n.data || {}, X = d.taiex || {}, B = d.breadth || {}, li = arr => (Array.isArray(arr) ? arr : []).map(x => `<li>${esc(x)}</li>`).join("");
    const at = new Date(n.at).toLocaleString("zh-TW", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
    const t = /紅/.test(a.call || "") ? "up" : /黑/.test(a.call || "") ? "down" : "";
    const mineBy = new Map((d.mine || []).map(x => [x.code, x]));
    TWDom.html(el, `
      <div class="aisum lrise"><div class="aiverdict"><span class="aitag ${t}">${esc(a.call || "")}</span><b class="pmday">${esc(String(n.day).slice(5).replace("-", "/"))} 收盤</b><span class="sub">${esc(at)} 產生</span></div>
        <p class="ailead">${esc(a.headline || "")}</p>
        <div class="clnums">${X.z ? `<div><span>加權指數</span><b class="${tone(X.pct)}">${fmt(X.z, 2)}</b><i class="${tone(X.pct)}">${pct(X.pct)}</i></div>` : ""}${d.turnoverYi ? `<div><span>上市成交金額</span><b>${fmt(d.turnoverYi)} 億</b></div>` : ""}${B.up ? `<div><span>上市股票上漲／下跌（漲停／跌停）</span><b><em class="up">${esc(B.up)}</em> / <em class="down">${esc(B.down)}</em></b></div>` : ""}</div>
        <p class="sub">以上是 ${esc(at)} 產生摘要時的數字；成交金額之後可能因盤後交易增加。上漲／下跌只算上市股票，不含 ETF、上櫃和興櫃。</p>
        <p>${esc(a.market || "")}</p></div>
      ${a.check && (a.check.open || a.check.close) ? `<div class="clcheck lrise"><h4>盤前預測對帳</h4>${[a.check.open, a.check.close].filter(Boolean).map(x => `<p class="${/✅/.test(x) ? "ok" : /❌/.test(x) ? "miss" : ""}">${esc(x)}</p>`).join("")}${a.check.note ? `<p class="sub">${esc(a.check.note)}</p>` : ""}</div>` : ""}
      <div class="aicols"><div class="lrise"><h4>領漲</h4><ul>${li(a.lead)}</ul></div><div class="lrise"><h4>落後</h4><ul>${li(a.lag)}</ul></div></div>
      ${a.flows ? `<div class="lrise"><h4>法人</h4><p>${esc(a.flows)}</p></div>` : ""}
      ${Array.isArray(a.next) && a.next.length ? `<div class="lrise"><h4>下個交易日要盯</h4><ul>${li(a.next)}</ul></div>` : ""}
      ${n.news && n.news.length ? `<details class="pmmore"><summary>參考的新聞</summary><div class="newslist">${newsHTML(n.news, null)}</div></details>` : ""}`);
    if (animate) rise($$(".lrise", el), 70);
  }
  async function clLoad() { try { clPaint(await J(`${WORKER}/tw/close`), true); } catch (e) { const el = $("#dpPre .clout"); if (el) TWDom.html(el, `<p class="sub">收盤摘要需要部署新版 Worker。</p>`); } }
  async function clRun(b) {
    const el = $("#dpPre .clout");
    $$(".runmsg", el).forEach(x => TWDom.remove(x));
    b.disabled = true; b.textContent = "整理中…";
    el.insertAdjacentHTML("afterbegin", `<div class="aiwait"><i></i><i></i><i></i><i></i><i></i></div>`);
    try {
      const r = await TWDom.fetch(WORKER + "/tw/close/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.analysis) throw new Error(aiLimitMsg(j) || (j && j.error && /[一-鿿]/.test(j.error.message || "") ? j.error.message : "暫時沒有回應，過幾分鐘再試"));
      clPaint({ note: j }, true);
      const tg = j.sent === "sent" ? "通知已送出。" : j.sent && j.sent !== "off" ? "通知沒有送出：" + j.sent : "";
      if (tg) el.insertAdjacentHTML("afterbegin", `<p class="runmsg sub ${j.sent === "sent" ? "" : "warn"}">${esc(tg)}</p>`);
      if (j.saveError) el.insertAdjacentHTML("afterbegin", `<p class="runmsg sub warn">這份摘要沒有存到伺服器，其他裝置看不到：${esc(j.saveError)}</p>`);
    } catch (e) {
      /* a long run can outlast the connection even though the summary was written and sent: look for it before saying it failed */
      await new Promise(r => setTimeout(r, 4000));
      try { const j = await J(`${WORKER}/tw/close`); if (j.note && Date.now() - j.note.at < 300000) { clPaint(j, true); $$(".aiwait", el).forEach(x => TWDom.remove(x)); b.disabled = false; b.textContent = "產生"; return; } } catch (e2) {}
      el.insertAdjacentHTML("afterbegin", `<p class="runmsg sub warn">${/[一-鿿]/.test(e.message || "") ? esc(e.message) : "連線中斷，請稍後重新整理。"}</p>`);
    }
    $$(".aiwait", el).forEach(x => TWDom.remove(x)); b.disabled = false; b.textContent = "產生";
  }

  /* ---------------- 週回顧 (written by the Worker on Saturday 09:00, or on request when the last one is old) ---------------- */
  function wkPaint(j, animate) {
    const el = $("#dpPre .wkout"), go = $("#dpPre .wkgo"); if (!el) return;
    const n = j && j.note;
    if (go) TWDom.hide(go, !!(n && n.analysis && Date.now() - n.at < 6 * 864e5));
    if (!n || !n.analysis) { TWDom.html(el, `<p class="sub">還沒有週回顧，每週六早上 09:00 會自動產生。</p>`); return; }
    const a = n.analysis, d = n.data || {}, W = d.week || {}, li = arr => (Array.isArray(arr) ? arr : []).map(x => `<li>${esc(x)}</li>`).join("");
    const t = /紅/.test(a.call || "") ? "up" : /黑/.test(a.call || "") ? "down" : "", md = x => String(x).slice(5).replace("-", "/");
    TWDom.html(el, `
      <div class="aisum lrise"><div class="aiverdict"><span class="aitag ${t}">${esc(a.call || "")}</span><b class="pmday">${md(n.from)}–${md(n.day)} 週回顧</b></div>
        <p class="ailead">${esc(a.headline || "")}</p>
        <div class="clnums">${W.toClose ? `<div><span>加權指數</span><b class="${tone(W.changePct)}">${fmt(W.toClose, 2)}</b><i class="${tone(W.changePct)}">本週 ${pct(W.changePct)}</i></div>` : ""}${W.high ? `<div><span>本週高／低</span><b>${fmt(W.high, 0)} / ${fmt(W.low, 0)}</b></div>` : ""}</div>
        <p>${esc(a.market || "")}</p></div>
      ${(d.days || []).length ? `<div class="lrise"><h4>每日收盤</h4><div class="wkdays">${d.days.map(x => `<div><span>${esc(String(x.day).replace("-", "/"))}</span><b>${fmt(x.close, 0)}</b><i class="${tone(x.pct)}">${pct(x.pct)}</i></div>`).join("")}</div></div>` : ""}
      <div class="aicols"><div class="lrise"><h4>強勢</h4><ul>${li(a.lead)}</ul></div><div class="lrise"><h4>弱勢</h4><ul>${li(a.lag)}</ul></div></div>
      ${a.flows ? `<div class="lrise"><h4>法人</h4><p>${esc(a.flows)}</p></div>` : ""}
      ${Array.isArray(a.risks) && a.risks.length ? `<div class="lrise"><h4>風險</h4><ul>${li(a.risks)}</ul></div>` : ""}
      ${Array.isArray(a.next) && a.next.length ? `<div class="lrise"><h4>下週要盯</h4><ul>${li(a.next)}</ul></div>` : ""}
      ${n.news && n.news.length ? `<details class="pmmore"><summary>參考的新聞</summary><div class="newslist">${newsHTML(n.news, null)}</div></details>` : ""}`);
    if (animate) rise($$(".lrise", el), 70);
  }
  async function wkLoad() { try { wkPaint(await J(`${WORKER}/tw/week`), true); } catch (e) { const el = $("#dpPre .wkout"); if (el) TWDom.html(el, `<p class="sub">週回顧需要部署新版 Worker。</p>`); } }
  async function wkRun(b) {
    const el = $("#dpPre .wkout"); $$(".runmsg", el).forEach(x => TWDom.remove(x));
    b.disabled = true; b.textContent = "整理中…";
    try {
      const r = await TWDom.fetch(WORKER + "/tw/week/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.analysis) throw new Error(aiLimitMsg(j) || (j && j.error && /[一-鿿]/.test(j.error.message || "") ? j.error.message : "暫時沒有回應，過幾分鐘再試"));
      wkPaint({ note: j }, true);
    } catch (e) {
      await new Promise(r => setTimeout(r, 4000));
      try { const j = await J(`${WORKER}/tw/week`); if (j.note && Date.now() - j.note.at < 300000) { wkPaint(j, true); $$(".aiwait", el).forEach(x => TWDom.remove(x)); b.disabled = false; b.textContent = "產生"; return; } } catch (e2) {}
      el.insertAdjacentHTML("afterbegin", `<p class="runmsg sub warn">${/[一-鿿]/.test(e.message || "") ? esc(e.message) : "連線中斷，請稍後重新整理。"}</p>`);
    }
    $$(".aiwait", el).forEach(x => TWDom.remove(x)); b.disabled = false; b.textContent = "產生";
  }

