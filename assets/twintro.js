/* TWstock opening intro: a market "sun" of daily bars sweeps out, the price traces a ring, the name flips up, an iris opens on the site.
   Plays once per tab (a new tab or window); not in automated browsers unless ?intro=1. */
(() => {
  const robot = navigator.webdriver && !/[?&]intro=1/.test(location.search);
  let seen = false;
  try { seen = sessionStorage.getItem("twintro-seen") === "1" && !/[?&]intro=1/.test(location.search); sessionStorage.setItem("twintro-seen", "1"); } catch (e) {}
  if (robot || seen) { soloSignIn(); return; }

  /* counts every request the page makes while the intro plays */
  const NET = window.__twNet = { pend: 0, done: 0, total: 0, fail: 0 };
  if (window.fetch) { const of = window.fetch; window.fetch = function () { NET.pend++; NET.total++; const end = () => { NET.pend--; NET.done++; }; let r; try { r = of.apply(this, arguments); } catch (e) { NET.fail++; end(); throw e; } r.then(end, () => { NET.fail++; end(); }); return r; }; }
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
  function sizeFx() { const d = Math.min(devicePixelRatio || 1, 3); fx.width = innerWidth * d; fx.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); }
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

  /* ---------- opening intro: a stock chart draws itself, the name types out, an iris opens on the site ---------- */
  function playIntro() {
    const W = innerWidth, H = innerHeight;
    const el = document.createElement("div");
    el.className = "intro intro2"; el.setAttribute("aria-hidden", "true");
    let seed = 20261209;                                   /* the same picture every time */
    const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    /* a market "sun": 56 days around a circle, each a bar that grows outward (up days in the accent colour, down days in the chart colour),
       with the closing price traced as a ring inside them; the loading progress runs round the outside */
    const N = 56, S = Math.min(W, H) * .64, R0 = S * .25, RB = S * .07, RP = S * .2;
    const days = []; let px = 0;
    for (let i = 0; i < N; i++) { const ch = (rnd() - .42) * 1.4; px += ch; days.push({ ch, v: .35 + rnd() * .65 }); }
    const pmin = Math.min(...days.map((d, i) => days.slice(0, i + 1).reduce((s, x) => s + x.ch, 0))), pmax = Math.max(...days.map((d, i) => days.slice(0, i + 1).reduce((s, x) => s + x.ch, 0)));
    let acc = 0, bars = "", pts = "";
    days.forEach((d, i) => {
      acc += d.ch;
      const a = i / N * Math.PI * 2 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), len = RB * (.45 + d.v * 1.25), up = d.ch >= 0;
      bars += `<line class="sb ${up ? "u" : "d"}" x1="${(ca * R0).toFixed(1)}" y1="${(sa * R0).toFixed(1)}" x2="${(ca * (R0 + len)).toFixed(1)}" y2="${(sa * (R0 + len)).toFixed(1)}" style="--i:${i}"/>`;
      const r = RP - S * .05 + (acc - pmin) / (pmax - pmin || 1) * S * .07;
      pts += (i ? "L" : "M") + (Math.cos(a) * r).toFixed(1) + " " + (Math.sin(a) * r).toFixed(1);
    });
    pts += "Z";
    const codes = [["2330", "台積電"], ["2317", "鴻海"], ["2454", "聯發科"], ["2412", "中華電"], ["2881", "富邦金"], ["2882", "國泰金"], ["2603", "長榮"], ["0050", "元大台灣50"], ["2308", "台達電"], ["2891", "中信金"], ["3008", "大立光"], ["2382", "廣達"]];
    const chips = codes.map((c, i) => { const up = rnd() > .4, x = rnd() * 100, d = .55 + rnd() * .45; return `<span class="fchip ${up ? "u" : "d"}" style="--x:${x.toFixed(1)}vw;--d:${d.toFixed(2)};--t:${(9 + rnd() * 7).toFixed(1)}s;--w:${(-rnd() * 12).toFixed(1)}s"><b>${c[0]}</b>${c[1]}<i>${up ? "▲" : "▼"}${(rnd() * 3.5).toFixed(2)}%</i></span>`; }).join("");
    const CR = S * .46, CL = (2 * Math.PI * CR).toFixed(1);
    el.innerHTML = '<div class="blob b1"></div><div class="blob b2"></div><div class="dots"></div><div class="chips">' + chips + '</div>' +
      `<svg class="sun" viewBox="${-S / 2} ${-S / 2} ${S} ${S}" style="width:${S}px;height:${S}px"><g class="spin">${bars}</g>` +
      `<circle class="orbit" r="${(R0 - S * .012).toFixed(1)}"/><path class="pr" d="${pts}"/><circle class="head" r="5" opacity="0"/>` +
      `<circle class="prog0" r="${CR.toFixed(1)}"/><circle class="prog" r="${CR.toFixed(1)}" style="stroke-dasharray:${CL};stroke-dashoffset:${CL}"/></svg>` +
      '<div class="center"><div class="mk">TW</div><div class="ti"></div></div>';
    el.style.setProperty("--S", S + "px");
    document.body.appendChild(el);
    const svg = el.querySelector(".sun"), C = el.querySelector(".center"), prog = el.querySelector(".prog");
    const toScreen = (x, y) => { const r = svg.getBoundingClientRect(); return [r.left + r.width / 2 + x * r.width / S, r.top + r.height / 2 + y * r.height / S]; };
    el.setProgress = p => { prog.style.strokeDashoffset = String(CL * (1 - p)); };

    /* the bars sweep out clockwise, the price ring traces after them with a glowing head throwing sparks */
    el.querySelectorAll(".sb").forEach((b, i) => b.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.12)", offset: .65 }, { opacity: 1, transform: "scale(1)" }],
      { duration: 520, delay: 75 + i * 8, easing: "cubic-bezier(.2,1.2,.4,1)", fill: "both" }));
    const pr = el.querySelector(".pr"), head = el.querySelector(".head"), L = pr.getTotalLength();
    pr.style.strokeDasharray = L; pr.style.strokeDashoffset = L;
    const T0 = performance.now(), T_LINE = 900, D_LINE = 1300;
    let closed = false;
    (function trace(now) {
      if (closed) return;
      const k = Math.min(Math.max((now - T0 - T_LINE) / D_LINE, 0), 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      pr.style.strokeDashoffset = L * (1 - e);
      if (k > 0 && k < 1) {
        const pt = pr.getPointAtLength(L * e); head.setAttribute("cx", pt.x); head.setAttribute("cy", pt.y); head.setAttribute("opacity", "1");
        const [sx, sy] = toScreen(pt.x, pt.y); spawn(sx, sy, 2, Object.assign({ v0: 20, v1: 110, l0: .3, l1: .7, s0: 1, s1: 2.4, c: ["#8EB69B", "#DAF1DE"], drag: .92, force: "dark" }, FULL));
      } else if (k >= 1) head.setAttribute("opacity", "0");
      if (k < 1 || now - T0 < T_LINE + D_LINE + 50) requestAnimationFrame(trace);
    })(T0);
    /* the mark drops into the middle of the sun; the name's letters flip up one by one */
    const mk = el.querySelector(".mk"), ti = el.querySelector(".ti");
    mk.animate([{ transform: "translateY(-40px) scale(.4) rotate(-25deg)", opacity: 0, filter: "blur(8px)" }, { transform: "translateY(4px) scale(1.12) rotate(6deg)", opacity: 1, filter: "none", offset: .6 }, { transform: "none", opacity: 1 }],
      { duration: 700, delay: 600, easing: "cubic-bezier(.3,1.3,.5,1)", fill: "both" });
    setTimeout(() => { if (!closed) { const [mx, my] = rectCenter(mk); spawn(mx, my, 52, Object.assign({ v0: 80, v1: 380, l0: .5, l1: 1, s0: 1.2, s1: 3, c: GREENS, drag: .93, force: "dark" }, FULL)); } }, 1900);
    ti.innerHTML = "TWstock".split("").map((ch, i) => `<span style="--k:${i}">${ch}</span>`).join("");
    ti.querySelectorAll("span").forEach((sp, i) => sp.animate([{ transform: "translateY(.6em) rotateX(-90deg)", opacity: 0, filter: "blur(6px)" }, { transform: "translateY(-.08em) rotateX(12deg)", opacity: 1, filter: "none", offset: .7 }, { transform: "none", opacity: 1 }],
      { duration: 620, delay: 900 + i * 35, easing: "cubic-bezier(.2,1,.3,1)", fill: "both" }));

    /* the way out: a circle opens from the middle and the site shows through it */
    const ring = document.createElement("div");
    ring.className = "irisring"; ring.style.opacity = "0";
    document.body.appendChild(ring);
    function reveal() {
      if (closed) return;
      closed = true;
      C.animate([{ transform: "none", opacity: 1 }, { transform: "scale(1.5)", opacity: 0 }], { duration: 520, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" });
      const sv = el.querySelector(".sun"); if (sv) sv.animate([{ transform: "scale(1) rotate(0deg)", opacity: 1 }, { transform: "scale(2.6) rotate(40deg)", opacity: 0 }], { duration: 900, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" });   /* the sun bursts outward as the iris opens */
      const R = Math.hypot(W, H) / 2 + 30, t0 = performance.now(), D = 1000;
      ring.style.opacity = "1";
      setTimeout(() => { if (window.twReplayPage) window.twReplayPage(); }, 120);
      (function frame(now) {
        const k = Math.min((now - t0) / D, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, r = e * R;
        const m = "radial-gradient(circle at 50% 50%, transparent " + r + "px, #000 " + (r + 2) + "px)";
        el.style.webkitMaskImage = m; el.style.maskImage = m;
        ring.style.width = ring.style.height = (r * 2) + "px";
        ring.style.opacity = String(1 - k * k);
        if (k < 1) requestAnimationFrame(frame);
        else { el.remove(); ring.remove(); fx.remove(); }
      })(t0);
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
      dlg.innerHTML = '<div style="max-width:360px;width:100%;padding:22px 20px;border-radius:18px;background:var(--glass-solid,#fff);color:var(--color-ink,#111);box-shadow:0 20px 60px rgba(0,0,0,.35);text-align:center;font:inherit"><b style="display:block;font-size:1.05em;margin-bottom:8px">讀不到資料</b><p class="idmsg" style="margin:0 0 16px;font-size:.92em;line-height:1.6;opacity:.8"></p><div style="display:flex;gap:10px;justify-content:center"><button type="button" class="btn idre" style="min-height:40px;padding:0 16px">重新嘗試</button></div></div>';
      dlg.querySelector(".idmsg").textContent = why;
      dlg.querySelector(".idre").addEventListener("click", () => location.reload());
      el.appendChild(dlg);
      dlg.firstElementChild.animate([{ opacity: 0, transform: "translateY(16px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
    }
    function hideDlg() { if (!dlg) return; const d = dlg; dlg = null; d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).onfinish = () => d.remove(); }
    const st = document.createElement("div"); st.className = "sk ld"; st.style.bottom = "84px"; el.appendChild(st);
    const bar = { remove() {} };   /* the progress runs round the sun (el.setProgress) */
    let preDone = false;
    let coreIn = false, preStarted = false;
    document.addEventListener("twdash:list", () => { listIn = true; }, { once: true });
    try { document.fonts.ready.then(() => { fontsIn = true; }); } catch (e) { fontsIn = true; }
    setTimeout(() => { played = true; }, 3800);
    const T_START = performance.now(); let shown = 0;
    (function wait() {
      if (closed) return;
      const net = window.__twNet || { pend: 0, done: 0, total: 0 }, now = performance.now();
      if (net.pend === 0 && listIn) { if (!idleSince) idleSince = now; } else idleSince = 0;
      /* two stages: first everything the pages need (up to 20 s, slow phones included), then the stocks\' data cards, which may use whatever is left of the first 9 s */
      if (!coreIn && idleSince && now - idleSince > 700 && fontsIn) coreIn = true;
      if (coreIn && !preStarted) { preStarted = true; Promise.resolve(window.twPreStocks && window.twPreStocks()).catch(() => {}).then(() => { preDone = true; }); }
      const settled = coreIn && (preDone || now - T_START > 9000);
      const prog = Math.max(Math.min((now - T_START) / 20000, 1) * .35, net.total ? net.done / net.total : 0);
      shown = Math.max(shown, settled ? 1 : Math.min(prog, .96));   /* never moves backwards when more requests turn up */
      el.setProgress(shown);
      st.textContent = "載入資料中…";
      const offline = navigator.onLine === false, noData = played && !listIn && now - T_START > 6000 && NET.fail > 0 && NET.pend === 0;
      if (!settled && (offline || noData)) showDlg(offline ? "目前沒有網路連線，讀不到資料。連上網路後按「重新嘗試」。" : "資料來源沒有回應，讀不到資料。請稍後按「重新嘗試」。"); else if (dlg && !offline && !noData) hideDlg();
      if (forced || (!dlg && played && (settled || now - T_START > 20000))) { st.remove(); bar.remove(); signIn(reveal, el); return; }
      requestAnimationFrame(wait);
    })();
  }

  /* the last step of the intro (or, when the intro does not play, a screen of its own): an account. A device that already signed in goes straight on; otherwise a 4-digit login code is asked for */
  function signIn(done, el) {
    const A = window.twAcct; if (!A || A.get() || !window.twLogin) { done(); return; }
    if (el.classList.contains("intro")) el.removeAttribute("aria-hidden");
    window.twLogin.open(el, r => { if (r && r.reload) { location.reload(); return; } if (el.classList.contains("intro")) el.setAttribute("aria-hidden", "true"); done(); });
  }
  function soloSignIn() {
    const go = () => { if (!window.twAcct || window.twAcct.get()) return; const host = document.createElement("div"); host.className = "inlogsolo"; document.body.appendChild(host); signIn(() => host.remove(), host); };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go, { once: true });
  }
  playIntro();
})();
