  /* ================= 交易日誌 ================= */
  const TCOLS = [["din", "進場日"], ["dout", "出場日"], ["code", "代號"], ["qty", "股數"], ["pin", "進場價"], ["pout", "出場價"], ["stop", "原定停損價"], ["plan", "照計畫(Y/N)"], ["why", "進場理由"], ["note", "出場原因／心得"]];
  function viewJournal() {
    return `
      <div class="dcard lrise"><h3>新增一筆交易（做多；未出場的出場日與出場價留空）</h3>
        <div class="lform ljform">
          ${TCOLS.map(([k, t]) => k === "plan" ? `<select class="in" name="plan" aria-label="${t}"><option value="Y">照計畫執行</option><option value="N">沒照計畫</option></select>` :
            `<input class="in" name="${k}" ${/^d/.test(k) ? 'type="date"' : ""} placeholder="${t}" aria-label="${t}" ${/qty|pin|pout|stop/.test(k) ? 'inputmode="decimal"' : ""}>`).join("")}
          <button type="button" class="aigo" data-act="jadd">加入</button>
        </div>
        <div class="lform"><button type="button" class="btn" data-act="jcsv">匯出 CSV</button><label class="btn lfile">匯入 CSV<input type="file" accept=".csv,text/csv" data-act="jin" hidden></label>
          <span class="sub">CSV 欄位順序：${TCOLS.map(c => c[1]).join("、")}</span></div>
      </div>
      <div class="lgrid2"><div class="dcard lrise"><h3>紀錄能證明的事</h3><div class="ljstat">${note("至少要有已出場的交易才能統計。")}</div></div>
        <div class="dcard lrise"><h3>從紀錄推導的規則（附檢核方式）</h3><div class="ljrule">${note("—")}</div></div></div>
      <div class="dcard lrise"><h3>每筆淨損益（扣手續費與證交稅，依出場日排序）</h3><div class="ljchart"></div></div>
      <div class="dcard lrise"><h3>全部交易</h3><div class="ljlist"></div></div>`;
  }
  function tradeCalc(t) {
    const P = prefs(), fee = v => Math.max(P.minFee, Math.round(v * P.fee / 100 * P.disc));
    const buy = t.pin * t.qty, closed = ok(t.pout) && t.pout > 0 && t.dout;
    const cost = buy + fee(buy), net = closed ? t.pout * t.qty - fee(t.pout * t.qty) - Math.round(t.pout * t.qty * taxOf(t.code) / 100) : NaN;
    return Object.assign({}, t, { closed, cost, pnl: net - cost, ret: (net / cost - 1) * 100, days: closed ? dayNum(t.dout.replace(/-/g, "")) - dayNum(t.din.replace(/-/g, "")) : NaN,
      stopHit: ok(t.stop) && closed && t.pout < t.stop, overStop: ok(t.stop) && closed && t.pout < t.stop * 0.97 });
  }
  function paintJournal() {
    const T = get(K.trades, []).map(tradeCalc), C = T.filter(t => t.closed).sort((a, b) => (a.dout < b.dout ? -1 : 1)), F = A.fmt;
    const list = $(".ljlist"); if (!list) return;
    TWDom.html(list, T.length ? `<div class="ltblwrap"><table class="mtbl ltbl"><thead><tr><th class="l">商品</th><th>進場</th><th>出場</th><th>股數</th><th>價格</th><th>淨損益</th><th>天數</th><th class="l">理由</th><th></th></tr></thead><tbody>${
      T.slice().sort((a, b) => (a.din < b.din ? 1 : -1)).map(t => `<tr><td class="l nm"><b>${A.esc(nameOf(t.code))}</b><span>${A.esc(t.code)}${t.plan === "N" ? "・沒照計畫" : ""}${ok(t.stop) ? "" : "・沒設停損"}</span></td><td>${A.esc(t.din)}</td><td>${A.esc(t.dout || "持有中")}</td><td>${F(t.qty)}</td><td>${F(t.pin, 2)} → ${t.closed ? F(t.pout, 2) : "—"}</td><td class="${A.tone(t.pnl)}">${t.closed ? A.signed(t.pnl, 0) : "—"}</td><td>${ok(t.days) ? t.days : "—"}</td><td class="l lwhy">${A.esc(t.why)}${t.note ? "<br><span class=sub>" + A.esc(t.note) + "</span>" : ""}</td><td><button type="button" class="lx" data-act="jdel" data-id="${A.esc(t.id)}" aria-label="刪除">×</button></td></tr>`).join("")}</tbody></table></div>` : note("還沒有交易紀錄。"));
    if (!C.length) { TWDom.html($(".ljstat"), note("還沒有已出場的交易。")); TWDom.html($(".ljrule"), note("—")); TWDom.html($(".ljchart"), ""); return; }
    const W = C.filter(t => t.pnl > 0), L = C.filter(t => t.pnl <= 0), gw = W.reduce((a, t) => a + t.pnl, 0), gl = -L.reduce((a, t) => a + t.pnl, 0);
    let streak = 0, worst = 0; C.forEach(t => { streak = t.pnl <= 0 ? streak + 1 : 0; worst = Math.max(worst, streak); });
    const noStop = C.filter(t => !ok(t.stop)), offPlan = C.filter(t => t.plan === "N"), over = C.filter(t => t.overStop);
    const hw = mean(W.map(t => t.days).filter(ok)), hl = mean(L.map(t => t.days).filter(ok));
    const aw = W.length ? gw / W.length : NaN, al = L.length ? gl / L.length : NaN;
    const sum = a => a.reduce((x, t) => x + t.pnl, 0);
    TWDom.html($(".ljstat"), kv("已出場筆數", C.length + (C.length < 20 ? "（少於 20 筆，統計很不穩定）" : ""), C.length < 20 ? "down" : "") +
      kv("總淨損益", A.signed(gw - gl, 0), A.tone(gw - gl)) + kv("勝率", F(W.length / C.length * 100, 1) + "%") +
      kv("平均獲利 / 平均虧損", `${F(aw)} / ${F(al)}（盈虧比 ${ok(aw / al) ? F(aw / al, 2) : "—"}）`) +
      kv("獲利因子", gl ? F(gw / gl, 2) : "無虧損") + kv("每筆期望值", A.signed((gw - gl) / C.length, 0), A.tone(gw - gl)) +
      kv("最長連續虧損", worst + " 筆") + kv("持有天數：賺錢 / 賠錢", `${ok(hw) ? F(hw, 1) : "—"} / ${ok(hl) ? F(hl, 1) : "—"} 天`, ok(hl) && ok(hw) && hl > hw * 1.5 ? "down" : "") +
      kv("沒設停損的交易", `${noStop.length} 筆，合計 ${A.signed(sum(noStop), 0)}`, noStop.length ? "down" : "") +
      kv("沒照計畫的交易", `${offPlan.length} 筆，合計 ${A.signed(sum(offPlan), 0)}`, offPlan.length && sum(offPlan) < 0 ? "down" : "") +
      kv("出場價低於停損 3% 以上", `${over.length} 筆（停損沒有執行）`, over.length ? "down" : ""));
    const rules = [];
    if (ok(hl) && ok(hw) && hl > hw * 1.5) rules.push([`賠錢的交易平均拿 ${F(hl, 0)} 天，賺錢的只拿 ${F(hw, 0)} 天，紀錄顯示「賺了就跑、賠了抱著」（處分效應）。`, "規則：進場同時寫下停損價；收盤跌破就在下一個交易日出場。", "檢核：每月看「出場價低於停損 3% 以上」是否為 0 筆。"]);
    if (noStop.length) rules.push([`${noStop.length} 筆沒有停損價，合計 ${A.signed(sum(noStop), 0)} 元。`, "規則：沒有停損價的交易不下單。", "檢核：日誌裡「沒設停損」的新交易筆數為 0。"]);
    if (offPlan.length && sum(offPlan) < 0) rules.push([`沒照計畫的 ${offPlan.length} 筆合計虧損 ${F(-sum(offPlan))} 元。`, "規則：下單前用一句話寫出理由與失效條件，寫不出來就不買。", "檢核：每週看「沒照計畫」比例是否下降。"]);
    if (ok(aw / al) && aw / al < 1 && W.length / C.length < 0.6) rules.push([`盈虧比 ${F(aw / al, 2)}、勝率 ${F(W.length / C.length * 100, 0)}%，期望值${(gw - gl) < 0 ? "為負" : "偏低"}。`, "規則：只做預期獲利空間至少是停損距離 2 倍的交易（進場前計算）。", "檢核：每筆記錄（目標價−進場價）÷（進場價−停損價）≥ 2。"]);
    const big = Math.max(...C.map(t => t.cost)), smallAvg = mean(C.map(t => t.cost));
    if (big > smallAvg * 2.5) rules.push(["有交易的部位是平均的 2.5 倍以上，單筆虧損會被放大。", "規則：單筆最大虧損（進場−停損）×股數不超過總資產的 1–2%。", "檢核：每筆進場前算出這個數字並寫進心得。"]);
    if (!rules.length) rules.push(["紀錄中沒有看到明顯重複的問題。", "規則：維持現行做法，持續記錄。", "檢核：滿 20 筆後再看一次這頁。"]);
    TWDom.html($(".ljrule"), rules.slice(0, 3).map((r, i) => `<div class="lrule lrise"><b>${i + 1}. ${r[1]}</b><p>${r[0]}</p><p class="sub">${r[2]}</p></div>`).join("") +
      note("以上只根據你輸入的紀錄計算，樣本不足時結論很不可靠；改善紀律可以減少大虧，但不代表一定會提高獲利。"));
    const mx = Math.max(...C.map(t => Math.abs(t.pnl)), 1);
    TWDom.html($(".ljchart"), `<div class="lfig lpnl">${C.map(t => `<div class="lbrow lrise"><span>${A.esc(t.dout.slice(5))} ${A.esc(nameOf(t.code))}</span>${bar(Math.abs(t.pnl), mx, t.pnl > 0 ? "pos" : "neg")}<b class="${A.tone(t.pnl)}">${A.signed(t.pnl, 0)}</b></div>`).join("")}</div>`);
    watchIn(box());
  }

