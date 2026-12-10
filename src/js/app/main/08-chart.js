  /* ---------------- indicators ---------------- */
  const sma = (a, n) => a.map((_, i) => (i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n));
  const ema = (a, n) => { const k = 2 / (n + 1), o = []; a.forEach((v, i) => o.push(i ? o[i - 1] + k * (v - o[i - 1]) : v)); return o; };
  function calc(cs) {
    const cl = cs.map(c => c[4]), n = cs.length;
    const ma5 = sma(cl, 5), ma20 = sma(cl, 20), ma60 = sma(cl, 60);
    const sd = cl.map((_, i) => { if (i < 19) return null; const w = cl.slice(i - 19, i + 1), m = ma20[i]; return Math.sqrt(w.reduce((a, x) => a + (x - m) ** 2, 0) / 20); });
    const bu = ma20.map((m, i) => (m == null ? null : m + 2 * sd[i])), bl = ma20.map((m, i) => (m == null ? null : m - 2 * sd[i]));
    let k = 50, d = 50; const K = [], D = [];
    cs.forEach((c, i) => { const w = cs.slice(Math.max(0, i - 8), i + 1), h9 = Math.max(...w.map(x => x[2])), l9 = Math.min(...w.map(x => x[3])); const rsv = h9 === l9 ? 50 : (c[4] - l9) / (h9 - l9) * 100; k = k * 2 / 3 + rsv / 3; d = d * 2 / 3 + k / 3; K.push(k); D.push(d); });
    const e12 = ema(cl, 12), e26 = ema(cl, 26), dif = e12.map((v, i) => v - e26[i]), dea = ema(dif, 9), hist = dif.map((v, i) => v - dea[i]);
    const rsi = []; let ag = 0, al = 0;
    cl.forEach((v, i) => {
      if (!i) { rsi.push(null); return; }
      const ch = v - cl[i - 1], g = Math.max(ch, 0), l = Math.max(-ch, 0);
      if (i <= 14) { ag += g / 14; al += l / 14; rsi.push(i === 14 ? 100 - 100 / (1 + (al ? ag / al : 99)) : null); }
      else { ag = (ag * 13 + g) / 14; al = (al * 13 + l) / 14; rsi.push(100 - 100 / (1 + (al ? ag / al : 99))); }
    });
    return { cl, n, ma5, ma20, ma60, bu, bl, K, D, dif, dea, hist, rsi, vol: cs.map(c => c[5]), vma20: sma(cs.map(c => c[5]), 20) };
  }

  /* ---------------- the chart: price, volume and the chosen indicators in one drawing with a shared time axis ---------------- */
  /* the drawing is as wide, in its own units, as the box it goes into (280–720), so its text is not shrunk on a phone */
  const chartW = host => clamp(Math.round((host && host.clientWidth) || 720), 280, 720);
  function chartSVG(all, span, end, W = 720) {
    const N0 = Math.min(span, all.length), off = clamp(all.length - N0 - (end || 0), 0, Math.max(0, all.length - N0));
    const I = calc(all), cs = all.slice(off, off + N0), N = cs.length;
    const PL = 8, PR = 60, gap = 14;
    /* the extra indicators, worked out over the whole history so a long period has its warm-up */
    const XT = window.TWInd ? IND2.map(x => ({ x, d: window.TWInd.BY[x.k], r: window.TWInd.run(x.k, all, x.p), lab: window.TWInd.label(x.k, x.p) })).filter(e => e.d && e.r) : [];
    const panes = [{ k: "price", h: 250 }];
    if (IND.vol) panes.push({ k: "vol", h: 64 });
    if (IND.kd) panes.push({ k: "kd", h: 84 });
    if (IND.macd) panes.push({ k: "macd", h: 84 });
    if (IND.rsi) panes.push({ k: "rsi", h: 84 });
    XT.filter(e => e.d.kind === "pane").forEach(e => panes.push({ k: "x", e, h: 84 }));
    let y0 = 8; panes.forEach(p => { p.y = y0; y0 += p.h + gap; });
    const H = y0 + 8;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "K 線與技術指標");
    svg.setAttribute("class", "kchart");
    const add = (tag, attrs, cls, parent) => { const e = document.createElementNS(NS, tag); for (const a in attrs) e.setAttribute(a, attrs[a]); if (cls) e.setAttribute("class", cls); (parent || svg).appendChild(e); return e; };
    const X = i => PL + (W - PL - PR) * (i + 0.5) / N, bw = Math.max(2, (W - PL - PR) / N * 0.62);
    const sl = a => a.slice(off, off + N);
    const line = (arr, Y, cls) => add("path", { d: arr.map((v, i) => (v == null ? "" : (i && arr[i - 1] != null ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1))).join("") }, cls);
    const label = (p, t) => { add("text", { x: PL + 2, y: p.y + 11 }, "plabel").textContent = t; };
    panes.forEach(p => {
      const top = p.y, bot = p.y + p.h;
      if (p.k === "price") {
        const extra = IND.boll ? [...sl(I.bu), ...sl(I.bl)].filter(v => v != null) : [];
        XT.filter(e => e.d.kind === "over").forEach(e => { (e.r.lines || []).forEach(l => sl(l.v).forEach(v => { if (v != null && Number.isFinite(v)) extra.push(v); })); if (e.r.dots) sl(e.r.dots.v).forEach(v => { if (v != null) extra.push(v); }); });
        const hi = Math.max(...cs.map(c => c[2]), ...extra), lo = Math.min(...cs.map(c => c[3]), ...extra), pad = (hi - lo) * 0.06 || 1;
        const a = hi + pad, b = lo - pad, Y = v => top + p.h * (a - v) / (a - b);
        for (let g = 0; g <= 4; g++) { const y = top + p.h * g / 4, v = a - (a - b) * g / 4; add("line", { x1: PL, x2: W - PR, y1: y, y2: y }, "gridl"); add("text", { x: W - PR + 6, y: y + 4 }).textContent = fmt(v, dig(v)); }
        cs.forEach((c, i) => {
          const cls = c[4] >= c[1] ? "tk-up" : "tk-down", x = X(i);
          add("line", { x1: x, x2: x, y1: Y(c[2]), y2: Y(c[3]) }, "wick " + cls);
          add("rect", { x: x - bw / 2, y: Y(Math.max(c[1], c[4])), width: bw, height: Math.max(1, Math.abs(Y(c[1]) - Y(c[4]))) }, cls);
        });
        if (IND.boll) { line(sl(I.bu), Y, "bb"); line(sl(I.bl), Y, "bb"); }
        if (IND.ma) { line(sl(I.ma5), Y, "ma5"); line(sl(I.ma20), Y, "ma20"); line(sl(I.ma60), Y, "ma60"); }
        XT.filter(e => e.d.kind === "over").forEach(e => {
          (e.r.fill || []).forEach(f => {   /* a shaded band between two lines (channels, the Ichimoku cloud), drawn where both have values */
            const A = sl(f.a), Bf = sl(f.b); let seg = [];
            const flush = () => { if (seg.length > 1) add("path", { d: "M" + seg.map(i => X(i).toFixed(1) + " " + Y(A[i]).toFixed(1)).join("L") + "L" + seg.slice().reverse().map(i => X(i).toFixed(1) + " " + Y(Bf[i]).toFixed(1)).join("L") + "Z" }, "xf c" + f.c); seg = []; };
            A.forEach((v, i) => { if (v != null && Bf[i] != null) seg.push(i); else flush(); }); flush();
          });
          (e.r.lines || []).forEach(l => line(sl(l.v), Y, "xl c" + l.c + (l.dash ? " dash" : "")));
          if (e.r.dots) { const dv = sl(e.r.dots.v), du = sl(e.r.dots.up); dv.forEach((v, i) => { if (v != null) add("circle", { cx: X(i).toFixed(1), cy: Y(v).toFixed(1), r: 1.8 }, "xd " + (du[i] ? "up" : "down")); }); }
        });
        p.Y = Y; p.a = a; p.b = b;
      } else if (p.k === "vol") {
        const max = Math.max(...cs.map(c => c[5])) || 1, Y = v => bot - (p.h - 12) * v / max;
        cs.forEach((c, i) => add("rect", { x: X(i) - bw / 2, y: Y(c[5]), width: bw, height: Math.max(1, bot - Y(c[5])) }, (c[4] >= c[1] ? "tk-up" : "tk-down") + " volbar"));
        line(sl(I.vma20), Y, "ma20");
        add("text", { x: W - PR + 6, y: top + 10 }).textContent = fmt(max); label(p, "成交量（張）");
      } else if (p.k === "x") {
        const r = p.e.r, ser = (r.lines || []).map(l => [sl(l.v), "xl c" + l.c + (l.dash ? " dash" : "")]), hb = r.hist ? sl(r.hist.v) : null;
        const vals = [...ser.flatMap(x => x[0]), ...(hb || []), ...(r.guides || [])].filter(v => v != null && Number.isFinite(v));
        let lo = r.lo != null ? r.lo : Math.min(...vals), hi = r.hi != null ? r.hi : Math.max(...vals);
        if (!Number.isFinite(lo) || !Number.isFinite(hi)) { lo = 0; hi = 1; }
        if (hb && r.lo == null) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
        const span2 = hi - lo || 1, Y = v => top + 4 + (p.h - 8) * (hi - v) / span2, dg = Math.abs(hi) >= 1000 ? 0 : Math.abs(hi - lo) < 5 ? 2 : 1;
        (r.guides || []).forEach(v => { add("line", { x1: PL, x2: W - PR, y1: Y(v), y2: Y(v) }, "gridl"); add("text", { x: W - PR + 6, y: Y(v) + 4 }).textContent = String(v); });
        if (!(r.guides || []).length) [hi, lo].forEach(v => { add("text", { x: W - PR + 6, y: Y(v) + (v === hi ? 10 : -2) }).textContent = fmt(v, dg); });
        if (hb) hb.forEach((v, i) => { if (v != null) add("rect", { x: X(i) - bw / 2, y: Math.min(Y(v), Y(0)), width: bw, height: Math.max(1, Math.abs(Y(v) - Y(0))) }, (v >= 0 ? "tk-up" : "tk-down") + " volbar"); });
        ser.forEach(([a, c]) => line(a, Y, c));
        label(p, p.e.lab);
      } else {
        let series, lo, hi, bars = null, guides = [];
        if (p.k === "kd") { series = [[sl(I.K), "ik"], [sl(I.D), "id"]]; lo = 0; hi = 100; guides = [20, 80]; label(p, "KD(9)"); }
        else if (p.k === "rsi") { series = [[sl(I.rsi), "ik"]]; lo = 0; hi = 100; guides = [30, 70]; label(p, "RSI(14)"); }
        else { bars = sl(I.hist); series = [[sl(I.dif), "ik"], [sl(I.dea), "id"]]; const v = [...sl(I.dif), ...sl(I.dea), ...bars]; lo = Math.min(...v); hi = Math.max(...v); guides = [0]; label(p, "MACD(12,26,9)"); }
        const span2 = hi - lo || 1, Y = v => top + 4 + (p.h - 8) * (hi - v) / span2;
        guides.forEach(v => { add("line", { x1: PL, x2: W - PR, y1: Y(v), y2: Y(v) }, "gridl"); add("text", { x: W - PR + 6, y: Y(v) + 4 }).textContent = String(v); });
        if (bars) bars.forEach((v, i) => add("rect", { x: X(i) - bw / 2, y: Math.min(Y(v), Y(0)), width: bw, height: Math.max(1, Math.abs(Y(v) - Y(0))) }, (v >= 0 ? "tk-up" : "tk-down") + " volbar"));
        series.forEach(([a, c]) => line(a, Y, c));
      }
    });
    [0, Math.floor((N - 1) / 2), N - 1].forEach((i, k) => add("text", { x: X(i), y: H - 1, "text-anchor": k === 0 ? "start" : k === 2 ? "end" : "middle" }, "xlabel").textContent = tLab(cs[i][0]));
    const clip = add("clipPath", { id: "kclip" }); add("rect", { x: PL, y: panes[0].y, width: W - PL - PR, height: panes[0].h }, "", clip);
    const tg = add("g", { "clip-path": "url(#kclip)" }, "tlines");
    const band = add("rect", { x: 0, y: 8, width: 6, height: H - 22, rx: 3 }, "kband"); band.style.opacity = 0;
    const cross = add("line", { x1: 0, x2: 0, y1: 8, y2: H - 14 }, "cross"); cross.style.opacity = 0;
    const PP = panes[0], hline = add("line", { x1: PL, x2: W - PR, y1: 0, y2: 0 }, "cross hl"), dot = add("circle", { r: 3.5, cx: 0, cy: 0 }, "kdot");
    const ytag = add("g", {}, "ytag"), ytr = add("rect", { x: W - PR + 1, y: -9, width: PR - 2, height: 18, rx: 4 }, "", ytag), ytt = add("text", { x: W - PR + 6, y: 4 }, "", ytag);
    const xtag = add("g", {}, "ytag xtag"), xtr = add("rect", { x: -42, y: H - 17, width: 84, height: 16, rx: 4 }, "", xtag), xtt = add("text", { x: 0, y: H - 5, "text-anchor": "middle" }, "", xtag);
    const ring = add("circle", { r: 8, cx: 0, cy: 0 }, "kring");
    [hline, dot, ytag].forEach(e => { e.style.opacity = 0; });
    const at = i => {
      const j = off + i, c = cs[i], d = dig(c[4]), v = x => (x == null ? "—" : fmt(x, d));
      const xv = XT.map(e => { const parts = [...(e.r.lines || []).map(l => [l.n, l.v[j]]), ...(e.r.hist ? [["", e.r.hist.v[j]]] : []), ...(e.r.dots ? [["SAR", e.r.dots.v[j]]] : [])].filter(q => q[1] != null && Number.isFinite(q[1])); return parts.length ? "　" + e.lab + " " + parts.map(q => (q[0] && parts.length > 1 ? q[0] + " " : "") + fmt(q[1], Math.abs(q[1]) >= 1000 ? 0 : 2)).join(" ") : ""; }).join("");
      return `${tLab(c[0], true)}　開 ${fmt(c[1], d)}　高 ${fmt(c[2], d)}　低 ${fmt(c[3], d)}　收 ${fmt(c[4], d)}　量 ${fmt(c[5])} 張` + xv +
        (IND.ma ? `　MA5 ${v(I.ma5[j])}　MA20 ${v(I.ma20[j])}　MA60 ${v(I.ma60[j])}` : "") +
        (IND.kd ? `　K ${fmt(I.K[j], 1)}　D ${fmt(I.D[j], 1)}` : "") + (IND.rsi && I.rsi[j] != null ? `　RSI ${fmt(I.rsi[j], 1)}` : "") +
        (IND.macd ? `　DIF ${fmt(I.dif[j], 2)}　MACD ${fmt(I.dea[j], 2)}` : "");
    };
    const hit = e => { const r = svg.getBoundingClientRect(); return clamp(Math.round(((e.clientX - r.left) / r.width * W - PL) / (W - PL - PR) * N - 0.5), 0, N - 1); };
    return { svg, N, off, cs, all, tg, plotFrac: (W - PL - PR) / W, read: at, hit,
      plot: { x0: PL, x1: W - PR, y0: PP.y, y1: PP.y + PP.h },
      xOf: ai => X(ai - off), yOf: v => PP.Y(v),
      /* the pointer in chart terms: which bar (fractional, counted over the whole history) and which price */
      at(e) {
        const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width * W, sy = (e.clientY - r.top) / r.height * H;
        return { ai: off + ((sx - PL) / (W - PL - PR) * N - 0.5), price: PP.a - (PP.a - PP.b) * (sy - PP.y) / PP.h, inPrice: sy >= PP.y && sy <= PP.y + PP.h };
      },
      mark(i, e) {
        const bw = Math.max(3, (W - PL - PR) / N * 0.9);
        band.setAttribute("x", (X(i) - bw / 2).toFixed(1)); band.setAttribute("width", bw.toFixed(1)); band.style.opacity = 1;
        { const tx = clamp(X(i), PL + 42, W - PR - 42); xtag.setAttribute("transform", `translate(${tx.toFixed(1)} 0)`); xtt.textContent = tLab(cs[i][0], true); xtag.style.opacity = 1; }
        cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.style.opacity = 1;
        dot.setAttribute("cx", X(i)); dot.setAttribute("cy", PP.Y(cs[i][4])); dot.setAttribute("class", "kdot " + (cs[i][4] >= cs[i][1] ? "up" : "down")); dot.style.opacity = 1;
        ring.setAttribute("cx", X(i)); ring.setAttribute("cy", PP.Y(cs[i][4])); ring.setAttribute("class", "kring " + (cs[i][4] >= cs[i][1] ? "up" : "down")); ring.style.opacity = 1;
        const r = svg.getBoundingClientRect(), sy = e && r.height ? (e.clientY - r.top) / r.height * H : -1;
        if (sy >= PP.y && sy <= PP.y + PP.h) {
          /* magnet: near the bar's close, the line and its tag snap onto the close */
          const cy = PP.Y(cs[i][4]), snap = Math.abs(sy - cy) < 9, ly = snap ? cy : sy, v = snap ? cs[i][4] : PP.a - (PP.a - PP.b) * (sy - PP.y) / PP.h;
          hline.setAttribute("y1", ly); hline.setAttribute("y2", ly); hline.style.opacity = 1; hline.classList.toggle("snap", snap);
          ytag.setAttribute("transform", `translate(0 ${ly.toFixed(1)})`); ytt.textContent = fmt(v, dig(v)); ytag.style.opacity = 1;
        } else { hline.style.opacity = 0; ytag.style.opacity = 0; }
      },
      unmark() { [band, cross, hline, dot, ytag, xtag, ring].forEach(x => { x.style.opacity = 0; }); } };
  }

  /* the floating reading next to the pointer: date, OHLC, change against the day before, volume */
  const ktip = document.createElement("div"); ktip.className = "ktip"; TWDom.hide(ktip, true);
  function showTip(c, i, e, host) {
    const b = c.cs[i], prev = i > 0 ? c.cs[i - 1][4] : (c.off > 0 ? null : null), d = dig(b[4]);
    const ch = prev ? (b[4] / prev - 1) * 100 : NaN, t = tone(b[4] - (prev || b[1]));
    TWDom.html(ktip, `<b>${tLab(b[0], true)}</b><div><span>開</span><em>${fmt(b[1], d)}</em><span>高</span><em>${fmt(b[2], d)}</em><span>低</span><em>${fmt(b[3], d)}</em><span>收</span><em class="${t}">${fmt(b[4], d)}</em></div><p><i class="${tone(ch)}">${ok(ch) ? pct(ch) : ""}</i>　量 ${fmt(b[5])} 張</p>`);
    TWDom.hide(ktip, false);
    const r = host.getBoundingClientRect(), x = e.clientX - r.left + host.scrollLeft, y = e.clientY - r.top, w = ktip.offsetWidth || 180;
    ktip.style.transform = `translate(${Math.round(Math.max(host.scrollLeft + 4, x + 16 + w > r.width + host.scrollLeft ? x - w - 16 : x + 16))}px, ${Math.round(clamp(y - 30, 4, r.height - 90))}px)`;
  }
  function chartInput(cb, box) {
    const read = () => $(".cread", box);
    const idle = () => { const c = KV.c; if (!c) return; read().textContent = c.read(c.N - 1); c.unmark(); TWDom.hide(ktip, true); };
    const hover = e => { const c = KV.c; if (!c) return; const i = c.hit(e); c.mark(i, e); read().textContent = c.read(i); showTip(c, i, e, cb); };
    cb.addEventListener("pointerdown", e => {
      if (!KV.c || e.button > 0) return;
      if (KV.draw) {
        const a = KV.c.at(e); if (!a.inPrice) return;
        e.preventDefault(); try { cb.setPointerCapture(e.pointerId); } catch (er) {}
        KV.pen = { a, x: e.clientX, y: e.clientY, g: null }; return;
      }
      KV.drag = { x: e.clientX, end: KV.end, moved: false, id: e.pointerId }; hover(e);
    });
    cb.addEventListener("pointermove", e => {
      const c = KV.c, d = KV.drag; if (!c) return;
      if (KV.pen) {
        const p = KV.pen, b = c.at(e);
        if (p.g) TWDom.remove(p.g);
        p.g = lineEls(c, c.xOf(p.a.ai), c.yOf(p.a.price), c.xOf(b.ai), c.yOf(b.price), "pen");
        hover(e); return;
      }
      if (d) {
        if (!d.moved && Math.abs(e.clientX - d.x) > 5) { d.moved = true; cb.classList.add("panning"); try { cb.setPointerCapture(d.id); } catch (er) {} }
        if (d.moved) {
          const per = c.svg.getBoundingClientRect().width * c.plotFrac / c.N, ne = clamp(d.end + Math.round((e.clientX - d.x) / per), 0, Math.max(0, KV.len - KV.span));
          if (ne !== KV.end) { KV.end = ne; drawChart(false, true); }
        }
      }
      hover(e);
    });
    const up = e => {
      if (KV.pen) {
        const p = KV.pen, c = KV.c; KV.pen = null;
        if (p.g) TWDom.remove(p.g);
        if (c && e && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) {
          const b = c.at(e), i1 = clamp(Math.round(p.a.ai), 0, c.all.length - 1), i2 = clamp(Math.round(b.ai), 0, c.all.length - 1);
          if (i1 !== i2) {
            const [x, y] = i1 < i2 ? [[i1, p.a.price], [i2, b.price]] : [[i2, b.price], [i1, p.a.price]], r2 = v => Math.round(v * 100) / 100;
            store.set(linesKey(), [...(store.get(linesKey(), []) || []), { d1: c.all[x[0]][0], p1: r2(x[1]), d2: c.all[y[0]][0], p2: r2(y[1]) }].slice(-12));
          }
        }
        drawChart(false); return;
      }
      if (KV.drag && KV.drag.moved) { cb.classList.remove("panning"); drawChart(false); } KV.drag = null;
    };
    cb.addEventListener("pointerup", up); cb.addEventListener("pointercancel", up);
    cb.addEventListener("pointerleave", () => { if (!KV.drag) idle(); });
    cb.addEventListener("wheel", e => {
      const c = KV.c; if (!c || !e.deltaY || KV.len < 21) return;
      e.preventDefault();
      const ns = clamp(Math.round(KV.span * (e.deltaY > 0 ? 1.18 : 1 / 1.18)), 20, KV.len); if (ns === KV.span) return;
      const i = c.hit(e), ai = c.off + i, frac = (i + 0.5) / c.N, nOff = Math.round(ai + 0.5 - frac * ns);   /* the day under the pointer stays under it */
      KV.span = ns; KV.end = clamp(KV.len - ns - nOff, 0, KV.len - ns);
      drawChart(false, true); hover(e);
      clearTimeout(cb._wt); cb._wt = setTimeout(() => drawChart(false), 250);
    }, { passive: false });
    cb.addEventListener("dblclick", () => { KV.span = SPAN; KV.end = 0; drawChart(true); });
  }

