/* TWstock DOM helpers (window.TWDom): the site's own way to write HTML, show / hide, animate, remove and fetch.
   Every script calls these instead of the browser's own (el.innerHTML = …, el.hidden = …, el.animate(…),
   el.remove(), parent.removeChild(…), fetch(…)); the build checks that no script uses the browser's directly.
   The browser's built-in objects are never changed. What each helper adds:

   html(el, v)          a repaint with exactly the same markup leaves the nodes alone (nothing redraws or counts again),
                        and a panel rewritten while the reader is in it keeps open <details>, focus, caret and scroll
   hide(el, v) / hidden(el)
                        a pop-open element (dialog, menu, tooltip, search results…) fades out before it hides
   animate(el, kf, o)   one rule for all motion: large animations (≥ 350 ms) run 1.5 s, siblings drawn together start
                        together, a fade-out stays faded, and a chart refreshed live does not play its entrance again
   remove(el) / removeChild(parent, el)
                        right after an action, a removed row or card collapses away instead of vanishing
   net.on(fn)           watch every request (start / end); returns a function that stops watching
   fetch(url, o)        POSTs to the Worker carry the account code; while the intro plays, requests are counted

   Some features start later, when the part of the site that needs them starts (TWDom.on.*). */
(function () {
  "use strict";
  const N = {
    html: Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML"),
    hidden: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "hidden"),
    animate: Element.prototype.animate,
    remove: Element.prototype.remove,
    removeChild: Node.prototype.removeChild,
    fetch: window.fetch ? window.fetch.bind(window) : null,
  };
  const on = { keepState: false, closeAnim: false, ghosts: false, liveSkip: false };
  const W = "https://twstock-ai.ta77199ta.workers.dev";

  /* ---------- html ---------- */
  let tabAt = -1e9; document.addEventListener("twdash:tab", () => { tabAt = performance.now(); }, true);   /* opening a tab repaints for real, so its figures play again */
  let pressed = null;
  document.addEventListener("pointerdown", e => { pressed = e.target; }, true);
  const clear = () => setTimeout(() => { pressed = null; }, 80); document.addEventListener("pointerup", clear, true); document.addEventListener("pointercancel", clear, true);
  const last = new WeakMap();
  const dkey = x => { const s = x.querySelector(":scope > summary"); return s ? s.textContent.trim() : ""; };
  const path = (root, el) => { const p = []; while (el && el !== root) { const par = el.parentElement; if (!par) return null; p.unshift(Array.prototype.indexOf.call(par.children, el)); el = par; } return el === root ? p : null; };
  const walk = (root, p) => { let el = root; for (const i of p) { el = el && el.children[i]; } return el; };
  function htmlSame(el, v) {   /* the same markup again: leave the nodes */
    if (typeof v === "string" && v.length > 60 && performance.now() - tabAt > 900 && el.__ih === v && el.isConnected && el.firstChild === el.__if && el.lastChild === el.__il && el.childNodes.length === el.__in && !/^(SCRIPT|STYLE|TEXTAREA|SELECT)$/.test(el.tagName) && N.html.get.call(el).length === el.__il2) return;
    N.html.set.call(el, v);
    if (typeof v === "string" && v.length > 60) { el.__ih = v; el.__if = el.firstChild; el.__il = el.lastChild; el.__in = el.childNodes.length; el.__il2 = N.html.get.call(el).length; } else el.__ih = null;
  }
  function html(el, v) {
    if (!(el instanceof Element)) { el.innerHTML = v; return v; }
    if (!on.keepState) { htmlSame(el, v); return v; }
    /* a panel that is rewritten by a refresh must not undo what the reader is doing in it */
    const ae = document.activeElement, inside = x => x && x !== el && el.contains && el.contains(x);
    const busy = inside(pressed) || (inside(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName));
    if (busy && last.get(el) === v && el.isConnected) return v;
    last.set(el, v);
    let open = null, foc = null, scr = null;
    try { const o = el.querySelectorAll ? el.querySelectorAll("details[open]") : []; if (o.length) { open = {}; o.forEach(x => { const k = dkey(x); open[k] = (open[k] || 0) + 1; }); } } catch (e) {}
    if (inside(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) { const p = path(el, ae); if (p) foc = { p, v: ae.value, s: ae.selectionStart, e: ae.selectionEnd, n: ae.name, c: ae.className }; }
    try { if (el.isConnected && el.getElementsByTagName("*").length < 2500) { const sc = []; el.querySelectorAll(".bd-list, .xscroll, .irout, .cptbl, .hm, .rkgrid, .cpchart, .rotout, .sresults").forEach(x => { if (x.scrollTop > 0 || x.scrollLeft > 0) { const p = path(el, x); if (p) sc.push([p, x.scrollTop, x.scrollLeft, x.className]); } }); if (sc.length) scr = sc; } } catch (e) {}
    htmlSame(el, v);
    if (open) try { const seen = {}; el.querySelectorAll("details").forEach(x => { const k = dkey(x); seen[k] = (seen[k] || 0) + 1; if (open[k] >= seen[k]) x.setAttribute("open", ""); }); } catch (e) {}
    if (foc) try { const n = walk(el, foc.p); if (n && /^(INPUT|TEXTAREA)$/.test(n.tagName) && n.name === foc.n && n.className === foc.c) { if (!n.value) n.value = foc.v; n.focus({ preventScroll: true }); try { n.setSelectionRange(foc.s, foc.e); } catch (e) {} } } catch (e) {}
    if (scr) try { scr.forEach(([p, t, l, c]) => { const n = walk(el, p); if (n && n.className === c) { n.scrollTop = t; n.scrollLeft = l; } }); } catch (e) {}
    return v;
  }

  /* ---------- animate ---------- */
  const BIG = 350, STD = 750;   /* every large animation runs 750 ms, which is 1.5 s after the x2 speed; short touches keep their own */
  const GRP = new Map(); let grpT = 0, grpId = 0;
  const groupKey = el => {
    if (!el || !el.closest || el.namespaceURI === "http://www.w3.org/2000/svg" && el.tagName !== "rect") return null;
    const host = el.closest(".dcard, .mcard, .card, .ixdetail, .board, .dpanel") || el.parentElement; if (!host) return null;
    const id = host.__gid || (host.__gid = ++grpId);
    return id + "|" + el.tagName + "|" + (String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).split(" ")[0]);
  };
  function syncDelay(el, kf, o) {   /* rows, bars and tiles of one list created in the same moment start (and end) together */
    if (!o || typeof o !== "object" || !Array.isArray(kf) || (o.delay != null && typeof o.delay !== "number")) return o;
    const d0 = o.delay || 0, k0 = groupKey(el); if (!k0) return o;
    const now = performance.now(); if (now - grpT > 40) { GRP.clear(); }
    const k = k0 + "|" + Object.keys(kf[0] || {}).join(","), g = GRP.get(k);
    if (g === undefined) { GRP.set(k, d0); grpT = now; return o; }
    return g === d0 ? o : Object.assign({}, o, { delay: g });
  }
  const live = el => { const s = el.closest && el.closest("svg"); return !!(s && s.__twLive && performance.now() - s.__twLive < 2500); };
  function animate(el, kf, o) {
    if (!(el instanceof Element)) return el.animate(kf, o);
    if (on.liveSkip && live(el) && !el.__twOwn) o = Object.assign({}, typeof o === "number" ? {} : o, { duration: 0, delay: 0 });   /* a chart refreshed live: no entrance */
    const f = +(window.TWSet ? TWSet.get("speed") : 2) || 1;
    o = syncDelay(el, kf, o);
    if (o != null && typeof o === "object" && typeof o.duration === "number" && o.duration >= BIG) o = Object.assign({}, o, { duration: STD });
    else if (typeof o === "number" && o >= BIG) o = STD;
    if (f !== 1 && o != null) {
      if (typeof o === "number") o = o * f;
      else { o = Object.assign({}, o); if (typeof o.duration === "number") o.duration *= f; if (typeof o.delay === "number") o.delay *= f; }
    }
    /* a fade-out must stay faded until its element is removed, or Safari flashes it back for one frame */
    if (Array.isArray(kf) && kf.length > 1 && kf[kf.length - 1] && +kf[kf.length - 1].opacity === 0 && String(kf[kf.length - 1].opacity) === "0") {
      if (o == null) o = { duration: 400, fill: "forwards" };
      else if (typeof o === "number") o = { duration: o, fill: "forwards" };
      else if (!o.fill) o = Object.assign({}, o, { fill: "forwards" });
    }
    return N.animate.call(el, kf, o);
  }

  /* ---------- hide ---------- */
  const POP = ".ixdetail, .hmtip, .ktip, .kbcard, .sresults, .searchbox, [role=dialog], [role=menu], [role=listbox], [role=tooltip], .popover, .menu-pop";
  const pend = new WeakMap();
  function hidden(el) { return el instanceof HTMLElement ? (pend.has(el) ? true : N.hidden.get.call(el)) : el.hidden; }
  function hide(el, v) {
    if (!(el instanceof HTMLElement)) { el.hidden = v; return v; }
    if (!on.closeAnim) { N.hidden.set.call(el, v); return v; }
    if (pend.has(el)) { if (v) return v; try { pend.get(el).cancel(); } catch (e) {} pend.delete(el); }
    if (v && !el.__noClose && !N.hidden.get.call(el) && el.matches(POP) && el.isConnected && el.getClientRects().length) {
      let a; try { a = animate(el, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(10px) scale(.98)" }], { duration: 140, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" }); } catch (e) { N.hidden.set.call(el, v); return v; }
      pend.set(el, a);
      a.onfinish = () => { pend.delete(el); N.hidden.set.call(el, true); try { a.cancel(); } catch (e) {} };
      return v;
    }
    N.hidden.set.call(el, v);
    return v;
  }

  /* ---------- remove ---------- */
  let actAt = 0;
  ["click", "keydown", "change", "submit", "pointerup"].forEach(t => document.addEventListener(t, () => { if (on.ghosts) actAt = Date.now(); }, true));
  const ghost = el => {   /* a ghost copy collapses in place while the real node goes at once */
    try {
      if (!on.ghosts || el.__noClose || Date.now() - actAt > 1200 || !(el instanceof HTMLElement) || !el.isConnected || !el.closest(".app") || el.closest(".side, .topbar, .sbtog, svg, .ixdetail, .xghost") || /^(SCRIPT|STYLE|TR|TD|TH|OPTION)$/.test(el.tagName)) return;
      const r = el.getBoundingClientRect(); if (r.height < 24 || r.width < 40 || !el.parentNode) return;
      const g = el.cloneNode(true); g.removeAttribute("id"); g.querySelectorAll("[id]").forEach(x => x.removeAttribute("id")); g.classList.add("xghost"); g.setAttribute("aria-hidden", "true"); g.style.cssText += `;pointer-events:none;overflow:hidden;box-sizing:border-box;height:${r.height}px`;
      el.parentNode.insertBefore(g, el);
      const a = animate(g, [{ height: r.height + "px", opacity: 1, transform: "none" }, { height: "0px", opacity: 0, transform: "translateX(-14px)", marginTop: "0px", marginBottom: "0px", paddingTop: "0px", paddingBottom: "0px" }], { duration: 260, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" });
      a.onfinish = () => N.remove.call(g);
    } catch (e) {}
  };
  function remove(el) { if (!(el instanceof Element)) return el.remove(); ghost(el); return N.remove.call(el); }
  function removeChild(parent, c) { if (!(parent instanceof Node)) return parent.removeChild(c); ghost(c); return N.removeChild.call(parent, c); }

  /* ---------- fetch ---------- */
  function fetch(u, o) {
    try {
      const url = typeof u === "string" ? u : u && u.url, a = window.twAcct && window.twAcct.get();
      if (url && url.indexOf(W) === 0 && o && String(o.method || "GET").toUpperCase() === "POST" && a) {   /* GETs stay simple requests: no extra preflight on every quote poll */
        const h = new Headers(o.headers || {}); h.set("X-TW-A", a); o = Object.assign({}, o, { headers: h });
      }
    } catch (e) {}
    const NET = window.__twNet;   /* set while the intro plays: it waits for these */
    if (!NET && !watchers.length) return N.fetch(u, o);
    const tell = watchers.length ? watching(u, o) : null;
    if (!NET) { let r; try { r = N.fetch(u, o); } catch (e) { tell && tell.end(0, String(e && e.message || e)); throw e; } return tell ? tell.wrap(r) : r; }
    NET.pend++; NET.total++; const end = () => { NET.pend--; NET.done++; };
    let r; try { r = N.fetch(u, o); } catch (e) { NET.fail++; end(); tell && tell.end(0, String(e && e.message || e)); throw e; }
    r.then(end, () => { NET.fail++; end(); }); return tell ? tell.wrap(r) : r;
  }
  /* every request the site makes can be watched (the 3D page draws them): a watcher gets {id, url, method, t0} when a request
     starts and {…, ms, status, ok, err} when it ends. Watching never changes the request or its result. */
  const watchers = []; let reqId = 0;
  function watching(u, o) {
    const ev = { id: ++reqId, url: String(typeof u === "string" ? u : u && u.url || ""), method: String(o && o.method || "GET").toUpperCase(), t0: performance.now() };
    watchers.slice().forEach(f => { try { f("start", ev); } catch (e) {} });
    const end = (status, err) => { ev.ms = Math.round(performance.now() - ev.t0); ev.status = status; ev.ok = status >= 200 && status < 400; ev.err = err || ""; watchers.slice().forEach(f => { try { f("end", ev); } catch (e) {} }); };
    return { end, wrap: r => { r.then(x => end(x.status, x.ok ? "" : "HTTP " + x.status), e => end(0, String(e && e.message || e))); return r; } };
  }
  const net = { on(f) { watchers.push(f); return () => { const i = watchers.indexOf(f); if (i >= 0) watchers.splice(i, 1); }; } };

  window.TWDom = Object.freeze({ html, hide, hidden, animate, remove, removeChild, fetch, net, native: N, on });
})();
