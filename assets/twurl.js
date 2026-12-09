/* Addresses for the things a person types or opens: search boxes, screener conditions and dialogs.
   The address of a page can carry ?q=..&yld=5&pe=20&fx=.. and ?dlg=ind|search|settings|help; opening such an address
   puts the page back the same way, and Back closes a dialog the way it closed in the first place. */
(function () {
  "use strict";
  const A = () => window.TWDash && window.TWDash.api;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  /* page -> fields that go in the address: [key, selector] (a select left at its first option is not written) */
  const FIELDS = {
    dpList: [["q", ".msearch"], ["fx", ".sc [name=scfx]"]],
    dpEtf: [["eq", "[name=eq]"]],
    dpDeriv: [["wq", "[name=wq]"], ["wc", "[name=wc]"]],
    dpNew: [["cbq", "[name=cbq]"]],
  };
  const DLGS = [["ind", ".i2-ov", () => A().ind2Dialog(), ".i2q"], ["search", ".pal", () => A().palOpen(), ".pal input"], ["settings", ".setdlg", () => document.dispatchEvent(new Event("twdash:settings")), null], ["help", ".kbhelp:not(.setdlg)", () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true })), null]];
  const dlgNow = () => DLGS.find(d => $(d[1] + ":not(.closing)"));   /* a dialog that is fading out already counts as closed */
  const fieldsOf = tab => {
    const root = $("#" + tab); if (!root) return [];
    const out = (FIELDS[tab] || []).map(([k, sel]) => [k, $(sel, root)]).filter(x => x[1]);
    if (tab === "dpList") $$(".sc select[data-f]", root).forEach(s => out.push([s.dataset.f, s]));
    return out;
  };
  function get(tab) {
    const p = new URLSearchParams();
    fieldsOf(tab).forEach(([k, el]) => {
      const v = (el.value || "").trim();
      if (!v) return;
      if (el.tagName === "SELECT" && v === el.options[0].value) return;
      p.set(k, v);
    });
    const d = dlgNow();
    if (d) { p.set("dlg", d[0]); if (d[3]) { const i = $(d[3]); if (i && i.value.trim()) p.set("dq", i.value.trim()); } }
    return p.toString().replace(/%20/g, "+");
  }
  let applying = 0;
  function apply(tab, qs) {
    const p = new URLSearchParams(qs || "");
    const want = dlgNow(), dn = p.get("dlg");
    /* Back from an address without ?dlg= closes the dialog that is open */
    if (want && want[0] !== dn) { applying++; if (want[0] === "search") A().palClose(); else (document.activeElement || document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); setTimeout(() => applying--, 600); }
    if (!tab) return;
    let tries = 0;
    (function put() {
      const fs = fieldsOf(tab), have = new Set(fs.map(x => x[0])), todo = [...p.keys()].filter(k => k !== "dlg" && k !== "dq" && k !== "iv" && k !== "adj");
      if (todo.length && !todo.every(k => have.has(k)) && tries++ < 40) { setTimeout(put, 100); return; }
      applying++;
      let sel = null;
      fs.forEach(([k, el]) => {
        if (!p.has(k)) return;
        const v = p.get(k);
        if (el.tagName === "SELECT") { if ([...el.options].some(o => o.value === v)) { el.value = v; sel = sel || el; } }
        else if (k === "fx") { try { localStorage.setItem("twmain-scfx", JSON.stringify(v)); } catch (e) {} el.value = v; const go = $(".scfxgo", el.closest(".sc")); if (go) go.click(); }
        else { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }
      });
      if (sel) sel.dispatchEvent(new Event("change", { bubbles: true }));
      if (dn && !dlgNow()) { const d = DLGS.find(x => x[0] === dn); if (d) setTimeout(() => { d[2](); if (p.get("dq") && d[3]) setTimeout(() => { const i = $(d[3]); if (i) { i.value = p.get("dq"); i.dispatchEvent(new Event("input", { bubbles: true })); } }, 120); }, 450); }
      setTimeout(() => applying--, 1000);
    })();
  }
  window.TWUrl = { get, apply };
  /* typing and choosing write to the address (replace: one history entry per page, not one per key) */
  let t = 0;
  const later = () => { if (applying) return; clearTimeout(t); t = setTimeout(() => { const a = A(); if (a) a.navSync(); }, 500); };
  document.addEventListener("input", later, true);
  document.addEventListener("change", later, true);
  /* a dialog opening is a history entry of its own, so Back closes it */
  let last = "", pushed = false, pushedPath = "", pushedP = null;
  const pathOf = h => (h || "").split("?")[0];
  const mo = new MutationObserver(() => {
    const d = dlgNow(), name = d ? d[0] : "";
    if (name === last) return;
    const a = A(); last = name; if (!a) return;
    if (name && !applying) { a.navPush(); pushed = true; pushedPath = pathOf(location.hash); pushedP = history.state && history.state.p; }
    /* step back only if still on the page the dialog opened on: when another page was opened while it was closing, going back would bounce there again */
    else if (!name && pushed && !applying) { pushed = false; if (/[?&]dlg=/.test(location.hash) && pathOf(location.hash) === pushedPath && history.state && history.state.p === pushedP) history.back(); else a.navSync(); }
    else if (!name) { pushed = false; a.navSync(); }
  });
  const start = () => mo.observe(document.body, { childList: true });
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
