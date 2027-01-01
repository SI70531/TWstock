/* ======== from twpill.js ======== */
/* Liquid pill controls, used across the site:
   - hold to confirm (重設帳戶, 登出, 清除本機資料): press and hold, the pill fills, a percentage chip rides above it, then ✓ and bubbles
   - slide to confirm (模擬交易 下單): drag the knob to the end, the track floods with colour and turns into a ✓ pill
   - quantity stepper (模擬交易 股數): − / ＋ one lot, a "+1 張" chip pops off the button
   - a count bud that rises above the search box (搜尋): "12 檔股票"
   - a knob that slides and stretches between the choices of a settings row
   - share bloom on a stock page: satellites bud out of the button (複製連結, 分享, 複製代號), copying lifts a "已複製" chip
   Every animation follows 減少動態效果 (TWSet.calm). */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = () => !!(window.TWSet && window.TWSet.calm && window.TWSet.calm());
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* ---------- small bubbles that float off a pill after a success ---------- */
  function bubbles(el, n = 4) {
    if (calm() || !el || !el.isConnected) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const b = document.createElement("i"); b.className = "pbub"; const s = 5 + Math.random() * 6;
      b.style.cssText = `left:${r.right - 18 - Math.random() * 26}px;top:${r.top + 4}px;width:${s}px;height:${s}px`;
      document.body.appendChild(b);
      const dx = (Math.random() - .3) * 40, dy = -(30 + Math.random() * 46);
      TWDom.animate(b, [{ transform: "translate(0,0) scale(.3)", opacity: 0 }, { transform: `translate(${dx * .4}px,${dy * .4}px) scale(1)`, opacity: 1, offset: .25 }, { transform: `translate(${dx}px,${dy}px) scale(.8)`, opacity: 0 }],
        { duration: 900 + Math.random() * 500, delay: i * 70, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" }).onfinish = () => TWDom.remove(b);
    }
  }
  /* ---------- a chip that lifts off an element (copied, +1 張, a count) ---------- */
  function lift(el, text, tone) {
    if (!el || !el.isConnected) return;
    const r = el.getBoundingClientRect(), c = document.createElement("span");
    c.className = "plift" + (tone ? " " + tone : ""); c.textContent = text; document.body.appendChild(c);
    c.style.left = (r.left + r.width / 2) + "px"; c.style.top = (r.top - 6) + "px";
    if (calm()) { setTimeout(() => TWDom.remove(c), 900); return; }
    TWDom.animate(c, [{ transform: "translate(-50%, 0) scale(.6, .3)", opacity: 0 }, { transform: "translate(-50%, -26px) scale(1.08, .92)", opacity: 1, offset: .35 }, { transform: "translate(-50%, -30px) scale(1)", opacity: 1, offset: .7 }, { transform: "translate(-50%, -44px) scale(.96)", opacity: 0 }],
      { duration: 1100, easing: "cubic-bezier(.2,.8,.3,1)" }).onfinish = () => TWDom.remove(c);
  }
  /* ---------- a pill turns into a ✓ result for a moment ---------- */
  function done(el, text, tone, ms = 1500) {
    if (!el) return;
    const keep = el.innerHTML;
    el.classList.add("pdone"); if (tone) el.classList.add(tone);
    TWDom.html(el, CHECK + `<span>${text}</span>`);
    if (!calm()) TWDom.animate(el, [{ transform: "scale(.86)" }, { transform: "scale(1.06)", offset: .55 }, { transform: "scale(1)" }], { duration: 480, easing: "cubic-bezier(.2,1.4,.4,1)" });
    bubbles(el);
    return new Promise(res => setTimeout(() => { if (el.isConnected) { el.classList.remove("pdone", tone || "_"); TWDom.html(el, keep); } res(); }, ms));
  }

  /* ---------- hold to confirm: any [data-hold] button; when the hold completes it fires "hold:done" ---------- */
  let holding = null;
  function holdStart(btn) {
    if (holding || btn.disabled || btn.classList.contains("pdone")) return;
    const ms = +btn.dataset.hold || 1100, t0 = performance.now(), chip = document.createElement("span");
    chip.className = "pholdpct"; btn.appendChild(chip); btn.classList.add("pholding");
    const h = holding = { btn, chip, raf: 0, ok: false };
    const step = now => {
      if (holding !== h) return;
      const p = Math.min(1, (now - t0) / ms);
      btn.style.setProperty("--hp", (p * 100).toFixed(1) + "%"); chip.textContent = Math.round(p * 100) + "%";
      if (!calm()) btn.style.transform = `translateX(${(Math.sin(now / 22) * p * 1.6).toFixed(2)}px)`;   /* a small tremor that grows as it fills */
      if (p >= 1) { h.ok = true; holdEnd(true); return; }
      h.raf = requestAnimationFrame(step);
    };
    h.raf = requestAnimationFrame(step);
  }
  function holdEnd(fire) {
    const h = holding; if (!h) return; holding = null; cancelAnimationFrame(h.raf);
    const { btn, chip } = h; TWDom.remove(chip); btn.style.transform = "";
    if (fire && h.ok) {
      btn.classList.remove("pholding"); btn.style.removeProperty("--hp");
      done(btn, btn.dataset.holdDone || "完成", "danger", 900).then(() => btn.dispatchEvent(new CustomEvent("hold:done", { bubbles: true })));
    } else {
      btn.classList.remove("pholding");
      if (!calm()) TWDom.animate(btn, [{ "--hp": getComputedStyle(btn).getPropertyValue("--hp") || "0%" }, { "--hp": "0%" }], { duration: 280, easing: "ease-out" });
      btn.style.removeProperty("--hp");
    }
  }
  document.addEventListener("pointerdown", e => { const b = e.target.closest && e.target.closest("[data-hold]"); if (b && e.button === 0) { e.preventDefault(); holdStart(b); } });
  ["pointerup", "pointercancel", "pointerleave"].forEach(t => document.addEventListener(t, () => { if (holding && !holding.ok) holdEnd(false); }, true));
  document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { const b = e.target.closest && e.target.closest("[data-hold]"); if (b) { e.preventDefault(); holdStart(b); } } });
  document.addEventListener("keyup", e => { if ((e.key === "Enter" || e.key === " ") && holding && !holding.ok) holdEnd(false); });
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-hold]"); if (b && !b.classList.contains("pdone")) { e.stopImmediatePropagation(); e.preventDefault(); if (!holding && e.detail) lift(b, "按住不放", "warn"); } }, true);   /* a plain click does nothing on a hold button */

  /* ---------- slide to confirm: resolves true when the knob reaches the end, false on ✕ ---------- */
  function slide(host, { label, tone = "buy", doneText }) {
    return new Promise(resolve => {
      TWDom.html(host, `<div class="pslide ${tone}" role="group" aria-label="${label}"><span class="psfill"></span><button type="button" class="psknob" aria-label="${label}：向右滑或按 Enter 確認"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><span class="pslabel">${label}</span><span class="psring" aria-hidden="true"></span></div><button type="button" class="pscancel" aria-label="取消">✕</button>`);
      TWDom.hide(host, false);
      const tr = $(".pslide", host), kn = $(".psknob", tr), fill = $(".psfill", tr), lab = $(".pslabel", tr);
      if (!calm()) TWDom.animate(tr, [{ opacity: 0, transform: "scaleX(.6)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,1.2,.4,1)" });
      let x = 0, dragging = false, sx = 0, max = 0, fin = false;
      const set = v => { x = Math.max(0, Math.min(max, v)); const f = max ? x / max : 0; kn.style.transform = `translateX(${x}px) scale(${1 + .08 * Math.sin(f * Math.PI)})`; fill.style.width = (x + kn.offsetWidth) + "px"; lab.style.opacity = String(1 - f * 1.2); tr.style.setProperty("--sf", f.toFixed(3)); };
      const measure = () => { max = tr.clientWidth - kn.offsetWidth - 8; };
      measure(); set(0);
      const finish = async ok => {
        if (fin) return; fin = true;
        if (ok) {
          set(max); tr.classList.add("ok"); lab.style.opacity = "1"; lab.textContent = doneText || "已確認"; TWDom.html(kn, CHECK);
          if (!calm()) TWDom.animate(tr, [{ transform: "scale(1)" }, { transform: "scale(1.04, .94)", offset: .4 }, { transform: "scale(1)" }], { duration: 420, easing: "cubic-bezier(.2,1.4,.4,1)" });
          bubbles(tr, 5);
        }
        resolve(ok);
      };
      kn.addEventListener("pointerdown", e => { measure(); dragging = true; sx = e.clientX - x; kn.setPointerCapture(e.pointerId); tr.classList.add("drag"); });
      kn.addEventListener("pointermove", e => { if (dragging) set(e.clientX - sx); });
      const up = () => {
        if (!dragging) return; dragging = false; tr.classList.remove("drag");
        if (x > max * .86) finish(true);
        else { const from = x, t0 = performance.now(); const back = now => { const k = Math.min(1, (now - t0) / 380), e = 1 - Math.pow(1 - k, 3) * Math.cos(k * 6) * (1 - k); set(from * (1 - e)); if (k < 1 && !fin) requestAnimationFrame(back); }; requestAnimationFrame(back); }
      };
      kn.addEventListener("pointerup", up); kn.addEventListener("pointercancel", up);
      kn.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); measure(); finish(true); } if (e.key === "Escape") { e.preventDefault(); finish(false); } });
      $(".pscancel", host).addEventListener("click", () => finish(false));
      setTimeout(() => kn.focus({ preventScroll: true }), 60);
    });
  }

  /* ---------- the knob that slides and stretches between the choices of a settings row ---------- */
  function knob(row) {
    if (row.__pk) return; row.__pk = true; row.classList.add("pk");
    const k = document.createElement("span"); k.className = "pknob"; k.setAttribute("aria-hidden", "true"); row.prepend(k);
    let last = null;
    const place = anim => {
      const on = $(".chip[aria-pressed=\"true\"]", row); if (!on) { k.style.opacity = "0"; return; }
      const to = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
      k.style.opacity = "1"; k.style.width = to.w + "px"; k.style.height = to.h + "px"; k.style.transform = `translate(${to.x}px,${to.y}px)`;
      if (anim && last && !calm() && (last.x !== to.x || last.y !== to.y)) {
        const mx = Math.min(last.x, to.x), mw = Math.max(last.x + last.w, to.x + to.w) - mx;   /* stretched across both on the way, squashed a little in height */
        TWDom.animate(k, [{ transform: `translate(${last.x}px,${last.y}px)`, width: last.w + "px" },
          { transform: `translate(${mx}px,${(last.y + to.y) / 2 + 2}px) scaleY(.82)`, width: mw + "px", offset: .45 },
          { transform: `translate(${to.x}px,${to.y}px) scaleY(1.06)`, width: to.w + "px", offset: .8 },
          { transform: `translate(${to.x}px,${to.y}px)`, width: to.w + "px" }], { duration: 520, easing: "cubic-bezier(.3,.9,.3,1)" });
      }
      last = to;
    };
    place(false);
    new MutationObserver(() => place(true)).observe(row, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    new ResizeObserver(() => { last = null; place(false); }).observe(row);
  }
  /* settings rows, and any row of chips where exactly one is chosen (sub-menus such as 外資連買 / 外資連賣) */
  const knobbable = r => { const c = $$(":scope > .chip[aria-pressed]", r); return c.length > 1 && c.length === $$(":scope > .chip", r).length && c.filter(x => x.getAttribute("aria-pressed") === "true").length === 1; };
  const scanKnobs = root => {
    (root.matches && root.matches(".setrow") ? [root] : $$(".setrow", root)).forEach(r => { if ($$(".chip[data-v]", r).length > 1) knob(r); });
    (root.matches && root.matches(".chips") ? [root] : $$(".chips", root)).forEach(r => { if (knobbable(r)) knob(r); });
  };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scanKnobs(n); }))).observe(document.body, { childList: true, subtree: true });
  scanKnobs(document.body);

  /* ---------- the menus' own sliding highlights (sidebar, bottom bar, sub-tabs) stretch along the way, like a liquid switch ---------- */
  const HL = ".side nav .sb-hl, .apppill > .ap-hl, .anasub > i, .hmseg > i";
  const pos = el => { const m = (el.style.transform || "").match(/translate([XY]?)\(\s*(-?[\d.]+)px(?:\s*,\s*(-?[\d.]+)px)?/); if (!m) return null; return m[1] === "Y" ? { x: 0, y: +m[2] } : { x: +m[2], y: m[3] ? +m[3] : 0 }; };
  function stretchy(el) {
    if (el.__ps) return; el.__ps = true; let last = pos(el);
    new MutationObserver(() => {
      const p = pos(el); if (!p) return;
      const was = last; last = p; if (!was || calm()) return;
      const dx = p.x - was.x, dy = p.y - was.y, d = Math.hypot(dx, dy); if (d < 4) return;
      if (el.parentElement && el.parentElement.classList.contains("dragging")) return;   /* a finger is dragging it: it follows the finger */
      const k = Math.min(.45, .12 + d / 600), vert = Math.abs(dy) > Math.abs(dx);
      const a = vert ? `${1 - k * .35} ${1 + k}` : `${1 + k} ${1 - k * .35}`, b = vert ? `${1 + k * .12} ${1 - k * .2}` : `${1 - k * .2} ${1 + k * .12}`;
      TWDom.animate(el, [{ scale: "1 1" }, { scale: a, offset: .38 }, { scale: b, offset: .75 }, { scale: "1 1" }], { duration: 560, easing: "cubic-bezier(.3,.8,.3,1)" });
    }).observe(el, { attributes: true, attributeFilter: ["style"] });
  }
  const scanHl = root => $$(HL, root).forEach(stretchy);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches(HL)) stretchy(n); scanHl(n); } }))).observe(document.body, { childList: true, subtree: true });
  scanHl(document.body);

  window.twPill = { bubbles, lift, done, slide };
})();

