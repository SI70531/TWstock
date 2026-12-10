  /* ---------------- start ---------------- */
  const stockOptions = () => `<datalist id="twstocks">${A.DB.list.map(s => `<option value="${A.esc(s.code)} ${A.esc(s.name)}"></option>`).join("")}</datalist>`;
  window.TWExtra = {
    /* the codes whose live quotes this file needs while 持股與損益 is open */
    liveCodes: () => { const a = A && A.store.get("twsim", null); return [...new Set([...(A ? holdings().map(h => h.code) : []), ...((a && a.pos) || []).map(p => p.code), ...((a && a.ord) || []).map(o => o.code), (a && a.pick) || ""])].filter(Boolean).slice(0, 70); },
    screenWants, screenReady, screenPass,
  };
  function init() {
    if (A) return;
    A = window.TWDash && window.TWDash.api; if (!A) return;
    A.tech = tech;
    document.body.insertAdjacentHTML("beforeend", `<datalist id="twstocks"></datalist>`);
    buildStockCards(); buildTemp(); bindHold(); mountLog();
    if (A.DB.list.length) onList();
  }
  document.addEventListener("twdash:stock", e => { if (A) { paintSbl(e.detail); resetDiv(e.detail); } });
  function onList() {
    if (!A) return;
    const list = document.getElementById("twstocks"); if (list) list.outerHTML = stockOptions();
    loadTemp(); paintSbl(A.code()); resetDiv(A.code()); mountHold();
    if (logShown()) paintLog();
    /* today's note is read even when 分析 is never opened, so the record has no gaps on days the site is visited */
    A.J(`${A.worker}/tw/premarket`).then(recordPM, () => {});
  }
  document.addEventListener("twdash:list", onList);
  document.addEventListener("twdash:live", () => { if (A && simShown()) { paintSim(); paintQuote(); } });
  document.addEventListener("twdash:ai", e => { if (A) recordAI(e.detail); });
  document.addEventListener("twdash:premarket", e => { if (A) recordPM(e.detail); });
  document.addEventListener("twdash:alertsync", e => { tgState = e.detail; if (A) paintTg(); });
  /* holdings synced from another device, or changed on the page: the size and backup cards keep their own values */
  document.addEventListener("tw:synced", () => { if (A && simShown()) paintSim(); });
  const paintSyncState = () => { const m = simBox() && simBox().querySelector(".simsync"); if (!m) return; const S = window.__twSync; const t = S && (S.ok ? "跨裝置同步：" + new Date(S.ok).toLocaleTimeString("zh-TW", { hour12: false, timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit" }) + " 已同步" : "跨裝置同步失敗：" + S.err); if (m.textContent !== (t || "")) m.textContent = t || ""; };
  document.addEventListener("tw:syncstate", paintSyncState); document.addEventListener("tw:synced", () => setTimeout(paintSyncState, 0));
  /* this file loads after twmain.js, which has usually said "ready" already */
  if (window.TWDash && window.TWDash.api) init(); else document.addEventListener("twdash:ready", init, { once: true });
})();
