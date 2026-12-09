# TWstock

Taiwan stock research site on GitHub Pages: https://si70531.github.io/TWstock/

For research and learning only; not investment advice. The interface is in Traditional Chinese with an English switch next to Settings.

## Features

- Market overview, chips, industries, review and a market calendar.
- Stock lists with watchlists, a screener (fundamental, technical, K-line patterns, custom formula) and revenue ranking.
- Stock analysis for listed, OTC and emerging stocks: multi-period K-line, adjusted prices, 36 indicators, financials, flows, news.
- ETF, derivatives (futures, options, warrants), IPOs and convertible bonds.
- Smooth wheel scrolling, a particle sweep between pages and a cursor light (all off with reduce motion).
- AI close summary, pre-market and midday notes, holdings and paper trading.
- Every page, sub-tab, search box, screener condition and dialog has its own address, e.g. `#stock/2330/fin?iv=w`, `#/dpList/sc?yld=5&pe=20`.

## Data

TWSE and TPEx open data and FinMind in the browser; `tools/twstock-worker.js` (Cloudflare Worker) for intraday quotes, news and AI; `tools/daily.py` (scheduled workflow) for warrants, holder counts, ETF size and announcements. Unavailable data is shown as unavailable, never invented.

## Development

`python tools/build.py` bundles `assets/` into `app.js` / `app.css`. Tests: `python tests/smoke.py` and `node tests/worker.test.mjs`. The Worker deploys on push via the **Deploy Worker** workflow.
