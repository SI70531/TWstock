  /* ================= 模擬交易 =================
     Practice with a cash limit and the exchange's rules: market, limit (ROD) and stop orders; limit prices inside the day's ±10% band and on the tick;
     whole and odd lots; orders not filled by 13:30 lapse; a cash dividend is paid (and a stock dividend added) on its ex-date; realized results and a
     daily equity curve. Pending orders are checked against each live quote, so they only fill while this site is open during the session. */
  const START = 3000000, STARTS = [1000000, 3000000, 10000000, 30000000];
  const fresh = st => ({ v: 2, start: st, cash: st, pos: [], log: [], ord: [], eq: [], div: {}, pick: "" });
  function account() {
    const a = A.store.get("twsim", null);
    if (!(a && ok(a.cash) && Array.isArray(a.pos) && Array.isArray(a.log))) return fresh(START);
    if (a.v !== 2) { a.v = 2; a.ord = []; a.eq = []; a.div = {}; a.pos.forEach(p => { p.since = p.since || taipei().ymd; }); }
    a.ord = a.ord || []; a.eq = a.eq || []; a.div = a.div || {};
    return a;
  }
  const save = a => A.store.set("twsim", a);
  const feeOf = (v, shares) => Math.max(shares % 1000 ? 1 : 20, Math.round(v * FEE));
  const taxAmt = (code, v) => Math.round(v * taxRate(code));
  /* the tick: ETFs move by 0.01 under 50 and 0.05 above; stocks by 0.01 / 0.05 / 0.1 / 0.5 / 1 / 5 */
  const tickOf = (code, p) => (/^00/.test(code) ? (p < 50 ? 0.01 : 0.05) : p < 10 ? 0.01 : p < 50 ? 0.05 : p < 100 ? 0.1 : p < 500 ? 0.5 : p < 1000 ? 1 : 5);
  const onTick = (code, p) => { const t = tickOf(code, p), r = Math.round(p / t); return Math.abs(r * t - p) < 1e-6; };
  const roundTick = (code, p, dir) => { const t = tickOf(code, p), f = dir > 0 ? Math.ceil : Math.floor; return +(f(p / t - 1e-9 * dir) * t).toFixed(2); };
  const band = (code, s) => { const y = s && ok(s.prev) && s.prev > 0 ? s.prev : null; return y ? { up: roundTick(code, y * 1.1, -1), dn: roundTick(code, y * 0.9, 1) } : null; };
  const SESS = [540, 810];   /* 09:00–13:30 */
  const weekday = ymd => { const d = new Date(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6)); return d.getDay() % 6 !== 0; };
  const nextDay = ymd => { const d = new Date(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6)); do d.setDate(d.getDate() + 1); while (d.getDay() % 6 === 0); return ymdOf(d); };
  const inSession = () => { const t = taipei(); return weekday(t.ymd) && t.mins >= SESS[0] && t.mins < SESS[1]; };
  /* the trading day an order placed now is good for */
  const orderDay = () => { const t = taipei(); return weekday(t.ymd) && t.mins < SESS[1] ? t.ymd : nextDay(t.ymd); };
  const KIND = { mkt: "市價", lim: "限價", stop: "停損" };
  const reserved = a => a.ord.filter(o => o.side === "buy").reduce((t, o) => { const px = o.lim || o.stop || o.ref || 0; return t + px * o.qty + feeOf(px * o.qty, o.qty); }, 0);
  const heldFree = (a, code) => { const h = a.pos.find(x => x.code === code); return (h ? h.qty : 0) - a.ord.filter(o => o.side === "sell" && o.code === code).reduce((t, o) => t + o.qty, 0); };
  /* one fill: cash, position and the record */
  function fill(a, side, c, n, px, src) {
    const v = px * n, fee = feeOf(v, n), h = a.pos.find(x => x.code === c);
    const rec = { id: uid(), at: Date.now(), code: c, side, qty: n, price: px, fee, tax: 0, src, pnl: null };
    if (side === "buy") { a.cash -= v + fee; if (h) { h.qty += n; h.cost += v + fee; } else a.pos.push({ code: c, qty: n, cost: v + fee, since: taipei().ymd }); }
    else { rec.tax = taxAmt(c, v); const part = h.cost * n / h.qty; rec.pnl = v - fee - rec.tax - part; a.cash += v - fee - rec.tax; h.cost -= part; h.qty -= n; if (!h.qty) a.pos = a.pos.filter(x => x !== h); }
    a.log.unshift(rec); a.log.length = Math.min(a.log.length, 500);
    return rec;
  }
  /* pending orders against the latest quotes: fills while the session is on, lapses after 13:30 of its day */
  function processOrders() {
    if (!A || !A.DB.live) return;
    const a = account(); if (!a.ord.length) return;
    const t = taipei(), live = inSession(); let changed = false; const done = [];
    a.ord = a.ord.filter(o => {
      if (o.day < t.ymd || (o.day === t.ymd && t.mins >= SESS[1])) { a.log.unshift({ id: uid(), at: Date.now(), code: o.code, side: "cancel", qty: o.qty, price: o.lim || o.stop || null, fee: 0, tax: 0, src: `${KIND[o.kind]}${o.side === "buy" ? "買" : "賣"}單收盤未成交，已失效`, pnl: null }); changed = true; return false; }
      if (!live || o.day !== t.ymd) return true;
      const s = A.DB.by.get(o.code); if (!s || !s.rt || !(s.price > 0)) return true;
      const px = s.price, hit = o.kind === "mkt" || (o.kind === "lim" ? (o.side === "buy" ? px <= o.lim : px >= o.lim) : (o.side === "buy" ? px >= o.stop : px <= o.stop));
      if (!hit) return true;
      if (o.side === "sell" && heldFreeAfter(a, o) < 0) return true;
      if (o.side === "buy" && a.cash < px * o.qty + feeOf(px * o.qty, o.qty)) return true;
      const r = fill(a, o.side, o.code, o.qty, px, `${KIND[o.kind]}單成交・${A.quoteNote ? A.quoteNote(s) : ""}`); done.push(r); changed = true; return false;
    });
    if (changed) { save(a); if (simShown()) paintSim(); done.forEach(r => { if (window.twSay) window.twSay(`模擬${r.side === "buy" ? "買進" : "賣出"}成交：${nameOf(r.code)} ${A.fmt(r.qty)} 股 @ ${A.fmt(r.price, A.dig(r.price))}`); }); }
  }
  const heldFreeAfter = (a, o) => { const h = a.pos.find(x => x.code === o.code); return (h ? h.qty : 0) - o.qty; };
  /* dividends: cash is paid and stock dividends are added on the ex-date for shares held before it (FinMind's dividend table) */
  const DIVC = new Map();
  async function payDividends() {
    const a = account(); if (!a.pos.length || !window.TWPro) return;
    const today = taipei().ymd; let paid = false;
    for (const p of a.pos.slice()) {
      const k = p.code + ":" + today; if (DIVC.has(k)) continue; DIVC.set(k, 1);
      let rows; try { rows = await window.TWPro.fm("TaiwanStockDividend", p.code, 500); } catch (e) { continue; }
      const b = account(), h = b.pos.find(x => x.code === p.code); if (!h) continue;
      for (const r of rows || []) {
        const cd = String(r.CashExDividendTradingDate || "").replace(/-/g, ""), sd = String(r.StockExDividendTradingDate || "").replace(/-/g, "");
        const cash = (+r.CashEarningsDistribution || 0) + (+r.CashStatutorySurplus || 0), stk = (+r.StockEarningsDistribution || 0) + (+r.StockStatutorySurplus || 0);
        if (cash > 0 && cd.length === 8 && cd > (h.since || "") && cd <= today && !b.div[h.code + ":c:" + cd]) {
          const amt = Math.round(cash * h.qty); b.cash += amt; h.cost -= 0; b.div[h.code + ":c:" + cd] = 1;
          b.log.unshift({ id: uid(), at: Date.now(), code: h.code, side: "div", qty: h.qty, price: cash, fee: 0, tax: 0, src: `除息日 ${slash(cd)}・每股 ${cash} 元`, pnl: amt }); paid = true;
        }
        if (stk > 0 && sd.length === 8 && sd > (h.since || "") && sd <= today && !b.div[h.code + ":s:" + sd]) {
          const add = Math.floor(h.qty * stk / 10); b.div[h.code + ":s:" + sd] = 1;
          if (add > 0) { h.qty += add; b.log.unshift({ id: uid(), at: Date.now(), code: h.code, side: "sdiv", qty: add, price: 0, fee: 0, tax: 0, src: `除權日 ${slash(sd)}・每股配股 ${stk} 元（面額 10 元）`, pnl: null }); paid = true; }
        }
      }
      if (paid) save(b);
    }
    if (paid && simShown()) paintSim();
  }
  function buildSim() {
    TWDom.html(simBox(), `
      <div class="dcard"><div class="aihead"><div><h3>模擬交易</h3></div><span class="sub simasof"></span></div><div class="simsum"></div><div class="simcurve"></div><p class="sub simsync"></p></div>
      <div class="dcard"><h3>下單</h3>
        <div class="lform"><label>股票 <input class="in" name="code" list="twstocks" autocomplete="off" placeholder="代號或名稱"></label>
          <label>股數（1 張＝1000，可零股）<span class="qbox"><button type="button" class="qst" data-q="-1" aria-label="少 1 張">−</button><input class="in" name="qty" inputmode="numeric" placeholder="例如 1000"><button type="button" class="qst" data-q="1" aria-label="多 1 張">＋</button></span></label>
          <label>委託方式 <select class="in" name="okind"><option value="mkt">市價</option><option value="lim">限價（當日有效）</option><option value="stop">停損（觸價後市價）</option></select></label>
          <label class="simpx" hidden><span class="simpxl">價格</span> <input class="in" name="opx" inputmode="decimal" placeholder="價格"></label>
          <span class="simbtns"><button type="button" class="aigo simbuy" data-side="buy">模擬買進</button><button type="button" class="btn" data-side="sell">模擬賣出</button></span><div class="simslide" hidden></div></div>
        <p class="sub simquote"></p><p class="sub simmsg" role="status"></p></div>
      <div class="dcard"><h3>委託中</h3><div class="simord"></div></div>
      <div class="dcard"><h3>目前部位</h3><div class="simpos"></div></div>
      <div class="dcard"><h3>交易統計</h3><div class="simstat"></div></div>
      <div class="dcard"><h3>成交與帳戶紀錄</h3><div class="simlog"></div>
        <div class="lform"><label>重設的起始資金 <select class="in" name="sstart">${STARTS.map(v => `<option value="${v}"${v === account().start ? " selected" : ""}>${A.fmt(v / 1e4)} 萬</option>`).join("")}</select></label><button type="button" class="btn phold" data-reset data-hold="1300" data-hold-done="已重設">按住重設帳戶</button></div></div>`);
    const el = simBox();
    el.addEventListener("hold:done", e => { if (e.target.closest("[data-reset]")) { save(fresh(+$('[name="sstart"]', el).value || START)); input.value = ""; paintSim(); paintQuote(); } });
    const input = $('[name="code"]', el);
    input.value = "";
    el.addEventListener("input", e => {
      if (e.target.name === "code") { const c = findStock(e.target.value); if (c) { const a = account(); a.pick = c; save(a); A.quoteNow(c).then(paintQuote); A.rtPoll(); } paintQuote(); }
      if (e.target.name === "qty" || e.target.name === "opx") paintQuote();
    });
    el.addEventListener("change", e => { if (e.target.name === "okind") { const k = e.target.value; TWDom.hide($(".simpx", el), k === "mkt"); $(".simpxl", el).textContent = k === "stop" ? "觸發價" : "限價"; paintQuote(); } });
    el.addEventListener("click", e => {
      const s = e.target.closest("[data-side]"); if (s) return confirmOrder(s.dataset.side);
      const st = e.target.closest("[data-q]");
      if (st) {
        const q = $('[name="qty"]', el), cur = parseInt(q.value, 10) || 0, d = +st.dataset.q, nv = Math.max(0, cur + d * 1000);
        if (nv === cur) return; q.value = nv ? String(nv) : ""; q.dispatchEvent(new Event("input", { bubbles: true }));
        if (window.twPill) window.twPill.lift(st, (d > 0 ? "+1" : "−1") + " 張" + (nv ? " · 共 " + A.fmt(nv / 1000) + " 張" : ""));
        return;
      }
      const x = e.target.closest("[data-ocancel]");
      if (x) { const a = account(), o = a.ord.find(y => y.id === x.dataset.ocancel); if (o) { a.ord = a.ord.filter(y => y !== o); a.log.unshift({ id: uid(), at: Date.now(), code: o.code, side: "cancel", qty: o.qty, price: o.lim || o.stop || null, fee: 0, tax: 0, src: `取消${KIND[o.kind]}${o.side === "buy" ? "買" : "賣"}單`, pnl: null }); save(a); paintSim(); } return; }
      const p = e.target.closest("[data-simpick]");
      if (p) { const a = account(), h = a.pos.find(y => y.code === p.dataset.simpick); input.value = p.dataset.simpick; if (h) $('[name="qty"]', el).value = h.qty; a.pick = p.dataset.simpick; save(a); paintQuote(); input.scrollIntoView({ block: "center" }); return; }
    });
  }
  function priceNote(s) { return s.rt ? A.quoteNote(s) : `收盤 ${slash(A.DB.date)}`; }
  function paintQuote() {
    const el = simBox(), c = findStock($('[name="code"]', el).value), q = $(".simquote", el), s = c && A.DB.by.get(c), a = account();
    const cashNote = `可用資金 ${money(a.cash - reserved(a))}`;
    if (!s || !(s.price > 0)) { q.textContent = c ? "這檔目前沒有價格。" : cashNote; return; }
    const n = parseInt($('[name="qty"]', el).value, 10), kind = $('[name="okind"]', el).value, lp = parseFloat($('[name="opx"]', el).value), px = kind === "mkt" || !(lp > 0) ? s.price : lp, v = n > 0 ? px * n : NaN, B = band(c, s);
    q.textContent = `${s.name} ${A.fmt(s.price, A.dig(s.price))}（${priceNote(s)}）${B ? `・漲停 ${A.fmt(B.up, A.dig(B.up))} 跌停 ${A.fmt(B.dn, A.dig(B.dn))}` : ""}・升降單位 ${tickOf(c, px)}・${cashNote}` + (ok(v) ? `・金額 ${money(v)}，手續費 ${money(feeOf(v, n))}，賣出另扣證交稅 ${money(taxAmt(c, v))}` : "");
  }
  async function confirmOrder(side) {
    const el = simBox(), chk = await order(side, true); if (!chk || !window.twPill) { if (chk) order(side); return; }
    const btns = $(".simbtns", el), host = $(".simslide", el), verb = side === "buy" ? "買進" : "賣出";
    TWDom.hide(btns, true);
    const yes = await window.twPill.slide(host, { label: `滑動確認${chk.kindName}${verb} · ${chk.name} ${A.fmt(chk.n)} 股${chk.px ? " @ " + chk.px : ""}`, tone: side, doneText: `已送出 · ${chk.name} ${A.fmt(chk.n)} 股` });
    if (yes) await order(side);
    setTimeout(() => { TWDom.hide(host, true); TWDom.html(host, ""); TWDom.hide(btns, false); }, yes ? 1500 : 0);
  }
  async function order(side, dry) {
    const el = simBox(), say = (t, warn) => { const m = $(".simmsg", el); m.textContent = t; m.classList.toggle("warn", !!warn); };
    const c = findStock($('[name="code"]', el).value), n = Number($('[name="qty"]', el).value.trim()), kind = $('[name="okind"]', el).value, lp = Number($('[name="opx"]', el).value.trim());
    if (!A.DB.live) return say("讀不到資料。", true);
    if (!c) return say("找不到這檔股票。", true);
    if (!Number.isInteger(n) || n <= 0) return say("股數要是正整數。", true);
    if (n > 499000) return say("一筆委託最多 499 張。", true);
    await A.quoteNow(c);
    const s = A.DB.by.get(c);
    if (!(s.price > 0)) return say("這檔目前沒有價格，不能下單。", true);
    const a = account(), B = band(c, s);
    if (kind !== "mkt") {
      if (!(lp > 0)) return say(kind === "lim" ? "請填限價。" : "請填觸發價。", true);
      if (!onTick(c, lp)) return say(`價格要符合升降單位 ${tickOf(c, lp)} 元。`, true);
      if (B && (lp > B.up + 1e-9 || lp < B.dn - 1e-9)) return say(`價格要在跌停 ${B.dn} 到漲停 ${B.up} 之間。`, true);
      if (kind === "stop" && (side === "sell" ? lp >= s.price : lp <= s.price)) return say(side === "sell" ? "停損賣出的觸發價要低於現價。" : "停損買進（突破買進）的觸發價要高於現價。", true);
    }
    const live = inSession(), px = kind === "lim" ? lp : s.price, est = px * n + feeOf(px * n, n), free = a.cash - reserved(a);
    if (side === "buy" && est > free) return say(`可用資金 ${money(free)}，不夠這筆 ${money(est)}。`, true);
    if (side === "sell" && heldFree(a, c) < n) { const hq = heldFree(a, c); return say(hq > 0 ? `可賣 ${A.fmt(hq)} 股（其他已在賣單裡）。` : "沒有這檔部位（不支援放空）。", true); }
    if (dry) { say(""); return { name: s.name, n, kindName: KIND[kind], px: kind === "mkt" ? "" : String(lp) }; }
    if (kind === "mkt" && live && s.rt) {
      const r = fill(a, side, c, n, s.price, "市價成交・" + priceNote(s)); a.pick = c; save(a); paintSim();
      say(`已模擬${side === "buy" ? "買進" : "賣出"} ${s.name} ${A.fmt(n)} 股 @ ${A.fmt(r.price, A.dig(r.price))}。`);
    } else {
      const o = { id: uid(), at: Date.now(), code: c, side, qty: n, kind, lim: kind === "lim" ? lp : null, stop: kind === "stop" ? lp : null, ref: s.price, day: orderDay() };
      a.ord.push(o); a.pick = c; save(a); paintSim(); processOrders();
      say(`已送出${KIND[kind]}${side === "buy" ? "買" : "賣"}單，${slash(o.day)} 盤中${kind === "mkt" ? "以開盤後第一筆價格" : "價格到了才"}成交，13:30 前沒成交就失效。${live ? "" : "現在不是交易時間。"}`);
    }
    { const q = $('[name="qty"]', el); q.value = ""; q.dispatchEvent(new Event("input", { bubbles: true })); }
  }
  function paintSim() {
    const el = simBox(), a = account(), F = A.fmt; if (!el || !$(".simsum", el)) return;
    setTimeout(() => { try { paintSyncState(); } catch (e) {} }, 0);
    const sellCost = (code, v, shares) => feeOf(v, shares) + taxAmt(code, v);
    const dayNet = (code, px, chg, shares) => { if (!ok(px) || !ok(chg)) return NaN; return chg * shares - (sellCost(code, px * shares, shares) - sellCost(code, (px - chg) * shares, shares)); };
    const rows = a.pos.map(p => { const s = A.DB.by.get(p.code), px = s && s.price > 0 ? s.price : NaN, mv = px * p.qty, fees = ok(mv) ? sellCost(p.code, mv, p.qty) : 0, pnl = mv - fees - p.cost; return Object.assign({ px, mv, pnl, rt: pnl / p.cost * 100, day: dayNet(p.code, px, s ? s.chg : NaN, p.qty), chg: s ? s.chg : NaN }, p); });
    const dayTot = rows.reduce((t, r) => t + (ok(r.day) ? r.day : 0), 0), dayKnown = rows.some(r => ok(r.day));
    const allKnown = rows.every(r => ok(r.mv)), tmv = rows.reduce((t, r) => t + (ok(r.mv) ? r.mv - sellCost(r.code, r.mv, r.qty) : r.cost), 0), eq = a.cash + tmv, sg = (v, d) => A.signed(v, d || 0);
    /* one point a day for the curve (net of the costs of selling everything) */
    if (allKnown && A.DB.live) { const d = A.DB.date || taipei().ymd, last = a.eq[a.eq.length - 1]; if (!last || last[0] !== d || Math.abs(last[1] - eq) > 0.5) { if (last && last[0] === d) last[1] = Math.round(eq); else a.eq.push([d, Math.round(eq)]); a.eq = a.eq.slice(-500); save(a); } }
    const free = a.cash - reserved(a), ret = (eq / a.start - 1) * 100;
    $(".simasof", el).textContent = `起始資金 ${F(a.start / 1e4)} 萬`;
    TWDom.html($(".simsum", el), `<div class="sbsum"><div><span>帳戶淨值</span><b>${money(eq)}</b></div><div><span>總報酬</span><b class="${A.tone(ret)}">${sg(ret, 2)}%</b></div><div><span>現金（可用）</span><b>${money(a.cash)}</b><i>${money(free)}</i></div><div><span>今日損益</span><b class="${A.tone(dayTot)}">${dayKnown ? sg(dayTot) : "—"}</b></div></div>`);
    const P = window.TWPro;
    TWDom.html($(".simcurve", el), P && a.eq.length > 1 ? P.mini(a.eq.map(x => +x[0].slice(4, 6) + "/" + +x[0].slice(6)), [{ n: "帳戶淨值", v: a.eq.map(x => x[1] / 1e4), c: 1, unit: "萬" }, { n: "起始資金", v: a.eq.map(() => a.start / 1e4), c: 8, unit: "萬", dash: 1 }], { title: "淨值曲線（每天一點）", h: 150 }) : "");
    TWDom.html($(".simord", el), a.ord.length ? table(["時間", "商品", "委託", "股數", "價格", "有效日", ""], a.ord.map(o => `<tr><td class="l">${twTime(o.at)}</td><td>${A.esc(nameOf(o.code))}</td><td>${KIND[o.kind]}${o.side === "buy" ? "買" : "賣"}</td><td>${F(o.qty)}</td><td>${o.lim ? F(o.lim, A.dig(o.lim)) : o.stop ? "觸發 " + F(o.stop, A.dig(o.stop)) : "市價"}</td><td>${slash(o.day)}</td><td><button type="button" class="btn" data-ocancel="${o.id}">取消</button></td></tr>`)) + `<p class="sub">委託只在這個網站開著、而且是交易時間時，才會拿即時報價比對成交（用成交價，不是五檔）。</p>` : msg("沒有委託中的單。限價與停損單、以及非交易時間送出的市價單會在這裡等成交。"));
    TWDom.html($(".simpos", el), rows.length ? table(["商品", "股數", "均價成本", "現價", "市值", "損益", "報酬", ""], rows.map(r => `<tr><td class="l nm"><b>${A.esc(nameOf(r.code))}</b><span>${A.esc(r.code)}</span></td><td>${F(r.qty)}</td><td>${F(r.cost / r.qty, 2)}</td><td class="${ok(r.chg) ? A.tone(r.chg) : ""}">${ok(r.px) ? F(r.px, A.dig(r.px)) : "—"}</td><td>${money(r.mv)}</td><td class="${A.tone(r.pnl)}">${ok(r.pnl) ? A.signed(r.pnl, 0) : "—"}</td><td class="${A.tone(r.pnl)}">${ok(r.rt) ? A.signed(r.rt, 2) + "%" : "—"}</td><td><button type="button" class="btn" data-simpick="${A.esc(r.code)}">賣出…</button></td></tr>`)) : msg(`目前沒有部位。上面輸入代號和股數下單，資金上限是帳戶的現金。`));
    /* statistics from the closed trades and the curve */
    const sells = a.log.filter(t => t.side === "sell"), wins = sells.filter(x => x.pnl > 0), losses = sells.filter(x => x.pnl <= 0), sum = L => L.reduce((t, x) => t + x.pnl, 0);
    const divs = a.log.filter(t => t.side === "div").reduce((t, x) => t + x.pnl, 0), costs = a.log.reduce((t, x) => t + (x.fee || 0) + (x.tax || 0), 0);
    let peak = -Infinity, mdd = 0; a.eq.forEach(([, v]) => { peak = Math.max(peak, v); mdd = Math.min(mdd, (v / peak - 1) * 100); });
    const cell = (k, v, cls) => `<div><span>${k}</span><b class="${cls || ""}">${v}</b></div>`;
    TWDom.html($(".simstat", el), `<div class="sbsum simst">${cell("已實現損益", sg(sum(sells)), A.tone(sum(sells)))}${cell("賣出筆數", F(sells.length))}${cell("勝率", sells.length ? (wins.length / sells.length * 100).toFixed(0) + "%" : "—")}${cell("平均獲利", wins.length ? sg(sum(wins) / wins.length) : "—", "up")}${cell("平均虧損", losses.length ? sg(sum(losses) / losses.length) : "—", "down")}${cell("獲利因子", losses.length && sum(losses) ? (sum(wins) / -sum(losses)).toFixed(2) : "—")}${cell("最大回落", a.eq.length > 1 ? mdd.toFixed(2) + "%" : "—", mdd < 0 ? "down" : "")}${cell("領到股利", money(divs))}${cell("累計手續費與稅", money(costs))}</div><p class="sub">獲利因子＝總獲利 ÷ 總虧損；最大回落是淨值從高點掉下來最多的比例。</p>`);
    const sideName = { buy: "買進", sell: "賣出", div: "現金股利", sdiv: "配股", cancel: "取消／失效" };
    TWDom.html($(".simlog", el), a.log.length ? table(["時間", "商品", "類別", "股數", "價格", "費稅", "金額／已實現", "說明"], a.log.slice(0, 100).map(t => `<tr><td class="l">${twTime(t.at)}</td><td>${A.esc(nameOf(t.code))}</td><td>${sideName[t.side] || t.side}</td><td>${F(t.qty)}</td><td>${t.price ? F(t.price, A.dig(t.price)) : "—"}</td><td>${t.fee + t.tax ? money(t.fee + t.tax) : "—"}</td><td class="${A.tone(t.pnl)}">${t.pnl == null ? "—" : A.signed(t.pnl, 0)}</td><td class="l">${A.esc(t.src || "")}</td></tr>`)) : msg("還沒有紀錄。"));
    if (!paintSim.div) { paintSim.div = 1; payDividends().finally(() => { paintSim.div = 0; }); }
  }
  document.addEventListener("twdash:list", () => { try { processOrders(); } catch (e) {} });

