  /* ================= 持股與損益: extra cards, and a switch to 模擬交易 ================= */
  const holdPanel = () => document.getElementById("dpHold");
  const holdOn = () => A && A.tabNow() === "dpHold";
  let HV = "hold";
  const simBox = () => $("#dpHold .xsim");
  const simShown = () => holdOn() && HV === "sim";

  /* what today's share counts and cash would have done over about six months, next to 0050: not the account's real record */
  async function holdCurve() {
    const q = s => $("#dpHold " + s), say = t => { q(".lcmsg").textContent = t; };
    const H = holdings(), cash = +A.store.get("twlab-cash", 0) || 0;
    if (!H.length) return say("先新增持股。");
    if (!A.DB.live) return say("讀不到資料。");
    const codes = [...new Set(H.map(h => h.code).concat(["0050"]))], series = new Map();
    for (let i = 0; i < codes.length; i++) {
      say(`讀取日線 ${i + 1}/${codes.length}（${nameOf(codes[i])}）… 第一次會比較久，之後有快取。`);
      try { series.set(codes[i], await TWLab.bars(codes[i], 7)); } catch (e) { series.set(codes[i], []); }
    }
    const used = H.filter(h => (series.get(h.code) || []).length > 20), left = H.filter(h => !used.includes(h));
    const bench = series.get("0050") || [];
    if (!used.length || bench.length < 20) return say("讀不到日線資料。");
    /* from the first day every used holding and 0050 have a price; a day without a trade keeps the last close */
    const start = used.map(h => series.get(h.code)[0][0]).concat([bench[0][0]]).sort().pop();
    const maps = used.map(h => new Map(series.get(h.code).map(c => [c[0], c[4]]))), last = used.map(() => NaN);
    used.forEach((h, i) => series.get(h.code).forEach(c => { if (c[0] <= start) last[i] = c[4]; }));
    const days = bench.filter(c => c[0] >= start);
    const value = days.map(c => cash + used.reduce((a, h, i) => { const px = maps[i].get(c[0]); if (ok(px)) last[i] = px; return a + last[i] * h.shares; }, 0));
    const mine = days.map((c, i) => [c[0], (value[i] / value[0] - 1) * 100]), mkt = days.map(c => [c[0], (c[4] / days[0][4] - 1) * 100]);
    const gap = mine[mine.length - 1][1] - mkt[mkt.length - 1][1];
    TWDom.html(q(".lcurve"), `<div class="lcchart"></div>${row("目前持股組合", A.pct(mine[mine.length - 1][1]), A.tone(mine[mine.length - 1][1]))}${row("0050", A.pct(mkt[mkt.length - 1][1]), A.tone(mkt[mkt.length - 1][1]))}${row("差距（百分點）", A.signed(gap, 2), A.tone(gap))}`);
    lineChart(q(".lcchart"), [{ name: "目前持股組合", pts: mine }, { name: "0050", pts: mkt }], { label: "目前持股回推與 0050 的漲跌幅", fmt: v => A.fmt(v, 1) + "%" });
    say(`假設從 ${slash(start)} 起就持有現在的股數與現金。這是回推，不是你帳戶的實際績效；未含股利與交易成本，價格未還原分割。` + (left.length ? `日線不足未計入：${left.map(h => nameOf(h.code)).join("、")}。` : ""));
  }

  /* how many shares fit a stop: the loss at the stop, fees and tax included, stays inside the chosen share of capital */
  function sizePosition() {
    const out = $("#dpHold .lsizeout"), v = n => parseFloat($(`#dpHold [name="${n}"]`).value), code = $('#dpHold [name="zcode"]').value.trim();
    const entry = v("zin"), stop = v("zstop"), capital = v("zcap"), risk = v("zrisk");
    if (!(entry > 0 && stop > 0 && capital > 0 && risk > 0)) { TWDom.html(out, msg("填入進場價、停損價與總資金。")); return; }
    if (stop >= entry) { TWDom.html(out, `<p class="sub warn">停損價要低於進場價。</p>`); return; }
    const fee = (x, n) => Math.max(n % 1000 ? 1 : 20, Math.round(x * FEE)), tax = taxRate(code);
    const lossAt = n => (n ? n * entry + fee(n * entry, n) - (n * stop - fee(n * stop, n) - Math.round(n * stop * tax)) : 0);
    const fits = n => lossAt(n) <= capital * risk / 100 && n * entry + fee(n * entry, n) <= capital;
    let lo = 0, hi = Math.floor(capital / entry);                  /* the most shares both the loss budget and the cash allow */
    while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (fits(m)) lo = m; else hi = m - 1; }
    /* whole lots carry the NT$20 minimum, so a lot just below the answer can fit where odd lots near it do not (and the reverse) */
    const lot = Math.floor(lo / 1000) * 1000 + 1000; if (lot <= capital / entry && fits(lot)) lo = lot;
    const n = lo, value = n * entry;
    TWDom.html(out, n ? row("最多可買", `${A.fmt(n)} 股（${A.fmt(Math.floor(n / 1000))} 張＋${A.fmt(n % 1000)} 股零股）`) + row("投入金額（含手續費）", A.fmt(Math.round(value + fee(value, n))) + " 元") + row("占總資金", A.fmt(value / capital * 100, 1) + "%") +
      row("停損時虧損（含費稅）", A.fmt(Math.round(lossAt(n))) + " 元") + row("停損距離", A.fmt((entry - stop) / entry * 100, 2) + "%") + row("2 倍風險的目標價", A.fmt(entry + 2 * (entry - stop), A.dig(entry))) +
      msg(`跳空跌破停損價時，實際虧損會更大。證交稅率 ${A.fmt(tax * 100, 1)}%。`) : `<p class="sub warn">這個虧損上限連 1 股都買不了。</p>`);
  }

  /* ---- backup and restore: the user's own records and choices, not the cached market data ---- */
  const KEEP = /^(twstock-(device|theme)$|twtrade-|twlab-|twmain-|tw-palerts$|tw-fee-disc$|tw-recent$|twsim$|twlog-|twalert-opt$)/;
  const ownKeys = () => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (KEEP.test(k)) out.push(k); } return out; };
  const TG = [["stock", "自選與持股 ±5%、漲跌停"], ["index", "大盤與台指期夜盤大漲跌"], ["news", "篩選的重大新聞與公告"], ["bell", "開盤與收盤通知"], ["notes", "盤前、盤中、收盤摘要與週回顧"]];
  let pendingRestore = null, tgState = null;
  function backup() {
    const data = {}; ownKeys().forEach(k => { data[k] = localStorage.getItem(k); });
    const a = document.createElement("a"), day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "twstock", version: 1, at: Date.now(), data }, null, 1)], { type: "application/json" })); a.download = `twstock-backup-${day}.json`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); TWDom.remove(a); }, 500);
    A.store.set("twlab-backup-at", Date.now()); paintBackupNote();
  }
  function paintBackupNote() {
    const el = $(".setlast"); if (!el) return;
    const at = A.store.get("twlab-backup-at", 0);
    el.textContent = at ? `上次備份：${twTime(at)}` : "還沒有備份過。";
  }
  function readBackup(file) {
    const say = t => { $(".setmsg").textContent = t; }, go = $(".setdlg [data-restore]");
    pendingRestore = null; TWDom.hide(go, true);
    if (!file) return;
    if (file.size > 5e6) return say("檔案太大，不像本站的備份。");
    const r = new FileReader();
    r.onload = () => {
      let j = null; try { j = JSON.parse(String(r.result)); } catch (e) {}
      const entries = j && j.app === "twstock" && j.data && typeof j.data === "object" ? Object.entries(j.data).filter(([k, v]) => KEEP.test(k) && typeof v === "string") : [];
      if (!entries.length) return say("這不是本站的備份檔。");
      pendingRestore = entries; TWDom.hide(go, false);
      say(`備份時間 ${ok(j.at) ? twTime(j.at) : "不明"}，共 ${entries.length} 項。按「確認還原」會用備份覆蓋同名的資料；持股、交易紀錄與自選股也會同步到其他裝置。`);
    };
    r.readAsText(file);
  }
  /* written through the app's own store, which stamps synced items as newest so the older synced copy does not come back over them */
  function restore() {
    if (!pendingRestore) return;
    try {
      pendingRestore.forEach(([k, v]) => {
        if (k === "twstock-theme" || k === "twstock-device") return localStorage.setItem(k, v);
        let parsed; try { parsed = JSON.parse(v); } catch (e) { return localStorage.setItem(k, v); }
        A.store.set(k, parsed);
        if (localStorage.getItem(k) !== JSON.stringify(parsed)) throw new Error("full");
      });
    } catch (e) { $(".setmsg").textContent = "瀏覽器空間不足，只還原了一部分。清出空間後再還原一次。"; return; }
    location.reload();
  }
  /* LINE: add the official account as a friend, then send it this account's login code to bind; the status comes from the Worker */
  async function paintLine(el) {
    const box = $(".lnbox", el); if (!box) return;
    const code = window.twAcct && window.twAcct.get();
    let j = null; try { const r = await TWDom.fetch(A.worker + "/tw/line", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); j = r.ok ? await r.json() : null; } catch (e) {}
    if (!box.isConnected) return;
    if (!j) { TWDom.html(box, `<p class="sub">讀不到：連不上伺服器。</p>`); return; }
    if (!j.on) { TWDom.html(box, `<p class="sub">LINE 通知還沒開放。</p>`); return; }
    const opts = $(".lnopts", el); if (opts) TWDom.hide(opts, !j.full);
    const add = j.id ? `https://line.me/R/ti/p/${encodeURIComponent(j.id)}` : "";
    TWDom.html(box, j.bound
      ? `<p class="sub">已綁定：這個帳號的分析通知會傳到你的 LINE。要取消，在 LINE 聊天室傳「解除綁定」。</p>`
      : `<p class="sub">1. 加入 TWstock 的 LINE 好友${add ? `　<a class="chip" href="${add}" target="_blank" rel="noopener">加入好友</a>` : ""}<br>2. 在聊天室傳你的登入碼${code ? ` <b>${A.esc ? A.esc(code) : code}</b>` : ""}，就會收到這個帳號的分析通知。</p><button type="button" class="chip" data-lnre>重新檢查</button>`);
  }
  function paintTg() {
    const el = $(".settg"); if (!el) return;
    const S = tgState;
    el.textContent = !S ? "" : S.old ? "目前部署的 Worker 還是舊版，這些開關要部署新版後才生效。" : S.ok ? "" : S.owner === false ? "只有擁有者裝置的設定會生效。" : "同步失敗。";
  }

  function holdExtraHTML() {
    const opt = A.store.get("twalert-opt", {}) || {}, cash = +A.store.get("twlab-cash", 0) || 0;
    const mv = holdings().reduce((a, h) => { const s = A.DB.by.get(h.code); return a + (s && s.price > 0 ? s.price * h.shares : 0); }, 0);
    return `<div class="dcard"><div class="aihead"><div><h3>持股走勢與 0050 比較</h3></div><button type="button" class="aigo" data-xcurve>畫出走勢</button></div><p class="sub lcmsg" role="status"></p><div class="lcurve"></div></div>`;
  }
  /* top-right 設定: one popup for look, defaults, refresh, notifications and the user's own data */
  const PAGES = [["", "總覽"], ["dpList", "股票"], ["dpHold", "持股與損益"], ["dpPre", "分析"], ["dpRev", "復盤"], ["dpChip", "籌碼"], ["dpInd", "產業"], ["dpGlobe", "他國股市概況"], ["dpDeriv", "期權"], ["dpEtf", "ETF"], ["dpNew", "新股與可轉債"], ["dpCal", "市場日曆"]];
  const SETS = [
    ["外觀", "theme", [["system", "系統"], ["light", "淺色"], ["dark", "深色"]]],
    ["漲跌顏色", "ud", [["tw", "紅漲綠跌"], ["intl", "綠漲紅跌"]]],
    ["主題色", "acc", [["site", "網站預設"], ["c", "自訂"]]],
    ["減少動態效果", "motion", [["0", "關"], ["1", "開"]]],
  ];
  const accBox = () => { const S = window.TWSet, c = S.accParse(S.get("accc")) || "#d8a5d0"; return `<div class="accbox"${S.get("acc") === "c" ? "" : " hidden"}><input type="color" class="accpick" value="${c}" aria-label="挑選顏色"><input type="text" class="accin" value="${S.get("accc") || ""}" placeholder="#D8A5D0 或 216,165,208" spellcheck="false" aria-label="輸入 HEX 或 RGB"><p class="sub accmsg" role="status"></p></div>`; };
  const accTake = (el, v) => { const S = window.TWSet, c = S.accParse(v), m = $(".accmsg", el); if (!c) { if (m) m.textContent = "看不懂這個顏色：請輸入像 #D8A5D0 或 216,165,208。"; return; } if (m) m.textContent = ""; S.set("accc", v.trim()); const p = $(".accpick", el); if (p) p.value = c; };
  const setVal = k => k === "theme" ? (window.__twTheme ? window.__twTheme.mode : "system") : window.TWSet.get(k);
  function openSettings() {
    let el = $(".setdlg"); if (el || !window.TWSet) return;
    const opt = A.store.get("twalert-opt", {}) || {};
    el = document.createElement("div"); el.className = "kbhelp setdlg"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "設定");
    const grp = ks => SETS.filter(x => ks.includes(x[1])).map(([t, k, o]) => `<div class="setsec"><b>${t}</b><div class="setrow" data-set="${k}">${o.map(([v, l]) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${String(setVal(k)) === v}">${l}</button>`).join("")}</div>${k === "acc" ? accBox() : ""}</div>`).join("");
    const TABS = [["look", "顯示", grp(["theme", "acc", "ud", "motion"])],
      ["feed", "行情與通知", `<div class="setsec"><b>LINE 通知</b><div class="lnbox" role="status">讀取中…</div><div class="lnopts" hidden>${TG.map(([k, t]) => `<label class="lcheck"><input type="checkbox" data-tg="${k}" ${opt[k] === false ? "" : "checked"}><span>${t}</span></label>`).join("")}<p class="sub settg" role="status"></p></div></div>`],
      ["help", "說明", `<div class="sethelp-box"><h4 class="sethelp-h">分頁怎麼用</h4><details class="sethelp"><summary>每個分頁各是什麼？</summary><p>「總覽」看大盤指數、法人買賣超與漲跌分布；「他國股市概況」看美國、中國、日本、韓國的指數、期貨與龍頭股，每張卡片點開有圖和說明；「籌碼」看期貨籌碼、法人與融資融券排行；「產業」看類股熱力圖、產業強弱與估值；「股票」有自選股清單、排行、比較與選股；「持股與損益」記錄持股並可模擬交易；「分析」放收盤、盤前、盤中和週回顧的分析；「復盤」把先前的分析判斷和實際結果拿來對照；「市場日曆」看除權息、股東會和休市日。點任一檔股票就會打開它的個股分析。</p></details><details class="sethelp"><summary>怎麼加入自選股？</summary><p>在股票清單中把該列向左滑（手機）或使用該列的星號，就會加入自選股。</p></details><h4 class="sethelp-h">分析</h4><details class="sethelp"><summary>什麼時候會自動分析？</summary><p>時間都是台北時間。盤前分析在週一到週五清晨 05:30 左右產生；盤中分析在交易日 13:00；收盤摘要在交易日 15:30；週回顧在週六早上 09:00。綁定 LINE 後，分析會傳到你的 LINE（綁定方法在「設定 → 行情與通知」）。</p></details><details class="sethelp"><summary>為什麼「盤中」不能按？</summary><p>盤中分析只在交易日開盤時間可以手動執行；非開盤時間或休市日會顯示無法分析。</p></details><details class="sethelp"><summary>分析失敗或顯示額度用完？</summary><p>分析使用的是免費額度，各模型每天有上限，約在台北時間下午 3、4 點重置。稍後再試，或等下一次自動分析。</p></details><h4 class="sethelp-h">資料與外觀</h4><details class="sethelp"><summary>資料從哪裡來？</summary><p>行情與報表主要來自證交所、櫃買中心、期交所和集保的公開資料；美股與國際行情來自 Yahoo Finance，新聞來自 Google 新聞。資料可能有延遲或缺漏，請以券商與交易所為準。讀不到時會直接顯示「讀不到」，不會用舊數字或示意數字代替。</p></details><details class="sethelp"><summary>可以換深色或淺色嗎？</summary><p>可以。在「設定」的「顯示」分頁選擇；選「系統」會跟著裝置設定。</p></details><details class="sethelp"><summary>覺得動畫太多？</summary><p>本站不會跟隨裝置的「減少動態效果」，動畫預設都會播放。想關掉可以到「設定」的「顯示」分頁，打開「減少動態效果」。</p></details><details class="sethelp"><summary>這是投資建議嗎？</summary><p>不是。本站僅供個人研究與參考，分析可能出錯，投資請自行判斷並承擔風險。</p></details></div>`],
      ["data", "帳號", `<div class="setsec"><b>帳號</b><div class="xrow"><span class="acctcode">登入碼 <b>${window.twAcct && window.twAcct.get() ? window.twAcct.get() : "—"}</b></span><button type="button" class="btn phold" data-logout data-hold="1100" data-hold-done="登出中">按住登出</button></div><p class="sub acctq" role="status"></p><p class="sub">這個帳號的持股、自選股、模擬交易、分析命中率紀錄和設定會同步到用同一組登入碼的裝置。登出會清掉這台裝置上的這些資料（帳號裡的不受影響），之後要重新輸入登入碼。</p></div><div class="setsec"><b>備份與清除</b><div class="xrow"><button type="button" class="aigo" data-backup>下載備份</button><label class="btn xfile">選擇備份檔還原<input type="file" accept=".json,application/json" hidden></label><button type="button" class="btn" data-restore hidden>確認還原</button><button type="button" class="btn" data-syncundo>還原同步前的資料</button><button type="button" class="btn phold" data-wipe data-hold="1400" data-hold-done="清除中">按住清除本機資料</button></div><p class="sub setlast"></p><p class="sub setmsg" role="status"></p></div>`]];
    TWDom.html(el, `<div class="kbcard setcard"><h3>設定</h3><div class="settabs" role="tablist">${TABS.map(([k, t], i) => `<button type="button" class="chip" role="tab" data-tab="${k}" aria-pressed="${i === 0}">${t}</button>`).join("")}</div>${TABS.map(([k, , h], i) => `<div class="setpane" data-pane="${k}"${i ? " hidden" : ""}>${h}</div>`).join("")}</div>`);
    let done = null, closing = false;
    const shut = () => { if (closing) return; closing = true; done(); TWDom.animate(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" }).onfinish = () => TWDom.remove(el); };
    /* hold buttons (twpill.js): sign out, wipe this device's data */
    el.addEventListener("hold:done", e => {
      if (e.target.closest("[data-logout]")) { window.twAcct && window.twAcct.logout(); return; }
      if (e.target.closest("[data-wipe]")) {
        const dead = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^tw/.test(k) && k !== "twstock-device") dead.push(k); }
        dead.forEach(k => localStorage.removeItem(k)); try { sessionStorage.clear(); } catch (x) {}
        location.reload();
      }
    });
    /* today's AI allowance for this account */
    (async () => { const q = $(".acctq", el); if (!q || !window.twAcct || !window.twAcct.get()) return; try { const r = await TWDom.fetch(A.worker + "/tw/aiquota", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); const j = await r.json(); if (!q.isConnected) return; q.textContent = r.ok ? "AI 分析今天還能用 " + j.left + " 次（每天 " + j.lim + " 次，分析團隊和提問合計；輪流用 " + (j.models || "—") + " 個免費模型）" : "AI 分析次數讀不到（" + ((j.error && j.error.message) || "HTTP " + r.status) + "）"; } catch (e) { if (q.isConnected) q.textContent = "AI 分析次數讀不到（連不上伺服器）"; } })();
    el.addEventListener("click", e => {
      if (!e.target.closest(".kbcard")) return shut();
      const tb = e.target.closest("[data-tab]");
      if (tb) {
        $$("[data-tab]", el).forEach(x => x.setAttribute("aria-pressed", String(x === tb)));
        $$("[data-pane]", el).forEach(p => { const on = p.dataset.pane === tb.dataset.tab; if (on && TWDom.hidden(p)) { TWDom.hide(p, false); TWDom.animate(p, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.16,1,.3,1)" }); } else if (!on) TWDom.hide(p, true); });
        return;
      }
      const row = e.target.closest("[data-set]"), b = e.target.closest("[data-v]");
      if (row && b) {
        $$("[data-v]", row).forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        if (row.dataset.set === "theme") window.__twTheme && window.__twTheme.set(b.dataset.v); else { window.TWSet.set(row.dataset.set, b.dataset.v); if (row.dataset.set === "lst") { try { sessionStorage.removeItem("twlst"); } catch (e) {} } if (row.dataset.set === "acc") { const bx = $(".accbox", el); if (bx) TWDom.hide(bx, b.dataset.v !== "c"); if (b.dataset.v === "c" && !window.TWSet.get("accc")) { window.TWSet.set("accc", "#D8A5D0"); $(".accin", el).value = "#D8A5D0"; } } }
        return;
      }
      if (e.target.closest("[data-backup]")) return backup();
      if (e.target.closest("[data-lnre]")) { const b = $(".lnbox", el); if (b) b.textContent = "讀取中…"; paintLine(el); return; }
      if (e.target.closest("[data-syncundo]")) { const say = t => { const m = $(".setmsg"); if (m) m.textContent = t; }; say("還原中…"); TWDom.fetch(A.worker + "/tw/sync", { method: "POST", headers: { "Content-Type": "application/json", "X-TW": "1" }, body: JSON.stringify({ undo: 1 }) }).then(r => r.json()).then(j => { const d = (j && j.data) || {}; Object.keys(d).forEach(k => { try { localStorage.setItem(k, JSON.stringify(d[k].v)); } catch (x) {} }); try { localStorage.removeItem("tw-sync-seen"); } catch (x) {} say("已還原，重新載入中…"); setTimeout(() => location.reload(), 700); }).catch(() => say("讀不到，還原失敗。")); return; }
      if (e.target.closest("[data-restore]")) return restore();
    });
    el.addEventListener("input", e => { if (e.target.classList.contains("accpick")) { const v = e.target.value.toUpperCase(), i = $(".accin", el); if (i) i.value = v; accTake(el, v); } });
    el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.classList.contains("accin")) accTake(el, e.target.value); });
    el.addEventListener("focusout", e => { if (e.target.classList.contains("accin")) accTake(el, e.target.value); });
    el.addEventListener("change", e => {
      const t = e.target;
      if (t.type === "file") return readBackup(t.files && t.files[0]);
      if (!t.dataset.tg) return; const o = A.store.get("twalert-opt", {}) || {}; o[t.dataset.tg] = t.checked; A.store.set("twalert-opt", o); tgState = null; $(".settg", el).textContent = "同步中…"; document.dispatchEvent(new Event("twalert:change"));
    });
    document.body.appendChild(el); paintTg(); paintBackupNote(); paintLine(el);
    done = window.twDialog(el, shut);
    TWDom.animate(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    TWDom.animate($(".kbcard", el), [{ transform: "scale(.94) translateY(8px)" }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.9,.3,1.2)" });
  }
  document.addEventListener("twdash:settings", () => { if (A) openSettings(); });
  /* the 持股與損益 page is drawn by twmore.js; the switch and these cards sit around it and are put back if it redraws */
  function mountHold() {
    const el = holdPanel(); if (!el || !$(".sbpage", el) || !A.DB.list.length) return;
    if (!$(".xviews", el)) {
      el.insertAdjacentHTML("afterbegin", `<div class="chips xviews">${[["hold", "持股"], ["sim", "模擬交易"]].map(([k, t]) => `<button type="button" class="chip" data-xview="${k}" aria-pressed="${k === HV}">${t}</button>`).join("")}</div>`);
      el.insertAdjacentHTML("beforeend", `<div class="xhold">${holdExtraHTML()}</div><div class="xsim" hidden></div>`);
      buildSim(); paintBackupNote(); paintTg();
    }
    showHoldView(HV);
  }
  function showHoldView(v) {
    HV = v;
    const el = holdPanel(), page = $(".sbpage", el); if (!page || !$(".xviews", el)) return;
    $$("[data-xview]", el).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.xview === v)));
    TWDom.hide(page, v !== "hold"); TWDom.hide($(".xhold", el), v !== "hold" || !holdings().length);   /* dividends and the curve need a holding */ TWDom.hide($(".xsim", el), v !== "sim");
    if (v === "sim") { paintSim(); paintQuote(); A.rtPoll(); }
  }
  document.addEventListener("twlab:hold", () => setTimeout(() => { if (A && holdPanel() && $(".xviews", holdPanel())) showHoldView(HV); }, 0));
  function bindHold() {
    A.subRoute("dpHold", "hold", () => HV, k => { if (k !== "hold" && k !== "sim") return; HV = k; if (holdPanel() && $(".xviews", holdPanel())) showHoldView(k); });
    const el = holdPanel(); if (!el) return;
    el.addEventListener("click", e => {
      const v = e.target.closest("[data-xview]"); if (v) { showHoldView(v.dataset.xview); A.navSync(); return; }
      const c = e.target.closest("[data-xcurve]"); if (c) { c.disabled = true; holdCurve().finally(() => { c.disabled = false; }); return; }
      if (e.target.closest("[data-backup]")) return backup();
      if (e.target.closest("[data-syncundo]")) { const say = t => { const m = $(".setmsg"); if (m) m.textContent = t; }; say("還原中…"); TWDom.fetch(A.worker + "/tw/sync", { method: "POST", headers: { "Content-Type": "application/json", "X-TW": "1" }, body: JSON.stringify({ undo: 1 }) }).then(r => r.json()).then(j => { const d = (j && j.data) || {}; Object.keys(d).forEach(k => { try { localStorage.setItem(k, JSON.stringify(d[k].v)); } catch (x) {} }); try { localStorage.removeItem("tw-sync-seen"); } catch (x) {} say("已還原，重新載入中…"); setTimeout(() => location.reload(), 700); }).catch(() => say("讀不到，還原失敗。")); return; }
      if (e.target.closest("[data-restore]")) return restore();
    });
    el.addEventListener("input", e => { if (/^z(code|in|stop|cap|risk)$/.test(e.target.name)) sizePosition(); });
    el.addEventListener("change", e => {
      const t = e.target;
      if (t.type === "file" && t.closest(".xhold")) return readBackup(t.files && t.files[0]);
    });
    new MutationObserver(() => { if ($(".sbpage", el) && !$(".xviews", el)) mountHold(); }).observe(el, { childList: true });
  }

