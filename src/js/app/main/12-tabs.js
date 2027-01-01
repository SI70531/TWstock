  /* ---------------- live repaint ---------------- */
  function paintLive() {
    paintIdx(); paintStrip(); document.dispatchEvent(new Event("twdash:live"));   /* the sidebar repaints in the same frame */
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
