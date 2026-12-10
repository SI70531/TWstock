  /* ================= 技術情境（日線＋週線） ================= */
  function viewTech() {
    return `<div class="dcard lrise"><div class="lhead"><div><h3>技術情境</h3></div>
      <div class="lform lhide"><input class="in lcode" value="${A.esc(A.code())}" aria-label="股票代號" inputmode="numeric"></div></div><p class="sub lwho">分析對象：${A.esc(nameOf(A.code()))} ${A.esc(A.code())}（目前開啟的個股，資料自動讀取）</p>
      <p class="sub lmsg"></p><div class="ltech"></div></div>`;
  }
  function weekly(cs) {
    const out = []; let key = "";
    cs.forEach(c => {
      const d = new Date(iso(c[0]) + "T00:00:00Z"), mon = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
      if (mon !== key) { key = mon; out.push([c[0], c[1], c[2], c[3], c[4], c[5]]); }
      else { const w = out[out.length - 1]; w[0] = c[0]; w[2] = Math.max(w[2], c[2]); w[3] = Math.min(w[3], c[3]); w[4] = c[4]; w[5] += c[5]; }
    });
    return out;
  }
  function regress(v) {
    const n = v.length, xs = v.map((_, i) => i), mx = mean(xs), my = mean(v);
    let b = 0, d = 0; xs.forEach((x, i) => { b += (x - mx) * (v[i] - my); d += (x - mx) ** 2; }); b /= d;
    const a = my - b * mx, res = v.map((y, i) => y - (a + b * i)), ssr = res.reduce((s, r) => s + r * r, 0), sst = v.reduce((s, y) => s + (y - my) ** 2, 0);
    return { a, b, r2: 1 - ssr / sst, sd: sd(res), at: i => a + b * i };
  }
  async function techRun() {
    const code = ($(".lcode").value || "").trim(), msg = $(".lmsg"), out = $(".ltech");
    if (!A.DB.by.get(code)) { msg.textContent = "找不到這個代號（支援上市、上櫃股票與 ETF）。"; return; }
    const cs = await bars(code, 14, (i, n) => { msg.textContent = `讀取日線 ${i}/${n} 個月…`; });
    if (cs.length < 30) { msg.textContent = "日線不足 30 日，無法分析。"; return; }
    const I = A.calc(cs), n = cs.length, i = n - 1, c = cs[i][4], w = weekly(cs), WI = A.calc(w), wi = w.length - 1, d2 = A.dig(c), F = (v, d = d2) => (ok(v) ? A.fmt(v, d) : "無法計算");
    const wma = (k) => (w.length >= k ? mean(w.slice(-k).map(x => x[4])) : NaN), wma10 = wma(10), wma20 = wma(20), wma10p = w.length > 10 ? mean(w.slice(-11, -1).map(x => x[4])) : NaN;
    const reg = regress(cs.slice(-60).map(x => x[4])), slopePct = reg.b / c * 100, k = Math.min(60, n) - 1, chanHi = reg.at(k) + 2 * reg.sd, chanLo = reg.at(k) - 2 * reg.sd;
    const hi = m => Math.max(...cs.slice(-m).map(x => x[2])), lo = m => Math.min(...cs.slice(-m).map(x => x[3]));
    const sup = [["MA20", I.ma20[i]], ["MA60", I.ma60[i]], ["20 日低點", lo(20)], ["60 日低點", n >= 60 ? lo(60) : NaN], ["週線 10MA", wma10], ["趨勢通道下緣", chanLo], ["前 52 週低點", w.length >= 52 ? Math.min(...w.slice(-52).map(x => x[3])) : NaN]].filter(x => ok(x[1]) && x[1] < c).sort((a, b) => b[1] - a[1]);
    const res = [["MA20", I.ma20[i]], ["MA60", I.ma60[i]], ["20 日高點", hi(20)], ["60 日高點", n >= 60 ? hi(60) : NaN], ["週線 10MA", wma10], ["趨勢通道上緣", chanHi], ["前 52 週高點", w.length >= 52 ? Math.max(...w.slice(-52).map(x => x[2])) : NaN]].filter(x => ok(x[1]) && x[1] > c).sort((a, b) => a[1] - b[1]);
    const S1 = sup[0], R1 = res[0], ma20up = I.ma20[i] > I.ma20[i - 5], volR = I.vma20[i] ? cs[i][5] / I.vma20[i] : NaN;
    const bw = I.ma20.map((m, j) => (m && I.bu[j] ? (I.bu[j] - I.bl[j]) / m : null)).filter(x => x != null), bwMed = bw.slice(-120).slice().sort((a, b) => a - b)[Math.floor(Math.min(120, bw.length) / 2)];
    const cond = (t, v) => `<li class="${v === true ? "yes" : v === false ? "no" : "na"}">${t}<em>${v === true ? "目前成立" : v === false ? "目前不成立" : "無法判斷"}</em></li>`;
    const bull = [cond("收盤在 MA20 之上", c > I.ma20[i]), cond("MA20 比 5 日前高（月線上彎）", ma20up), cond("週收盤在週 10MA 之上", ok(wma10) ? w[wi][4] > wma10 : null), cond("MACD 柱狀為正", I.hist[i] > 0)];
    const range = [cond(`收盤介於最近支撐 ${S1 ? F(S1[1]) : "—"} 與壓力 ${R1 ? F(R1[1]) : "—"} 之間`, !!(S1 && R1)), cond("布林通道寬度低於近半年中位數（收斂）", ok(bwMed) ? bw[bw.length - 1] < bwMed : null), cond("60 日趨勢線斜率接近 0（每日 ±0.1% 內）", Math.abs(slopePct) < 0.1)];
    const bear = [cond("收盤在 MA20 之下", c < I.ma20[i]), cond("MA20 比 5 日前低（月線下彎）", !ma20up), cond("週收盤在週 10MA 之下", ok(wma10) ? w[wi][4] < wma10 : null), cond("MACD 柱狀為負", I.hist[i] < 0)];
    const score = h => (h.join("").match(/class="yes"/g) || []).length + " / " + h.length;
    const sc = (title, cls, items, valid, fail, track) => `<div class="lscen ${cls} lrise"><h4>${title}<span>${score(items)} 條件成立</span></h4><ul>${items.join("")}</ul><p><b>成立後的延續訊號：</b>${valid}</p><p><b>失效條件：</b>${fail}</p><p class="sub"><b>要追蹤：</b>${track}</p></div>`;
    const span = Math.min(120, n), show = cs.slice(-span), off = n - span;
    TWDom.html(out, `
      <div class="lgrid2">
        <div>${kv("資料", `${iso(cs[0][0])} 到 ${iso(cs[i][0])}，日線 ${n} 根、週線 ${w.length} 根`)}${kv("收盤", F(c))}
          ${kv("日線均線", `MA5 ${F(I.ma5[i])}・MA20 ${F(I.ma20[i])}・MA60 ${F(I.ma60[i])}`)}${kv("週線均線", `10 週 ${F(wma10)}（${ok(wma10p) ? (wma10 > wma10p ? "上彎" : "下彎") : "無法計算"}）・20 週 ${F(wma20)}`)}
          ${kv("60 日趨勢線", `斜率每日 ${A.signed(slopePct, 2)}%，R² ${A.fmt(reg.r2, 2)}（${reg.r2 < 0.3 ? "趨勢不明顯" : slopePct > 0 ? "上升趨勢" : "下降趨勢"}）`, slopePct > 0 ? "up" : "down")}
          ${kv("日 KD／週 KD", `${A.fmt(I.K[i], 0)}/${A.fmt(I.D[i], 0)}・${w.length >= 9 ? A.fmt(WI.K[wi], 0) + "/" + A.fmt(WI.D[wi], 0) : "無法計算"}`)}
          ${kv("RSI14 日／週", `${F(I.rsi[i], 1)}・${w.length > 15 ? F(WI.rsi[wi], 1) : "無法計算"}`)}${kv("MACD 柱 日／週", `${A.signed(I.hist[i], 2)}・${w.length > 35 ? A.signed(WI.hist[wi], 2) : "無法計算（週線不足 35 根）"}`)}
          ${kv("量能", ok(volR) ? `今日量是 20 日均量 ${A.fmt(volR, 2)} 倍` : "無法計算")}
          ${kv("支撐（由近到遠）", sup.slice(0, 3).map(x => `${F(x[1])} ${x[0]}`).join("、") || "下方無明確支撐")}${kv("壓力（由近到遠）", res.slice(0, 3).map(x => `${F(x[1])} ${x[0]}`).join("、") || "在近期高點之上")}</div>
        <div>${lineSVG([{ v: show.map(x => x[4]), cls: "lc" }, { v: I.ma20.slice(off), cls: "lm20" }, { v: I.ma60.slice(off), cls: "lm60" }, { v: show.map((_, j) => (j >= span - Math.min(60, n) ? reg.at(j - (span - Math.min(60, n))) : null)), cls: "ltr" }], { h: 380, label: "收盤、MA20、MA60 與 60 日趨勢線", fmt: v => A.fmt(v, d2) })}
          <p class="sub"><i class="lg lc"></i>收盤 <i class="lg lm20"></i>MA20 <i class="lg lm60"></i>MA60 <i class="lg ltr"></i>60 日趨勢線（迴歸）</p></div>
      </div>
      <div class="lscens">
        ${sc("偏多情境", "bull", bull, R1 ? `放量（≥ 1.5 倍均量）站上 ${F(R1[1])}（${R1[0]}）` : "維持在近期高點之上", S1 ? `收盤跌破 ${F(S1[1])}（${S1[0]}）` : "收盤跌回 MA20 之下", "日 KD 是否高檔鈍化、週 10MA 是否持續上彎、量能")}
        ${sc("盤整情境", "flat", range, "價格在區間內來回、量縮", `收盤離開 ${S1 ? F(S1[1]) : "支撐"}–${R1 ? F(R1[1]) : "壓力"} 區間且量 ≥ 1.5 倍均量`, "布林通道寬度、區間上下緣的反應")}
        ${sc("偏空情境", "bear", bear, S1 ? `跌破 ${F(S1[1])}（${S1[0]}）後無法站回` : "持續創低", R1 ? `收盤站回 ${F(R1[1])}（${R1[0]}）` : "收盤站回 MA20", "週 10MA 是否下彎、RSI 是否進入 30 以下、法人連續賣超")}
      </div>
      ${note("「條件成立」只描述現在的價格結構，不是預測，也不代表接下來會照這個情境走。週線由日線合成（週一到週五），指標以收盤計算。")}`);
    msg.textContent = ""; watchIn(out); drawIn(out);
  }

