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
  const G = { fleet: new Map(), filt: "all", layers: { buildings: true, routes: true, labels: true, demand: false }, cine: true, tab: "pipe", S: null, scene: null, stop: null, tok: 0, lib: null, rows: [], timer: 0, sel: null, recent: [] };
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
      <div class="b3grid"><div class="dcard b3stage"><div class="b3host"></div><div class="b3hud"></div><div class="b3layers" role="group" aria-label="圖層"></div><div class="b3tags" aria-live="off"></div><div class="b3tip" hidden></div><p class="sub b3msg">讀取中…</p></div>
      <div class="dcard b3side"></div></div><div class="b3cards"></div>`);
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
    if (G.ac) { G.ac.abort(); G.ac = null; }
    clearTimeout(G.timer); if (G.scene) { G.scene.dispose(); G.scene = null; }
    const h = $("#dpBoard .b3host"); if (h) TWDom.html(h, "");
    const g = $("#dpBoard .b3tags"); if (g) { g._key = ""; TWDom.html(g, ""); }
    const c = $("#dpBoard .b3cards"); if (c) { c._key = null; TWDom.html(c, ""); }
  }
  async function mount() {
    const panel = $("#dpBoard"), host = panel && $(".b3host", panel); if (!host) return;
    const tok = ++G.tok; teardown(); G.sel = null; msg("讀取中…"); side();
    if (!webgl()) { msg("讀不到 3D 畫面（這個瀏覽器或裝置不支援 WebGL）"); return; }
    try { await loadLib(); } catch (e) { if (tok === G.tok) msg("讀不到 3D 畫面（" + (e && e.message || e) + "）"); return; }
    if (tok !== G.tok || A.tabNow() !== "dpBoard") return;
    const o = { dark: document.documentElement.dataset.theme !== "light", calm: () => !!(window.TWSet && TWSet.calm()), speed: () => (window.TWSet && TWSet.k && TWSet.k()) || 1 };
    try {
      if (G.tab === "pipe") {
        G.scene = TWB3.pipeline(host, Object.assign(o, { nodes: NODES, pick: k => { G.sel = k; side(); }, hover: tip, phase: (id, ph, x) => { const f = G.fleet.get(id); if (f) { f.phase = ph; if (x && x.ms != null) f.ms = x.ms; sideSoon(); } } }));
        Object.entries(G.layers).forEach(([k, v]) => G.scene.setLayer(k, v));
        const mine = new Map(); G.fleet.clear();
        G.stop = TWDom.net.on((ph, ev) => {
          if (ph === "start") { const c = classify(ev.url, ev.method); if (!c) return; mine.set(ev.id, c); G.fleet.set(ev.id, { id: ev.id, route: c.route, sources: c.sources, direct: c.direct, phase: "out", t: Date.now() }); trimFleet(); G.scene.start({ id: ev.id, route: c.route, sources: c.sources, direct: c.direct }); sideSoon(); }
          else { const c = mine.get(ev.id); if (!c) return; mine.delete(ev.id); const e2 = { id: ev.id, route: c.route, sources: c.sources, direct: c.direct, ms: ev.ms, ok: ev.ok, err: ev.err }; const f = G.fleet.get(ev.id); if (f) Object.assign(f, { ms: ev.ms, ok: ev.ok, err: ev.err }); G.scene.end(e2); G.recent.unshift(e2); if (G.recent.length > 40) G.recent.pop(); sideSoon(); }
        });
        msg("");
        $(".b3n", panel).textContent = "即時調度地圖：每個發光點是一趟請求，從你的瀏覽器出發，經 Worker 到各資料來源再回來";
      } else {
        G.scene = TWB3.city(host, Object.assign(o, { pick: c => { if (c && A.openStock) A.openStock(c); }, hover: (r, e) => tipRow(r, e) }));
        feed(); G.scene.replay && G.scene.replay();
        $(".b3n", panel).textContent = "高度＝成交值，顏色＝今日漲跌；點大樓看個股";
      }
      G.scene.resume(); if (G.cine) G.scene.cine(true); hud(); layersUI(); extras();
      host.addEventListener("pointerdown", stopCine, { signal: (G.ac = new AbortController()).signal }); host.addEventListener("wheel", stopCine, { signal: G.ac.signal, passive: true });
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
  function trimFleet() { if (G.fleet.size <= 40) return; for (const [id, f] of G.fleet) { if (G.fleet.size <= 40) break; if (f.phase === "done" || f.phase === "bad") G.fleet.delete(id); } }
  const PH = { out: ["前往", "go"], fetch: ["取貨中", "go"], wait: ["等待回應", "wait"], back: ["回程", "back"], backbad: ["回程（讀不到）", "badgo"], done: ["完成", "ok"], bad: ["讀不到", "bad"] };
  const initials = r => { const t = String(r || "").replace(/^\/tw\//, "").replace(/[^A-Za-z0-9]/g, " ").trim().split(/\s+/)[0] || "?"; return t.slice(0, 2).toUpperCase(); };
  const live = f => !(f.phase === "done" || f.phase === "bad");
  function fleetRow(f) {
    const [txt, cls] = PH[f.phase] || PH.out, to = f.direct ? [f.direct] : (f.sources || []);
    const where = f.phase === "out" ? "→ " + (f.direct ? NAME[f.direct] : "Worker") : "→ " + to.map(k => NAME[k] || k).join("、");
    const chip = f.phase === "done" ? txt + " " + f.ms + " ms" : f.phase === "out" ? txt + " " + (f.direct ? NAME[f.direct] : "Worker") : txt;
    const why = f.phase === "bad" ? `<span class="fw">${esc(A.whyOf ? A.whyOf(new Error(f.err || "失敗")) : f.err || "失敗")}</span>` : "";
    return `<li class="b3f ${cls}"><i class="av">${esc(initials(f.route))}</i><span class="ft"><b>${esc(f.route)}</b><span>${esc(where)}</span>${why}</span><span class="st"><i></i>${esc(chip)}</span></li>`;
  }
  function side() {
    const el = $("#dpBoard .b3side"); if (!el) return;
    if (G.tab === "pipe") {
      const k = G.sel, st = k && G.scene && G.scene.stat(k), all = [...G.fleet.values()].reverse();
      const mine = k ? all.filter(f => f.direct === k || (f.sources || []).includes(k) || k === "br" || (k === "wk" && !f.direct)) : all;
      const cnt = { all: mine.length, live: mine.filter(live).length, done: mine.filter(f => f.phase === "done").length, bad: mine.filter(f => f.phase === "bad").length };
      const pick = mine.filter(f => G.filt === "all" ? 1 : G.filt === "live" ? live(f) : f.phase === G.filt).slice(0, 30);
      const head = k ? `<div class="b3fh"><h4>${esc(NAME[k] || k)}</h4><button type="button" class="chip b3all">全部</button></div><p class="sub">${st && st.n ? st.n + " 次請求" + (st.ms ? "，平均 " + Math.round(st.ms) + " ms" : "") + (st.bad ? "，失敗 " + st.bad + " 次" : "") : "還沒有請求經過這裡"}</p>`
        : `<div class="b3fh"><h4>車隊</h4></div><p class="sub">${cnt.live} 趟在路上 · ${cnt.done} 趟完成${cnt.bad ? " · " + cnt.bad + " 趟讀不到" : ""}</p>`;
      const chips = [["all", "全部"], ["live", "在路上"], ["done", "完成"], ["bad", "讀不到"]].map(([v, t]) => `<button type="button" class="chip b3ff" data-f="${v}" aria-pressed="${G.filt === v}">${t} <b>${cnt[v]}</b></button>`).join("");
      TWDom.html(el, `${head}<div class="b3fc">${chips}</div><ul class="b3list b3fleet">${pick.length ? pick.map(fleetRow).join("") : `<li class="sub">等待下一趟…</li>`}</ul>
        <p class="sub b3note">每個發光點是一趟請求：先到 Worker，再分頭去各資料來源，回程變綠＝讀到，變紅＝讀不到。瀏覽器到 Worker 的時間是實測；Worker 後面接哪些來源，是依各路由的程式碼畫出來的，不是逐筆量測。</p>`);
      const b = $(".b3all", el); if (b) b.addEventListener("click", () => { G.sel = null; side(); });
      $$(".b3ff", el).forEach(x => x.addEventListener("click", () => { G.filt = x.dataset.f; side(); }));
    } else {
      const rows = G.rows || [];
      TWDom.html(el, `<div class="b3fh"><h4>自選股</h4></div><p class="sub">${rows.length ? rows.length + " 檔" : "目前沒有自選股"}</p>
        <ul class="b3list b3fleet">${rows.map(r => { const cls = !r.ok ? "bad" : r.pct > 0 ? "up" : r.pct < 0 ? "down" : ""; return `<li class="b3f ${cls}"><i class="av">${esc(String(r.code).slice(0, 4))}</i><span class="ft"><b>${esc(r.name || r.code)}</b><span>${r.ok ? esc(String(r.price)) + " · 成交 " + TWU.fmt(r.vol, 0) + " 張" : "讀不到行情"}</span></span><span class="st"><i></i>${r.ok ? (r.pct > 0 ? "+" : r.pct < 0 ? "−" : "") + Math.abs(r.pct).toFixed(2) + "%" : "讀不到"}</span></li>`; }).join("")}</ul>
        <p class="sub b3note">高度是成交值（價格×成交量），所以量大的股票比較高。拖曳旋轉、滾輪縮放、點大樓看個股。</p>`);
    }
    hud();
  }
  /* ---------- data cards and floating tags ---------- */
  const money = v => v >= 1e8 ? (v / 1e8).toFixed(1) + " 億" : TWU.fmt(v / 1e4, 0) + " 萬";
  const signed = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + "%";
  function pipeData() {
    const t = G.scene && G.scene.total ? G.scene.total() : null;
    const going = [...G.fleet.values()].filter(live).length;
    const tags = [{ id: "live", text: going + " 趟在路上", cls: "acc" }];
    if (!t || !t.tot) return { tags, cards: null };
    const rate = t.ok / t.tot * 100, hist = t.hist.slice(-24);
    const edges = [[200, "<0.2s"], [500, "<0.5s"], [1000, "<1s"], [2000, "<2s"], [Infinity, "≥2s"]];
    const dist = edges.map(([hi, label], i) => { const lo = i ? edges[i - 1][0] : 0, n = t.hist.filter(x => x.ms >= lo && x.ms < hi).length; return { label, v: n, tip: label + "：" + n + " 次" }; });
    const src = SRC.map(s => ({ label: s.name, v: (G.scene.stat(s.key) || {}).n || 0 })).filter(s => s.v).sort((a, b) => b.v - a.v).slice(0, 4).map(s => ({ label: s.label, v: s.v, text: s.v + " 次" }));
    tags.push({ id: "ms", text: "平均 " + Math.round(t.ms) + " ms" }, { id: "ok", text: "讀到 " + Math.round(rate) + "%", cls: rate < 100 ? "bad" : "ok" });
    const cards = [
      { id: "req", title: "請求次數", big: { v: t.tot }, note: "回應時間走勢", viz: { type: "line", v: hist.map(x => x.ms), seq: t.tot } },
      { id: "ms", title: "平均回應", big: { v: Math.round(t.ms), unit: " ms" }, note: "最近 " + t.hist.length + " 次的分布", viz: { type: "bars", v: dist } },
      { id: "ok", title: "讀到率", big: { v: Math.round(rate), unit: "%" }, note: t.ok + " 次讀到 · " + (t.tot - t.ok) + " 次讀不到", viz: { type: "ring", v: rate } },
    ];
    if (src.length) cards.push({ id: "src", title: "資料來源", big: { v: src.length, unit: " 個" }, note: "請求最多的來源", viz: { type: "rank", v: src } });
    return { tags, cards };
  }
  function cityData() {
    const rows = (G.rows || []).filter(r => r.ok);
    if (!rows.length) return { tags: [], cards: null };
    const up = rows.filter(r => r.pct > 0).length, dn = rows.filter(r => r.pct < 0).length, avg = rows.reduce((a, r) => a + r.pct, 0) / rows.length;
    const total = rows.reduce((a, r) => a + r.val, 0), top = rows.slice().sort((a, b) => b.val - a.val), big = rows.slice().sort((a, b) => b.pct - a.pct)[0];
    const edges = [[-3, "≤−3%"], [-1, "−3~−1"], [1, "±1%"], [3, "1~3"], [Infinity, "≥3%"]];
    const bin = p => p <= -3 ? 0 : p < -1 ? 1 : p <= 1 ? 2 : p < 3 ? 3 : 4;
    const dist = edges.map(([, label], i) => { const n = rows.filter(r => bin(r.pct) === i).length; return { label, v: n, cls: i < 2 ? "down" : i > 2 ? "up" : "", tip: label + "：" + n + " 檔" }; });
    return {
      tags: [{ id: "up", text: "上漲 " + up, cls: "up" }, { id: "down", text: "下跌 " + dn, cls: "down" }, { id: "big", text: big.name + " " + signed(big.pct), cls: big.pct > 0 ? "up" : big.pct < 0 ? "down" : "" }],
      cards: [
        { id: "val", title: "自選股成交值", big: { v: total / 1e8, dec: 1, unit: " 億" }, note: "成交值最高的 4 檔", viz: { type: "rank", v: top.slice(0, 4).map(r => ({ label: r.name || r.code, v: r.val, text: money(r.val) })) } },
        { id: "avg", title: "平均漲跌", big: { v: avg, dec: 2, unit: "%", sign: 1 }, note: rows.length + " 檔的分布", viz: { type: "bars", v: dist } },
        { id: "upr", title: "上漲比例", big: { v: Math.round(up / rows.length * 100), unit: "%" }, note: up + " 漲 · " + dn + " 跌 · " + (rows.length - up - dn) + " 平", viz: { type: "ring", v: up / rows.length * 100 } },
        { id: "mv", title: "最大漲跌幅", big: { v: Math.max(...rows.map(r => Math.abs(r.pct))), dec: 2, unit: "%" }, note: "幅度最大的 4 檔", viz: { type: "rank", v: rows.slice().sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 4).map(r => ({ label: r.name || r.code, v: Math.abs(r.pct), text: signed(r.pct), cls: r.pct > 0 ? "up" : r.pct < 0 ? "down" : "" })) } },
      ],
    };
  }
  function extras() {
    const panel = $("#dpBoard"); if (!panel || !window.TWB3Cards || !G.scene) return;
    const d = G.tab === "pipe" ? pipeData() : cityData(), box = $(".b3cards", panel);
    TWB3Cards.tags($(".b3tags", panel), d.tags);
    /* nothing to chart: say why instead of 讀取中 */
    const why = !d.cards && G.tab === "city" ? (!A.watch().length ? "自選股是空的" : A.DB.failed || A.DB.err || A.DB.list.length ? "讀不到行情" + (A.DB.err ? "（" + A.DB.err + "）" : "") : "") : "";
    if (why) { box._key = null; TWDom.html(box, `<p class="sub b3wait">${esc(why)}</p>`); }
    else TWB3Cards.cards(box, d.cards);
  }
  function stopCine() { if (!G.cine) return; G.cine = false; const b = $("#dpBoard [data-cine]"); if (b) b.setAttribute("aria-pressed", "false"); }
  /* the card over the map: totals and the last answers as a small line; the layer switches on the right */
  function spark(h) {
    if (h.length < 2) return "";
    const mx = Math.max(100, ...h.map(x => x.ms)), w = 150, hh = 34, pts = h.map((x, i) => [i / (h.length - 1) * w, hh - 3 - x.ms / mx * (hh - 6)]);
    return `<svg viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}" class="b3sp" aria-hidden="true"><polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ")}"/>${h.map((x, i) => x.ok ? "" : `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="2.4"/>`).join("")}</svg>`;
  }
  function hud() {
    extras();
    const el = $("#dpBoard .b3hud"); if (!el) return;
    if (G.tab === "pipe") {
      const t = G.scene && G.scene.total ? G.scene.total() : null;
      if (!t || !t.tot) { TWDom.html(el, `<span class="k">這次開啟後的請求</span><b class="big">0</b><span class="sub">等待第一趟…</span>`); return; }
      const rate = Math.round(t.ok / t.tot * 100);
      TWDom.html(el, `<span class="k">這次開啟後的請求</span><b class="big">${t.tot}</b><span class="sub"><span class="${rate < 100 ? "bad" : "ok"}">讀到 ${rate}%</span> · 平均 ${Math.round(t.ms)} ms</span>${spark(t.hist.slice(-24))}`);
    } else {
      const rows = (G.rows || []).filter(r => r.ok), up = rows.filter(r => r.pct > 0).length, dn = rows.filter(r => r.pct < 0).length, avg = rows.length ? rows.reduce((a, r) => a + r.pct, 0) / rows.length : 0;
      TWDom.html(el, `<span class="k">自選股</span><b class="big">${(G.rows || []).length} 檔</b><span class="sub"><span class="up">上漲 ${up}</span> · <span class="down">下跌 ${dn}</span> · 平均 ${avg > 0 ? "+" : avg < 0 ? "−" : ""}${Math.abs(avg).toFixed(2)}%</span>`);
    }
  }
  function layersUI() {
    const el = $("#dpBoard .b3layers"); if (!el) return;
    const layers = G.tab === "pipe" ? [["buildings", "建築"], ["routes", "路線"], ["labels", "標籤"], ["demand", "熱度"]] : [];
    TWDom.html(el, `<button type="button" class="chip" data-cine aria-pressed="${G.cine && !(window.TWSet && TWSet.calm())}">運鏡</button>` + layers.map(([k, t]) => `<button type="button" class="chip" data-l="${k}" aria-pressed="${!!G.layers[k]}">${t}</button>`).join(""));
    $$("[data-l]", el).forEach(b => b.addEventListener("click", () => { const k = b.dataset.l; G.layers[k] = !G.layers[k]; b.setAttribute("aria-pressed", String(G.layers[k])); if (G.scene && G.scene.setLayer) G.scene.setLayer(k, G.layers[k]); }));
    $("[data-cine]", el).addEventListener("click", e => { G.cine = !G.cine; e.currentTarget.setAttribute("aria-pressed", String(G.cine)); if (G.scene) G.scene.cine(G.cine); });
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
    setInterval(() => { if (G.scene && A.tabNow() === "dpBoard") hud(); }, 1000);
    new MutationObserver(() => { if (G.scene && A.tabNow() === "dpBoard") mount(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });   /* the map follows the theme */
    if (A.tabNow() === "dpBoard") mount();
  }
  if (window.TWDash && window.TWDash.api) init(); else document.addEventListener("twdash:ready", init, { once: true });
})();
