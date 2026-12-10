  /* ================= 同業比較 ================= */
  function viewPeer() {
    const H = get(K.hold, []).map(h => h.code), def = get(K.peers, H.length ? H.join(" ") : "2330 2303 2454 3711 2379");
    return `<div class="dcard lrise"><div class="lhead"><div><h3>同業估值比較</h3></div>
      <div class="lform lhide"><input class="in lpeers" value="${A.esc(def)}" aria-label="代號清單"></div></div><p class="sub lwho">同業：自動挑出和目前個股同產業、成交值最大的幾檔。</p>
      <p class="sub lmsg"></p><div class="lpeer"></div></div>`;
  }
  async function peerRun() {
    const codes = [...new Set(($(".lpeers").value || "").split(/[\s,，、]+/).filter(Boolean))].slice(0, 15), msg = $(".lmsg"), out = $(".lpeer");
    set(K.peers, codes.join(" "));
    msg.textContent = "讀取估值與產業資料…"; await Promise.all([A.loadFund(), loadIndustry()]);
    const rows = codes.map(c => { const s = A.DB.by.get(c), f = (A.FUND.map && A.FUND.map.get(c)) || {}; return { c, name: s ? s.name : "（查無）", px: s ? s.price : NaN, ind: industryOf(c), pe: f.pe, pb: f.pb, yld: f.yld, yoy: f.yoy, ym: f.ym }; });
    const med = k => { const v = rows.map(r => r[k]).filter(x => ok(x) && x > 0).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : NaN; };
    const M = { pe: med("pe"), pb: med("pb"), yld: med("yld"), yoy: med("yoy") }, F = (v, d = 2) => (ok(v) && v !== 0 ? A.fmt(v, d) : "缺");
    const inds = [...new Set(rows.map(r => r.ind))];
    const cell = (v, m, d, inv) => `<td class="${ok(v) && v && ok(m) ? ((inv ? v < m : v > m) ? "lhi" : "") : "lmiss"}">${F(v, d)}</td>`;
    TWDom.html(out, `<div class="ltblwrap"><table class="mtbl ltbl"><thead><tr><th class="l">公司</th><th class="l">產業</th><th>股價</th><th>本益比</th><th>股價淨值比</th><th>殖利率 %</th><th>營收年增 %</th><th class="l">營收月份</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="lrise"><td class="l nm"><b>${A.esc(r.name)}</b><span>${A.esc(r.c)}</span></td><td class="l">${A.esc(r.ind)}</td><td>${ok(r.px) ? A.fmt(r.px, A.dig(r.px)) : "缺"}</td>${cell(r.pe, M.pe, 1, true)}${cell(r.pb, M.pb, 2, true)}${cell(r.yld, M.yld, 2)}${cell(r.yoy, M.yoy, 1)}<td class="l">${A.esc(r.ym || "缺")}</td></tr>`).join("")}
      <tr><td class="l"><b>中位數</b></td><td></td><td></td><td>${F(M.pe, 1)}</td><td>${F(M.pb, 2)}</td><td>${F(M.yld, 2)}</td><td>${F(M.yoy, 1)}</td><td></td></tr></tbody></table></div>
      ${inds.length > 1 ? `<div class="lwarn lrise"><p>清單裡有 ${inds.length} 個產業（${inds.map(A.esc).join("、")}），商業模式與獲利結構不同，估值倍數不能直接比較。</p></div>` : ""}
      ${note("標色＝優於清單中位數（本益比、淨值比較低；殖利率、營收年增較高）。「缺」＝證交所沒有提供，常見原因：虧損（本益比不計算）、ETF、上櫃股票。本益比用近四季 EPS，低本益比可能代表市場預期獲利下滑，不等於便宜；需要再查毛利率、負債與會計口徑才能判斷是否可比（可到「提示詞」#9 帶著這張表請 Claude 深入）。")}`);
    msg.textContent = `資料日期：估值 ${A.DB.date ? iso(A.DB.date) : "—"}。`; watchIn(out); drawIn(out);
  }

  async function autoPeers() {
    const cur = A.code(); await loadIndustry();
    const ind = industryOf(cur), val = s => (s.price || 0) * (s.vol || 0);
    let list = ind === "未知" || ind === "ETF" ? [] : A.DB.list.filter(s => /^\d{4}$/.test(s.code) && s.code !== cur && industryOf(s.code) === ind).sort((a, b) => val(b) - val(a)).slice(0, 7).map(s => s.code);
    const codes = [cur, ...(list.length ? list : "2330 2303 2454 3711 2379".split(" ").filter(c => c !== cur))];
    $(".lpeers").value = codes.join(" "); peerRun();
  }

