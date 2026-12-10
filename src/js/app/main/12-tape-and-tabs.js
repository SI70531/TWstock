  /* ---------------- the tape: the indices and 自選1, scrolling across the top of every tab ---------------- */
  const tape = document.createElement("div");
  tape.className = "tape"; tape.setAttribute("aria-label", "自選1 行情"); TWDom.hide(tape, true);
  TWDom.html(tape, `<div class="tape-track"></div>`);
  const STILL = "twmain-still";
  try { localStorage.removeItem(STILL); } catch (e) {}   /* the 暫停 button is gone: nobody stays paused by an old choice */
  /* the tape slows down and speeds up smoothly (playbackRate eased over 0.8 s) instead of stopping dead: 暫停 / 播放, a mouse resting on it, a focused quote */
  const TP = { hover: false, focus: false, raf: 0, rate: 1 };
  const tapeAnim = () => { const t = $(".tape-track", tape); return t && t.getAnimations().find(a => a.animationName === "tape"); };
  const tapeWant = () => (document.documentElement.dataset.motion === "off" || TP.hover || TP.focus ? 0 : 1);
  function tapeRamp(instant) {
    const a = tapeAnim(); if (!a) return;
    cancelAnimationFrame(TP.raf);
    const from = a.playbackRate, to = tapeWant();
    if (instant || from === to) { a.playbackRate = to; return; }
    const t0 = performance.now(), D = 800;
    const step = now => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3); a.playbackRate = from + (to - from) * e; if (k < 1) TP.raf = requestAnimationFrame(step); };
    TP.raf = requestAnimationFrame(step);
  }
  document.addEventListener("animationstart", e => { if (e.animationName === "tape") tapeRamp(true); }, true);
  tape.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { TP.hover = true; tapeRamp(); } });
  tape.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { TP.hover = false; tapeRamp(); } });
  tape.addEventListener("focusin", e => { TP.focus = !!e.target.closest(".tp"); tapeRamp(); });
  tape.addEventListener("focusout", () => { TP.focus = false; tapeRamp(); });
  let tapeSig = "";
  { const note = $(".dash-note"); if (note) { note.after(tape); TWDom.hide(tape, false); tape.classList.add("wait"); } }   /* holds its height from the start, so the page below does not jump when the quotes arrive */
  function paintTape() {
    const note = $(".dash-note"); if (note && !tape.isConnected) note.after(tape);
    const codes = (LISTS[0] || []).filter(c => DB.by.has(c)).slice(0, 40);
    if (!DB.list.length || (!codes.length && !IDX.some(i => ok(i.z)))) { TWDom.hide(tape, true); return; }
    TWDom.hide(tape, false); tape.classList.remove("wait");
    const item = (key, name, v, p, d, isIx) => `<button type="button" class="tp" ${isIx ? `data-ix="${key}"` : `data-code="${esc(key)}"`}><b>${esc(name)}</b><span>${fmt(v, d)}</span><em class="${tone(p)}">${arrow(p)}${pct(p)}</em></button>`;
    const items = IDX.slice(0, 2).filter(i => ok(i.z) && ok(i.y)).map(i => ({ k: "ix" + i.k, h: item(i.k, i.name + " " + i.en, i.z, (i.z / i.y - 1) * 100, i.k === "fut" ? 0 : 2, true), v: i.z, p: (i.z / i.y - 1) * 100 }))
      .concat(codes.map(c => { const s = DB.by.get(c); return { k: c, h: item(c, s.name, s.price, s.pct, dig(s.price)), v: s.price, p: s.pct, s }; }));
    const sig = items.map(x => x.k).join();
    const track = $(".tape-track", tape);
    if (sig !== tapeSig) {
      tapeSig = sig;
      const one = items.map(x => x.h).join("");
      TWDom.html(track, `<div class="tape-set">${one}</div><div class="tape-set" aria-hidden="true">${one}</div>`);
      $$(".tp", track).forEach((b, i) => { b.tabIndex = i ? -1 : 0; });   /* the whole ticker is one stop for Tab; the copy that makes the loop is never one */
      track.style.setProperty("--dur", Math.max(26, items.length * 5) + "s");
      return;
    }
    items.forEach(x => {
      $$(x.k.startsWith("ix") ? `.tp[data-ix="${x.k.slice(2)}"]` : `.tp[data-code="${x.k}"]`, track).forEach(b => {
        const sp = $("span", b), em = $("em", b), txt = fmt(x.v, x.k === "ixfut" ? 0 : x.s ? dig(x.v) : 2);
        if (sp.textContent !== txt) { const up = num(sp.textContent) < x.v; sp.textContent = txt; tickFlash(b, up ? "up" : "down"); }
        em.className = tone(x.p); em.textContent = arrow(x.p) + pct(x.p);
      });
    });
  }
  tape.addEventListener("keydown", e => {
    const list = $$(".tape-set:not([aria-hidden]) .tp", tape), i = list.indexOf(e.target);
    if (i < 0 || !/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const j = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + list.length) % list.length;
    list.forEach((b, k) => { b.tabIndex = k === j ? 0 : -1; });
    list[j].focus();
  });
  tape.addEventListener("focusout", e => { if (!tape.contains(e.relatedTarget)) tape.scrollLeft = 0; });
  tape.addEventListener("click", e => {
    const b = e.target.closest(".tp"); if (!b) return;
    if (b.dataset.code) openStock(b.dataset.code, b); else { open("dpOverview", true); setTimeout(() => ixOpen(b.dataset.ix), 60); }
  });

  /* ---------------- live repaint ---------------- */
  function paintLive() {
    paintIdx(); paintStrip(); paintTape(); document.dispatchEvent(new Event("twdash:live"));   /* the sidebar repaints in the same frame */
    if (cur === "dpList") {
      $$("#dpList .mtbl tbody tr[data-code]").forEach(tr => {
        const s = DB.by.get(tr.dataset.code); if (!s || !s.rt) return;
        const tmp = document.createElement("tbody"); TWDom.html(tmp, rowHTML(s));
        const fresh = tmp.firstElementChild;
        if (fresh.innerHTML !== tr.innerHTML) { const held = document.activeElement && tr.contains(document.activeElement) && document.activeElement.classList.contains("dgrip"); TWDom.html(tr, fresh.innerHTML); if (held) { const g = $(".dgrip", tr); if (g) g.focus({ preventScroll: true }); } if (s.flash) tickFlash(tr, s.flash); }
        const lim = s.pct >= 9.4 ? "up" : s.pct <= -9.4 ? "down" : "";
        if (lim && s.lim !== lim && s.lim !== undefined) { tr.classList.remove("lim-up", "lim-down"); void tr.offsetWidth; tr.classList.add("lim-" + lim); }
        s.lim = lim; s.flash = "";
      });
    } else if (cur === "dpWatch") paintWatch(false);
    else if (cur === "dpStock") { paintHead(); const s = DB.by.get(CODE); if (s && s.rt && HIST.get(CODE)) drawChart(false); }
  }

  /* ---------------- tabs ---------------- */
  function rise(nodes, gap, delay = 0) {
    nodes.forEach((n, i) => TWDom.animate(n, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: delay + i * gap, easing: "cubic-bezier(.2,.9,.3,1)", fill: "backwards" }));
  }
  const tabs = $$(".dtabs button[data-p]"), pill = $(".dtabs .pill");
  let cur = null;
  function movePill(b, animate) {
    if (!pill) return;
    if (!animate) pill.style.transition = "none";
    if (getComputedStyle(pill.parentElement).flexDirection === "column") { pill.style.width = ""; pill.style.height = b.offsetHeight + "px"; pill.style.transform = `translateY(${b.offsetTop}px)`; }
    else { pill.style.height = ""; pill.style.width = b.offsetWidth + "px"; pill.style.transform = `translateX(${b.offsetLeft}px)`; }
    if (!animate) { pill.offsetWidth; pill.style.transition = ""; }
  }
  /* "續抱" only makes sense for a stock the user actually holds */
  const heldCode = c => (store.get("twlab-hold", []) || []).some(h => String(h.code) === String(c));
  const actFor = (code, act) => (!heldCode(code) && /續抱/.test(act || "")) ? String(act).replace(/續抱/g, "偏多觀察") : act;
  function open(id, animate, quiet) {
    const nb = tabs.find(t => t.dataset.p === id) || tabs[0];
    if (false && animate && !quiet && cur && cur !== nb.dataset.p && document.startViewTransition && !TWDom.hidden(document)) {
      document.documentElement.style.setProperty("--vtd", tabs.indexOf(nb) > tabs.findIndex(t => t.dataset.p === cur) ? "1" : "-1");
      const vt = document.startViewTransition(() => openNow(id, animate, quiet)); [vt.ready, vt.finished, vt.updateCallbackDone].forEach(pr => pr && pr.catch(() => {}));
      return;
    }
    openNow(id, animate, quiet);
  }
  function openNow(id, animate, quiet) {
    const b = tabs.find(t => t.dataset.p === id) || tabs[0], panel = document.getElementById(b.dataset.p), same = cur === b.dataset.p;
    if (!same && cur) scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });   /* a different menu starts at the top */
    if (b.dataset.p !== "dpStock" && typeof BACK !== "undefined" && BACK) { BACK = null; showBack(); }
    tabs.forEach(t => t.setAttribute("aria-selected", t === b ? "true" : "false"));
    movePill(b, animate);
    $$(".dpanel").forEach(p => p.classList.toggle("on", p === panel));
    cur = b.dataset.p;
    try { sessionStorage.setItem("twdash-tab", cur); } catch (e) {}
    navPush();
    document.dispatchEvent(new CustomEvent("twdash:tab", { detail: cur }));
    if (!quiet) {
      /* panel content rises in one block after another; then the figures inside draw themselves */
      rise(Array.from(panel.children), 80);
      if (cur === "dpOverview") { rise($$(".ixcard", panel), 70); drawSpark(); const bx = $(".board", panel); if (bx) boardIn(bx, true); HEAT.sig = ""; paintHeat(true); paintStreak(true); paintFlagCard(true); }
      if (cur === "dpList") rise($$(".mtbl tbody tr", panel).slice(0, 24), 18, 200);
      if (cur === "dpWatch") { paintWatch(false); rise($$(".wcard", panel), 60, 80); }
      if (cur === "dpStock" && !same) { if (HIST.get(CODE)) { KV.animAt = 0; drawChart(true); } else setStock(CODE, true); }
    }
    rtPoll();
  }
  /* the opening intro covers the page while its own animations run underneath: replay them as the iris opens */
  window.twReplayPage = () => { try { open(cur || "dpOverview", true); if (cur === "dpStock" && HIST.get(CODE)) { KV.animAt = 0; drawChart(true); } } catch (e) {} };
  function drawSpark() { $$(".ixcard").forEach(c => window.twSparkIn && window.twSparkIn(c)); }

  tabs.forEach(b => b.addEventListener("click", () => open(b.dataset.p, true)));
  $(".dtabs").addEventListener("keydown", e => {
    const i = tabs.indexOf(document.activeElement); if (i < 0 || !/Arrow(Left|Right|Up|Down)/.test(e.key)) return;
    const n = tabs[(i + (/Right|Down/.test(e.key) ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); n.click();
  });
  addEventListener("resize", () => { const b = tabs.find(t => t.getAttribute("aria-selected") === "true"); b && movePill(b, false); });
  root.addEventListener("keydown", e => {
    if (!e.target.matches) return;
    if (e.key === "Enter" && e.target.matches("tr[data-code], .wcard[data-code]")) e.target.click();
    if (/^(ArrowDown|ArrowUp|j|k)$/.test(e.key) && e.target.matches("tr[data-code]")) {
      e.preventDefault();
      const n = /ArrowDown|j/.test(e.key) ? e.target.nextElementSibling : e.target.previousElementSibling;
      if (n && n.matches("tr[data-code]")) { n.focus(); n.scrollIntoView({ block: "nearest" }); }
    }
  });
