/* TWstock new menus: 籌碼, 產業, 復盤.
   The cards that already existed (法人排行, 期貨籌碼, 法人連續買賣超, 族群) are moved here from 總覽 and 股票 with their code untouched;
   new cards: 融資融券排行, 產業強弱, 類股熱力圖 (back on screen), 每日預測對帳.
   Reads the dashboard through window.TWDash.api (twmain.js). */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  let A = null;

  function init() {
    if (A) return;
    A = window.TWDash && window.TWDash.api; if (!A) return;
    buildChip(); buildInd(); buildRev(); buildBasis(); buildArchive();
    document.addEventListener("twdash:close", e => arSave(e.detail));
    document.addEventListener("twlab:hold", () => { if (A.tabNow() === "dpHold") hdvLoad(); });
    document.addEventListener("twdash:tab", e => onTab(e.detail));
    document.addEventListener("twdash:list", () => { const t = A.tabNow(); if (t === "dpInd") paintInd(false); });
    document.addEventListener("twdash:live", () => { if (A.tabNow() === "dpInd") paintInd(false); });
    /* a tab opened before this file loaded (a reload on 籌碼, say) */
    onTab(A.tabNow());
  }

  /* ---------------- helpers ---------------- */
  const nm = c => { const s = A.DB.by.get(c); return s ? s.name : c; };
  const lots = v => Number(v).toLocaleString("zh-TW");
  const sg = v => (v > 0 ? "+" : "") + lots(v);
  const grow = (el, to) => el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });

  /* ---------------- 籌碼 ---------------- */
  const MG = { k: "fu", data: null, loading: false };
  function buildChip() {
    const panel = $("#dpChip"); if (!panel) return;
    panel.innerHTML = `<div class="nwgrid"></div>`;
    const grid = $(".nwgrid", panel);
    const temp = $(".xtempcard"); if (temp) { temp.classList.add("wide"); grid.appendChild(temp); }
    [$(".ft"), $(".bd-strk")].forEach(c => c && grid.appendChild(c));
    const inst = $(".inst"); if (inst) { inst.classList.add("wide"); grid.appendChild(inst); }
    grid.insertAdjacentHTML("beforeend", `<div class="dcard mg wide"><div class="aihead"><div><h3>融資融券增減排行</h3></div><span class="sub mgday"></span></div>
      <div class="mgsum"></div>
      <div class="hmseg mgseg" role="group" aria-label="融資融券">${[["fu", "融資增加"], ["fd", "融資減少"], ["su", "融券增加"], ["sd", "融券減少"]].map(([k, l]) => `<button type="button" data-g="${k}" aria-pressed="${k === "fu"}">${l}</button>`).join("")}<i></i></div>
      <div class="mgout"><p class="sub">載入中…</p></div></div>`);
    const mg = $(".mg", grid), seg = $(".mgseg", mg);
    seg.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return; $$("[data-g]", seg).forEach(x => x.setAttribute("aria-pressed", String(x === b))); MG.k = b.dataset.g; A.segMark(seg); mgPaint(true); });
    if (window.ResizeObserver) new ResizeObserver(() => A.segMark(seg)).observe(seg);
    mg.addEventListener("click", e => { const r = e.target.closest(".instrow"); if (r) A.openStock(r.dataset.code); });
    const flag = $(".bd-flag"); if (flag) { flag.classList.add("wide"); grid.appendChild(flag); }
    const b2 = $(".board2"); if (b2 && !b2.children.length) b2.remove();
    /* 股票 → 排行: the day's biggest gainers and losers, moved from 總覽 */
    const dl = $("#dpList"), up = $(".bd-up"), dn = $(".bd-down");
    if (dl && up && dn) {
      const rk = document.createElement("div"); rk.className = "dcard rk"; rk.dataset.sub = "rk"; rk.hidden = true;
      rk.innerHTML = `<div class="rkgrid"></div>`; [up, dn].forEach(c => { c.classList.remove("dcard"); $(".rkgrid", rk).appendChild(c); });
      const mkt = $(".mkt", dl); (mkt || dl.lastElementChild).after(rk);
      rk.addEventListener("click", e => { const r = e.target.closest("[data-code]"); if (r) A.openStock(r.dataset.code, r); });
    }
    const bd = $("#dpOverview > .board:not(.board2)"); if (bd && !bd.children.length) bd.remove();
  }
  async function mgLoad() {
    if (MG.loading) return; MG.loading = true;
    try { MG.data = await A.J(`${A.worker}/tw/margintop`); mgPaint(true); }
    catch (e) { MG.data = null; { const el = $(".mgout"); if (el) el.innerHTML = `<p class="sub">融資融券排行讀不到資料（${A.esc(A.whyOf(e))}）。</p>`; } }
    finally { MG.loading = false; }
  }
  function mgPaint(animate) {
    const D = MG.data, card = $(".mg"); if (!D || !card) return;
    $(".mgday", card).textContent = String(D.day).slice(5).replace("-", "/") + "・單位：張";
    const T = D.total || {}, tile = (t, v, c) => `<div><span>${t}</span><b>${lots(Math.round(v))}</b><i class="${c > 0 ? "up" : c < 0 ? "down" : ""}">${c ? sg(Math.round(c)) : "0"}</i></div>`;
    $(".mgsum", card).innerHTML = tile("全市場融資餘額", T.fin || 0, T.finChg) + tile("全市場融券餘額", T.sht || 0, T.shtChg);
    const key = { fu: "finUp", fd: "finDown", su: "shtUp", sd: "shtDown" }[MG.k], isFin = MG.k[0] === "f", rows = D[key] || [];
    const mx = Math.max(1, ...rows.map(r => Math.abs(r[isFin ? 2 : 4])));
    $(".mgout", card).innerHTML = rows.length ? rows.map(r => {
      const chg = r[isFin ? 2 : 4], bal = r[isFin ? 1 : 3], s = A.DB.by.get(r[0]);
      return `<button type="button" class="instrow mgrow" data-code="${A.esc(r[0])}"><span class="nm"><b>${A.esc(nm(r[0]))}</b><em>${A.esc(r[0])}${s && Number.isFinite(s.pct) ? "・" + A.pct(s.pct) : ""}</em></span><span class="mgbar"><i class="${chg > 0 ? "up" : "down"}" style="width:${Math.max(4, Math.abs(chg) / mx * 100).toFixed(0)}%"></i></span><span class="rr"><b class="${chg > 0 ? "up" : "down"}">${sg(chg)}</b><i>餘額 ${lots(bal)}</i></span></button>`;
    }).join("") : `<p class="sub">沒有資料。</p>`;
    if (animate) { A.rise($$(".mgrow", card), 28); $$(".mgbar i", card).forEach(grow); A.rise($$(".mgsum > div", card), 60); }
  }

  /* ---------------- 產業 ---------------- */
  function buildInd() {
    const panel = $("#dpInd"); if (!panel) return;
    panel.innerHTML = `<div class="nwgrid"></div>`;
    const grid = $(".nwgrid", panel);
    grid.insertAdjacentHTML("beforeend", `<div class="dcard bd-heat wide"><div class="bd-h"><h3>類股熱力圖</h3><span class="sub bd-n"></span></div><div class="hmsel"></div><div class="hm"></div></div>
      <div class="dcard rot wide"><div class="aihead"><div><h3>產業輪動</h3></div><span class="sub rotn"></span></div>
        <div class="hmseg rotseg" role="group" aria-label="期間">${[["5", "近 5 日"], ["10", "近 10 日"]].map(([k, l]) => `<button type="button" data-g="${k}" aria-pressed="${k === "5"}">${l}</button>`).join("")}<i></i></div>
        <div class="rotout"><p class="sub">載入中…</p></div></div>
      <div class="dcard ir"><div class="aihead"><div><h3>產業強弱排行</h3></div><span class="sub irn"></span></div><div class="irout"><p class="sub">載入中…</p></div></div>`);
    /* the three views of the sectors live in one card, one at a time */
    const box = document.createElement("div"); box.className = "dcard indx wide";
    const VIEWS = [["heat", "熱力圖", ".bd-heat"], ["rot", "輪動", ".rot"], ["ir", "強弱排行", ".ir"]];
    box.innerHTML = `<div class="aihead"><div><h3>產業</h3></div><div class="hmseg indseg" role="group" aria-label="產業檢視">${VIEWS.map(([k, l]) => `<button type="button" data-iv="${k}" aria-pressed="false">${l}</button>`).join("")}<i></i></div></div><div class="indpanes"></div>`;
    grid.prepend(box);
    const panes = $(".indpanes", box), iseg = $(".indseg", box);
    VIEWS.forEach(([k, , sel]) => { const c = $(sel, grid); if (!c) return; c.classList.remove("dcard", "wide"); c.classList.add("indpane"); c.dataset.iv = k; const h = $(":scope > .bd-h h3, :scope > .aihead h3", c); if (h) h.remove(); panes.appendChild(c); });
    const ivShow = (k, anim) => {
      const order = VIEWS.map(v => v[0]), prev = box.dataset.v || k, dir = order.indexOf(k) >= order.indexOf(prev) ? 1 : -1; box.dataset.v = k; A.store.set("twnew-indv", k);
      $$("[data-iv]", iseg).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.iv === k)));
      $$(".indpane", panes).forEach(c => { const on = c.dataset.iv === k; c.hidden = !on; if (on && anim) c.animate([{ opacity: 0, transform: `translateX(${dir * 40}px)` }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.16,1,.3,1)" }); });
      requestAnimationFrame(() => { A.segMark(iseg); if (k === "heat") { A.paintHeat(anim); } else if (k === "rot") rotPaint(anim); else irPaint(anim); });
    };
    iseg.addEventListener("click", e => { const b = e.target.closest("[data-iv]"); if (b) { ivShow(b.dataset.iv, true); A.navSync(); } });
    if (window.ResizeObserver) new ResizeObserver(() => A.segMark(iseg)).observe(iseg);
    ivShow(VIEWS.some(v => v[0] === A.store.get("twnew-indv", "heat")) ? A.store.get("twnew-indv", "heat") : "heat", false);
    A.subRoute("dpInd", "heat", () => box.dataset.v, k => { if (VIEWS.some(v => v[0] === k)) ivShow(k, false); });
    const gp = $(".gp"); if (gp) { gp.removeAttribute("data-sub"); gp.hidden = false; grid.appendChild(gp); }
    grid.insertAdjacentHTML("beforeend", `<div class="dcard gpm"><div class="aihead"><div><h3>族群內領漲／領跌</h3></div><span class="sub">上方族群成員的個股前後 8 名</span></div><div class="gpmout"></div></div>`);
    $(".gpm", grid).addEventListener("click", e => { const m = e.target.closest("[data-code]"); if (m) A.openStock(m.dataset.code); });
    const rot = $(".rot", grid), rseg = $(".rotseg", rot);
    rseg.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b) return; $$("[data-g]", rseg).forEach(x => x.setAttribute("aria-pressed", String(x === b))); ROT.n = +b.dataset.g; A.segMark(rseg); rotPaint(true); });
    if (window.ResizeObserver) new ResizeObserver(() => A.segMark(rseg)).observe(rseg);
    const hm = $(".hm", grid);
    hm.addEventListener("pointermove", e => { if (!$(".hmcard", hm)) A.heatTip(e); A.heatFocus(e); });
    hm.addEventListener("pointerleave", e => { const t = $(".hmtip", hm); if (t) t.hidden = true; A.heatFocus(e); });
    $(".ir", grid).addEventListener("click", e => {
      const m = e.target.closest("[data-code]"); if (m) { A.openStock(m.dataset.code); return; }
      const h = e.target.closest(".gphead"); if (h) h.parentElement.classList.toggle("open");
    });
  }
  /* 產業輪動: the sector indices' daily changes, newest on the right, ranked by the change over the chosen window */
  const ROT = { n: 5, data: null, loading: false };
  async function rotLoad() {
    if (ROT.loading) return; ROT.loading = true;
    try { ROT.data = await A.J(`${A.worker}/tw/sectorhist`); rotPaint(true); }
    catch (e) { ROT.data = null; { const el = $(".rotout"); if (el) el.innerHTML = `<p class="sub">產業輪動讀不到資料（${A.esc(A.whyOf(e))}）。</p>`; } }
    finally { ROT.loading = false; }
  }
  function rotPaint(animate) {
    const D = ROT.data, el = $(".rotout"); if (!D || !el) return;
    const days = D.days, N = Math.min(ROT.n, days.length), cum = a => (a.slice(-N).reduce((t, p) => t * (1 + (p || 0) / 100), 1) - 1) * 100;
    const rows = D.rows.map(r => ({ n: r.n, d: r.d, c: cum(r.d), c5: cum(r.d.slice(-5)), c10: cum(r.d) })).sort((a, b) => b.c - a.c);
    $(".rotn").textContent = `${days[days.length - N].slice(5).replace("-", "/")} – ${days[days.length - 1].slice(5).replace("-", "/")}`;
    const cell = p => { const v = p == null ? 0 : p, a = Math.min(1, Math.abs(v) / 3), c = v >= 0 ? "var(--color-up)" : "var(--color-down)"; return `<i class="rc" style="background:color-mix(in oklab, ${c} ${(6 + a * 40).toFixed(0)}%, transparent)">${Math.abs(v) >= 0.05 ? (v > 0 ? "+" : "") + v.toFixed(1) : "0"}</i>`; };
    const mx = Math.max(1, ...rows.map(r => Math.abs(r.c)));
    el.innerHTML = `<div class="rothead"><span></span><span class="rdays">${days.slice(-N).map(d => `<em>${d.slice(8)}</em>`).join("")}</span><span>累計</span></div>` + rows.map(r => `<div class="rotrow"><b>${A.esc(r.n.replace(/(?<!工)業$/, ""))}</b><span class="rdays">${r.d.slice(-N).map(cell).join("")}</span><span class="rcum ${A.tone(r.c)}">${A.pct(r.c)}</span></div>`).join("");
    if (animate) { A.rise($$(".rotrow", el), 18); $$(".rc", el).forEach((c, i) => c.animate([{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: 120 + (i % 20) * 14, easing: "cubic-bezier(.2,.9,.3,1.2)", fill: "backwards" })); }
  }
  function irPaint(animate) {
    const el = $(".irout"); if (!el) return;
    const groups = A.heatGroups ? A.heatGroups() : [];
    if (!groups.length) { el.innerHTML = `<p class="sub">${A.DB.live ? "產業分類還沒發布，稍後會出現。" : "讀不到資料。"}</p>`; return; }
    const open = new Set($$(".ir .gpg.open .gpname").map(x => x.textContent)), tot = groups.reduce((a, g) => a + g.val, 0);
    const gs = groups.filter(g => g.list.length >= 3).sort((a, b) => b.pct - a.pct), mx = Math.max(0.5, ...gs.map(g => Math.abs(g.pct)));
    const html = gs.map(g => `<div class="gpg${open.has(g.name) ? " open" : ""}"><button type="button" class="gphead"><span class="gpname">${A.esc(g.name)}</span><span class="gpbar"><i class="${A.tone(g.pct)}" style="width:${Math.max(4, Math.abs(g.pct) / mx * 100).toFixed(0)}%"></i></span><b class="${A.tone(g.pct)}">${A.pct(g.pct)}</b><em>${g.up}/${g.list.length} 漲・${(g.val / tot * 100).toFixed(0)}%</em></button><div class="gpmem">${g.list.slice().sort((a, b) => b.price * b.vol - a.price * a.vol).slice(0, 8).map(s => `<button type="button" data-code="${A.esc(s.code)}"><span>${A.esc(s.name)}</span><i class="${A.tone(s.pct)}">${A.pct(s.pct)}</i></button>`).join("")}</div></div>`).join("");
    if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
    if (animate) { A.rise($$(".gpg", el), 22); $$(".gpbar i", el).forEach(grow); }
  }
  function gpmPaint(animate) {
    const el = $(".gpmout"); if (!el) return;
    if (!A.DB.live || !A.DB.list.length) { el.innerHTML = `<p class="sub">讀不到資料。</p>`; return; }
    const M = A.groupMovers(), col = (t, arr) => `<div class="instcol"><h4>${t}</h4>${arr.map(({ s, g }) => `<button type="button" class="instrow" data-code="${A.esc(s.code)}"><span class="nm"><b>${A.esc(s.name)}</b><em>${A.esc(s.code)}・${A.esc(g)}</em></span><span class="rr ${A.tone(s.pct)}">${A.fmt(s.price, A.dig(s.price))}<i>${A.pct(s.pct)}</i></span></button>`).join("")}</div>`;
    const html = `<div class="instcols">${col("領漲", M.up)}${col("領跌", M.down)}</div>`;
    if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
    if (animate) A.rise($$(".instrow", el), 18);
  }
  function paintInd(animate) {
    A.paintHeat(animate); A.gpPaint(); irPaint(animate); gpmPaint(animate);
    if (animate) { const gp = $(".gp"); if (gp) { A.rise($$(".gpg", gp), 22); $$(".gpbar i", gp).forEach(grow); } }
  }

  /* ---------------- 復盤 ---------------- */
  const RV = { rows: null, loading: false };
  function buildRev() {
    const panel = $("#dpRev"); if (!panel) return;
    panel.insertAdjacentHTML("afterbegin", `<div class="dcard rvw"><div class="aihead"><div><h3>每日預測對帳</h3></div><span class="sub rvwn"></span></div>
      <div class="rvwout"><p class="sub">載入中…</p></div></div>`);
  }
  async function rvLoad() {
    if (RV.loading) return; RV.loading = true;
    try { const j = await A.J(`${A.worker}/tw/review`); RV.rows = Array.isArray(j.rows) ? j.rows : []; rvPaint(true); }
    catch (e) { RV.rows = null; { const el = $(".rvwout"); if (el) el.innerHTML = `<p class="sub">每日對帳讀不到資料（${A.esc(A.whyOf(e))}）。</p>`; } }
    finally { RV.loading = false; }
  }
  const mark = h => (h == null ? "—" : h ? "✓" : "✗");
  function rvPaint(animate) {
    const el = $(".rvwout"), R = (RV.rows || []).slice().sort((a, b) => (a.day < b.day ? 1 : -1)); if (!el) return;
    $(".rvwn").textContent = R.length ? `累計 ${R.length} 個交易日` : "";
    if (!R.length) { el.innerHTML = `<p class="sub">還沒有紀錄</p>`; return; }
    const rate = (arr, f) => { const a = arr.filter(x => f(x) != null); const h = a.filter(x => f(x)).length; return { n: a.length, h, p: a.length ? h / a.length * 100 : null }; };
    const o = rate(R, x => x.open && x.open.hit), c = rate(R, x => x.close && x.close.hit);
    const last10 = R.slice(0, 10), o10 = rate(last10, x => x.open && x.open.hit), c10 = rate(last10, x => x.close && x.close.hit);
    let streak = 0; for (const x of R) { const hs = [x.open && x.open.hit, x.close && x.close.hit].filter(v => v != null); if (hs.length && hs.every(Boolean)) streak++; else break; }
    const tile = (t, r, r10) => `<div class="rvt"><span>${t}</span><b>${r.p == null ? "—" : r.p.toFixed(0) + "%"}</b><i style="--w:${(r.p || 0).toFixed(0)}%"></i></div>`;
    const conf = ["高", "中", "低"].map(k => { const sub = R.filter(x => x.conf === k), r = rate(sub, x => x.open && x.open.hit); return r.n ? `<span class="rvc"><b>信心${k}</b>${r.p.toFixed(0)}%<em>${r.h}/${r.n}</em></span>` : ""; }).join("");
    el.innerHTML = `<div class="rvtiles">${tile("開盤方向命中", o, o10)}${tile("收盤紅黑命中", c, c10)}<div class="rvt"><span>連續全中</span><b>${streak} 天</b></div></div>
      ${conf ? `<div class="rvconf"><span class="sub">開盤命中率</span>${conf}</div>` : ""}
      <div class="mwrap"><table class="mtbl rvtbl"><thead><tr><th class="l">日期</th><th>開盤預測</th><th>實際跳空</th><th><span class="sr-only">開盤結果</span></th><th>收盤預測</th><th>實際漲跌</th><th><span class="sr-only">收盤結果</span></th></tr></thead><tbody>${R.slice(0, 30).map(x => {
        const op = x.open, cl = x.close;
        return `<tr><td class="l">${A.esc(String(x.day).slice(5).replace("-", "/"))}</td><td>${op ? A.esc(op.call) : "—"}</td><td>${op && op.actual != null ? (op.actual > 0 ? "+" : "") + Math.round(op.actual) + " 點" : "—"}</td><td class="${op && op.hit != null ? (op.hit ? "up" : "down") : ""}">${mark(op && op.hit)}</td><td>${cl ? A.esc(cl.call) : "—"}</td><td>${cl && cl.actual != null ? A.pct(cl.actual) : "—"}</td><td class="${cl && cl.hit != null ? (cl.hit ? "up" : "down") : ""}">${mark(cl && cl.hit)}</td></tr>`;
      }).join("")}</tbody></table></div>`;
    if (animate) { A.rise($$(".rvt", el), 70); $$(".rvt i", el).forEach(grow); A.rise($$(".rvtbl tbody tr", el).slice(0, 14), 24, 200); }
  }

  /* ---------------- 總覽: 期現貨價差 (the index future against the cash index) ---------------- */
  function buildBasis() {
    const b3 = $(".board3"); if (!b3) return;
    b3.insertAdjacentHTML("beforeend", `<div class="dcard bs"><div class="bd-h"><h3>期現貨價差</h3><span class="sub bsn"></span></div><div class="bsout"><p class="sub">載入中…</p></div></div>`);
    paintBasis();
    document.addEventListener("twdash:live", paintBasis);
    ["twdash:live", "twdash:tab"].forEach(n => document.addEventListener(n, () => setTimeout(paintBasis, 0)));
    document.addEventListener("twdash:tab", e => { if (e.detail === "dpOverview") setTimeout(() => bsDraw(true), 200); });
  }
  /* the day's spread, one point whenever it changes (and every 30 s while it holds), kept in this browser for the day */
  let bsPts = [], bsDay = "";
  function bsLoad() {
    if (bsDay === "24h") return; bsDay = "24h"; bsPts = [];
    try { const o = JSON.parse(localStorage.getItem("twbs") || "null"), c = Date.now() - 864e5; if (o && Array.isArray(o.p)) bsPts = o.p.filter(x => x && x.t > c && Number.isFinite(x.v)); } catch (e) {}
  }
  /* fill the day from the two intraday charts (台指期 and 加權指數), so minutes the page was not open for are still drawn; only real trading gaps stay open */
  let bsSrv = 0;
  async function bsServer() {
    if (Date.now() - bsSrv < 55000) return; bsSrv = Date.now();
    try {
      const j = await A.J(`${A.worker}/tw/spread`); if (!j || !Array.isArray(j.pts)) return; bsLoad();
      const seen = new Set(bsPts.map(p => Math.floor(p.t / 60000))), add = j.pts.filter(x => x && x[0] > 0 && Number.isFinite(x[1]) && bsSess(x[0]) && !seen.has(Math.floor(x[0] / 60000))).map(x => ({ t: x[0], v: x[1] }));
      if (!add.length) return; bsPts = bsPts.concat(add).sort((a, b) => a.t - b.t); bsDraw(false);
    } catch (e) {}
  }
  function bsBackfill() {
    bsLoad(); const f = A.tick("fut"), s = A.tick("t00"); if (!f || !s || !f.pts || !s.pts || !f.pts.length || !s.pts.length) return;
    const t0 = Date.now() - 864e5, sp = s.pts.map(p => [p[0] * 1000, p[1]]).filter(p => p[1] > 0).sort((a, b) => a[0] - b[0]);
    if (!sp.length) return; const seen = new Set(bsPts.map(p => Math.floor(p.t / 60000))), add = []; let j = 0;
    f.pts.forEach(p => { const t = p[0] * 1000, fv = p[1]; if (!(fv > 0) || t < t0 || t > Date.now() || seen.has(Math.floor(t / 60000))) return; while (j + 1 < sp.length && sp[j + 1][0] <= t) j++; if (sp[j][0] > t + 60000) return; seen.add(Math.floor(t / 60000)); add.push({ t, v: Math.round((fv - sp[j][1]) * 100) / 100 }); });
    if (!add.length) return; bsPts = bsPts.concat(add).sort((a, b) => a.t - b.t); if (bsPts.length > 3000) bsPts = bsPts.slice(-3000);
    try { localStorage.setItem("twbs", JSON.stringify({ day: bsDay, p: bsPts })); } catch (e) {}
  }
  /* the futures only trade 08:45–13:45 and 15:00–05:05 (Taipei, Mon–Fri; Saturday only the end of Friday night): no point belongs anywhere else */
  const bsSess = t => { const d = new Date(t + 8 * 3600e3), w = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes(); if (w === 0) return false; if (w === 6) return m <= 305; return (m >= 525 && m <= 825) || m >= 900 || (m <= 305 && w !== 1); };
  function bsRecord(v) {
    bsLoad(); v = Math.round(v * 100) / 100; const now = Date.now(), L = bsPts[bsPts.length - 1];
    if (L && L.v === v && now - L.t < 30000) return;
    bsPts.push({ t: now, v }); { const c = now - 864e5; while (bsPts.length && bsPts[0].t < c) bsPts.shift(); } if (bsPts.length > 3000) bsPts.shift();
    try { localStorage.setItem("twbs", JSON.stringify({ day: bsDay, p: bsPts })); } catch (e) {}
  }
  const bsTime = (t, sec) => new Date(t).toLocaleTimeString("zh-TW", { hour12: false, timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", second: sec ? "2-digit" : undefined });
  const bsSigned = (v, dp) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(dp);
  /* an interactive line: wheel / buttons / pinch to zoom the time axis, drag to move along it, double-click for the whole day; the value axis always fits what is on screen, so the trend fills the chart */
  const BC = { day: true, host: null, a: null, b: null, w: 0, h: 236, pl: 46, pr: 12, pt: 14, pb: 26, cls: "", drag: null, ptr: new Map(), at: 0 };
  const bsFull = () => { const t0 = bsPts[0].t, t1 = Math.max(bsPts[bsPts.length - 1].t, Date.now()); return [t0, Math.max(t1, t0 + 120000)]; };
  const bsDef = () => { let i = bsPts.length - 1; while (i > 0 && bsPts[i].t - bsPts[i - 1].t <= 1800000) i--; return Math.min(bsPts[i].t, bsFull()[1] - 120000); };
  const bsView = () => { const [f0, f1] = bsFull(); if (BC.a == null) return BC.day ? [f0, f1] : [Math.max(f0, bsDef()), f1]; const sp = Math.min(BC.b - BC.a, f1 - f0); let a = Math.max(f0, Math.min(BC.a, f1 - sp)); return [a, a + sp]; };
  function bsMount(host) {
    if (BC.host === host) return;
    BC.host = host; BC.w = 0;
    host.innerHTML = `<div class="bsch"><span class="sub">價差走勢</span><span class="chips bsr"><span class="clab">區間</span><button type="button" class="chip" data-r="s">本盤</button><button type="button" class="chip" data-r="d">一天</button></span></div><div class="bscw"><svg class="bsc" aria-hidden="true"></svg><div class="bstip" hidden></div></div><div class="bsrng"></div>`;
    const wrap = host.querySelector(".bscw"), svg = host.querySelector("svg"), tip = host.querySelector(".bstip");
    const zoom = (k, cx) => { if (bsPts.length < 2) return; const [va, vb] = bsView(), [f0, f1] = bsFull(), sp = vb - va, ns = Math.max(60000, Math.min(f1 - f0, sp * k)); if (ns === sp) return; const fr = Math.max(0, Math.min(1, cx == null ? .5 : cx)); const tc = va + sp * fr; BC.a = Math.max(f0, Math.min(tc - ns * fr, f1 - ns)); BC.b = BC.a + ns; bsDraw(false); };
    host.addEventListener("click", e => { const rb = e.target.closest("[data-r]"); if (rb) { if (bsPts.length < 2) return; const [f0, f1] = bsFull(); BC.a = BC.b = null; BC.day = rb.dataset.r === "d"; bsDraw(true); return; } const b = e.target.closest("[data-z]"); if (!b) return; if (b.dataset.z === "all") { BC.a = BC.b = null; bsDraw(true); } else zoom(b.dataset.z === "in" ? 1 / 1.6 : 1.6); });
    const frac = e => { const r = svg.getBoundingClientRect(); return (e.clientX - r.left - BC.pl) / Math.max(1, r.width - BC.pl - BC.pr); };
    wrap.addEventListener("wheel", e => { if (!e.deltaY || bsPts.length < 2) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2, frac(e)); }, { passive: false });
    wrap.addEventListener("dblclick", () => { BC.a = BC.b = null; BC.day = true; bsDraw(true); });
    const hover = e => {
      if (bsPts.length < 2 || BC.w <= 0) return; const [va, vb] = bsView(), f = Math.max(0, Math.min(1, frac(e))), t = va + (vb - va) * f;
      let k = 0, best = 1e18; bsPts.forEach((p, i) => { const dd = Math.abs(p.t - t); if (dd < best) { best = dd; k = i; } });
      const p = bsPts[k], x = BC.pl + (p.t - va) / (vb - va) * (BC.w - BC.pl - BC.pr), g = svg.querySelector(".bshv"); if (!g || p.t < va || p.t > vb) { if (g) g.setAttribute("opacity", "0"); tip.hidden = true; return; }
      const yy = +g.dataset.y0 + 0, [lo, hi] = [+g.dataset.lo, +g.dataset.hi], y = BC.pt + (hi - p.v) / (hi - lo) * (BC.h - BC.pt - BC.pb);
      g.setAttribute("opacity", "1"); g.querySelector("line").setAttribute("x1", x); g.querySelector("line").setAttribute("x2", x); const c = g.querySelector("circle"); c.setAttribute("cx", x); c.setAttribute("cy", y);
      tip.hidden = false; tip.textContent = bsTime(p.t, true) + "　" + bsSigned(p.v, 2) + " 點"; const tw = tip.offsetWidth; tip.style.left = Math.max(4, Math.min(BC.w - tw - 4, x - tw / 2)) + "px";
    };
    wrap.addEventListener("pointermove", e => { if (BC.ptr.has(e.pointerId)) BC.ptr.set(e.pointerId, e); if (BC.ptr.size === 2) { const [p, q] = [...BC.ptr.values()], d = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY); if (BC.pinch) { zoom(BC.pinch / d, frac({ clientX: (p.clientX + q.clientX) / 2 })); } BC.pinch = d; return; } if (BC.drag && e.pointerType !== "mouse" || (BC.drag && e.buttons)) { const [va, vb] = bsView(), [f0, f1] = bsFull(), dt = -(e.clientX - BC.drag.x) / Math.max(1, BC.w - BC.pl - BC.pr) * (vb - va); if (Math.abs(e.clientX - BC.drag.x) > 2) { const sp = vb - va, a = Math.max(f0, Math.min(BC.drag.a + dt, f1 - sp)); BC.a = a; BC.b = a + sp; bsDraw(false); } } hover(e); });
    wrap.addEventListener("pointerdown", e => { BC.ptr.set(e.pointerId, e); BC.pinch = 0; const [va] = bsView(); BC.drag = { x: e.clientX, a: va }; try { wrap.setPointerCapture(e.pointerId); } catch (er) {} hover(e); });
    const up = e => { BC.ptr.delete(e.pointerId); BC.pinch = 0; BC.drag = null; if (e.pointerType !== "mouse") { const g = svg.querySelector(".bshv"); if (g) g.setAttribute("opacity", "0"); tip.hidden = true; } };
    wrap.addEventListener("pointerup", up); wrap.addEventListener("pointercancel", up);
    wrap.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !BC.ptr.size) { const g = svg.querySelector(".bshv"); if (g) g.setAttribute("opacity", "0"); tip.hidden = true; } });
    if (window.ResizeObserver) new ResizeObserver(() => { if (wrap.clientWidth !== BC.w) bsDraw(false); }).observe(wrap);
    if (window.IntersectionObserver) { let out = 0; new IntersectionObserver(es => es.forEach(en => { if (!en.isIntersecting) { if (!(window.twShifting && window.twShifting())) out = performance.now(); } else if (out && performance.now() - out > 100) { out = 0; bsDraw(true); } }), { threshold: 0.1 }).observe(host); }
  }
  function bsDraw(animate) {
    const host = BC.host; if (!host || !host.isConnected) return; const wrap = host.querySelector(".bscw"), svg = host.querySelector("svg"), rng = host.querySelector(".bsrng");
    if (bsPts.length < 2) { svg.innerHTML = ""; svg.setAttribute("hidden", ""); let m = wrap.querySelector(".bswait"); if (!m) { m = document.createElement("p"); m.className = "sub bswait"; wrap.appendChild(m); } m.textContent = "記錄中：價差變動後會畫出走勢。"; rng.textContent = ""; return; }
    { const m = wrap.querySelector(".bswait"); if (m) m.remove(); svg.removeAttribute("hidden"); }
    const tp = wrap.querySelector(".bstip"); if (tp) tp.hidden = true;
    { const [f0, f1] = bsFull(), [a, b] = bsView(), full = BC.a == null ? BC.day : a <= f0 + 1000 && b >= f1 - 1000, def = BC.a == null && !BC.day; host.querySelectorAll("[data-r]").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.r === "d" ? full : def))); }
    const W = wrap.clientWidth; if (!(W > 40)) return; BC.w = W; const H = BC.h, pl = BC.pl, pr = BC.pr, pt = BC.pt, pb = BC.pb, pw = W - pl - pr, ph = H - pt - pb;
    const [va, vb] = bsView(), sp = vb - va, X = t => pl + (t - va) / sp * pw;
    let vis = bsPts.filter(p => p.t >= va && p.t <= vb); if (!vis.length) { const k = bsPts.findIndex(p => p.t > vb); vis = [bsPts[Math.max(0, k < 0 ? bsPts.length - 1 : k)]]; }
    let lo = Math.min(...vis.map(p => p.v)), hi = Math.max(...vis.map(p => p.v)); const pad = Math.max((hi - lo) * .18, 1.5); lo -= pad; hi += pad;
    const Y = v => pt + (hi - v) / (hi - lo) * ph, last = bsPts[bsPts.length - 1], cls = last.v > 0 ? "up" : last.v < 0 ? "down" : "";
    /* value ticks */
    const nice = r => { const e = Math.pow(10, Math.floor(Math.log10(r))), f = r / e; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e; };
    const vs = nice((hi - lo) / 4); let grid = ""; for (let v = Math.ceil(lo / vs) * vs; v <= hi; v += vs) { const y = Y(v).toFixed(1); grid += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" class="gl"/><text x="${pl - 6}" y="${(+y + 4).toFixed(1)}" text-anchor="end" class="gt">${bsSigned(Math.abs(v) < 1e-9 ? 0 : v, vs < 1 ? 1 : 0)}</text>`; }
    if (lo < 0 && hi > 0) grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" class="gz"/>`;
    /* time ticks, on round clock times */
    const steps = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360].map(m => m * 60000), st = steps.find(m => sp / m <= Math.max(2, pw / 72)) || steps[steps.length - 1], OFF = 8 * 3600e3; let xt = "";
    for (let t = Math.ceil((va + OFF) / st) * st - OFF; t <= vb; t += st) { const x = X(t).toFixed(1); xt += `<line x1="${x}" x2="${x}" y1="${pt}" y2="${H - pb}" class="gl v"/><text x="${x}" y="${H - 8}" text-anchor="middle" class="gt">${bsTime(t)}</text>`; }
    /* line segments (a gap longer than 3 minutes is left open: nothing was recorded then) */
    const segs = []; bsPts.forEach(p => { const g = segs[segs.length - 1]; if (g && p.t - g[g.length - 1].t <= 180000) g.push(p); else segs.push([p]); });
    let area = "", line = ""; segs.forEach(g => { if (g.length < 2) { line += `<circle cx="${X(g[0].t).toFixed(1)}" cy="${Y(g[0].v).toFixed(1)}" r="2.5" class="dt ${cls}"/>`; return; } const d = g.map((p, i) => (i ? "L" : "M") + X(p.t).toFixed(1) + " " + Y(p.v).toFixed(1)).join(""); line += `<path d="${d}" class="ln ${cls}"/>`; area += `<path d="${d}L${X(g[g.length - 1].t).toFixed(1)} ${H - pb}L${X(g[0].t).toFixed(1)} ${H - pb}Z" class="ar ${cls}"/>`; });
    const lx = X(last.t), ly = Y(last.v);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H);
    svg.innerHTML = `<defs><clipPath id="bsclip"><rect x="${pl}" y="${pt - 2}" width="${pw}" height="${ph + 4}"/></clipPath></defs>${grid}${xt}<g clip-path="url(#bsclip)"><g class="bsln">${area}${line}</g></g>${lx >= pl && lx <= W - pr ? `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4.5" class="dt ${cls}"/>` : ""}<g class="bshv" opacity="0" data-lo="${lo}" data-hi="${hi}"><line y1="${pt}" y2="${H - pb}"/><circle r="4.5" class="${cls}"/></g>`;
    const all = bsPts.reduce((m, p) => ({ lo: p.v < m.lo.v ? p : m.lo, hi: p.v > m.hi.v ? p : m.hi }), { lo: bsPts[0], hi: bsPts[0] });
    rng.innerHTML = `<span>最低 <b>${bsSigned(all.lo.v, 2)}</b>（${bsTime(all.lo.t)}）</span><span>最高 <b>${bsSigned(all.hi.v, 2)}</b>（${bsTime(all.hi.t)}）</span>`;
    if (animate) { const g = svg.querySelector(".bsln"); if (g && g.animate) g.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 750, easing: "cubic-bezier(.3,.7,.3,1)" }); }
  }
  function paintBasis() {
    const el = $(".bsout"); if (!el) return;
    const spot = A.IDX.find(i => i.k === "t00"), fut = A.IDX.find(i => i.k === "fut");
    if (!spot || !fut || !(spot.z > 0) || !(fut.z > 0)) {
      if (A.DB.failed || A.DB.rt === false || (el.dataset.h && el.dataset.h.indexOf("bsrow") > -1) || Date.now() - (window.__tw0 || (window.__tw0 = Date.now())) > 30000) { bsPts = []; bsDay = ""; BC.host = null; el.dataset.m = ""; const m = `<p class="sub">讀不到資料。</p>`; if (el.dataset.h !== m) { el.dataset.h = m; el.innerHTML = m; $(".bsn").textContent = ""; } }
      return;
    }
    const d = fut.z - spot.z, p = d / spot.z * 100, cls = d > 0 ? "up" : d < 0 ? "down" : "";
    /* the future only trades live when the cash market is closed too: say which two numbers are compared */
    const when = (window.twStampAt && window.twStampAt(fut)) || (fut.src ? String(fut.src) : "");
    $(".bsn").textContent = when;
    const mx = Math.max(1, spot.z * 0.01), w = Math.min(50, Math.abs(d) / mx * 50); /* full half-bar = 1% of the cash index */
    const html = `<div class="bsrow"><span>台指期</span><b>${A.fmt(fut.z, 2)}</b></div><div class="bsrow"><span>加權指數</span><b>${A.fmt(spot.z, 2)}</b></div>
      <div class="bsdiff"><span class="aitag ${cls}">${d > 0 ? "正價差" : d < 0 ? "逆價差" : "無價差"}</span><b class="${cls}">${d > 0 ? "+" : ""}${A.fmt(d, 2)} 點</b><em class="${cls}">${p > 0 ? "+" : ""}${p.toFixed(2)}%</em></div>
      <div class="bsbar"><i class="${cls}" style="${d >= 0 ? "left:50%" : "right:50%"};width:${w.toFixed(1)}%"></i></div>
      <div class="bskv">${[["台指期 今日", fut], ["加權指數 今日", spot]].map(([t, x]) => { const c = x.z > 0 && x.y > 0 ? x.z - x.y : NaN; return `<div><span>${t}</span><b class="${A.tone(c)}">${Number.isFinite(c) ? (c > 0 ? "+" : "") + A.fmt(c, 2) + "（" + A.pct(c / x.y * 100) + "）" : "讀不到"}</b><i>${x.h > 0 && x.l > 0 ? `高 ${A.fmt(x.h, 2)}・低 ${A.fmt(x.l, 2)}` : "高低讀不到"}</i></div>`; }).join("")}</div>
      <p class="sub bsnote">${d > 0 ? "正價差：期貨比現貨貴，通常代表市場偏多、願意付溢價。" : d < 0 ? "逆價差：期貨比現貨便宜，通常代表市場偏保守或避險需求多。" : "期貨與現貨幾乎一樣。"}</p>`;
    bsBackfill(); bsPts = bsPts.filter(p => bsSess(p.t)); if (bsSess(Date.now())) bsRecord(d); bsServer();
    /* the numbers are rewritten when they change; the chart under them keeps its own zoom and position */
    let first = false;
    if (el.dataset.m !== "1") { first = true; el.dataset.m = "1"; el.dataset.h = ""; BC.host = null; el.innerHTML = `<div class="bstop"></div><div class="bschart"></div>`; }
    const top = $(".bstop", el);
    if (el.dataset.h !== html) { el.dataset.h = html; top.innerHTML = html; if (first) { A.rise($$(".bsrow, .bsdiff, .bskv > div, .bsnote", top), 60); const bar = $(".bsbar i", top); if (bar) bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }); } }
    bsMount($(".bschart", el)); bsDraw(first);
  }

  /* ---------------- 分析 → 存檔: every close summary this browser has seen, kept for 90 days ---------------- */
  const ARK = "twarch-close";
  const arList = () => { const L = A.store.get(ARK, []); return Array.isArray(L) ? L : []; };
  function arSave(n) {
    if (!n || !n.day || !n.analysis) return;
    const a = n.analysis, X = (n.data && n.data.taiex) || {};
    const e = { day: n.day, at: n.at, call: a.call || "", headline: a.headline || "", market: a.market || "", flows: a.flows || "", lead: a.lead || [], lag: a.lag || [], next: a.next || [], z: X.z, pct: X.pct };
    const L = arList().filter(x => x.day !== n.day); L.push(e); L.sort((x, y) => (x.day < y.day ? 1 : -1));
    A.store.set(ARK, L.slice(0, 90));
    if ($(".arc") && !$(".arc").hidden) arPaint(false);
  }
  function buildArchive() {
    const pre = $("#dpPre"); if (!pre || $(".arc", pre)) return;
    const bar = $(".anasub", pre), on = bar && $('[data-sub="ar"]', bar) && $('[data-sub="ar"]', bar).getAttribute("aria-selected") === "true";
    pre.insertAdjacentHTML("beforeend", `<div class="dcard arc" data-sub="ar"${on ? "" : " hidden"}><div class="aihead"><div><h3>收盤摘要存檔</h3></div><span class="sub arn"></span></div><div class="arout"></div></div>`);
    /* a day opens and closes on release of the press itself; the browser's own click is not always sent when the press animation moves the row, so it is only the keyboard's way in */
    const arc = $(".arc", pre); let dn = null, at = 0;
    const flip = h => { h.parentElement.classList.toggle("open"); };
    arc.addEventListener("pointerdown", e => { const h = e.target.closest && e.target.closest(".arh"); dn = h && e.button === 0 ? { h, x: e.clientX, y: e.clientY } : null; });
    arc.addEventListener("pointerup", e => { const d = dn; dn = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return; at = Date.now(); flip(d.h); });
    arc.addEventListener("click", e => {
      const h = e.target.closest(".arh"); if (h) { if (Date.now() - at > 600) flip(h); return; }
      const m = e.target.closest("[data-code]"); if (m) A.openStock(m.dataset.code);
    });
    const tab = bar && $('[data-sub="ar"]', bar); if (tab) tab.addEventListener("click", () => arPaint(true));
    if (on) arPaint(false);
  }
  function arPaint(animate) {
    const el = $(".arout"), L = arList(); if (!el) return;
    $(".arn").textContent = L.length ? `${L.length} 天` : "";
    if (!L.length) { el.innerHTML = `<p class="sub">還沒有存檔</p>`; return; }
    const li = a => (Array.isArray(a) ? a : []).map(x => `<li>${A.esc(x)}</li>`).join("");
    const open = new Set($$(".arg.open .ard", el).map(x => x.textContent));
    const html = L.map(x => { const t = /紅/.test(x.call) ? "up" : /黑/.test(x.call) ? "down" : "";
      return `<div class="arg"><button type="button" class="arh"><span class="ard">${A.esc(String(x.day).slice(5).replace("-", "/"))}</span><span class="aitag ${t}">${A.esc(x.call)}</span><span class="arl">${A.esc(x.headline)}</span>${Number.isFinite(x.pct) ? `<b class="${A.tone(x.pct)}">${A.pct(x.pct)}</b>` : ""}</button>
        <div class="arb"><p>${A.esc(x.market)}</p>${x.lead.length || x.lag.length ? `<div class="aicols"><div><h4>領漲</h4><ul>${li(x.lead)}</ul></div><div><h4>落後</h4><ul>${li(x.lag)}</ul></div></div>` : ""}${x.flows ? `<h4>法人</h4><p>${A.esc(x.flows)}</p>` : ""}${x.next.length ? `<h4>當時盯的</h4><ul>${li(x.next)}</ul>` : ""}</div></div>`; }).join("");
    if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;   /* a repaint with nothing new must not close what was opened */
    $$(".arg", el).forEach(g => { if (open.has($(".ard", g).textContent)) g.classList.add("open"); });
    if (animate) A.rise($$(".arg", el).slice(0, 20), 28);
  }

  /* ---------------- 持股與損益: 預估年股息 (each holding's cash dividends of the last year, from FinMind) ---------------- */
  const DVC = new Map();
  const dvGet = code => {
    if (!DVC.has(code)) { const from = new Date(Date.now() + 8 * 3600e3 - 800 * 864e5).toISOString().slice(0, 10); DVC.set(code, A.J(`https://api.finmindtrade.com/api/v4/data?dataset=TaiwanStockDividend&data_id=${encodeURIComponent(code)}&start_date=${from}`).catch(e => { DVC.delete(code); throw e; })); }
    return DVC.get(code);
  };
  let hdvBusy = false;
  async function hdvLoad() {
    const box = $("#dpHold .xhold");
    if (!box) { if (!hdvLoad.t) hdvLoad.t = setTimeout(() => { hdvLoad.t = 0; if (A.tabNow() === "dpHold") hdvLoad(); }, 1200); return; }
    if (!$(".hdv", box)) box.insertAdjacentHTML("afterbegin", `<div class="dcard hdv"><div class="aihead"><div><h3>預估年股息</h3></div><span class="sub hdvn"></span></div><div class="hdvout"><p class="sub">載入中…</p></div></div>`);
    if (hdvBusy) return; hdvBusy = true;
    const out = $(".hdvout", box), H = (A.store.get("twlab-hold", []) || []).filter(h => h && h.code && h.shares > 0);
    try {
      if (!H.length) { out.innerHTML = `<p class="sub">還沒有持股</p>`; return; }
      const yr = new Date(Date.now() + 8 * 3600e3 - 400 * 864e5).toISOString().slice(0, 10);
      const rows = await Promise.all(H.map(async h => {
        let per = 0; try { const a = (await dvGet(h.code)).data || []; per = a.filter(r => String(r.CashExDividendTradingDate || "") >= yr).reduce((t, r) => t + (Number(r.CashEarningsDistribution) || 0) + (Number(r.CashStatutorySurplus) || 0), 0); } catch (e) { per = null; }
        return { code: h.code, shares: h.shares, cost: h.cost, per, inc: per > 0 ? per * h.shares : 0 };
      }));
      const tot = rows.reduce((t, r) => t + r.inc, 0), cost = rows.filter(r => r.inc > 0).reduce((t, r) => t + (r.cost || 0), 0), mx = Math.max(1, ...rows.map(r => r.inc));
      $(".hdvn", box).textContent = "近一年現金股利";
      out.innerHTML = `<div class="hdvt"><div><span>預估年股息</span><b class="${tot ? "up" : ""}">${tot ? Math.round(tot).toLocaleString("zh-TW") + " 元" : "—"}</b></div><div><span>對成本殖利率</span><b>${tot && cost ? (tot / cost * 100).toFixed(2) + "%" : "—"}</b></div></div>
        <div class="hdvl">${rows.sort((a, b) => b.inc - a.inc).map(r => `<button type="button" class="instrow hdvrow" data-code="${A.esc(r.code)}"><span class="nm"><b>${A.esc(nm(r.code))}</b><em>${A.esc(r.code)}・${r.shares.toLocaleString("zh-TW")} 股</em></span><span class="mgbar"><i class="up" style="width:${r.inc > 0 ? Math.max(4, r.inc / mx * 100).toFixed(0) : 0}%"></i></span><span class="rr"><b>${r.per == null ? "讀不到" : r.inc > 0 ? Math.round(r.inc).toLocaleString("zh-TW") + " 元" : "無配息"}</b><i>${r.per > 0 ? "每股 " + r.per.toFixed(2) + " 元" : ""}</i></span></button>`).join("")}</div>`;
      A.rise($$(".hdvt > div, .hdvrow", out), 40); $$(".hdvrow .mgbar i", out).forEach(grow);
      if (!out.dataset.bound) { out.dataset.bound = "1"; out.addEventListener("click", e => { const r = e.target.closest(".instrow"); if (r) A.openStock(r.dataset.code); }); }
    } finally { hdvBusy = false; }
  }

  /* ---------------- tab switches ---------------- */
  function onTab(p) {
    if (!A) return;
    if (p === "dpChip") {
      A.instLoad(); A.ftLoad(); A.paintStreak(true); mgLoad();
      A.rise($$("#dpChip .nwgrid > .dcard"), 80);
    } else if (p === "dpInd") {
      A.rise($$("#dpInd .nwgrid > .dcard"), 80);
      requestAnimationFrame(() => paintInd(true)); rotLoad();
    } else if (p === "dpHold") {
      hdvLoad();
    } else if (p === "dpRev") {
      rvLoad();
      document.dispatchEvent(new Event("twdash:revopen"));
    }
  }


  /* ---------------- 閒置畫面: after 5 minutes with no input the page shows only the sidebar clock and the eight index cards, filling the screen. They are the real, live elements (same updates, red / green frames and trend lines), just re-laid out by a body class. Any input, even a mouse move, brings the page back; a tab switch (browser tab or page tab) is not idleness ---------------- */
  (function idle() {
    const IDLE = 30000; let last = Date.now(), on = false, shownAt = 0, px = -1, py = -1, prev = "";
    const api = () => window.TWDash && window.TWDash.api;
    /* the clock card and every index card glide between their normal place and their idle place */
    const parts = () => [$(".side"), ...$$(".ixgrid .ixcard")].filter(Boolean);
    const rects = () => new Map(parts().map(e => [e, e.getBoundingClientRect()]));
    function glide(before, fadeRest) {
      parts().forEach(e => {
        const o = before.get(e), n = e.getBoundingClientRect();
        if (o && o.width > 4 && o.height > 4 && n.width > 4 && n.height > 4) e.animate([{ transformOrigin: "0 0", transform: `translate(${o.left - n.left}px, ${o.top - n.top}px) scale(${o.width / n.width}, ${o.height / n.height})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 750, easing: "cubic-bezier(.16,1,.3,1)" });
        else if (n.width > 4) e.animate([{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 750, easing: "ease-out" });
      });
      if (fadeRest) { const ap = $(".app"); if (ap) ap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 750, easing: "ease-out" }); }
    }
    const relayout = () => requestAnimationFrame(() => { BC.w = 0; try { bsDraw(false); } catch (e) {} });
    function show() {
      const A = api(); if (on || document.hidden || !A || !$(".ixgrid")) return;
      on = true; shownAt = Date.now(); prev = A.tabNow ? A.tabNow() : "";
      if (prev !== "dpOverview") A.openTab("dpOverview");
      const before = rects(); document.body.classList.add("idle-on"); glide(before, false); relayout();
    }
    function hide() {
      if (!on) return; on = false; last = Date.now();
      const before = rects(); document.body.classList.remove("idle-on");
      const A = api(); if (A && prev && prev !== "dpOverview") A.openTab(prev);
      glide(before, true); relayout();
    }
    const act = e => {
      if (e && e.type === "pointermove") { if (e.clientX === px && e.clientY === py) return; px = e.clientX; py = e.clientY; }
      if (on) { if (Date.now() - shownAt > 600) hide(); return; }
      last = Date.now();
    };
    ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll", "click"].forEach(n => window.addEventListener(n, act, { capture: true, passive: true }));
    document.addEventListener("visibilitychange", () => { last = Date.now(); });
    document.addEventListener("twdash:tab", () => { if (!on) last = Date.now(); });
    setInterval(() => { if (!on && !document.hidden && Date.now() - last >= IDLE) show(); }, 5000);
    window.twIdle = { show, hide };
  })();

  if (window.TWDash && window.TWDash.api) init(); else document.addEventListener("twdash:ready", init, { once: true });
})();
