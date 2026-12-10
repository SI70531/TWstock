/* TWstock extra tools, each added to a page that already exists.
   總覽          大盤籌碼溫度: market margin and short balances, and the share of listed stocks above their 20 / 60 day averages.
   股票 → 選股   technical conditions, computed from the last 61 trading days.
   個股分析      借券賣出 (under 融資融券) and 股利與填息.
   持股與損益    today's holdings worked backwards against 0050, position size, backup and restore, LINE notifications,
                 and a second view: 模擬交易 (practice orders with virtual money; no broker, no real orders).
   分析 → 命中率   AI stock analyses and pre-market calls as they were made, checked against what the market then did.
   Reads the dashboard through window.TWDash.api (twmain.js) and daily bars through window.TWLab (twlab.js). */
(function () {
  "use strict";
  let A = null;
  const ok = Number.isFinite;
  const { $, $$ } = TWU;
  const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const msg = t => `<p class="sub">${A.esc(t)}</p>`;
  const row = (k, v, t) => `<div class="snap"><span>${k}</span><b class="${t || ""}">${v}</b></div>`;
  const taipei = () => { const d = new Date(Date.now() + 8 * 3600e3), s = d.toISOString(); return { ymd: s.slice(0, 10).replace(/-/g, ""), mins: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
  /* "115/11/25", "115年11月25日" and "20261125" all become "20261125" */
  const toYmd = v => { const m = String(v).match(/(\d{2,4})\D?(\d{2})\D?(\d{2})/); if (!m) return ""; let y = +m[1]; if (y < 1911) y += 1911; return y + m[2] + m[3]; };
  const slash = ds => (ds ? `${ds.slice(0, 4)}/${ds.slice(4, 6)}/${ds.slice(6)}` : "");
  const ymdOf = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
  const dateOf = ds => new Date(+ds.slice(0, 4), +ds.slice(4, 6) - 1, +ds.slice(6));
  const lastDay = () => (A.DB.date ? dateOf(A.DB.date) : new Date());
  const listed = code => { const s = A.DB.by.get(code); return !!s && s.mkt !== "otc" && s.mkt !== "esb"; };
  const nameOf = c => { const s = A.DB.by.get(c); return s ? s.name : c; };
  const money = v => (ok(v) ? A.fmt(Math.round(v)) : "—");
  const twTime = at => new Date(at + 8 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
  const table = (head, rows) => `<div class="xtw" tabindex="0" role="group" aria-label="${head[0]}表格，可左右捲動"><table class="mtbl xtbl"><thead><tr>${head.map((h, i) => `<th${i ? "" : ' class="l"'}>${h || '<span class="sr-only">操作</span>'}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  /* the same selling costs the 持股與損益 page uses: 0.1425% (at least NT$20, NT$1 for odd lots) and 0.3% tax, 0.1% for ETFs */
  const FEE = 0.001425, taxRate = code => (/^00/.test(code) ? 0.001 : 0.003);
  /* a typed code or a name → a code we know */
  function findStock(q) {
    const s = String(q || "").trim(); if (!s) return null;
    const hit = A.DB.by.get(s.toUpperCase()) || A.DB.list.find(x => x.name === s) || A.DB.list.find(x => s.startsWith(x.code + " "));
    return hit ? hit.code : null;
  }
  const holdings = () => { const h = A.store.get("twlab-hold", []); return Array.isArray(h) ? h : []; };

