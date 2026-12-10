  /* ================= 事件日曆 ================= */
  const ETYPES = ["財報", "月營收", "法說會", "股東會", "除權息", "產品發布", "產業事件", "總經數據", "其他"];
  function viewCal() {
    return `<div class="dcard lrise"><h3>新增事件</h3>
      <div class="lform lcform">
        <input class="in" name="date" type="date" aria-label="日期（不確定就留空＝待確認）">
        <input class="in" name="code" placeholder="代號（選填）" inputmode="numeric" aria-label="代號">
        <select class="in" name="type" aria-label="類型">${ETYPES.map(t => `<option>${t}</option>`).join("")}</select>
        <input class="in" name="title" placeholder="事件" aria-label="事件">
        <input class="in" name="src" placeholder="官方來源連結（公開資訊觀測站、公司 IR）" aria-label="來源">
        <input class="in" name="hyp" placeholder="要驗證的投資假設" aria-label="假設">
        <input class="in" name="upd" placeholder="事件前後要更新的資料" aria-label="要更新的資料">
        <button type="button" class="aigo" data-act="cadd">加入</button>
      </div>
      </div>
      <div class="lgrid2"><div class="dcard lrise"><h3>本週檢查清單</h3><div class="lweek"></div></div><div class="dcard lrise"><h3>全部事件</h3><div class="lcal"></div></div></div>`;
  }
  function paintCal() {
    const E = get(K.events, []), el = $(".lcal"); if (!el) return;
    const t = today(), in7 = new Date(Date.parse(t) + 7 * 864e5).toISOString().slice(0, 10), done = get(K.check, {});
    const sorted = E.slice().sort((a, b) => ((a.date || "9999") < (b.date || "9999") ? -1 : 1));
    const item = e => `<div class="levent lrise ${e.date && e.date < t ? "past" : ""}"><div><b>${e.date ? A.esc(e.date) : "待確認"}</b><span class="ntag">${A.esc(e.type)}</span>${e.code ? `<span class="sub">${A.esc(nameOf(e.code))} ${A.esc(e.code)}</span>` : ""}</div>
      <p>${A.esc(e.title)}</p>${e.hyp ? `<p class="sub">假設：${A.esc(e.hyp)}</p>` : ""}${e.upd ? `<p class="sub">要更新：${A.esc(e.upd)}</p>` : ""}
      ${e.src && /^https?:\/\//.test(e.src) ? `<a class="sub" href="${A.esc(e.src)}" target="_blank" rel="noopener">來源</a>` : `<span class="sub warn">沒有官方來源</span>`}
      ${e.date && e.date < t ? `<div class="lfact"><label>事實結果 <input class="in" data-act="cfact" data-id="${e.id}" value="${A.esc(e.fact || "")}" placeholder="公布了什麼（只寫事實）"></label><label>市場猜測 <input class="in" data-act="cguess" data-id="${e.id}" value="${A.esc(e.guess || "")}" placeholder="媒體或法人的解讀"></label></div>` : ""}
      <button type="button" class="lx" data-act="cdel" data-id="${e.id}" aria-label="刪除">×</button></div>`;
    TWDom.html(el, sorted.length ? sorted.map(item).join("") : note("還沒有事件。可先加入持股的下次月營收與季報日期。"));
    const wk = sorted.filter(e => !e.date || (e.date >= t && e.date <= in7) || (e.date < t && !e.fact));
    const key = e => e.id + ":" + t.slice(0, 8);
    TWDom.html($(".lweek"), wk.length ? wk.map(e => `<label class="lcheck lrise"><input type="checkbox" data-act="ccheck" data-k="${key(e)}" ${done[key(e)] ? "checked" : ""}><span>${!e.date ? "確認日期：" : e.date < t ? "補上結果：" : e.date + "："}${A.esc(e.title)}${e.code ? "（" + A.esc(nameOf(e.code)) + "）" : ""}</span></label>`).join("") +
      note("每週只核對兩件事：事實更新（公告、財報數字）和市場猜測分開寫；不要把事件預設為利多，也不要在沒有證據時猜價格反應。") : note("未來 7 天沒有事件，也沒有待確認或待補結果的項目。"));
  }

