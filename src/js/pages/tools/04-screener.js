  /* ================= 股票 → 選股: what twmain.js asks for when a technical condition is chosen ================= */
  /* v: { ma, sig, volx } from the three selects. Returns null while the figures are not there yet. */
  const SCT = { v: null, busy: false, note: "" };
  function screenWants(v) { return !!(v.ma || v.sig || +v.volx > 0 || v.pat || v.fx); }
  /* K-line patterns per stock, worked out once per data day */
  const PATC = { date: "", m: new Map() };
  const patOf = code => { if (PATC.date !== SCT.v.date) { PATC.date = SCT.v.date; PATC.m.clear(); } if (!PATC.m.has(code)) { const b = SCT.v.bars && SCT.v.bars.get(code); PATC.m.set(code, b && b.length > 5 ? window.TWInd.patterns(b) : null); } return PATC.m.get(code); };
  /* v.fx is a parsed formula (window.TWInd.parse); scal: the stock's 本益比, 殖利率, 淨值比 and 營收年增 */
  function screenPass(code, v, scal) {
    const x = SCT.v && SCT.v.map.get(code); if (!x) return false;
    if (v.ma && x[v.ma] !== true) return false;
    if (v.sig && x[v.sig] !== true) return false;
    if (+v.volx > 0 && !(x.volx >= +v.volx)) return false;
    if (v.pat) { const p = patOf(code), a = p && p[v.pat]; if (!a || !a[a.length - 1]) return false; }
    if (v.fx) { const b = SCT.v.bars && SCT.v.bars.get(code); if (!b) return false; try { if (!window.TWInd.test(v.fx, b, scal)) return false; } catch (e) { return false; } }
    return true;
  }
  function screenReady(v, el, repaint) {
    if (!screenWants(v)) return true;
    if (SCT.v && SCT.v.date >= A.DB.date) return true;
    TWDom.html(el, `<p class="sub">${A.esc(SCT.note || "技術條件要先讀最近 61 個交易日的收盤資料。第一次約 3 分鐘，之後只讀新的日期。只含上市股票，收盤價未還原除權息。")}</p>${SCT.busy ? "" : `<button type="button" class="btn xscload">讀取技術資料</button>`}`);
    const b = $(".xscload", el);
    if (b) b.addEventListener("click", async () => {
      SCT.busy = true; SCT.note = "載入中…"; repaint();
      try { SCT.v = await tech((i, n) => { SCT.note = `讀取交易日 ${i}/${n}…`; repaint(); }); SCT.note = ""; }
      catch (e) { SCT.note = e.message || "讀不到技術資料。"; }
      SCT.busy = false; repaint();
    });
    return false;
  }

