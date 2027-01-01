/* TWstock shared layer: marks units and data states, and keeps chart axis text a steady size on screen.
   It only adds classes, attributes and one wrapper around a trailing unit; the text itself never changes. */
(function () {
  "use strict";
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- units after a number: "8,711 張" "22.19 倍" "29.4 億" (the % sign is handled by the font) ---------- */
  const UNIT = /^([\s▲▼+\-−]*\d[\d,]*(?:\.\d+)?\s?)(張|億元|億|萬|倍|元|檔|天|日|筆|股|點)$/;
  const UNIT_IN = "td, .snap b, .snap em, .snap span, .mstrip b, .mcell b, .aikv b, .pk-kv b, .hmc-kv b";
  function units() {
    $$(UNIT_IN).forEach(el => {
      if (el.childNodes.length !== 1 || el.firstChild.nodeType !== 3) return;
      const m = UNIT.exec(el.textContent.trim());
      if (!m) return;
      const u = document.createElement("i"); u.className = "u"; u.textContent = m[2];
      el.textContent = m[1]; el.appendChild(u);
    });
  }

  /* ---------- one look for each kind of message ---------- */
  const STATES = [
    ["loading", /^(載入中|讀取中)/],
    ["error", /^([^，。（]{0,8}讀不到|查無)/],
    ["empty", /^(沒有|還沒有|目前沒有|尚無|找不到|資料不足)/],
    ["closed", /^休市/],
  ];
  const MSG_IN = ".app p, .app .empty, .app .mempty, .app .sub, .app .msg";
  function states() {
    $$(MSG_IN).forEach(el => {
      let kind = null;
      if (!el.querySelector("button, input, a, div, p, table, svg")) {
        const t = el.textContent.trim();
        const hit = t.length < 90 && STATES.find(s => s[1].test(t));
        if (hit) kind = hit[0];
      }
      if (kind) { if (el.dataset.state !== kind) el.dataset.state = kind; } else if (el.dataset.state) delete el.dataset.state;
      /* alone: nothing else in its card but the heading, so it can take the middle of the card */
      const card = kind && el.closest(".dcard"), up = el.parentElement;
      const solo = !!card && (el.tagName === "TD" ? el.closest("tbody").rows.length === 1 : Array.from(up.children).every(c => c === el || c.hidden || c.matches("h3, .aihead, .bd-h")) && up.closest("table") === null);
      if (el.hasAttribute("data-solo") !== solo) el.toggleAttribute("data-solo", solo);
    });
  }

  /* the skip link moves the keyboard to the page that is open, without changing the address */
  const skip = document.querySelector(".skiplink");
  if (skip) skip.addEventListener("click", e => {
    const page = document.querySelector(".dpanel.on") || document.getElementById("dash"); if (!page) return;
    e.preventDefault(); page.tabIndex = -1; page.focus({ preventScroll: true }); page.scrollIntoView({ block: "start" });
  });

  /* ---------- dialogs: the keyboard moves in, stays in, Esc closes, and it goes back where it came from ---------- */
  const DLG = [];
  const inside = root => $$('button, [href], input, select, textarea, [tabindex]', root).filter(e => !e.disabled && e.tabIndex >= 0 && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
  addEventListener("keydown", e => {
    const d = DLG[DLG.length - 1]; if (!d) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); d.close(); return; }
    if (e.key !== "Tab") return;
    const l = inside(d.root), i = l.indexOf(document.activeElement);
    if (!l.length) e.preventDefault();
    else if (e.shiftKey && i <= 0) { e.preventDefault(); l[l.length - 1].focus(); }
    else if (!e.shiftKey && (i < 0 || i === l.length - 1)) { e.preventDefault(); l[0].focus(); }
  }, true);
  /* call after the dialog is in the page; call what it returns when the dialog starts to close */
  window.twDialog = (root, close, first) => {
    const back = document.activeElement, role = root.matches("[role$=dialog]") ? root : root.querySelector("[role$=dialog]") || root;
    role.setAttribute("aria-modal", "true");
    const d = { root, close }; DLG.push(d);
    const to = first || inside(root)[0];
    if (to) to.focus({ preventScroll: true });
    return () => {
      const i = DLG.indexOf(d); if (i < 0) return; DLG.splice(i, 1);
      const home = back && back.isConnected && back !== document.body ? back : null, page = document.querySelector(".dpanel.on");
      if (home) home.focus({ preventScroll: true });
      else if (page) { page.tabIndex = -1; page.focus({ preventScroll: true }); }
    };
  };

  /* ---------- a polite spoken note for changes that are only visible ---------- */
  let sayBox = null;
  window.twSay = text => {
    if (!sayBox) { sayBox = document.createElement("p"); sayBox.className = "sr-only"; sayBox.setAttribute("role", "status"); document.body.appendChild(sayBox); }
    sayBox.textContent = ""; setTimeout(() => { sayBox.textContent = text; }, 40);
  };

  /* ---------- delete now, take it back for a few seconds ---------- */
  let undoHost = null;
  window.twUndo = (text, restore) => {
    if (!undoHost) { undoHost = document.createElement("div"); undoHost.className = "undos"; document.body.appendChild(undoHost); }
    const el = document.createElement("div"); el.className = "undo";
    TWDom.html(el, '<span></span><button type="button" class="undo-go">復原</button>');
    el.firstChild.textContent = text; undoHost.appendChild(el); window.twSay(text + "。可以按復原。");
    let left = 8000, since = 0, timer = 0;
    const gone = () => { clearTimeout(timer); TWDom.remove(el); };
    const run = () => { clearTimeout(timer); since = Date.now(); timer = setTimeout(gone, left); };
    const hold = () => { clearTimeout(timer); left = Math.max(2000, left - (Date.now() - since)); };   /* the clock stops while it is pointed at or has the keyboard */
    el.addEventListener("pointerenter", hold); el.addEventListener("pointerleave", run);
    el.addEventListener("focusin", hold); el.addEventListener("focusout", run);
    el.lastChild.addEventListener("click", () => { gone(); restore(); window.twSay("已復原"); });
    run();
  };

  /* ---------- 上移 / 下移: the way to reorder without dragging ---------- */
  window.twMoveMenu = (anchor, label, items) => {
    $$(".mvmenu").forEach(m => m._close && m._close());
    const el = document.createElement("div"); el.className = "mvmenu"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", label);
    items.forEach(([text, fn]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.addEventListener("click", () => { el._close(); fn(); }); el.appendChild(b); });
    document.body.appendChild(el);
    const r = anchor.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left)) + "px";
    el.style.top = Math.max(8, Math.min(innerHeight - el.offsetHeight - 8, r.bottom + 4)) + "px";
    let done = null;
    const out = e => { if (!el.contains(e.target)) el._close(); };
    el._close = () => { if (!el.isConnected) return; document.removeEventListener("pointerdown", out, true); done(); TWDom.remove(el); };
    done = window.twDialog(el, el._close);
    document.addEventListener("pointerdown", out, true);
  };

  /* ---------- typing: no browser suggestions on these boxes; stock codes can hold letters (00631L) ---------- */
  function forms() {
    $$("input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=date]):not([data-fm])").forEach(el => {
      el.dataset.fm = "1";
      if (!el.hasAttribute("autocomplete")) el.setAttribute("autocomplete", "off");
      if (/^(code|lcode|lpcode)$/.test(el.name) || /(^| )(lcode|lpcode|lpeers|cmq|cpq|ssearch|msearch)( |$)/.test(el.className)) {
        el.spellcheck = false; el.setAttribute("autocapitalize", "characters");
        if (el.getAttribute("inputmode") === "numeric") el.setAttribute("inputmode", "text");
      }
      const ph = el.getAttribute("placeholder");
      if (ph && !/…$/.test(ph) && !/^[0-9.]+$/.test(ph)) el.setAttribute("placeholder", ph + "…");
    });
  }

  /* ---------- chart text: drawn in viewBox units, so each chart is told what 11 (K-line: 12) screen pixels is in its own units ---------- */
  const CHARTS = "svg.kchart, svg.ixfig, svg.mc, svg.lfig, svg.cmsvg, svg.river, .finp svg, svg.cpsvg";
  function axes() {
    $$(CHARTS).forEach(svg => {
      const vb = svg.viewBox && svg.viewBox.baseVal, r = svg.getBoundingClientRect();
      if (!vb || !vb.width || !r.width) return;
      let k = r.width / vb.width;
      if (svg.getAttribute("preserveAspectRatio") === "none") k = Math.min(k, r.height / vb.height || k);
      /* upper limits keep the labels inside the margins each drawing leaves for them */
      const max = svg.classList.contains("cmsvg") ? 10 : 13;
      const fs = Math.round(Math.max(7, Math.min(max, (svg.classList.contains("kchart") ? 12 : 11) / k)) * 10) / 10 + "px";
      if (svg.style.getPropertyValue("--ch-fs") !== fs) svg.style.setProperty("--ch-fs", fs);
    });
  }

  let queued = false;
  function run() { queued = false; units(); states(); axes(); forms(); }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(run); } }
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"] });
  addEventListener("resize", queue);
  queue();
})();
