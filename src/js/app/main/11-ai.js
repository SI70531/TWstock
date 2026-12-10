  /* ---------------- AI pre-market note (written by the Worker at 05:30, or on request) ---------------- */
  /* mid: the midday note (written at 13:00 during the session, calling the next session) in its own tab */
  function pmPaint(j, animate, mid) {
    if (!mid && j && j.note) { PMN = j.note; boardSig = boardSig ? "x" : ""; try { paintBoard(); } catch (e) {} }
    if (!mid && j && j.note) document.dispatchEvent(new CustomEvent("twdash:premarket", { detail: j }));
    const el = $(mid ? "#dpPre .mdout" : "#dpPre .pmout"); if (!el) return;
    const n = j && j.note;
    if (!n || !n.analysis) { TWDom.html(el, `<p class="sub">還沒有分析，${mid ? "13:00" : "05:30"} 會自動產生。</p>`); return; }
    const a = n.analysis, ch = a.chances || {}, li = arr => (Array.isArray(arr) ? arr : []).map(x => `<li>${esc(x)}</li>`).join(""), tn = /高/.test(a.call) ? "up" : /低/.test(a.call) ? "down" : "";
    const at = new Date(n.at).toLocaleString("zh-TW", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
    TWDom.html(el, `
      <div class="aisum lrise"><div class="aiverdict"><span class="aitag ${tn}">${esc(a.call)}</span><b class="pmday">預測 ${esc(String(n.day).slice(5).replace("-", "/"))}（週${"日一二三四五六"[new Date(n.day + "T00:00:00Z").getUTCDay()]}）09:00 開盤</b><span class="sub">${esc(a.gap || "")}・信心 ${esc(a.confidence || "—")}・${at} 產生${n.day < new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10) || (n.day === new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10) && new Date(Date.now() + 8 * 3600e3).getUTCHours() >= 9) ? "（這天已經開過盤，是舊的分析）" : ""}</span></div>
        <p class="ailead">${esc(a.headline || "")}</p>
        <div class="pmrow"><div class="pmseg"><h4>09:00 開盤</h4><div class="pmchance">${["開高", "平盤", "開低"].map(k => `<div><span>${k}</span><b class="${k === "開高" ? "up" : k === "開低" ? "down" : ""}">${esc(ch[k] || "—")}</b></div>`).join("")}</div></div>
        ${a.close && a.close.call ? `<div class="pmseg"><h4>13:30 收盤 <span class="aitag ${/紅/.test(a.close.call) ? "up" : /黑/.test(a.close.call) ? "down" : ""}">${esc(a.close.call)}</span> <span class="sub">${esc(a.close.range || "")}</span></h4><div class="pmchance">${["收紅", "平盤", "收黑"].map(k => `<div><span>${k}</span><b class="${k === "收紅" ? "up" : k === "收黑" ? "down" : ""}">${esc((a.close.chances || {})[k] || "—")}</b></div>`).join("")}</div>${a.close.why ? `<p class="pmcw">${esc(a.close.why)}</p>` : ""}</div>` : ""}</div></div>
      <div class="aicols"><div class="lrise"><h4>${mid ? "今日盤勢" : "夜盤"}</h4><p>${esc(a.night || "—")}</p></div><div class="lrise"><h4>美股與國際</h4><p>${esc(a.us || "—")}</p></div></div>
      ${Array.isArray(a.picks) && a.picks.length ? `<div class="pmpicks"><div class="pmph"><h4>推薦下單</h4><span class="sub">${esc(a.picks_note || "")}</span></div><div class="pmpgrid">${a.picks.map(x => { const t = /買|續抱/.test(x.action || "") ? "up" : /賣|減/.test(x.action || "") ? "down" : ""; return `<button type="button" class="aiorder pmpick ${t ? "o-" + t : ""} lrise" data-pick="${esc(x.code)}">
        <div class="aiohead"><span class="ntag">${esc(x.tag || "")}</span><b class="pmpn">${esc(x.name || "")} <i>${esc(x.code)}</i></b><b class="${t}">${esc(actFor(x.code, x.action || ""))}</b>${x.rr ? `<span class="sub">風險報酬 ${esc(x.rr)}</span>` : ""}</div>
        <p class="pmpw">${esc(x.why || "")}</p>${anaHTML(x.analysis)}
        <div class="aikv"><div><span>怎麼下</span><b>${esc(x.how || "—")}</b></div><div><span>分批</span><b>${esc(x.split || "—")}</b></div><div><span>停損</span><b>${esc(x.stop || "—")}</b></div><div><span>目標</span><b>${esc((Array.isArray(x.targets) ? x.targets : []).join("；") || "—")}</b></div></div>${planHTML(x.days)}</button>`; }).join("")}</div></div>` : ""}
      <div class="pmfac">${(Array.isArray(a.factors) ? a.factors : []).map(f => `<div class="pmf lrise"><span class="aitag ${f.effect === "利多" ? "up" : f.effect === "利空" ? "down" : ""}">${esc(f.effect || "")}</span><b>${esc(f.name)}</b><span class="sub">${esc(f.note)}</span></div>`).join("")}</div>
      <details class="pmmore"><summary>族群、關鍵點位、風險與開盤後要盯的事</summary>
        <div class="aicols"><div><h4>可能領漲／落後</h4><ul>${li(a.sectors)}</ul><h4>關鍵點位</h4><p>${esc(a.levels || "—")}</p></div><div><h4>風險</h4><ul>${li(a.risks)}</ul><h4>${mid ? "今晚與開盤後要盯" : "09:00–09:30 要盯"}</h4><ul>${li(a.watch)}</ul></div></div>
        ${n.news && n.news.length ? `<h4>參考的新聞</h4><div class="newslist">${newsHTML(n.news, null)}</div>` : ""}</details>`);
    if (animate) rise($$(".lrise", el), 70);
  }
  async function pmLoad(mid) { try { pmPaint(await J(`${WORKER}/tw/${mid ? "midday" : "premarket"}`), true, mid); } catch (e) { const el = $(mid ? "#dpPre .mdout" : "#dpPre .pmout"); if (el) TWDom.html(el, `<p class="sub">${mid ? "盤中" : "盤前"}分析需要部署新版 Worker。</p>`); } }
  async function pmRun(b, mid) {
    const el = $(mid ? "#dpPre .mdout" : "#dpPre .pmout"), path = mid ? "midday" : "premarket";
    $$(".runmsg", el).forEach(x => TWDom.remove(x));
    b.disabled = true; b.textContent = "分析中…";
    el.insertAdjacentHTML("afterbegin", `<div class="aiwait"><i></i><i></i><i></i><i></i><i></i></div>`);
    const t0 = Date.now() - 5000;
    try {
      const r = await TWDom.fetch(WORKER + "/tw/" + path + "/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      const j = await r.json().catch(() => null);
      if (mid && j && j.error && j.error.status === "MARKET_CLOSED") { MD_HOLIDAY = true; $$(".aiwait", el).forEach(x => TWDom.remove(x)); b.disabled = false; b.textContent = "分析"; mdGate(); return; }
      if (!r.ok || !j || !j.analysis) throw new Error(aiLimitMsg(j) || (j && j.error && /[一-鿿]/.test(j.error.message || "") ? j.error.message : "暫時沒有回應，過幾分鐘再試"));
      pmPaint({ note: j }, true, mid);
      const tg = j.sent === "sent" ? "通知已送出。" : j.sent && j.sent !== "off" ? "通知沒有送出：" + j.sent : "";
      if (tg) el.insertAdjacentHTML("afterbegin", `<p class="runmsg sub ${j.sent === "sent" ? "" : "warn"}">${esc(tg)}</p>`);
    } catch (e) {
      /* a long run can outlast the connection while the Worker keeps going: wait for the new note (up to about 2 minutes) before saying it failed */
      if (!/[一-鿿]/.test(e.message || "")) {
        el.insertAdjacentHTML("afterbegin", `<p class="runmsg sub">連線中斷了，伺服器還在分析，等它完成…</p>`);
        for (let k = 0; k < 12; k++) {
          await new Promise(r => setTimeout(r, 10000));
          try { const j = await J(`${WORKER}/tw/${path}`); if (j.note && j.note.at >= t0) { $$(".runmsg", el).forEach(x => TWDom.remove(x)); pmPaint(j, true, mid); $$(".aiwait", el).forEach(x => TWDom.remove(x)); b.disabled = false; b.textContent = "分析"; return; } } catch (e2) {}
        }
        $$(".runmsg", el).forEach(x => TWDom.remove(x));
      }
      el.insertAdjacentHTML("afterbegin", `<p class="runmsg sub warn">${/[一-鿿]/.test(e.message || "") ? esc(e.message) : "沒有等到新的分析，可能是額度用完或忙碌，過幾分鐘再按一次。"}</p>`);
    }
    $$(".aiwait", el).forEach(x => TWDom.remove(x)); b.disabled = false; b.textContent = "分析";
  }


  /* a 5-day plan strip and a short analysis list, shared by the AI team's order and the pre-market picks */
  const planHTML = days => (Array.isArray(days) && days.length ? `<div class="plan">${days.map(d => `<div class="pday ${/多/.test(d.view || "") ? "up" : /空/.test(d.view || "") ? "down" : ""}"><b>${esc(d.d || "")}</b><span class="pv">${esc(d.view || "")}</span><span class="pr">${esc(d.range || "")}</span><span class="pdo">${esc(d.do || "")}</span></div>`).join("")}</div>` : "");
  const anaHTML = a => (Array.isArray(a) && a.length ? `<ul class="pana">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  /* ---------------- the AI analyst team ---------------- */
  const AI = new Map();                            /* code → { at, data }; kept 5 minutes across refreshes */
  try { Object.keys(localStorage).filter(k => k.startsWith("twres:ai:")).forEach(k => { const o = resGet(k.slice(6)); if (o && o.v) AI.set(k.slice(9), o.v); }); } catch (e) {}
  { const set0 = AI.set.bind(AI); AI.set = (c, v) => { resSet("ai:" + c, v); return set0(c, v); }; }
  /* the two limits that need their own words: the Gemini free tier's daily cap (reset at midnight US Pacific) and the per-connection cap;
     anything else (a busy minute included) keeps the Worker's own message */
  function aiLimitMsg(j) {
    const code = j && j.error && j.error.status;
    if (code === "AI_DAILY") {
      const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date()).map(x => [x.type, x.value]));
      const t = Date.now() + (86400 - (+p.hour * 3600 + +p.minute * 60 + +p.second)) * 1000, tw = ms => new Date(ms + 8 * 3600e3).toISOString();
      return `今天的額度用完了，${tw(t).slice(0, 10) === tw(Date.now()).slice(0, 10) ? "今天" : "明天"} ${tw(t).slice(11, 16)} 重置`;
    }
    if (code === "RESOURCE_EXHAUSTED") return "分析次數到上限了，晚一點再試";
    return null;
  }
  const stanceTone = s => (/多/.test(s || "") ? "up" : /空/.test(s || "") ? "down" : "");
  function paintAI() {
    const box = $("#dpStock"), out = $(".aiout", box), msg = $(".aimsg", box), go = $(".aihead .aigo", box); if (!out) return;
    const hit = AI.get(CODE);
    go.disabled = false; go.textContent = hit ? "重新分析" : "開始分析";
    if (!hit) { TWDom.html(out, ""); msg.textContent = ""; return; }
    const a = hit.data.analysis || {}, S = a.summary || {}, E = S.entry || {}, li = arr => (Array.isArray(arr) ? arr : []).map(x => `<li>${esc(x)}</li>`).join("");
    msg.textContent = `分析時間 ${new Date(hit.at).toLocaleString("zh-TW", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}，依當時的報價與新聞。`;
    const O = { ...(a.order || {}) }; O.action = actFor(CODE, O.action); const otn = /買|續抱|偏多/.test(O.action || "") ? "up" : /賣|減/.test(O.action || "") ? "down" : "";
    TWDom.html(out, `
      ${O.action ? `<div class="aiorder ${otn ? "o-" + otn : ""}"><div class="aiohead"><span class="sub">下單建議</span><b class="${otn}">${esc(O.action)}</b>${O.rr ? `<span class="sub">風險報酬 ${esc(O.rr)}</span>` : ""}</div>
        <p class="ailead">${esc(O.why || "")}</p>
        <div class="aikv"><div><span>怎麼下</span><b>${esc(O.how || "—")}</b></div><div><span>分批</span><b>${esc(O.split || "—")}</b></div><div><span>停損</span><b>${esc(O.stop || "—")}</b></div><div><span>目標</span><b>${esc((Array.isArray(O.targets) ? O.targets : []).join("；") || "—")}</b></div></div>${planHTML(O.days)}</div>` : ""}
      <div class="aisum"><div class="aiverdict"><span class="aitag ${stanceTone(S.stance)}">${esc(S.stance || "—")}</span><span class="sub">信心 ${esc(S.confidence || "—")}</span></div>
        <p class="ailead">${esc(S.headline || "")}</p>
        <div class="aicols"><div><h4>未來 1–2 週</h4><p>${esc(S.short_term || "—")}</p></div><div><h4>未來 1–3 個月</h4><p>${esc(S.mid_term || "—")}</p></div></div></div>
      <div class="aiscen">${(Array.isArray(S.scenarios) ? S.scenarios : []).map(x => `<div class="dcard"><h4>${esc(x.name)} <span class="sub">${esc(x.chance || "")}</span></h4><p>${esc(x.trigger || "")}</p><p class="airange">${esc(x.range || "")}</p></div>`).join("")}</div>
      <div class="dcard aientry"><h4>進場時機 <span class="aitag ${/適合/.test(E.now || "") ? "up" : /不建議/.test(E.now || "") ? "down" : ""}">${esc(E.now || "—")}</span></h4>
        <ul>${li(E.conditions)}</ul>
        <div class="aikv"><div><span>價位區間</span><b>${esc(E.zone || "—")}</b></div><div><span>停損</span><b>${esc(E.stop || "—")}</b></div><div><span>不要進場的情況</span><b>${esc(E.avoid || "—")}</b></div></div></div>
      <div class="aiteam">${(Array.isArray(a.team) ? a.team : []).map(m => `<div class="dcard"><h4>${esc(m.role)} <span class="aitag ${stanceTone(m.stance)}">${esc(m.stance || "")}</span></h4><ul>${li(m.points)}</ul></div>`).join("")}</div>
      <div class="aicols"><div class="dcard"><h4>風險</h4><ul>${li(S.risks)}</ul></div><div class="dcard"><h4>接下來要盯的事</h4><ul>${li(S.watch)}</ul></div></div>
      ${hit.data.world && hit.data.world.length ? `<div class="dcard"><h4>這次參考的大盤與國際新聞</h4><div class="newslist">${newsHTML(hit.data.world, null)}</div></div>` : ""}`);
  }
  async function analyze() {
    const box = $("#dpStock"), msg = $(".aimsg", box), go = $(".aihead .aigo", box), code = CODE, s = DB.by.get(code);
    const cs = barsOf(code);
    if (!s || !cs || cs.length < 30) { msg.textContent = "這檔的歷史資料還不夠，無法分析。"; return; }
    if (!DB.live) { msg.textContent = "讀不到資料。"; return; }
    const fresh = AI.has(code);                    /* 重新分析 asks for a new one; 開始分析 may get today's saved one at no cost */
    go.disabled = true; go.textContent = "分析中…"; msg.textContent = "五位分析師正在讀數據與新聞，大約需要 20 到 40 秒。";
    TWDom.html($(".aiout", box), `<div class="aiwait"><i></i><i></i><i></i><i></i><i></i></div>`);
    try {
      await Promise.all([loadFund(), loadChip()]);
      let lab = null;
      try { lab = window.TWLab ? await TWLab.research(code, (i, n) => { if (code === CODE) msg.textContent = `整理研究資料（讀日線 ${i}/${n} 個月）…`; }) : null; } catch (e) { lab = null; }
      if (code === CODE) msg.textContent = "五位分析師正在讀數據、研究資料與新聞，大約需要 20 到 40 秒。";
      const F = facts(cs); if (lab) F.research = lab;
      const r = await TWDom.fetch(WORKER + "/tw/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ d: DEVICE, code, name: s.name, facts: F, fresh }) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.analysis) {
        const st = r.status;
        throw new Error(aiLimitMsg(j) || (j && j.error && /[一-鿿]/.test(j.error.message || "") ? j.error.message : st >= 500 ? "Google 的服務現在太忙，過幾分鐘再按一次" : "暫時沒有回應，過幾分鐘再試"));
      }
      AI.set(code, { at: j.at || Date.now(), data: j });
      document.dispatchEvent(new CustomEvent("twdash:ai", { detail: { code, name: s.name, at: j.at || Date.now(), price: F.close, barDate: F.date, analysis: j.analysis } }));
      if (code === CODE) { paintAI(); rise(Array.from($(".aiout", box).children), 90); }
    } catch (e) {
      /* a failed 重新分析 keeps the analysis already on screen */
      if (code === CODE) { paintAI(); msg.textContent = e && e.message && /[一-鿿]/.test(e.message) ? e.message : "連不到分析服務，請稍後再試。"; }
    }
  }

  /* a row or a tape item lights up in the direction of the tick, then fades */
  function tickFlash(el, dir) { el.classList.remove("tick-up", "tick-down"); void el.offsetWidth; el.classList.add(dir === "up" ? "tick-up" : "tick-down"); }

