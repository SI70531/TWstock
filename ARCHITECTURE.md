# TWstock architecture

This file says where code lives and where new code goes. Keep it short and keep it true:
when a change moves a responsibility, update the line here in the same commit.

## What the browser loads

| File | Built from | Loaded |
| --- | --- | --- |
| `assets/boot.js` | `src/js/boot/*` | first, before the page is drawn |
| `assets/app.css` | `src/css/*` | in `<head>` |
| `assets/app.js` | `src/js/{core,app,ux,pages}/*` | at the end of `<body>` |

`assets/` holds only built files, fonts and icons. Never edit `assets/app.*` or `assets/boot.js` by hand:
change `src/`, then run `python3 tools/build.py`. The load order is the list in `tools/build.py`.

## Source folders

A folder in the build list (written with a trailing `/`) is **one script in parts**: its files are joined in
name order and share one scope, so a part can use what an earlier part defined. The number at the start of
a file name is its place. Put new code in the part about the same thing; add a part (next free number, or
between two numbers) for a new section.

### `src/js/boot/` — before the page exists
- `dom.js` — `TWDom`: the only way scripts write HTML (`html`), show / hide (`hide`, `hidden`), animate,
  remove and fetch. It holds the site-wide rules for those (1.5 s motion, no redraw of unchanged markup,
  fade-out of popups, …). The browser's own objects are never changed; the build fails if a script uses them directly.
- `settings.js` — the settings store (`TWSet`), accounts (`twAcct`), theme, the animation speed patch.
- `login.js` — the sign-in card (`twLogin`).
- `intro.js` — the opening intro; it waits for the data and then opens the site.

### `src/js/core/` — no page code, no DOM of their own
- `util.js` — `window.TWU`: `$`, `$$`, `esc`, `fmt`, `clamp`. Loaded first; use it instead of a local copy.
- `i18n.js` — 中文 / English text swap.
- `indicators.js` — indicators, candle patterns, the screener formula language.
- `url.js` — addresses for searches, screener conditions and dialogs.

### `src/js/app/main/` — the dashboard core
Data loading (`01`), live quotes (`02`), 總覽 (`03`, `10`), 分析 (`04`, `11`), 股票 (`05`), the stock page
(`06`, `08`, `09`), 自選股 (`07`), the tape and tabs (`12`), right-click menu and command palette (`13`), start-up (`14`). Everything else reads it through
`window.TWDash.api`; nothing else may change its data directly.

### `src/js/ux/` — layers over the whole site
- `shell/` — sidebar, top bar, clock, bottom pill, counting numbers.
- `interact/` — gestures, previews, drag to reorder, price-alert lines, share card, pills (hold / slide),
  smooth scrolling, the shared motion layer.
- `data-states.js` — units, loading / empty / error states, steady chart text.

### `src/js/pages/` — one file per menu or feature area
- `lab/` 研究室, one part per tool · `stock-deep.js` 個股深度資料 · `markets.js` ETF / 期權 / 新股與可轉債 ·
  `menus/` 籌碼 / 產業 / 復盤 · `globe.js` 他國股市 · `board3d.js` 3D 看板
- `tools/` cards added to existing pages: 大盤籌碼溫度, 選股 conditions, 持股與損益, backup, 模擬交易, 紀錄回顧, 命中率
- `extras/` 走勢疊圖, 除權息日曆, keyboard shortcuts, account sync, sidebar extras, scroll-in animation

### `src/3d/` — the three.js part (bundled separately)
`board.js` is the 3D scenes of the 3D 看板 page (資料管線, 自選股大樓). `tools/build.py` bundles it with three.js (version pinned in
`tools/3d/package.json`) into `assets/board3d.js`, which the page loads only when it is first opened. It knows nothing about the site:
`src/js/pages/board3d.js` gives it requests (from `TWDom.net.on`, the watcher every request passes through) and stock rows.

### `src/css/`
`base.css` (tokens: every colour, size and font, then element defaults) → `shell.css` → `interact.css` →
`pages.css` → `data-states.css` (loaded last on purpose). Colours and sizes come only from the tokens.
Style an element in one place: change the rule that already styles it instead of adding a later, stronger one.
`!important` is only for states that must beat everything: `[hidden]`, `.sr-only`, reduce-motion, the idle
screen (`body.idle-on`), press / live flashes and folded cards.

### `tools/` — the Cloudflare Worker (`twstock-ai`) and the build
- `twstock-worker.js` — the routes and scheduled runs only; the work is done in `tools/worker/`.
- `worker/core.js` — limits, caching, fetch helpers · `worker/do.js` — the Durable Object stores (`pmStore`).
- `worker/data/` — market data by kind: `shared.js` (dates, sessions, constants), `live.js` (quotes, news),
  `charts.js`, `reports.js` (TWSE / TPEx / TDCC day reports), `globe.js`. `worker/data.js` re-exports them all.
- `worker/pro.js` — TPEx / TAIFEX routes for ETF and 期權 · `worker/ai.js` — Gemini models and allowances.
- `worker/notes.js` — 盤前 / 盤中 / 收盤 / 週回顧 notes and the trading-hours alerts.
- `worker/line.js` — LINE notifications: who gets what, binding by login code.
- `tests/worker.test.mjs` runs before every deploy; the deploy is `.github/workflows/worker.yml`.

## Rules for new code
1. Find the area above and add to that file; make a new file only for a new menu or a new site-wide layer,
   and add it to `tools/build.py` and to this list.
2. Never change the browser's built-in objects (prototypes, `window.fetch`). Do not patch another file's behaviour from outside (wrapping its functions, overriding its CSS with a
   later, stronger selector). Change the code where the behaviour lives.
3. React to a tab change with the `twdash:tab` event, not by watching the tab buttons. A file may watch the
   page (MutationObserver) only to add its own behaviour to elements it is responsible for, wherever they
   appear (pill knobs, share buttons, translations); it must not use one to correct what another file drew.
4. Shared helpers belong in `core/`, not copied into each file.
5. Commit messages are in English.
