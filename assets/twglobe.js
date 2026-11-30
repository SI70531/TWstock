/* TWstock: 他國股市 — one country at a time (美國 / 中國 / 日本 / 韓國): its indices, index futures, other gauges and leading
   companies, each with its trend line, plus a large chart of the main index. Quotes come from Yahoo Finance through the Worker
   (/tw/globe?c=us&r=1d) and refresh every 15 s while that market trades. This page does not add anything to the sidebar clock. */
(() => {
  "use strict";
  let A;
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? [...r.querySelectorAll(s)] : []);
  const C = [["us", "美國"], ["cn", "中國"], ["jp", "日本"], ["kr", "韓國"]], R = [["1d", "當日"], ["5d", "5 日"], ["1mo", "1 月"], ["6mo", "6 月"]];
  const G = { c: "us", r: "1d", data: null, key: "", tok: 0, timer: 0, err: "" };
  const EASE = "cubic-bezier(.215,.61,.355,1)", DUR = () => 750 * ((window.TWSet && window.TWSet.k()) || 1);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const dg = r => (r.s === "^TNX" ? 3 : /^(KRW|JPY)$/.test(r.cur) && !/^\^|=/.test(r.s) ? 0 : 2);
  const fmt = (v, d) => (Number.isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
  const pct = v => (Number.isFinite(v) ? (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + "%" : "—");
  const tpe = (ms, withDate) => { const t = new Date(ms + 8 * 3600e3).toISOString(); return (withDate ? +t.slice(5, 7) + "/" + +t.slice(8, 10) + " " : "") + t.slice(11, 16); };
  const axis = pts => { if (!pts.length) return ["", ""]; const a = pts[0][0] * 1000, b = pts[pts.length - 1][0] * 1000, long = b - a > 36 * 3600e3; return [a, b].map(t => (long ? tpe(t, true).split(" ")[0] : tpe(t))); };
  const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

  function build(panel) {
    try { const s = A.store.get("twgb", null); if (s && C.some(x => x[0] === s.c)) G.c = s.c; if (s && R.some(x => x[0] === s.r)) G.r = s.r; } catch (e) {}
    panel.innerHTML = `<div class="dcard gbhead"><div class="gbh1"><h3>他國股市</h3><span class="aitag gbst" hidden></span><span class="sub gbn"></span></div>
      <div class="gbctl"><div class="hmseg gbc" role="group" aria-label="國家">${C.map(([k, l]) => `<button type="button" data-g="${k}" aria-pressed="${k === G.c}">${l}</button>`).join("")}<i></i></div>
      <span class="chips gbr"><span class="clab">區間</span>${R.map(([k, l]) => `<button type="button" class="chip" data-r="${k}" aria-pressed="${k === G.r}">${l}</button>`).join("")}</span></div></div>
      <div class="gbbody"><div class="dcard"><p class="sub">讀取中…</p></div></div>`;
    const seg = $(".gbc", panel);
    seg.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b || b.dataset.g === G.c) return; $$("[data-g]", seg).forEach(x => x.setAttribute("aria-pressed", String(x === b))); A.segMark && A.segMark(seg); G.c = b.dataset.g; save(); load(true); });
    $(".gbr", panel).addEventListener("click", e => { const b = e.target.closest("[data-r]"); if (!b || b.dataset.r === G.r) return; $$("[data-r]", panel).forEach(x => x.setAttribute("aria-pressed", String(x === b))); G.r = b.dataset.r; save(); load(true); });
    requestAnimationFrame(() => A.segMark && A.segMark(seg));
    /* a card that scrolls away and comes back draws its lines again (its numbers count up through the shared observer) */
    if (window.IntersectionObserver) {
      const out = new WeakMap();
      G.io = new IntersectionObserver(es => es.forEach(en => { if (!en.isIntersecting) { out.set(en.target, performance.now()); return; } const w = out.get(en.target); out.delete(en.target); if (w && performance.now() - w > 100) lines(en.target); }), { threshold: 0.05 });
    }
    if (window.ResizeObserver) new ResizeObserver(() => { const w = $(".gbbig", panel); if (w && G.data && Math.abs(w.clientWidth - (G.bw || 0)) > 4) big(false); }).observe(panel);
  }
  const save = () => { try { A.store.set("twgb", { c: G.c, r: G.r }); } catch (e) {} };

  async function load(fresh) {
    const panel = $("#dpGlobe"); if (!panel) return;
    const tok = ++G.tok, key = G.c + ":" + G.r; clearTimeout(G.timer);
    if (fresh || G.key !== key) { G.data = null; G.key = ""; $(".gbbody", panel).innerHTML = `<div class="dcard"><p class="sub">讀取中…</p></div>`; $(".gbst", panel).hidden = true; $(".gbn", panel).textContent = ""; }
    try {
      const j = await A.J(`${A.worker}/tw/globe?c=${G.c}&r=${G.r}`); if (tok !== G.tok) return;
      if (!j || !Array.isArray(j.groups)) throw new Error("Worker 沒有回傳資料");
      G.err = ""; const first = G.key !== key; G.data = j; G.key = key;
      paint(first);
    } catch (e) {
      if (tok !== G.tok) return;
      G.err = (A.whyOf ? A.whyOf(e) : String(e && e.message || e));
      if (!G.data) { $(".gbbody", panel).innerHTML = `<div class="dcard"><p class="sub">讀不到資料（${esc(G.err)}）。</p></div>`; $(".gbn", panel).textContent = ""; }
    }
    if (tok === G.tok) G.timer = setTimeout(tick, G.data && G.data.open && G.r === "1d" ? 15000 : 120000);
  }
  const tick = () => { if (A.tabNow() === "dpGlobe" && !document.hidden) load(false); else G.timer = setTimeout(tick, 5000); };

  /* ---------- the page ---------- */
  function spark(r, base) {
    const p = r.pts || []; if (p.length < 2) return `<small class="gbnone">讀不到走勢</small>`;
    const ys = p.map(x => x[1]), b = Number.isFinite(base) ? base : ys[0], lo = Math.min(b, ...ys), hi = Math.max(b, ...ys), sp = hi - lo || 1, n = p.length - 1, t0 = p[0][0], tw = p[n][0] - t0 || 1;
    const Y = v => (37 - (v - lo) / sp * 34).toFixed(2), d = p.map((x, k) => (k ? "L" : "M") + ((x[0] - t0) / tw * 120).toFixed(2) + " " + Y(x[1])).join("");
    return `<svg class="gbsp" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><line class="gbbase" x1="0" x2="120" y1="${Y(b)}" y2="${Y(b)}"/><path class="${tone(r.last - b)}" d="${d}"/></svg>`;
  }
  const cellBase = r => (G.r === "1d" ? r.prev : NaN);
  function cell(r) {
    const ax = axis(r.pts || []);
    return `<div class="gbcell" data-k="gb:${esc(r.s)}"><span class="gbnm">${esc(r.n)}${r.open ? `<i class="gbdot" title="交易中"></i>` : ""}</span><b class="big gbv">${fmt(r.last, dg(r))}</b><i class="gbp ${tone(r.pct)}">${pct(r.pct)}</i>${spark(r, cellBase(r))}<div class="spax"><span>${ax[0]}</span><span>${ax[1]}</span></div></div>`;
  }
  /* indices and futures sit side by side when both have quotes; other rows run the full width. Columns always fill their rows (4 → 2×2 or 1×4, 8 → 2×4) */
  function group(g, half) {
    const ok = g.rows.filter(r => !r.miss), miss = g.rows.filter(r => r.miss), n = ok.length;
    const cols = half ? (n === 4 ? 2 : Math.min(n, 3)) : n > 4 ? Math.ceil(n / 2) : n, small = Math.min(n, 2);
    const note = miss.length ? `<p class="sub gbmiss">讀不到：${miss.map(r => esc(r.n)).join("、")}（Yahoo Finance 沒有回傳報價）</p>` : "";
    return `<div class="dcard gbg gb-${g.k}${half ? " gbhalf" : ""}" data-g="${g.k}"><div class="bd-h"><h3>${esc(g.t)}</h3></div>${ok.length ? `<div class="gbgrid" style="--n:${cols};--ns:${small}">${ok.map(cell).join("")}</div>` : ""}${note}</div>`;
  }
  function paint(first) {
    const panel = $("#dpGlobe"), j = G.data; if (!panel || !j) return;
    const st = $(".gbst", panel); st.hidden = false; st.textContent = j.open ? "交易中" : "休市"; st.className = "aitag gbst " + (j.open ? "up" : "");
    $(".gbn", panel).textContent = j.at ? tpe(j.at, true) + " 更新" : "";
    const body = $(".gbbody", panel), sig = G.key + "|" + j.groups.map(g => g.rows.map(r => r.s + (r.miss ? "-" : "+")).join(",")).join("|");
    if (first || body.dataset.sig !== sig) {
      body.dataset.sig = sig;
      const mr = j.groups.flatMap(g => g.rows).find(r => r.s === j.main && !r.miss);
      body.innerHTML = (mr ? `<div class="dcard gbmain" data-k="gb:${esc(mr.s)}"><div class="gbmh"><div><span class="gbnm">${esc(j.n)}・${esc(mr.n)}</span><b class="big gbv">${fmt(mr.last, dg(mr))}</b><i class="gbp ${tone(mr.pct)}">${pct(mr.pct)}</i></div><span class="sub gbmt"></span></div><div class="gbbig bscw"><svg class="bsc" aria-hidden="true"></svg><div class="bstip" hidden></div></div></div>` : "")
        + (() => { const has = k => j.groups.some(g => g.k === k && g.rows.some(r => !r.miss)), half = has("idx") && has("fut"); return j.groups.map(g => group(g, half && (g.k === "idx" || g.k === "fut"))).join(""); })();
      if (G.io) $$(".dcard", body).forEach(c => G.io.observe(c));
      big(false);
      /* everything arrives together: numbers count up and every line draws on the same clock */
      if (first && A.tabNow() === "dpGlobe") requestAnimationFrame(() => { window.twNumIn && window.twNumIn(body); lines(body); });
      return;
    }
    /* a refresh: numbers change in place (the shared odometer rolls them), lines are redrawn without replaying */
    j.groups.flatMap(g => g.rows).filter(r => !r.miss).forEach(r => {
      $$(`[data-k="gb:${CSS.escape(r.s)}"]`, body).forEach(c => {
        const v = $(".gbv", c), p = $(".gbp", c), t = fmt(r.last, dg(r)); if (v && v.textContent !== t) v.textContent = t;
        if (p) { p.textContent = pct(r.pct); p.className = "gbp " + tone(r.pct); }
        const sv = $(".gbsp", c); if (sv) { const tmp = document.createElement("div"); tmp.innerHTML = spark(r, cellBase(r)); const ns = tmp.firstElementChild; if (ns && ns.tagName.toLowerCase() === "svg") sv.innerHTML = ns.innerHTML; }
        const ax = $(".spax", c), a = axis(r.pts || []); if (ax) { ax.children[0].textContent = a[0]; ax.children[1].textContent = a[1]; }
        const nm = $(".gbnm", c); if (nm && c.classList.contains("gbcell")) nm.innerHTML = esc(r.n) + (r.open ? `<i class="gbdot" title="交易中"></i>` : "");
      });
    });
    big(false);
  }
  function lines(root) {
    if (window.TWSet && window.TWSet.calm()) return;
    $$(".gbsp", root).forEach(s => s.animate([{ clipPath: "inset(-4px 100% -4px 0)" }, { clipPath: "inset(-4px -4px -4px 0)" }], { duration: DUR(), easing: EASE }));
    if (root.querySelector && root.querySelector(".gbbig")) big(true);
  }

  /* ---------- the main index: a large line with its value axis, time axis and a pointer read-out ---------- */
  function big(animate) {
    const j = G.data, wrap = $("#dpGlobe .gbbig"); if (!j || !wrap) return;
    const r = j.groups.flatMap(g => g.rows).find(x => x.s === j.main && !x.miss), svg = $("svg", wrap), tip = $(".bstip", wrap); if (!r) return;
    const p = r.pts || [], W = wrap.clientWidth; if (!(W > 60) || p.length < 2) { svg.innerHTML = ""; return; } G.bw = W;
    const H = 240, pl = 58, pr = 12, pt = 12, pb = 24, pw = W - pl - pr, ph = H - pt - pb, base = G.r === "1d" ? r.prev : p[0][1];
    let lo = Math.min(...p.map(x => x[1]), Number.isFinite(base) ? base : Infinity), hi = Math.max(...p.map(x => x[1]), Number.isFinite(base) ? base : -Infinity); const pad = (hi - lo) * .08 || 1; lo -= pad; hi += pad;
    const t0 = p[0][0], t1 = p[p.length - 1][0], X = t => pl + (t - t0) / (t1 - t0 || 1) * pw, Y = v => pt + (hi - v) / (hi - lo) * ph, cls = tone(r.last - base), d = dg(r);
    const nice = x => { const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e; }, vs = nice((hi - lo) / 4);
    let grid = ""; for (let v = Math.ceil(lo / vs) * vs; v <= hi; v += vs) grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="gl"/><text x="${pl - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" class="gt">${fmt(v, vs < 1 ? 2 : 0)}</text>`;
    const long = t1 - t0 > 36 * 3600, nT = Math.max(2, Math.min(6, Math.floor(pw / 90)));
    for (let i = 0; i <= nT; i++) { const t = t0 + (t1 - t0) * i / nT, x = X(t); grid += `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === nT ? "end" : "middle"}" class="gt">${long ? tpe(t * 1000, true).split(" ")[0] : tpe(t * 1000)}</text>`; }
    if (Number.isFinite(base)) grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" class="gz"/>`;
    const ln = p.map((x, k) => (k ? "L" : "M") + X(x[0]).toFixed(1) + " " + Y(x[1]).toFixed(1)).join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H);
    svg.innerHTML = `${grid}<g class="gbln"><path d="${ln}L${X(t1).toFixed(1)} ${H - pb}L${X(t0).toFixed(1)} ${H - pb}Z" class="ar ${cls}"/><path d="${ln}" class="ln ${cls}"/></g><circle cx="${X(t1).toFixed(1)}" cy="${Y(p[p.length - 1][1]).toFixed(1)}" r="4" class="dt ${cls}"/><g class="bshv" opacity="0"><line y1="${pt}" y2="${H - pb}"/><circle r="4" class="${cls}"/></g>`;
    const last = p[p.length - 1][0] * 1000, mt = $("#dpGlobe .gbmt"); if (mt) mt.textContent = (G.r === "1d" ? "當日走勢" : R.find(x => x[0] === G.r)[1] + "走勢") + "・最後一筆 " + tpe(last, new Date(last + 8 * 3600e3).toISOString().slice(0, 10) !== today());
    if (!wrap.dataset.on) {
      wrap.dataset.on = "1";
      const hv = e => {
        const q = G.data && G.data.groups.flatMap(g => g.rows).find(x => x.s === G.data.main && !x.miss), P = q && q.pts; if (!P || P.length < 2) return;
        const rc = svg.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - rc.left - pl) / Math.max(1, rc.width - pl - pr))), tt = P[0][0] + (P[P.length - 1][0] - P[0][0]) * f;
        let k = 0, bd = Infinity; P.forEach((x, i) => { const dd = Math.abs(x[0] - tt); if (dd < bd) { bd = dd; k = i; } });
        const g = $(".bshv", svg); if (!g) return; const box = svg.viewBox.baseVal, Wb = box.width, a = P[0][0], b = P[P.length - 1][0];
        const lo2 = +svg.dataset.lo, hi2 = +svg.dataset.hi, x = pl + (P[k][0] - a) / (b - a || 1) * (Wb - pl - pr), y = pt + (hi2 - P[k][1]) / (hi2 - lo2) * (H - pt - pb);
        g.setAttribute("opacity", "1"); const l = $("line", g); l.setAttribute("x1", x); l.setAttribute("x2", x); const c = $("circle", g); c.setAttribute("cx", x); c.setAttribute("cy", y);
        tip.hidden = false; tip.textContent = tpe(P[k][0] * 1000, (b - a) > 36 * 3600) + "　" + fmt(P[k][1], dg(q)); const tw = tip.offsetWidth; tip.style.left = Math.max(4, Math.min(Wb - tw - 4, x - tw / 2)) + "px";
      };
      const off = () => { const g = $(".bshv", svg); if (g) g.setAttribute("opacity", "0"); tip.hidden = true; };
      wrap.addEventListener("pointermove", hv); wrap.addEventListener("pointerdown", hv); wrap.addEventListener("pointerleave", off); wrap.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") off(); });
    }
    svg.dataset.lo = lo; svg.dataset.hi = hi; tip.hidden = true;
    if (animate && !(window.TWSet && window.TWSet.calm())) { const g = $(".gbln", svg); if (g) g.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: DUR(), easing: EASE }); }
  }

  function init() {
    A = window.TWDash && window.TWDash.api; if (!A) return;
    const panel = $("#dpGlobe"); if (!panel) return;
    build(panel);
    document.addEventListener("twdash:tab", e => {
      if (e.detail !== "dpGlobe") return;
      A.segMark && A.segMark($(".gbc", panel));
      if (!G.data || G.key !== G.c + ":" + G.r) load(true);
      else { setTimeout(() => lines($(".gbbody", panel)), 60); load(false); }
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && A.tabNow() === "dpGlobe") load(false); });
    if (A.tabNow() === "dpGlobe") load(true);
  }
  if (window.TWDash && window.TWDash.api) init(); else document.addEventListener("twdash:ready", init, { once: true });
})();
