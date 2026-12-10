  /* ---------------- start ---------------- */
  buildOverview(); buildWatch(); buildStock();
  note(); paintIdx(); paintStrip(); paintTable(false); paintWatch(false); paintHead();
  let saved = null; try { saved = sessionStorage.getItem("twdash-tab"); } catch (e) {}
  requestAnimationFrame(() => {
    if (/^#(stock\/[0-9A-Z]{4,6}(\/[a-z]+)?(\?.*)?|\/?dp\w+(\/[a-z]+)?(\?.*)?)$/.test(location.hash)) { navGo(location.hash); try { history.replaceState({ tw: 1, p: cur, code: CODE }, "", navHash()); } catch (e) {} }
    else { navLock = true; open(saved || "dpOverview", false); navLock = false; try { history.replaceState({ tw: 1, p: cur, code: CODE }, "", navHash()); } catch (e) {} }
  });
  window.TWDash = { replay: () => open(cur, false),
    /* shared with the 研究室 tab (assets/twlab.js) */
    api: { chartC: () => KV.c, listCodes: () => LISTS[listIdx()].slice(), canSort: () => /^w[1-5]$/.test(VIEW.preset) && VIEW.key === "ord" && !VIEW.q,
      setOrder: codes => { const i = listIdx(); LISTS[i] = codes.slice(); WATCH = LISTS[0]; saveLists(); if (i === 0) { alertSync(); paintTape(); } paintWatch(false); paintTable(false); },
      groupMovers: () => { const seen = new Map(); GROUPS.forEach(([n, cs]) => cs.forEach(c => { const x = DB.by.get(c); if (x && x.price > 0 && ok(x.pct) && !seen.has(c)) seen.set(c, { s: x, g: n }); })); const a = [...seen.values()].sort((p, q) => q.s.pct - p.s.pct); return { up: a.slice(0, 8), down: a.slice(-8).reverse() }; },
      rowStar: code => { const i = listIdx(), had = LISTS[i].includes(code); toggleWatch(code, i); return !had; }, goBackNow: () => { const b = $("#dpStock .sback"); if (b && !TWDom.hidden(b)) b.click(); return !!(b && !TWDom.hidden(b)); }, whyOf, paintHeat, gpPaint, instLoad, ftLoad, paintStreak, heatGroups, heatTip, heatFocus, segMark, DB, FUND, CHIP, IDX, HIST, calc, sma, histMonth, loadHist, loadFund, loadChip, monthsBack, facts: code => { const h = HIST.get(code); if (!h) return null; const k = CODE; CODE = code; try { return facts(h.cs); } finally { CODE = k; } },
      refresh: () => Promise.all([rtPoll(), pmLoad(), pmLoad(true), clLoad()]).then(() => open(cur, true)),
      subRoute, navSync, navPush, palOpen, palClose, ind2Dialog, rtPoll, quoteNow, quoteNote, rtDay: () => DB.rtDay || "",
      tick: k => CH[k + ":tick"], store, worker: WORKER, openTab: p => open(p, true), lstSub: k => lstSub(k, true), tabNow: () => cur, ixk: () => IXV.k, openStock: code => openStock(code), toast: (code, lv) => { const x = DB.by.get(code); if (x) toast(x, lv); }, code: () => CODE, watch: () => WATCH.slice(), J, num, esc, fmt, signed, pct, tone, dig, wait, rise } };
  document.dispatchEvent(new Event("twdash:ready"));

  (async () => {
    try { await loadList(); } catch (e) { DB.failed = true; setList([], false, ""); }
    note(); paintTable(true); paintStrip(); paintWatch(true); paintHead(); paintHeat(true); paintTape();
    if (cur === "dpStock") setStock(CODE, true);
    loadFlags();
    document.dispatchEvent(new Event("twdash:list"));
    alertSync();
    if (DB.live) {
      paintIdx();
      loadMarket().then(() => { paintIdx(); paintStrip(); if (cur === "dpOverview") drawSpark(); setTimeout(loadStreak, 800); }, () => {});
      rtLoop();
    } else paintIdx();
  })();
})();
