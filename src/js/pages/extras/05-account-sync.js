  /* ================= the same data on every device of one account: holdings, cash, trades, alerts, watchlists (stored in the Worker under the account's login code) ================= */
  function syncInit() {
    /* every key of the owner's own data (watchlists, holdings, trades, alerts, simulated account, compare and screener picks, settings) — not the caches */
    const SKIP = /^(twh:|twinst-|twdash-m-|twlog-(?!ai$|pm$)|twstock-device|tw-sync|twmain-calc|twlab-backup-at|tw\.sbhide|twtrade-wl-seed|twres:|twbs$|twarch-close|twintro|twres)/, WATCHK = new Set(["twtrade-watch", "twtrade-wl"]);
    const mine = k => /^tw/.test(k) && !SKIP.test(k), TK = "tw-sync-t", SK = "tw-sync-seen";
    const rd = k => { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } }, wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const url = A.worker + "/tw/sync"; let pushT = 0, busy = false;
    const post = body => TWDom.fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-TW": "1" }, body: JSON.stringify(body) }).then(r => r.json());
    const raw = A.store.set.bind(A.store);
    A.store.set = (k, v) => { raw(k, v); if (mine(k)) { clearTimeout(pushT); pushT = setTimeout(sync, 1500); } };
    async function sync() {
      if (window.twAcct && !window.twAcct.get()) return;   /* no account yet: nothing goes up or comes down */
      if (busy) { clearTimeout(pushT); pushT = setTimeout(sync, 1500); return; } busy = true;
      try {
        const first = localStorage.getItem(SK) == null, t = rd(TK), seen = rd(SK), push = {}, applied = [];
        /* a key whose text changed since the last sync was edited here (whatever wrote it) */
        Object.keys(localStorage).filter(mine).forEach(k => { const v = localStorage.getItem(k); if (v != null && v.length < 60000 && seen[k] !== v) { if (!first) t[k] = Date.now(); seen[k] = v; } });
        const r0 = await post({ set: {} }), rem = (r0 && r0.data) || {};
        if (!r0 || !r0.data) { window.__twSync = { err: (r0 && r0.error && (r0.error.message || r0.error.code)) || "Worker 沒有回應", t: Date.now() }; document.dispatchEvent(new Event("tw:syncstate")); busy = false; return; }
        new Set([...Object.keys(rem), ...Object.keys(t), ...Object.keys(localStorage).filter(mine)]).forEach(k => {   /* local keys too: a device's first sync uploads what only it has */
          if (!mine(k)) return; const r = rem[k], lt = t[k] || 0, lv = localStorage.getItem(k);
          if (r && r.t > lt) {   /* the account's copy wins over anything this device never synced (a new account takes the device's data at sign-in, when the account is still empty) */ const txt = JSON.stringify(r.v); try { localStorage.setItem(k, txt); } catch (e) {} t[k] = r.t; seen[k] = txt; applied.push(k); }
          else if (lv != null && lv.length < 60000 && (!r || lt > r.t)) { let v; try { v = JSON.parse(lv); } catch (e) { v = lv; } push[k] = { v, t: lt || Date.now() }; t[k] = push[k].t; }
        });
        wr(TK, t); wr(SK, seen);
        if (Object.keys(push).length) { const r1 = await post({ set: push }); if (r1 && r1.error) { window.__twSync = { err: r1.error.message || r1.error.code || "上傳失敗", t: Date.now() }; document.dispatchEvent(new Event("tw:syncstate")); busy = false; return; } }
        window.__twSync = { ok: Date.now() }; document.dispatchEvent(new Event("tw:syncstate"));
        if (applied.length) {
          if (applied.some(k => WATCHK.has(k) || k === "twmain-set")) { const last = +sessionStorage.getItem("tw-sync-rl") || 0; if (Date.now() - last > 60000) { sessionStorage.setItem("tw-sync-rl", String(Date.now())); location.reload(); return; } }
          document.dispatchEvent(new Event("twlab:hold")); document.dispatchEvent(new Event("tw:synced"));
        }
      } catch (e) { window.__twSync = { err: "連不上 Worker", t: Date.now() }; document.dispatchEvent(new Event("tw:syncstate")); } finally { busy = false; }
    }
    /* nothing is synced before an account is signed in (the intro asks for it) */
    const go = () => { sync(); setInterval(() => { if (!TWDom.hidden(document) && window.twAcct && window.twAcct.get()) sync(); }, 45000); };
    if (window.twAcct && !window.twAcct.get()) document.addEventListener("tw:acct", go, { once: true }); else go(); document.addEventListener("visibilitychange", () => { if (!TWDom.hidden(document) && window.twAcct && window.twAcct.get()) sync(); });
    addEventListener("pagehide", () => { clearTimeout(pushT); });
  }
