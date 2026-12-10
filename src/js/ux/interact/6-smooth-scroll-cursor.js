/* ======== from twflow.js ======== */
/* Flow layer: smooth wheel scrolling, a particle sweep when a page changes, and a soft light that follows the cursor.
   All three stand still when "reduce motion" is on, and none touches touch screens or trackpads (they already glide). */
(function () {
  "use strict";
  const root = document.documentElement, calm = () => !!(window.TWSet && window.TWSet.calm());
  const t0 = performance.now();

  /* ---------- smooth scrolling for a mouse wheel ---------- */
  let target = 0, cur = 0, raf = 0, own = false, pad = false, lastWheel = 0;
  const maxY = () => Math.max(0, root.scrollHeight - innerHeight);
  const SKIP = ".pal, .kbhelp, .wlcf-ov, .ctxmenu, textarea, input[type=range], select";
  function inner(el, dy) {   if (!(el instanceof Element)) return false;   /* an element in between that can scroll itself this way takes the wheel */
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      const c = getComputedStyle(el);
      if (/(auto|scroll)/.test(c.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
      }
    }
    return false;
  }
  function loop() {
    const d = target - cur;
    if (Math.abs(d) < 0.5) { cur = target; own = true; scrollTo(0, cur); raf = 0; setTimeout(() => { own = false; }, 30); return; }
    cur += d * 0.14; own = true; scrollTo(0, cur);
    raf = requestAnimationFrame(loop);
  }
  addEventListener("wheel", e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || calm() || TWDom.hidden(document)) return;
    /* a touchpad sends a stream of small, uneven (often fractional or sideways) steps, with bigger ones when flicked:
       once a stream shows any of that, the whole stream is left to the browser, or the two would fight and the page shakes */
    const now = performance.now(), dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    if (now - lastWheel > 400) pad = false; lastWheel = now;
    if (e.deltaMode === 0 && (e.deltaX !== 0 || !Number.isInteger(e.deltaY) || Math.abs(dy) < 50)) pad = true;
    if (pad) { if (raf) { cancelAnimationFrame(raf); raf = 0; own = false; } cur = target = scrollY; return; }
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (e.target.closest && e.target.closest(SKIP)) return;
    if (inner(e.target, dy)) return;
    if (!raf) { cur = target = scrollY; }
    const next = Math.min(maxY(), Math.max(0, target + dy));
    if (next === target && !raf) return;
    e.preventDefault(); target = next;
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: false });
  addEventListener("scroll", () => { if (!own && !raf) cur = target = scrollY; }, { passive: true });

  /* ---------- particles gather into the new page ---------- */
  let cv = null, ctx = null, anim = 0;
  function sweep() {
    if (calm() || TWDom.hidden(document) || performance.now() - t0 < 2500) return;
    if (!cv) { cv = document.createElement("canvas"); cv.className = "twsweep"; cv.setAttribute("aria-hidden", "true"); cv.setAttribute("data-noi18n", ""); document.body.appendChild(cv); ctx = cv.getContext("2d"); }
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    const left = W > 900 ? 280 : 0, top = 90, cols = Math.round((W - left) / 46), rows = Math.round((H - top) / 46);
    const cs = getComputedStyle(root), cols2 = [cs.getPropertyValue("--color-accent").trim() || "#5b8cff", cs.getPropertyValue("--aur-b").trim() || cs.getPropertyValue("--color-accent").trim() || "#2bd4c4"];
    const P = [];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = left + (i + .5) * (W - left) / cols, y = top + (j + .5) * (H - top) / rows, a = Math.random() * 6.283, r = 80 + Math.random() * 260;
      P.push({ x, y, sx: x + Math.cos(a) * r, sy: y + Math.sin(a) * r, d: Math.random() * 0.25, c: cols2[(i + j) & 1] });
    }
    cancelAnimationFrame(anim);
    const T0 = performance.now(), DUR = 760;
    (function f(now) {
      const k = (now - T0) / DUR;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (k >= 1.25) { cv.style.display = "none"; return; }
      cv.style.display = "";
      for (const p of P) {
        const t = Math.min(1, Math.max(0, (k - p.d) / 0.75)), e = 1 - Math.pow(1 - t, 3);
        ctx.globalAlpha = Math.sin(Math.PI * t) * 0.8; ctx.fillStyle = p.c;
        ctx.fillRect(p.sx + (p.x - p.sx) * e - 1.5, p.sy + (p.y - p.sy) * e - 1.5, 3, 3);
      }
      anim = requestAnimationFrame(f);
    })(T0);
  }
  /* the particle sweep on a page change was removed at the user's request (sweep() is kept but not called) */

  /* ---------- a soft light that follows the cursor ---------- */
  let glow = null, gx = -999, gy = -999, tx = -999, ty = -999, graf = 0;
  function gloop() {
    gx += (tx - gx) * 0.16; gy += (ty - gy) * 0.16;
    glow.style.transform = `translate(${gx - 280}px,${gy - 280}px)`;
    graf = Math.abs(tx - gx) + Math.abs(ty - gy) > 0.8 ? requestAnimationFrame(gloop) : 0;
  }
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || calm()) return;
    if (!glow) { glow = document.createElement("div"); glow.className = "twglow"; glow.setAttribute("aria-hidden", "true"); document.body.appendChild(glow); gx = e.clientX; gy = e.clientY; }
    glow.style.opacity = "1"; tx = e.clientX; ty = e.clientY;
    if (!graf) graf = requestAnimationFrame(gloop);
  }, { passive: true });
  document.addEventListener("pointerleave", () => { if (glow) glow.style.opacity = "0"; });

  const css = document.createElement("style");
  css.textContent = `.twsweep{position:fixed;inset:0;z-index:60;pointer-events:none}
.twglow{position:fixed;left:0;top:0;width:560px;height:560px;z-index:1;pointer-events:none;opacity:0;transition:opacity .4s;border-radius:50%;
 background:radial-gradient(circle,color-mix(in oklab,var(--color-accent) 16%,transparent),transparent 65%);will-change:transform}
[data-calm] .twglow,[data-calm] .twsweep{display:none}
@media (hover:none){.twglow{display:none}}`;
  document.head.appendChild(css);
})();

