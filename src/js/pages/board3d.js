/* TWstock 3D 看板: a page with two 3D scenes.
     資料管線 — a freight yard: every request this browser makes is a van to the distribution centre (Worker), which sends a truck to
                each warehouse (source) behind that route; the trucks come back with a green crate (read) or a red one (讀不到, with the reason). The browser↔Worker time is measured; which sources sit behind
                a route is read from the Worker's code (ROUTES below), not measured.
     自選股   — the watchlist as a city: one building per stock, height = turnover, colour = the day's move.
   The three.js part lives in src/3d/board.js (bundled to assets/board3d.js and loaded only when this page is opened). */
(() => {
  "use strict";
  let A;
  const { $, $$, esc } = TWU;
  const SRC = [
    { key: "twse", name: "證交所", sub: "TWSE", kind: "src" }, { key: "tpex", name: "櫃買中心", sub: "TPEx", kind: "src" },
    { key: "taifex", name: "期交所", sub: "TAIFEX", kind: "src" }, { key: "tdcc", name: "集保", sub: "TDCC", kind: "src" },
    { key: "yatw", name: "Yahoo 股市", sub: "tw.stock.yahoo", kind: "src" }, { key: "yaf", name: "Yahoo Finance", sub: "國際行情", kind: "src" },
    { key: "gnews", name: "Google 新聞", sub: "新聞", kind: "src" }, { key: "gemini", name: "Gemini", sub: "AI 分析", kind: "src" },
    { key: "github", name: "GitHub", sub: "靜態資料", kind: "src" },
    { key: "kv", name: "快取倉", sub: "Worker 自己的儲存", kind: "src" },
  ];
  const NODES = SRC.concat([{ key: "wk", name: "Worker", sub: "Cloudflare", kind: "wk" }, { key: "br", name: "你的瀏覽器", sub: "TWstock", kind: "br" }]);
  const NAME = Object.fromEntries(NODES.map(n => [n.key, n.name]));
  /* which sources a Worker route reads (from tools/worker/*) */
  const ROUTES = {
    rt: ["twse", "yatw", "taifex"], chart: ["yatw"], hist: ["yatw"], otc: ["tpex"], tpex: ["tpex"], taifex: ["taifex"], futchip: ["taifex"],
    globe: ["yaf"], world: ["yaf"], news: ["gnews", "twse"], analyze: ["gemini"], ask: ["gemini"], book: ["twse"], etf: ["twse", "yatw"], ipo: ["twse"], cb: ["tpex"],
    margin: ["twse"], margintop: ["twse"], sectorhist: ["twse"], pe: ["twse"], open: ["twse"], instrank: ["twse"], daytrade: ["twse"], lending: ["twse"], qfii: ["twse"],
    holders: ["tdcc"],
  };
  const G = { tab: "pipe", S: null, scene: null, stop: null, tok: 0, lib: null, rows: [], timer: 0, sel: null, recent: [] };
  let W = "";

  /* ---------- what a request is ---------- */
  function classify(url, method) {
    try {
      if (url.indexOf(W) === 0) {
        const path = url.slice(W.length).split("?")[0], seg = path.split("/").filter(Boolean), r = seg[1] || seg[0] || "";
        if (/^\/tw\/err$/.test(path)) return null;
        return { route: path || "/", sources: ROUTES[r] || ["kv"], direct: "" };
      }
      const u = new URL(url, location.href);
      if (/(^|\.)twse\.com\.tw$/.test(u.hostname)) return { route: u.hostname + u.pathname.slice(0, 28), sources: [], direct: "twse" };
      if (/(^|\.)raw\.githubusercontent\.com$/.test(u.hostname)) return { route: "GitHub " + u.pathname.split("/").slice(-1)[0], sources: [], direct: "github" };
    } catch (e) {}
    return null;
  }

  /* ---------- the page ---------- */
  function build(panel) {
    TWDom.html(panel, `<div class="dcard b3head"><div class="gbh1"><h3>3D 看板</h3><span class="sub b3n"></span></div>
      <div class="gbctl"><div class="hmseg b3c" role="group" aria-label="3D 內容"><button type="button" data-b="pipe" aria-pressed="true">資料管線</button><button type="button" data-b="city" aria-pressed="false">自選股大樓</button><i></i></div></div></div>
      <div class="b3grid"><div class="dcard b3stage"><div class="b3host"></div><div class="b3tip" hidden></div><p class="sub b3msg">讀取中…</p></div>
      <div class="dcard b3side"></div></div>`);
    const seg = $(".b3c", panel);
    seg.addEventListener("click", e => { const b = e.target.closest("[data-b]"); if (!b || b.dataset.b === G.tab) return; go(b.dataset.b); });
    requestAnimationFrame(() => A.segMark && A.segMark(seg));
    A.subRoute && A.subRoute("dpBoard", "pipe", () => G.tab, k => { if (k === "pipe" || k === "city") go(k, true); });
  }
  function go(tab, fromUrl) {
    G.tab = tab; const panel = $("#dpBoard"); if (!panel) return;
    $$(".b3c [data-b]", panel).forEach(x => x.setAttribute("aria-pressed", String(x.dataset.b === tab)));
    A.segMark && A.segMark($(".b3c", panel));
    if (!fromUrl && A.navSync) A.navSync();
    mount();
  }

  function loadLib() {
    if (window.TWB3) return Promise.resolve();
    if (G.lib) return G.lib;
    G.lib = new Promise((res, rej) => {
      const me = $$("script[src]").find(s => /assets\/app\.js/.test(s.getAttribute("src"))), v = me ? (me.getAttribute("src").split("?")[1] || "") : "";
      const s = document.createElement("script"); s.src = "assets/board3d.js" + (v ? "?" + v : ""); s.async = true;
      s.onload = () => (window.TWB3 ? res() : rej(new Error("3D 程式沒有載入"))); s.onerror = () => rej(new Error("讀不到 3D 程式檔"));
      document.head.appendChild(s);
    }).catch(e => { G.lib = null; throw e; });
    return G.lib;
  }
  const webgl = () => { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } };
  const msg = (t) => { const m = $("#dpBoard .b3msg"); if (!m) return; m.textContent = t || ""; TWDom.hide(m, !t); };

  function teardown() {
    if (G.stop) { G.stop(); G.stop = null; }
    clearTimeout(G.timer); if (G.scene) { G.scene.dispose(); G.scene = null; }
    const h = $("#dpBoard .b3host"); if (h) TWDom.html(h, "");
  }
  async function mount() {
    const panel = $("#dpBoard"), host = panel && $(".b3host", panel); if (!host) return;
    const tok = ++G.tok; teardown(); G.sel = null; msg("讀取中…"); side();
    if (!webgl()) { msg("讀不到 3D 畫面（這個瀏覽器或裝置不支援 WebGL）"); return; }
    try { await loadLib(); } catch (e) { if (tok === G.tok) msg("讀不到 3D 畫面（" + (e && e.message || e) + "）"); return; }
    if (tok !== G.tok || A.tabNow() !== "dpBoard") return;
    const o = { calm: () => !!(window.TWSet && TWSet.calm()), speed: () => (window.TWSet && TWSet.k && TWSet.k()) || 1 };
    try {
      if (G.tab === "pipe") {
        G.scene = TWB3.pipeline(host, Object.assign(o, { nodes: NODES, pick: k => { G.sel = k; side(); }, hover: tip }));
        const mine = new Map();
        G.stop = TWDom.net.on((ph, ev) => {
          if (ph === "start") { const c = classify(ev.url, ev.method); if (!c) return; mine.set(ev.id, c); G.scene.start({ id: ev.id, route: c.route, sources: c.sources, direct: c.direct }); }
          else { const c = mine.get(ev.id); if (!c) return; mine.delete(ev.id); const e2 = { id: ev.id, route: c.route, sources: c.sources, direct: c.direct, ms: ev.ms, ok: ev.ok, err: ev.err }; G.scene.end(e2); G.recent.unshift(e2); if (G.recent.length > 40) G.recent.pop(); sideSoon(); }
        });
        msg("");
        $(".b3n", panel).textContent = "你的網站每發出一個請求，就有一輛貨車出發：先到物流中心（Worker），再開去各個倉庫（來源）取貨";
      } else {
        G.scene = TWB3.city(host, Object.assign(o, { pick: c => { if (c && A.openStock) A.openStock(c); }, hover: (r, e) => tipRow(r, e) }));
        feed(); G.scene.replay && G.scene.replay();
        $(".b3n", panel).textContent = "高度＝成交值，顏色＝今日漲跌；點大樓看個股";
      }
      G.scene.resume();
    } catch (e) { msg("讀不到 3D 畫面（" + String(e && e.message || e) + "）"); return; }
    side();
  }

  /* ---------- the city: rows from the live quotes ---------- */
  function rowsNow() {
    const codes = A.watch(), DB = A.DB;
    return codes.map(c => { const s = DB.by.get(c); const ok = !!s && s.price > 0 && Number.isFinite(s.pct); return { code: c, name: s ? s.name : "", price: s ? s.price : NaN, pct: ok ? s.pct : 0, vol: s ? s.vol : 0, val: ok ? s.price * (s.vol || 0) * 1000 : 0, ok }; });
  }
  function feed() {
    clearTimeout(G.timer);
    if (G.tab !== "city" || !G.scene) return;
    const rows = rowsNow();
    if (!rows.length) { msg("自選股是空的。到「股票」頁按星號加入後，這裡會長出大樓。"); G.scene.set([]); }
    else if (!A.DB.list.length) msg(A.DB.failed || A.DB.err ? "讀不到行情（" + (A.DB.err || "證交所資料讀不到") + "）" : "讀取中…");
    else { msg(""); G.scene.set(rows); }
    G.rows = rows; side();
    G.timer = setTimeout(feed, 3000);
  }

  /* ---------- the side card and the tooltip ---------- */
  let sideT = 0;
  const sideSoon = () => { if (sideT) return; sideT = setTimeout(() => { sideT = 0; side(); }, 400); };
  const ago = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + " 秒前" : Math.round(s / 60) + " 分前"; };
  function reqRow(r) { return `<li class="${r.ok ? "" : "bad"}"><span class="rt">${esc(r.route)}</span><span class="rm">${r.ok ? r.ms + " ms" : "讀不到"}</span>${r.ok ? "" : `<span class="re">${esc(A.whyOf ? A.whyOf(new Error(r.err || "失敗")) : r.err || "失敗")}</span>`}</li>`; }
  function side() {
    const el = $("#dpBoard .b3side"); if (!el) return;
    if (G.tab === "pipe") {
      const k = G.sel, st = k && G.scene && G.scene.stat(k);
      const list = (k && G.scene ? G.scene.log(k) : G.recent).slice(0, 12);
      const head = k ? `<h4>${esc(NAME[k] || k)}</h4><p class="sub">${st && st.n ? st.n + " 次請求" + (st.ms ? "，平均 " + Math.round(st.ms) + " ms" : "") + (st.bad ? "，失敗 " + st.bad + " 次" : "") : "還沒有請求經過這裡"}</p><button type="button" class="chip b3all">看全部請求</button>` : `<h4>最近的請求</h4><p class="sub">點任一個站，只看經過它的請求</p>`;
      TWDom.html(el, `${head}<ul class="b3list">${list.length ? list.map(reqRow).join("") : `<li class="sub">等待下一次請求…</li>`}</ul>
        <p class="sub b3note">貨車載綠色貨箱回來＝讀到資料，紅色貨箱＝讀不到。倉庫的黃燈亮著，表示貨車還在等貨。瀏覽器到 Worker 的時間是實測；Worker 後面接哪些倉庫，是依各路由的程式碼畫出來的，不是逐筆量測。</p>`);
      const b = $(".b3all", el); if (b) b.addEventListener("click", () => { G.sel = null; side(); });
    } else {
      const rows = G.rows || [];
      TWDom.html(el, `<h4>自選股</h4><p class="sub">${rows.length ? rows.length + " 檔" : "目前沒有自選股"}</p>
        <ul class="b3list">${rows.map(r => `<li class="${r.ok ? "" : "bad"}"><span class="rt">${esc(r.code + " " + r.name)}</span><span class="rm ${r.ok ? (r.pct > 0 ? "up" : r.pct < 0 ? "down" : "") : ""}">${r.ok ? (r.pct > 0 ? "+" : r.pct < 0 ? "−" : "") + Math.abs(r.pct).toFixed(2) + "%" : "讀不到"}</span></li>`).join("")}</ul>
        <p class="sub b3note">高度是成交值（價格×成交量），所以量大的股票比較高。拖曳旋轉、滾輪縮放。</p>`);
    }
  }
  function tipAt(html, e) {
    const t = $("#dpBoard .b3tip"), st = $("#dpBoard .b3stage"); if (!t || !st) return;
    if (!html) { TWDom.hide(t, true); return; }
    TWDom.html(t, html); TWDom.hide(t, false);
    const b = st.getBoundingClientRect(); t.style.left = Math.min(b.width - 190, Math.max(6, e.clientX - b.left + 14)) + "px"; t.style.top = Math.max(6, e.clientY - b.top + 14) + "px";
  }
  function tip(k, e) {
    if (!k || !G.scene) return tipAt("", e);
    const st = G.scene.stat(k); tipAt(`<b>${esc(NAME[k] || k)}</b><br>${st.n ? st.n + " 次" + (st.ms ? "・" + Math.round(st.ms) + " ms" : "") + (st.bad ? "・失敗 " + st.bad : "") : "還沒有請求"}`, e);
  }
  function tipRow(r, e) {
    if (!r) return tipAt("", e);
    tipAt(`<b>${esc(r.code + " " + r.name)}</b><br>${r.ok ? esc(String(r.price)) + "　" + (r.pct > 0 ? "+" : r.pct < 0 ? "−" : "") + Math.abs(r.pct).toFixed(2) + "%<br>成交 " + TWU.fmt(r.vol, 0) + " 張" : "讀不到"}`, e);
  }

  function init() {
    A = window.TWDash && window.TWDash.api; if (!A) return;
    const panel = $("#dpBoard"); if (!panel) return; W = A.worker;
    build(panel);
    document.addEventListener("twdash:tab", e => {
      if (e.detail === "dpBoard") { A.segMark && A.segMark($(".b3c", panel)); mount(); }
      else { G.tok++; teardown(); }   /* leaving the page frees the 3D scene and stops watching requests */
    });
    document.addEventListener("visibilitychange", () => { if (!G.scene) return; if (TWDom.hidden(document) || A.tabNow() !== "dpBoard") G.scene.pause(); else G.scene.resume(); });
    if (A.tabNow() === "dpBoard") mount();
  }
  if (window.TWDash && window.TWDash.api) init(); else document.addEventListener("twdash:ready", init, { once: true });
})();
