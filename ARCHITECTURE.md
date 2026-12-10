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

### `src/js/boot/` — before the page exists
- `settings.js` — the settings store (`TWSet`), accounts (`twAcct`), theme, the animation speed patch.
- `login.js` — the sign-in card (`twLogin`).
- `intro.js` — the opening intro; it waits for the data and then opens the site.

### `src/js/core/` — no page code, no DOM of their own
- `util.js` — `window.TWU`: `$`, `$$`, `esc`, `fmt`, `clamp`. Loaded first; use it instead of a local copy.
- `i18n.js` — 中文 / English text swap.
- `indicators.js` — indicators, candle patterns, the screener formula language.
- `url.js` — addresses for searches, screener conditions and dialogs.

### `src/js/app/main.js` — the dashboard core
Data loading, the tabs, the stock list, the stock page, watchlists. Everything else reads it through
`window.TWDash.api`; nothing else may change its data directly.

### `src/js/ux/` — layers over the whole site
- `shell.js` — sidebar, top bar, clock, bottom pill, counting numbers.
- `interact.js` — gestures, previews, drag to reorder, price-alert lines, share card, pills (hold / slide),
  smooth scrolling, the shared motion layer.
- `data-states.js` — units, loading / empty / error states, steady chart text.

### `src/js/pages/` — one file per menu or feature area
- `lab.js` 研究室 · `stock-deep.js` 個股深度資料 · `markets.js` ETF / 期權 / 新股與可轉債 ·
  `menus.js` 籌碼 / 產業 / 復盤 · `globe.js` 他國股市 · `tools.js` and `extras.js` tools added to existing pages
  (being split into the pages they belong to).

### `src/css/`
`base.css` (tokens: every colour, size and font, then element defaults) → `shell.css` → `interact.css` →
`pages.css` → `data-states.css` (loaded last on purpose). Colours and sizes come only from the tokens.

### `tools/` — the Cloudflare Worker (`twstock-ai`) and the build
`twstock-worker.js` routes requests; `tools/worker/*.js` hold the data sources, AI, notes and notifications.

## Rules for new code
1. Find the area above and add to that file; make a new file only for a new menu or a new site-wide layer,
   and add it to `tools/build.py` and to this list.
2. Do not patch another file's behaviour from outside (wrapping its functions, overriding its CSS with a
   later, stronger selector). Change the code where the behaviour lives.
3. Shared helpers belong in `core/`, not copied into each file.
4. Commit messages are in English.
