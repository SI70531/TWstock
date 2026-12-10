  /* ================= 持股風險 ================= */
  function viewHold() {
    const H = get(K.hold, []), cash = +get(K.cash, 0) || 0, P = prefs();
    return `
      <div class="dcard lrise"><h3>我的持股（只存在這台裝置的瀏覽器，不上傳）</h3>
        <div class="lform lhform">
          <input class="in" name="code" placeholder="代號 2330" inputmode="numeric" aria-label="代號">
          <input class="in" name="shares" placeholder="股數（1 張 = 1000）" inputmode="numeric" aria-label="股數">
          <input class="in" name="cost" placeholder="總成本（含手續費，元）" inputmode="decimal" aria-label="總成本">
          <input class="in" name="px" placeholder="現價（選填，查不到才填）" inputmode="decimal" aria-label="手動現價">
          <input class="in" name="ind" placeholder="產業（選填）" aria-label="產業">
          <button type="button" class="aigo" data-act="hadd">加入／更新</button>
        </div>
        <div class="lform lhform2">
          <label>現金 <input class="in" name="cash" inputmode="decimal" value="${cash || ""}" placeholder="0"></label>
          <label>可承受損失 % <input class="in" name="tol" inputmode="decimal" value="${P.tol}"></label>
          <label>單檔上限 % <input class="in" name="cap" inputmode="decimal" value="${get(K.pref, {}).cap || 25}"></label>
          <button type="button" class="btn" data-act="hcsv">匯出 CSV</button>
          <label class="btn lfile">匯入 CSV<input type="file" accept=".csv,text/csv" data-act="hin" hidden></label>
        </div>
        <div class="lhtable">${H.length ? "" : note("還沒有持股。輸入代號、股數與總成本（券商庫存的「總成本」或付出的金額）。")}</div>
      </div>
      <div class="lgrid2">
        <div class="dcard lrise"><h3>集中度</h3><div class="lconc">${note("加入持股後顯示。")}</div></div>
        <div class="dcard lrise"><h3>產業分布</h3><div class="lind">${note("加入持股後顯示。")}</div></div>
      </div>
      <div class="dcard lrise"><div class="lhead"><div><h3>相關性、β 與壓力測試</h3></div>
        <button type="button" class="aigo" data-act="hrisk" ${H.length ? "" : "disabled"}>計算</button></div>
        <p class="sub lmsg"></p><div class="lrisk"></div></div>`;
  }
  function holdRows() {
    const H = get(K.hold, []), cash = +get(K.cash, 0) || 0;
    const rows = H.map(h => { const px = priceOf(h), mv = ok(px) ? px * h.shares : NaN; return Object.assign({}, h, { manualPx: h.px, name: nameOf(h.code), px, mv, pnl: mv - h.cost, ret: (mv / h.cost - 1) * 100, ind: industryOf(h.code, h.ind) }); });
    const total = rows.reduce((a, r) => a + (ok(r.mv) ? r.mv : 0), 0) + cash;
    rows.forEach(r => { r.w = total ? r.mv / total * 100 : NaN; });
    return { rows, cash, total };
  }
  function paintHold() {
    const el = $(".lhtable"); if (!el) return;
    const { rows, cash, total } = holdRows();
    if (!rows.length) return;
    const cost = rows.reduce((a, r) => a + r.cost, 0), mv = rows.reduce((a, r) => a + (ok(r.mv) ? r.mv : 0), 0), F = A.fmt;
    TWDom.html(el, `<div class="ltblwrap"><table class="mtbl ltbl"><thead><tr><th class="l">商品</th><th>股數</th><th>現價</th><th>市值</th><th>成本</th><th>損益</th><th>報酬率</th><th>權重</th><th></th></tr></thead><tbody>
      ${rows.map(r => `<tr class="lrise"><td class="l nm"><b>${A.esc(r.name)}</b><span>${A.esc(r.code)}・${A.esc(r.ind)}${!ok(r.px) ? "・查無價格" : ok(r.manualPx) && r.manualPx > 0 ? "・手動價" : ""}</span></td>
        <td>${F(r.shares)}</td><td>${ok(r.px) ? F(r.px, A.dig(r.px)) : "—"}</td><td>${F(r.mv)}</td><td>${F(r.cost)}</td><td class="${A.tone(r.pnl)}">${A.signed(r.pnl, 0)}</td><td class="${A.tone(r.ret)}">${A.pct(r.ret)}</td><td>${ok(r.w) ? F(r.w, 1) + "%" : "—"}</td>
        <td><button type="button" class="lx" data-act="hdel" data-code="${A.esc(r.code)}" aria-label="刪除 ${A.esc(r.name)}">×</button></td></tr>`).join("")}
      </tbody><tfoot><tr><td class="l">合計（含現金 ${F(cash)}）</td><td></td><td></td><td>${F(mv)}</td><td>${F(cost)}</td><td class="${A.tone(mv - cost)}">${A.signed(mv - cost, 0)}</td><td class="${A.tone(mv - cost)}">${A.pct((mv / cost - 1) * 100)}</td><td>${F(total)}</td><td></td></tr></tfoot></table></div>
      ${note("股價用證交所最新收盤（盤中為即時價）。興櫃股票在這裡查不到價格，請在「現價」欄手動填。損益未扣賣出時的手續費與證交稅。")}`);
    /* concentration */
    const ws = rows.filter(r => ok(r.w)).map(r => r.w / 100).concat(total ? [cash / total] : []);
    const hhi = rows.filter(r => ok(r.w)).reduce((a, r) => a + (r.w / 100) ** 2, 0), top = rows.filter(r => ok(r.w)).sort((a, b) => b.w - a.w);
    const cap = +(get(K.pref, {}).cap || 25), over = top.filter(r => r.w > cap);
    const losers = rows.filter(r => r.ret <= -30);
    TWDom.html($(".lconc"), kv("最大單一持股", top[0] ? `${A.esc(top[0].name)} ${A.fmt(top[0].w, 1)}%` : "—", top[0] && top[0].w > cap ? "down" : "") +
      kv("前三大合計", A.fmt(top.slice(0, 3).reduce((a, r) => a + r.w, 0), 1) + "%") +
      kv("有效持股數（1/HHI）", hhi ? A.fmt(1 / hhi, 1) + " 檔" : "—") + kv("現金比例", total ? A.fmt(cash / total * 100, 1) + "%" : "—") +
      kv("超過單檔上限 " + cap + "%", over.length ? over.map(r => A.esc(r.name)).join("、") : "無", over.length ? "down" : "") +
      kv("虧損超過 30% 的持股", losers.length ? losers.map(r => `${A.esc(r.name)} ${A.pct(r.ret)}`).join("、") : "無", losers.length ? "down" : "") +
      (losers.length ? note("虧損很深的持股，值得回到交易日誌檢查：當初的停損條件是什麼？論點是否已經失效？這是檢查清單，不是賣出建議。") : ""));
    const by = new Map(); rows.forEach(r => { if (ok(r.w)) by.set(r.ind, (by.get(r.ind) || 0) + r.w); });
    if (total && cash) by.set("現金", cash / total * 100);
    const list = [...by].sort((a, b) => b[1] - a[1]), mx = list.length ? list[0][1] : 1;
    TWDom.html($(".lind"), `<div class="lfig">${list.map(([k, v]) => `<div class="lbrow lrise"><span>${A.esc(k)}</span>${bar(v, mx, k === "現金" ? "cash" : "")}<b>${A.fmt(v, 1)}%</b></div>`).join("")}</div>` +
      (list[0] && list[0][0] !== "現金" && list[0][1] > 40 ? note(`「${A.esc(list[0][0])}」占 ${A.fmt(list[0][1], 0)}%：同產業的股票常一起漲跌，分散效果比檔數看起來小。`) : ""));
    watchIn(box());
  }
  async function holdRisk() {
    const msg = $(".lmsg"), out = $(".lrisk"), { rows, cash, total } = holdRows(), P = prefs();
    const live = rows.filter(r => ok(r.mv));
    if (!live.length) { msg.textContent = "沒有可計算市值的持股。"; return; }
    const codes = [...new Set(live.map(r => r.code).concat(["0050"]))], series = new Map();
    for (let i = 0; i < codes.length; i++) {
      msg.textContent = `讀取日線 ${i + 1}/${codes.length}（${nameOf(codes[i])}）… 第一次會比較久，之後有快取。`;
      series.set(codes[i], await bars(codes[i], 6));
    }
    const rets = code => { const cs = series.get(code) || [], m = new Map(); for (let i = 1; i < cs.length; i++) m.set(cs[i][0], cs[i][4] / cs[i - 1][4] - 1); return m; };
    const R = new Map(codes.map(c => [c, rets(c)])), mk = R.get("0050");
    const pair = (a, b) => { const x = [], y = []; a.forEach((v, d) => { if (b.has(d)) { x.push(v); y.push(b.get(d)); } }); return [x, y]; };
    const corr = (a, b) => { const [x, y] = pair(a, b); if (x.length < 20) return NaN; const mx = mean(x), my = mean(y); let c = 0, vx = 0, vy = 0; x.forEach((v, i) => { c += (v - mx) * (y[i] - my); vx += (v - mx) ** 2; vy += (y[i] - my) ** 2; }); return c / Math.sqrt(vx * vy); };
    const beta = a => { const [x, y] = pair(a, mk); if (x.length < 20) return NaN; const mm = mean(y), ma = mean(x); let c = 0, v = 0; x.forEach((r, i) => { c += (r - ma) * (y[i] - mm); v += (y[i] - mm) ** 2; }); return c / v; };
    const vol = a => sd([...a.values()]) * Math.sqrt(250) * 100;
    live.forEach(r => { r.beta = beta(R.get(r.code)); r.vol = vol(R.get(r.code)); });
    const shock = -0.2, tolAmt = total * P.tol / 100;
    const loss = (rs, ex) => rs.reduce((a, r) => a + r.mv * (ex ? Math.min(1, Math.max(-1, (ok(r.beta) ? Math.max(r.beta, 0.5) : 1) * shock)) : shock), 0);
    const portBeta = live.reduce((a, r) => a + (ok(r.beta) ? r.beta : 1) * r.mv, 0) / total;
    /* plans: as is / cap each holding / scale every holding down until the β-stress loss fits the tolerated loss */
    const cap = +(get(K.pref, {}).cap || 25) / 100, costRate = r => (P.fee * P.disc + taxOf(r.code)) / 100;
    const planCap = live.map(r => Object.assign({}, r, { mv: Math.min(r.mv, total * cap) }));
    const l0 = -loss(live, true), f = l0 > tolAmt && l0 ? tolAmt / l0 : 1, planTol = live.map(r => Object.assign({}, r, { mv: r.mv * f }));
    const plan = (name, rs, why) => { const sold = live.reduce((a, r, i) => a + (r.mv - rs[i].mv) * costRate(r), 0), invested = rs.reduce((a, r) => a + r.mv, 0), sl = -loss(rs, true);
      return `<tr class="lrise"><td class="l"><b>${name}</b><span class="sub"> ${why}</span></td><td>${A.fmt((total - invested) / total * 100, 1)}%</td><td>${A.fmt(Math.max(...rs.map(r => r.mv)) / total * 100, 1)}%</td><td class="down">−${A.fmt(sl)}</td><td>${A.fmt(sl / total * 100, 1)}%</td><td>${A.fmt(sold)}</td></tr>`; };
    const hm = live.map(r => r.code);
    TWDom.html(out, `
      <div class="ltblwrap"><table class="mtbl ltbl"><thead><tr><th class="l">商品</th><th>β（對 0050）</th><th>年化波動</th><th>權重</th><th>跌 20%×β 損失</th></tr></thead><tbody>
      ${live.map(r => `<tr class="lrise"><td class="l nm"><b>${A.esc(r.name)}</b><span>${A.esc(r.code)}</span></td><td>${ok(r.beta) ? A.fmt(r.beta, 2) : "無法計算"}</td><td>${ok(r.vol) ? A.fmt(r.vol, 0) + "%" : "—"}</td><td>${A.fmt(r.w, 1)}%</td><td class="down">−${A.fmt(-r.mv * Math.max(-1, (ok(r.beta) ? Math.max(r.beta, 0.5) : 1) * shock))}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="lgrid2">
        <div>${kv("組合 β（現金 β=0）", A.fmt(portBeta, 2))}${kv("市場跌 20%，每檔同跌 20%", "−" + A.fmt(-loss(live, false)) + "（" + A.fmt(-loss(live, false) / total * 100, 1) + "%）", "down")}${kv("市場跌 20%，依 β 調整", "−" + A.fmt(l0) + "（" + A.fmt(l0 / total * 100, 1) + "%）", "down")}${kv("可承受損失 " + P.tol + "%", A.fmt(tolAmt) + (l0 > tolAmt ? "，壓力損失超過" : "，在範圍內"), l0 > tolAmt ? "down" : "up")}</div>
        <div class="lfig">${hm.length > 1 ? `<table class="lheat"><tr><th></th>${hm.map(c => `<th>${A.esc(c)}</th>`).join("")}</tr>${hm.map(a => `<tr><th>${A.esc(a)}</th>${hm.map(b => { const v = a === b ? 1 : corr(R.get(a), R.get(b)); return `<td data-v style="--a:${ok(v) ? Math.abs(v).toFixed(2) : 0}" class="${v < 0 ? "neg" : ""}">${ok(v) ? A.fmt(v, 2) : "—"}</td>`; }).join("")}</tr>`).join("")}</table>` : note("只有一檔，沒有相關性可算。")}</div>
      </div>
      <h3 class="lsub">再平衡方案比較（不保證避開虧損）</h3>
      <div class="ltblwrap"><table class="mtbl ltbl"><thead><tr><th class="l">方案</th><th>現金</th><th>最大單檔</th><th>壓力損失</th><th>占總資產</th><th>賣出成本</th></tr></thead><tbody>
        ${plan("A 維持現狀", live, "")}${plan("B 單檔上限 " + Math.round(cap * 100) + "%", planCap, "超出部分轉現金")}${plan("C 壓到可承受損失內", planTol, f < 1 ? `每檔等比例減到 ${A.fmt(f * 100, 0)}%` : "現狀已在範圍內")}
      </tbody></table></div>
      ${note(`限制：β 與相關係數只用最近約 ${A.fmt(mean(live.map(r => (series.get(r.code) || []).length)), 0)} 個交易日；市場急跌時相關性通常會升高，實際跌幅可能比估計更大。β 低於 0.5 以 0.5 計。0050 只是大盤的近似。賣出成本 = 賣出金額 ×（手續費 ${P.fee}%×${P.disc} 折 + 證交稅）。這是風險比較，不是買賣建議；賣出虧損部位會把帳面虧損變成實現虧損，要先回到你的投資論點判斷。`)}`);
    msg.textContent = "完成。資料日期到 " + (series.get("0050") || []).slice(-1).map(c => iso(c[0]))[0];
    watchIn(out); drawIn(out);
  }

