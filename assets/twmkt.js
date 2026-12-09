/* TWstock new menus:
     ETF           every ETF on TWSE / TPEx with its price, estimated NAV, premium / discount, size and today's change in units (TWSE's ETF NAV list)
     期權          TAIEX futures and the other futures contracts by month, TAIEX options: put/call ratio and open interest by strike, and a warrant search
     新股與可轉債   the public-offering lottery schedule and every convertible bond in issue with its conversion value and premium
   Each menu's sub-tab is in the address (#/dpDeriv/opt). Reads the dashboard through window.TWDash.api and the shared charts in TWPro. */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  let A = null, P = null;
  const ok = v => v != null && Number.isFinite(v);
  const n0 = v => (ok(v) ? Math.round(v).toLocaleString("en-US") : "—");
  const miss = (m, e) => `<p class="sub">${A.esc(m)}${e ? "（" + A.esc(A.whyOf(e)) + "）" : ""}</p>`;
  const todayYmd = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
  const rocYmd = s => { const m = String(s || "").match(/(\d{2,4})\D(\d{1,2})\D(\d{1,2})/); if (!m) return ""; const y = +m[1] < 1911 ? +m[1] + 1911 : +m[1]; return y + String(m[2]).padStart(2, "0") + String(m[3]).padStart(2, "0"); };
  const md = d => (d && d.length === 8 ? +d.slice(4, 6) + "/" + +d.slice(6) : "—");
  const ymdS = d => (d && d.length === 8 ? d.slice(0, 4) + "/" + d.slice(4, 6) + "/" + d.slice(6) : "—");
  /* a page with sub-tabs: segmented buttons, the open one kept in the address */
  function page(id, subs, def, paint) {
    const el = document.getElementById(id); if (!el) return null;
    const S = { k: def, el, paint };
    el.innerHTML = `<div class="hmseg mkseg" role="tablist" aria-label="分頁">${subs.map(([k, t]) => `<button type="button" role="tab" data-mk="${k}" aria-selected="${k === def}" aria-pressed="${k === def}">${t}</button>`).join("")}<i></i></div><div class="mkout"></div>`;
    const seg = $(".mkseg", el);
    const set = (k, animate) => { if (!subs.some(s => s[0] === k)) k = def; S.k = k; $$("[data-mk]", seg).forEach(b => { b.setAttribute("aria-selected", String(b.dataset.mk === k)); b.setAttribute("aria-pressed", String(b.dataset.mk === k)); }); if (A.segMark) A.segMark(seg); if (A.tabNow() === id) paint(k, $(".mkout", el), animate); else S.dirty = true; };
    seg.addEventListener("click", e => { const b = e.target.closest("[data-mk]"); if (b) { set(b.dataset.mk, true); A.navSync(); } });
    if (window.ResizeObserver) new ResizeObserver(() => A.segMark && A.segMark(seg)).observe(seg);
    A.subRoute(id, def, () => S.k, k => set(k, false));
    S.set = set; S.dirty = true;
    return S;
  }
  let PAGES = {};
  function onTab(id) { const S = PAGES[id]; if (S && S.dirty) { S.dirty = false; S.paint(S.k, $(".mkout", S.el), true); } }
  const put = (out, html, animate) => { out.innerHTML = html; if (animate) A.rise(Array.from(out.children), 50); };

  /* ================= ETF ================= */
  const EF = { q: "", sort: "size", dir: -1, kind: "all" };
  async function etfPaint(k, out, animate) {
    if (k === "one") { out.innerHTML = `<p class="sub">在清單點一檔 ETF，會打開它的個股頁（ETF 分頁有成分股、配息與規模）。</p>`; return; }
    put(out, miss("讀取中…"));
    let rows; try { rows = (await A.J(`${A.worker}/tw/etf`)).rows || []; } catch (e) { put(out, miss("ETF 清單讀不到", e)); return; }
    EF.rows = rows; etfList(out, animate);
  }
  function etfList(out, animate) {
    const kinds = [["all", "全部"], ["stock", "股票型"], ["bond", "債券型"], ["lev", "槓桿反向"], ["fut", "期貨商品"]];
    const kindOf = r => (/L$|R$/.test(r.c) ? "lev" : /B$/.test(r.c) ? "bond" : /U$/.test(r.c) ? "fut" : "stock");
    let rows = (EF.rows || []).map(r => Object.assign({ size: ok(r.units) && ok(r.nav) ? r.units * r.nav : null, kind: kindOf(r), live: A.DB.by.get(r.c) }, r));
    if (EF.kind !== "all") rows = rows.filter(r => r.kind === EF.kind);
    if (EF.q) { const q = EF.q.trim().toUpperCase(); rows = rows.filter(r => r.c.includes(q) || r.n.toUpperCase().includes(q) || (r.live && String(r.live.name).toUpperCase().includes(q))); }
    const key = { size: r => r.size, prem: r => r.prem, units: r => r.unitsChg, c: r => r.c, pct: r => (r.live ? r.live.pct : null) }[EF.sort];
    rows.sort((a, b) => { const x = key(a), y = key(b); if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * EF.dir; });
    const th = (k, t) => `<th scope="col"><button type="button" class="thb" data-esort="${k}" aria-sort="${EF.sort === k ? (EF.dir > 0 ? "ascending" : "descending") : "none"}">${t}${EF.sort === k ? (EF.dir > 0 ? " ▲" : " ▼") : ""}</button></th>`;
    const d0 = rows[0] || (EF.rows || [])[0];
    put(out, `<div class="dcard"><div class="aihead"><div><h3>ETF 一覽</h3></div><span class="sub">${d0 ? "證交所 " + A.esc(md(d0.d)) + " " + A.esc(d0.tm) : ""}</span></div>
      <div class="warctl"><div class="chips">${kinds.map(([k, t]) => `<button type="button" class="chip" data-ekind="${k}" aria-pressed="${EF.kind === k}">${t}</button>`).join("")}</div><label>搜尋 <input class="in" name="eq" type="search" value="${A.esc(EF.q)}" placeholder="代號或名稱" autocomplete="off"></label></div>
      ${rows.length ? `<div class="dtwrap"><table class="dtbl etf"><thead><tr>${th("c", "代號")}<th scope="col">名稱</th><th scope="col">市價</th>${th("pct", "漲跌")}<th scope="col">預估淨值</th>${th("prem", "折溢價")}${th("size", "規模（億）")}${th("units", "單位增減（張）")}</tr></thead><tbody>${rows.slice(0, 300).map(r => { const s = r.live, px = s && s.price > 0 ? s.price : r.px; return `<tr data-code="${A.esc(r.c)}" tabindex="0"><td>${A.esc(r.c)}</td><td class="l">${A.esc(s ? s.name : r.n)}</td><td>${ok(px) ? px.toFixed(2) : "—"}</td><td class="${s ? A.tone(s.pct) : ""}">${s && ok(s.pct) ? A.pct(s.pct) : "—"}</td><td>${ok(r.nav) ? r.nav.toFixed(2) : "—"}</td><td class="${A.tone(r.prem)}">${ok(r.prem) ? (r.prem > 0 ? "+" : "") + r.prem.toFixed(2) + "%" : "—"}</td><td>${ok(r.size) ? n0(r.size / 1e8) : "—"}</td><td class="${A.tone(r.unitsChg)}">${ok(r.unitsChg) ? (r.unitsChg > 0 ? "+" : "") + n0(r.unitsChg / 1000) : "—"}</td></tr>`; }).join("")}</tbody></table></div><p class="sub">${rows.length} 檔${rows.length > 300 ? "，只列前 300 檔" : ""}。折溢價＝(市價 − 預估淨值) ÷ 預估淨值；規模＝受益權單位 × 預估淨值。點一列看成分股、配息與規模變化。</p>` : miss("沒有符合的 ETF。")}</div>`, animate);
  }

  /* ================= 期權 ================= */
  const DV = { fut: "TX", om: 0, wc: "2330", st: { warCp: "all", warSort: "value", warQ: "", warDays: 0 } };
  const FUTS = [["TX", "臺股期貨"], ["MTX", "小型臺指"], ["TMF", "微型臺指"], ["TE", "電子期貨"], ["TF", "金融期貨"], ["XIF", "非金電期貨"], ["GTF", "櫃買期貨"], ["E4F", "臺灣永續期貨"]];
  async function derivPaint(k, out, animate) {
    put(out, miss("讀取中…"));
    if (k === "fut") {
      let j; try { j = await A.J(`${A.worker}/tw/taifex?k=fut&c=${DV.fut}`); } catch (e) { put(out, futCtl() + miss("期交所的期貨日報表讀不到", e), animate); return; }
      const rows = j.rows || [], day = rows[0] ? rows[0].d : "";
      const reg = rows.filter(r => r.sess === "一般" && !/\//.test(r.m)), aft = rows.filter(r => r.sess !== "一般"), byM = new Map(aft.map(r => [r.m, r]));
      put(out, futCtl() + `<div class="dcard"><div class="aihead"><div><h3>${A.esc((FUTS.find(f => f[0] === DV.fut) || [, DV.fut])[1])}・各月份</h3></div><span class="sub">期交所 ${A.esc(ymdS(day))} 日報表</span></div>
        ${reg.length ? `<div class="dtwrap"><table class="dtbl"><thead><tr><th>月份</th><th>開盤</th><th>最高</th><th>最低</th><th>收盤</th><th>漲跌</th><th>結算價</th><th>成交量</th><th>未平倉</th><th>盤後收盤</th></tr></thead><tbody>${reg.map(r => { const a = byM.get(r.m); return `<tr><td>${A.esc(r.m.length === 6 ? r.m.slice(0, 4) + "/" + r.m.slice(4) : r.m)}</td><td>${n0(r.o)}</td><td>${n0(r.h)}</td><td>${n0(r.l)}</td><td>${n0(r.last)}</td><td class="${A.tone(r.chg)}">${ok(r.chg) ? (r.chg > 0 ? "+" : "") + n0(r.chg) : "—"}</td><td>${n0(r.settle)}</td><td>${n0(r.vol)}</td><td>${n0(r.oi)}</td><td>${a ? n0(a.last) : "—"}</td></tr>`; }).join("")}</tbody></table></div>` : miss("這個契約今天沒有資料。")}
        <p class="sub">「盤後」是前一晚 15:00 到清晨 05:00 的夜盤。即時的臺指期報價在總覽頁。</p></div>`, animate);
      return;
    }
    if (k === "opt") {
      const [pcr, opt] = await Promise.allSettled([A.J(`${A.worker}/tw/taifex?k=pcr`), A.J(`${A.worker}/tw/taifex?k=opt`)]);
      const parts = [];
      if (pcr.status === "fulfilled" && (pcr.value.rows || []).length) {
        const r = pcr.value.rows.slice(-30), last = r[r.length - 1];
        parts.push(`<div class="dcard"><div class="aihead"><div><h3>買賣權比（Put/Call Ratio）</h3></div><span class="sub">期交所 ${A.esc(ymdS(last.d))}</span></div><div class="hdtiles"><div><span>未平倉 P/C</span><b>${ok(last.or) ? last.or.toFixed(2) + "%" : "—"}</b></div><div><span>成交量 P/C</span><b>${ok(last.vr) ? last.vr.toFixed(2) + "%" : "—"}</b></div><div><span>賣權未平倉</span><b>${n0(last.po)}</b></div><div><span>買權未平倉</span><b>${n0(last.co)}</b></div></div>
          ${P.mini(r.map(x => md(x.d)), [{ n: "未平倉 P/C", v: r.map(x => x.or), c: 1, unit: "%" }, { n: "成交量 P/C", v: r.map(x => x.vr), c: 2, unit: "%", dash: 1 }], { title: "近 30 個交易日" })}
          <p class="sub">P/C 比＝賣權 ÷ 買權。未平倉 P/C 高於 100% 表示賣權部位較多；它是市場部位的描述，不是買賣訊號。</p></div>`);
      } else parts.push(`<div class="dcard">${miss("買賣權比讀不到", pcr.reason)}</div>`);
      if (opt.status === "fulfilled" && (opt.value.months || []).length) {
        const M = opt.value.months, m = M[Math.min(DV.om, M.length - 1)], ks = m.strikes.filter(x => x.c + x.p > 0);
        const t00 = A.IDX && A.IDX[0] && A.IDX[0].z > 0 ? A.IDX[0].z : null;
        const near = ks.filter(x => !ok(t00) || Math.abs(x.s - t00) / t00 < 0.12);
        /* pressure and support are read near the money: far out-of-the-money strikes hold lottery-ticket positions */
        const maxC = near.reduce((a, x) => (x.c > a.c ? x : a), { c: -1 }), maxP = near.reduce((a, x) => (x.p > a.p ? x : a), { p: -1 }), mx = Math.max(1, ...near.map(x => Math.max(x.c, x.p)));
        parts.push(`<div class="dcard"><div class="aihead"><div><h3>臺指選擇權未平倉分布</h3></div><span class="sub">期交所 ${A.esc(ymdS(opt.value.d))}</span></div>
          <div class="chips">${M.slice(0, 6).map((x, i) => `<button type="button" class="chip" data-om="${i}" aria-pressed="${i === Math.min(DV.om, M.length - 1)}">${A.esc(x.m.length === 6 ? x.m.slice(0, 4) + "/" + x.m.slice(4) : x.m)}</button>`).join("")}</div>
          <div class="hdtiles"><div><span>買權最大未平倉（壓力）</span><b class="up">${maxC.s ? n0(maxC.s) : "—"}</b><i>${n0(maxC.c)} 口</i></div><div><span>賣權最大未平倉（支撐）</span><b class="down">${maxP.s ? n0(maxP.s) : "—"}</b><i>${n0(maxP.p)} 口</i></div>${ok(t00) ? `<div><span>加權指數</span><b>${n0(t00)}</b></div>` : ""}</div>
          <div class="oit" role="table" aria-label="各履約價未平倉"><div class="oirow oih" role="row"><span role="columnheader">買權未平倉</span><span role="columnheader">履約價</span><span role="columnheader">賣權未平倉</span></div>${near.slice().reverse().map(x => `<div class="oirow${x === maxC ? " mc" : ""}${x === maxP ? " mp" : ""}${ok(t00) && Math.abs(x.s - t00) < 100 ? " atm" : ""}" role="row"><span class="oic" role="cell"><i style="width:${(x.c / mx * 100).toFixed(1)}%"></i><b>${n0(x.c)}</b></span><span class="ois" role="cell">${n0(x.s)}</span><span class="oip" role="cell"><i style="width:${(x.p / mx * 100).toFixed(1)}%"></i><b>${n0(x.p)}</b></span></div>`).join("")}</div>
          <p class="sub">只列出加權指數上下 12% 的履約價。最大未平倉的履約價常被當成壓力與支撐的參考。</p></div>`);
      } else parts.push(`<div class="dcard">${miss("選擇權未平倉讀不到", opt.reason)}</div>`);
      put(out, parts.join(""), animate);
      const atm = $(".oit .atm", out); if (atm) { const box = atm.parentElement; box.scrollTop = Math.max(0, atm.offsetTop - box.clientHeight / 2); }
      /* every bar grows from the strike price outwards, all together, and a row that scrolls into view draws its own bars */
      const oit = $(".oit", out); if (oit) {
        const grow = r => $$(".oic i, .oip i", r).forEach(i => i.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 750, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" }));
        const rows = $$(".oirow:not(.oih)", oit); rows.forEach(r => $$(".oic i", r).forEach(i => { i.style.transformOrigin = "right"; })); rows.forEach(r => $$(".oip i", r).forEach(i => { i.style.transformOrigin = "left"; }));
        /* each row is its own unit: it draws when it comes into view, and again every time it is scrolled back into view (leaving for under 0.1 s does not count as leaving) */
        if (window.IntersectionObserver) { const left = new WeakMap(), io = new IntersectionObserver(es => es.forEach(e => { const r = e.target; if (!e.isIntersecting) { left.set(r, performance.now()); return; } const t = left.get(r); if (t == null || performance.now() - t >= 100) grow(r); }), { root: oit }); rows.forEach(r => io.observe(r)); }
        else rows.forEach(grow);
      }
      return;
    }
    if (k === "war") {
      const c = DV.wc, s = A.DB.by.get(c);
      let D = null, err = null; try { D = await P.raw("w/" + c + ".json"); } catch (e) { err = e; }
      put(out, `<div class="dcard"><div class="aihead"><div><h3>權證搜尋</h3></div><span class="sub">證交所・櫃買中心權證資料</span></div>
        <form class="warpick lform"><label>標的股票 <input class="in" name="wc" list="twstocks" value="${A.esc(s ? c + " " + s.name : c)}" autocomplete="off" placeholder="代號或名稱"></label><button type="submit" class="aigo">查詢</button></form>
        <div class="warout">${err ? miss("權證資料讀不到", err) : !D ? miss(await P.noneWhy((s ? s.name : c) + " 沒有權證。")) : P.warHTML(D, c, DV.st)}</div></div>`, animate);
      return;
    }
  }
  const futCtl = () => `<div class="chips">${FUTS.map(([k, t]) => `<button type="button" class="chip" data-fut="${k}" aria-pressed="${DV.fut === k}">${t}</button>`).join("")}</div>`;

  /* ================= 新股與可轉債 ================= */
  async function newPaint(k, out, animate) {
    put(out, miss("讀取中…"));
    if (k === "ipo") {
      let j; try { j = await A.J(`${A.worker}/tw/ipo`); } catch (e) { put(out, miss("公開申購公告讀不到", e), animate); return; }
      const F = j.fields || [], f = t => F.findIndex(x => String(x).trim().includes(t)), iD = f("抽籤日期"), iN = f("證券名稱"), iC = f("證券代號"), iM = f("發行市場"), iS = f("申購開始日"), iE = f("申購結束日"), iQ = f("承銷股數"), iP = f("承銷價"), iAP = f("實際承銷價"), iL = f("撥券日期"), iB = f("主辦券商"), iSh = f("申購股數"), iR = f("中籤率"), iX = f("取消");
      const today = todayYmd();
      const rows = (j.rows || []).map(r => { const code = String(r[iC] || "").trim(), px = parseFloat(String(r[iAP] || r[iP] || "").replace(/,/g, "")), s = A.DB.by.get(code), mkt = s && s.price > 0 ? s.price : null, sh = parseFloat(String(r[iSh] || "").replace(/,/g, "")) || 1000;
        return { draw: rocYmd(r[iD]), name: String(r[iN] || "").trim(), code, mk: String(r[iM] || "").trim(), s: rocYmd(r[iS]), e: rocYmd(r[iE]), q: r[iQ], px, list: rocYmd(r[iL]), broker: String(r[iB] || "").trim(), sh, rate: String(r[iR] || "").trim(), cancel: String(r[iX] || "").trim(), mkt, gain: ok(mkt) && px > 0 ? (mkt - px) * sh : null, gainPct: ok(mkt) && px > 0 ? (mkt / px - 1) * 100 : null };
      }).filter(r => !/公債/.test(r.mk)).sort((a, b) => (a.draw < b.draw ? 1 : -1));
      const open = rows.filter(r => r.e >= today && !r.cancel), past = rows.filter(r => !(r.e >= today && !r.cancel)).slice(0, 40);
      const head = ["抽籤日", "名稱", "市場", "申購期間", "承銷價", "市價", "每張價差", "報酬", "撥券日", "中籤率"];
      const tr = r => `<tr${r.code && A.DB.by.get(r.code) ? ` data-code="${A.esc(r.code)}" tabindex="0"` : ""}><td>${A.esc(md(r.draw))}</td><td class="l"><b>${A.esc(r.name)}</b> ${A.esc(r.code)}</td><td>${A.esc(r.mk)}</td><td>${A.esc(md(r.s))}–${A.esc(md(r.e))}</td><td>${ok(r.px) ? r.px.toFixed(2) : "—"}</td><td>${ok(r.mkt) ? r.mkt.toFixed(2) : "—"}</td><td class="${A.tone(r.gain)}">${ok(r.gain) ? (r.gain > 0 ? "+" : "") + n0(r.gain) : "—"}</td><td class="${A.tone(r.gainPct)}">${ok(r.gainPct) ? A.pct(r.gainPct) : "—"}</td><td>${A.esc(md(r.list))}</td><td>${r.cancel ? "取消" : r.draw >= today || !parseFloat(r.rate) ? "—" : A.esc(r.rate) + "%"}</td></tr>`;
      put(out, `<div class="dcard"><div class="aihead"><div><h3>申購中與即將開始</h3></div><span class="sub">證交所公開申購公告</span></div>${open.length ? P.table(head, open.map(tr), "ipo") : `<p class="sub">今天沒有可以申購的新股。</p>`}
        <p class="sub">每張價差＝(市價 − 承銷價) × 申購股數，市價是目前的成交價（興櫃股票是興櫃價），上市（櫃）後的價格可能不同。抽籤手續費 20 元、中籤後另有 50 元郵寄或處理費用，依券商規定。</p></div>
        <div class="dcard"><div class="aihead"><div><h3>近期抽籤</h3></div></div>${past.length ? P.table(head, past.map(tr), "ipo") : miss("沒有資料。")}</div>`, animate);
      return;
    }
    if (k === "cb") {
      let rows; try { rows = (await A.J(`${A.worker}/tw/cb`)).rows || []; } catch (e) { put(out, miss("可轉債資料讀不到", e), animate); return; }
      const today = todayYmd(); rows = rows.filter(r => !r.mat || r.mat >= today);
      CB.rows = rows; await cbQuotes(rows); cbList(out, animate);
      return;
    }
  }
  const CB = { rows: [], q: "", sort: "prem", dir: 1, px: new Map(), lim: 100 };
  /* CB prices: the TWSE quote list carries convertible bonds too (5-digit codes), 80 a request */
  async function cbQuotes(rows) {
    const want = rows.map(r => r.c).filter(c => !CB.px.has(c));
    for (let i = 0; i < want.length && i < 480; i += 80) {
      try { const j = await A.J(`${A.worker}/tw/rt?c=${want.slice(i, i + 80).join(",")}`); (j.q || []).forEach(x => { if (x.z > 0) CB.px.set(x.c, { z: x.z, y: x.y }); }); } catch (e) { break; }
    }
  }
  function cbList(out, animate) {
    let rows = CB.rows.map(r => { const s = A.DB.by.get(r.co), S = s && s.price > 0 ? s.price : null, q = CB.px.get(r.c), cv = S && r.conv ? 100 * S / r.conv : null, px = q ? q.z : null; return Object.assign({ S, cv, px, prem: ok(px) && ok(cv) && cv > 0 ? (px / cv - 1) * 100 : null, chg: q && q.y ? (q.z / q.y - 1) * 100 : null, sname: s ? s.name : r.con }, r); });
    if (CB.q) { const q = CB.q.trim(); rows = rows.filter(r => r.c.includes(q) || r.n.includes(q) || r.co.includes(q) || String(r.sname).includes(q)); }
    const key = { prem: r => r.prem, px: r => r.px, mat: r => r.mat, out: r => r.out, cv: r => r.cv }[CB.sort];
    rows.sort((a, b) => { const x = key(a), y = key(b); if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * CB.dir; });
    const th = (k, t) => `<th scope="col"><button type="button" class="thb" data-cbsort="${k}" aria-sort="${CB.sort === k ? (CB.dir > 0 ? "ascending" : "descending") : "none"}">${t}${CB.sort === k ? (CB.dir > 0 ? " ▲" : " ▼") : ""}</button></th>`;
    put(out, `<div class="dcard"><div class="aihead"><div><h3>可轉換公司債</h3></div><span class="sub">櫃買中心發行資料・證交所行情</span></div>
      <div class="warctl"><label>搜尋 <input class="in" name="cbq" type="search" value="${A.esc(CB.q)}" placeholder="債券或公司" autocomplete="off"></label></div>
      ${rows.length ? `<div class="dtwrap"><table class="dtbl cb"><thead><tr><th>代號</th><th>名稱</th><th>標的</th>${th("px", "CB 價格")}<th>轉換價</th><th>標的股價</th>${th("cv", "轉換價值")}${th("prem", "溢價率")}${th("mat", "到期日")}<th>賣回日</th>${th("out", "餘額（億）")}</tr></thead><tbody>${rows.slice(0, CB.lim).map(r => `<tr${A.DB.by.get(r.co) ? ` data-code="${A.esc(r.co)}" tabindex="0"` : ""}><td>${A.esc(r.c)}</td><td class="l">${A.esc(r.n)}</td><td class="l">${A.esc(r.sname)} ${A.esc(r.co)}</td><td class="${A.tone(r.chg)}">${ok(r.px) ? r.px.toFixed(2) : "—"}</td><td>${ok(r.conv) ? r.conv.toFixed(2) : "—"}</td><td>${ok(r.S) ? r.S.toFixed(2) : "—"}</td><td>${ok(r.cv) ? r.cv.toFixed(2) : "—"}</td><td class="${r.prem != null && r.prem < 0 ? "up" : ""}">${ok(r.prem) ? r.prem.toFixed(2) + "%" : "—"}</td><td>${A.esc(ymdS(r.mat))}</td><td>${r.put ? A.esc(ymdS(r.put)) + (ok(r.putPx) ? "（" + r.putPx.toFixed(1) + "）" : "") : "—"}</td><td>${ok(r.out) ? (r.out / 1e8).toFixed(2) : "—"}</td></tr>`).join("")}</tbody></table></div>
      ${rows.length > CB.lim ? `<button type="button" class="btn sm" data-cbmore>再列 100 檔（共 ${rows.length} 檔）</button>` : ""}
      <p class="sub">${rows.length} 檔。轉換價值＝100 × 標的股價 ÷ 轉換價；溢價率＝CB 價格 ÷ 轉換價值 − 1，負的（折價）代表轉換成股票比直接賣 CB 划算。轉換價用發行時的價格，之後若因配息、增資調整，實際轉換價會不同。沒有成交的 CB 沒有價格。</p>` : miss("沒有符合的可轉債。")}</div>`, animate);
  }

  /* ---------------- clicks and inputs ---------------- */
  let qT = 0;
  function bind() {
    const eEl = document.getElementById("dpEtf"), dEl = document.getElementById("dpDeriv"), nEl = document.getElementById("dpNew");
    const rowOpen = e => { const r = e.target.closest("tr[data-code]"); if (r) { A.openStock(r.dataset.code, r); return true; } return false; };
    const rowKey = e => { if (e.key === "Enter" && e.target.matches("tr[data-code]")) { e.preventDefault(); A.openStock(e.target.dataset.code, e.target); } };
    if (eEl) {
      eEl.addEventListener("click", e => { const s = e.target.closest("[data-esort]"); if (s) { if (EF.sort === s.dataset.esort) EF.dir = -EF.dir; else { EF.sort = s.dataset.esort; EF.dir = s.dataset.esort === "c" ? 1 : -1; } etfList($(".mkout", eEl)); return; } const kk = e.target.closest("[data-ekind]"); if (kk) { EF.kind = kk.dataset.ekind; etfList($(".mkout", eEl)); return; } rowOpen(e); });
      eEl.addEventListener("keydown", rowKey);
      eEl.addEventListener("input", e => { if (e.target.name !== "eq") return; EF.q = e.target.value; clearTimeout(qT); qT = setTimeout(() => { const pos = e.target.selectionStart; etfList($(".mkout", eEl)); const n = $('[name="eq"]', eEl); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) {} } }, 200); });
    }
    if (dEl) {
      dEl.addEventListener("click", e => {
        const f = e.target.closest("[data-fut]"); if (f) { DV.fut = f.dataset.fut; derivPaint("fut", $(".mkout", dEl), false); return; }
        const o = e.target.closest("[data-om]"); if (o) { DV.om = +o.dataset.om; derivPaint("opt", $(".mkout", dEl), false); return; }
        const w = e.target.closest("[data-wcp]"); if (w) { DV.st.warCp = w.dataset.wcp; derivPaint("war", $(".mkout", dEl), false); return; }
      });
      dEl.addEventListener("change", e => { if (e.target.name === "wsort") { DV.st.warSort = e.target.value; derivPaint("war", $(".mkout", dEl), false); } if (e.target.name === "wdays") { DV.st.warDays = +e.target.value || 0; derivPaint("war", $(".mkout", dEl), false); } });
      dEl.addEventListener("input", e => { if (e.target.name !== "wq") return; DV.st.warQ = e.target.value; clearTimeout(qT); qT = setTimeout(() => { derivPaint("war", $(".mkout", dEl), false).then(() => { const n = $('[name="wq"]', dEl); if (n) { n.focus(); const L = n.value.length; try { n.setSelectionRange(L, L); } catch (er) {} } }); }, 300); });
      dEl.addEventListener("submit", e => { if (!e.target.closest(".warpick")) return; e.preventDefault(); const v = String(e.target.elements.wc.value || "").trim(), m = v.match(/^[0-9A-Z]{4,6}/), byName = !m && A.DB.list.find(s => s.name === v); const c = m ? m[0] : byName ? byName.code : ""; if (!c) return; DV.wc = c; derivPaint("war", $(".mkout", dEl), false); });
    }
    if (nEl) {
      nEl.addEventListener("click", e => { if (e.target.closest("[data-cbmore]")) { CB.lim += 100; cbList($(".mkout", nEl)); return; } const s = e.target.closest("[data-cbsort]"); if (s) { if (CB.sort === s.dataset.cbsort) CB.dir = -CB.dir; else { CB.sort = s.dataset.cbsort; CB.dir = s.dataset.cbsort === "out" ? -1 : 1; } cbList($(".mkout", nEl)); return; } rowOpen(e); });
      nEl.addEventListener("keydown", rowKey);
      nEl.addEventListener("input", e => { if (e.target.name !== "cbq") return; CB.q = e.target.value; clearTimeout(qT); qT = setTimeout(() => { const pos = e.target.selectionStart; cbList($(".mkout", nEl)); const n = $('[name="cbq"]', nEl); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) {} } }, 200); });
    }
  }

  function init() {
    if (A) return; A = window.TWDash && window.TWDash.api; P = window.TWPro; if (!A || !P) return;
    PAGES = {
      dpEtf: page("dpEtf", [["list", "ETF 一覽"]], "list", etfPaint),
      dpDeriv: page("dpDeriv", [["fut", "期貨"], ["opt", "選擇權"], ["war", "權證搜尋"]], "fut", derivPaint),
      dpNew: page("dpNew", [["ipo", "新股申購"], ["cb", "可轉債"]], "ipo", newPaint),
    };
    Object.keys(PAGES).forEach(k => { if (!PAGES[k]) delete PAGES[k]; });
    bind();
    document.addEventListener("twdash:tab", e => onTab(e.detail));
    document.addEventListener("twdash:list", () => { const t = A.tabNow(); if (PAGES[t]) { PAGES[t].dirty = true; onTab(t); } });
    onTab(A.tabNow());
  }
  if (window.TWDash && window.TWPro) init(); else document.addEventListener("twdash:ready", () => setTimeout(init, 0), { once: true });
})();
