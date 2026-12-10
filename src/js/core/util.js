/* Shared helpers for every script (window.TWU). Use these instead of writing your own copy in a file:
   $(sel, root)   first match or null (root defaults to document; a missing root gives null)
   $$(sel, root)  all matches as an array ([] for a missing root)
   esc(v)         text made safe to put inside HTML
   fmt(v, d)      a number with thousands separators and d decimals, "—" when it is not a number
   clamp(v, a, b) v kept between a and b */
(function () {
  "use strict";
  const $ = (s, r = document) => (r ? r.querySelector(s) : null);
  const $$ = (s, r = document) => (r ? Array.from(r.querySelectorAll(s)) : []);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  window.TWU = Object.freeze({ $, $$, esc, fmt, clamp });
})();
