  /* ---------------- shell: card menu → one tool, a button back to the menu ---------------- */
  const VIEWS = { hold: [viewHold, () => { loadIndustry().then(paintHold); paintHold(); }], journal: [viewJournal, paintJournal], tech: [viewTech, () => { techRun(); }], bt: [viewBT, () => { btRun(); }], mc: [viewMC, () => { mcRun().catch(err => { $(".lmsg").textContent = "出錯了：" + err.message; }); }], peer: [viewPeer, autoPeers], pnl: [viewPnl, () => { pnlRun(); }], dcf: [viewDCF, () => { if (get(K.dcf, null)) dcfRun(); }], cal: [viewCal, paintCal], prompt: [viewPrompt, paintPrompt] };
  let TOOL = null;
  function menu() {
    TOOL = null; set(K.tool, "");
    TWDom.html(box(), `<div class="lmenu">${TOOLS.map(([k, t, d, n]) => `<button type="button" class="dcard lcard lrise" data-tool="${k}"><b>${t}</b></button>`).join("")}</div>`);
    A.rise($$(".lrise"), 50);
  }
  function openTool(k) {
    if (!VIEWS[k]) return menu();
    TOOL = k; set(K.tool, k);
    const t = TOOLS.find(x => x[0] === k);
    TWDom.html(box(), `<div class="ltop"><button type="button" class="btn" data-act="back">← 研究室</button><h2>${t[1]}</h2></div>${VIEWS[k][0]()}<div class="lback"><button type="button" class="btn" data-act="back">← 回到研究室</button></div>`);
    VIEWS[k][1](); A.rise($$(".lrise"), 40); watchIn(box()); box().scrollIntoView({ block: "nearest" });
  }
  function readCSV(input, done) { const f = input.files && input.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => done(parseCSV(String(r.result).replace(/^﻿/, ""))); r.readAsText(f); }
  function bind() {
    const B = box();
    /* delete now, with a few seconds to take it back */
    const dropRow = (key, field, value, repaint, label) => {
      const list = get(key, []), at = list.findIndex(x => String(x[field]) === String(value)), gone = list[at]; if (!gone) return;
      set(key, list.filter((x, i) => i !== at)); repaint();
      window.twUndo(`已刪除${label}`, () => { const now = get(key, []); if (now.some(x => String(x[field]) === String(value))) return; now.splice(Math.min(at, now.length), 0, gone); set(key, now); repaint(); });
    };
    B.addEventListener("click", e => {
      const card = e.target.closest("[data-tool]"); if (card) return openTool(card.dataset.tool);
      const a = e.target.closest("[data-act]"); if (!a || a.tagName === "INPUT") return;
      const act = a.dataset.act, val = n => (($(`[name="${n}"]`) || {}).value || "").trim();
      if (act === "back") return menu();
      if (act === "hadd") {
        const code = val("code"), shares = parseFloat(val("shares")), cost = parseFloat(val("cost")), px = parseFloat(val("px"));
        if (!code || !(shares > 0) || !(cost > 0)) { alertMsg("代號、股數、總成本都要填（股數與成本要大於 0）。"); return; }
        const H = get(K.hold, []).filter(h => h.code !== code); H.push({ code, shares, cost, px: ok(px) ? px : null, ind: val("ind") || "" }); set(K.hold, H); openTool("hold"); return;
      }
      if (act === "hdel") { dropRow(K.hold, "code", a.dataset.code, () => openTool("hold"), "持股"); return; }
      if (act === "hrisk") { saveHoldPrefs(); a.disabled = true; holdRisk().finally(() => { a.disabled = false; }); return; }
      if (act === "hcsv") return download("twstock-holdings.csv", "代號,股數,總成本,手動現價,產業\n" + get(K.hold, []).map(h => [h.code, h.shares, h.cost, h.px == null ? "" : h.px, h.ind].map(csvCell).join(",")).join("\n"));
      if (act === "jadd") {
        const t = { id: uid() }; TCOLS.forEach(([k]) => { t[k] = val(k); }); ["qty", "pin", "pout", "stop"].forEach(k => { t[k] = parseFloat(t[k]); });
        if (!t.code || !t.din || !(t.qty > 0) || !(t.pin > 0)) { alertMsg("至少要填進場日、代號、股數、進場價。"); return; }
        if (ok(t.pout) && !t.dout) { alertMsg("有出場價就要填出場日。"); return; }
        set(K.trades, get(K.trades, []).concat([t])); openTool("journal"); return;
      }
      if (act === "jdel") { dropRow(K.trades, "id", a.dataset.id, () => paintJournal(), "交易紀錄"); return; }
      if (act === "jcsv") return download("twstock-journal.csv", TCOLS.map(c => c[1]).join(",") + "\n" + get(K.trades, []).map(t => TCOLS.map(([k]) => csvCell(ok(t[k]) || typeof t[k] === "string" ? t[k] : "")).join(",")).join("\n"));
      if (act === "bpick") { const b = get(K.bt, {}); b.strat = a.dataset.s; b.prm = {}; set(K.bt, b); openTool("bt"); return; }
      if (act === "tgo") { a.disabled = true; techRun().finally(() => { a.disabled = false; }); return; }
      if (act === "mgo") { a.disabled = true; mcRun().catch(err => { $(".lmsg").textContent = "出錯了：" + err.message; }).finally(() => { a.disabled = false; }); return; }
      if (act === "bgo") { a.disabled = true; btRun().finally(() => { a.disabled = false; }); return; }
      if (act === "bcsv" && BTLAST) return download(`backtest-${BTLAST.code}-${BTLAST.strat}.csv`, "進場日,出場日,進場價(含滑價),出場價(含滑價),淨報酬%,持有日,未平倉\n" + BTLAST.trades.map(t => [iso(t.din), t.dout ? iso(t.dout) : "", t.pin.toFixed(2), t.pout.toFixed(2), t.ret.toFixed(3), t.days, t.open ? "Y" : ""].join(",")).join("\n") + `\n\n# 參數,${csvCell(JSON.stringify({ strat: BTLAST.strat, prm: BTLAST.prm, stop: BTLAST.stop, cost: BTLAST.cost }))}\n# 資料來源,臺灣證券交易所 STOCK_DAY`);
      if (act === "bdata" && BTLAST) return download(`ohlcv-${BTLAST.code}.csv`, "date,open,high,low,close,volume_lots\n" + BTLAST.cs.map(c => [iso(c[0]), ...c.slice(1)].join(",")).join("\n"));
      if (act === "pgo") { a.disabled = true; peerRun().finally(() => { a.disabled = false; }); return; }
      if (act === "dgo") return dcfRun();
      if (act === "cadd") {
        const e2 = { id: uid(), date: val("date"), code: val("code"), type: val("type"), title: val("title"), src: val("src"), hyp: val("hyp"), upd: val("upd") };
        if (!e2.title) { alertMsg("請填事件名稱。"); return; }
        set(K.events, get(K.events, []).concat([e2])); openTool("cal"); return;
      }
      if (act === "cdel") { dropRow(K.events, "id", a.dataset.id, () => paintCal(), "事件"); return; }
      if (act === "ppick") { set("twlab-pi", +a.dataset.i); $$(".lpchips .chip").forEach(c => c.setAttribute("aria-pressed", String(c === a))); paintPrompt(); return; }
      if (act === "pcopy") { const ta = $(".lptext"); (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(() => { $(".lmsg").textContent = "已複製。"; }, () => { ta.select(); document.execCommand && document.execCommand("copy"); $(".lmsg").textContent = "已選取，請手動複製。"; }); return; }
    });
    B.addEventListener("change", e => {
      const t = e.target, act = t.dataset && t.dataset.act;
      if (act === "hin") readCSV(t, rows => { const H = rows.slice(/[^\d.\s,]/.test(rows[0].join("")) && !/^\d/.test(rows[0][0]) ? 1 : 0).map(r => ({ code: String(r[0]).trim(), shares: parseFloat(r[1]), cost: parseFloat(r[2]), px: ok(parseFloat(r[3])) ? parseFloat(r[3]) : null, ind: (r[4] || "").trim() })).filter(h => h.code && h.shares > 0 && h.cost > 0); set(K.hold, H); openTool("hold"); });
      if (act === "jin") readCSV(t, rows => { const T = rows.filter(r => /\d{4}-\d{2}-\d{2}/.test(r[0])).map(r => { const o = { id: uid() }; TCOLS.forEach(([k], i) => { o[k] = (r[i] || "").trim(); }); ["qty", "pin", "pout", "stop"].forEach(k => { o[k] = parseFloat(o[k]); }); return o; }).filter(x => x.code && x.qty > 0 && x.pin > 0); set(K.trades, get(K.trades, []).concat(T)); openTool("journal"); });
      if (act === "ccheck") { const c = get(K.check, {}); c[t.dataset.k] = t.checked; set(K.check, c); }
      if (act === "cfact" || act === "cguess") { set(K.events, get(K.events, []).map(x => (x.id === t.dataset.id ? Object.assign(x, act === "cfact" ? { fact: t.value } : { guess: t.value }) : x))); paintCal(); }
      if (t.name === "strat" && TOOL === "bt") { const s = get(K.bt, {}); s.strat = t.value; s.prm = {}; set(K.bt, s); openTool("bt"); }
      if (/^(cash|tol|cap)$/.test(t.name) && TOOL === "hold") { saveHoldPrefs(); paintHold(); }
      if (t.classList.contains("lpdata") || t.classList.contains("lpcode")) paintPrompt();
    });
  }
  function saveHoldPrefs() {
    const v = n => parseFloat(($(`[name="${n}"]`) || {}).value);
    if (ok(v("cash"))) set(K.cash, v("cash")); else set(K.cash, 0);
    set(K.pref, Object.assign(get(K.pref, {}), ok(v("tol")) ? { tol: v("tol") } : {}, ok(v("cap")) ? { cap: v("cap") } : {}));
  }
  function alertMsg(t) { let m = $(".lalert"); if (!m) { m = document.createElement("p"); m.className = "sub warn lalert"; m.setAttribute("role", "status"); const f = $(".dcard"); f && f.appendChild(m); } m.textContent = t; }

