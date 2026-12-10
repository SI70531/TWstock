  /* ================= 策略回測 ================= */
  const STRATS = {
    ma: { name: "均線交叉", p: [["fast", "短均線", 5], ["slow", "長均線", 20]], help: "短均線向上穿過長均線買進，向下穿過賣出。" },
    rsi: { name: "RSI 逆勢", p: [["lo", "RSI 低於買進", 30], ["hi", "RSI 高於賣出", 60]], help: "RSI14 跌破下限的隔天買進，升破上限賣出。" },
    brk: { name: "突破", p: [["n", "創 N 日新高買進", 20], ["m", "跌破 M 日低點賣出", 10]], help: "收盤高於前 N 日最高價買進，低於前 M 日最低價賣出。" },
    kd: { name: "KD 交叉", p: [["k0", "K 低於此值的黃金交叉才買", 30], ["k1", "K 高於此值的死亡交叉才賣（0 = 任何）", 0]], help: "K 由下往上穿過 D 買進，由上往下穿過 D 賣出。" },
  };
  function viewBT() {
    const s = Object.assign({ code: A.code(), strat: "ma", months: 24, stop: 0, prm: {} }, get(K.bt, {}), { code: A.code() }), P = prefs();
    return `<div class="dcard lrise"><h3>策略回測</h3><p class="sub lwho">分析對象：${A.esc(nameOf(A.code()))} ${A.esc(A.code())}（目前開啟的個股，資料自動讀取）</p>
      <div class="chips lbchips">${Object.entries(STRATS).map(([k, v]) => `<button type="button" class="chip" data-act="bpick" data-s="${k}" aria-pressed="${k === s.strat}">${v.name}</button>`).join("")}</div>
      <div class="lform lbform lhide">
        <label>代號 <input class="in" name="code" value="${A.esc(s.code)}" inputmode="numeric"></label>
        <label>策略 <select class="in" name="strat">${Object.entries(STRATS).map(([k, v]) => `<option value="${k}" ${k === s.strat ? "selected" : ""}>${v.name}</option>`).join("")}</select></label>
        <label>期間 <select class="in" name="months">${[12, 24, 36].map(m => `<option value="${m}" ${m === +s.months ? "selected" : ""}>${m} 個月</option>`).join("")}</select></label>
        <span class="lprm">${STRATS[s.strat].p.map(([k, t, d]) => `<label>${t} <input class="in" name="p_${k}" inputmode="decimal" value="${s.prm[k] != null ? s.prm[k] : d}"></label>`).join("")}</span>
        <label>停損 %（0 = 不設）<input class="in" name="stop" inputmode="decimal" value="${s.stop}"></label>
        <label>手續費 % <input class="in" name="fee" inputmode="decimal" value="${P.fee}"></label>
        <label>手續費折數 <input class="in" name="disc" inputmode="decimal" value="${P.disc}"></label>
        <label>滑價 %（單邊）<input class="in" name="slip" inputmode="decimal" value="${P.slip}"></label>
        <button type="button" class="aigo" data-act="bgo">回測</button>
      </div>
      
      <p class="sub lmsg"></p><div class="lbt"></div></div>`;
  }
  function backtest(cs, strat, prm, cost) {
    const I = A.calc(cs), cl = I.cl, n = cs.length, sig = new Array(n).fill(0);
    const smaN = k => A.sma(cl, k);
    if (strat === "ma") { const f = smaN(prm.fast), s = smaN(prm.slow); for (let i = 1; i < n; i++) if (f[i] != null && s[i] != null && f[i - 1] != null && s[i - 1] != null) { if (f[i] > s[i] && f[i - 1] <= s[i - 1]) sig[i] = 1; else if (f[i] < s[i] && f[i - 1] >= s[i - 1]) sig[i] = -1; } }
    if (strat === "rsi") for (let i = 15; i < n; i++) { if (I.rsi[i] < prm.lo) sig[i] = 1; else if (I.rsi[i] > prm.hi) sig[i] = -1; }
    if (strat === "brk") for (let i = Math.max(prm.n, prm.m); i < n; i++) { const h = Math.max(...cs.slice(i - prm.n, i).map(x => x[2])), l = Math.min(...cs.slice(i - prm.m, i).map(x => x[3])); if (cl[i] > h) sig[i] = 1; else if (cl[i] < l) sig[i] = -1; }
    if (strat === "kd") for (let i = 10; i < n; i++) { if (I.K[i] > I.D[i] && I.K[i - 1] <= I.D[i - 1] && I.K[i - 1] < prm.k0) sig[i] = 1; else if (I.K[i] < I.D[i] && I.K[i - 1] >= I.D[i - 1] && (!prm.k1 || I.K[i - 1] > prm.k1)) sig[i] = -1; }
    const trades = [], eq = new Array(n).fill(1); let pos = null, cashEq = 1, pend = 0;
    for (let i = 0; i < n; i++) {
      const o = cs[i][1];
      if (pend === 1 && !pos && i > 0) pos = { i, px: o * (1 + cost.slip), eq: cashEq };
      else if (pend === -1 && pos) {
        const exitPx = o * (1 - cost.slip), r = exitPx * (1 - cost.fee - cost.tax) / (pos.px * (1 + cost.fee)) - 1;
        cashEq = pos.eq * (1 + r); trades.push({ din: cs[pos.i][0], dout: cs[i][0], pin: pos.px, pout: exitPx, ret: r * 100, days: i - pos.i, oos: false, i0: pos.i }); pos = null;
      }
      pend = 0;
      eq[i] = pos ? pos.eq * (cl[i] * (1 - cost.fee - cost.tax) / (pos.px * (1 + cost.fee))) : cashEq;
      if (i < n - 1) {
        if (!pos && sig[i] === 1) pend = 1;
        else if (pos && (sig[i] === -1 || (cost.stop && cl[i] <= pos.px * (1 - cost.stop)))) pend = -1;
      }
    }
    if (pos) trades.push({ din: cs[pos.i][0], dout: "", pin: pos.px, pout: cl[n - 1], ret: (eq[n - 1] / pos.eq - 1) * 100, days: n - 1 - pos.i, open: true, i0: pos.i });
    return { trades, eq };
  }
  function stats(trades, eq, from, to) {
    const t = trades.filter(x => x.i0 >= from && x.i0 < to && !x.open), w = t.filter(x => x.ret > 0), l = t.filter(x => x.ret <= 0);
    const seg = eq.slice(from, to); let peak = -Infinity, mdd = 0; seg.forEach(v => { peak = Math.max(peak, v); mdd = Math.min(mdd, v / peak - 1); });
    const gw = w.reduce((a, x) => a + x.ret, 0), gl = -l.reduce((a, x) => a + x.ret, 0);
    return { n: t.length, win: t.length ? w.length / t.length * 100 : NaN, pf: gl ? gw / gl : (gw ? Infinity : NaN), mdd: mdd * 100, avg: t.length ? mean(t.map(x => x.ret)) : NaN, tot: seg.length ? (seg[seg.length - 1] / (from ? eq[from - 1] || seg[0] : 1) - 1) * 100 : NaN };
  }
  async function btRun() {
    const f = name => $(`.lbform [name="${name}"]`), code = f("code").value.trim(), strat = f("strat").value, months = +f("months").value, msg = $(".lmsg"), out = $(".lbt");
    const prm = {}; STRATS[strat].p.forEach(([k, , d]) => { const el = f("p_" + k); const v = el ? parseFloat(el.value) : d; prm[k] = ok(v) ? v : d; });
    const P = Object.assign(prefs(), { fee: parseFloat(f("fee").value) || 0, disc: parseFloat(f("disc").value) || 1, slip: parseFloat(f("slip").value) || 0 }); set(K.pref, Object.assign(get(K.pref, {}), { fee: P.fee, disc: P.disc, slip: P.slip }));
    const stop = Math.max(0, parseFloat(f("stop").value) || 0);
    set(K.bt, { code, strat, months, stop, prm });
    if (!A.DB.by.get(code)) { msg.textContent = "找不到這個代號（支援上市、上櫃股票與 ETF）。"; return; }
    const cs = await bars(code, months, (i, n) => { msg.textContent = `讀取日線 ${i}/${n} 個月…（證交所每月一次查詢，第一次會比較久）`; });
    if (cs.length < 80) { msg.textContent = "日線不足 80 日，回測沒有意義。"; return; }
    const cost = { fee: P.fee / 100 * P.disc, tax: taxOf(code) / 100, slip: P.slip / 100, stop: stop / 100 };
    const { trades, eq } = backtest(cs, strat, prm, cost), n = cs.length, cut = Math.floor(n * 0.7);
    const all = stats(trades, eq, 0, n), ins = stats(trades, eq, 0, cut), oos = stats(trades, eq, cut, n), bh = cs[n - 1][4] / cs[0][1] - 1;
    const F = (v, d = 1, s = "") => (ok(v) ? A.fmt(v, d) + s : v === Infinity ? "無虧損" : "—");
    const row = (k, s) => `<tr class="lrise"><td class="l">${k}</td><td>${s.n}</td><td>${F(s.win, 1, "%")}</td><td>${F(s.pf, 2)}</td><td class="down">${F(s.mdd, 1, "%")}</td><td class="${A.tone(s.avg)}">${F(s.avg, 2, "%")}</td><td class="${A.tone(s.tot)}">${F(s.tot, 1, "%")}</td></tr>`;
    const warn = [];
    if (all.n < 30) warn.push(`只有 ${all.n} 筆交易，樣本太少，勝率與獲利因子很容易是運氣。`);
    if (ok(ins.tot) && ok(oos.tot) && ins.tot > 0 && oos.tot < 0) warn.push("樣本內賺錢、樣本外虧損：典型的過度擬合跡象，參數可能只適合過去。");
    if (all.tot < bh * 100) warn.push(`策略報酬 ${F(all.tot, 1, "%")} 低於同期買進持有 ${F(bh * 100, 1, "%")}。`);
    TWDom.html(out, `
      <div class="ltblwrap"><table class="mtbl ltbl"><thead><tr><th class="l">區間</th><th>交易次數</th><th>勝率</th><th>獲利因子</th><th>最大回撤</th><th>平均每筆</th><th>累積報酬</th></tr></thead><tbody>
        ${row(`全部 ${iso(cs[0][0])}～${iso(cs[n - 1][0])}`, all)}${row(`樣本內（前 70%）`, ins)}${row(`樣本外（後 30%，自 ${iso(cs[cut][0])}）`, oos)}
        <tr class="lrise"><td class="l">買進持有（開盤買、最後收盤）</td><td>1</td><td>—</td><td>—</td><td>—</td><td>—</td><td class="${A.tone(bh)}">${F(bh * 100, 1, "%")}</td></tr></tbody></table></div>
      ${lineSVG([{ v: eq.map(v => v * 100), cls: "lc" }, { v: cs.map(c => c[4] / cs[0][1] * 100), cls: "lm60" }], { label: "策略淨值與買進持有", base: 100, split: cut, fmt: v => A.fmt(v, 0) })}
      <p class="sub"><i class="lg lc"></i>策略淨值（起點 100，已扣成本） <i class="lg lm60"></i>買進持有</p>
      ${warn.length ? `<div class="lwarn lrise">${warn.map(w => `<p>${w}</p>`).join("")}</div>` : ""}
      <div class="lform"><button type="button" class="btn" data-act="bcsv">下載交易明細 CSV</button><button type="button" class="btn" data-act="bdata">下載使用的日線 CSV</button></div>
      ${note(`檢查：前視偏誤＝訊號用收盤、隔日開盤成交，已避免；過度擬合＝請比較樣本內外，並試試相鄰參數是否結果相近；未計入除權息（股價除息會被當成下跌）、漲跌停無法成交與最低手續費 ${prefs().minFee} 元。過去績效不代表未來。`)}`);
    BTLAST = { code, strat, prm, stop, cost, trades, cs };
    msg.textContent = `完成：${STRATS[strat].name} ${JSON.stringify(prm)}${stop ? "，停損 " + stop + "%" : ""}`;
    watchIn(out); drawIn(out);
  }
  let BTLAST = null;


