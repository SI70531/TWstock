/* TWstock extras: 走勢疊圖 and 除權息日曆 (two more sub-tabs of 股票), the opening / closing ritual,
   swipe between watchlist stocks, pull to refresh and keyboard shortcuts. Everything reads from TWDash.api. */
(function () {
  "use strict";
  const { $, $$ } = TWU;
  const ok = Number.isFinite, RM = false;
  let A = null;
  const taipei = () => { const d = new Date(Date.now() + 8 * 3600e3); return { wd: d.getUTCDay(), m: d.getUTCHours() * 60 + d.getUTCMinutes(), s: d.getUTCSeconds(), md: (d.getUTCMonth() + 1) + "/" + d.getUTCDate(), iso: d.toISOString().slice(0, 10) }; };

