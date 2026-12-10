  /* ---------------- 自選股 ---------------- */
  function buildWatch() {
    TWDom.html($("#dpWatch"), `<div class="dcard wsum" hidden></div><div class="dcard mkt wlist"><div class="mwrap"><table class="mtbl ttbl mktab wtbl"><thead><tr><th class="l">商品</th><th>成交價</th><th>漲跌</th><th>漲跌幅</th><th>開盤</th><th>最高</th><th>最低</th><th class="wrngh">日內區間</th><th>成交量</th></tr></thead><tbody class="wgrid"></tbody></table></div></div>`);
    $("#dpWatch").addEventListener("click", e => {
      const c = e.target.closest("tr[data-code], .wpick[data-code]"); if (c) openStock(c.dataset.code, c);
    });
  }
  function paintWatch(animate) {
    const g = $("#dpWatch .wgrid"); if (!g) return;
    const cards = WATCH.map(code => {
      const s = DB.by.get(code);
      const star = "";
      if (!s) return `<tr class="wrow"><td class="l nm"><b>${esc(code)}</b><span>${DB.list.length ? "不在清單中" : "載入中…"}</span></td><td colspan="8"></td></tr>`;
      const d = dig(s.price), t = tone(s.chg), pos = s.high > s.low ? clamp((s.price - s.low) / (s.high - s.low) * 100, 0, 100) : 50;
      return `<tr class="wrow" data-code="${esc(code)}" tabindex="0"><td class="l nm"><b>${esc(s.name)}</b><span>${esc(code)}</span></td>
        <td><span class="pxpill ${t}${s.pct >= 9.4 || s.pct <= -9.4 ? " lim" : ""}">${fmt(s.price, d)}</span></td><td class="${t}">${arrow(s.chg)}${fmt(Math.abs(s.chg), d)}</td><td class="${t} pctc" style="--w:${ok(s.pct) ? Math.min(Math.abs(s.pct) / 10, 1).toFixed(3) : 0}">${pct(s.pct)}</td>
        <td>${fmt(s.open, d)}</td><td>${fmt(s.high, d)}</td><td>${fmt(s.low, d)}</td>
        <td class="wrng"><div class="rngbar"><i class="rngdot" style="left:${pos.toFixed(1)}%"></i></div></td><td class="vol">${fmt(s.vol)}</td>${star}</tr>`;
    });
    TWDom.html(g, cards.join("") || `<tr><td class="mempty" colspan="9">還沒有自選股。</td></tr>`);
    paintWatchSum();
    if (animate && $("#dpWatch").classList.contains("on")) rise($$("tr", g).slice(0, 30), 25);
  }
  /* the watchlist in one line: the average move, how many rose and fell, who leads and who lags */
  function paintWatchSum() {
    const el = $("#dpWatch .wsum"); if (!el) return;
    const got = WATCH.map(c => DB.by.get(c)).filter(s => s && ok(s.pct));
    TWDom.hide(el, got.length < 2);
    if (got.length < 2) return;
    const up = got.filter(s => s.chg > 0).length, dn = got.filter(s => s.chg < 0).length, avg = got.reduce((a, s) => a + s.pct, 0) / got.length;
    const best = got.reduce((a, s) => (s.pct > a.pct ? s : a)), worst = got.reduce((a, s) => (s.pct < a.pct ? s : a));
    const pick = (k, s) => `<button type="button" class="wpick" data-code="${esc(s.code)}"><span>${k}</span><b>${esc(s.name)}</b><em class="${tone(s.pct)}">${pct(s.pct)}</em></button>`;
    el.dataset.tone = tone(avg);
    TWDom.html(el, `<div class="wavg"><span>自選 ${got.length} 檔平均</span><b class="${tone(avg)}">${pct(avg)}</b></div>
      <div class="wmid"><div class="wcount"><em class="up">${up} 漲</em><em class="down">${dn} 跌</em><em>${got.length - up - dn} 平</em></div>${breadthBar(up, got.length - up - dn, dn)}</div>
      <div class="wlead">${pick("領漲", best)}${best !== worst ? pick("落後", worst) : ""}</div>`);
  }
  const breadthBar = (up, flat, down) => `<div class="breadth" role="img" aria-label="上漲 ${up}、平盤 ${flat}、下跌 ${down}"><i class="up" style="flex-grow:${up}"></i><i class="flat" style="flex-grow:${flat}"></i><i class="down" style="flex-grow:${down}"></i></div>`;
  function saveLists() { store.set("twtrade-watch", WATCH); store.set("twtrade-wl", LISTS); }
  function toggleWatch(code, i) {
    i = i || 0;
    const L = LISTS[i];
    LISTS[i] = L.includes(code) ? L.filter(c => c !== code) : L.concat(code);
    WATCH = LISTS[0];
    saveLists();
    if (i === 0) { alertSync(); paintTape(); }
    paintWatch(false);
    if (VIEW.q || /^w[1-5]$/.test(VIEW.preset)) paintTable(false);
  }

