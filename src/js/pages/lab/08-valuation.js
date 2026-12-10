  /* ================= 敏感度（簡易自由現金流折現） ================= */
  const DCF0 = { code: "", rev: 1000, sh: 10, cashN: 0, r: 10, gT: 2, cases: { 保守: { g: 0, m: 8 }, 基準: { g: 8, m: 12 }, 樂觀: { g: 15, m: 15 } } };
  function viewDCF() {
    const d = Object.assign({}, DCF0, get(K.dcf, {}));
    const inp = (n, t, v) => `<label>${t}<input class="in" name="${n}" inputmode="decimal" value="${v}"></label>`;
    return `<div class="dcard lrise"><h3>財報情境與敏感度</h3>
      <div class="lform ldform">${inp("code", "代號（取現價比較，選填）", d.code)}${inp("rev", "最近一年營收（億）", d.rev)}${inp("sh", "流通股數（億股）", d.sh)}${inp("cashN", "淨現金（億，負債多填負數）", d.cashN)}${inp("r", "折現率 %", d.r)}${inp("gT", "第 6 年起永續成長 %", d.gT)}</div>
      <div class="ltblwrap"><table class="mtbl ltbl lcases"><thead><tr><th class="l">情境</th><th>未來 5 年營收年成長 %</th><th>自由現金流率 %（FCF／營收）</th></tr></thead><tbody>
        ${Object.entries(d.cases).map(([k, v]) => `<tr><td class="l">${k}</td><td><input class="in" name="g_${k}" inputmode="decimal" value="${v.g}"></td><td><input class="in" name="m_${k}" inputmode="decimal" value="${v.m}"></td></tr>`).join("")}</tbody></table></div>
      <button type="button" class="aigo" data-act="dgo">計算</button>
      
      <div class="ldcf"></div></div>`;
  }
  function dcfVal(d, g, m, r, gT) {
    let rev = d.rev, pv = 0, fcf = 0;
    for (let y = 1; y <= 5; y++) { rev *= 1 + g / 100; fcf = rev * m / 100; pv += fcf / (1 + r / 100) ** y; }
    if (r <= gT) return NaN;
    const tv = fcf * (1 + gT / 100) / ((r - gT) / 100), pvT = tv / (1 + r / 100) ** 5;
    return { ps: (pv + pvT + d.cashN) / d.sh, tvShare: pvT / (pv + pvT) * 100 };
  }
  function dcfRun() {
    const f = n => parseFloat(($(`.dcard [name="${n}"]`) || {}).value), d = { code: ($(`.dcard [name="code"]`).value || "").trim(), rev: f("rev"), sh: f("sh"), cashN: f("cashN") || 0, r: f("r"), gT: f("gT"), cases: {} };
    Object.keys(DCF0.cases).forEach(k => { d.cases[k] = { g: f("g_" + k), m: f("m_" + k) }; });
    const out = $(".ldcf");
    if (![d.rev, d.sh, d.r, d.gT].every(ok) || d.sh <= 0) { TWDom.html(out, note("營收、股數、折現率與永續成長率都要填。")); return; }
    set(K.dcf, d);
    const px = d.code && A.DB.by.get(d.code) ? A.DB.by.get(d.code).price : NaN, res = Object.entries(d.cases).map(([k, c]) => [k, c, dcfVal(d, c.g, c.m, d.r, d.gT)]);
    const mx = Math.max(...res.map(x => (x[2] && ok(x[2].ps) ? x[2].ps : 0)), ok(px) ? px : 0);
    const base = d.cases["基準"], rs = [-2, -1, 0, 1, 2].map(x => d.r + x), gs = [-4, -2, 0, 2, 4].map(x => base.g + x);
    const grid = `<table class="lheat lgrid"><tr><th>折現率＼成長</th>${gs.map(g => `<th>${A.fmt(g, 0)}%</th>`).join("")}</tr>${rs.map(r => `<tr><th>${A.fmt(r, 1)}%</th>${gs.map(g => { const v = dcfVal(d, g, base.m, r, d.gT); const p = v && ok(v.ps) ? v.ps : NaN; return `<td data-v style="--a:${ok(p) && ok(px) ? Math.min(1, Math.abs(p / px - 1)).toFixed(2) : 0}" class="${ok(p) && ok(px) && p < px ? "neg" : ""}">${ok(p) ? A.fmt(p, 0) : "—"}</td>`; }).join("")}</tr>`).join("")}</table>`;
    /* the most sensitive input: ±10% change of each base input, effect on value */
    const b0 = dcfVal(d, base.g, base.m, d.r, d.gT).ps, sens = [["營收成長 ±2 個百分點", dcfVal(d, base.g + 2, base.m, d.r, d.gT).ps - dcfVal(d, base.g - 2, base.m, d.r, d.gT).ps],
      ["現金流率 ±2 個百分點", dcfVal(d, base.g, base.m + 2, d.r, d.gT).ps - dcfVal(d, base.g, base.m - 2, d.r, d.gT).ps], ["折現率 ±1 個百分點", dcfVal(d, base.g, base.m, d.r - 1, d.gT).ps - dcfVal(d, base.g, base.m, d.r + 1, d.gT).ps],
      ["永續成長 ±0.5 個百分點", dcfVal(d, base.g, base.m, d.r, d.gT + 0.5).ps - dcfVal(d, base.g, base.m, d.r, d.gT - 0.5).ps]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    TWDom.html(out, `<div class="lgrid2"><div class="lfig">${res.map(([k, c, v]) => `<div class="lbrow lrise"><span>${k}（成長 ${c.g}%、FCF 率 ${c.m}%）</span>${bar(v && ok(v.ps) ? v.ps : 0, mx, k === "保守" ? "neg" : k === "樂觀" ? "pos" : "")}<b>${v && ok(v.ps) ? A.fmt(v.ps, 1) : "—"}</b></div>`).join("")}
        ${ok(px) ? `<div class="lbrow lrise"><span>現價 ${A.esc(d.code)}</span>${bar(px, mx, "cash")}<b>${A.fmt(px, A.dig(px))}</b></div>` : ""}
        ${kv("基準情境中終值占比", ok(b0) ? A.fmt(dcfVal(d, base.g, base.m, d.r, d.gT).tvShare, 0) + "%（越高越依賴遠期假設）" : "—")}</div>
        <div><h3 class="lsub">最敏感的變數（基準情境，每股價值變動）</h3>${sens.map(([k, v]) => kv(k, ok(v) ? A.fmt(Math.abs(v), 1) + " 元" : "—")).join("")}</div></div>
      <h3 class="lsub">基準情境：折現率 × 營收成長的每股價值${ok(px) ? "（顏色越深＝離現價越遠，紅框＝低於現價）" : ""}</h3><div class="lfig">${grid}</div>
      ${note("公式：每年 FCF＝營收×FCF 率，前 5 年逐年折現；第 5 年後用永續成長模型 FCF×(1+g)/(r−g) 求終值再折現；加淨現金後除以股數。三種情境是假設不是預測，這裡也不替它們指定機率。資本支出已包含在自由現金流率裡；若公司正在大量擴產，FCF 率可能暫時很低。")}`);
    watchIn(out); drawIn(out);
  }

