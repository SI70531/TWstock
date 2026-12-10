  /* ================= 總覽: 大盤籌碼溫度 ================= */
  const TP = { margin: null, tech: null, techMsg: "", techBusy: false };
  function paintTemp() {
    const el = $(".xtemp"); if (!el) return;
    if (!A.DB.live) { TWDom.html(el, msg(A.DB.list.length ? "讀不到資料。" : "載入中…")); return; }
    const m = TP.margin, S = (m && m.sum) || {}, T = TP.tech;
    const cell = (name, value, sub, t) => `<div class="xcell"><span>${name}</span><b>${value}</b><i class="${t || ""}">${sub}</i></div>`;
    const cash = S.money, short = S.short;
    let h = cell("融資餘額", cash ? A.fmt(cash.now / 1e5, 0) + " 億" : "—", cash ? `較前一日 ${A.signed((cash.now - cash.prev) / 1e5, 1)} 億` : (m === false ? "讀不到" : "載入中…"), cash ? A.tone(cash.now - cash.prev) : "") +
      cell("融券餘額", short ? A.fmt(short.now) + " 張" : "—", short ? `較前一日 ${A.signed(short.now - short.prev, 0)} 張` : "", short ? A.tone(short.now - short.prev) : "");
    if (T) {
      const all = [...T.map.values()], share = k => { const v = all.filter(x => x[k] != null); return v.length ? v.filter(x => x[k]).length / v.length * 100 : NaN; };
      h += cell("站上月線的股票", A.fmt(share("above20"), 1) + "%", `收盤價高於 MA20・${slash(T.date)}`) + cell("站上季線的股票", A.fmt(share("above60"), 1) + "%", "收盤價高於 MA60");
    } else h += `<div class="xcell"><span>站上月線／季線的比例</span>${TP.techBusy ? `<b>計算中</b><div class="xprog"><i style="width:${TP.techPct || 0}%"></i></div>` : `<button type="button" class="btn" data-xtech>重新計算</button>`}<i>${A.esc(TP.techMsg || "")}</i></div>`;
    TWDom.html(el, h);
    $(".xtempd").textContent = m ? "上市・融資融券 " + slash(m.date) : "上市";
  }
  async function runTempTech() {
    if (TP.techBusy) return;
    TP.techBusy = true; TP.techMsg = "載入中…"; paintTemp();
    try { TP.tech = await tech((i, n) => { TP.techMsg = `讀取交易日 ${i}/${n}`; TP.techPct = Math.round(i / n * 100); paintTemp(); }); }
    catch (e) { TP.techMsg = e.message; }
    TP.techBusy = false; paintTemp();
  }
  async function loadTemp() {
    paintTemp();
    if (!A.DB.live) return;
    try { TP.margin = (await loadMargin()) || false; } catch (e) { TP.margin = false; }
    paintTemp();
    if (!TP.tech) runTempTech();          /* start on its own: a first read takes a few minutes, later ones only fetch the new days */
  }
  function buildTemp() {
    const strip = $("#dpOverview .mstrip"); if (!strip) return;
    const el = document.createElement("div"); el.className = "dcard xtempcard";
    TWDom.html(el, `<div class="bd-h"><h3>大盤籌碼溫度</h3><span class="sub xtempd"></span></div><div class="xtemp"></div>`);
    strip.after(el);
    el.addEventListener("click", e => { if (e.target.closest("[data-xtech]")) runTempTech(); });
    paintTemp();
  }

