  /* ================= sidebar extras: price alerts, holdings and P&L, market calendar, recently viewed ================= */
  function sidePlus() {
    const side = $(".side"), nav = side && $("nav", side); if (!side || !nav || $(".sb-tools", side)) { if (!side) setTimeout(sidePlus, 600); return; }
    const store = A.store, fmt = A.fmt, esc = A.esc, DB = A.DB;
    const IC = {
      alert: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
      hold: '<rect x="3.5" y="7" width="17" height="12" rx="2.5"/><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7M3.5 12.5h17"/>',
      cal: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'
    };
    const PID = { alert: "dpAlert", hold: "dpHold", cal: "dpCal" }, tools = nav;
    $$("nav button", side).forEach(bt => { if (/^(dpAlert|dpHold)$/.test(bt.dataset.p)) bt.insertAdjacentHTML("beforeend", '<em class="sbn" hidden></em>'); });
    const rec = document.createElement("div"); rec.className = "sb-recent"; TWDom.html(rec, '<div class="sb-h">最近瀏覽</div><div class="sb-rlist"></div>'); nav.after(rec);
    const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "flat"), num = v => (Number.isFinite(v) ? v : NaN), sgn = (v, d = 0) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
    const px = c => { const x = DB.by.get(c); return x ? num(x.price) : NaN; };
    const nm = c => { const x = DB.by.get(c); return x ? x.name : c; };

    /* ----- recently viewed ----- */
    const RK = "tw-recent";
    const noteHash = () => { const m = location.hash.match(/#stock\/([0-9A-Za-z]+)/); if (!m) return; const c = m[1].toUpperCase(), L = (store.get(RK, []) || []).filter(x => x !== c); L.unshift(c); store.set(RK, L.slice(0, 8)); paintRecent(); };
    function paintRecent() {
      const L = (store.get(RK, []) || []).filter(c => DB.by.get(c)).slice(0, 6), box = $(".sb-rlist", rec); TWDom.hide(rec, !L.length);
      const html = L.map(c => { const x = DB.by.get(c), t = tone(x.pct); return `<button type="button" class="sb-row" data-code="${esc(c)}"><b>${esc(x.name)}</b><span class="p ${t}">${fmt(x.price, x.price < 50 ? 2 : x.price < 1000 ? 1 : 0)}</span><span>${esc(c)}</span><span class="p ${t}">${(x.pct > 0 ? "+" : "") + (x.pct || 0).toFixed(2)}%</span></button>`; }).join("");
      if (box.dataset.h !== html) { box.dataset.h = html; TWDom.html(box, html); }
    }
    window.addEventListener("hashchange", noteHash); noteHash();
    /* pushState / replaceState never fire hashchange, so hook them: opening a stock counts as a view at once */
    ["pushState", "replaceState"].forEach(f => { const o = history[f]; history[f] = function () { const r = o.apply(this, arguments); try { noteHash(); } catch (e) {} return r; }; });
    addEventListener("popstate", noteHash);

    /* ----- pages (each is a tab like 總覽 / 分析 / 股票) ----- */
    let cur = null;
    const isOn = k => A.tabNow && A.tabNow() === PID[k];
    function page(k, title, body) {
      const el = document.getElementById(PID[k]); if (!el) return null;
      if (!$(".sbpage", el)) TWDom.html(el, `<div class="dcard sbpage"><div class="sbmb"></div></div>`);
      const b = $(".sbmb", el); TWDom.html(b, body); el.dataset.k = k; cur = el; return el;
    }

    /* ----- price alerts ----- */
    const AK = "tw-palerts", alerts = () => store.get(AK, []) || [];
    function badge() {
      const act = 0, b = null;
      const H = store.get("twlab-hold", []) || [], hb = $('nav [data-p="dpHold"] .sbn', side);
      let net = 0, n = 0; H.forEach(h => { const p = px(h.code); if (Number.isFinite(p) && h.shares > 0) { const v = p * h.shares, c = sell(h.code, v, h.shares); net += v - c.fee - c.tax - h.cost; n++; } });
      TWDom.hide(hb, !n); hb.textContent = sgn(net); hb.className = "sbn " + tone(net);
    }
    function ping(a, now) {
      let host = $(".toasts"); if (!host) { host = document.createElement("div"); host.className = "toasts"; host.setAttribute("aria-live", "polite"); document.body.appendChild(host); }
      const el = document.createElement("div"); el.className = "toast " + (a.op === "above" ? "up" : "down");
      TWDom.html(el, `<span class="tt-badge">價格提醒</span><button type="button" class="tt-body"><b>${esc(nm(a.code))} <i>${esc(a.code)}</i></b><span>現價 ${fmt(now, now < 50 ? 2 : 1)}，已${a.op === "above" ? "漲到" : "跌到"} ${fmt(a.px, a.px < 50 ? 2 : 1)}</span></button>`);
      el.addEventListener("click", () => { A.openStock(a.code); TWDom.remove(el); }); host.prepend(el); setTimeout(() => TWDom.remove(el), 15000);
      try { if (window.Notification && Notification.permission === "granted") new Notification("價格提醒 " + nm(a.code), { body: `現價 ${now}，已${a.op === "above" ? "漲到" : "跌到"} ${a.px}` }); } catch (e) {}
    }
    function checkAlerts() {
      const L = alerts(); let ch = false;
      L.forEach(a => { if (!a.on) return; const p = px(a.code); if (!Number.isFinite(p)) return; if ((a.op === "above" && p >= a.px) || (a.op === "below" && p <= a.px)) { a.on = false; a.at = Date.now(); a.hit = p; ch = true; ping(a, p); } });
      if (ch) { store.set(AK, L); if (isOn("alert")) alertView(); }
      badge();
    }
    function alertView() {
      const L = alerts(), body = `<h3 class="sbtitle">價格提醒</h3>
        <form class="sbf" data-f="alert"><input name="code" placeholder="代號，例如 2330" inputmode="text" autocomplete="off" aria-label="股票代號"><select name="op" aria-label="條件"><option value="above">漲到</option><option value="below">跌到</option></select><input name="px" type="number" step="any" min="0" placeholder="價格" aria-label="價格"><button type="submit" class="btn">新增</button></form>
        <p class="sub sbhint"></p>
        <div class="sbl">${L.length ? L.map((a, i) => `<div class="sbr${a.on ? "" : " done"}"><button type="button" class="sbl-go" data-go="${esc(a.code)}"><b>${esc(nm(a.code))}</b><span>${esc(a.code)}</span></button><span>${a.op === "above" ? "漲到" : "跌到"} <b>${fmt(a.px, a.px < 50 ? 2 : 1)}</b></span><span class="sbs">${a.on ? `監控中（現價 ${Number.isFinite(px(a.code)) ? fmt(px(a.code), px(a.code) < 50 ? 2 : 1) : "—"}）` : "已觸發 " + new Date(a.at).toLocaleString("zh-TW", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span><button type="button" class="sbdel" data-del="${i}" aria-label="刪除">×</button></div>`).join("") : '<p class="sub">還沒有提醒。輸入代號、條件和價格就會開始監控，頁面開著時到價會跳通知。</p>'}</div>`;
      return page("alert", "價格提醒", body);
    }

    /* ----- holdings and P&L ----- */
    const HK = "twlab-hold";
    /* selling now: broker fee (0.1425% x your discount, at least NT$20) and securities transaction tax (0.3% stocks, 0.1% ETFs) come off the profit */
    const sell = (code, mv, shares) => { const fee = Math.max(shares % 1000 ? 1 : 20, Math.round(mv * 0.001425)), tax = Math.round(mv * (/^00/.test(code) ? 0.001 : 0.003)); return { fee, tax }; };
    const dayNet = (code, p, chg, shares) => { if (!Number.isFinite(p) || !Number.isFinite(chg)) return NaN; const a = sell(code, p * shares, shares), b = sell(code, (p - chg) * shares, shares); return chg * shares - (a.fee + a.tax - b.fee - b.tax); };
    function holdBody() {
      const H = store.get(HK, []) || [];
      const rows = H.map(h => { const p = px(h.code), mv = Number.isFinite(p) ? p * h.shares : NaN, c = Number.isFinite(mv) ? sell(h.code, mv, h.shares) : { fee: 0, tax: 0 }, pl = mv - c.fee - c.tax - h.cost; return { h, p, mv, pl, c, rt: pl / h.cost * 100, day: dayNet(h.code, p, (DB.by.get(h.code) || {}).chg, h.shares) }; });
      const tot = rows.reduce((a, r) => { a.cost += r.h.cost; if (Number.isFinite(r.mv)) { a.mv += r.mv; a.fees += r.c.fee + r.c.tax; } if (Number.isFinite(r.day)) a.day += r.day; return a; }, { cost: 0, mv: 0, day: 0, fees: 0 });
      const net = tot.mv - tot.fees - tot.cost;
      return `<h3 class="sbtitle">持股與損益</h3>${rows.length ? `<div class="sbsum"><div><span>總市值</span><b data-s="mv">${Number.isFinite(tot.mv) && tot.mv ? Math.round(tot.mv).toLocaleString("en-US") : "—"}</b></div><div><span>預估損益</span><b data-s="pl" class="${tone(net)}">${rows.length ? sgn(net) : "—"}</b></div><div><span>報酬率</span><b data-s="rt" class="${tone(net)}">${tot.cost ? sgn(net / tot.cost * 100, 2) + "%" : "—"}</b></div><div><span>今日損益</span><b data-s="day" class="${tone(tot.day)}">${rows.length ? sgn(tot.day) : "—"}</b></div></div>` : ""}
        ${rows.length ? `<div class="sbtw"><table class="sbt"><thead><tr><th>股票</th><th>股數</th><th>均價</th><th>現價</th><th>市值</th><th>損益</th><th>報酬</th><th></th></tr></thead><tbody>${rows.map(r => `<tr data-c="${esc(r.h.code)}"><td><button type="button" class="sbl-go" data-go="${esc(r.h.code)}"><b>${esc(nm(r.h.code))}</b><span>${esc(r.h.code)}</span></button></td><td>${r.h.shares.toLocaleString("en-US")}</td><td>${(r.h.cost / r.h.shares).toFixed(2)}</td><td data-k="p" class="${tone((DB.by.get(r.h.code) || {}).chg)}">${Number.isFinite(r.p) ? fmt(r.p, r.p < 50 ? 2 : 1) : "—"}</td><td data-k="mv">${Number.isFinite(r.mv) ? Math.round(r.mv).toLocaleString("en-US") : "—"}</td><td data-k="pl" class="${tone(r.pl)}">${Number.isFinite(r.pl) ? sgn(Math.round(r.pl)) : "—"}</td><td data-k="rt" class="${tone(r.pl)}">${Number.isFinite(r.rt) ? sgn(r.rt, 2) + "%" : "—"}</td><td><button type="button" class="sbdel" data-hdel="${esc(r.h.code)}" aria-label="刪除">×</button></td></tr>`).join("")}</tbody></table></div>` : '<p class="sub">還沒有持股。在下面輸入代號、股數和總成本。</p>'}
        <form class="sbf" data-f="hold"><label class="flab"><span>代號</span><input name="code" placeholder="例如 2330" autocomplete="off"></label><label class="flab"><span>股數</span><input name="shares" type="number" inputmode="numeric" min="1" step="1" placeholder="例如 1000" autocomplete="off"></label><label class="flab"><span>總成本（元）</span><input name="cost" type="number" inputmode="decimal" min="1" step="any" placeholder="含買進手續費" autocomplete="off"></label><button type="submit" class="btn">新增／更新</button></form><p class="sub sbhint">損益是「現在全部賣出」的估算，已扣賣出手續費和證交稅。總成本請填含買進手續費的實際金額。股數以「股」計（1 張 = 1,000 股）。同一代號再輸入會覆蓋。</p>`;
    }
    function holdView() { return page("hold", "持股與損益", holdBody()); }
    function holdLive() {
      if (!isOn("hold")) return; const H = store.get(HK, []) || []; let mv = 0, cost = 0, day = 0, fees = 0;
      H.forEach(h => { const x = DB.by.get(h.code), p = px(h.code), tr = $(`tr[data-c="${h.code}"]`, cur); cost += h.cost; if (!Number.isFinite(p)) return; const v = p * h.shares, c = sell(h.code, v, h.shares), pl = v - c.fee - c.tax - h.cost; mv += v; fees += c.fee + c.tax; day += dayNet(h.code, p, x.chg || 0, h.shares) || 0;
        if (tr) { const set = (k, t, c) => { const td = $(`[data-k=${k}]`, tr); if (td && td.textContent !== t) { td.textContent = t; if (c) td.className = c; } }; set("p", fmt(p, p < 50 ? 2 : 1), tone(x.chg)); set("mv", Math.round(v).toLocaleString("en-US")); set("pl", sgn(Math.round(pl)), tone(pl)); set("rt", sgn(pl / h.cost * 100, 2) + "%", tone(pl)); } });
      const S = (k, t, c) => { const b = $(`[data-s=${k}]`, cur); if (b && b.textContent !== t) { b.textContent = t; if (c) b.className = c; } };
      S("mv", Math.round(mv).toLocaleString("en-US")); const nt = mv - fees - cost; S("pl", sgn(nt), tone(nt)); S("rt", cost ? sgn(nt / cost * 100, 2) + "%" : "—", tone(nt)); S("day", sgn(day), tone(day));
    }

    /* ----- market calendar ----- */
    let CY = new Date().getFullYear(), CM = new Date().getMonth(), CSEL = "", HOL = null, CMODE = "list", CMINE = true, AGM = null, CONF = null;
    const ymd = (y, m, d) => y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    async function holidays(y) {
      if (HOL && HOL.y === y) return HOL.m; const m = {};
      try { const j = await A.J(`https://www.twse.com.tw/rwd/zh/holidaySchedule/holidaySchedule?response=json&queryYear=${y}`);
        (j.data || []).forEach(r => { const c = String(r[0]); let d = ""; const a = c.match(/(\d{4})-(\d{2})-(\d{2})/), b = c.match(/(\d{2,3})年(\d{1,2})月(\d{1,2})日/); if (a) d = c.slice(0, 10); else if (b) d = ymd(+b[1] + 1911, +b[2] - 1, +b[3]); if (d && !/開始交易|最後交易/.test(String(r[1] || ""))) m[d] = String(r[1] || "休市").replace(/<[^>]*>/g, "").slice(0, 12); }); } catch (e) {}
      HOL = { y, m }; return m;
    }
    /* shareholder meetings (TWSE open data t187ap38_L, fall back on t187ap41_L) */
    async function agmLoad() {
      if (AGM) return AGM;
      const num = v => { const n = parseFloat(String(v || "").replace(/,/g, "")); return Number.isFinite(n) ? n : 0; };
      let rows = [];
      try { const a = await openJ("opendata/t187ap38_L");
        rows = (Array.isArray(a) ? a : []).map(x => ({ code: String(x["公司代號"] || "").trim(), name: String(x["公司名稱"] || "").trim(), d: dvDate(x["股東常(臨時)會日期-日期"]), kind: String(x["股東常(臨時)會日期-常或臨時"] || "").trim(), cash: num(x["預擬配發現金(股利)(元/股)-盈餘"]) + num(x["預擬配發現金(股利)(元/股)-法定盈餘公積、資本公積"]), stop1: dvDate(x["停止過戶起訖日期-起"]), stop2: dvDate(x["停止過戶起訖日期-訖"]) })); } catch (e) {}
      if (!rows.some(r => r.d)) { try { const a = await openJ("opendata/t187ap41_L");
        rows = (Array.isArray(a) ? a : []).map(x => ({ code: String(x["公司代號"] || "").trim(), name: String(x["公司名稱"] || "").trim(), d: dvDate(x["開會日期"]), kind: String(x["股東常(臨)會"] || "").trim(), cash: 0 })); } catch (e) {} }
      return (AGM = rows.filter(r => r.code && r.d));
    }
    /* 法說會 from the daily material-information job (yyyy-mm-dd like the other events) */
    async function confLoad() {
      const P = window.TWPro; if (!P) return [];
      const j = await P.raw("m/conf.json"); if (!j) return [];
      return (j.rows || []).map(r => ({ code: r.c, name: r.n, d: r.d.slice(0, 4) + "-" + r.d.slice(4, 6) + "-" + r.d.slice(6), tm: r.tm, at: r.at, memo: r.memo, subj: r.subj }));
    }
    function legal(y) {
      const E = {}, add = (d, t) => (E[d] = E[d] || []).push(t);
      add(ymd(y, 4, 15), "第一季財報申報期限"); add(ymd(y, 7, 14), "第二季財報申報期限"); add(ymd(y, 10, 14), "第三季財報申報期限"); add(ymd(y, 2, 31), "年度財報申報期限");
      for (let m = 0; m < 12; m++) add(ymd(y, m, 10), "上月營收公布期限");
      for (let m = 0; m < 12; m++) { const w = new Date(y, m, 1).getDay(); add(ymd(y, m, 1 + ((3 - w + 7) % 7) + 14), "台指期・選擇權結算日"); }
      return E;
    }
    async function calView() {
      const body = `<h3 class="sbtitle">市場日曆</h3><div class="sbcal"><div class="sbsm"></div><div class="sbch"><button type="button" class="chip" data-cm="-1" aria-label="上個月">‹</button><b></b><button type="button" class="chip" data-cm="1" aria-label="下個月">›</button><button type="button" class="chip" data-cm="0">今天</button></div><div class="sbctl"><div class="sbseg" role="group" aria-label="範圍"><button type="button" data-cmine="1" aria-pressed="true">我的</button><button type="button" data-cmine="0" aria-pressed="false">全部</button></div><div class="sbseg" role="group" aria-label="檢視"><button type="button" data-cmode="list" aria-pressed="true">列表</button><button type="button" data-cmode="grid" aria-pressed="false">月曆</button></div></div><div class="sbgrid"></div><div class="sbday"></div><p class="sub sbhint">紅點＝除權息　綠點＝股東會　藍點＝財報／營收申報期限　灰底＝週末或休市。「我的」只看持股和自選股的事件；除權息只列出尚未發生的場次，休市日取自證交所公告，抓不到時只標週末。股息發放日以公司公告為準；法說會沒有公開資料可抓，這裡沒有列。</p></div>`;
      const el = document.getElementById(PID.cal); if (!el || $(".sbcal", el)) { await calPaint(); return el; }
      const m = page("cal", "市場日曆", body); await calPaint(true); await calPaint(); return m;
    }
    async function calPaint(quick) {
      if (!isOn("cal")) return;
      const root = $(".sbcal", cur); if (!root) return;
      /* the three sources are read side by side, and the last answer is kept for the day so the page opens at once and refreshes behind it */
      const day = taipei().iso, CK = "twmain-calc", C = store.get(CK, null), fresh = C && C.day === day && C.y === CY;
      const pull = async () => {
        const [h, d, g, cf] = await Promise.all([holidays(CY).catch(() => ({})), dvLoad().catch(() => []), agmLoad().catch(() => []), confLoad().catch(() => [])]);
        CONF = cf;
        const m0 = day.slice(0, 8) + "01";
        if (d.length || g.length) store.set(CK, { day, y: CY, hol: h, dv: d.filter(r => !r.d || r.d >= m0), ag: g.filter(r => !r.d || r.d >= m0) });
        return [h, d, g];
      };
      let hol, dv, ag;
      if (quick) { hol = {}; dv = []; ag = []; }   /* the first paint shows what needs no download: the range, the filters and the fixed dates; the numbers read … until the data arrives */
      else if (fresh && !HOL) { hol = C.hol; dv = C.dv; ag = C.ag; HOL = { y: CY, m: hol }; pull().then(() => { if (isOn("cal")) calPaint(); }); }
      else { [hol, dv, ag] = await pull(); if (!dv.length && !ag.length && C && C.y === CY) { dv = C.dv; ag = C.ag; } }   /* the sources are down: keep showing the last answer */
      const L = legal(CY), W = new Set(A.watch()), Hd = store.get(HK, []) || [], HM = new Map(Hd.map(h => [h.code, h.shares])), mine = c => W.has(c) || HM.has(c);
      const ev = []; dv.forEach(r => ev.push({ ...r, t: "ex" })); ag.forEach(r => ev.push({ ...r, t: "agm" })); (CONF || []).forEach(r => ev.push({ ...r, t: "conf" }));
      const shown = ev.filter(e => !CMINE || mine(e.code)), byD = {}; shown.forEach(e => (byD[e.d] = byD[e.d] || []).push(e));
      const T0 = taipei().iso, T1 = (() => { const d = new Date(T0 + "T00:00:00"); d.setMonth(d.getMonth() + 1); return ymd(d.getFullYear(), d.getMonth(), d.getDate()); })(), mp = CY + "-" + String(CM + 1).padStart(2, "0"), inM = shown.filter(e => CMODE === "list" ? (e.d >= T0 && e.d <= T1) : e.d.startsWith(mp)), exM = inM.filter(e => e.t === "ex"), agM = inM.filter(e => e.t === "agm");
      const myEx = ev.filter(e => e.t === "ex" && (CMODE === "list" ? (e.d >= T0 && e.d <= T1) : e.d.startsWith(mp)) && HM.has(e.code) && e.cash > 0), income = myEx.reduce((a, e) => a + e.cash * HM.get(e.code), 0);
      TWDom.html($(".sbsm", root), `<div><span>${CMODE === "list" ? "未來一個月" : "本月"}除權息</span><b>${exM.length}</b><small>${CMINE ? "我的" : "全部"}檔數</small></div><div><span>${CMODE === "list" ? "未來一個月" : "本月"}股東會</span><b>${agM.length}</b><small>${CMINE ? "我的" : "全部"}場數</small></div><div><span>我的預估股息</span><b class="${income ? "up" : ""}">${income ? Math.round(income).toLocaleString("en-US") : "—"}</b><small>${myEx.length ? myEx.length + " 檔持股除息" : (CMODE === "list" ? "未來一個月" : "本月") + "沒有持股除息"}</small></div>`);
      if (quick || (!dv.length && !ag.length)) $$(".sbsm b", root).forEach(b => { b.textContent = quick ? "…" : "讀不到"; });
      $$("[data-cmine]", root).forEach(b => b.setAttribute("aria-pressed", String((b.dataset.cmine === "1") === CMINE))); $$("[data-cmode]", root).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cmode === CMODE)));
      $(".sbch b", root).textContent = CMODE === "list" ? `${T0.slice(5).replace("-", "/")} – ${T1.slice(5).replace("-", "/")}（未來一個月）` : `${CY} 年 ${CM + 1} 月`; $$("[data-cm]", root).forEach(b => { TWDom.hide(b, CMODE === "list"); });
      const evHTML = e => { const mineTag = mine(e.code) ? "<i>我的</i>" : "", sh = HM.get(e.code);
        if (e.t === "ex") return `<button type="button" class="sbev ex" data-go="${esc(e.code)}"><u class="dx"></u><b>${esc(e.name)}</b> ${esc(e.code)} 除${/權/.test(e.kind) && !/息/.test(e.kind) ? "權" : "息"}<span>${e.cash ? "現金 " + e.cash + " 元" : ""}${e.stock ? "　股票 " + e.stock : ""}${sh && e.cash > 0 ? "　預估領 " + Math.round(e.cash * sh).toLocaleString("en-US") + " 元（" + sh.toLocaleString("en-US") + " 股）" : ""}</span>${mineTag}</button>`;
        if (e.t === "conf") return `<button type="button" class="sbev ag cf" data-go="${esc(e.code)}"><u class="dc"></u><b>${esc(e.name)}</b> ${esc(e.code)} 法說會${e.tm ? " " + esc(e.tm.replace(/時/, ":").replace(/分/, "")) : ""}${mineTag}<span>${esc(e.at || "")}${e.memo ? "・" + esc(e.memo.slice(0, 60)) : ""}</span></button>`;
        return `<button type="button" class="sbev ag" data-go="${esc(e.code)}"><u class="da"></u><b>${esc(e.name)}</b> ${esc(e.code)} ${esc(e.kind || "股東會")}<span>${e.cash ? "預擬現金股利 " + e.cash + " 元" : ""}${e.stop1 ? "　停止過戶 " + e.stop1.slice(5).replace("-", "/") + "–" + (e.stop2 || "").slice(5).replace("-", "/") : ""}</span>${mineTag}</button>`; };
      const dayHead = d => { const dt = new Date(d + "T00:00:00"); return `${dt.getMonth() + 1}/${dt.getDate()}（週${"日一二三四五六"[dt.getDay()]}）`; };
      const g = $(".sbgrid", root), out = $(".sbday", root);
      if (CMODE === "list") {
        const y2 = +T1.slice(0, 4), LL = { ...legal(+T0.slice(0, 4)), ...(y2 !== +T0.slice(0, 4) ? legal(y2) : {}) };
        const hol2 = y2 !== CY ? { ...hol, ...(await holidays(y2)) } : hol;
        const inR = d => d >= T0 && d <= T1, all = [...new Set([...Object.keys(byD), ...Object.keys(LL)])].filter(inR).sort();
        TWDom.hide(g, true); TWDom.html(g, "");
        TWDom.html(out, all.length ? all.map(d => `<div class="sbld"><h4>${dayHead(d)}${hol2[d] ? "　休市：" + esc(hol2[d]) : ""}</h4>${(byD[d] || []).slice(0, 60).map(evHTML).join("")}${(LL[d] || []).map(t => `<p class="sbev lg"><u class="dl"></u><em class="sbt">${esc(t)}</em></p>`).join("")}</div>`).join("") : `<p class="sub">${CMINE ? "未來一個月沒有你的持股或自選股的事件。切到「全部」可以看所有公司。" : "未來一個月沒有已知的事件。"}</p>`);
        if (quick) root.dataset.q = "1"; else if (root.dataset.q) delete root.dataset.q; else TWDom.animate(out, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
        return;
      }
      TWDom.hide(g, false);
      const first = new Date(CY, CM, 1).getDay(), days = new Date(CY, CM + 1, 0).getDate(), today = taipei().iso;
      let cells = "日一二三四五六".split("").map(w => `<i class="sbw">${w}</i>`).join("");
      for (let i = 0; i < first; i++) cells += "<i></i>";
      for (let d = 1; d <= days; d++) { const k = ymd(CY, CM, d), wd = new Date(CY, CM, d).getDay(), es = byD[k] || [], ex = es.filter(e => e.t === "ex"), ag2 = es.filter(e => e.t === "agm"), cf2 = es.filter(e => e.t === "conf"), lg = L[k] || [], my = es.some(e => mine(e.code));
        cells += `<button type="button" class="sbc${wd % 6 === 0 || hol[k] ? " off" : ""}${k === today ? " today" : ""}${k === CSEL ? " sel" : ""}${my ? " mine" : ""}" data-d="${k}"><span>${d}</span><em>${ex.length ? `<u class="dx"></u>${ex.length > 1 ? "<q>" + ex.length + "</q>" : ""}` : ""}${ag2.length ? `<u class="da"></u>${ag2.length > 1 ? "<q>" + ag2.length + "</q>" : ""}` : ""}${cf2.length ? '<u class="dc"></u>' : ""}${lg.length ? '<u class="dl"></u>' : ""}</em>${hol[k] ? `<small>${esc(hol[k])}</small>` : ""}</button>`; }
      TWDom.html(g, cells);
      TWDom.animate(g, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
      const sel = CSEL && CSEL.startsWith(mp) ? CSEL : "";
      if (!sel) { TWDom.html(out, ""); return; }
      const es = (byD[sel] || []), lg = L[sel] || [];
      TWDom.html(out, `<h4>${dayHead(sel)}</h4>` + (hol[sel] ? `<p class="sbev off"><em class="sbt">休市：${esc(hol[sel])}</em></p>` : "") + lg.map(t => `<p class="sbev lg"><u class="dl"></u><em class="sbt">${esc(t)}</em></p>`).join("") + es.slice(0, 80).map(evHTML).join("") + ((!es.length && !lg.length && !hol[sel]) ? `<p class="sub">${CMINE ? "這天沒有你的持股或自選股的事件。" : "這天沒有已知的事件。"}</p>` : ""));
    }

    /* ----- clicks ----- */
    const show = () => { const t = A.tabNow && A.tabNow(); if (t === PID.alert) alertView(); else if (t === PID.hold) holdView(); else if (t === PID.cal) calView(); };
    new MutationObserver(show).observe($(".dtabs"), { subtree: true, attributes: true, attributeFilter: ["aria-selected"] }); setTimeout(show, 300);
    document.addEventListener("click", e => {
      if (!e.target.closest || !e.target.closest(".sbpage")) return;
      const go = e.target.closest("[data-go]"); if (go) { A.openStock(go.dataset.go); return; }
      const del = e.target.closest("[data-del]"); if (del) {
        const L = alerts(), at = +del.dataset.del, [gone] = L.splice(at, 1); store.set(AK, L); alertView(); badge();
        if (gone) window.twUndo(`已刪除 ${nm(gone.code)} 的價格提醒`, () => { const now = alerts(); now.splice(Math.min(at, now.length), 0, gone); store.set(AK, now); show(); badge(); });
        return;
      }
      const hd = e.target.closest("[data-hdel]"); if (hd) {
        const code = hd.dataset.hdel, H = store.get(HK, []) || [], at = H.findIndex(h => h.code === code), gone = H[at];
        store.set(HK, H.filter(h => h.code !== code)); document.dispatchEvent(new Event("twlab:hold")); holdView(); badge();
        if (gone) window.twUndo(`已刪除持股 ${nm(code)} ${code}`, () => {
          const now = store.get(HK, []) || []; if (now.some(h => h.code === code)) return;   /* added again in the meantime: keep the newer one */
          now.splice(Math.min(at, now.length), 0, gone); store.set(HK, now); document.dispatchEvent(new Event("twlab:hold")); show(); badge();
        });
        return;
      }
      const cm = e.target.closest("[data-cm]"); if (cm) { const v = +cm.dataset.cm; if (!v) { CY = new Date().getFullYear(); CM = new Date().getMonth(); CSEL = taipei().iso; } else { CM += v; if (CM < 0) { CM = 11; CY--; } if (CM > 11) { CM = 0; CY++; } } calPaint(); return; }
      const dd = e.target.closest("[data-d]"); if (dd) { CSEL = dd.dataset.d; calPaint(); }
      const cmn = e.target.closest("[data-cmine]"); if (cmn) { CMINE = cmn.dataset.cmine === "1"; calPaint(); return; }
      const cmo = e.target.closest("[data-cmode]"); if (cmo) { CMODE = cmo.dataset.cmode; calPaint(); }
    });
    document.addEventListener("submit", e => {
      const f = e.target.closest && e.target.closest(".sbf"); if (!f || !f.closest(".sbpage")) return; e.preventDefault();
      const code = f.code.value.trim().toUpperCase(), hint = $(".sbhint", f.closest(".sbpage"));
      if (!DB.by.get(code)) { if (hint) hint.textContent = "找不到這個代號（要先在股票清單裡）。"; return; }
      if (f.dataset.f === "alert") { const p = parseFloat(f.px.value); if (!(p > 0)) { hint.textContent = "請輸入價格。"; return; } const L = alerts(); L.unshift({ code, op: f.op.value, px: p, on: true }); store.set(AK, L.slice(0, 40)); try { if (window.Notification && Notification.permission === "default") Notification.requestPermission(); } catch (x) {} alertView(); badge(); checkAlerts(); }
      else { const sh = parseFloat(f.shares.value), cost = parseFloat(f.cost.value); if (!(sh > 0) || !(cost > 0)) { hint.textContent = "股數和總成本都要大於 0。"; return; } const H = (store.get(HK, []) || []).filter(h => h.code !== code); const x = DB.by.get(code); H.push({ code, shares: sh, cost, px: null, ind: "" }); store.set(HK, H); document.dispatchEvent(new Event("twlab:hold")); holdView(); badge(); }
    });
    document.addEventListener("twdash:live", () => { try { checkAlerts(); paintRecent(); holdLive(); } catch (e) {} });
    document.addEventListener("twdash:list", () => { paintRecent(); badge(); });
    document.addEventListener("twlab:hold", badge); document.addEventListener("tw:synced", () => { try { badge(); show(); } catch (e) {} });
    paintRecent(); badge();
  }
