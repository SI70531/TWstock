/* TWstock opening intro: a fly-through over a 3D forest of candlesticks that slows onto the mark, the name flips up, an iris opens on the site.
   Plays once per tab (a new tab or window); not in automated browsers unless ?intro=1. */
(() => {
  const robot = navigator.webdriver && !/[?&]intro=1/.test(location.search);
  let seen = false;
  try { seen = sessionStorage.getItem("twintro-seen") === "1" && !/[?&]intro=1/.test(location.search); sessionStorage.setItem("twintro-seen", "1"); } catch (e) {}
  if (robot || seen) { soloSignIn(); return; }

  /* counts every request the page makes while the intro plays (TWDom.fetch counts into it) */
  const NET = window.__twNet = { pend: 0, done: 0, total: 0, fail: 0 };
  const fx = document.createElement("canvas");
  fx.id = "fx"; fx.setAttribute("aria-hidden", "true");
  document.body.appendChild(fx);
  const g = fx.getContext("2d");
  const FULL = { a0: 0, a1: 6.283 };
  const GREENS = ["#235347", "#8EB69B", "#DAF1DE", "#ffffff"];
  /* on the light theme the pale sparks would vanish, so they are swapped for deeper greens (and drawn normally, not added) */
  const isLight = () => document.documentElement.dataset.theme === "light";
  const LMAP = { "#DAF1DE": "#235347", "#ffffff": "#4f8a6e", "#b9e4c6": "#3f7a62", "#8EB69B": "#2f6b57", "#F0A8A0": "#C0463A", "#ff8c82": "#D9534A" };
  let P = [], fxRaf = 0, fxLast = 0;
  function sizeFx() { const d = Math.min(devicePixelRatio || 1, 1.5); fx.width = innerWidth * d; fx.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); }
  addEventListener("resize", sizeFx);
  sizeFx();
  function spawn(x, y, n, o) {
    const light = isLight() && o.force !== "dark";
    for (let i = 0; i < n; i++) {
      const a = o.a0 + Math.random() * (o.a1 - o.a0), sp = o.v0 + Math.random() * (o.v1 - o.v0);
      P.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g || 0, drag: o.drag || .96, life: 0,
        max: o.l0 + Math.random() * (o.l1 - o.l0), s: o.s0 + Math.random() * (o.s1 - o.s0),
        c: (() => { const c = o.c[(Math.random() * o.c.length) | 0]; return light ? (LMAP[c] || c) : c; })(), add: !light, rect: !!o.rect && Math.random() < .65, r: Math.random() * 6.3, vr: (Math.random() - .5) * 14 });
    }
    if (!fxRaf) fxRaf = requestAnimationFrame(fxFrame);
  }
  function fxFrame(now) {
    const dt = Math.min((now - (fxLast || now)) / 1000, .05);
    fxLast = now;
    g.clearRect(0, 0, innerWidth, innerHeight);
    P = P.filter(p => {
      p.life += dt;
      if (p.life >= p.max) return false;
      const dr = Math.pow(p.drag, dt * 60);
      p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      const k = 1 - p.life / p.max;
      g.globalAlpha = Math.min(1, k * 1.8);
      g.fillStyle = p.c;
      g.globalCompositeOperation = p.add ? "lighter" : "source-over";
      g.save(); g.translate(p.x, p.y); g.rotate(p.r);
      if (p.rect) g.fillRect(-p.s, -p.s * .5, p.s * 2, p.s);
      else { g.beginPath(); g.arc(0, 0, Math.max(.4, p.s * (.4 + k * .6)), 0, 6.283); g.fill(); }
      g.restore();
      return true;
    });
    g.globalAlpha = 1;
    if (P.length) fxRaf = requestAnimationFrame(fxFrame);
    else { fxRaf = 0; fxLast = 0; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
  const rectCenter = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  /* ---------- opening intro: the camera flies through a 3D forest of candlesticks, slows down, and the mark rises on the horizon ---------- */
  function playIntro() {
    const el = document.createElement("div");
    el.className = "intro intro3"; el.setAttribute("aria-hidden", "true");
    TWDom.html(el, '<canvas class="fly"></canvas><div class="halo"></div><div class="center"><div class="rg"></div><div class="rg"></div><div class="mk">' + window.twMark + '</div><div class="ti"></div></div><i class="probe"></i>');
    document.body.appendChild(el);
    document.documentElement.classList.add("introing");    /* the site underneath is neither laid out nor painted while nobody can see it */
    const FONT = getComputedStyle(el).fontFamily || "sans-serif";   /* read once: asking on every frame makes the browser restyle the whole page */
    const cv = el.querySelector(".fly"), c = cv.getContext("2d"), C = el.querySelector(".center");
    let W = 0, H = 0, HZ = 0, F = 0, Q = 1, VG = null, fs = 0, fn = 0;   /* Q: render scale, lowered by itself if frames run long */
    function size() {
      W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 1.5) * Q; VG = null;
      cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
      HZ = Math.round(H * .44); F = Math.max(W * .55, H * .75);
      el.style.setProperty("--hz", HZ + "px");
    }
    size(); addEventListener("resize", size);
    let seed = 20261209;                                   /* the same forest every time */
    const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

    /* theme colours as numbers (accent = up days, cool = down days), so the far candles can fade into the sky */
    const probe = el.querySelector(".probe"), one = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    one.canvas.width = one.canvas.height = 1;
    const rgb = (css, fb) => { probe.style.color = fb; probe.style.color = css; const v = getComputedStyle(probe).color; one.clearRect(0, 0, 1, 1); one.fillStyle = fb; one.fillStyle = v; one.fillRect(0, 0, 1, 1); const d = one.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
    const LT = isLight();
    const COL = { bg: rgb("var(--bg-0)", LT ? "#e9eff6" : "#05070c"), up: rgb("var(--color-accent)", "#e0a93a"), dn: rgb("var(--color-cool)", "#6f9fe0"), ink: rgb("var(--color-ink)", LT ? "#1d2433" : "#eef1f5") };
    const shade = (a, k) => k > 1 ? a.map(v => v + (255 - v) * (k - 1)) : a.map(v => v * k);
    const fogc = (a, f) => "rgb(" + (a[0] + (COL.bg[0] - a[0]) * f | 0) + "," + (a[1] + (COL.bg[1] - a[1]) * f | 0) + "," + (a[2] + (COL.bg[2] - a[2]) * f | 0) + ")";
    const rgba = (a, al) => "rgba(" + (a[0] | 0) + "," + (a[1] | 0) + "," + (a[2] | 0) + "," + al.toFixed(3) + ")";

    /* the forest: lanes of daily candles on both sides of an open road; each lane is one stock's chart, so neighbours in a row continue the same price walk */
    const STEP = 1.15, NPER = 48, DEPTH = STEP * NPER, BW = .42, ROAD = 1.9, LANEW = 1.4;
    const lanes = [];
    for (let k = 0; k < 6; k++) for (const sg of [-1, 1]) lanes.push({ x: sg * (ROAD + k * LANEW), p: .9 + rnd() * 1.4 });
    const nextC = (L, z, o) => { const op = L.p, ch = (rnd() - .48) * 1.15, cl = Math.min(3.6, Math.max(.3, op + ch)); L.p = cl;
      o = o || {}; o.L = L; o.x = L.x; o.z = z; o.y0 = Math.min(op, cl); o.y1 = Math.max(op, cl) + .08; o.hi = o.y1 + .05 + rnd() * .4; o.lo = Math.max(.04, o.y0 - .05 - rnd() * .4); o.up = cl >= op; o.j = rnd() - .5; return o; };
    const cands = [];
    lanes.forEach(L => { for (let i = 0; i < NPER; i++) cands.push(nextC(L, 2 + i * STEP)); });
    const dust = []; for (let i = 0; i < 90; i++) dust.push({ x: (rnd() - .5) * 16, y: rnd() * 5.5, z: rnd() * DEPTH });

    /* the camera: starts high, banked and very fast, then eases down onto the road and almost stops; the reveal kicks it forward again */
    const calm = !!(window.TWSet && TWSet.calm());
    const TS = 2.9;                                        /* seconds of fly-in */
    let camZ = 0, camY = 3.6, v = 0, boost = 0, progT = 0, progS = 0, closed = false, iris0 = 0;   /* iris0: when the circle started to open */
    let last = 0, tt = 0, started = false;                 /* tt: the flight's own clock. It stands still while the browser is busy, so a slow moment never makes the camera jump */
    let camX = 0, Fz = 1;                                    /* a slow sway and a slight zoom as we arrive */
    const P = (x, y, z) => { const d = z - camZ; if (d < .2) return null; const s = F * Fz / d; return [W / 2 + (x - camX) * s, HZ - (y - camY) * s, s, d]; };
    const fogOf = d => Math.min(1, Math.max(0, (d - 6) / (DEPTH - 12))) ** .85;
    /* floating ticker tags between the candles, and soft light discs drifting up the screen */
    const TAGS = [["2330", 1.2], ["2317", -.6], ["2454", 2.1], ["0050", .4], ["2882", -1.1], ["3008", 1.8], ["2603", -2.3], ["1301", .7]].map(([n, g], i) => ({ n, g, x: (i % 2 ? 1 : -1) * (2.3 + rnd() * 4.6), y: 2.7 + rnd() * 2.3, z: 6 + i * DEPTH / 8 + rnd() * 3 }));
    const BOKEH = []; for (let i = 0; i < 22; i++) BOKEH.push({ u: rnd(), v: rnd(), r: 6 + rnd() * 26, a: .04 + rnd() * .08, ph: rnd() * 6.3, sp: .01 + rnd() * .02, up: rnd() > .4 });

    function poly(pts, fill) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); }
    function candle(q, mir) {
      const d = q.z - camZ; if (d < .35 || d > DEPTH) return;
      const f = fogOf(d), near = Math.min(1, (d - .35) / 1.2); if ((1 - f) * near * (mir ? .2 : 1) < .03) return;   /* lost in the haze */
      const x0 = q.x - BW / 2, x1 = q.x + BW / 2, z0 = q.z - BW / 2, z1 = q.z + BW / 2;
      const a = P(x0, q.y1, z0), b = P(x1, q.y0, z0); if (!a || !b) return;
      if (b[0] < -40 || a[0] > W + 40 || b[1] < -40 || a[1] > H + 40) return;
      const base = shade(q.up ? COL.up : COL.dn, 1 + (q.j || 0) * .16), al = (1 - f) * near * (mir ? .2 : 1);   /* far ones fade into the sky; the nearest ones fade too so they don't hit the lens */
      c.globalAlpha = al;
      if (d > 26) { c.fillStyle = fogc(base, 0); c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.globalAlpha = 1; return; }   /* far off only the body can be made out */
      /* speed streaks trail behind each candle while the camera is fast */
      if (v > 5 && d < 16 && al > .1 && !mir) {
        const m = (q.y0 + q.y1) / 2, s0 = P(q.x, m, z0), s1 = P(q.x, m, z0 + Math.min(v * .085, 6));
        if (s0 && s1) { c.strokeStyle = rgba(base, Math.min(.5, v / 70)); c.lineWidth = Math.max(1, s0[2] * BW * .22); c.beginPath(); c.moveTo(s0[0], s0[1]); c.lineTo(s1[0], s1[1]); c.stroke(); }
      }
      const w0 = P(q.x, q.hi, q.z), w1 = P(q.x, q.lo, q.z);
      if (w0 && w1) { c.strokeStyle = fogc(shade(base, .85), 0); c.lineWidth = Math.max(1, w0[2] * .05); c.beginPath(); c.moveTo(w0[0], w0[1]); c.lineTo(w1[0], w1[1]); c.stroke(); }
      const sx = q.x > 0 ? x0 : x1;                        /* the side that faces the road */
      const s00 = P(sx, q.y0, z0), s01 = P(sx, q.y1, z0), s11 = P(sx, q.y1, z1), s10 = P(sx, q.y0, z1);
      if (s00 && s11 && Math.abs(s11[0] - s00[0]) > .6) poly([s00, s01, s11, s10], fogc(shade(base, .62), 0));
      const ty = q.y1 < camY ? q.y1 : q.y0 > camY ? q.y0 : null;
      if (ty != null) { const t0 = P(x0, ty, z0), t1 = P(x1, ty, z0), t2 = P(x1, ty, z1), t3 = P(x0, ty, z1); if (t0 && t2) poly([t0, t1, t2, t3], fogc(shade(base, ty === q.y1 ? 1.25 : .5), 0)); }
      const bw = b[0] - a[0], bh = b[1] - a[1];
      if (d < (Q < 1 ? 7 : 14) && !mir && bh > 3) { const gr = c.createLinearGradient(0, a[1], 0, b[1]); gr.addColorStop(0, rgba(shade(base, mir ? .8 : 1.2), 1)); gr.addColorStop(1, rgba(shade(base, .74), 1)); c.fillStyle = gr; } else c.fillStyle = fogc(base, 0);
      c.fillRect(a[0], a[1], bw, bh);
      if (d < 10 && Q === 1 && !mir && bw > 3) { c.strokeStyle = rgba(shade(base, 1.8), .5); c.lineWidth = Math.max(1, bw * .05); c.beginPath(); c.moveTo(a[0] + .5, b[1]); c.lineTo(a[0] + .5, a[1] + .5); c.lineTo(b[0], a[1] + .5); c.stroke(); }
      c.globalAlpha = 1;
    }

    const candleM = q => candle({ x: q.x, z: q.z, up: q.up, j: q.j, y0: -q.y1, y1: -q.y0, hi: -q.lo, lo: -q.hi }, true);
const BS = document.createElement("canvas"); BS.width = BS.height = 64; { const bg = BS.getContext("2d"), gr = bg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); bg.fillStyle = gr; bg.fillRect(0, 0, 64, 64); }
    const BSC = {}; const bsOf = (col, a) => { const key = col.join() + "|" + a; if (!BSC[key]) { const q = document.createElement("canvas"); q.width = q.height = 64; const x = q.getContext("2d"); x.fillStyle = rgba(col, a); x.fillRect(0, 0, 64, 64); x.globalCompositeOperation = "destination-in"; x.drawImage(BS, 0, 0); BSC[key] = q; } return BSC[key]; };
    const t0ok = () => tt > .25;
    function frame(now) {
      if (!el.isConnected) return;
      if (!started || el.dataset.still) { last = 0; requestAnimationFrame(frame); return; }   /* nothing is drawn while the front page covers it */
      const raw = last ? Math.min((now - last) / 1000, .05) : 0, dt = raw; last = now; tt += raw;
      if (raw > 0 && t0ok(now)) { fs += raw; fn++; if (fn >= 12) { const avg = fs / fn; fs = fn = 0; if (avg > .021 && Q > .5) { Q = Math.max(.5, Q - .25); size(); } } }
      const t = calm ? TS + 1 : tt, k = Math.min(t / TS, 1), e = 1 - Math.pow(1 - k, 3);
      v = (calm ? 0 : .8 + 52 * Math.pow(Math.max(0, 1 - t / TS), 2.3)) + boost;
      camZ += v * dt; camY = 3.6 - 2.25 * e;
      const roll = (1 - e) * .16 * Math.sin(t * 2.2 + .6);
      camX = calm ? 0 : Math.sin(t * .9) * .32 * (1 - e * .85); Fz = 1 + .1 * e;
      progS += (progT - progS) * Math.min(1, dt * 6);
      /* recycle what the camera has passed to the far end, continuing that lane's chart */
      for (const q of cands) if (q.z - camZ < .3) nextC(q.L, q.z + DEPTH, q);
      for (const p of dust) if (p.z - camZ < .3) { p.z += DEPTH; p.x = (rnd() - .5) * 16; p.y = rnd() * 5.5; }

      c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      c.fillStyle = "rgb(" + COL.bg.join(",") + ")"; c.fillRect(0, 0, W, H);
      c.save(); c.translate(W / 2, HZ); c.rotate(roll); c.translate(-W / 2, -HZ);
      /* sky glow at the vanishing point, brightening as we arrive */
      const gl = c.createRadialGradient(W / 2, HZ, 0, W / 2, HZ, Math.max(W, H) * (.35 + .25 * e));
      gl.addColorStop(0, rgba(COL.up, (LT ? .22 : .3) * (.4 + .6 * e))); gl.addColorStop(.45, rgba(COL.dn, LT ? .08 : .1)); gl.addColorStop(1, rgba(COL.bg, 0));
      c.fillStyle = gl; c.fillRect(-W, -H, W * 3, H * 3);
      /* soft discs of light drift up behind everything */
      if (!LT) c.globalCompositeOperation = "lighter";
      for (const b of BOKEH) { const bx = (b.u * W + Math.sin(t * .25 + b.ph) * 26 + W) % W, by = (((b.v - t * b.sp) % 1) + 1) % 1 * H, bc = b.up ? COL.up : COL.dn; c.drawImage(bsOf(bc, Math.min(1, b.a * (LT ? .8 : 1.4))), bx - b.r, by - b.r, b.r * 2, b.r * 2); }
      c.globalCompositeOperation = "source-over";
      /* a faint glossy floor: the candles are mirrored in it */
      const fg = c.createLinearGradient(0, HZ, 0, H); fg.addColorStop(0, rgba(COL.up, LT ? .08 : .12)); fg.addColorStop(1, rgba(COL.bg, 0)); c.fillStyle = fg; c.fillRect(-W, HZ, W * 3, H);
      /* the ground: lane lines running to the horizon and cross lines rushing past */
      c.lineWidth = 1;
      for (let i = -7; i <= 7; i++) {
        const gx = i === 0 ? null : Math.sign(i) * (ROAD - LANEW / 2 + (Math.abs(i) - 1) * LANEW); if (gx == null) continue;
        const n = P(gx, 0, camZ + .6), fz = P(gx, 0, camZ + DEPTH); if (!n || !fz) continue;
        const lg = c.createLinearGradient(n[0], n[1], fz[0], fz[1]); lg.addColorStop(0, rgba(Math.abs(i) === 1 ? COL.up : COL.ink, Math.abs(i) === 1 ? .5 : .14)); lg.addColorStop(1, rgba(COL.ink, 0));
        c.strokeStyle = lg; c.beginPath(); c.moveTo(n[0], n[1]); c.lineTo(fz[0], fz[1]); c.stroke();
      }
      for (let gz = Math.ceil(camZ / 2) * 2; gz < camZ + DEPTH; gz += 2) {
        const l = P(-14, 0, gz), r = P(14, 0, gz); if (!l) continue;
        c.strokeStyle = rgba(COL.ink, .12 * (1 - fogOf(gz - camZ))); c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(r[0], r[1]); c.stroke();
      }
      /* the price line runs down the middle of the road, glowing */
      c.lineCap = "round"; c.lineJoin = "round";
      let pv = null;
      for (let z = Math.max(camZ + .5, Math.ceil(camZ * 2) / 2); z < camZ + DEPTH; z += .5) {
        const y = .34 + .2 * Math.sin(z * .19) + .12 * Math.sin(z * .53 + 1), x = .35 * Math.sin(z * .11), p = P(x, y, z);
        if (pv && p) { const al = (1 - fogOf(p[3])) * Math.min(1, (p[3] - .5) / 2); c.lineCap = "butt"; c.strokeStyle = rgba(COL.up, al * .12); c.lineWidth = Math.max(4, p[2] * .14); c.beginPath(); c.moveTo(pv[0], pv[1]); c.lineTo(p[0], p[1]); c.stroke(); c.lineCap = "round"; c.strokeStyle = fogc(COL.up, 1 - al); c.lineWidth = Math.max(1.2, p[2] * .045); c.beginPath(); c.moveTo(pv[0], pv[1]); c.lineTo(p[0], p[1]); c.stroke(); }
        pv = p;
      }
      /* dust streaks give the speed */
      if (!LT) c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      if (v > 3) for (const p of dust) {
        const a = P(p.x, p.y, p.z), b = P(p.x, p.y, p.z + Math.min(v * .06, 4)); if (!a || !b) continue;
        c.strokeStyle = rgba(LT ? COL.ink : COL.up, Math.min(.6, v / 60) * (1 - fogOf(a[3]))); c.lineWidth = Math.max(.6, a[2] * .012); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      }
      c.globalCompositeOperation = "source-over";
      /* candles, far to near */
      cands.sort((a, b) => b.z - a.z);
      for (const q of cands) if (q.z - camZ < DEPTH * (Q < 1 ? .2 : .4)) candleM(q);
      for (const q of cands) candle(q);
      /* ticker tags float between the candles */
      for (const tg of TAGS) {
        if (tg.z - camZ < 1) { tg.z += DEPTH; tg.x = Math.sign(tg.x) * -1 * (2.3 + rnd() * 4.6); tg.y = 2.7 + rnd() * 2.3; tg.g = (rnd() - .45) * 4.4; }
        const p = P(tg.x, tg.y, tg.z); if (!p) continue;
        const al = (1 - fogOf(p[3])) * Math.min(1, (p[3] - 1.4) / 2.5) * (1 - .6 * e); if (al < .05) continue;
        const fs = Math.max(9, Math.min(28, p[2] * .32)), txt = tg.n + "  " + (tg.g >= 0 ? "▲" : "▼") + Math.abs(tg.g).toFixed(1) + "%", col = tg.g >= 0 ? COL.up : COL.dn;
        c.font = "600 " + fs + "px " + FONT; const tw = c.measureText(txt).width, px = fs * .6, py = fs * .45;
        c.globalAlpha = al; c.fillStyle = rgba(COL.bg, .6); c.beginPath(); c.roundRect ? c.roundRect(p[0] - tw / 2 - px, p[1] - fs / 2 - py, tw + px * 2, fs + py * 2, fs * .5) : c.rect(p[0] - tw / 2 - px, p[1] - fs / 2 - py, tw + px * 2, fs + py * 2); c.fill();
        c.strokeStyle = rgba(col, .55); c.lineWidth = 1; c.stroke(); c.fillStyle = rgba(col, 1); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(txt, p[0], p[1] + fs * .04); c.globalAlpha = 1;
      }
      c.restore();
      /* the edges fall into shadow */
      if (!VG) { VG = document.createElement("canvas"); VG.width = Math.ceil(W / 2); VG.height = Math.ceil(H / 2); const x = VG.getContext("2d"), vg = x.createRadialGradient(W / 4, H / 4, Math.min(W, H) * .17, W / 4, H / 4, Math.hypot(W, H) * .31); vg.addColorStop(0, rgba(COL.bg, 0)); vg.addColorStop(1, rgba(COL.bg, LT ? .4 : .66)); x.fillStyle = vg; x.fillRect(0, 0, VG.width, VG.height); }
      c.drawImage(VG, 0, 0, W, H);
      if (iris0) {
        const k = Math.min((now - iris0) / 1000, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, r = Math.max(0, e * (Math.hypot(W, H) / 2 + 30));
        c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000"; c.beginPath(); c.arc(W / 2, H / 2, r, 0, 6.2832); c.fill();
        c.globalCompositeOperation = "source-over"; c.globalAlpha = 1 - k * k; c.strokeStyle = rgba(COL.up, 1); c.lineWidth = 2; c.beginPath(); c.arc(W / 2, H / 2, r, 0, 6.2832); c.stroke(); c.globalAlpha = 1;
        if (k >= 1) { TWDom.remove(el); TWDom.remove(fx); removeEventListener("resize", size); removeEventListener("resize", sizeFx); return; }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    el.setProgress = p => { progT = Math.max(progT, Math.min(1, p)); };

    /* the mark comes out of the vanishing point as we arrive (small and far, then close), the name's letters flip up under it */
    const mk = el.querySelector(".mk"), ti = el.querySelector(".ti");
    C.style.visibility = "hidden";
    function begin() {
      if (started) return;
      started = true; C.style.visibility = "";
      setTimeout(() => { played = true; }, 3800);
      TWDom.animate(mk, [{ transform: "scale(.06)", opacity: 0 }, { transform: "scale(.3)", opacity: 1, offset: .35 }, { transform: "scale(1.1)", opacity: 1, offset: .8 }, { transform: "none", opacity: 1 }],
        { duration: 700, delay: 700, easing: "cubic-bezier(.5,0,.2,1)", fill: "both" });
      el.querySelectorAll(".rg").forEach((rg, i) => TWDom.animate(rg, [{ transform: "scale(.6)", opacity: .85 }, { transform: "scale(5.5)", opacity: 0 }], { duration: 1500, delay: 2800 + i * 260, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" }));
      setTimeout(() => { if (!closed) { const [mx, my] = rectCenter(mk); spawn(mx, my, 52, Object.assign({ v0: 80, v1: 380, l0: .5, l1: 1, s0: 1.2, s1: 3, c: GREENS, drag: .93, force: "dark" }, FULL)); } }, 2900);
      TWDom.html(ti, "TWstock".split("").map((ch, i) => `<span style="--k:${i}">${ch}</span>`).join(""));
      ti.querySelectorAll("span").forEach((sp, i) => TWDom.animate(sp, [{ transform: "translateY(.6em) rotateX(-90deg)", opacity: 0 }, { transform: "translateY(-.08em) rotateX(12deg)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }],
        { duration: 620, delay: 1300 + i * 35, easing: "cubic-bezier(.2,1,.3,1)", fill: "both" }));
      TWDom.animate(el.querySelector(".halo"), [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 900, fill: "both" });
    }

    /* the way out: a circle opens from the middle and the site shows through it */
    function reveal() {
      if (closed) return;
      closed = true;
      /* the site gets its layout and first paint behind the still scene; only then does the circle open, so the opening itself never stutters */
      document.documentElement.classList.remove("introing"); document.documentElement.classList.add("introut");
      const open = () => {
        el.style.background = "none";
        TWDom.animate(C, [{ transform: "none", opacity: 1 }, { transform: "scale(1.5)", opacity: 0 }], { duration: 520, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" });
        TWDom.animate(el.querySelector(".halo"), [{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
        iris0 = performance.now();
        (function kick(n) { if (!el.isConnected) return; boost = Math.min(70, boost + 4); if (n < 40) requestAnimationFrame(() => kick(n + 1)); })(0);   /* the camera surges forward as the iris opens */
        setTimeout(() => { if (window.twReplayPage) window.twReplayPage(); }, 120);
        setTimeout(() => document.documentElement.classList.remove("introut"), 1100);
      };
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(open)));
    }
    /* the intro is a real stage: the site opens once the show has played AND everything it reads has arrived (first list, every request settled for a moment, fonts), so nothing hitches afterwards.
       After 20 s it opens whatever is still missing; those parts say "讀取中…" or "讀不到" themselves. If the show ends before the data does, the status line and a progress bar carry the wait. */
    let listIn = false, played = false, fontsIn = false, idleSince = 0, forced = false, dlg = null;
    /* no connection (or nothing could be read): the intro still plays, then a window says so, with a way to try again or to go in anyway */
    function showDlg(why) {
      if (dlg) { const m = dlg.querySelector(".idmsg"); if (m) m.textContent = why; return; }
      dlg = document.createElement("div");
      dlg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);z-index:5;padding:20px";
      dlg.setAttribute("role", "alertdialog"); dlg.setAttribute("aria-modal", "true");
      TWDom.html(dlg, '<div style="max-width:360px;width:100%;padding:22px 20px;border-radius:18px;background:var(--glass-solid,#fff);color:var(--color-ink,#111);box-shadow:0 20px 60px rgba(0,0,0,.35);text-align:center;font:inherit"><b style="display:block;font-size:1.05em;margin-bottom:8px">讀不到資料</b><p class="idmsg" style="margin:0 0 16px;font-size:.92em;line-height:1.6;opacity:.8"></p><div style="display:flex;gap:10px;justify-content:center"><button type="button" class="btn idre" style="min-height:40px;padding:0 16px">重新嘗試</button></div></div>');
      dlg.querySelector(".idmsg").textContent = why;
      dlg.querySelector(".idre").addEventListener("click", () => location.reload());
      el.appendChild(dlg);
      TWDom.animate(dlg.firstElementChild, [{ opacity: 0, transform: "translateY(16px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
    }
    function hideDlg() { if (!dlg) return; const d = dlg; dlg = null; TWDom.animate(d, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).onfinish = () => TWDom.remove(d); }
    const st = document.createElement("div"); st.className = "sk ld"; st.style.bottom = "84px"; el.appendChild(st);
    const bar = { remove() {} };   /* the progress is the light along the horizon (el.setProgress) */
    let preDone = false;
    let coreIn = false, preStarted = false;
    document.addEventListener("twdash:list", () => { listIn = true; }, { once: true });
    try { document.fonts.ready.then(() => { fontsIn = true; }); } catch (e) { fontsIn = true; }
    /* take off once the site's own script has run: that is the one long block of work, and it would freeze the fastest part of the flight */
    const ready = () => requestAnimationFrame(() => requestAnimationFrame(begin));
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready, { once: true }); else ready();
    setTimeout(begin, 1500);
    const T_START = performance.now(); let shown = 0;
    (function wait() {
      if (closed) return;
      const net = window.__twNet || { pend: 0, done: 0, total: 0 }, now = performance.now();
      if (net.pend === 0 && listIn) { if (!idleSince) idleSince = now; } else idleSince = 0;
      /* enter as soon as the animation has played and the stock list is in; everything else keeps loading in the background (hard cap 20 s) */
      if (!coreIn && listIn && fontsIn) coreIn = true;
      if (coreIn && !preStarted) { preStarted = true; Promise.resolve(window.twPreStocks && window.twPreStocks()).catch(() => {}).then(() => { preDone = true; }); }
      const settled = coreIn;
      const prog = Math.max(Math.min((now - T_START) / 20000, 1) * .35, net.total ? net.done / net.total : 0);
      shown = Math.max(shown, settled ? 1 : Math.min(prog, .96));   /* never moves backwards when more requests turn up */
      el.setProgress(shown);
      st.textContent = "載入資料中…";
      const offline = navigator.onLine === false, noData = played && !listIn && now - T_START > 6000 && NET.fail > 0 && NET.pend === 0;
      if (!settled && (offline || noData)) showDlg(offline ? "目前沒有網路連線，讀不到資料。連上網路後按「重新嘗試」。" : "資料來源沒有回應，讀不到資料。請稍後按「重新嘗試」。"); else if (dlg && !offline && !noData) hideDlg();
      if (forced || (!dlg && played && (settled || now - T_START > 20000))) { TWDom.remove(st); TWDom.remove(bar); signIn(reveal, el); return; }
      requestAnimationFrame(wait);
    })();
  }

  /* the last step of the intro (or, when the intro does not play, a screen of its own): an account. A device that already signed in goes straight on; otherwise a 4-digit login code is asked for */
  function signIn(done, el) {
    const A = window.twAcct; if (!A || A.get() || !window.twLogin) { done(); return; }
    if (el.classList.contains("intro")) el.removeAttribute("aria-hidden");
    window.twLanding.open(el, r => { if (r && r.reload) { location.reload(); return; } if (el.classList.contains("intro")) el.setAttribute("aria-hidden", "true"); done(); });
  }
  function soloSignIn() {
    const go = () => { if (!window.twAcct || window.twAcct.get()) return; const host = document.createElement("div"); host.className = "inlogsolo"; document.body.appendChild(host); signIn(() => TWDom.remove(host), host); };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go, { once: true });
  }
  playIntro();
})();
