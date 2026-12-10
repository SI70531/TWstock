  /* ================= 損益日曆 ================= */
  function viewPnl() {
    const H = get(K.hold, []);
    return `<div class="dcard lrise"><h3>損益日曆</h3>${H.length ? `<p class="sub lwho">依「持股風險」裡的 ${H.length} 檔持股股數，用每日收盤價變動計算（不含手續費與股利）。</p>` : `<p class="sub lwho">沒有資料：請先到「持股風險」輸入持股。</p>`}
      <p class="sub lmsg"></p><div class="lpnl"></div><div class="lpnld"></div></div>`;
  }
  async function pnlRun() {
    const H = get(K.hold, []).filter(h => ok(h.shares) && h.shares > 0), msg = $(".lmsg"), out = $(".lpnl"); if (!H.length || !out) return;
    const daily = {};   /* date → { total, by: [[code, amount]] } */
    for (let n = 0; n < H.length; n++) {
      const h = H[n]; msg.textContent = `讀取日線 ${n + 1}/${H.length}…`;
      let cs = []; try { cs = await bars(h.code, 3); } catch (e) {}
      for (let i = 1; i < cs.length; i++) { const d = cs[i][0], amt = (cs[i][4] - cs[i - 1][4]) * h.shares; const o = (daily[d] = daily[d] || { total: 0, by: [] }); o.total += amt; o.by.push([h.code, amt]); }
    }
    const days = Object.keys(daily).sort(); if (!days.length) { msg.textContent = "沒有資料。"; return; }
    msg.textContent = "";
    const fmtM = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(v)).toLocaleString("zh-TW"), mx = Math.max(1, ...days.map(d => Math.abs(daily[d].total)));
    const months = [...new Set(days.map(d => d.slice(0, 6)))].slice(-2);
    TWDom.html(out, months.map(ym => {
      const y = +ym.slice(0, 4), m = +ym.slice(4, 6), first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), dim = new Date(Date.UTC(y, m, 0)).getUTCDate(), tot = days.filter(d => d.startsWith(ym)).reduce((t, d) => t + daily[d].total, 0);
      let cells = "<i></i>".repeat(first);
      for (let d = 1; d <= dim; d++) { const k = ym + String(d).padStart(2, "0"), o = daily[k]; cells += o ? `<button type="button" class="pnlc ${o.total >= 0 ? "up" : "down"}" data-d="${k}" style="--a:${(0.18 + Math.abs(o.total) / mx * 0.72).toFixed(2)}"><b>${d}</b><span>${fmtM(o.total)}</span></button>` : `<i class="pnlx">${d}</i>`; }
      return `<div class="pnlm lrise"><div class="pnlh"><b>${y}/${m}</b><span class="${A.tone(tot)}">本月 ${fmtM(tot)} 元</span></div><div class="pnlw">${"日一二三四五六".split("").map(w => `<i>${w}</i>`).join("")}</div><div class="pnlg">${cells}</div></div>`;
    }).join(""));
    out.onclick = e => { const b = e.target.closest("[data-d]"); if (!b) return; const o = daily[b.dataset.d], d = b.dataset.d;
      TWDom.html($(".lpnld"), `<div class="pnldet"><b>${d.slice(4, 6)}/${d.slice(6)}　合計 <span class="${A.tone(o.total)}">${fmtM(o.total)} 元</span></b>${o.by.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).map(([c, v]) => `<div><span>${A.esc(nameOf(c))} ${A.esc(c)}</span><em class="${A.tone(v)}">${fmtM(v)}</em></div>`).join("")}</div>`); };
    A.rise($$(".pnlm", out), 80);
  }

