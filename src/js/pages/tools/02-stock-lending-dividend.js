  /* ================= 個股分析: 借券賣出 under 融資融券, and a 股利與填息 card ================= */
  const stockBox = s => $("#dpStock " + s);
  async function paintSbl(code) {
    const el = stockBox(".xsbl"); if (!el) return;
    el.textContent = "";
    if (!A.DB.live || !listed(code) || /^00/.test(code)) return;
    let v = null; try { v = await loadSbl(); } catch (e) {}
    if (code !== A.code()) return;
    const b = v && v.map.get(code);
    el.textContent = b ? `借券賣出餘額 ${A.fmt(Math.round(b.now))} 張（較前一日 ${A.signed(Math.round(b.now - b.prev), 0)}）・${slash(v.date)}` : "";
  }
  const DV = { code: "", list: [], fill: new Map(), busy: false };
  const divOut = () => stockBox(".sdiv .sxout");
  function paintDivList() {
    const el = divOut(); if (!el) return;
    if (!DV.list.length) { TWDom.html(el, msg("近 5 年沒有除權息紀錄。")); return; }
    const years = new Map();
    DV.list.forEach(e => { const y = e.date.slice(0, 4), o = years.get(y) || { cash: 0, n: 0, other: 0 }; if (e.kind === "息") { o.cash += e.value; o.n++; } else o.other++; years.set(y, o); });
    TWDom.html(el, table(["年度", "現金股利合計", "除息次數", "含除權"], [...years].sort((a, b) => b[0].localeCompare(a[0])).map(([y, o]) => `<tr><td class="l">${y}</td><td>${o.n ? A.fmt(o.cash, 2) + " 元" : "—"}</td><td>${o.n}</td><td>${o.other ? o.other + " 次" : "—"}</td></tr>`)) +
      `<div class="xscroll">${table(["除權息日", "類別", "權值＋息值", "前一日收盤", "填息天數"], DV.list.slice().reverse().map(e => { const f = DV.fill.get(e.date); return `<tr><td class="l">${slash(e.date)}</td><td>${A.esc(e.kind)}</td><td>${A.fmt(e.value, 2)}</td><td>${A.fmt(e.before, A.dig(e.before))}</td><td>${!f ? "—" : f.days ? f.days + " 天" : "尚未填（看了 " + f.seen + " 天）"}</td></tr>`; }))}</div>
      ${DV.busy ? '<div class="aiwait"><i></i><i></i><i></i><i></i><i></i></div>' : ""}
      <div class="xrow"><button type="button" class="btn" data-xfill ${DV.busy ? "disabled" : ""}>計算填息天數</button><span class="sub xfmsg">最近 4 次，最多往後看 12 個月。</span></div>`);
  }
  /* the result is kept for 5 minutes, across refreshes */
  const resGet = k => { try { const o = JSON.parse(localStorage.getItem("twres:" + k) || "null"); if (o && Date.now() - o.t < 300000) return o.v; localStorage.removeItem("twres:" + k); } catch (e) {} return null; };
  const resSet = (k, v) => { try { localStorage.setItem("twres:" + k, JSON.stringify({ t: Date.now(), v })); } catch (e) {} };
  const divSave = () => { if (DV.code && DV.list.length) resSet("div:" + DV.code, { list: DV.list, fill: [...DV.fill] }); };
  function resetDiv(code) {
    const el = divOut(); if (!el) return;
    DV.code = code; DV.list = []; DV.fill = new Map();
    { const sv = resGet("div:" + code); if (sv && sv.list && sv.list.length && A.DB.live && listed(code)) { DV.list = sv.list; DV.fill = new Map(sv.fill || []); paintDivList(); return; } }
    TWDom.html(el, !A.DB.live || !listed(code) ? msg(A.DB.live ? "只提供上市股票。" : "讀不到資料。") : `<button type="button" class="btn" data-xdivload>讀取近 5 年除權息</button>`);
  }
  async function loadDivs() {
    const c = A.code(), el = divOut(), t = taipei().ymd;
    TWDom.html(el, msg("載入中…"));
    try {
      const all = await dividends(String(+t.slice(0, 4) - 5) + "0101", t);
      if (c !== A.code()) return;
      DV.code = c; DV.list = all.filter(r => r.code === c).sort((a, b) => (a.date < b.date ? -1 : 1)); divSave(); paintDivList();
    } catch (e) { if (c === A.code()) TWDom.html(el, msg("讀不到股利資料。") + `<button type="button" class="btn" data-xdivload>再試一次</button>`); }
  }
  async function runFill() {
    const c = DV.code; if (DV.busy) return;
    DV.busy = true; paintDivList();
    const say = t => { const m = stockBox(".xfmsg"); if (m) m.textContent = t; };
    const b = stockBox("[data-xfill]"); if (b) b.disabled = true;
    let failed = false;
    for (const ev of DV.list.slice(-4).reverse()) {
      if (c !== A.code() || c !== DV.code) break;
      try { const r = await fillDays(c, ev, ym => say(`讀取 ${ym.slice(0, 4)}/${ym.slice(4)} 日線…`)); if (c === DV.code) { DV.fill.set(ev.date, r); paintDivList(); } }
      catch (e) { failed = true; break; }
    }
    DV.busy = false; divSave();
    if (c === A.code() && c === DV.code) { paintDivList(); if (failed) say("日線讀不到，再按一次。"); }
  }
  function buildStockCards() {
    const mg = stockBox(".smg"), fin = stockBox(".sfin"); if (!mg || !fin) return;
    mg.insertAdjacentHTML("beforeend", `<p class="sub xsbl"></p>`);
    const card = document.createElement("div"); card.className = "dcard sx sdiv";
    TWDom.html(card, `<div class="aihead"><div><h3>股利與填息</h3></div></div><div class="sxout"></div>`);
    fin.after(card);
    card.addEventListener("click", e => {
      if (e.target.closest("[data-xdivload]")) return loadDivs();
      if (e.target.closest("[data-xfill]")) return runFill();
    });
  }

